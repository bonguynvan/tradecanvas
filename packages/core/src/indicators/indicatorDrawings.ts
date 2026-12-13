import type {
  IndicatorBoxDrawing,
  IndicatorDrawing,
  IndicatorLabelDrawing,
  Rect,
  ViewportState,
} from '@tradecanvas/commons';
import { drawOf, faded, fontOf, inkFor, inView, isPoint, linesOf, stroke, wordsHeight, wordsSize, writeWords, xOf, type Draw, type Look, type ShapeStyle } from './indicatorDraw.js';
import { drawLine, drawLineFill, drawPolyline } from './indicatorPolylines.js';
import { wrapWords } from './wrapWords.js';

/** Room around a label's text, px across and up and down. */
const LABEL_PAD_X = 5;
const LABEL_PAD_Y = 3;
/** Room between a box's text and its side. */
const BOX_PAD = 4;
/** Room between the legend's foot and a label moved under it. */
const LABEL_UNDER_GAP = 4;
/** A label's pointer: how far it reaches from the bubble to the point, and half its base. */
const POINTER_LENGTH = 5;
const POINTER_HALF = 4;
const LABEL_RADIUS = 3;
/** A glyph's width against the text size, generous: how far a label reaches before it is measured. Bold glyphs are wider. */
const GLYPH_WIDTH = 0.7;
const BOLD_GLYPH_WIDTH = 0.8;
/** The most lines a box's text is broken into: past them, in a box too narrow for its words, nothing of it reads. */
const MOST_WRAPPED_LINES = 100;
/**
 * The parts of a px a box's room is taken to. As the chart is scrolled its
 * sides are not, to the last digit, as far apart: taken as it comes, the
 * room would differ each frame and the text be broken again for nothing.
 */
const ROOM_PARTS = 100;

function drawBox(box: IndicatorBoxDrawing, d: Draw): void {
  if (!isPoint(box.from) || !isPoint(box.to)) return;
  const onLeft = box.extend === 'left' || box.extend === 'both';
  const onRight = box.extend === 'right' || box.extend === 'both';
  if (!inView(Math.min(box.from.bar, box.to.bar), Math.max(box.from.bar, box.to.bar), d.viewport, onLeft, onRight)) return;
  const pane = d.viewport.chartRect;
  const ends = [xOf(box.from, d.viewport), xOf(box.to, d.viewport)];
  const xa = onLeft ? Math.min(pane.x, ...ends) : Math.min(...ends);
  const xb = onRight ? Math.max(pane.x + pane.width, ...ends) : Math.max(...ends);
  const ya = d.toY(box.from.value);
  const yb = d.toY(box.to.value);
  const x = xa;
  const y = Math.min(ya, yb);
  const width = xb - xa;
  const height = Math.abs(yb - ya);
  const { ctx } = d;
  if (box.fill) {
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.fillStyle = box.fill;
    ctx.fill();
  }
  const edge = box.color ?? d.color;
  if (edge !== 'transparent') {
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    stroke(d, edge, box.width ?? 1, box.lineStyle);
  }
  if (box.text) {
    drawBoxText(box, box.text, box.textColor ?? (edge === 'transparent' ? d.ink : edge), { x, y, width, height }, d);
  }
}

/** A box's wrapped lines as last broken: for which text, in which font, to how much room. */
interface Wrapped {
  text: string;
  font: string;
  room: number;
  lines: string[];
}

/**
 * The lines each wrapped box was last broken into. A box is drawn every
 * frame and its words are measured one by one to break them: while it is as
 * wide, as when the chart is scrolled, they are broken once.
 */
const wrappedBoxes = new WeakMap<IndicatorBoxDrawing, Wrapped>();

/** A box's text in lines: as written, or broken to the room between its sides when it wraps. */
function boxLines(box: IndicatorBoxDrawing, text: string, width: number, size: number, look: Look, d: Draw): string[] {
  if (box.textWrap !== true) return linesOf(text);
  const room = Math.round((width - BOX_PAD * 2) * ROOM_PARTS) / ROOM_PARTS;
  const font = fontOf(d, size, look);
  const last = wrappedBoxes.get(box);
  if (last && last.text === text && last.font === font && last.room === room) return last.lines;
  d.ctx.font = font;
  const lines = wrapWords(linesOf(text), room, (words) => d.ctx.measureText(words).width, MOST_WRAPPED_LINES);
  wrappedBoxes.set(box, { text, font, room, lines });
  return lines;
}

/** A box's text, in the part of it in view: a wide box half off the pane keeps its words on it. */
function drawBoxText(box: IndicatorBoxDrawing, text: string, ink: string, at: { x: number; y: number; width: number; height: number }, d: Draw): void {
  const pane = d.viewport.chartRect;
  const inner = { left: Math.max(at.x, pane.x), right: Math.min(at.x + at.width, pane.x + pane.width) };
  const { left, right } = inner.right > inner.left ? inner : { left: at.x, right: at.x + at.width };
  const align = box.align ?? 'center';
  const x = align === 'left' ? left + BOX_PAD : align === 'right' ? right - BOX_PAD : (left + right) / 2;
  const size = box.textSize ?? d.fontSize;
  const look: Look = { font: box.textFont, bold: box.textBold, italic: box.textItalic };
  // Broken to the whole box, not to the part of it in view: its lines stay as it is scrolled.
  const lines = boxLines(box, text, at.width, size, look, d);
  const half = wordsHeight(lines, size) / 2 + BOX_PAD;
  const y = box.verticalAlign === 'top' ? at.y + half : box.verticalAlign === 'bottom' ? at.y + at.height - half : at.y + at.height / 2;
  writeWords(d, lines, x, y, size, align, { ink }, look);
}

type LabelPosition = NonNullable<IndicatorLabelDrawing['position']>;

/**
 * Where a label sits: as asked, but turned to the other side of its point
 * when that side would put it off the pane's edge.
 */
function placeLabel(asked: LabelPosition, at: { x: number; y: number }, needs: { x: number; y: number }, viewport: ViewportState): LabelPosition {
  const { x, y, width, height } = viewport.chartRect;
  if (asked === 'above' && at.y - needs.y < y && at.y + needs.y <= y + height) return 'below';
  if (asked === 'below' && at.y + needs.y > y + height && at.y - needs.y >= y) return 'above';
  if (asked === 'left' && at.x - needs.x < x && at.x + needs.x <= x + width) return 'right';
  if (asked === 'right' && at.x + needs.x > x + width && at.x - needs.x >= x) return 'left';
  return asked;
}

/**
 * The sides tried next, in order, when the one a label is on is behind the
 * legend: the point's other side, then beside it. A label on its point has
 * no other side: it stays, or goes under the legend with the point behind it.
 */
const SIDES_AFTER: Record<LabelPosition, readonly LabelPosition[]> = {
  above: ['below', 'right', 'left'],
  below: ['above', 'right', 'left'],
  left: ['right', 'above', 'below'],
  right: ['left', 'above', 'below'],
  center: [],
};

/** A label's bubble on one side of its point: its top, its left kept inside the pane's sides, and the left it asked for. */
interface Bubble {
  top: number;
  left: number;
  asked: number;
}

function bubbleOn(position: LabelPosition, at: { x: number; y: number }, pointer: number, size: { width: number; height: number }, viewport: ViewportState): Bubble {
  const { width, height } = size;
  const top = position === 'above' ? at.y - pointer - height : position === 'below' ? at.y + pointer : at.y - height / 2;
  const asked = position === 'left' ? at.x - pointer - width : position === 'right' ? at.x + pointer : at.x - width / 2;
  // Inside the pane's sides, its pointer still on its point: a label at an edge keeps its words whole.
  const { x: paneX, width: paneWidth } = viewport.chartRect;
  const left = Math.min(Math.max(asked, paneX), Math.max(paneX, paneX + paneWidth - width));
  return { top, left, asked };
}

function crossesAny(boxes: readonly Rect[], left: number, top: number, width: number, height: number): boolean {
  return boxes.some((k) => left + width > k.x && left < k.x + k.width && top + height > k.y && top < k.y + k.height);
}

/** A label placed: the side of its point, its bubble, and whether its pointer reaches the point from there. */
interface PlacedLabel extends Bubble {
  position: LabelPosition;
  pointed: boolean;
}

/**
 * Where a label goes, clear of the legend's boxes: on the side it is on when
 * that is clear, else on the first of the others that is clear and has room
 * in the pane (beside its point, without being pushed off it). Where none
 * is and the point itself is behind a box (a legend deep enough to cover
 * it), under the boxes' foot and the labels moved there before it (`under`,
 * which it joins), across from its point, with no pointer. Else, or with no
 * room there, on the side it is on: a label is never dropped, nor drawn away
 * from a point in view.
 */
function placeClear(
  position: LabelPosition,
  at: { x: number; y: number },
  pointer: number,
  size: { width: number; height: number },
  viewport: ViewportState,
  keepOut: readonly Rect[],
  under: Rect[],
): PlacedLabel {
  const on = (side: LabelPosition): PlacedLabel => ({ position: side, pointed: true, ...bubbleOn(side, at, pointer, size, viewport) });
  const blocked = ({ left, top }: Bubble) => crossesAny(keepOut, left, top, size.width, size.height);
  const first = on(position);
  if (keepOut.length === 0 || !blocked(first)) return first;
  const { y, height } = viewport.chartRect;
  const fits = (top: number) => top >= y && top + size.height <= y + height;
  const roomFor = (placed: PlacedLabel) => {
    const beside = placed.position === 'left' || placed.position === 'right';
    return fits(placed.top) && (!beside || placed.left === placed.asked);
  };
  const other = SIDES_AFTER[position].map(on).find((placed) => roomFor(placed) && !blocked(placed));
  if (other) return other;
  if (!crossesAny(keepOut, at.x, at.y, 0, 0)) return first;
  const { left } = bubbleOn('below', at, pointer, size, viewport);
  // The foot of what is over the bubble's column, the box over the point among them: the bubble under it clears them all.
  const foot = [...keepOut, ...under].reduce((low, k) => (left + size.width > k.x && left < k.x + k.width ? Math.max(low, k.y + k.height) : low), y);
  const moved = { position, pointed: false, left, asked: left, top: foot + LABEL_UNDER_GAP };
  if (!fits(moved.top)) return first;
  under.push({ x: left, y: moved.top, width: size.width, height: size.height });
  return moved;
}

/** A label's pointer: its base on the bubble, by its rounded corners, its tip on the point. */
function drawPointer(position: LabelPosition, bubble: { left: number; top: number; width: number; height: number }, at: { x: number; y: number }, d: Draw): void {
  const { ctx } = d;
  const { left, top, width, height } = bubble;
  const along = (point: number, from: number, length: number) => Math.min(Math.max(point, from + POINTER_HALF + LABEL_RADIUS), from + length - POINTER_HALF - LABEL_RADIUS);
  ctx.beginPath();
  if (position === 'left' || position === 'right') {
    const x = position === 'left' ? left + width : left;
    const y = along(at.y, top, height);
    ctx.moveTo(x, y - POINTER_HALF);
    ctx.lineTo(x, y + POINTER_HALF);
  } else {
    const x = along(at.x, left, width);
    const y = position === 'above' ? top + height : top;
    ctx.moveTo(x - POINTER_HALF, y);
    ctx.lineTo(x + POINTER_HALF, y);
  }
  ctx.lineTo(at.x, at.y);
  ctx.closePath();
  ctx.fill();
}

/**
 * A label's bubble, its pointer to the point (none on it), and its text,
 * clear of the legend's boxes where it can be; `under` holds the labels
 * already moved under the legend, one under another.
 */
function drawLabel(label: IndicatorLabelDrawing, d: Draw, keepOut: readonly Rect[], under: Rect[]): void {
  if (!isPoint(label.at) || typeof label.text !== 'string') return;
  const { ctx } = d;
  const size = label.size ?? d.fontSize;
  const lines = linesOf(label.text);
  // How far it reaches in bars, roughly, before it is measured: a label off the bars in view by less still shows.
  const slot = Math.max(1, d.viewport.barWidth + d.viewport.barSpacing);
  const longest = lines.reduce((most, line) => Math.max(most, line.length), 0);
  const askedBeside = label.position === 'left' || label.position === 'right';
  const glyph = label.bold === true ? BOLD_GLYPH_WIDTH : GLYPH_WIDTH;
  const pad = 1 + Math.ceil((longest * size * glyph + LABEL_PAD_X * 2) / (askedBeside ? 1 : 2) / slot);
  if (!inView(label.at.bar, label.at.bar, d.viewport, false, false, pad)) return;
  const at = { x: xOf(label.at, d.viewport), y: d.toY(label.at.value) };
  const isBubble = (label.style ?? 'bubble') === 'bubble';
  const words = wordsSize(d, lines, size, label);
  const width = words.width + LABEL_PAD_X * 2;
  const height = words.height + LABEL_PAD_Y * 2;
  const pointer = isBubble ? POINTER_LENGTH : 0;
  const side = placeLabel(label.position ?? 'above', at, { x: pointer + width, y: pointer + height }, d.viewport);
  const { position, top, left, asked, pointed } = placeClear(side, at, pointer, { width, height }, d.viewport, keepOut, under);
  const fill = label.color ?? d.color;
  if (isBubble) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(left, top, width, height, LABEL_RADIUS);
    else ctx.rect(left, top, width, height);
    ctx.fillStyle = fill;
    ctx.fill();
    // One beside its point that had to move over it has nowhere to point from.
    const beside = position === 'left' || position === 'right';
    if (pointed && position !== 'center' && (!beside || left === asked)) drawPointer(position, { left, top, width, height }, at, d);
  }
  const align = label.align ?? 'center';
  const x = align === 'left' ? left + LABEL_PAD_X : align === 'right' ? left + width - LABEL_PAD_X : left + width / 2;
  const ink = label.textColor !== undefined ? { ink: label.textColor } : isBubble ? inkFor([fill], d) : { ink: d.ink };
  writeWords(d, lines, x, top + height / 2, size, align, ink, label);
}

/**
 * The labels, lines and boxes an indicator draws by itself, over its plots,
 * on its pane's scale: the space between lines first, then the shapes in
 * their order (not its tables, see `renderIndicatorTables`). A shape with no
 * colour of its own takes the indicator's first; words with no bubble behind
 * them, `ink`. Its labels keep clear of the `keepOut` boxes (on the price
 * pane, the legend's rows): on another side of their point, else under them
 * and under the labels in `under` (moved there before, by any indicator),
 * which they join.
 */
export function renderIndicatorDrawings(
  ctx: CanvasRenderingContext2D,
  drawings: readonly IndicatorDrawing[],
  viewport: ViewportState,
  style: ShapeStyle,
  fontSize: number,
  fontFamily?: string,
  ink?: string,
  ground?: string,
  keepOut: readonly Rect[] = [],
  under: Rect[] = [],
): void {
  if (drawings.length === 0) return;
  const d = drawOf(ctx, viewport, style, { fontSize, fontFamily, ink, ground });
  faded(ctx, style, () => {
    for (const drawing of drawings) if (drawing.kind === 'lineFill') drawLineFill(drawing, d);
    for (const drawing of drawings) {
      if (drawing.kind === 'line') drawLine(drawing, d);
      else if (drawing.kind === 'box') drawBox(drawing, d);
      else if (drawing.kind === 'label') drawLabel(drawing, d, keepOut, under);
      else if (drawing.kind === 'polyline') drawPolyline(drawing, d);
    }
  });
}
