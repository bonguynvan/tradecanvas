import type { IndicatorLineDrawing, IndicatorLineFillDrawing, IndicatorPoint, IndicatorPolylineDrawing } from '@tradecanvas/commons';
import { inView, isPoint, stroke, xOf, type Draw } from './indicatorDraw.js';

/** How far apart a curve's points are drawn, px, and the most of them between two of its own. */
const CURVE_STEP = 4;
const MAX_CURVE_STEPS = 24;
/** How far past the view a curve's or a line's points are still drawn, in bars. */
const AROUND = 1;
/** How far past the pane a filled shape is drawn, px: its sides are off the pane. */
const FILL_AROUND = 50;

interface XY {
  x: number;
  y: number;
}

/** Where the line through `a` and `b` meets the pane's left or right edge, past `b`. */
function edgePoint(a: XY, b: XY, d: Draw): XY {
  const { x, y, width, height } = d.viewport.chartRect;
  if (a.x === b.x) return { x: b.x, y: b.y >= a.y ? y + height : y };
  const edge = b.x > a.x ? x + width : x;
  return { x: edge, y: a.y + ((b.y - a.y) * (edge - a.x)) / (b.x - a.x) };
}

/** A line's ends as drawn, carried on where it is; null when it has none to draw, or is off the bars in view. */
export function lineEnds(line: IndicatorLineDrawing | undefined, d: Draw): readonly [XY, XY] | null {
  if (!line || !isPoint(line.from) || !isPoint(line.to)) return null;
  const extend = line.extend ?? 'none';
  const lo = Math.min(line.from.bar, line.to.bar);
  const hi = Math.max(line.from.bar, line.to.bar);
  const towardsTo = line.to.bar >= line.from.bar;
  const pastTo = extend === 'right' || extend === 'both';
  const pastFrom = extend === 'left' || extend === 'both';
  if (!inView(lo, hi, d.viewport, towardsTo ? pastFrom : pastTo, towardsTo ? pastTo : pastFrom)) return null;
  const from = { x: xOf(line.from, d.viewport), y: d.toY(line.from.value) };
  const to = { x: xOf(line.to, d.viewport), y: d.toY(line.to.value) };
  return [pastFrom ? edgePoint(to, from, d) : from, pastTo ? edgePoint(from, to, d) : to];
}

export function drawLine(line: IndicatorLineDrawing, d: Draw): void {
  const ends = lineEnds(line, d);
  if (!ends) return;
  const { ctx } = d;
  ctx.beginPath();
  ctx.moveTo(ends[0].x, ends[0].y);
  ctx.lineTo(ends[1].x, ends[1].y);
  stroke(d, line.color ?? d.color, line.width ?? 1, line.lineStyle);
}

/** The space between two lines: from one's ends to the other's, whichever way each runs. */
export function drawLineFill(fill: IndicatorLineFillDrawing, d: Draw): void {
  const [first, second] = fill.lines ?? [];
  const a = lineEnds(first, d);
  const b = lineEnds(second, d);
  if (!a || !b || typeof fill.color !== 'string') return;
  const against = (a[1].x - a[0].x) * (b[1].x - b[0].x) < 0;
  const [near, far] = against ? [b[1], b[0]] : b;
  const { ctx } = d;
  ctx.beginPath();
  ctx.moveTo(a[0].x, a[0].y);
  ctx.lineTo(a[1].x, a[1].y);
  ctx.lineTo(far.x, far.y);
  ctx.lineTo(near.x, near.y);
  ctx.closePath();
  ctx.fillStyle = fill.color;
  ctx.fill();
}

/** A curve from `b` to `c`, coming from `a` and going to `e`: through all four, as a Catmull-Rom one. */
function curveTo(path: (p: XY) => void, a: XY, b: XY, c: XY, e: XY): void {
  const steps = Math.min(MAX_CURVE_STEPS, Math.max(2, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / CURVE_STEP)));
  const at = (t: number, p0: number, p1: number, p2: number, p3: number) =>
    0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  for (let i = 1; i < steps; i++) path({ x: at(i / steps, a.x, b.x, c.x, e.x), y: at(i / steps, a.y, b.y, c.y, e.y) });
  path(c);
}

const isPlaced = (p: IndicatorPoint | undefined): p is IndicatorPoint => isPoint(p) && Number.isFinite(p.bar) && Number.isFinite(p.value);

/** Whether a piece between two points reaches the bars in view. */
const pieceInView = (a: IndicatorPoint, b: IndicatorPoint, d: Draw) =>
  inView(Math.min(a.bar, b.bar), Math.max(a.bar, b.bar), d.viewport, false, false, AROUND);

/** A polyline's runs of points as drawn, a curve's between its own: a run ends where a piece is left out. */
function runsOf(line: IndicatorPolylineDrawing, points: readonly IndicatorPoint[], d: Draw, isKept: (a: IndicatorPoint, b: IndicatorPoint) => boolean): XY[][] {
  const count = points.length;
  const at = points.map((p) => ({ x: xOf(p, d.viewport), y: d.toY(p.value) }));
  // Past an end there is the end again, or the other end of a closed one.
  const point = (i: number) => at[line.closed ? (i + count) % count : Math.min(count - 1, Math.max(0, i))];
  const runs: XY[][] = [];
  let run: XY[] | null = null;
  for (let i = 0; i < (line.closed ? count : count - 1); i++) {
    if (!isKept(points[i], points[(i + 1) % count])) {
      run = null;
      continue;
    }
    if (!run) runs.push((run = [at[i]]));
    const into: XY[] = run;
    if (line.curved) curveTo((p) => into.push(p), point(i - 1), point(i), point(i + 1), point(i + 2));
    else into.push(point(i + 1));
  }
  return runs;
}

/** The part of a shape on one side of an upright: its sides that cross it cut there. */
function cutAt(shape: readonly XY[], x: number, isInside: (p: XY) => boolean): XY[] {
  return shape.flatMap((p, i) => {
    const before = shape[(i + shape.length - 1) % shape.length];
    const crossing = isInside(p) !== isInside(before) ? [{ x, y: before.y + ((p.y - before.y) * (x - before.x)) / (p.x - before.x) }] : [];
    return isInside(p) ? [...crossing, p] : crossing;
  });
}

/** The shape's part about the pane: points far off it are too far for the canvas to fill between. */
function aboutPane(shape: readonly XY[], d: Draw): XY[] {
  const { x, width } = d.viewport.chartRect;
  const left = x - FILL_AROUND;
  const right = x + width + FILL_AROUND;
  return cutAt(cutAt(shape, left, (p) => p.x >= left), right, (p) => p.x <= right);
}

function trace(ctx: CanvasRenderingContext2D, runs: readonly (readonly XY[])[], isClosed: boolean): void {
  ctx.beginPath();
  for (const run of runs) {
    run.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    if (isClosed && run.length > 0) ctx.closePath();
  }
}

/** The bars a polyline's points are over; null with fewer than two. */
function barsOf(points: readonly (IndicatorPoint | undefined)[]): { lo: number; hi: number } | null {
  let lo = Infinity;
  let hi = -Infinity;
  let count = 0;
  for (const p of points) {
    if (!isPlaced(p)) continue;
    count++;
    lo = Math.min(lo, p.bar);
    hi = Math.max(hi, p.bar);
  }
  return count < 2 ? null : { lo, hi };
}

export function drawPolyline(line: IndicatorPolylineDrawing, d: Draw): void {
  if (!Array.isArray(line.points)) return;
  const bars = barsOf(line.points);
  if (!bars || !inView(bars.lo, bars.hi, d.viewport)) return;
  const points = (line.points as readonly IndicatorPoint[]).filter(isPlaced);
  const { ctx } = d;
  if (line.fill) {
    // What is off the view shapes what is in it: all of its points, then its part about the pane.
    const [whole = []] = runsOf(line, points, d, () => true);
    trace(ctx, [aboutPane(whole, d)], true);
    ctx.fillStyle = line.fill;
    ctx.fill();
  }
  const color = line.color ?? d.color;
  if (color === 'transparent') return;
  let isWhole = true;
  const runs = runsOf(line, points, d, (a, b) => {
    const isKept = pieceInView(a, b, d);
    isWhole &&= isKept;
    return isKept;
  });
  trace(ctx, runs, line.closed === true && isWhole);
  stroke(d, color, line.width ?? 1, line.lineStyle);
}
