import type { Theme } from '@tradecanvas/commons';
import { withAlpha } from '@tradecanvas/commons';
import { groundInk, strokeHairline, type Rect } from './chartKit.js';

/*
 * The shapes the finance charts are made of, so a bar, a ring, an area and a
 * dot are the same ones on every chart: one corner, one gap, one way to fall
 * back when another part is pointed at.
 */

/** The one corner, px: a bar's end, a box, a tile, a slice, the card. */
export const CORNER = 3;
/** The share of its place a bar takes: the larger part of a golden cut, as a candle's body does. */
export const BAR_SHARE = 0.618;
/** Between two parts that touch, px: the ground shows through. */
export const PART_GAP = 2;
/** How strongly the parts that are not pointed at are drawn while one is. */
export const STEP_BACK = 0.38;
/** How strongly a line's colour fills the area by it, where the area is furthest from its foot. */
export const AREA_TOP_ALPHA = 0.26;

/** The ink of a radar's web, which has no labels to help it: from the ground towards the text. */
const WEB_INK = 0.15;

export const webInk = (theme: Theme): string => groundInk(theme, WEB_INK, theme.grid);

/** The end of a bar its value is at: the one that is rounded. A step between two totals is rounded all round. */
export type BarEnd = 'top' | 'bottom' | 'left' | 'right' | 'all';

/** Rounds the corners at `end`, in the order the canvas takes them: top left, top right, bottom right, bottom left. */
function corners(end: BarEnd, r: number): [number, number, number, number] {
  if (end === 'all') return [r, r, r, r];
  if (end === 'top') return [r, r, 0, 0];
  if (end === 'bottom') return [0, 0, r, r];
  if (end === 'left') return [r, 0, 0, r];
  return [0, r, r, 0];
}

/** A bar in the canvas's fill: square at its foot, rounded at the end its value is at. */
export function fillBar(ctx: CanvasRenderingContext2D, bar: Rect, end: BarEnd, corner = CORNER): void {
  const { x, y, width, height } = bar;
  const across = end === 'left' || end === 'right' ? height : width;
  const along = end === 'left' || end === 'right' ? width : height;
  // Never more than a third of a thin bar, nor more than a short one is long.
  const r = Math.min(corner, across / 3, end === 'all' ? along / 2 : along);
  if (r < 0.5 || typeof ctx.roundRect !== 'function') {
    ctx.fillRect(x, y, width, height);
    return;
  }
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, corners(end, r));
  ctx.fill();
}

/**
 * A colour fading to nothing from `from` to `to` (y, px): to itself at no
 * strength, not to a see-through black. A colour `withAlpha` leaves as it is
 * (a name, `hsl()`) starts whole, and comes to nothing all the same. With
 * `foot`, a place between the two, it is that it comes to nothing at, and
 * the colour is as strong at `to` as at `from`: for an area on both sides.
 */
export function fade(ctx: CanvasRenderingContext2D, from: number, to: number, color: string, alpha = AREA_TOP_ALPHA, foot?: number): CanvasGradient | string {
  const gradient = ctx.createLinearGradient(0, from, 0, to);
  const faint = withAlpha(color, 0);
  const none = faint === color ? 'transparent' : faint;
  try {
    gradient.addColorStop(0, withAlpha(color, alpha));
    if (foot === undefined || to === from) gradient.addColorStop(1, none);
    else {
      gradient.addColorStop(Math.min(1, Math.max(0, (foot - from) / (to - from))), none);
      gradient.addColorStop(1, withAlpha(color, alpha));
    }
    return gradient;
  } catch {
    // A gradient throws on a colour the canvas does not know (`var(--up)`), where a fill only passes over it: no area, and the rest of the chart.
    return 'transparent';
  }
}

/** A dot on a line, on a rim of the ground so it stands clear of the line. */
export function drawDot(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, ground: string): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = ground;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** The line down the plot at the x being read. */
export function drawReadLine(ctx: CanvasRenderingContext2D, x: number, plot: Rect, theme: Theme): void {
  ctx.save();
  ctx.strokeStyle = theme.crosshair;
  ctx.setLineDash([4, 4]);
  strokeHairline(ctx, x, plot.y, x, plot.y + plot.height);
  ctx.restore();
}

export interface RingPart {
  cx: number;
  cy: number;
  inner: number;
  outer: number;
  start: number;
  end: number;
}

/**
 * The outline of a ring's part: its sides stand `gap` / 2 in from its angles
 * all the way along, so the gap between two parts is even, and its corners
 * are rounded as far as it has room for. One too thin for that is cut
 * straight at its angles, with no gap. Says whether it has one.
 */
export function traceRingPart(ctx: CanvasRenderingContext2D, part: RingPart, gap = PART_GAP, corner = CORNER): boolean {
  const { cx, cy, inner, outer, start, end } = part;
  const sweep = end - start;
  ctx.beginPath();
  const whole = sweep >= Math.PI * 2 - 1e-6;
  const half = gap / 2;
  const r = Math.min(corner, (outer - inner) / 2);
  const turn = (radius: number): number => (radius > half + r ? Math.asin((half + r) / radius) : Infinity);
  const out = turn(outer - r);
  const inn = turn(inner + r);
  if (whole || inner <= 0 || r <= 0 || sweep <= 2 * inn || sweep <= 2 * out) {
    ctx.arc(cx, cy, outer, start, end);
    if (inner > 0) ctx.arc(cx, cy, inner, end, start, true);
    else if (!whole) ctx.lineTo(cx, cy);
    ctx.closePath();
    return false;
  }
  const quarter = Math.PI / 2;
  const at = (radius: number, angle: number): [number, number] => [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  ctx.arc(...at(outer - r, start + out), r, start - quarter, start + out);
  ctx.arc(cx, cy, outer, start + out, end - out);
  ctx.arc(...at(outer - r, end - out), r, end - out, end + quarter);
  ctx.arc(...at(inner + r, end - inn), r, end + quarter, end - inn + Math.PI);
  ctx.arc(cx, cy, inner, end - inn, start + inn, true);
  ctx.arc(...at(inner + r, start + inn), r, start + inn + Math.PI, start + quarter * 3);
  ctx.closePath();
  return true;
}
