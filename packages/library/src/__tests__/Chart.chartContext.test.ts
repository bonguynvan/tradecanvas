// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DataSeries, IndicatorConfig, IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { DARK_THEME, LIGHT_THEME } from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';
import { VISIBLE_RANGE_MAX_WAIT_MS, VISIBLE_RANGE_SETTLE_MS } from '../model/chartContext.js';

const MINUTE = 60_000;
const T0 = Date.UTC(2026, 0, 5);
const bars: OHLCBar[] = Array.from({ length: 300 }, (_, i) => ({ time: T0 + i * MINUTE, open: 100, high: 101, low: 99, close: 100, volume: 1 }));

/** Records the colours and the bars in view it was computed with. */
class Probe extends IndicatorBase {
  seen: { colors: IndicatorConfig['chartColors']; range: IndicatorConfig['visibleRange'] }[] = [];
  readonly descriptor = { id: 'probe', name: 'Probe', placement: 'overlay' as const, defaultConfig: {}, readsChartColors: true, readsVisibleRange: true };
  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    this.seen.push({ colors: config.chartColors, range: config.visibleRange });
    return { values: new IndicatorValueMap(), series: data.map(() => ({ value: 1 })) };
  }
}

let host: HTMLDivElement;
let chart: Chart;
let probe: Probe;

beforeEach(() => {
  vi.useFakeTimers();
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { theme: 'dark' });
  chart.setData(bars);
  probe = new Probe();
  chart.registerIndicator(probe);
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const last = () => probe.seen[probe.seen.length - 1];

describe("the chart's colours, told to the indicators that read them", () => {
  it('are the theme’s background and text, and a new theme computes them again', () => {
    const id = chart.addIndicator('probe')!;
    chart.getIndicatorOutput(id);
    expect(last().colors).toEqual({ background: DARK_THEME.background, foreground: DARK_THEME.text });
    chart.setTheme('light');
    vi.runOnlyPendingTimers();
    chart.getIndicatorOutput(id);
    expect(last().colors).toEqual({ background: LIGHT_THEME.background, foreground: LIGHT_THEME.text });
  });
});

describe('the bars in view, told to the indicators that read them', () => {
  it('are the times of the first and last bar in view, a moment after the view stops moving', () => {
    const id = chart.addIndicator('probe')!;
    chart.getIndicatorOutput(id);
    // Known from its first computation.
    expect(probe.seen[0].range).toEqual(chart.getVisibleTimeRange());
    vi.advanceTimersByTime(VISIBLE_RANGE_SETTLE_MS + 10);
    chart.getIndicatorOutput(id);
    expect(last().range).toEqual(chart.getVisibleTimeRange());
    const before = probe.seen.length;
    chart.setVisibleRange(bars[50].time, bars[120].time);
    vi.advanceTimersByTime(VISIBLE_RANGE_SETTLE_MS / 2);
    chart.getIndicatorOutput(id);
    expect(probe.seen.length).toBe(before);
    vi.advanceTimersByTime(VISIBLE_RANGE_SETTLE_MS);
    chart.getIndicatorOutput(id);
    expect(last().range).toEqual(chart.getVisibleTimeRange());
    expect(last().range!.from).toBeLessThanOrEqual(bars[52].time);
  });

  it('are told now and then while the view never stays still, as a live chart following its newest bars', () => {
    const id = chart.addIndicator('probe')!;
    chart.getIndicatorOutput(id);
    const before = probe.seen.length;
    let time = bars[bars.length - 1].time;
    // A bar every 100 ms, each moving the view on by one.
    for (let i = 0; i < 12; i++) {
      time += MINUTE;
      chart.appendBar({ time, open: 100, high: 101, low: 99, close: 100, volume: 1 });
      vi.advanceTimersByTime(100);
    }
    chart.getIndicatorOutput(id);
    expect(probe.seen.length).toBeGreaterThan(before);
    expect(last().range!.to).toBeGreaterThan(bars[bars.length - 1].time);
    expect(12 * 100).toBeGreaterThan(VISIBLE_RANGE_MAX_WAIT_MS);
  });

  it('go back to unknown when the bars go', () => {
    const id = chart.addIndicator('probe')!;
    chart.getIndicatorOutput(id);
    expect(last().range).toBeDefined();
    chart.setData([]);
    vi.advanceTimersByTime(VISIBLE_RANGE_SETTLE_MS + 10);
    chart.setData(bars.slice(0, 50));
    chart.getIndicatorOutput(id);
    // Not the range of the bars that went: unknown till the new view settles.
    expect(last().range?.to ?? 0).toBeLessThanOrEqual(bars[49].time);
  });
});
