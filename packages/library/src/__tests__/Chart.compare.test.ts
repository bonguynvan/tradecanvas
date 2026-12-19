// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DataAdapter, DataAdapterListener, DataSeries, IndicatorComputeContext, IndicatorConfig, IndicatorOutput, IndicatorPluginHost, OHLCBar, ViewportState } from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap, type CompareRenderer } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 0, 5);
const bar = (time: number, close: number): OHLCBar => ({ time, open: close, high: close + 1, low: close - 1, close, volume: 1 });
const main: OHLCBar[] = Array.from({ length: 60 }, (_, i) => bar(T0 + i * HOUR, 100 + i));
/** The other symbol: every other hour only, at ten times the price. */
const other: OHLCBar[] = Array.from({ length: 30 }, (_, i) => bar(T0 + i * 2 * HOUR, 1000 + i * 10));

let host: HTMLDivElement;
let chart: Chart;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, {});
  chart.setData(main);
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const values = (id: string) => chart.getIndicatorOutput(id)?.series?.map((v) => v?.value ?? null) ?? [];

describe('another symbol on the chart', () => {
  it('asks for the symbol’s bars once, and draws them by time once given', () => {
    const asked: string[] = [];
    chart.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    const cmp = chart.addIndicator('compareSymbol', { symbol: 'B' }, 'bottom', { scale: 'left' })!;
    expect(asked).toEqual(['B']);
    expect(chart.getRequiredSymbols()).toEqual(['B']);
    expect(values(cmp).every((v) => v === null)).toBe(true);

    chart.setSymbolSeries('B', other);
    expect(values(cmp).slice(0, 4)).toEqual([1000, 1000, 1010, 1010]);
    // A second reader of B: nothing more to ask.
    chart.addIndicator('spread', { symbol: 'B', mode: 'ratio' });
    expect(asked).toEqual(['B']);
  });

  it('takes the spread and the ratio, in a pane of their own', () => {
    chart.setSymbolSeries('B', other);
    const spread = chart.addIndicator('spread', { symbol: 'B' })!;
    const ratio = chart.addIndicator('spread', { symbol: 'B', mode: 'ratio' })!;
    expect(values(spread)[2]).toBe(102 - 1010);
    expect(values(ratio)[2]).toBeCloseTo(102 / 1010);
    expect(chart.getIndicatorPanes().map((p) => p.instanceId)).toEqual([spread, ratio]);
  });

  it('draws the symbol’s price in a pane of its own, on its own scale, and takes the pane away with it', () => {
    chart.setSymbolSeries('B', other);
    const cmp = chart.addIndicator('compareSymbolPane', { symbol: 'B' })!;
    expect(values(cmp).slice(0, 4)).toEqual([1000, 1000, 1010, 1010]);
    expect(chart.getIndicatorPanes().map((p) => p.instanceId)).toEqual([cmp]);
    type Probe = { buildPanelRenderInfos(): { instanceId: string; viewport: ViewportState }[] };
    const vp = (chart as unknown as Probe).buildPanelRenderInfos().find((p) => p.instanceId === cmp)!.viewport;
    // Its pane's scale holds the other symbol's prices, ten times the chart's.
    expect(vp.priceRange.min).toBeGreaterThan(900);
    chart.removeIndicator(cmp);
    expect(chart.getIndicatorPanes()).toEqual([]);
  });

  it('asks again when an indicator switches to a symbol it hasn’t got', () => {
    const asked: string[] = [];
    chart.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    chart.setSymbolSeries('B', other);
    const cmp = chart.addIndicator('compareSymbol', { symbol: 'B' })!;
    chart.updateIndicator(cmp, { symbol: 'C' });
    expect(asked).toEqual(['C']);
    expect(chart.getRequiredSymbols()).toEqual(['C']);
  });

  it('keeps the symbol in a saved state, and asks for it after a load', () => {
    chart.setSymbolSeries('B', other);
    chart.addIndicator('spread', { symbol: 'B' });
    const saved = chart.saveState()!;
    const fresh = new Chart(sizedHost(), {});
    fresh.setData(main);
    const asked: string[] = [];
    fresh.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    fresh.loadState(saved);
    expect(asked).toEqual(['B']);
    fresh.destroy();
  });
});

/** A plugin that reads the symbols its `symbols` input names ('A,B'), and plots the first one's last close it was given. */
class Reader extends IndicatorBase {
  readonly descriptor = { id: 'reader', name: 'Reader', placement: 'panel' as const, defaultConfig: { symbols: 'B' } };
  /** Whether it has said its symbols yet: one computed elsewhere knows them only once it ran. */
  known = true;
  host: IndicatorPluginHost | null = null;
  /** The config it was computed with last: the chart's own, which `host.recompute` names. */
  config: IndicatorConfig | null = null;
  connect(host: IndicatorPluginHost) {
    this.host = host;
  }
  symbolsOf(config: IndicatorConfig): string[] {
    return this.known ? String(config.params.symbols).split(',') : [];
  }
  calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
    this.config = config;
    const first = context?.symbolSeries(String(config.params.symbols).split(',')[0]);
    const close = first?.at(-1)?.close;
    return { values: new IndicatorValueMap(), series: data.map(() => (close === undefined ? null : { value: close })) };
  }
}

describe('a plugin of the app’s that reads other symbols', () => {
  it('asks for each symbol it names, and is computed with their bars once given', () => {
    const asked: string[] = [];
    chart.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    chart.registerIndicator(new Reader());
    const id = chart.addIndicator('reader', { symbols: 'B,C' })!;
    expect(asked).toEqual(['B', 'C']);
    expect(chart.getRequiredSymbols()).toEqual(['B', 'C']);
    expect(values(id).at(-1)).toBeNull();
    chart.setSymbolSeries('B', other);
    expect(values(id).at(-1)).toBe(other.at(-1)!.close);
  });

  it('asks for a symbol it names only once computed with another’s bars', () => {
    const asked: string[] = [];
    chart.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    /** Names C once it has been computed with B's bars: a script that goes through symbols as it runs. */
    class Chain extends Reader {
      sawB = false;
      override symbolsOf(): string[] {
        return this.sawB ? ['B', 'C'] : ['B'];
      }
      override calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
        if (context?.symbolSeries('B')) this.sawB = true;
        return super.calculate(data, config, context);
      }
    }
    chart.registerIndicator(new Chain());
    chart.addIndicator('reader', { symbols: 'B' });
    expect(asked).toEqual(['B']);
    chart.setSymbolSeries('B', other);
    expect(asked).toEqual(['B', 'C']);
    // C's fetch failed: computing again does not ask for it again, nor in a loop.
    chart.setSymbolSeries('C', null);
    chart.setSymbolSeries('B', other.slice(0, 20));
    expect(asked).toEqual(['B', 'C']);
  });

  it('asks for a symbol it names first on a bar that streamed in', () => {
    const asked: string[] = [];
    chart.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    /** Names C once it has been computed on more bars than were loaded. */
    class Later extends Reader {
      bars = 0;
      override symbolsOf(): string[] {
        return this.bars > main.length ? ['B', 'C'] : ['B'];
      }
      override calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
        this.bars = data.length;
        return super.calculate(data, config, context);
      }
    }
    chart.registerIndicator(new Later());
    chart.addIndicator('reader', { symbols: 'B' });
    expect(asked).toEqual(['B']);
    chart.appendBar(bar(T0 + main.length * HOUR, 200));
    expect(asked).toEqual(['B', 'C']);
  });

  it('asks for a symbol it names first on a bar a stream started', async () => {
    const asked: string[] = [];
    chart.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    /** Names C once it has been computed on more bars than were loaded. */
    class Later extends Reader {
      bars = 0;
      override symbolsOf(): string[] {
        return this.bars > main.length ? ['B', 'C'] : ['B'];
      }
      override calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
        this.bars = data.length;
        return super.calculate(data, config, context);
      }
    }
    const listeners = new Set<DataAdapterListener>();
    const adapter = {
      name: 'stream',
      connect: () => {},
      disconnect: () => {},
      getConnectionState: () => 'connected' as const,
      fetchHistory: async () => main,
      on: (_event: string, listener: DataAdapterListener) => void listeners.add(listener),
      off: (_event: string, listener: DataAdapterListener) => void listeners.delete(listener),
    } as unknown as DataAdapter;
    chart.registerIndicator(new Later());
    chart.addIndicator('reader', { symbols: 'B' });
    await chart.connect({ adapter, symbol: 'AAA', timeframe: '1h' });
    expect(asked).toEqual(['B']);
    for (const listener of listeners) listener({ type: 'bar', data: { bar: bar(T0 + main.length * HOUR, 200), closed: false }, timestamp: 0 });
    await Promise.resolve();
    expect(asked).toEqual(['B', 'C']);
  });

  it('asks for the symbols it names only once it has run, when it says them then', () => {
    const asked: string[] = [];
    chart.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    const reader = new Reader();
    reader.known = false;
    chart.registerIndicator(reader);
    chart.addIndicator('reader', { symbols: 'B' });
    expect(asked).toEqual([]);
    reader.known = true;
    reader.host!.recompute(reader.config!);
    expect(asked).toEqual(['B']);
  });
});

describe('compare lines and the auto scale', () => {
  it('fits the price scale to the compare lines on it', () => {
    chart.setCompareMode('absolute');
    // On the price scale with the bars: what it fits there.
    chart.setCompareScale('right');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    chart.fitContent?.();
    chart.resize();
    const { max } = (chart as unknown as { viewport: { getState(): ViewportState } }).viewport.getState().priceRange;
    expect(max).toBeGreaterThan(1000);
  });
});

describe('percent compares on a percent scale', () => {
  const state = () => (chart as unknown as { viewport: { getState(): ViewportState } }).viewport.getState();
  const lines = () => (chart as unknown as { compareRenderer: CompareRenderer }).compareRenderer;
  /** The first bar on screen. */
  const first = () => Math.max(0, state().visibleRange.from);

  it('reads a later-starting symbol’s own change on a percent scale', () => {
    chart.setScaleMode('percentage');
    // Its bars start ten bars into the screen, flat: 0% all along.
    chart.addCompareSymbol('b', 'B', main.slice(first() + 10).map((b) => bar(b.time, 50)), '#f00');
    const range = lines().getPriceRange(chart.getData(), state())!;
    expect(range.min / state().scaleBaseline!).toBeCloseTo(1);
    expect(range.max / state().scaleBaseline!).toBeCloseTo(1);
  });

  it('gives each compare’s close and its change since its first bar on screen', () => {
    const start = first() + 10;
    chart.addCompareSymbol('b', 'B', main.slice(start).map((b, k) => bar(b.time, 50 + k)), '#f00');
    const [at] = chart.getCompareValues(start + 10);
    expect(at).toMatchObject({ id: 'b', label: 'B', color: '#f00', visible: true, close: 60, stale: false });
    expect(at.change).toBeCloseTo(20);
    // Before its first bar it has nothing to say.
    expect(chart.getCompareValues(start - 1)[0]).toMatchObject({ close: null, change: null });
    // The last bar by default.
    expect(chart.getCompareValues()[0].close).toBe(50 + main.length - 1 - start);
  });

  it('gives a compare’s last close after the main streams on', () => {
    chart.addCompareSymbol('b', 'B', main.map((b) => bar(b.time, 50)), '#f00');
    for (let i = 0; i < 3; i++) chart.appendBar(bar(T0 + (main.length + i) * HOUR, 200 + i));
    const [at] = chart.getCompareValues();
    expect(at.close).toBe(50);
    expect(at.stale).toBe(true);
  });

  it('draws a compare line in another colour, and passes over an id it hasn’t got', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    chart.setCompareColor('b', '#0af');
    const told: unknown[] = [];
    chart.on('compareChange', (e) => told.push(e.payload));
    chart.setCompareColor('nope', '#000');
    expect(told).toEqual([]);
    chart.setCompareColor('b', '#0af');
    expect(told).toEqual([{ id: 'b', change: 'color' }]);
    expect(chart.getCompareValues().map((v) => [v.id, v.color])).toEqual([['b', '#0af']]);
  });

  it('hides a compare line, and leaves it out of the auto scale', () => {
    chart.setCompareMode('absolute');
    // On the price scale with the bars: what it fits there.
    chart.setCompareScale('right');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    chart.setCompareVisible('b', false);
    expect(chart.getCompareValues()[0].visible).toBe(false);
    expect(state().priceRange.max).toBeLessThan(1000);
    chart.setCompareVisible('b', true);
    expect(state().priceRange.max).toBeGreaterThan(1000);
  });

  it('fits the price scale to a percent line on the first bar on screen after a pan', () => {
    const long = Array.from({ length: 300 }, (_, i) => bar(T0 + i * HOUR, 100 + i));
    chart.setData(long);
    // Falling fast: its line goes well under the bars on screen.
    chart.setCompareMode('percent');
    chart.addCompareSymbol('b', 'B', long.map((b, i) => bar(b.time, 1000 - 3 * i)), '#f00');
    chart.scrollBars(-150);
    const range = lines().getPriceRange(chart.getData(), state())!;
    expect(state().priceRange.min).toBeLessThanOrEqual(range.min);
    expect(state().priceRange.max).toBeGreaterThanOrEqual(range.max);
  });
});

describe('compares on chart types whose bars carry no time', () => {
  const state = () => (chart as unknown as { viewport: { getState(): ViewportState } }).viewport.getState();
  /** The compare renderer the next frames draw with, null when they draw none. */
  const drawnWith = () => {
    let drawn: unknown = 'never set';
    const engine = (chart as unknown as { engine: { setRenderContext(ctx: { compareRenderer: unknown }): void } }).engine;
    const original = engine.setRenderContext.bind(engine);
    engine.setRenderContext = (ctx) => {
      drawn = ctx.compareRenderer;
      original(ctx);
    };
    return () => drawn;
  };

  it('draws no compare line on bricks, lines or columns, nor fits the scale to one', () => {
    chart.setCompareMode('absolute');
    // On the price scale with the bars: what it fits there.
    chart.setCompareScale('right');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    const drawn = drawnWith();
    for (const type of ['renko', 'lineBreak', 'kagi', 'pointAndFigure', 'rangeBars'] as const) {
      chart.setChartType(type);
      expect(drawn(), type).toBeNull();
      expect(state().priceRange.max, type).toBeLessThan(1000);
    }
    // Heikin-Ashi keeps a bar per data bar, and its times.
    chart.setChartType('heikinAshi');
    expect(drawn()).not.toBeNull();
    expect(state().priceRange.max).toBeGreaterThan(1000);
  });

  it('draws no indicator that reads another symbol there: on its own scale, in a pane, as a spread or ratio', () => {
    chart.setSymbolSeries('B', other);
    const scale = chart.addIndicator('compareSymbol', { symbol: 'B' }, 'bottom', { scale: 'left' })!;
    const pane = chart.addIndicator('compareSymbolPane', { symbol: 'B' })!;
    const ratio = chart.addIndicator('spread', { symbol: 'B', mode: 'ratio' })!;
    const ema = chart.addIndicator('ema', { period: 5 })!;
    const shown = () => Object.fromEntries(chart.getActiveIndicators().map((a) => [a.instanceId, a.shown]));
    const offType = () => chart.getActiveIndicators().filter((a) => a.offChartType).map((a) => a.instanceId);
    for (const type of ['renko', 'kagi', 'lineBreak', 'pointAndFigure', 'rangeBars'] as const) {
      chart.setChartType(type);
      expect(shown(), type).toEqual({ [scale]: false, [pane]: false, [ratio]: false, [ema]: true });
      expect(offType(), type).toEqual([scale, pane, ratio]);
      // The left scale held the other symbol: nothing on it there.
      expect(chart.isLeftPriceScaleShown(), type).toBe(false);
    }
    chart.setChartType('candlestick');
    expect(shown()).toEqual({ [scale]: true, [pane]: true, [ratio]: true, [ema]: true });
    expect(offType()).toEqual([]);
  });

  it('takes the panes of the indicators it leaves off away there, and gives them back on candles', () => {
    chart.setSymbolSeries('B', other);
    const pane = chart.addIndicator('compareSymbolPane', { symbol: 'B' })!;
    const corr = chart.addIndicator('correlation', { symbol: 'B' })!;
    const rsi = chart.addIndicator('rsi')!;
    const panes = () => chart.getIndicatorPanes().map((p) => p.instanceId);
    expect(panes()).toEqual([pane, corr, rsi]);
    const plotHeight = chart.getPlotRect().height;
    chart.setChartType('renko');
    // Nothing to draw in them there: no empty panes with a made-up scale, and the plot has their room.
    expect(panes()).toEqual([rsi]);
    expect(chart.getPlotRect().height).toBeGreaterThan(plotHeight);
    chart.setChartType('candlestick');
    expect(panes()).toEqual([pane, corr, rsi]);
  });

  it('gives each compare’s close at the latest bar there, and no change, whatever bar is asked for', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    chart.setChartType('renko');
    const values = [chart.getCompareValues(), chart.getCompareValues(0)];
    for (const [at] of values) {
      expect(at).toMatchObject({ id: 'b', close: other[other.length - 1].close, change: null, stale: false });
    }
  });
});

describe('a pane in percent', () => {
  it('labels a pane in percent of its first value on screen, and keeps it in a saved state', () => {
    chart.setSymbolSeries('B', other);
    const cmp = chart.addIndicator('compareSymbol', { symbol: 'B' })!;
    // Into a pane of its own.
    const spread = chart.addIndicator('spread', { symbol: 'B' })!;
    expect(chart.setPaneScale(spread, { percent: true })).toBe(true);
    expect(chart.getPaneScale(spread)).toEqual({ log: false, invert: false, percent: true });
    type Probe = { buildPanelRenderInfos(): { instanceId: string; viewport: ViewportState }[] };
    const vp = (chart as unknown as Probe).buildPanelRenderInfos().find((p) => p.instanceId === spread)!.viewport;
    expect(vp.scaleMode).toBe('percentage');
    expect(vp.scaleBaseline).toBeDefined();
    chart.loadState(chart.saveState()!);
    const now = chart.getIndicatorPanes()[0].instanceId;
    expect(chart.getPaneScale(now).percent).toBe(true);
    expect(cmp).toBeTruthy();
  });
});

describe('correlation with another symbol', () => {
  it('asks for the symbol, and draws the correlation once its bars are given', () => {
    const asked: string[] = [];
    chart.on('symbolSeriesRequest', (e) => asked.push(e.payload.symbol));
    const id = chart.addIndicator('correlation', { symbol: 'C', length: 10 })!;
    chart.addIndicator('correlationlog', { symbol: 'D', length: 10 });
    expect(asked).toEqual(['C', 'D']);
    expect(chart.getRequiredSymbols().sort()).toEqual(['C', 'D']);
    // The main series climbs one an hour: a symbol climbing with it correlates fully.
    chart.setSymbolSeries('C', main.map((b) => bar(b.time, b.close * 3)));
    expect(values(id).at(-1)).toBeCloseTo(1, 9);
  });
});

describe('a compare line’s changes', () => {
  it('are told as compareChange: added, its bars, shown or hidden, taken off', () => {
    const changes: unknown[] = [];
    chart.on('compareChange', (e) => changes.push(e.payload));
    chart.addCompareSymbol('cmp_B', 'B', other, '#b552c9');
    chart.updateCompareData('cmp_B', other.slice(1));
    chart.setCompareVisible('cmp_B', false);
    chart.removeCompareSymbol('cmp_B');
    expect(changes).toEqual([
      { id: 'cmp_B', change: 'add' }, { id: 'cmp_B', change: 'data' }, { id: 'cmp_B', change: 'visible' }, { id: 'cmp_B', change: 'remove' },
    ]);
  });

  it('are each told as taken off when they are cleared', () => {
    chart.addCompareSymbol('cmp_B', 'B', other, '#b552c9');
    chart.addCompareSymbol('cmp_C', 'C', other, '#1398a8');
    const changes: unknown[] = [];
    chart.on('compareChange', (e) => changes.push(e.payload));
    chart.clearCompareSymbols();
    expect(changes).toEqual([{ id: 'cmp_B', change: 'remove' }, { id: 'cmp_C', change: 'remove' }]);
    chart.clearCompareSymbols();
    expect(changes).toHaveLength(2);
  });
});

describe('compare lines and a change of the price scale', () => {
  const state = () => (chart as unknown as { viewport: { getState(): ViewportState } }).viewport.getState();
  const lines = () => (chart as unknown as { compareRenderer: CompareRenderer }).compareRenderer;
  /** The price the compare line is drawn at, at the last bar on screen. */
  const drawnAt = () => {
    const at = lines() as unknown as { line(sym: unknown, data: DataSeries, vp: ViewportState): { priceAt(i: number): number | null } | null };
    const last = Math.min(chart.getData().length - 1, state().visibleRange.to);
    return { price: at.line(lines().getSymbols()[0], chart.getData(), state())!.priceAt(last)!, close: other.filter((b) => b.time <= main[last].time).at(-1)!.close };
  };

  it('draws the lines at their own prices on a scale of prices, and rebased on one of change', () => {
    chart.setScaleMode('percentage');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(drawnAt().price).not.toBe(drawnAt().close);
    chart.setScaleMode('regular');
    expect(drawnAt().price).toBe(drawnAt().close);
    chart.setScaleMode('indexedTo100');
    expect(lines().getMode()).toBe('percent');
    chart.setLogScale(true);
    expect(drawnAt().price).toBe(drawnAt().close);
    chart.setScaleMode('percentage');
    chart.setLogScale(false);
    expect(lines().getMode()).toBe('absolute');
  });

  it('starts in the way its scale reads, and keeps a mode set by setCompareMode until the scale changes', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    // A regular scale reads prices: the line is at B's.
    expect(drawnAt().price).toBe(drawnAt().close);
    chart.setCompareMode('percent');
    chart.setScaleMode('regular');
    expect(lines().getMode()).toBe('percent');
    chart.setScaleMode('percentage');
    expect(lines().getMode()).toBe('percent');
    chart.setCompareMode('absolute');
    chart.setScaleMode('percentage');
    expect(lines().getMode()).toBe('absolute');
    chart.setScaleMode('regular');
    expect(lines().getMode()).toBe('absolute');
  });

  it('starts at the prices on a log scale given at the start', () => {
    chart.destroy();
    chart = new Chart(host, { logScale: true });
    chart.setData(main);
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(drawnAt().price).toBe(drawnAt().close);
  });

});
