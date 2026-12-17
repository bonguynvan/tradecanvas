// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { OHLCBar, ViewportState } from '@tradecanvas/commons';
import type { PanHandler } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 0, 5);
const bar = (time: number, close: number): OHLCBar => ({ time, open: close, high: close + 1, low: close - 1, close, volume: 1 });
/** Each close its own, so a baseline names its bar. */
const main: OHLCBar[] = Array.from({ length: 300 }, (_, i) => bar(T0 + i * HOUR, 100 + i));
const other: OHLCBar[] = Array.from({ length: 300 }, (_, i) => bar(T0 + i * HOUR, 1000 + 7 * i));

let host: HTMLDivElement;
let chart: Chart;

const state = () => (chart as unknown as { viewport: { getState(): ViewportState } }).viewport.getState();
const pan = () => (chart as unknown as { interactionManager: { panHandler: PanHandler } }).interactionManager.panHandler;
/** The price the compare line is drawn at, at bar `i`. */
const drawnAt = (i: number): number => {
  const lines = (chart as unknown as { compareRenderer: CompareRenderer }).compareRenderer;
  const at = lines as unknown as { line(sym: unknown, data: DataSeries, vp: ViewportState): { priceAt(i: number): number | null } | null };
  return at.line(lines.getSymbols()[0], chart.getData(), state())!.priceAt(i)!;
};
/** One bar's width on screen. */
const barUnit = () => state().barWidth + state().barSpacing;
/** Drag the chart by `bars` bars' widths, a few px a move. */
function dragBy(bars: number): void {
  const px = Math.round(bars * barUnit());
  const step = Math.sign(px) * 3;
  let x = 600;
  for (let moved = 0; Math.abs(moved) < Math.abs(px); moved += step) {
    vi.advanceTimersByTime(16);
    x += step;
    pan().onPointerMove({ x, y: 200 });
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, {});
  chart.setData(main);
  chart.scrollBars(-100);
  chart.setScaleMode('percentage');
  chart.setCompareMode('percent');
  chart.addCompareSymbol('b', 'B', other, '#f00');
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the percent baseline while the chart is dragged', () => {
  it('stays at the bar it was on through the drag, and moves to the first bar on screen once it is over', () => {
    const first = state().visibleRange.from;
    expect(state().scaleBaseline).toBe(main[first].close);
    const change = chart.getCompareValues()[0].change;

    pan().onPointerDown({ x: 600, y: 200 });
    dragBy(10);
    // Older bars in view: the first on screen moved, the baseline did not.
    expect(state().visibleRange.from).toBeLessThan(first - 5);
    expect(state().scaleBaseline).toBe(main[first].close);
    expect(state().scaleBaseIndex).toBe(first);
    expect(chart.getCompareValues()[0].change).toBeCloseTo(change!, 9);
    dragBy(-20);
    expect(state().visibleRange.from).toBeGreaterThan(first + 5);
    expect(state().scaleBaseline).toBe(main[first].close);

    // Let go at rest: no coasting, the pan is over.
    vi.advanceTimersByTime(300);
    pan().onPointerUp();
    const now = state().visibleRange.from;
    expect(state().scaleBaseline).toBe(main[now].close);
    // Named only while held.
    expect(state().scaleBaseIndex).toBeUndefined();
  });

  it('follows its bar by time when older bars come in during the drag', () => {
    const first = state().visibleRange.from;
    const time = main[first].time;
    pan().onPointerDown({ x: 600, y: 200 });
    dragBy(5);
    const older = Array.from({ length: 50 }, (_, i) => bar(T0 - (50 - i) * HOUR, 50 + i));
    chart.prependBars(older);
    expect(state().scaleBaseline).toBe(main[first].close);
    expect(chart.getData()[state().scaleBaseIndex!].time).toBe(time);
  });

  it('stays held through a press that catches the chart coasting and drags on', async () => {
    const first = state().visibleRange.from;
    pan().onPointerDown({ x: 600, y: 200 });
    dragBy(10);
    // A flick: let go moving, the chart coasts.
    pan().onPointerUp();
    expect(pan().isPanning()).toBe(true);
    // The chart's press: coasting stopped, then the drag goes on.
    pan().cancelMomentum();
    pan().onPointerDown({ x: 600, y: 200 });
    await Promise.resolve();
    dragBy(5);
    expect(state().scaleBaseline).toBe(main[first].close);
    vi.advanceTimersByTime(300);
    pan().onPointerUp();
    expect(state().scaleBaseline).toBe(main[state().visibleRange.from].close);
  });

  it('draws nothing more at the end of a drag when nothing reads the baseline', () => {
    chart.clearCompareSymbols();
    chart.setScaleMode('regular');
    pan().onPointerDown({ x: 600, y: 200 });
    dragBy(10);
    const redraw = vi.spyOn(chart as unknown as { updateViewportAndRender(): void }, 'updateViewportAndRender');
    vi.advanceTimersByTime(300);
    pan().onPointerUp();
    expect(redraw).not.toHaveBeenCalled();
  });

  it('moves with the first bar on screen when the view moves otherwise', () => {
    chart.scrollBars(-10);
    const now = state().visibleRange.from;
    expect(state().scaleBaseline).toBe(main[now].close);
  });
});

describe('a compare line under a drag, as its price scale reads it', () => {
  it('holds still at a bar through a drag on a percentage scale, and moves once it is over', () => {
    const at = state().visibleRange.from + 50;
    const before = drawnAt(at);
    pan().onPointerDown({ x: 600, y: 200 });
    dragBy(10);
    expect(drawnAt(at)).toBe(before);
    dragBy(-20);
    expect(drawnAt(at)).toBe(before);
    vi.advanceTimersByTime(300);
    pan().onPointerUp();
    // Rebased on the first bar on screen now, ten bars on.
    expect(drawnAt(at)).not.toBe(before);
  });

  it('is at its own close on a scale of prices, before, through and after a drag', () => {
    chart.setScaleMode('regular');
    const at = state().visibleRange.from + 50;
    expect(drawnAt(at)).toBe(other[at].close);
    pan().onPointerDown({ x: 600, y: 200 });
    dragBy(10);
    expect(drawnAt(at)).toBe(other[at].close);
    vi.advanceTimersByTime(300);
    pan().onPointerUp();
    expect(drawnAt(at)).toBe(other[at].close);
  });
});
