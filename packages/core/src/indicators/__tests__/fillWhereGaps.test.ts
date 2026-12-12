import { describe, it, expect } from 'vitest';
import type { IndicatorFill, IndicatorOutput, IndicatorPlot, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { renderPlots } from '../plots.js';

const out = (series: (IndicatorValue | null)[], palette?: string[], ahead?: (IndicatorValue | null)[]): IndicatorOutput => ({ values: new Map(), series, ...(palette ? { palette } : {}), ...(ahead ? { ahead } : {}) });

// 10 px a bar, its middle 4 px in; values 0 to 100 over y 100 to 0.
const viewport = {
  visibleRange: { from: 0, to: 5 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 60, height: 100 },
} as ViewportState;
const view = (from: number, to: number) => ({ ...viewport, visibleRange: { from, to } }) as ViewportState;
const style = { colors: ['#112233', '#445566'], lineWidths: [1.5], opacity: 1 };
// The lines themselves are left out: only the band is looked at.
const hidden = { ...style, plots: { a: { visible: false }, b: { visible: false } } };
const plots: IndicatorPlot[] = [{ key: 'a', title: 'A', color: 0 }, { key: 'b', title: 'B', color: 1 }];
const band: IndicatorFill = { between: ['a', 'b'], color: 0, opacity: 1 };

interface Outline { points: [number, number][]; color: string }

/** Records the outline of each path as it is filled, and each rectangle of a path of rectangles; the rest is taken and left. */
function fillRecorder() {
  const outlines: Outline[] = [];
  const rects: number[][] = [];
  /** The colour each of `rects` was filled in. */
  const rectColors: string[] = [];
  const state: Record<string | symbol, unknown> = { fillStyle: '', globalAlpha: 1 };
  let path: [number, number][] = [];
  let pending: number[][] = [];
  const methods: Record<string, (...args: never[]) => unknown> = {
    beginPath: () => { path = []; pending = []; },
    moveTo: (x: number, y: number) => { path.push([x, y]); },
    lineTo: (x: number, y: number) => { path.push([x, y]); },
    rect: (x: number, y: number, w: number, h: number) => { pending.push([x, y, w, h]); },
    fillRect: (x: number, y: number, w: number, h: number) => { rects.push([x, y, w, h]); },
    fill: () => {
      if (path.length > 0) outlines.push({ points: [...path], color: state.fillStyle as string });
      rects.push(...pending);
      rectColors.push(...pending.map(() => state.fillStyle as string));
      // Filled once: a path filled again without a new one would be counted twice.
      pending = [];
      path = [];
    },
    getLineDash: () => [],
  };
  const ctx = new Proxy(state, {
    get: (target, key) => (typeof key === 'string' && key in methods ? methods[key] : key in target ? target[key] : () => {}),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, outlines, rects, rectColors };
}

const shaded = (series: (IndicatorValue | null)[], fill: IndicatorFill, at: ViewportState = viewport, palette?: string[]) => {
  const { ctx, outlines } = fillRecorder();
  renderPlots(ctx, out(series, palette), at, hidden, plots, [fill]);
  return outlines;
};
/** A band's outline over bars with the same tops and bottoms: its top edge left to right, its bottom edge back; `scrolled` pixels on. */
const outline = (bars: [bar: number, top: number, bottom: number][], scrolled = 0): [number, number][] => [
  ...bars.map(([bar, top]): [number, number] => [bar * 10 + 4 - scrolled, 100 - top]),
  ...[...bars].reverse().map(([bar, , bottom]): [number, number] => [bar * 10 + 4 - scrolled, 100 - bottom]),
];

describe('a fill shaded only where a field says', () => {
  const whole = Array.from({ length: 6 }, (_, i) => ({ a: 80, b: 60, ...(i >= 3 ? { on: 1 } : {}) }));

  it('is shaded wherever both plots have a value when no field is named', () => {
    expect(shaded(whole, band).map((o) => o.points)).toEqual([outline([[0, 80, 60], [1, 80, 60], [2, 80, 60], [3, 80, 60], [4, 80, 60], [5, 80, 60]])]);
  });

  it('shades the stretches that end on a bar with a value under the field, and no other', () => {
    expect(shaded(whole, { ...band, where: 'on' }).map((o) => o.points)).toEqual([outline([[2, 80, 60], [3, 80, 60], [4, 80, 60], [5, 80, 60]])]);
  });

  it('is in pieces where the field comes and goes', () => {
    const series = [1, 0, 1, 1, 0, 1].map((on) => ({ a: 80, b: 60, ...(on ? { on: 1 } : {}) }));
    // The first bar ends no stretch in view.
    expect(shaded(series, { ...band, where: 'on' }).map((o) => o.points)).toEqual([outline([[1, 80, 60], [2, 80, 60], [3, 80, 60]]), outline([[4, 80, 60], [5, 80, 60]])]);
  });

  it('takes a field that is not a number on a bar as none there', () => {
    const series = whole.map((point, i) => (i === 4 ? { ...point, on: Number.NaN } : point));
    expect(shaded(series, { ...band, where: 'on' }).map((o) => o.points)).toEqual([outline([[2, 80, 60], [3, 80, 60]]), outline([[4, 80, 60], [5, 80, 60]])]);
  });

  it('keeps to the field in each of the colours of a fill coloured bar by bar', () => {
    const series = whole.map((point, i) => ({ ...point, c: i % 2 }));
    const pieces = shaded(series, { ...band, where: 'on', paletteBy: 'c' }, viewport, ['#aa0000', '#00aa00']);
    expect(pieces.map((o) => o.points)).toEqual([outline([[3, 80, 60], [4, 80, 60]]), outline([[2, 80, 60], [3, 80, 60]]), outline([[4, 80, 60], [5, 80, 60]])]);
    expect(new Set(pieces.map((o) => o.color)).size).toBe(2);
  });
});

describe('a fill shaded across the bars where a plot has no value', () => {
  const gapped: (IndicatorValue | null)[] = [{ a: 80, b: 60 }, { a: 80, b: 60 }, { b: 60 }, null, { a: 70, b: 50 }, { a: 70, b: 50 }];
  const across: IndicatorFill = { ...band, acrossGaps: true };

  it('is broken there unless asked', () => {
    expect(shaded(gapped, band).map((o) => o.points)).toEqual([outline([[0, 80, 60], [1, 80, 60]]), outline([[4, 70, 50], [5, 70, 50]])]);
  });

  it('goes from the last bar that has both to the next, in one piece', () => {
    expect(shaded(gapped, across).map((o) => o.points)).toEqual([outline([[0, 80, 60], [1, 80, 60], [4, 70, 50], [5, 70, 50]])]);
  });

  it('is shaded in a view that holds only bars of the gap, from the bars either side of it', () => {
    expect(shaded(gapped, band, view(2, 3))).toEqual([]);
    expect(shaded(gapped, across, view(2, 3)).map((o) => o.points)).toEqual([outline([[1, 80, 60], [4, 70, 50]])]);
    // Part of the gap in view on either side.
    expect(shaded(gapped, across, view(3, 5)).map((o) => o.points)).toEqual([outline([[1, 80, 60], [4, 70, 50], [5, 70, 50]])]);
    expect(shaded(gapped, across, view(0, 2)).map((o) => o.points)).toEqual([outline([[0, 80, 60], [1, 80, 60], [4, 70, 50]])]);
  });

  it('ends at the last bar with both when no bar has both after it, and starts at the first', () => {
    const open: (IndicatorValue | null)[] = [null, { a: 80 }, { a: 80, b: 60 }, { a: 70, b: 50 }, { b: 50 }, null];
    expect(shaded(open, across).map((o) => o.points)).toEqual([outline([[2, 80, 60], [3, 70, 50]])]);
    expect(shaded([null, { a: 80 }, null], across, view(0, 2))).toEqual([]);
  });

  it('gives the stretch across a gap the colour of the bar it ends on, and shades it only if that bar says so', () => {
    const coloured = gapped.map((point, i) => (point ? { ...point, c: i < 2 ? 0 : 1 } : null));
    const pieces = shaded(coloured, { ...across, paletteBy: 'c' }, viewport, ['#aa0000', '#00aa00']);
    expect(pieces.map((o) => o.points)).toEqual([outline([[0, 80, 60], [1, 80, 60]]), outline([[1, 80, 60], [4, 70, 50], [5, 70, 50]])]);
    // The bar the stretch ends on is past the view: its colour is not among those of the bars in view.
    const leaving = shaded(coloured, { ...across, paletteBy: 'c' }, view(0, 2), ['#aa0000', '#00aa00']);
    expect(leaving.map((o) => o.points)).toEqual([outline([[0, 80, 60], [1, 80, 60]]), outline([[1, 80, 60], [4, 70, 50]])]);
    expect(leaving[1].color).not.toBe(leaving[0].color);
    // No bar in view has that colour, not even one of the gap.
    const bare: (IndicatorValue | null)[] = [{ a: 80, b: 60, c: 0 }, { a: 80, b: 60, c: 0 }, null, null, { a: 70, b: 50, c: 1 }];
    const out2 = shaded(bare, { ...across, paletteBy: 'c' }, view(0, 2), ['#aa0000', '#00aa00']);
    expect(out2.map((o) => o.points)).toEqual([outline([[0, 80, 60], [1, 80, 60]]), outline([[1, 80, 60], [4, 70, 50]])]);
    expect(out2[1].color).not.toBe(out2[0].color);
    const marked = gapped.map((point, i) => (point && i === 5 ? { ...point, on: 1 } : point));
    expect(shaded(marked, { ...across, where: 'on' }).map((o) => o.points)).toEqual([outline([[4, 70, 50], [5, 70, 50]])]);
    const acrossOnly = gapped.map((point, i) => (point && i === 4 ? { ...point, on: 1 } : point));
    expect(shaded(acrossOnly, { ...across, where: 'on' }).map((o) => o.points)).toEqual([outline([[1, 80, 60], [4, 70, 50]])]);
  });

  it('zoomed out, shades the pixel columns of the gap too', () => {
    // Four bars a pixel; bars 8 to 23 have no value: pixel columns 2 to 5.
    const dense = { ...viewport, barWidth: 0.2, barSpacing: 0.05, visibleRange: { from: 0, to: 31 } } as ViewportState;
    const series = Array.from({ length: 32 }, (_, i) => (i >= 8 && i < 24 ? null : { a: 80, b: 60 }));
    const columns = (fill: IndicatorFill, at = dense) => {
      const { ctx, rects } = fillRecorder();
      renderPlots(ctx, out(series), at, hidden, plots, [fill]);
      return new Set(rects.map(([x]) => Math.floor(x)));
    };
    expect([3, 4].some((x) => columns(band).has(x))).toBe(false);
    expect([2, 3, 4, 5].every((x) => columns(across).has(x))).toBe(true);
    // Only bars of the gap in view: nothing without it, the columns in view with it.
    const inGap = { ...dense, visibleRange: { from: 12, to: 19 } } as ViewportState;
    expect(columns(band, inGap).size).toBe(0);
    expect([3, 4].every((x) => columns(across, inGap).has(x))).toBe(true);
  });

  it('reaches a bar out of the view when what is drawn past the last bar is in view', () => {
    // Bars 3 to 5 and three places past the last bar are in view; the gap starts on bar 0.
    const scrolled = { ...viewport, offset: 30, visibleRange: { from: 3, to: 5 } } as ViewportState;
    const series: (IndicatorValue | null)[] = [{ a: 80, b: 60 }, null, null, { a: 75 }, null, null];
    const draw = (ahead: (IndicatorValue | null)[], fill: IndicatorFill) => {
      const { ctx, outlines } = fillRecorder();
      renderPlots(ctx, out(series, undefined, ahead), scrolled, hidden, plots, [fill]);
      return outlines.map((o) => o.points);
    };
    const ahead = [null, { a: 70, b: 50 }, { a: 70, b: 50 }];
    expect(draw(ahead, band)).toEqual([outline([[7, 70, 50], [8, 70, 50]], 30)]);
    expect(draw(ahead, across)).toEqual([outline([[0, 80, 60], [7, 70, 50], [8, 70, 50]], 30)]);
    // It goes on to a place past the last bar that is out of the view too.
    const far = [...new Array<null>(7).fill(null), { a: 70, b: 50 }];
    expect(draw(far, band)).toEqual([]);
    expect(draw(far, across)).toEqual([outline([[0, 80, 60], [13, 70, 50]], 30)]);
    // And to one when no place past the last bar is in view.
    expect(shaded(series, across, view(1, 2))).toEqual([]);
    const { ctx, outlines } = fillRecorder();
    renderPlots(ctx, out(series, undefined, far), view(1, 2), hidden, plots, [across]);
    expect(outlines.map((o) => o.points)).toEqual([outline([[0, 80, 60], [13, 70, 50]])]);
  });

  it('holds every bar of a view between a bar before it and one after it', () => {
    // Bars 1 to 6 in view, the last of them without a value: the band comes from bar 0 and goes on to bar 7.
    const series: (IndicatorValue | null)[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i === 6 ? null : { a: 80, b: 60, on: 1, c: 0 }));
    const all = outline([0, 1, 2, 3, 4, 5, 7].map((i): [number, number, number] => [i, 80, 60]));
    expect(shaded(series, across, view(1, 6)).map((o) => o.points)).toEqual([all]);
    expect(shaded(series, { ...across, where: 'on' }, view(1, 6)).map((o) => o.points)).toEqual([all]);
    expect(shaded(series, { ...across, paletteBy: 'c' }, view(1, 6), ['#aa0000']).map((o) => o.points)).toEqual([all]);
  });

  it('starts again in the view after a bar that says no, with a bar out of the view before it', () => {
    const series = (marks: number[]): (IndicatorValue | null)[] => [0, 1, 2, 3, 4].map((i) => (i === 1 || i === 2 ? null : { a: 80, b: 60, ...(marks.includes(i) ? { on: 1 } : {}) }));
    const only = { ...across, where: 'on' };
    // Bar 3 says no: the stretch into it, from bar 0, is not shaded; the one to bar 4 is.
    expect(shaded(series([4]), only, view(3, 4)).map((o) => o.points)).toEqual([outline([[3, 80, 60], [4, 80, 60]])]);
    expect(shaded(series([3]), only, view(3, 4)).map((o) => o.points)).toEqual([outline([[0, 80, 60], [3, 80, 60]])]);
    expect(shaded(series([3, 4]), only, view(3, 4)).map((o) => o.points)).toEqual([outline([[0, 80, 60], [3, 80, 60], [4, 80, 60]])]);
  });

  it('zoomed out, shades a gap from top to bottom on the lines between its ends, and starts again on the values after it', () => {
    // Four bars a pixel; bars 8 to 23 have no value. Bar 7 is at x 1.85, 80 over 60; bar 24 at x 6.1, 40 over 20.
    const dense = { ...viewport, barWidth: 0.2, barSpacing: 0.05, visibleRange: { from: 0, to: 31 } } as ViewportState;
    const series = Array.from({ length: 32 }, (_, i) => (i >= 8 && i < 24 ? null : i < 8 ? { a: 80, b: 60, c: 0 } : { a: 40, b: 20, c: 1 }));
    const columnsOf = (fill: IndicatorFill, palette?: string[]) => {
      const { ctx, rects, rectColors } = fillRecorder();
      renderPlots(ctx, out(series, palette), dense, hidden, plots, [fill]);
      return rects.map(([x, y, w, h], k) => ({ x, y, w, h, color: rectColors[k] }));
    };
    const drawn = columnsOf(across);
    for (const col of [2, 3, 4, 5]) {
      const along = (col + 0.5 - 1.85) / (6.1 - 1.85);
      const column = drawn.filter((r) => r.x === col);
      expect(column, `column ${col}`).toHaveLength(1);
      expect(column[0].y).toBeCloseTo(20 + 40 * along, 6);
      expect(column[0].h).toBeCloseTo(20, 6);
      expect(column[0].w).toBe(1);
    }
    // The column of the bar after the gap is 40 over 20, not joined to the 80 over 60 before the gap.
    expect(drawn.filter((r) => r.x === 6)).toEqual([expect.objectContaining({ y: 60, h: 20 })]);
    expect(drawn.filter((r) => r.x === 1)).toEqual([expect.objectContaining({ y: 20, h: 20 })]);
    // No column twice: a see-through band would be darker there.
    expect(new Set(drawn.map((r) => r.x)).size).toBe(drawn.length);

    // Coloured bar by bar: the gap is in the colour of the bar it ends on, and each column still once.
    const coloured = columnsOf({ ...across, paletteBy: 'c' }, ['#aa0000', '#00aa00']);
    const after = coloured.find((r) => r.x === 7)!.color;
    expect(coloured.find((r) => r.x === 0)!.color).not.toBe(after);
    for (const col of [2, 3, 4, 5]) expect(coloured.filter((r) => r.x === col).map((r) => r.color), `column ${col}`).toEqual([after]);
    // Kept to the bars that say so: with none marked after the gap, the gap is not shaded.
    const marked = series.map((point, i) => (point && i < 8 ? { ...point, on: 1 } : point));
    const { ctx, rects } = fillRecorder();
    renderPlots(ctx, out(marked), dense, hidden, plots, [{ ...across, where: 'on' }]);
    expect(rects.some(([x]) => x >= 2)).toBe(false);
    expect(rects.some(([x]) => x === 1)).toBe(true);
  });

  it('zoomed out, fills no column outside the chart for a gap that starts far out of the view', () => {
    // Four bars a pixel, scrolled 2,000 bars on: the gap starts 500 px left of the chart and ends in it.
    const far = { ...viewport, barWidth: 0.2, barSpacing: 0.05, offset: 500, visibleRange: { from: 2000, to: 2031 } } as ViewportState;
    const series = Array.from({ length: 2032 }, (_, i) => (i >= 1 && i < 2020 ? null : { a: 80, b: 60 }));
    const { ctx, rects } = fillRecorder();
    renderPlots(ctx, out(series), far, hidden, plots, [across]);
    const xs = rects.map(([x]) => x);
    // Out of the chart, the column of the bar the gap starts on and no other.
    expect(xs.filter((x) => x < 0)).toEqual([-500]);
    expect(Math.max(...xs)).toBeLessThan(60);
    expect([0, 1, 2, 3, 4].every((x) => xs.some((at) => Math.floor(at) === x))).toBe(true);
  });

  it('looks for the bar a gap ends on 100,000 bars each way, and no further', () => {
    const REACH = 100_000;
    const gap = (length: number) => [{ a: 80, b: 60 }, ...new Array<null>(length).fill(null), { a: 70, b: 50 }];
    // The view is the bar past the first: the gap's start is a bar away, its end `length` bars away.
    const within = shaded(gap(REACH), across, view(1, 1));
    expect(within.map((o) => o.points.length)).toEqual([4]);
    expect(shaded(gap(REACH + 1), across, view(1, 1))).toEqual([]);
    // The same looking back, from the bar before the gap's end.
    expect(shaded(gap(REACH), across, view(REACH, REACH)).map((o) => o.points.length)).toEqual([4]);
    expect(shaded(gap(REACH + 1), across, view(REACH + 1, REACH + 1))).toEqual([]);
  });
});
