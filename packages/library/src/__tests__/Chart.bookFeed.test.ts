// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { DepthHeatmapRenderer, DepthOverlayLayer } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 0, 5);
const bars: OHLCBar[] = Array.from({ length: 30 }, (_, i) => ({
  time: T0 + i * HOUR, open: 100, high: 101, low: 99, close: 100.5, volume: 10,
}));
const snap = (seq: number) => ({ seq, bids: [{ price: 99, volume: 5 }], asks: [{ price: 101, volume: 3 }] });

let host: HTMLDivElement;
let chart: Chart;

beforeEach(() => {
  vi.useFakeTimers();
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { features: { depth: true } });
  chart.setData(bars);
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a book fed by snapshots and numbered deltas', () => {
  it('draws the book and records it for the heatmap once a frame', () => {
    const draw = vi.spyOn(chart, 'setDepthData');
    const push = vi.spyOn(DepthHeatmapRenderer.prototype, 'push');
    const told = vi.fn();
    chart.on('bookUpdate', told);
    chart.setBookSnapshot(snap(10));
    for (let seq = 11; seq <= 30; seq++) chart.applyBookDelta({ seq, bids: [{ price: 99, volume: seq }] });
    expect(draw).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledTimes(1);
    expect(told).toHaveBeenCalledTimes(1);
    expect(told.mock.calls[0][0].payload).toMatchObject({ seq: 30, depth: { bids: [{ price: 99, volume: 30 }] } });
  });

  it('tells of a gap, draws the book faint until a snapshot, and drops the deltas between', () => {
    const gap = vi.fn();
    const stale = vi.fn();
    chart.on('bookGap', gap);
    chart.on('bookStale', stale);
    const overlay = vi.spyOn(DepthOverlayLayer.prototype, 'setStale');
    chart.setBookSnapshot(snap(10));
    expect(chart.applyBookDelta({ seq: 14, firstSeq: 13 })).toBe('gap');
    expect(chart.applyBookDelta({ seq: 15 })).toBe('waiting');
    expect(gap).toHaveBeenCalledTimes(1);
    expect(gap.mock.calls[0][0].payload).toEqual({ seq: 10, firstSeq: 13, prevSeq: null });
    expect(chart.getBookState()).toEqual({ seq: 10, waiting: true, stale: true });
    expect(overlay).toHaveBeenLastCalledWith(true);
    chart.setBookSnapshot(snap(40));
    expect(chart.getBookState()).toEqual({ seq: 40, waiting: false, stale: false });
    expect(stale.mock.calls.map(([e]) => e.payload.stale)).toEqual([true, false]);
  });

  it('draws the book faint while told its feed is out of date', () => {
    const heat = vi.spyOn(DepthHeatmapRenderer.prototype, 'setStale');
    chart.setDepthStale(true);
    expect(heat).toHaveBeenLastCalledWith(true);
    expect(chart.getBookState().stale).toBe(true);
    chart.setDepthStale(false);
    expect(heat).toHaveBeenLastCalledWith(false);
  });

  it('says whether it took a snapshot: not one with no number', () => {
    expect(chart.setBookSnapshot({ seq: Number.NaN, bids: [], asks: [] })).toBe(false);
    expect(chart.setBookSnapshot(snap(1))).toBe(true);
  });

  // Another symbol's deltas were put in the last one's book, numbered against it.
  it('forgets the book, and takes it off the plot, when another symbol is shown', () => {
    chart.setSymbol('BTCUSDT');
    chart.setBookSnapshot(snap(10));
    vi.advanceTimersByTime(20);
    const draw = vi.spyOn(chart, 'setDepthData');
    chart.setSymbol('ETHUSDT');
    expect(chart.getBookState()).toEqual({ seq: null, waiting: true, stale: false });
    expect(draw).toHaveBeenLastCalledWith(null);
    expect(chart.applyBookDelta({ seq: 11 })).toBe('waiting');
  });

  // A snapshot fetched for the last symbol came in after another was shown.
  it('refuses a snapshot or a delta of another symbol than the one shown', () => {
    chart.setSymbol('ETHUSDT');
    expect(chart.setBookSnapshot({ ...snap(10), symbol: 'BTCUSDT' })).toBe(false);
    expect(chart.getBookState().seq).toBeNull();
    expect(chart.setBookSnapshot({ ...snap(10), symbol: 'ETHUSDT' })).toBe(true);
    expect(chart.applyBookDelta({ seq: 11, symbol: 'BTCUSDT' })).toBe('refused');
    expect(chart.applyBookDelta({ seq: 11, symbol: 'ETHUSDT' })).toBe('applied');
  });

  // The last symbol's deltas, held for a snapshot that never came, were put in the next symbol's book.
  it('forgets the deltas held for the last symbol, though no snapshot came for it', () => {
    const gap = vi.fn();
    chart.on('bookGap', gap);
    chart.setSymbol('BTCUSDT');
    chart.applyBookDelta({ firstSeq: 11, seq: 12, bids: [{ price: 99, volume: 77 }] });
    chart.setSymbol('ETHUSDT');
    chart.setBookSnapshot(snap(10));
    vi.advanceTimersByTime(20);
    expect(chart.getBookState()).toEqual({ seq: 10, waiting: false, stale: false });
    expect(gap).not.toHaveBeenCalled();
  });

  it('keeps a book given before the symbol was first named', () => {
    chart.setBookSnapshot(snap(10));
    chart.setSymbol('BTCUSDT');
    expect(chart.getBookState().seq).toBe(10);
  });

  it('draws nothing once destroyed', () => {
    const draw = vi.spyOn(chart, 'setDepthData');
    chart.setBookSnapshot(snap(10));
    chart.destroy();
    vi.advanceTimersByTime(20);
    expect(draw).not.toHaveBeenCalled();
  });
});
