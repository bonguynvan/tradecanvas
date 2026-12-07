// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LayerType, type DepthData, type OHLCBar, type ViewportState } from '@tradecanvas/commons';
import { RenderEngine, VolumeProfileRenderer, type RenderContext } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 0, 5);
const bars: OHLCBar[] = Array.from({ length: 300 }, (_, i) => ({
  time: T0 + i * HOUR, open: 100, high: 101, low: 99, close: 100.5, volume: 10,
}));
const book: DepthData = { bids: [{ price: 99.5, volume: 5 }, { price: 99, volume: 2 }], asks: [{ price: 100.5, volume: 3 }, { price: 101, volume: 4 }] };

let host: HTMLDivElement;
let chart: Chart | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  installChartStubs();
  host = sizedHost();
});

afterEach(() => {
  chart?.destroy();
  chart = undefined;
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const offset = (c: Chart) => (c as unknown as { viewport: { getState(): ViewportState } }).viewport.getState().offset;
/** The px past the newest bar's slot, to the plot's right edge. */
const pastNewest = (c: Chart) => {
  const s = (c as unknown as { viewport: { getState(): ViewportState } }).viewport.getState();
  return s.chartRect.width - (bars.length * (s.barWidth + s.barSpacing) - s.offset);
};

// On /chart, the book, the volume profile and the heatmap's newest columns were all drawn in the
// same strip by the price axis, over the newest bars: their colours ran together into grey.
describe('the order book’s lane at the plot’s right edge', () => {
  it('rests the newest bars clear of the book once a book comes, and gives the room back when it goes', () => {
    chart = new Chart(host, { features: { trading: false, depth: true } });
    chart.setData(bars);
    const before = offset(chart);
    chart.setDepthData(book);
    // The book's 100 px and 4 px between.
    expect(pastNewest(chart)).toBeCloseTo(104, 6);
    chart.setDepthData(null);
    expect(offset(chart)).toBeCloseTo(before, 6);
  });

  it('keeps no room with room: false', () => {
    chart = new Chart(host, { features: { trading: false, depth: true }, depthOverlay: { room: false } });
    chart.setData(bars);
    const before = offset(chart);
    chart.setDepthData(book);
    expect(offset(chart)).toBeCloseTo(before, 6);
  });

  it('gives the lane back in a replay, where the live book is not drawn', () => {
    chart = new Chart(host, { features: { trading: false, depth: true } });
    chart.setData(bars);
    chart.setDepthData(book);
    const inset = vi.spyOn(VolumeProfileRenderer.prototype, 'setRightInset');
    chart.replayStart({ startIndex: 200, paused: true });
    expect(inset).toHaveBeenLastCalledWith(0);
    chart.replayStop();
    expect(inset).toHaveBeenLastCalledWith(104);
  });

  it('ends the volume profile’s rows left of the book', () => {
    const inset = vi.spyOn(VolumeProfileRenderer.prototype, 'setRightInset');
    chart = new Chart(host, { features: { trading: false, depth: true } });
    chart.setData(bars);
    chart.setDepthData(book);
    expect(inset).toHaveBeenLastCalledWith(104);
  });

  it('asks for the lane once as the book comes, not with every book after it', () => {
    chart = new Chart(host, { features: { trading: false, depth: true } });
    chart.setData(bars);
    const inset = vi.spyOn(VolumeProfileRenderer.prototype, 'setRightInset');
    for (let i = 0; i < 5; i++) chart.setDepthData({ ...book });
    expect(inset).toHaveBeenCalledTimes(1);
  });
});

describe('the readout of the book under the pointer', () => {
  function readout(options: ConstructorParameters<typeof Chart>[1]): unknown {
    const set = vi.spyOn(RenderEngine.prototype, 'setRenderContext');
    chart = new Chart(host, options);
    chart.setData(bars);
    chart.setDepthData(book);
    return (set.mock.calls[set.mock.calls.length - 1][0] as RenderContext).depthReadout ?? null;
  }

  it('is drawn with the crosshair', () => {
    expect(readout({ features: { trading: false, depth: true } })).not.toBeNull();
  });

  it('goes and comes back with setDepthOverlay({ readout })', () => {
    const set = vi.spyOn(RenderEngine.prototype, 'setRenderContext');
    chart = new Chart(host, { features: { trading: false, depth: true } });
    chart.setData(bars);
    chart.setDepthData(book);
    const last = () => (set.mock.calls[set.mock.calls.length - 1][0] as RenderContext).depthReadout ?? null;
    chart.setDepthOverlay({ readout: false });
    expect(last()).toBeNull();
    chart.setDepthOverlay({ readout: true });
    expect(last()).not.toBeNull();
    chart.setFeatures({ crosshairTooltip: false });
    vi.advanceTimersByTime(100);
    expect(last()).toBeNull();
  });

  it('is not with the floating tooltip switched off, or with readout: false', () => {
    expect(readout({ features: { trading: false, depth: true, crosshairTooltip: false } })).toBeNull();
    chart?.destroy();
    expect(readout({ features: { trading: false, depth: true }, depthOverlay: { readout: false } })).toBeNull();
  });
});

// The floating tooltip moves after the frame that found a new bar has drawn the book's card:
// one more paint of the pointer's layer draws the card against where the tooltip is now.
describe('the book card beside a floating tooltip', () => {
  it('is drawn again once the tooltip has moved to another bar', () => {
    const request = vi.spyOn(RenderEngine.prototype, 'requestRender');
    chart = new Chart(host, { features: { trading: false, depth: true, crosshairTooltip: true, legend: false } });
    chart.setData(bars);
    chart.setDepthData(book);
    const moved = (chart as unknown as { crosshairHandler: { callback: (i: number, p: { x: number; y: number }) => void } }).crosshairHandler;
    request.mockClear();
    moved.callback(bars.length - 1, { x: 400, y: 200 });
    expect(request.mock.calls.some((c) => c[0] === LayerType.Hover)).toBe(true);
  });

  // With no card to draw, the paint draws nothing new.
  it('asks for no paint when the book has no card: readout: false', () => {
    const request = vi.spyOn(RenderEngine.prototype, 'requestRender');
    chart = new Chart(host, { features: { trading: false, depth: true, crosshairTooltip: true, legend: false }, depthOverlay: { readout: false } });
    chart.setData(bars);
    chart.setDepthData(book);
    chart.setDepthHeatmapVisible(true);
    const moved = (chart as unknown as { crosshairHandler: { callback: (i: number, p: { x: number; y: number }) => void } }).crosshairHandler;
    request.mockClear();
    moved.callback(bars.length - 1, { x: 400, y: 200 });
    expect(request.mock.calls.some((c) => c[0] === LayerType.Hover)).toBe(false);
  });
});
