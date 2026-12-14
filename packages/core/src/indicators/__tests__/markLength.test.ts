import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlot, IndicatorStyle, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { renderPlots } from '../plots.js';
import { defineIndicator } from '../defineIndicator.js';

interface Dot { x: number; y: number }

/** Records each path filled, its points and its colour, and each word written. */
function recorder() {
  const shapes: { points: Dot[]; color: string }[] = [];
  const words: { text: string; x: number; y: number }[] = [];
  let current: Dot[] = [];
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '', lineJoin: '',
    beginPath() { current = []; },
    moveTo(x: number, y: number) { current.push({ x, y }); },
    lineTo(x: number, y: number) { current.push({ x, y }); },
    arc(x: number, y: number) { current.push({ x, y }); },
    rect() {}, closePath() {}, setLineDash() {}, stroke() {}, strokeText() {}, save() {}, restore() {},
    fill() { shapes.push({ points: current, color: this.fillStyle }); current = []; },
    measureText: (text: string) => ({ width: text.length * 6 }),
    fillText(text: string, x: number, y: number) { words.push({ text, x, y }); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, shapes, words };
}

// 20 px a bar, the bars centred at 8, 28 and 48; prices 0..400 over y 0..400 (400 at the top).
const BARS = [0, 1, 2].map((time) => ({ time, open: 200, high: 220, low: 180, close: 210, volume: 1 }));
const HIGH_Y = 180;
const LOW_Y = 220;
const CENTRES = [8, 28, 48];
/** The room a mark keeps from its bar, and a mark's size at these bars. */
const GAP = 3;
const SIZE = 8;
const view = (to = 2): ViewportState => ({
  visibleRange: { from: 0, to }, priceRange: { min: 0, max: 400 },
  barWidth: 16, barSpacing: 4, offset: 0, chartRect: { x: 0, y: 0, width: 600, height: 400 }, data: BARS,
}) as unknown as ViewportState;
const STYLE: IndicatorStyle = { colors: ['#ffffff', '#888888'], lineWidths: [1.5], opacity: 1 };
const face = { fontSize: 10, fontFamily: 'Face', ink: '#ink' };

const output = (series: (IndicatorValue | null)[], palette?: string[]): IndicatorOutput => ({
  values: new Map(series.flatMap((point, i) => (point ? [[i, point] as [number, IndicatorValue]] : []))),
  series,
  ...(palette ? { palette } : {}),
});

const UP: IndicatorPlot = { key: 'u', title: 'Up', color: 0, kind: 'markers', shape: 'arrowUp', position: 'belowBar', length: { by: 'n', min: 5, max: 40 } };
const DOWN: IndicatorPlot = { key: 'd', title: 'Down', color: 1, kind: 'markers', shape: 'arrowDown', position: 'aboveBar', length: { by: 'n', min: 5, max: 40 } };

interface Drawn { top: number; bottom: number; width: number; points: Dot[] }

/** What was drawn at each bar, in every path: null where nothing. */
function draw(series: (IndicatorValue | null)[], plots: IndicatorPlot[] = [UP], { viewport = view(), style = STYLE, palette }: { viewport?: ViewportState; style?: IndicatorStyle; palette?: string[] } = {}) {
  const got = recorder();
  renderPlots(got.ctx, output(series, palette), viewport, style, plots, [], true, undefined, undefined, face);
  const all = got.shapes.flatMap((shape) => shape.points);
  const at = CENTRES.map((centre): Drawn | null => {
    const points = all.filter((p) => Math.abs(p.x - centre) <= SIZE);
    if (points.length === 0) return null;
    const ys = points.map((p) => p.y);
    const xs = points.map((p) => p.x);
    return { top: Math.min(...ys), bottom: Math.max(...ys), width: Math.max(...xs) - Math.min(...xs), points };
  });
  return { at, lengths: at.map((mark) => (mark ? mark.bottom - mark.top : null)), shapes: got.shapes, words: got.words };
}

describe("a markers plot's arrows as long as their bars' measure", () => {
  it('are each as long as its measure against the largest in view, the largest as long as the most', () => {
    expect(draw([{ u: 1, n: 2 }, { u: 1, n: 4 }, { u: 1, n: 1 }]).lengths).toEqual([20, 40, 10]);
  });

  it('read a measure without its sign', () => {
    expect(draw([{ u: 1, n: -2 }, { u: 1, n: -4 }, { u: 1, n: 1 }]).lengths).toEqual([20, 40, 10]);
  });

  it('are never shorter than the least, and all the least where no bar has a measure above 0', () => {
    expect(draw([{ u: 1, n: 0.1 }, { u: 1, n: 4 }, { u: 1, n: 0 }]).lengths).toEqual([5, 40, 5]);
    expect(draw([{ u: 1, n: 0 }, { u: 1, n: 0 }, null]).lengths).toEqual([5, 5, null]);
  });

  it('point at their bar, the tail away from it', () => {
    const up = draw([{ u: 1, n: 1 }, { u: 1, n: 2 }, null]).at;
    // Under the bar: the tip a gap below its low, the tail below that.
    expect(up.map((mark) => mark?.top)).toEqual([LOW_Y + GAP, LOW_Y + GAP, undefined]);
    expect(up[1]!.bottom).toBe(LOW_Y + GAP + 40);
    const tip = up[1]!.points.filter((p) => p.y === up[1]!.top);
    expect(tip).toEqual([{ x: 28, y: LOW_Y + GAP }]);

    const down = draw([{ d: 1, n: 1 }, { d: 1, n: 2 }, null], [DOWN]).at;
    // Over the bar: the tip a gap above its high, the tail above that.
    expect(down.map((mark) => mark?.bottom)).toEqual([HIGH_Y - GAP, HIGH_Y - GAP, undefined]);
    expect(down[1]!.top).toBe(HIGH_Y - GAP - 40);
    expect(down[1]!.points.filter((p) => p.y === down[1]!.bottom)).toEqual([{ x: 28, y: HIGH_Y - GAP }]);
  });

  it('turn over with their side on an inverted scale, and still point at their bar', () => {
    // Prices grow down the screen: a bar's low is drawn over its high, and a mark under the bar is over it.
    const inverted = { ...view(), invertScale: true } as ViewportState;
    const [, up] = draw([{ u: 1, n: 1 }, { u: 1, n: 4 }, null], [UP], { viewport: inverted }).at;
    const lowY = 180;
    expect([up!.top, up!.bottom]).toEqual([lowY - GAP - 40, lowY - GAP]);
    expect(up!.points.filter((p) => p.y === up!.bottom)).toEqual([{ x: 28, y: lowY - GAP }]);
    const [, down] = draw([{ d: 1, n: 1 }, { d: 1, n: 4 }, null], [DOWN], { viewport: inverted }).at;
    const highY = 220;
    expect([down!.top, down!.bottom]).toEqual([highY + GAP, highY + GAP + 40]);
    expect(down!.points.filter((p) => p.y === down!.top)).toEqual([{ x: 28, y: highY + GAP }]);
    // A bar with no measure turns with the others.
    const [plain] = draw([{ u: 1 }, { u: 1, n: 4 }, null], [UP], { viewport: inverted }).at;
    expect(plain!.points.filter((p) => p.y === plain!.bottom)).toEqual([{ x: 8, y: lowY - GAP }]);
    // At the pane's top or bottom, and at its value, an arrow points as it is named.
    const atTop = draw([{ u: 1, n: 4 }, null, null], [{ ...UP, position: 'top' }], { viewport: inverted }).at[0]!;
    expect(atTop.points.filter((p) => p.y === atTop.top)).toHaveLength(1);
  });

  it('keep the head a mark has: as wide as a mark, half of one long, on a shaft', () => {
    const [, long] = draw([{ u: 1, n: 1 }, { u: 1, n: 4 }, null]).at;
    expect(long!.width).toBe(SIZE);
    // The head's base half a mark from the tip, the shaft from there to the tail.
    const neck = long!.top + SIZE / 2;
    expect(long!.points.filter((p) => p.y === neck).map((p) => p.x).sort((a, b) => a - b)).toEqual([24, 26.4, 29.6, 32]);
    expect(long!.points.filter((p) => p.y === long!.bottom).map((p) => p.x).sort((a, b) => a - b)).toEqual([26.4, 29.6]);
  });

  it('are a head alone when shorter than one', () => {
    const [short] = draw([{ u: 1, n: 1 }, { u: 1, n: 100 }, null], [{ ...UP, length: { by: 'n', min: 3, max: 40 } }]).at;
    expect(short!.bottom - short!.top).toBe(3);
    expect(short!.points).toHaveLength(3);
  });

  it('are measured against the bars in view only', () => {
    // The third bar, out of view, has the largest.
    expect(draw([{ u: 1, n: 2 }, { u: 1, n: 4 }, { u: 1, n: 400 }], [UP], { viewport: view(1) }).lengths).toEqual([20, 40, null]);
  });

  it('draw the longest of the bars that share a pixel column, zoomed out', () => {
    // Four bars a pixel: eight bars in two columns.
    const dense = { ...view(7), barWidth: 0.2, barSpacing: 0.05, data: undefined } as unknown as ViewportState;
    const measures = [1, 3, 2, 1, 4, 8, 6, 1];
    const got = recorder();
    renderPlots(got.ctx, output(measures.map((n) => ({ u: 1, n }))), dense, STYLE, [{ ...UP, position: 'top' }], [], true, undefined, undefined, face);
    const points = got.shapes.flatMap((shape) => shape.points);
    // One arrow a column, seven points each, and each the longest its column has: 3 of 8 and 8 of 8, of 40 px.
    const POINTS = 7;
    expect(points).toHaveLength(2 * POINTS);
    const lengths = [0, 1].map((n) => {
      const ys = points.slice(n * POINTS, (n + 1) * POINTS).map((p) => p.y);
      return Math.max(...ys) - Math.min(...ys);
    });
    expect(lengths).toEqual([15, 40]);
    expect(points.slice(0, POINTS).every((p) => Math.floor(p.x) <= 2) && points.slice(POINTS).every((p) => p.x >= -1 && p.x < 4)).toBe(true);
  });

  it('share one scale with another plot that names the same field', () => {
    // The largest is on a bar the other plot marks.
    const got = draw([{ u: 1, n: 2 }, { d: 1, n: -4 }, { u: 1, n: 1 }], [UP, DOWN]);
    expect(got.lengths).toEqual([20, 40, 10]);
    expect(got.at[1]!.bottom).toBe(HIGH_Y - GAP);
  });

  it('are on one scale in every colour a plot is drawn in', () => {
    const got = draw([{ u: 1, n: 2, c: 0 }, { u: 1, n: 4, c: 1 }, { u: 1, n: 1 }], [{ ...UP, paletteBy: 'c' }], { palette: ['#00aa00', '#aa0000'] });
    expect(got.lengths).toEqual([20, 40, 10]);
    expect(got.shapes.map((shape) => shape.color).sort()).toEqual(['#00aa00', '#aa0000', '#ffffff']);
  });

  it('stay within their most for a measure near the largest number there is', () => {
    expect(draw([{ u: 1, n: 1e308 }, { u: 1, n: 5e307 }, null]).lengths).toEqual([40, 20, null]);
  });

  it('leave a bar with no measure its mark, the size marks are', () => {
    const got = draw([{ u: 1 }, { u: 1, n: 4 }, { u: 1, n: Number.NaN }]);
    expect(got.lengths).toEqual([SIZE, 40, SIZE]);
    expect(got.at[0]!.top).toBe(LOW_Y + GAP);
  });

  it('keep their lengths within reason, the most no less than the least', () => {
    const lengths = (length: IndicatorPlot['length']) => draw([{ u: 1, n: 1 }, { u: 1, n: 100 }, null], [{ ...UP, length }]).lengths;
    expect(lengths({ by: 'n', min: 0, max: 5000 })).toEqual([2, 200, null]);
    expect(lengths({ by: 'n', min: 30, max: 10 })).toEqual([30, 30, null]);
    // A most under the least a plot has when it sets none: the least gives way.
    expect(lengths({ by: 'n', max: 3 })).toEqual([3, 3, null]);
    expect(draw([{ u: 1, n: 50 }, { u: 1, n: 100 }, null], [{ ...UP, length: { by: 'n', max: 4 } }]).lengths).toEqual([4, 4, null]);
    expect(lengths({ by: 'n', min: Number.NaN, max: Number.POSITIVE_INFINITY })).toEqual([5, 60, null]);
    // With none set: from 5 to 60 px.
    expect(lengths({ by: 'n' })).toEqual([5, 60, null]);
  });

  it('are plain marks for a shape that is no arrow, a character, and a viewer who picked another shape', () => {
    const series = [{ u: 1, n: 1 }, { u: 1, n: 4 }, null];
    expect(draw(series, [{ ...UP, shape: 'triangleUp' }]).lengths).toEqual([SIZE, SIZE, null]);
    expect(draw(series, [UP], { style: { ...STYLE, plots: { u: { shape: 'square' } } } }).lengths[1]).toBeLessThanOrEqual(SIZE);
    expect(draw(series, [{ ...UP, char: 'A' }]).shapes).toEqual([]);
    // An arrow the viewer picked is as long as its bar says.
    expect(draw(series, [{ ...UP, shape: 'triangleUp' }], { style: { ...STYLE, plots: { u: { shape: 'arrowUp' } } } }).lengths).toEqual([10, 40, null]);
  });

  it('have their words beyond their tails', () => {
    const got = draw([{ u: 1, n: 1 }, { u: 1, n: 4 }, null], [{ ...UP, text: 'Hi' }]);
    expect(got.words.map((word) => word.x)).toEqual([8, 28]);
    // Past each arrow's own tail by the gap and half a row of words.
    const row = face.fontSize * 1.25;
    expect(got.words.map((word) => word.y)).toEqual([got.at[0]!.bottom + GAP + row / 2, got.at[1]!.bottom + GAP + row / 2]);
  });

  it('are centred on their values in a pane of its own', () => {
    const got = recorder();
    renderPlots(got.ctx, output([{ u: 300, n: 2 }, { u: 100, n: 4 }, null]), view(), STYLE, [UP], [], false, undefined, undefined, face);
    const ys = (centre: number) => got.shapes.flatMap((shape) => shape.points).filter((p) => Math.abs(p.x - centre) <= SIZE).map((p) => p.y);
    expect([Math.min(...ys(8)), Math.max(...ys(8))]).toEqual([90, 110]);
    expect([Math.min(...ys(28)), Math.max(...ys(28))]).toEqual([280, 320]);
  });
});

describe('defineIndicator', () => {
  const define = (length: unknown) => () => defineIndicator({
    id: 'arrows', name: 'Arrows', placement: 'overlay',
    plots: [{ key: 'u', title: 'Up', color: 0, kind: 'markers', shape: 'arrowUp', position: 'belowBar', length: length as IndicatorPlot['length'] }],
    calculate: ({ bars }) => ({ u: bars.close.map(() => true), n: bars.close }),
  });

  it("takes a plot's length by a field, with or without its least and most", () => {
    expect(define({ by: 'n' })).not.toThrow();
    expect(define({ by: 'n', min: 4, max: 80 })).not.toThrow();
    expect(define(undefined)).not.toThrow();
  });

  it('refuses a length that names no field, or whose least or most is no length', () => {
    expect(define({})).toThrow(/length/);
    expect(define({ by: '' })).toThrow(/length/);
    expect(define('n')).toThrow(/length/);
    expect(define({ by: 'n', min: 0 })).toThrow(/length/);
    expect(define({ by: 'n', max: Number.NaN })).toThrow(/length/);
    expect(define({ by: 'n', min: 20, max: 10 })).toThrow(/length/);
  });
});
