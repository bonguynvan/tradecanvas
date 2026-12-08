// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DataSeries, IndicatorComputeContext, IndicatorConfig, IndicatorIntervalRead, IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const MINUTE = 60_000;
const T0 = Date.UTC(2026, 0, 5);
const bar = (time: number, close: number, volume = 1): OHLCBar => ({ time, open: close, high: close + 1, low: close - 1, close, volume });
/** Five-minute bars, and the minutes inside them. */
const main: OHLCBar[] = Array.from({ length: 12 }, (_, i) => bar(T0 + i * 5 * MINUTE, 100 + i));
const minutes: OHLCBar[] = Array.from({ length: 60 }, (_, i) => bar(T0 + i * MINUTE, 100, i));

/** The largest one-minute volume inside each bar, of the chart's symbol or of `symbol`. */
class Inside extends IndicatorBase {
  readonly descriptor = { id: 'inside', name: 'Inside', placement: 'panel' as const, defaultConfig: { symbol: '' } };
  intervalsOf(config: IndicatorConfig): IndicatorIntervalRead[] {
    return [{ interval: '1m', ...(config.params.symbol ? { symbol: String(config.params.symbol) } : {}) }];
  }
  calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
    const inner = context?.intervalSeries?.('1m', String(config.params.symbol) || undefined) ?? [];
    const series = data.map((b) => {
      const within = inner.filter((m) => m.time >= b.time && m.time < b.time + 5 * MINUTE);
      return within.length === 0 ? null : { value: Math.max(...within.map((m) => m.volume ?? 0)) };
    });
    return { values: new IndicatorValueMap(), series };
  }
}

let host: HTMLDivElement;
let chart: Chart;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, {});
  chart.setData(main);
  chart.registerIndicator(new Inside());
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const values = (id: string) => chart.getIndicatorOutput(id)?.series?.map((v) => v?.value ?? null) ?? [];
const asking = () => {
  const asked: { interval: string; symbol?: string }[] = [];
  chart.on('intervalSeriesRequest', (e) => asked.push(e.payload));
  return asked;
};

describe('bars at another interval an indicator reads', () => {
  it('are asked for once, and the indicator is computed with them once given', () => {
    const asked = asking();
    const id = chart.addIndicator('inside')!;
    expect(asked).toEqual([{ interval: '1m' }]);
    expect(chart.getRequiredIntervals()).toEqual([{ interval: '1m' }]);
    expect(values(id).every((v) => v === null)).toBe(true);

    chart.setIntervalSeries('1m', minutes);
    expect(values(id).slice(0, 3)).toEqual([4, 9, 14]);
    expect(chart.getIntervalSeries('1m')).toHaveLength(60);
    // A second reader: nothing more to ask.
    chart.addIndicator('inside');
    expect(asked).toHaveLength(1);
  });

  it("keep another symbol's apart from the chart's own", () => {
    const asked = asking();
    const id = chart.addIndicator('inside', { symbol: 'ETH' })!;
    expect(asked).toEqual([{ interval: '1m', symbol: 'ETH' }]);
    chart.setIntervalSeries('1m', minutes);
    expect(values(id).every((v) => v === null)).toBe(true);
    chart.setIntervalSeries('1m', minutes, 'ETH');
    expect(values(id)[0]).toBe(4);
    expect(chart.getIntervalSeries('1m', 'ETH')).toHaveLength(60);
  });

  it("forget the chart's own when it shows another symbol, and ask again", () => {
    chart.setSymbol('BTC');
    const id = chart.addIndicator('inside')!;
    chart.setIntervalSeries('1m', minutes);
    chart.setIntervalSeries('1m', minutes, 'ETH');
    const asked = asking();
    chart.setSymbol('SOL');
    expect(chart.getIntervalSeries('1m')).toBeNull();
    expect(chart.getIntervalSeries('1m', 'ETH')).toHaveLength(60);
    expect(asked).toEqual([{ interval: '1m' }]);
    expect(values(id).every((v) => v === null)).toBe(true);
  });

  it("keep the chart's own given before it knew its symbol's name, as that symbol's", () => {
    const id = chart.addIndicator('inside')!;
    chart.setIntervalSeries('1m', minutes);
    const asked = asking();
    chart.setSymbol('BTC');
    expect(chart.getIntervalSeries('1m')).toHaveLength(60);
    expect(asked).toEqual([]);
    expect(values(id)[0]).toBe(4);
  });

  it('are forgotten with null', () => {
    const id = chart.addIndicator('inside')!;
    chart.setIntervalSeries('1m', minutes);
    chart.setIntervalSeries('1m', null);
    expect(chart.getIntervalSeries('1m')).toBeNull();
    expect(values(id).every((v) => v === null)).toBe(true);
  });
});
