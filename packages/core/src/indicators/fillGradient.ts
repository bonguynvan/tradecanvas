import type { IndicatorFillGradient, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { barIndexToX } from '../viewport/ScaleMapping.js';
import { isDenseSlots } from './linePen.js';
import { finite, isIndex } from './values.js';

type Point = IndicatorValue | null | undefined;

/** What the stretch of a fill that ends on a bar is shaded in: two colours, each at a value. */
export interface BarGradient {
  top: number;
  bottom: number;
  topColor: string;
  bottomColor: string;
}

/** A bar a fill drawn across gaps reaches out of those drawn. */
interface Reached {
  i: number;
  point: Point;
}

/**
 * Whether the stretch that ends on `point` is shaded from one colour to
 * another: the bar has the gradient's two values and, for each, a place in
 * the palette. A stretch that is not is shaded plain.
 */
export function hasGradient(fields: IndicatorFillGradient, palette: readonly string[], point: Point): point is IndicatorValue {
  return (
    finite(point, fields.top) !== undefined && finite(point, fields.bottom) !== undefined &&
    isIndex(point?.[fields.topColor], palette.length) && isIndex(point?.[fields.bottomColor], palette.length)
  );
}

/** The gradient the stretch that ends on `point` is shaded in, or null: it is shaded plain. */
export function gradientAt(fields: IndicatorFillGradient, palette: readonly string[], point: Point): BarGradient | null {
  if (!hasGradient(fields, palette, point)) return null;
  return {
    top: point[fields.top] as number, bottom: point[fields.bottom] as number,
    topColor: palette[point[fields.topColor] as number], bottomColor: palette[point[fields.bottomColor] as number],
  };
}

/** What a stretch neither of whose colours can be read is filled in: nothing that shows. */
const NO_PAINT = 'rgba(0, 0, 0, 0)';

/** Whether `gradient` took `color` at `at`: a browser throws on a colour it can't read, where a plain fill leaves it out. */
function tookStop(gradient: CanvasGradient, at: number, color: string): boolean {
  try {
    gradient.addColorStop(at, color);
    return true;
  } catch {
    return false;
  }
}

/**
 * What a shape is filled in: the gradient straight down from `y0` to `y1`,
 * or the first colour where the two are one line. A colour that is no colour
 * (one a worker refused, a misspelt name) leaves the other one alone, so one
 * bad colour in a script costs its stretch the gradient instead of throwing,
 * or, set as a plain fill, leaving the colour of the shape before in place.
 */
function paintOf(ctx: CanvasRenderingContext2D, y0: number, y1: number, first: string, second: string): string | CanvasGradient {
  // A gradient between places that are not on the canvas throws as well.
  if (!Number.isFinite(y0) || !Number.isFinite(y1)) return NO_PAINT;
  // The gradient reads both colours, the one line's too, which then paints nothing and is not used.
  const gradient = ctx.createLinearGradient(0, y0, 0, y1);
  const hasFirst = tookStop(gradient, 0, first);
  const hasSecond = tookStop(gradient, 1, second);
  if (hasFirst && hasSecond && y0 !== y1) return gradient;
  if (hasFirst) return first;
  return hasSecond ? second : NO_PAINT;
}

/** The paths of a pass, a gradient each: shapes shaded alike, one after another, are one path and one fill. */
function gradientPaths(ctx: CanvasRenderingContext2D, toY: (v: number) => number, shade: (color: string) => string) {
  let shadedAs = '';
  let open = false;
  const flush = () => {
    if (open) ctx.fill();
    open = false;
  };
  /** Has the next shape go on a path shaded as `gradient`: the open one, or a new one. */
  const shadeAs = (gradient: BarGradient) => {
    const y0 = toY(gradient.top);
    const y1 = toY(gradient.bottom);
    const as = `${y0}|${y1}|${gradient.topColor}|${gradient.bottomColor}`;
    if (open && as === shadedAs) return;
    flush();
    ctx.beginPath();
    ctx.fillStyle = paintOf(ctx, y0, y1, shade(gradient.topColor), shade(gradient.bottomColor));
    shadedAs = as;
    open = true;
  };
  return { shadeAs, flush };
}

/**
 * The stretches of the area between two fields that `isShaded` holds for,
 * each from the bar before it to the bar it ends on and shaded as that bar
 * says (`gradientOf`); stretches shaded alike, one after another, are one
 * path. The others are left to the plain fill, which takes the bars
 * `isShaded` does not hold for. Given `ends`, it goes on over the bars that
 * have not both fields, as the plain fill does. Zoomed out below a pixel a
 * bar it fills pixel columns, as the plain fill does: the column a stretch
 * ends in, from the band's highest edge in it to its lowest, shaded as the
 * last of those bars says, so a frame fills no more than the pane is wide.
 */
export function drawGradientFill(
  ctx: CanvasRenderingContext2D, series: readonly Point[], between: readonly [string, string], from: number, to: number,
  viewport: ViewportState, toY: (v: number) => number,
  isShaded: (point: Point) => boolean,
  gradientOf: (point: Point) => BarGradient | null,
  /** A colour at the fill's strength. */
  shade: (color: string) => string,
  ends: { before: Reached | null; after: Reached | null } | null,
): void {
  const dense = isDenseSlots(viewport);
  const both = (point: Point): point is IndicatorValue => finite(point, between[0]) !== undefined && finite(point, between[1]) !== undefined;
  /** Where one of the band's two edges is at a bar that has both. */
  const edge = (point: IndicatorValue, side: 0 | 1) => toY(point[between[side]] as number);
  const paths = gradientPaths(ctx, toY, shade);

  // Zoomed out: the pixel column being gathered, the band's reach in it, and the last bar in it that is shaded.
  let column = Number.NaN;
  let high = 0;
  let low = 0;
  let last: IndicatorValue | null = null;
  const reach = (point: IndicatorValue) => {
    high = Math.min(high, edge(point, 0), edge(point, 1));
    low = Math.max(low, edge(point, 0), edge(point, 1));
  };
  const startColumn = (at: number) => {
    column = at;
    high = Number.POSITIVE_INFINITY;
    low = Number.NEGATIVE_INFINITY;
  };
  const fillColumn = () => {
    const gradient = last ? gradientOf(last) : null;
    if (gradient) {
      paths.shadeAs(gradient);
      ctx.rect(column, high, 1, low - high);
    }
    last = null;
    column = Number.NaN;
  };

  const stretch = (a: number, start: IndicatorValue, b: number, end: IndicatorValue) => {
    if (!isShaded(end)) return;
    const xa = barIndexToX(a, viewport);
    const xb = barIndexToX(b, viewport);
    const endsIn = Math.floor(xb);
    // Zoomed out, a stretch is within a column or to the next one, but for one across a gap.
    const isColumn = dense && endsIn - Math.floor(xa) <= 1;
    if (isColumn && endsIn === column) {
      reach(end);
      last = end;
      return;
    }
    if (dense) fillColumn();
    if (!isColumn) {
      const gradient = gradientOf(end);
      if (!gradient) return;
      paths.shadeAs(gradient);
      ctx.moveTo(xa, edge(start, 0));
      ctx.lineTo(xb, edge(end, 0));
      ctx.lineTo(xb, edge(end, 1));
      ctx.lineTo(xa, edge(start, 1));
      ctx.closePath();
      if (!dense) return;
    }
    // The column it ends in is filled whole, from where the band came into it.
    startColumn(endsIn);
    if (isColumn) reach(start);
    reach(end);
    last = end;
  };

  // The bar a stretch starts on: off the left edge for the one that ends on the first bar in view.
  let prev: IndicatorValue | null = null;
  let prevAt = 0;
  if (ends?.before && both(ends.before.point)) {
    prev = ends.before.point;
    prevAt = ends.before.i;
  } else if (!ends && from > 0 && both(series[from - 1])) {
    prev = series[from - 1] as IndicatorValue;
    prevAt = from - 1;
  }
  const take = (i: number, point: IndicatorValue) => {
    if (prev) stretch(prevAt, prev, i, point);
    prev = point;
    prevAt = i;
  };
  for (let i = from; i <= to; i++) {
    const point = series[i];
    if (both(point)) take(i, point);
    else if (!ends) prev = null;
  }
  // A band that leaves the view in a gap goes on to the next bar with both.
  if (ends?.after && prev && both(ends.after.point)) take(ends.after.i, ends.after.point);
  if (dense) fillColumn();
  paths.flush();
}

/** Whether a stretch that ends on a bar from `from` to `to`, or on `beyond`, is one `isShaded` holds for. */
export function anyShaded(series: readonly Point[], from: number, to: number, beyond: Point, isShaded: (point: Point) => boolean): boolean {
  if (isShaded(beyond)) return true;
  for (let i = from; i <= to; i++) if (isShaded(series[i])) return true;
  return false;
}
