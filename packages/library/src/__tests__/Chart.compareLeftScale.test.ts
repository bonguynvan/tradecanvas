// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { OHLCBar, ViewportState } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 0, 5);
const bar = (time: number, close: number): OHLCBar => ({ time, open: close, high: close + 10, low: close - 10, close, volume: 1 });
/** The chart's own symbol, about 45,000; the other about 1,600, far under it. */
const main: OHLCBar[] = Array.from({ length: 300 }, (_, i) => bar(T0 + i * HOUR, 45_000 + 20 * Math.sin(i / 7) * 10));
const other: OHLCBar[] = Array.from({ length: 300 }, (_, i) => bar(T0 + i * HOUR, 1_600 + 40 * Math.sin(i / 5)));
const OTHER_MAX = Math.max(...other.map((b) => b.close));
const OTHER_MIN = Math.min(...other.map((b) => b.close));
/** The chart's own market on another exchange: a hair over its prices. */
const venue: OHLCBar[] = main.map((b) => bar(b.time, b.close * 1.0005));
const VENUE_MAX = Math.max(...venue.map((b) => b.close));

let host: HTMLDivElement;
let chart: Chart;

const internals = () => chart as unknown as {
  viewport: { getState(): ViewportState };
  engine: { setRenderContext(ctx: unknown): void };
  interactionManager: { axisStrips?: () => { left: { width: number; scales: boolean } } };
};
const rightRange = () => internals().viewport.getState().priceRange;
/** What the next frame is drawn with. */
function drawnWith(): { compareViewport?: ViewportState | null; leftViewport?: ViewportState | null } {
  let seen: { compareViewport?: ViewportState | null; leftViewport?: ViewportState | null } = {};
  const engine = internals().engine;
  const set = engine.setRenderContext.bind(engine);
  vi.spyOn(engine, 'setRenderContext').mockImplementation((ctx) => {
    seen = ctx as typeof seen;
    set(ctx);
  });
  chart.setCompareVisible('b', true);
  return seen;
}

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { chartType: 'candlestick' });
  chart.setData(main);
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('compare lines placed by their prices (the default)', () => {
  /** The ids of the lines on the left scale. */
  const onLeft = () => {
    const lines = (chart as unknown as { compareRenderer: { getSymbols(): { id: string }[]; onOwnScale(id: string): boolean } }).compareRenderer;
    return lines.getSymbols().filter((sym) => lines.onOwnScale(sym.id)).map((sym) => sym.id);
  };

  it('keep one market on another exchange on the price scale with the bars, with no left scale', () => {
    chart.addCompareSymbol('v', 'V', venue, '#0f0');
    expect(onLeft()).toEqual([]);
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    expect(drawnWith().compareViewport ?? null).toBeNull();
    // The price scale is fit to the bars and the line both.
    expect(rightRange().max).toBeGreaterThanOrEqual(VENUE_MAX);
  });

  it('put each line on its own terms: the one far from the bars on the left, the one at their prices on the right', () => {
    chart.addCompareSymbol('v', 'V', venue, '#0f0');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(onLeft()).toEqual(['b']);
    expect(chart.isLeftPriceScaleShown()).toBe(true);
    // The left scale is fit to the far line alone, the price scale to the bars and the near one.
    expect(chart.getLeftPriceRange()!.max).toBeLessThan(2_000);
    expect(rightRange().min).toBeGreaterThan(40_000);
    expect(rightRange().max).toBeGreaterThanOrEqual(VENUE_MAX);
    // The far one hidden, the left scale goes with it.
    chart.setCompareVisible('b', false);
    expect(chart.isLeftPriceScaleShown()).toBe(false);
  });

  it('put every line on the left under \'left\', and every line on the price scale under \'right\'', () => {
    chart.addCompareSymbol('v', 'V', venue, '#0f0');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    chart.setCompareScale('left');
    expect(onLeft()).toEqual(['v', 'b']);
    expect(chart.getLeftPriceRange()!.max).toBeGreaterThanOrEqual(VENUE_MAX);
    chart.setCompareScale('right');
    expect(onLeft()).toEqual([]);
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    chart.setCompareScale('auto');
    expect(onLeft()).toEqual(['b']);
  });

  it('are placed on the bars that come in, not the window before them', () => {
    chart.destroy();
    chart = new Chart(host, { chartType: 'candlestick' });
    chart.addCompareSymbol('v', 'V', venue, '#0f0');
    chart.setData(main);
    expect(onLeft()).toEqual([]);
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    // Another symbol's bars, far under the line: it goes on the left, at once.
    chart.setData(other);
    expect(onLeft()).toEqual(['v']);
    expect(chart.isLeftPriceScaleShown()).toBe(true);
    expect(rightRange().max).toBeLessThan(2_000);
  });

  it('show no left scale for a line there with no point on screen', () => {
    // Bars that end long before the window on screen, which is at the latest bar.
    chart.addCompareSymbol('b', 'B', other.slice(0, 40), '#f00');
    chart.setCompareScale('left');
    expect(onLeft()).toEqual(['b']);
    expect(chart.isLeftPriceScaleShown()).toBe(false);
  });

  it('take an unknown scale for \'auto\'', () => {
    chart.setCompareScale('left');
    chart.setCompareScale('up' as never);
    expect(chart.getCompareScale()).toBe('auto');
  });
});

describe('compare lines on a scale of their own', () => {
  it('go on the left scale on a scale of prices, which fits them alone, and leave the price scale to the bars', () => {
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(chart.getCompareScale()).toBe('auto');
    expect(chart.isLeftPriceScaleShown()).toBe(true);
    expect(chart.getPlotRect().x).toBeGreaterThan(0);
    // The price scale is the bars' own: nothing near 1,600 on it.
    expect(rightRange().min).toBeGreaterThan(40_000);
    const left = chart.getLeftPriceRange()!;
    expect(left.max).toBeLessThan(2_000);
    expect(left.max).toBeGreaterThanOrEqual(OTHER_MIN);
    expect(left.min).toBeLessThanOrEqual(OTHER_MAX);
  });

  it('are drawn on the left scale, and the frame says so', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    const ctx = drawnWith();
    expect(ctx.compareViewport).toBe(ctx.leftViewport);
    expect(ctx.compareViewport!.priceRange.max).toBeLessThan(2_000);
  });

  it('stay on the price scale on a percent scale, rebased there, with no left scale', () => {
    chart.setScaleMode('percentage');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    expect(drawnWith().compareViewport ?? null).toBeNull();
  });

  it('move to the left scale when the percent scale is turned off, and back when it is on again', () => {
    chart.setScaleMode('percentage');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    chart.setScaleMode('regular');
    expect(chart.isLeftPriceScaleShown()).toBe(true);
    expect(rightRange().min).toBeGreaterThan(40_000);
    chart.setScaleMode('percentage');
    expect(chart.isLeftPriceScaleShown()).toBe(false);
  });

  it('share the price scale with the bars when asked, as they did', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    chart.setCompareScale('right');
    expect(chart.getCompareScale()).toBe('right');
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    expect(rightRange().min).toBeLessThan(2_000);
    expect(drawnWith().compareViewport ?? null).toBeNull();
    chart.setCompareScale('left');
    expect(chart.isLeftPriceScaleShown()).toBe(true);
    expect(rightRange().min).toBeGreaterThan(40_000);
  });

  it('take the scale with them when hidden, removed or on a chart type that draws none', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    chart.setCompareVisible('b', false);
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    chart.setCompareVisible('b', true);
    expect(chart.isLeftPriceScaleShown()).toBe(true);
    chart.setChartType('renko');
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    chart.setChartType('candlestick');
    expect(chart.isLeftPriceScaleShown()).toBe(true);
    chart.removeCompareSymbol('b');
    expect(chart.isLeftPriceScaleShown()).toBe(false);
  });

  it('pads their scale no lower than zero when every price on it is above it', () => {
    // From 10 to 2,000 on screen: 8% of the span under 10 would be under zero.
    chart.addCompareSymbol('b', 'B', main.map((b, i) => bar(b.time, i % 2 ? 2_000 : 10)), '#f00');
    expect(chart.getLeftPriceRange()!.min).toBe(0);
  });

  it('read on a log scale as the price scale does', () => {
    chart.setLogScale(true);
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(drawnWith().leftViewport!.logScale).toBe(true);
    chart.setLogScale(false);
    expect(drawnWith().leftViewport!.logScale).toBe(false);
  });

  it('read upside down on an inverted price scale, as the bars do', () => {
    chart.setInvertScale(true);
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(drawnWith().leftViewport!.invertScale).toBe(true);
  });

  it('stay in the plot’s own fit when the chart shows no price scales, with no left one to read them on', () => {
    chart.destroy();
    chart = new Chart(host, { chartType: 'candlestick', features: { priceAxis: false } });
    chart.setData(main);
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    expect(rightRange().min).toBeLessThan(2_000);
    expect(drawnWith().compareViewport ?? null).toBeNull();
  });

  /** The pointer's ways in: a drag on an axis, a double-click on one, a right-click. */
  const pointer = () => {
    const im = (chart as unknown as {
      interactionManager: {
        axisStrips: () => { left: { width: number; scales: boolean } };
        axisDragHandler: { begin(axis: 'price', pos: { x: number; y: number }): void; move(pos: { x: number; y: number }): boolean; end(): boolean };
        onAxisDoubleClick: (axis: 'price', pos: { x: number; y: number }) => void;
      };
    }).interactionManager;
    const plot = internals().viewport.getState().chartRect;
    const drag = (x: number, dy: number) => {
      im.axisDragHandler.begin('price', { x, y: 100 });
      im.axisDragHandler.move({ x, y: 100 + dy });
      im.axisDragHandler.end();
    };
    const menuAt = (x: number) => (chart as unknown as { contextAt(area: 'priceAxis', pos: { x: number; y: number }): { side?: string; price?: number } }).contextAt('priceAxis', { x, y: 100 });
    return { im, drag, menuAt, leftX: plot.x - 10, rightX: plot.x + plot.width + 10 };
  };

  it('stretch their scale with a drag on it, leaving the price scale, and fit it again on a double-click', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    const { im, drag, leftX } = pointer();
    expect(im.axisStrips().left.width).toBeGreaterThan(0);
    expect(im.axisStrips().left.scales).toBe(true);
    const fit = chart.getLeftPriceRange()!;
    const right = { ...rightRange() };
    drag(leftX, 100);
    const stretched = chart.getLeftPriceRange()!;
    expect(stretched.max - stretched.min).toBeGreaterThan(fit.max - fit.min);
    expect(stretched.min).toBeGreaterThanOrEqual(0);
    expect(rightRange()).toEqual(right);
    im.onAxisDoubleClick('price', { x: leftX, y: 100 });
    expect(chart.getLeftPriceRange()).toEqual(fit);
  });

  it('fit their scale again with resetLeftPriceScale, and forget a stretch when the lines leave it', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    const { drag, leftX } = pointer();
    const fit = chart.getLeftPriceRange()!;
    drag(leftX, -100);
    expect(chart.getLeftPriceRange()).not.toEqual(fit);
    chart.resetLeftPriceScale();
    expect(chart.getLeftPriceRange()).toEqual(fit);
    drag(leftX, -100);
    chart.removeCompareSymbol('b');
    chart.addCompareSymbol('b', 'B', other, '#f00');
    expect(chart.getLeftPriceRange()).toEqual(fit);
  });

  it('keep a stretch while their lines scroll off screen and back, and start another line as fit', () => {
    // The other symbol's bars cover the last 100 hours alone.
    chart.addCompareSymbol('b', 'B', other.slice(-100), '#f00');
    const { drag, leftX } = pointer();
    drag(leftX, 100);
    const stretched = chart.getLeftPriceRange()!;
    chart.setVisibleRange(main[0].time, main[40].time);
    expect(chart.isLeftPriceScaleShown()).toBe(false);
    chart.setVisibleRange(main[200].time, main[299].time);
    const back = chart.getLeftPriceRange()!;
    expect(back.max - back.min).toBeCloseTo(stretched.max - stretched.min, 0);
    // Swapped for another line in one go: that one starts as fit.
    chart.removeCompareSymbol('b');
    chart.addCompareSymbol('c', 'C', other.slice(-100), '#0f0');
    expect(back.max - back.min).toBeGreaterThan(chart.getLeftPriceRange()!.max - chart.getLeftPriceRange()!.min);
  });

  it('scale the price scale still with a drag on its own strip', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    const { drag, rightX } = pointer();
    const fit = chart.getLeftPriceRange()!;
    const right = { ...rightRange() };
    drag(rightX, 100);
    expect(rightRange().max - rightRange().min).toBeGreaterThan(right.max - right.min);
    expect(chart.getLeftPriceRange()).toEqual(fit);
  });

  it('give a right-click on their scale no price of the chart’s, and say it was the left scale', () => {
    chart.addCompareSymbol('b', 'B', other, '#f00');
    const { menuAt, leftX, rightX } = pointer();
    expect(menuAt(leftX)).toMatchObject({ area: 'priceAxis', side: 'left' });
    expect(menuAt(leftX).price).toBeUndefined();
    expect(menuAt(rightX).side).toBeUndefined();
    expect(menuAt(rightX).price).toBeGreaterThan(40_000);
    // Under the price pane the strip is not the left scale's.
    const plot = internals().viewport.getState().chartRect;
    const below = (chart as unknown as { contextAt(area: 'priceAxis', pos: { x: number; y: number }): { side?: string } }).contextAt('priceAxis', { x: leftX, y: plot.y + plot.height + 5 });
    expect(below.side).toBeUndefined();
  });
});
