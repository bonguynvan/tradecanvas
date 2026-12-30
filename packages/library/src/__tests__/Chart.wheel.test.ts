// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { OHLCBar, ViewportState } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const MINUTE = 60_000;
const bars = (n: number): OHLCBar[] =>
  Array.from({ length: n }, (_, i) => ({ time: i * 5 * MINUTE, open: 100, high: 101 + (i % 7), low: 99 - (i % 5), close: 100.5, volume: 1 }));

type Inside = { viewport: { getState(): ViewportState; isAtEnd(): boolean } };
const state = (chart: Chart) => (chart as unknown as Inside).viewport.getState();
const slot = (chart: Chart) => state(chart).barWidth + state(chart).barSpacing;
const priceSpan = (chart: Chart) => state(chart).priceRange.max - state(chart).priceRange.min;
const atEnd = (chart: Chart) => (chart as unknown as Inside).viewport.isAtEnd();

let host: HTMLDivElement;
let chart: Chart;

const wheel = (init: WheelEventInit): WheelEvent => {
  const e = new WheelEvent('wheel', { cancelable: true, bubbles: true, ...init });
  host.dispatchEvent(e);
  return e;
};
/** A point in the plot, on the price axis beside it, and on the time axis under it. */
const inPlot = () => ({ clientX: chart.getPlotRect().x + 200, clientY: chart.getPlotRect().y + 100 });
const onPriceAxis = () => ({ clientX: chart.getPlotRect().x + chart.getPlotRect().width + 20, clientY: chart.getPlotRect().y + 100 });
const onTimeAxis = () => ({ clientX: chart.getPlotRect().x + 200, clientY: 492 });

beforeEach(() => {
  vi.useFakeTimers();
  installChartStubs();
  host = sizedHost(1000, 500);
  host.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1000, bottom: 500, width: 1000, height: 500, x: 0, y: 0, toJSON: () => ({}) });
  chart = new Chart(host, { chartType: 'candlestick' });
  chart.setData(bars(2000));
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Chart — the wheel', () => {
  it('moves to older bars with a sideways wheel to the left, at the same zoom', () => {
    const before = { from: state(chart).visibleRange.from, slot: slot(chart) };
    wheel({ deltaX: -300, ...inPlot() });
    vi.advanceTimersByTime(50);
    expect(state(chart).visibleRange.from).toBeLessThan(before.from);
    expect(slot(chart)).toBeCloseTo(before.slot, 6);
    expect(atEnd(chart)).toBe(false);
  });

  it('zooms the time scale a tenth for a notch, and no more for a wheel that says it went further', () => {
    const before = slot(chart);
    wheel({ deltaY: -100, ...inPlot() });
    vi.advanceTimersByTime(50);
    const notch = slot(chart);
    expect(notch).toBeCloseTo(before * 1.1, 4);
    wheel({ deltaY: -900, ...inPlot() });
    vi.advanceTimersByTime(50);
    expect(slot(chart)).toBeCloseTo(notch * 1.1, 4);
  });

  it('scales the price over the price axis: wheel down for more prices, and the bars keep their width', () => {
    const before = { span: priceSpan(chart), slot: slot(chart) };
    wheel({ deltaY: 100, ...onPriceAxis() });
    vi.advanceTimersByTime(50);
    expect(priceSpan(chart)).toBeGreaterThan(before.span);
    expect(slot(chart)).toBeCloseTo(before.slot, 6);
    expect(chart.isAutoScale()).toBe(false);
  });

  it('scales the price back with the wheel up', () => {
    wheel({ deltaY: 100, ...onPriceAxis() });
    const wide = priceSpan(chart);
    wheel({ deltaY: -100, ...onPriceAxis() });
    expect(priceSpan(chart)).toBeLessThan(wide);
  });
});

describe('Chart — a double-click on the time axis', () => {
  it('puts the bars back at the width the chart opened at, at the newest bars', () => {
    const opened = slot(chart);
    chart.zoomOut();
    chart.zoomOut();
    chart.scrollBars(-300);
    expect(slot(chart)).toBeLessThan(opened);
    host.dispatchEvent(new MouseEvent('dblclick', { ...onTimeAxis(), bubbles: true }));
    expect(slot(chart)).toBeCloseTo(opened, 6);
    expect(atEnd(chart)).toBe(true);
  });
});
