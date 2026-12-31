import type { DrawingState, Point, ScreenArea, ViewportState } from '@tradecanvas/commons';
import { formatVolumeLoc, withAlpha } from '@tradecanvas/commons';
import { DrawingBase, nearBoxEdge } from '../DrawingBase.js';
import { resolveBarIndex } from '../../viewport/ScaleMapping.js';
import { barsBetween, drawLabelBox, formatPriceChange, spanBetween } from './labels.js';
import { FILL_ALPHA, drawingFill, drawingLook } from '../drawingLook.js';
import { fillMeasureHead } from './lineDecor.js';

/** How strongly the box's edge shows. */
const EDGE_ALPHA = 0.5;

/** Summed volume of the bars between the two anchors, or null without data. */
export function volumeBetween(state: DrawingState, viewport: ViewportState): number | null {
  const data = viewport.data;
  if (!data || data.length === 0) return null;
  const i0 = Math.round(resolveBarIndex(state.anchors[0].time, viewport));
  const i1 = Math.round(resolveBarIndex(state.anchors[1].time, viewport));
  const from = Math.max(0, Math.min(i0, i1));
  const to = Math.min(data.length - 1, Math.max(i0, i1));
  let sum = 0;
  for (let i = from; i <= to; i++) sum += (data[i] as { volume?: number }).volume ?? 0;
  return sum;
}

/** The stats the box shows: price change, bars and time spanned, volume traded. */
export function dateAndPriceRangeLines(state: DrawingState, viewport: ViewportState): string[] {
  const span = spanBetween(state, 0, 1, viewport);
  const bars = barsBetween(state, 0, 1, viewport);
  const lines = [
    formatPriceChange(state.anchors[0].price, state.anchors[1].price, viewport),
    span ? `${bars} bars · ${span}` : `${bars} bars`,
  ];
  const vol = volumeBetween(state, viewport);
  // As the chart's numbers read: K, M and B in the locale's mark; 만, 억 and 조 in Korean.
  if (vol !== null) lines.push(`Vol ${formatVolumeLoc(vol, viewport.numberLocale ?? 'en-US')}`);
  return lines;
}

/** Date and Price Range: a box measuring both axes at once, with volume traded inside it. */
export class DateAndPriceRangeTool extends DrawingBase {
  descriptor = { type: 'dateAndPriceRange' as const, name: 'Date and Price Range', requiredAnchors: 2 };

  override area(state: DrawingState, viewport: ViewportState): ScreenArea | null {
    return this.areaBy(this.anchorPixels(state, viewport), state);
  }

  render(ctx: CanvasRenderingContext2D, state: DrawingState, viewport: ViewportState, selected: boolean): void {
    if (state.anchors.length < 2) return;
    const p0 = this.anchorToPixel(state.anchors[0], viewport);
    const p1 = this.anchorToPixel(state.anchors[1], viewport);
    const x = Math.min(p0.x, p1.x);
    const y = Math.min(p0.y, p1.y);
    const w = Math.abs(p1.x - p0.x);
    const h = Math.abs(p1.y - p0.y);
    const up = state.anchors[1].price >= state.anchors[0].price;

    // A rise in the line's own colour, a fall in the fall colour; a faint edge round it.
    const look = drawingLook();
    const color = up ? state.style.color : look.fall;
    ctx.fillStyle = up ? drawingFill(state.style) : withAlpha(look.fall, FILL_ALPHA);
    ctx.fillRect(x, y, w, h);
    ctx.save();
    this.applyGuideStyle(ctx, color);
    ctx.globalAlpha = EDGE_ALPHA;
    this.strokeCrispRect(ctx, x, y, w, h);
    ctx.restore();

    // Arrows along both measured axes, from the start toward the end anchor.
    this.applyLineStyle(ctx, { ...state.style, color });
    const midX = x + w / 2;
    const midY = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(midX, p0.y);
    ctx.lineTo(midX, p1.y);
    ctx.moveTo(p0.x, midY);
    ctx.lineTo(p1.x, midY);
    ctx.stroke();
    this.resetLineStyle(ctx);
    fillMeasureHead(ctx, { x: midX, y: p0.y }, { x: midX, y: p1.y }, color, state.style.lineWidth);
    fillMeasureHead(ctx, { x: p0.x, y: midY }, { x: p1.x, y: midY }, color, state.style.lineWidth);

    const lines = dateAndPriceRangeLines(state, viewport);
    // Below the box for a drop, above it for a rise — out of the way of the move.
    drawLabelBox(ctx, lines, midX, up ? y - 6 : y + h + 6, 'center', up);

    if (selected) this.renderAnchorHandles(ctx, state, viewport);
  }

  hitTest(point: Point, state: DrawingState, viewport: ViewportState, tolerance: number): boolean {
    if (state.anchors.length < 2) return false;
    const p0 = this.anchorToPixel(state.anchors[0], viewport);
    const p1 = this.anchorToPixel(state.anchors[1], viewport);
    return point.x >= Math.min(p0.x, p1.x) - tolerance && point.x <= Math.max(p0.x, p1.x) + tolerance
      && point.y >= Math.min(p0.y, p1.y) - tolerance && point.y <= Math.max(p0.y, p1.y) + tolerance;
  }

  /** Its edge and the two arrows through its middle: its fill is not a line to take it by. */
  hitTestOutline(point: Point, state: DrawingState, viewport: ViewportState, tolerance: number): boolean {
    if (!this.hitTest(point, state, viewport, tolerance)) return false;
    const p0 = this.anchorToPixel(state.anchors[0], viewport);
    const p1 = this.anchorToPixel(state.anchors[1], viewport);
    return nearBoxEdge(point, p0, p1, tolerance)
      || Math.abs(point.x - (p0.x + p1.x) / 2) <= tolerance
      || Math.abs(point.y - (p0.y + p1.y) / 2) <= tolerance;
  }
}
