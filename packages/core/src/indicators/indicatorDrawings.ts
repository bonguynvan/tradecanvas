import type {
  IndicatorBoxDrawing,
  IndicatorDrawing,
  IndicatorLabelDrawing,
  ViewportState,
} from '@tradecanvas/commons';
import { drawOf, faded, inkFor, inView, isPoint, linesOf, stroke, wordsSize, writeWords, xOf, type Draw, type ShapeStyle } from './indicatorDraw.js';
import { drawLine, drawLineFill, drawPolyline } from './indicatorPolylines.js';

/** Room around a label's text, px across and up and down. */
const LABEL_PAD_X = 5;
const LABEL_PAD_Y = 3;
/** Room between a box's text and its side. */
const BOX_PAD = 4;
/** A label's pointer: how far it reaches from the bubble to the point, and half its base. */
const POINTER_LENGTH = 5;
const POINTER_HALF = 4;
const LABEL_RADIUS = 3;
/** A glyph's width against the text size, generous: how far a label reaches before it is measured. */
const GLYPH_WIDTH = 0.7;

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

/** A box's text, in the part of it in view: a wide box half off the pane keeps its words on it. */
function drawBoxText(box: IndicatorBoxDrawing, text: string, ink: string, at: { x: number; y: number; width: number; height: number }, d: Draw): void {
  const pane = d.viewport.chartRect;
  const inner = { left: Math.max(at.x, pane.x), right: Math.min(at.x + at.width, pane.x + pane.width) };
  const { left, right } = inner.right > inner.left ? inner : { left: at.x, right: at.x + at.width };
  const align = box.align ?? 'center';
  const x = align === 'left' ? left + BOX_PAD : align === 'right' ? right - BOX_PAD : (left + right) / 2;
  const lines = linesOf(text);
  const size = box.textSize ?? d.fontSize;
  const half = wordsSize(d, lines, size).height / 2 + BOX_PAD;
  const y = box.verticalAlign === 'top' ? at.y + half : box.verticalAlign === 'bottom' ? at.y + at.height - half : at.y + at.height / 2;
  writeWords(d, lines, x, y, size, align, { ink });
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

/** A label's bubble, its pointer to the point (none on it), and its text. */
function drawLabel(label: IndicatorLabelDrawing, d: Draw): void {
  if (!isPoint(label.at) || typeof label.text !== 'string') return;
  const { ctx } = d;
  const size = label.size ?? d.fontSize;
  const lines = linesOf(label.text);
  // How far it reaches in bars, roughly, before it is measured: a label off the bars in view by less still shows.
  const slot = Math.max(1, d.viewport.barWidth + d.viewport.barSpacing);
  const longest = lines.reduce((most, line) => Math.max(most, line.length), 0);
  const beside = label.position === 'left' || label.position === 'right';
  const pad = 1 + Math.ceil((longest * size * GLYPH_WIDTH + LABEL_PAD_X * 2) / (beside ? 1 : 2) / slot);
  if (!inView(label.at.bar, label.at.bar, d.viewport, false, false, pad)) return;
  const at = { x: xOf(label.at, d.viewport), y: d.toY(label.at.value) };
  const isBubble = (label.style ?? 'bubble') === 'bubble';
  const words = wordsSize(d, lines, size);
  const width = words.width + LABEL_PAD_X * 2;
  const height = words.height + LABEL_PAD_Y * 2;
  const pointer = isBubble ? POINTER_LENGTH : 0;
  const position = placeLabel(label.position ?? 'above', at, { x: pointer + width, y: pointer + height }, d.viewport);
  const top = position === 'above' ? at.y - pointer - height : position === 'below' ? at.y + pointer : at.y - height / 2;
  const asked = position === 'left' ? at.x - pointer - width : position === 'right' ? at.x + pointer : at.x - width / 2;
  // Inside the pane's sides, its pointer still on its point: a label at an edge keeps its words whole.
  const { x: paneX, width: paneWidth } = d.viewport.chartRect;
  const left = Math.min(Math.max(asked, paneX), Math.max(paneX, paneX + paneWidth - width));
  const fill = label.color ?? d.color;
  if (isBubble) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(left, top, width, height, LABEL_RADIUS);
    else ctx.rect(left, top, width, height);
    ctx.fillStyle = fill;
    ctx.fill();
    // One beside its point that had to move over it has nowhere to point from.
    if (position !== 'center' && (!beside || left === asked)) drawPointer(position, { left, top, width, height }, at, d);
  }
  const align = label.align ?? 'center';
  const x = align === 'left' ? left + LABEL_PAD_X : align === 'right' ? left + width - LABEL_PAD_X : left + width / 2;
  const ink = label.textColor !== undefined ? { ink: label.textColor } : isBubble ? inkFor([fill], d) : { ink: d.ink };
  writeWords(d, lines, x, top + height / 2, size, align, ink);
}

/**
 * The labels, lines and boxes an indicator draws by itself, over its plots,
 * on its pane's scale: the space between lines first, then the shapes in
 * their order (not its tables, see `renderIndicatorTables`). A shape with no
 * colour of its own takes the indicator's first; words with no bubble behind
 * them, `ink`.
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
): void {
  if (drawings.length === 0) return;
  const d = drawOf(ctx, viewport, style, { fontSize, fontFamily, ink, ground });
  faded(ctx, style, () => {
    for (const drawing of drawings) if (drawing.kind === 'lineFill') drawLineFill(drawing, d);
    for (const drawing of drawings) {
      if (drawing.kind === 'line') drawLine(drawing, d);
      else if (drawing.kind === 'box') drawBox(drawing, d);
      else if (drawing.kind === 'label') drawLabel(drawing, d);
      else if (drawing.kind === 'polyline') drawPolyline(drawing, d);
    }
  });
}
