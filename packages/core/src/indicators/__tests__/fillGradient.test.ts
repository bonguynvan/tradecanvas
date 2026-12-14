import { describe, it, expect } from 'vitest';
import type { IndicatorFill, IndicatorOutput, IndicatorPlot, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { fadeBy } from '@tradecanvas/commons';
import { renderPlots } from '../plots.js';
import { barIndexToX } from '../../viewport/ScaleMapping.js';

const PALETTE = ['#ff0000', '#0000ff', '#00ff0080'];
// As a fill at full strength paints them.
const RED = fadeBy('#ff0000', 1);
const BLUE = fadeBy('#0000ff', 1);
const OWN = fadeBy('#112233', 1);
const out = (series: (IndicatorValue | null)[], palette: string[] = PALETTE): IndicatorOutput => ({ values: new Map(), series, palette });

// 10 px a bar, its middle 4 px in; values 0 to 100 over y 100 to 0.
const viewport = {
  visibleRange: { from: 0, to: 5 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 60, height: 100 },
} as ViewportState;
const style = { colors: ['#112233', '#445566'], lineWidths: [1.5], opacity: 1, plots: { a: { visible: false }, b: { visible: false } } };
const plots: IndicatorPlot[] = [{ key: 'a', title: 'A', color: 0 }, { key: 'b', title: 'B', color: 1 }];
const band: IndicatorFill = {
  between: ['a', 'b'], color: 0, opacity: 1, paletteBy: 'c',
  gradient: { top: 'gt', bottom: 'gb', topColor: 'gtc', bottomColor: 'gbc' },
};

interface Gradient { y0: number; y1: number; x0: number; x1: number; stops: [number, string][] }
interface Shade { points: [number, number][]; columns: number[]; paint: string | Gradient }

/** Records each path as it is filled, with what it is filled in: a colour, or a gradient and its stops. */
function recorder() {
  const shades: Shade[] = [];
  const state: Record<string | symbol, unknown> = { fillStyle: '', globalAlpha: 1 };
  let path: [number, number][] = [];
  // The pixel columns a path fills whole, zoomed out.
  let columns: number[] = [];
  const methods: Record<string, (...args: never[]) => unknown> = {
    beginPath: () => {
      path = [];
      columns = [];
    },
    moveTo: (x: number, y: number) => { path.push([x, y]); },
    lineTo: (x: number, y: number) => { path.push([x, y]); },
    rect: (x: number) => { columns.push(x); },
    fill: () => {
      if (path.length > 0 || columns.length > 0) shades.push({ points: [...path], columns: [...columns], paint: state.fillStyle as string | Gradient });
      path = [];
      columns = [];
    },
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => {
      // As a browser does with a place that is not one.
      if (![x0, y0, x1, y1].every(Number.isFinite)) throw new TypeError('a gradient between places that are not on the canvas');
      const gradient: Gradient & { addColorStop: (at: number, color: string) => void } = {
        x0, y0, x1, y1, stops: [],
        addColorStop(at, color) {
          // As a browser does: a colour it can't read is refused with an error, not left out.
          if (!/^(#|rgba?\()/.test(color)) throw new DOMException(`${color} is no colour`, 'SyntaxError');
          gradient.stops.push([at, color]);
        },
      };
      return gradient;
    },
    getLineDash: () => [],
  };
  const ctx = new Proxy(state, {
    get: (target, key) => (typeof key === 'string' && key in methods ? methods[key] : key in target ? target[key] : () => {}),
    set: (target, key, value) => {
      // As a browser does: a colour it can't read leaves the one before in place.
      if (key === 'fillStyle' && typeof value === 'string' && !/^(#|rgba?\()/.test(value)) return true;
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, shades };
}

function shaded(series: (IndicatorValue | null)[], fill: IndicatorFill = band, at: ViewportState = viewport, palette: string[] = PALETTE) {
  const got = recorder();
  renderPlots(got.ctx, out(series, palette), at, style, plots, [fill]);
  return got;
}
const isGradient = (paint: string | Gradient): paint is Gradient => typeof paint !== 'string';
/** The stretches from bar to bar a path covers: the x of each one's two ends. */
const stretches = (shade: Shade) => [...new Set(shade.points.map(([x]) => x))].sort((a, b) => a - b);

/** A bar between 80 and 60, shaded from red at `top` to blue at `bottom`. */
const bar = (top = 80, bottom = 60, more: IndicatorValue = {}): IndicatorValue => ({ a: 80, b: 60, gt: top, gb: bottom, gtc: 0, gbc: 1, ...more });

describe('a fill shaded from one colour to another', () => {
  it('runs from its top value to its bottom value, in the colours its bars name', () => {
    const { shades } = shaded([bar(), bar(), bar()]);
    expect(shades).toHaveLength(1);
    const [{ paint, points }] = shades;
    expect(isGradient(paint)).toBe(true);
    // Straight down: from the top value's y (80: 20) to the bottom value's (60: 40).
    expect(paint).toMatchObject({ x0: 0, x1: 0, y0: 20, y1: 40, stops: [[0, RED], [1, BLUE]] });
    // The band's two stretches, between the plots.
    expect(stretches(shades[0])).toEqual([4, 14, 24]);
    expect(Math.min(...points.map(([, y]) => y))).toBe(20);
    expect(Math.max(...points.map(([, y]) => y))).toBe(40);
  });

  it('may run between other values than the plots it is between', () => {
    const { shades } = shaded([bar(100, 0), bar(100, 0)]);
    expect(shades[0].paint).toMatchObject({ y0: 0, y1: 100 });
    // The band is still between the plots.
    expect(shades[0].points.map(([, y]) => y).sort((a, b) => a - b)).toEqual([20, 20, 40, 40]);
  });

  it('shades each stretch as the bar it ends on says', () => {
    const { shades } = shaded([bar(), bar(90, 50), bar(90, 50), bar(70, 65)]);
    expect(shades.map((s) => [stretches(s), (s.paint as Gradient).y0, (s.paint as Gradient).y1])).toEqual([
      [[4, 14, 24], 10, 50],
      [[24, 34], 30, 35],
    ]);
  });

  it('takes its colours at the strength of the fill, a colour see-through of its own staying so', () => {
    const { shades } = shaded([bar(), bar(80, 60, { gbc: 2 })], { ...band, opacity: 0.5 });
    expect((shades[0].paint as Gradient).stops).toEqual([[0, fadeBy('#ff0000', 0.5)], [1, fadeBy('#00ff0080', 0.5)]]);
  });

  it('is plain on a bar that has not all four, in the colour that bar has', () => {
    const plain = { a: 80, b: 60, c: 1 };
    const { shades } = shaded([bar(), bar(), plain, plain, bar(), { a: 80, b: 60, gt: 80, gb: 60, gtc: 0 }]);
    const gradients = shades.filter((s) => isGradient(s.paint));
    const plains = shades.filter((s) => !isGradient(s.paint));
    expect(gradients.flatMap(stretches)).toEqual([4, 14, 34, 44]);
    // The stretches that end on the plain bars, and on the one with no bottom colour (the fill's own colour there).
    expect(plains.map((s) => [stretches(s), s.paint])).toEqual(expect.arrayContaining([[[14, 24, 34], BLUE], [[44, 54], OWN]]));
    expect(plains).toHaveLength(2);
  });

  it('is plain where a bar names no colour of the palette', () => {
    const { shades } = shaded([bar(), bar(80, 60, { gtc: 9 })]);
    expect(shades.map((s) => isGradient(s.paint))).toEqual([false]);
  });

  it('is its top colour where its two values are one', () => {
    const { shades } = shaded([bar(), bar(70, 70)]);
    expect(shades).toHaveLength(1);
    expect(shades[0].paint).toBe(RED);
  });

  it('keeps to the bars a field says, as a plain fill does', () => {
    const { shades } = shaded([bar(), bar(), bar(80, 60, { on: 1 }), bar()], { ...band, where: 'on' });
    expect(shades.map(stretches)).toEqual([[14, 24]]);
  });

  it('breaks where a plot has no value, and goes on across the gap when asked', () => {
    const series = [bar(), bar(), { a: 80 }, bar(), bar()];
    expect(shaded(series).shades.map(stretches)).toEqual([[4, 14, 34, 44]]);
    expect(shaded(series, { ...band, acrossGaps: true }).shades.map(stretches)).toEqual([[4, 14, 34, 44]]);
    // Across the gap the path covers the stretch from bar 1 to bar 3 too: without, its two pieces are apart.
    const pieces = (fill: IndicatorFill) => shaded(series, fill).shades[0].points.length;
    expect(pieces({ ...band, acrossGaps: true })).toBeGreaterThan(pieces(band));
  });

  it('starts off the left edge, on the bar before the first in view', () => {
    const { shades } = shaded([bar(), bar(), bar(), bar()], band, { ...viewport, visibleRange: { from: 2, to: 3 } } as ViewportState);
    expect(shades.map(stretches)).toEqual([[14, 24, 34]]);
  });

  it('zoomed out below a pixel a bar, shades a stretch a pixel column at the most', () => {
    const many = Array.from({ length: 4000 }, (_, i) => bar(80 + (i % 7), 60));
    const far = { ...viewport, visibleRange: { from: 0, to: 3999 }, barWidth: 0.01, barSpacing: 0.005, chartRect: { x: 0, y: 0, width: 60, height: 100 } } as ViewportState;
    const { shades } = shaded(many, band, far);
    expect(shades.length).toBeGreaterThan(0);
    expect(shades.length).toBeLessThanOrEqual(61);
    expect(shades.every((s) => isGradient(s.paint))).toBe(true);
  });

  // A quarter of a pixel a bar: four bars a pixel column.
  const far = (bars: number) => ({ ...viewport, visibleRange: { from: 0, to: bars - 1 }, barWidth: 0.15, barSpacing: 0.1 }) as ViewportState;
  const columnOf = (i: number, at: ViewportState) => Math.floor(barIndexToX(i, at));

  it('zoomed out, shades each pixel column once, as the last bar in it that asks says, and no column of plain bars', () => {
    // Runs of six bars, a column and a half: shaded, then plain.
    const isShaded = (i: number) => i % 12 < 6;
    const many = Array.from({ length: 240 }, (_, i) => (isShaded(i) ? bar(80 + (i % 7), 60) : { a: 80, b: 60, c: 2 }));
    const at = far(many.length);
    const { shades } = shaded(many, band, at);
    // The top each column is shaded from: its last bar's that asks, the first bar being no stretch's end.
    const tops = new Map<number, number>();
    many.forEach((_, i) => { if (i > 0 && isShaded(i)) tops.set(columnOf(i, at), 80 + (i % 7)); });
    const drawn = shades.filter((s) => isGradient(s.paint)).flatMap((s) => s.columns.map((column) => [column, 100 - (s.paint as Gradient).y0]));
    expect(drawn.sort((a, b) => a[0] - b[0])).toEqual([...tops].sort((a, b) => a[0] - b[0]));
    expect(shades.every((s) => s.points.length === 0)).toBe(true);
    // A column whose bars are all plain is plain, and a column whose bars all ask is no plain one, but for the one a plain stretch starts in.
    const plain = new Set(shades.filter((s) => !isGradient(s.paint)).flatMap((s) => s.columns));
    const asking = (column: number) => many.map((_, i) => i).filter((i) => columnOf(i, at) === column).map(isShaded);
    for (let column = 0; column < 60; column++) {
      if (asking(column).every((asks) => !asks)) expect(plain.has(column) && !tops.has(column), `column ${column}`).toBe(true);
      const startsPlain = asking(column + 1)[0] === false;
      if (asking(column).every(Boolean) && !startsPlain) expect(plain.has(column), `column ${column}`).toBe(false);
    }
  });

  it('zoomed out, a stretch across a gap wider than a column is shaded all the way', () => {
    const gapped = Array.from({ length: 240 }, (_, i) => (i === 0 || i === 200 ? bar() : null));
    const at = far(gapped.length);
    const { shades } = shaded(gapped, { ...band, acrossGaps: true }, at);
    const gradients = shades.filter((s) => isGradient(s.paint));
    expect(gradients.flatMap(stretches)).toEqual([barIndexToX(0, at), barIndexToX(200, at)]);
    expect(gradients.flatMap((s) => s.columns)).toEqual([columnOf(200, at)]);
  });

  it('shades a stretch one of whose colours is no colour in the other, and one whose two are none in nothing', () => {
    // A worker hands on a colour it refuses as '', and a misspelt name gets through as it is.
    const palette = ['#ff0000', '', 'blu'];
    const { shades } = shaded([bar(80, 60, { gtc: 0, gbc: 1 }), bar(80, 60, { gtc: 0, gbc: 1 }), bar(80, 60, { gtc: 2, gbc: 1 })], band, viewport, palette);
    expect(shades.map((s) => s.paint)).toEqual([RED, 'rgba(0, 0, 0, 0)']);
  });

  it('shades a stretch from a line to itself in the colour that can be read, not in the one before it', () => {
    const palette = ['#ff0000', '#0000ff', ''];
    const { shades } = shaded([bar(), bar(70, 70, { gtc: 1, gbc: 1 }), bar(75, 75, { gtc: 2, gbc: 0 })], band, viewport, palette);
    expect(shades.map((s) => s.paint)).toEqual([BLUE, RED]);
  });

  it('shades nothing, and does not throw, where a value is too far off the scale to have a place', () => {
    // 1e308 over a scale 1e-300 high is past the largest number: no place on the canvas at all.
    const tiny = { ...viewport, priceRange: { min: 0, max: 1e-300 } } as ViewportState;
    const { shades } = shaded([bar(1e308, 0), bar(1e308, 0)], band, tiny);
    expect(shades.map((s) => s.paint)).toEqual(['rgba(0, 0, 0, 0)']);
  });

  it('is a plain fill for one that names no gradient', () => {
    const { gradient: _none, ...plain } = band;
    const { shades } = shaded([bar(), bar()], plain);
    expect(shades.map((s) => s.paint)).toEqual([OWN]);
  });
});
