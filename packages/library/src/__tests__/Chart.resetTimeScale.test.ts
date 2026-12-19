// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { OHLCBar, ViewportState } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const MINUTE = 60_000;

function bars(n: number): OHLCBar[] {
  return Array.from({ length: n }, (_, i) => ({ time: i * 5 * MINUTE, open: 100, high: 101, low: 99, close: 100.5, volume: 1 }));
}

type Inside = { viewport: { getState(): ViewportState; isAtEnd(): boolean } };
const slot = (chart: Chart) => {
  const s = (chart as unknown as Inside).viewport.getState();
  return s.barWidth + s.barSpacing;
};
const atEnd = (chart: Chart) => (chart as unknown as Inside).viewport.isAtEnd();

let host: HTMLDivElement;
let chart: Chart;

beforeEach(() => {
  installChartStubs();
  host = sizedHost(1000, 500);
  chart = new Chart(host, { chartType: 'candlestick' });
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Chart.resetTimeScale', () => {
  it('goes back to the bars’ width the chart opened at, at the newest bars, where fitContent shows them all', () => {
    chart.setData(bars(2000));
    const opened = slot(chart);
    chart.fitContent();
    expect(slot(chart)).toBeLessThan(opened);
    chart.scrollBars(-300);
    chart.resetTimeScale();
    expect(slot(chart)).toBeCloseTo(opened, 6);
    expect(atEnd(chart)).toBe(true);
  });

  it('changes nothing with no bars', () => {
    expect(() => chart.resetTimeScale()).not.toThrow();
  });
});
