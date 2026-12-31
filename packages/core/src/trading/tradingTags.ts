import type { IconDef, Theme, ViewportState } from '@tradecanvas/commons';
import { PRICE_AXIS_WIDTH } from '@tradecanvas/commons';
import { drawIcon } from '../ui/drawIcon.js';
import { AXIS_TAG_TEXT_INSET, fillTag, outlineTag, tagPath } from '../ui/shapes.js';
import { AXIS_LABEL_HEIGHT, outlinedTagText, spreadLabels } from '../ui/axisValueLabels.js';
import { sideTagColors } from '../ui/tagColors.js';
import type { LineButton, LineButtonAction } from './lineButtons.js';
import type { BracketHandle } from './BracketTool.js';

/** A tag's height, px: a Fibonacci number, as the built-in look's sizes are. */
export const TAG_HEIGHT = 21;
/** Between one tag and the next, and between the last and the price axis, px. */
export const TAG_GAP = 8;
/** Room each side of a cell's text, px. */
const CELL_PAD = 5;
/** An icon in a button cell: the cell over φ. */
const ICON_SIZE = 13;
/** Tags this much nearer than their height share a row, and must not overlap. */
const ROW = TAG_HEIGHT + 1;

/**
 * One cell of a tag on a trading line: a stamp in the line's colour (the
 * quantity, SL, TP), words or a figure on the tag's ground, or a button
 * (an icon, or a word in a colour) that acts on the line.
 */
export type TagCell =
  | { kind: 'stamp'; text: string }
  /** `short`: what it says instead where the whole tag does not fit the plot (a refused order's reason left out). */
  | { kind: 'text'; text: string; color?: string; short?: string }
  /** `active`: what the button switches is on (a stop that is trailing); it is drawn filled. */
  | { kind: 'button'; icon: IconDef; action: LineButtonAction; active?: boolean }
  /** A button of words (SL, TP), in their colour: as wide as they are. */
  | { kind: 'button'; text: string; color: string; action: LineButtonAction; icon?: undefined; active?: undefined };

/** The line a press on a tag takes, by what it is: tags of lines near each other sit side by side. */
export type TagGrab =
  | { kind: 'order'; orderId: string }
  /** A stop-limit order's stop: it moves alone. */
  | { kind: 'orderStop'; orderId: string }
  | { kind: 'stop'; positionId: string; which: 'stopLoss' | 'takeProfit' }
  | { kind: 'level'; positionId: string; index: number }
  | { kind: 'bracket'; handle: BracketHandle }
  | { kind: 'draft' };

/** A tag on the line at `y`, bordered in the line's `color`. */
export interface TradingTag {
  y: number;
  color: string;
  cells: readonly TagCell[];
  /** The line a press on it takes, as a press on the line itself would; none for a line that doesn't move. */
  grab?: TagGrab;
  /** Which tag it is, and its line's price, written on it while it is pointed at (`drawTags`' `pointed`). */
  key?: string;
  price?: string;
}

/** Where a tag was drawn. */
export interface TagRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** The tag's `key`, where it has one. */
  key?: string;
}

/** Where a tag that takes its line was drawn (on the plot), its line's y, and the line. */
export interface TagBox {
  x: number;
  y: number;
  width: number;
  height: number;
  lineY: number;
  grab: TagGrab;
}

/** The tag a press at (`x`, `y`) is on, of those that take their line. */
export function tagAt(boxes: readonly TagBox[], x: number, y: number): TagBox | null {
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) return b;
  }
  return null;
}

/** Every cell's font, plain: a stamp's fill and a button's border say what they are. */
function cellFont(theme: Theme): string {
  return `${theme.font.sizeSmall}px ${theme.font.family}`;
}

/** A cell's width: its text and the room around it, or a square as high as the tag for an icon. */
function cellWidth(ctx: CanvasRenderingContext2D, cell: TagCell, theme: Theme): number {
  if (cell.kind === 'button' && cell.icon) return TAG_HEIGHT;
  ctx.font = cellFont(theme);
  const width = Math.ceil(ctx.measureText(cell.text).width) + CELL_PAD * 2;
  // A button of words is never narrower than an icon's: a finger has to find it.
  return cell.kind === 'button' ? Math.max(TAG_HEIGHT, width) : width;
}

/** A tag's width: its cells side by side. */
export function tagWidth(ctx: CanvasRenderingContext2D, tag: TradingTag, theme: Theme): number {
  return tag.cells.reduce((sum, cell) => sum + cellWidth(ctx, cell, theme), 0);
}

/** The top of a tag centred on the line at `y`, on the pixel grid. */
function tagTop(y: number): number {
  return Math.round(y) - Math.floor(TAG_HEIGHT / 2);
}

/**
 * Where each tag starts: at the right end of its line, a gap short of the
 * price axis, unless it would cover a tag laid out before it, when it moves
 * to that tag's left (and on past any other it then covers). The first tags
 * keep the axis end: lay out the ones that matter most first. One that runs
 * into the plot's left edge stops there and does not fit: it may lie under
 * another.
 */
export function layoutTags(
  items: readonly { y: number; width: number }[],
  plot: { left: number; right: number },
): { x: number; fits: boolean }[] {
  const placed: { x0: number; x1: number; y: number }[] = [];
  return items.map(({ y, width }) => {
    let x = plot.right - TAG_GAP - width;
    for (;;) {
      const covered = placed.find((p) => Math.abs(p.y - y) < ROW && x < p.x1 && x + width > p.x0);
      if (!covered) break;
      x = covered.x0 - TAG_GAP - width;
    }
    const fits = x >= plot.left;
    x = Math.max(plot.left, x);
    placed.push({ x0: x, x1: x + width, y });
    return { x, fits };
  });
}

/**
 * Draw `tags` at the right of the plot, laid out so none covers another,
 * and add their buttons to `buttons`, and the tags that take their line to
 * `boxes`, where they were drawn. A tag that did not fit is drawn first,
 * under the others, with neither: what may lie under another tag can't be
 * pressed. `rightInset` keeps a strip at the plot's right edge clear, for
 * a control drawn there; `rects` gets where every tag was drawn. The tag
 * whose key is `pointed` says its price too, where there is room.
 */
export function drawTags(
  ctx: CanvasRenderingContext2D,
  tags: readonly TradingTag[],
  viewport: ViewportState,
  theme: Theme,
  buttons: LineButton[],
  boxes: TagBox[] = [],
  rightInset = 0,
  rects: TagRect[] = [],
  pointed: string | null = null,
): void {
  if (tags.length === 0) return;
  const { chartRect } = viewport;
  const plot = { left: chartRect.x, right: chartRect.x + chartRect.width - rightInset };
  let laid = layOut(ctx, tags, theme, plot);
  // One that does not fit says less, where it can, and is laid out again with the others.
  if (laid.places.some((place, i) => !place.fits && shortened(tags[i]) !== null)) {
    tags = tags.map((tag, i) => (laid.places[i].fits ? tag : shortened(tag) ?? tag));
    laid = layOut(ctx, tags, theme, plot);
  }
  ({ tags, laid } = withPrice(ctx, tags, laid, pointed, theme, plot));
  const { widths, sums, places } = laid;
  const order = tags.map((_, i) => i).sort((a, b) => Number(places[a].fits) - Number(places[b].fits));
  for (const i of order) {
    const { x, fits } = places[i];
    const top = tagTop(tags[i].y);
    drawTag(ctx, tags[i], x, top, widths[i], sums[i], theme, fits ? buttons : []);
    rects.push({ x, y: top, width: sums[i], height: TAG_HEIGHT, ...(tags[i].key === undefined ? {} : { key: tags[i].key }) });
    const grab = tags[i].grab;
    if (!fits || !grab) continue;
    // Only what shows: the plot clips a tag on a line near its edge.
    const y0 = Math.max(top, chartRect.y);
    const y1 = Math.min(top + TAG_HEIGHT, chartRect.y + chartRect.height);
    if (y1 > y0) boxes.push({ x, y: y0, width: sums[i], height: y1 - y0, lineY: tags[i].y, grab });
  }
}

/** Each tag's cells measured, their sums, and where each tag goes. */
function layOut(ctx: CanvasRenderingContext2D, tags: readonly TradingTag[], theme: Theme, plot: { left: number; right: number }) {
  const widths = tags.map((tag) => tag.cells.map((cell) => cellWidth(ctx, cell, theme)));
  const sums = widths.map((w) => w.reduce((a, b) => a + b, 0));
  const places = layoutTags(tags.map((tag, i) => ({ y: tag.y, width: sums[i] })), plot);
  return { widths, sums, places };
}

/**
 * The tags with the pointed one's price on it, after its stamp: a tag ends at
 * the axis, so what is right of the price, its buttons, stays under the
 * pointer. Where that would push a tag out of the plot, and its buttons with
 * it, the price stands in for the tag's first words; where that would too,
 * the tags stay as they were.
 */
function withPrice(
  ctx: CanvasRenderingContext2D,
  tags: readonly TradingTag[],
  laid: ReturnType<typeof layOut>,
  pointed: string | null,
  theme: Theme,
  plot: { left: number; right: number },
): { tags: readonly TradingTag[]; laid: ReturnType<typeof layOut> } {
  const at = pointed === null ? -1 : tags.findIndex((tag) => tag.key === pointed);
  const price = tags[at]?.price;
  if (price === undefined) return { tags, laid };
  const [stamp, ...rest] = tags[at].cells;
  const cell: TagCell = { kind: 'text', text: price };
  const ways = [[stamp, cell, ...rest], ...(rest[0]?.kind === 'text' ? [[stamp, cell, ...rest.slice(1)]] : [])];
  for (const cells of ways) {
    const priced = tags.map((tag, i) => (i === at ? { ...tag, cells } : tag));
    const next = layOut(ctx, priced, theme, plot);
    if (next.places.every((place, i) => place.fits || !laid.places[i].fits)) return { tags: priced, laid: next };
  }
  return { tags, laid };
}

/** The key of the tag drawn at (`x`, `y`), the one on top; null for none that has a key. */
export function tagKeyAt(rects: readonly TagRect[], x: number, y: number): string | null {
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) return r.key ?? null;
  }
  return null;
}

/** A tag with each cell that has a short form saying that; null when none has one. */
function shortened(tag: TradingTag): TradingTag | null {
  if (!tag.cells.some((cell) => cell.kind === 'text' && cell.short !== undefined)) return null;
  const cells = tag.cells.map((cell): TagCell => (cell.kind === 'text' && cell.short !== undefined
    ? { kind: 'text', text: cell.short, ...(cell.color === undefined ? {} : { color: cell.color }) }
    : cell));
  return { ...tag, cells };
}

/**
 * One tag: its ground inside a border in the line's colour, the cells split
 * by hairlines of the same colour, a stamp filled with it and written in
 * white: the colour a shade deeper where white would not read on it.
 */
function drawTag(
  ctx: CanvasRenderingContext2D,
  tag: TradingTag,
  x: number,
  top: number,
  widths: readonly number[],
  width: number,
  theme: Theme,
  buttons: LineButton[],
): void {
  const middle = top + TAG_HEIGHT / 2;
  const { fill, ink } = sideTagColors(tag.color);
  ctx.save();
  tagPath(ctx, x, top, width, TAG_HEIGHT, theme);
  ctx.clip();
  ctx.fillStyle = theme.background;
  ctx.fillRect(x, top, width, TAG_HEIGHT);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  let at = x;
  tag.cells.forEach((cell, i) => {
    const w = widths[i];
    ctx.fillStyle = fill;
    if (cell.kind === 'stamp') ctx.fillRect(at, top, w, TAG_HEIGHT);
    else if (i > 0) ctx.fillRect(at, top, 1, TAG_HEIGHT);
    if (cell.kind === 'button' && cell.icon) {
      // On: the cell in the tag's colour, its icon in the ink that reads on it, as a stamp is.
      if (cell.active) ctx.fillRect(at, top, w, TAG_HEIGHT);
      drawIcon(ctx, cell.icon, at + (w - ICON_SIZE) / 2, top + (TAG_HEIGHT - ICON_SIZE) / 2, ICON_SIZE, cell.active ? ink : theme.text);
      buttons.push({ x: at, y: top, size: TAG_HEIGHT, action: cell.action });
    } else if (cell.kind === 'button') {
      ctx.font = cellFont(theme);
      ctx.fillStyle = outlinedTagText(cell.color, theme.background);
      ctx.textAlign = 'center';
      ctx.fillText(cell.text, at + w / 2, middle);
      ctx.textAlign = 'left';
      buttons.push({ x: at, y: top, size: TAG_HEIGHT, width: w, action: cell.action });
    } else {
      ctx.font = cellFont(theme);
      ctx.fillStyle = cell.kind === 'stamp' ? ink : cell.color ? outlinedTagText(cell.color, theme.background) : theme.text;
      ctx.fillText(cell.text, at + CELL_PAD, middle);
    }
    at += w;
  });
  // The border last, half a pixel in: it follows a rounded tag's arcs too.
  tagPath(ctx, x + 0.5, top + 0.5, width - 1, TAG_HEIGHT - 1, theme);
  ctx.strokeStyle = fill;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** A price for the price axis: its line's y, the price as the axis writes it, the line's colour. */
export interface AxisBadge {
  y: number;
  text: string;
  color: string;
  /** How strongly it is drawn: 1 when left out; less for an order not on the book. */
  alpha?: number;
  /** Its line is being dragged. */
  dragged?: true;
}

/**
 * Where badges for lines at `ys` go on the axis so none covers another, each
 * as near its line as the others allow, top to bottom; those that no longer
 * fit above the plot's foot are left out.
 */
export function spreadAxisBadges<T extends { y: number }>(badges: readonly T[], viewport: ViewportState): (T & { at: number })[] {
  const { chartRect } = viewport;
  const bottom = chartRect.y + chartRect.height;
  const sorted = [...badges].sort((a, b) => a.y - b.y);
  const at = spreadLabels(sorted.map((b) => b.y), chartRect.y, bottom, AXIS_LABEL_HEIGHT);
  return sorted.map((b, i) => ({ ...b, at: at[i] })).filter((b) => b.at + AXIS_LABEL_HEIGHT / 2 <= bottom + 0.5);
}

/**
 * A price on the price axis, the axis's width: filled in its line's `color`
 * with its text in white (dark on a light one), or, where the theme outlines the
 * values on its axis, outlined in that colour. Drawn after the axis, over its labels.
 */
export function drawAxisBadge(ctx: CanvasRenderingContext2D, y: number, text: string, color: string, viewport: ViewportState, theme: Theme, alpha = 1): void {
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * alpha;
  try {
    drawBadge(ctx, y, text, color, viewport, theme);
  } finally {
    ctx.globalAlpha = was;
  }
}

function drawBadge(ctx: CanvasRenderingContext2D, y: number, text: string, color: string, viewport: ViewportState, theme: Theme): void {
  const { chartRect } = viewport;
  const x = chartRect.x + chartRect.width + 1;
  const top = Math.round(y) - AXIS_LABEL_HEIGHT / 2;
  const width = (viewport.priceAxisWidth ?? PRICE_AXIS_WIDTH) - 2;
  if (theme.style?.axis.price.valueTagsOutlined === true) {
    // As an indicator's value and a quote are there: the chart's ground inside an edge of the line's colour,
    // so that the last price is the one block of colour on the axis.
    outlineTag(ctx, x, top, width, AXIS_LABEL_HEIGHT, theme, color, theme.background);
    ctx.fillStyle = outlinedTagText(color, theme.background);
  } else {
    const { fill, ink } = sideTagColors(color);
    ctx.fillStyle = fill;
    fillTag(ctx, x, top, width, AXIS_LABEL_HEIGHT, theme);
    ctx.fillStyle = ink;
  }
  ctx.font = `${theme.font.sizeSmall}px ${theme.font.family}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + AXIS_TAG_TEXT_INSET, Math.round(y));
}
