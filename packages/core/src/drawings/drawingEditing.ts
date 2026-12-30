import type { AnchorPoint, Point, ViewportState } from '@tradecanvas/commons';
import { priceToY, timeToX, xToTime, yToPrice } from '../viewport/ScaleMapping.js';

/** Shift keeps a line at a multiple of this angle on screen. */
const SNAP_ANGLE = Math.PI / 4;

/**
 * The tools whose points Shift keeps at 45° steps from the point before:
 * lines and paths. A box, a channel's width or a pitchfork's handle has
 * points that mean something else, and stays free.
 */
const ANGLE_TOOLS: ReadonlySet<string> = new Set([
  'trendLine', 'ray', 'extendedLine', 'infoLine', 'trendAngle', 'arrow', 'horizontalRay',
  'measure', 'priceRange', 'dateRange', 'dateAndPriceRange', 'path', 'polyline',
  'fibRetracement', 'fibExtension',
]);

/** Whether Shift keeps `type`'s points at 45° steps (see `ANGLE_TOOLS`). */
export function keepsAngle(type: string): boolean {
  return ANGLE_TOOLS.has(type);
}

/**
 * `to`, turned about `from` to the nearest multiple of 45° on screen: flat,
 * upright or diagonal, as far along that direction as the pointer reaches.
 * Measured in pixels, so it holds on any zoom and on a log scale.
 */
export function constrainAngle(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return to;
  const angle = Math.round(Math.atan2(dy, dx) / SNAP_ANGLE) * SNAP_ANGLE;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  // The pointer projected on the direction, so a near-flat drag keeps its length.
  const along = dx * ux + dy * uy;
  return { x: from.x + clean(along * ux), y: from.y + clean(along * uy) };
}

/** Rounding noise of cos and sin, so a flat line is exactly flat. */
function clean(v: number): number {
  return Math.abs(v) < 1e-9 ? 0 : v;
}

/**
 * The anchor for the pointer at `pos` with Shift held: at 45° steps from
 * `from`. Flat keeps `from`'s price and upright its time exactly, so the
 * line is not a hair off from rounding. A diagonal's time lands on a bar,
 * and its price follows that bar, so the line stays at 45°.
 */
export function constrainedAnchor(from: AnchorPoint, pos: Point, viewport: ViewportState): AnchorPoint {
  const start = anchorToPoint(from, viewport);
  const to = constrainAngle(start, pos);
  if (to.x === start.x) return { time: from.time, price: yToPrice(to.y, viewport) };
  const time = xToTime(to.x, viewport);
  if (to.y === start.y) return { time, price: from.price };
  const across = timeToX(time, viewport) - start.x;
  return { time, price: yToPrice(start.y + Math.sign(to.y - start.y) * Math.abs(across), viewport) };
}

/** The tools Shift keeps square on screen: a box between two corners. */
const SQUARE_TOOLS: ReadonlySet<string> = new Set(['rectangle']);

/** Whether Shift keeps `type` square on screen (see `SQUARE_TOOLS`). */
export function keepsSquare(type: string): boolean {
  return SQUARE_TOOLS.has(type);
}

/**
 * The corner across from corner `handle` of a box drawn between `anchors`:
 * what the box is kept square from while that corner is dragged. Handles 0
 * and 1 are the anchors' corners, 2 the corner at the first's time and the
 * second's price, 3 the fourth (as `RectangleTool` numbers them). Undefined
 * for a side's handle, which moves one side.
 */
export function cornerAcross(anchors: readonly AnchorPoint[], handle: number): AnchorPoint | undefined {
  const [a, b] = anchors;
  if (!a || !b) return undefined;
  if (handle === 0) return b;
  if (handle === 1) return a;
  if (handle === 2) return { time: b.time, price: a.price };
  if (handle === 3) return { time: a.time, price: b.price };
  return undefined;
}

/**
 * The anchor for the pointer at `pos` with Shift held on a box drawn from
 * `from`: the corner of a square on screen, as wide as the pointer went the
 * further way. Its time lands on a bar, and its height follows that width,
 * so the box is square to the pixel.
 */
export function squareAnchor(from: AnchorPoint, pos: Point, viewport: ViewportState): AnchorPoint {
  const start = anchorToPoint(from, viewport);
  const dx = pos.x - start.x;
  const dy = pos.y - start.y;
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  const time = xToTime(start.x + (dx < 0 ? -side : side), viewport);
  const across = Math.abs(timeToX(time, viewport) - start.x);
  return { time, price: yToPrice(start.y + (dy < 0 ? -across : across), viewport) };
}

/** Pointer travel (px) either way before Shift says which way a moved drawing is kept. */
const STRAIGHT_AFTER_PX = 10;

/**
 * Where a drawing moved from `from` goes for the pointer at `to` with Shift
 * held: along the way the pointer went further, across or up and down, and
 * not at all the other way. Free for the first pixels, before the way is plain.
 */
export function straightTravel(from: Point, to: Point): Point {
  const across = Math.abs(to.x - from.x);
  const upright = Math.abs(to.y - from.y);
  if (across < STRAIGHT_AFTER_PX && upright < STRAIGHT_AFTER_PX) return to;
  return across < upright ? { x: from.x, y: to.y } : { x: to.x, y: from.y };
}

/** Where an anchor is on screen. */
export function anchorToPoint(anchor: AnchorPoint, viewport: ViewportState): Point {
  return { x: timeToX(anchor.time, viewport), y: priceToY(anchor.price, viewport) };
}

/** The index of the anchor nearest `pos` on screen, or -1 when there are none. */
export function nearestAnchor(anchors: readonly AnchorPoint[], pos: Point, viewport: ViewportState): number {
  let best = -1;
  let bestDistance = Infinity;
  anchors.forEach((a, i) => {
    const p = anchorToPoint(a, viewport);
    const distance = Math.hypot(p.x - pos.x, p.y - pos.y);
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
}
