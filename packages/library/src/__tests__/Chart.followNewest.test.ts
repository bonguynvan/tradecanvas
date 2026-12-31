// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { OHLCBar, ViewportState } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const MINUTE = 60_000;
const bar = (i: number, close = 100.5): OHLCBar => ({ time: i * MINUTE, open: 100, high: Math.max(101, close), low: Math.min(99, close), close, volume: 1 });
const bars = (n: number, from = 0): OHLCBar[] => Array.from({ length: n }, (_, i) => bar(from + i));

type Inside = { viewport: { getState(): ViewportState; getEndDistance(): number } };
const vp = (chart: Chart) => (chart as unknown as Inside).viewport;
const slot = (chart: Chart) => vp(chart).getState().barWidth + vp(chart).getState().barSpacing;
/** Where bar `i` begins in the plot, px. */
const xOf = (chart: Chart, i: number) => i * slot(chart) - vp(chart).getState().offset;

let host: HTMLDivElement;
let chart: Chart;
let lessMotion = false;

beforeEach(() => {
  vi.useFakeTimers();
  installChartStubs();
  // Frames told the fake clock's time.
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 16));
  lessMotion = false;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: lessMotion && query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
  host = sizedHost(1000, 500);
  chart = new Chart(host, { chartType: 'candlestick' });
  chart.setData(bars(1000));
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('new bars while the newest is on view', () => {
  it('keep it where it was on screen, with more room past it than at rest', () => {
    chart.scrollBars(20);
    const x = xOf(chart, 999);
    chart.appendBar(bar(1000));
    expect(xOf(chart, 1000)).toBeCloseTo(x, 6);
    chart.appendBars(bars(3, 1001));
    expect(xOf(chart, 1003)).toBeCloseTo(x, 6);
  });

  it('keep it where it was on screen, a few bars short of its rest', () => {
    chart.scrollBars(-4);
    const x = xOf(chart, 999);
    expect(chart.isLatestBarVisible()).toBe(true);
    chart.appendBar(bar(1000));
    expect(xOf(chart, 1000)).toBeCloseTo(x, 6);
  });

  it('leave a view of older bars as it is', () => {
    chart.scrollBars(-300);
    const x = xOf(chart, 600);
    expect(chart.isLatestBarVisible()).toBe(false);
    chart.appendBar(bar(1000));
    expect(xOf(chart, 600)).toBeCloseTo(x, 6);
  });

  it('move nothing with auto-scroll off', () => {
    chart.setAutoScroll(false);
    chart.scrollBars(20);
    const x = xOf(chart, 999);
    chart.appendBar(bar(1000));
    expect(xOf(chart, 999)).toBeCloseTo(x, 6);
  });
});

describe('scrollToEnd', () => {
  const rest = () => vp(chart).getEndDistance();

  it('is there at once unless told to glide', () => {
    chart.scrollBars(-300);
    chart.scrollToEnd();
    expect(rest()).toBe(0);
  });

  it('glides over the last stretch, the newest bar at rest at the end', () => {
    chart.scrollBars(-300);
    chart.scrollToEnd({ animate: true });
    vi.advanceTimersByTime(80);
    const part = rest();
    expect(part).toBeLessThan(0);
    // A long way off, it goes through no more than a plot or two of bars.
    expect(part).toBeGreaterThan(-2 * vp(chart).getState().chartRect.width);
    vi.advanceTimersByTime(1000);
    expect(rest()).toBeCloseTo(0, 6);
    expect(chart.isLatestBarVisible()).toBe(true);
  });

  it('gets there with bars coming in on the way', () => {
    chart.scrollBars(-300);
    chart.scrollToEnd({ animate: true });
    vi.advanceTimersByTime(48);
    chart.appendBar(bar(1000));
    vi.advanceTimersByTime(100);
    chart.appendBar(bar(1001));
    vi.advanceTimersByTime(1000);
    expect(rest()).toBeCloseTo(0, 6);
  });

  it('stops where the chart is taken somewhere else on the way', () => {
    chart.scrollBars(-300);
    chart.scrollToEnd({ animate: true });
    vi.advanceTimersByTime(48);
    chart.goToTime(100 * MINUTE);
    const x = xOf(chart, 100);
    vi.advanceTimersByTime(1000);
    expect(xOf(chart, 100)).toBeCloseTo(x, 6);
  });

  it('is there at once for a reader who asked for less motion', () => {
    lessMotion = true;
    chart.scrollBars(-300);
    chart.scrollToEnd({ animate: true });
    expect(rest()).toBe(0);
  });

  it('is quiet once the chart is gone', () => {
    chart.scrollBars(-300);
    chart.scrollToEnd({ animate: true });
    chart.destroy();
    expect(() => vi.advanceTimersByTime(1000)).not.toThrow();
  });
});

describe('scalePriceOnly', () => {
  const range = () => vp(chart).getState().priceRange;
  const span = () => range().max - range().min;

  it('fits the scale to the bars and lets the lines over them run off it', () => {
    const plain = span();
    // An average over bars from far lower prices than those on view.
    chart.setData([...Array.from({ length: 700 }, (_, i) => ({ ...bar(i), open: 10, high: 11, low: 9, close: 10 })), ...bars(300, 700)]);
    chart.addIndicator('sma', { period: 600 });
    vi.advanceTimersByTime(100);
    expect(chart.isScalePriceOnly()).toBe(false);
    const withLine = span();
    expect(withLine).toBeGreaterThan(plain * 2);
    chart.setScalePriceOnly(true);
    expect(chart.isScalePriceOnly()).toBe(true);
    expect(span()).toBeLessThan(withLine / 2);
    chart.setScalePriceOnly(false);
    expect(span()).toBeCloseTo(withLine, 6);
  });

  it('is an option too', () => {
    const other = new Chart(sizedHost(600, 300), { scalePriceOnly: true });
    expect(other.isScalePriceOnly()).toBe(true);
    other.destroy();
  });
});
