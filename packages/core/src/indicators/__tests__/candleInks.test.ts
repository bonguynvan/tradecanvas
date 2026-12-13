import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlot, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { renderPlots } from '../plots.js';

const PALETTE = ['#wick', '#edge', '#body', '#other'];
const out = (series: (IndicatorValue | null)[], palette: string[] | null): IndicatorOutput => ({ values: new Map(), series, ...(palette ? { palette } : {}) });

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

const plot: IndicatorPlot = {
  key: 'c', title: 'HA', color: 0, kind: 'candles', paletteBy: 'p',
  candle: { open: 'o', high: 'h', low: 'l', wickColor: 'w', borderColor: 'e' },
};
/** A candle from 30 to 70, its body from 50 to 60 (y 40 to 50). */
const candle = (more: IndicatorValue = {}): IndicatorValue => ({ o: 50, h: 70, l: 30, c: 60, ...more });

function drawn(series: (IndicatorValue | null)[], of: IndicatorPlot = plot, at: ViewportState = viewport, palette: string[] | null = PALETTE) {
  const { ctx, fills } = recorder();
  renderPlots(ctx, out(series, palette), at, style, [of]);
  const rectsIn = (color: string) => fills.filter((f) => f.color === color).flatMap((f) => f.rects);
  return { fills, rectsIn };
}
/** The pixels a list of rectangles covers, each `x,y`. */
const pixels = (rects: Rect[]) => new Set(rects.flatMap((r) => Array.from({ length: r.w * r.h }, (_, k) => `${r.x + (k % r.w)},${r.y + Math.floor(k / r.w)}`)));
const meet = (a: Rect[], b: Rect[]) => [...pixels(a)].filter((p) => pixels(b).has(p));

describe("a candle's wick and border in colours of their own", () => {
  it('draws the wick in its colour, over and under the body and not through it', () => {
    const { rectsIn } = drawn([candle({ w: 0 })]);
    const wicks = rectsIn('#wick');
    // From the high (y 30) to the body's top (y 40), and from its bottom (y 50) to the low (y 70).
    expect(wicks.map(({ y, h }) => [y, h])).toEqual([[30, 10], [50, 20]]);
    const [body] = rectsIn('#base');
    expect(body).toMatchObject({ y: 40, h: 10 });
    expect(rectsIn('#base')).toHaveLength(1);
    expect(meet(wicks, [body])).toEqual([]);
  });

  it('draws the border in its colour around the body, and the body inside it', () => {
    const { rectsIn } = drawn([candle({ e: 1 })]);
    const frame = rectsIn('#edge');
    const whole = pixels([...frame, ...rectsIn('#base').filter((r) => r.w > 1)]);
    const [inner] = rectsIn('#base').filter((r) => r.w > 1);
    // The frame is a pixel all round the body's rectangle, y 40 to 50.
    expect(Math.min(...frame.map((r) => r.y))).toBe(40);
    expect(Math.max(...frame.map((r) => r.y + r.h))).toBe(50);
    expect(inner).toMatchObject({ y: 41, h: 8 });
    expect(Math.min(...frame.map((r) => r.x))).toBe(inner.x - 1);
    expect(Math.max(...frame.map((r) => r.x + r.w))).toBe(inner.x + inner.w + 1);
    expect(pixels(frame).size).toBe(whole.size - inner.w * inner.h);
    expect(meet(frame, [inner])).toEqual([]);
    // The wick, with no colour of its own, is the body's, and stops at the border.
    expect(meet(rectsIn('#base').filter((r) => r.w === 1), frame)).toEqual([]);
  });

  it('is all border where the body is too thin for an inside', () => {
    const { rectsIn } = drawn([{ o: 50, h: 70, l: 30, c: 51, e: 1 }]);
    const [thin] = rectsIn('#edge');
    expect(rectsIn('#edge')).toHaveLength(1);
    expect(thin).toMatchObject({ y: 49, h: 1 });
    expect(rectsIn('#base').filter((r) => r.w > 1)).toEqual([]);
  });

  it('gives each bar its own, and a bar with none the body\'s colour, as a candle with no such fields is drawn', () => {
    const series = [candle({ w: 0, e: 1 }), candle(), candle({ p: 2, w: 3 })];
    const { rectsIn, fills } = drawn(series);
    expect(rectsIn('#wick')).toHaveLength(2);
    expect(rectsIn('#other')).toHaveLength(2);
    expect(rectsIn('#edge')).toHaveLength(4);
    // The bar with neither covers the pixels it covers with no fields named.
    const { candle: fields, ...rest } = plot;
    const bare = drawn([null, candle()], { ...rest, candle: { open: fields!.open, high: fields!.high, low: fields!.low } });
    const second = (rects: Rect[]) => rects.filter((r) => r.x >= 10 && r.x < 20);
    expect(pixels(second(rectsIn('#base')))).toEqual(pixels(second(bare.rectsIn('#base'))));
    // One fill a colour: no colour here is filled twice.
    expect(fills.map((f) => f.color).sort()).toEqual([...new Set(fills.map((f) => f.color))].sort());
  });

  it('draws a part in the body\'s colour where its colour is no place in the palette, or there is no palette', () => {
    const odd = drawn([candle({ w: 9, e: -1 }), candle({ w: 0.5 })]);
    expect(odd.fills.map((f) => f.color)).toEqual(['#base']);
    // A colour a worker's answer had refused is an empty place in the palette.
    const empty = drawn([candle({ w: 0, e: 1 })], plot, viewport, ['', '']);
    expect(empty.fills.map((f) => f.color)).toEqual(['#base']);
    const none = drawn([candle({ w: 0, e: 1 })], plot, viewport, null);
    expect(none.fills.map((f) => f.color)).toEqual(['#base']);
  });

  it('leaves an OHLC bar in its one colour', () => {
    const { fills } = drawn([candle({ w: 0, e: 1 })], { ...plot, candleShape: 'bar' });
    expect(fills.map((f) => f.color)).toEqual(['#base']);
  });

  it('zoomed far out, is a line from low to high in the wick\'s colour', () => {
    const far = { ...viewport, visibleRange: { from: 0, to: 3999 }, barWidth: 0.01, barSpacing: 0.005 } as ViewportState;
    const many = Array.from({ length: 4000 }, (_, i) => candle(i % 2 === 0 ? { w: 0 } : {}));
    const { rectsIn, fills } = drawn(many, plot, far);
    expect(rectsIn('#wick')).toHaveLength(2000);
    expect(rectsIn('#base')).toHaveLength(2000);
    expect(rectsIn('#wick')[0]).toMatchObject({ y: 30, h: 40 });
    expect(fills).toHaveLength(2);
  });

  it('zoomed far out with no wick in a colour of its own, is drawn in one pass as before', () => {
    const far = { ...viewport, visibleRange: { from: 0, to: 3999 }, barWidth: 0.01, barSpacing: 0.005 } as ViewportState;
    const { fills, rectsIn } = drawn(Array.from({ length: 4000 }, () => candle({ e: 1 })), plot, far);
    expect(fills).toHaveLength(1);
    expect(rectsIn('#base')).toHaveLength(4000);
  });
});
