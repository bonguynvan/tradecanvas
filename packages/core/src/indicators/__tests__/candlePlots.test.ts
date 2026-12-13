import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlot, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { drawnKeys, paneValueRange, renderPlots, valuePlots } from '../plots.js';
import { defineIndicator } from '../defineIndicator.js';

const out = (series: (IndicatorValue | null)[]): IndicatorOutput => ({
  values: new Map(series.flatMap((v, i) => (v ? [[i, v] as [number, IndicatorValue]] : []))),
  series,
});

interface Rect { x: number; y: number; w: number; h: number }

/** Records the rectangles of each fill, with its colour. */
function recorder() {
  const fills: { color: string; rects: Rect[] }[] = [];
  let rects: Rect[] = [];
  let fill = '';
  const ctx = {
    set fillStyle(c: string) { fill = c; }, get fillStyle() { return fill; },
    strokeStyle: '', lineWidth: 1, globalAlpha: 1,
    beginPath() { rects = []; },
    rect(x: number, y: number, w: number, h: number) { rects.push({ x, y, w, h }); },
    fill() { fills.push({ color: fill, rects }); rects = []; },
    moveTo() {}, lineTo() {}, stroke() {}, closePath() {}, setLineDash() {},
    save() {}, restore() {}, setTransform() {},
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fills };
}

// 10 px per bar; values 0..100 over y 100..0.
const viewport = {
  visibleRange: { from: 0, to: 3 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 40, height: 100 },
} as ViewportState;
const style = { colors: ['#base', '#down'], lineWidths: [1.5], opacity: 1 };

const plot: IndicatorPlot = { key: 'c', title: 'HA', color: 0, kind: 'candles', candle: { open: 'o', high: 'h', low: 'l' } };
const candle = (o: number, h: number, l: number, c: number): IndicatorValue => ({ o, h, l, c });

describe('a candles plot', () => {
  it('draws a wick and a body for each bar with all four values, and none where one is missing', () => {
    const { ctx, fills } = recorder();
    renderPlots(ctx, out([candle(50, 70, 30, 60), { o: 50, h: 70, l: 30 }, null, candle(60, 80, 40, 45)]), viewport, style, [plot]);
    const rects = fills.filter((f) => f.color === '#base').flatMap((f) => f.rects);
    // Bars 0 and 3: a wick and a body each.
    expect(rects).toHaveLength(4);
    const [wick, body] = rects;
    // The wick runs from the high (y 30) to the low (y 70); the body from the close (y 40) to the open (y 50).
    expect(wick).toMatchObject({ y: 30, h: 40 });
    expect(body).toMatchObject({ y: 40, h: 10 });
    expect(body.w).toBeGreaterThan(wick.w);
  });

  it('draws bars in place of candles when asked: a stem, a tick to the left at the open and one to the right at the close', () => {
    const { ctx, fills } = recorder();
    renderPlots(ctx, out([candle(50, 70, 30, 60), { o: 50, h: 70, l: 30 }, null, candle(60, 80, 40, 45)]), viewport, style, [{ ...plot, candleShape: 'bar' }]);
    const rects = fills.filter((f) => f.color === '#base').flatMap((f) => f.rects);
    // Bars 0 and 3: a stem and two ticks each.
    expect(rects).toHaveLength(6);
    const [stem, open, close] = rects;
    expect(stem).toMatchObject({ y: 30, h: 40 });
    // The ticks are as thick as the stem, the open's (y 50) ending where the stem starts and the close's (y 40) starting where it ends.
    expect(open.h).toBe(stem.w);
    expect(close.h).toBe(stem.w);
    expect(open.x + open.w).toBe(stem.x);
    expect(close.x).toBe(stem.x + stem.w);
    // On the pixel row of its price.
    expect(open.y).toBe(50);
    expect(close.y).toBe(40);
    // No body: nothing as wide as a candle's.
    const candles = recorder();
    renderPlots(candles.ctx, out([candle(50, 70, 30, 60)]), viewport, style, [plot]);
    const body = candles.fills.flatMap((f) => f.rects)[1];
    expect(Math.max(...rects.map((r) => r.w))).toBeLessThan(body.w);
  });

  it('draws candles for a shape it does not know', () => {
    const { ctx, fills } = recorder();
    renderPlots(ctx, out([candle(50, 70, 30, 60)]), viewport, style, [{ ...plot, candleShape: 'hollow' as 'bar' }]);
    expect(fills.flatMap((f) => f.rects)).toHaveLength(2);
  });

  it('is coloured bar by bar as any plot is', () => {
    const { ctx, fills } = recorder();
    const toned: IndicatorPlot = { ...plot, colorBy: 'k' };
    renderPlots(ctx, out([{ ...candle(50, 70, 30, 60) }, { ...candle(60, 70, 30, 50), k: 1 }]), viewport, style, [toned]);
    const count = (color: string) => fills.filter((f) => f.color === color).reduce((n, f) => n + f.rects.length, 0);
    expect(count('#base')).toBe(2);
    expect(count('#down')).toBe(2);
  });

  it('is up where its close is at or over its open, in two tones by sign', () => {
    const { ctx, fills } = recorder();
    const toned: IndicatorPlot = { ...plot, tone: 'sign', downColor: 1 };
    // Closes all above zero: the sign of the close would call every one up.
    renderPlots(ctx, out([candle(50, 70, 30, 60), candle(60, 70, 30, 50), candle(50, 70, 30, 50)]), viewport, style, [toned]);
    const count = (color: string) => fills.filter((f) => f.color === color).reduce((n, f) => n + f.rects.length, 0);
    expect(count('#base')).toBe(4);
    expect(count('#down')).toBe(2);
  });

  it('still shows each bar zoomed far out, as a line from its low to its high', () => {
    const { ctx, fills } = recorder();
    const far = { ...viewport, barWidth: 0.3, barSpacing: 0.1 } as ViewportState;
    renderPlots(ctx, out([candle(50, 70, 30, 60), candle(60, 80, 40, 45)]), far, style, [plot]);
    const rects = fills.flatMap((f) => f.rects);
    expect(rects).toHaveLength(2);
    expect(rects[0]).toMatchObject({ y: 30, h: 40 });
  });

  it('is the same line from low to high zoomed far out when its bars are OHLC bars', () => {
    const { ctx, fills } = recorder();
    const far = { ...viewport, barWidth: 0.3, barSpacing: 0.1 } as ViewportState;
    renderPlots(ctx, out([candle(50, 70, 30, 60), candle(60, 80, 40, 45)]), far, style, [{ ...plot, candleShape: 'bar' }]);
    const rects = fills.flatMap((f) => f.rects);
    expect(rects).toHaveLength(2);
    expect(rects[0]).toMatchObject({ y: 30, h: 40 });
  });

  it('fits its pane to its highs and lows, not only its closes', () => {
    const keys = drawnKeys({ plots: [plot] }, false);
    expect(keys).toEqual(expect.arrayContaining(['c', 'o', 'h', 'l']));
    const range = paneValueRange(out([candle(50, 90, 10, 60)]), 0, 0, { keys })!;
    expect(range.min).toBeLessThan(10);
    expect(range.max).toBeGreaterThan(90);
  });

  it('shows its close as its value in legends and axis tags', () => {
    expect(valuePlots([plot]).map((p) => p.key)).toEqual(['c']);
  });

  it('is refused by defineIndicator without the fields of its open, high and low', () => {
    const calculate = () => [];
    expect(() => defineIndicator({ id: 'ha', name: 'HA', plots: [{ ...plot, candle: undefined }], calculate })).toThrow(/candle/);
    expect(() => defineIndicator({ id: 'ha', name: 'HA', plots: [{ ...plot, candle: { open: 'o', high: '', low: 'l' } }], calculate })).toThrow(/candle/);
    expect(() => defineIndicator({ id: 'ha', name: 'HA', plots: [plot], calculate })).not.toThrow();
    // The fields of its wick's and border's colours are names when given.
    const inked = (more: object) => ({ ...plot, candle: { open: 'o', high: 'h', low: 'l', ...more } }) as IndicatorPlot;
    expect(() => defineIndicator({ id: 'ha', name: 'HA', plots: [inked({ wickColor: 'w', borderColor: 'e' })], calculate })).not.toThrow();
    expect(() => defineIndicator({ id: 'ha', name: 'HA', plots: [inked({ wickColor: 7 })], calculate })).toThrow(/candle\.wickColor/);
    expect(() => defineIndicator({ id: 'ha', name: 'HA', plots: [inked({ borderColor: '' })], calculate })).toThrow(/candle\.borderColor/);
  });
});
