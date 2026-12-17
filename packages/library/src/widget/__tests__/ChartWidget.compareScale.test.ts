// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { DataAdapter, DataSeries, OHLCBar, ViewportState } from '@tradecanvas/commons';
import type { CompareRenderer, CompareSymbol } from '@tradecanvas/core';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';
import { ChartWidget } from '../ChartWidget.js';

const MINUTE = 60_000;
const BARS = 60;
/** The chart's symbol, around 3,000, and the one compared with it, around 100,000, each climbing at its own pace. */
const series = (start: number, step: number): OHLCBar[] => Array.from({ length: BARS }, (_, i) => {
  const close = start + i * step;
  return { time: i * MINUTE, open: close, high: close + 1, low: close - 1, close, volume: 10 };
});
const ETH = series(3_000, 5);
const BTC = series(100_000, 400);
const BTC_LAST = BTC[BARS - 1].close;

const feed: DataAdapter = {
  name: 'fake',
  connect: () => {},
  disconnect: () => {},
  getConnectionState: () => 'connected',
  fetchHistory: async (symbol: string) => (symbol === 'BTC' ? BTC : ETH),
  on: () => {},
  off: () => {},
  dispose: () => {},
};

let host: HTMLDivElement;
let widget: ChartWidget;

const internals = () => widget.getChart() as unknown as {
  viewport: { getState(): ViewportState };
  compareRenderer: CompareRenderer & {
    line(sym: CompareSymbol, data: DataSeries, viewport: ViewportState): { priceAt(i: number): number | null } | null;
  };
};
/**
 * The price on the chart's scale the compare line is drawn at, at the last
 * bar: the scale puts it at that price's height.
 */
const lineEnd = () => {
  const { viewport, compareRenderer } = internals();
  const [sym] = compareRenderer.getSymbols();
  return compareRenderer.line(sym, widget.getChart().getData(), viewport.getState())!.priceAt(BARS - 1)!;
};
/** Where a rebased line is at the last bar: its change since its first bar on screen, from this chart's close there. */
const rebased = () => {
  const { viewport } = internals();
  const state = viewport.getState();
  const from = widget.getChart().getData()[Math.max(0, state.visibleRange.from)].close;
  return (state.scaleBaseline || from) * (1 + widget.getChart().getCompareValues(BARS - 1)[0].change! / 100);
};
const percentSwitch = () => host.querySelector<HTMLButtonElement>('[data-scale="percent"]')!;
const logSwitch = () => host.querySelector<HTMLButtonElement>('[data-scale="log"]')!;

beforeEach(async () => {
  localStorage.clear();
  installChartStubs();
  host = sizedHost();
  widget = new ChartWidget(host, { symbol: 'ETH', watchlist: false, timeframe: '1m', adapter: feed });
  await vi.waitFor(() => expect(widget.getChart().getData()).toHaveLength(BARS));
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a percent compare when the price scale changes', () => {
  it('draws the compared symbol at its own price once % is off, and at its change once % is back on', async () => {
    await widget.addCompareSymbol('BTC');
    expect(widget.getChart().getScaleMode()).toBe('percentage');
    // On the percent scale: BTC's change, from where ETH starts on screen.
    expect(lineEnd()).toBeCloseTo(rebased(), 6);

    percentSwitch().click();
    expect(widget.getChart().getScaleMode()).toBe('regular');
    // On prices: BTC's own last close, not its change put onto ETH's price.
    expect(lineEnd()).toBe(BTC_LAST);
    // On a scale of its own, on the left; the price scale is ETH's alone.
    expect(widget.getChart().isLeftPriceScaleShown()).toBe(true);
    expect(widget.getChart().getLeftPriceRange()!.min).toBeGreaterThan(ETH[BARS - 1].close * 10);
    expect(internals().viewport.getState().priceRange.max).toBeLessThan(BTC[0].close);
    // The legend reads the price the line is drawn at.
    expect(widget.getChart().getCompareValues()[0].close).toBe(BTC_LAST);

    percentSwitch().click();
    expect(widget.getChart().getScaleMode()).toBe('percentage');
    expect(lineEnd()).toBeCloseTo(rebased(), 6);
    // Back on the percent scale with the bars.
    expect(widget.getChart().isLeftPriceScaleShown()).toBe(false);
  });

  it('draws the compared symbol at its own price on a log scale', async () => {
    logSwitch().click();
    await widget.addCompareSymbol('BTC');
    expect(widget.getChart().getScaleMode()).toBe('logarithmic');
    expect(lineEnd()).toBe(BTC_LAST);
  });

  it('follows a scale given by the settings, a layout or code', async () => {
    await widget.addCompareSymbol('BTC');
    widget.setSettings({ scaleMode: 'logarithmic' });
    expect(lineEnd()).toBe(BTC_LAST);
    widget.getChart().setScaleMode('indexedTo100');
    expect(lineEnd()).toBeCloseTo(rebased(), 6);
    await widget.restoreLayout({ ...widget.captureLayout(), scaleMode: 'logarithmic' });
    expect(widget.getChart().getScaleMode()).toBe('logarithmic');
    expect(lineEnd()).toBe(BTC_LAST);
    widget.getChart().setScaleMode('percentage');
    expect(lineEnd()).toBeCloseTo(rebased(), 6);
    widget.getChart().setScaleMode('regular');
    expect(lineEnd()).toBe(BTC_LAST);
  });

  it('puts the line back at its change on an undo of % off, and at its price on the redo', async () => {
    await widget.addCompareSymbol('BTC');
    percentSwitch().click();
    expect(lineEnd()).toBe(BTC_LAST);
    widget.getChart().undo();
    expect(widget.getChart().getScaleMode()).toBe('percentage');
    expect(lineEnd()).toBeCloseTo(rebased(), 6);
    widget.getChart().redo();
    expect(lineEnd()).toBe(BTC_LAST);
  });

  it('draws the line at its change again back from Renko', async () => {
    await widget.addCompareSymbol('BTC');
    widget.getChart().setChartType('renko');
    widget.getChart().setChartType('candlestick');
    expect(widget.getChart().getScaleMode()).toBe('percentage');
    expect(lineEnd()).toBeCloseTo(rebased(), 6);
  });

  it('keeps each line at its price when a compare is taken off and another added after % off', async () => {
    await widget.addCompareSymbol('BTC');
    percentSwitch().click();
    (widget as unknown as { comparing: { handleRemoveCompare(id: string): void } }).comparing.handleRemoveCompare('cmp_BTC');
    await widget.addCompareSymbol('BTC');
    // The first compare again: the scale is held in percent once more.
    expect(widget.getChart().getScaleMode()).toBe('percentage');
    expect(lineEnd()).toBeCloseTo(rebased(), 6);
    percentSwitch().click();
    expect(lineEnd()).toBe(BTC_LAST);
  });
});
