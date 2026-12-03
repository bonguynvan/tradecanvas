// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Chart } from '../Chart.js';
import { installChartStubs } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2025, 0, 1);
const BARS = Array.from({ length: 300 }, (_, i) => ({ time: T0 + i * HOUR, open: 100, high: 101, low: 99, close: 100, volume: 1 }));
const LAST = BARS.length - 1;

let host: HTMLDivElement;
let width = 800;
let chart: Chart;

beforeEach(() => {
  installChartStubs();
  width = 800;
  host = document.createElement('div');
  Object.defineProperty(host, 'clientWidth', { get: () => width });
  Object.defineProperty(host, 'clientHeight', { get: () => 400 });
  document.body.appendChild(host);
  chart = new Chart(host, {});
  chart.setData(BARS);
});

afterEach(() => {
  chart.destroy();
  host.remove();
});

type Seen = { visibleRange: { from: number; to: number }; chartRect: { width: number } };
const state = () => (chart as unknown as { viewport: { getState(): Seen } }).viewport.getState();
const shown = () => state().visibleRange;

// A range set to end at the newest bar puts it at the plot's edge, with none of the room a chart
// keeps past it: that was not "at the end", so a panel opened beside the chart kept the left edge
// and pushed the newest bars off the right.
describe('Chart: a plot made narrower with the newest bar in view', () => {
  it('keeps the newest bar in view after setVisibleRange ending at it', () => {
    chart.setVisibleRange(BARS[100].time, BARS[LAST].time);
    expect(shown().to).toBeGreaterThanOrEqual(LAST);
    const before = state().chartRect.width;
    width = 560;
    chart.resize();
    expect(state().chartRect.width).toBe(before - 240);
    expect(shown().to).toBeGreaterThanOrEqual(LAST);
  });

  it('keeps the left edge where the newest bar is not in view, as before', () => {
    chart.setVisibleRange(BARS[50].time, BARS[150].time);
    const from = shown().from;
    width = 560;
    chart.resize();
    expect(shown().from).toBe(from);
    expect(shown().to).toBeLessThan(LAST);
  });

  it('keeps the newest bar in view made wider again', () => {
    chart.setVisibleRange(BARS[100].time, BARS[LAST].time);
    width = 560;
    chart.resize();
    width = 800;
    chart.resize();
    expect(shown().to).toBeGreaterThanOrEqual(LAST);
  });
});
