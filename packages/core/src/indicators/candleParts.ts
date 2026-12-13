import type { ViewportState } from '@tradecanvas/commons';
import { barColumns, inDevicePixels } from '../charts/pixelGrid.js';
import { priceToYMapper } from '../viewport/ScaleMapping.js';
import type { PaintedBar } from './barPaint.js';

/** A candle whose wick or border may be in a colour that is not its body's. */
export interface PartedCandle {
  index: number;
  bar: PaintedBar;
  /** The wick's colour. */
  wick: string;
  /** The border's colour; left out: the body has none. */
  border?: string;
}

/** The rectangles of each colour, four numbers each: one path and one fill a colour. */
class InkedRects {
  private readonly byInk = new Map<string, number[]>();

  /** A rectangle in `ink`; one with no width or no height is none. */
  add(ink: string, x: number, y: number, width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    const rects = this.byInk.get(ink);
    if (rects) rects.push(x, y, width, height);
    else this.byInk.set(ink, [x, y, width, height]);
  }

  fill(ctx: CanvasRenderingContext2D): void {
    for (const [ink, rects] of this.byInk) {
      ctx.beginPath();
      for (let k = 0; k < rects.length; k += 4) ctx.rect(rects[k], rects[k + 1], rects[k + 2], rects[k + 3]);
      ctx.fillStyle = ink;
      ctx.fill();
    }
  }
}

/**
 * Candles whose bodies are in `color`, each with its wick and its border in
 * a colour of its own, in the rectangle `paintBars` gives a candle (on whole
 * device pixels): a candle whose parts are all in `color` covers the pixels
 * it covers there. No part is drawn over another, so a see-through colour
 * is as see-through over the whole candle: the wick stops at the body, and
 * the body is inside its border.
 */
export function paintCandleParts(ctx: CanvasRenderingContext2D, candles: readonly PartedCandle[], color: string, viewport: ViewportState): void {
  if (candles.length === 0) return;
  const toY = priceToYMapper(viewport);
  const barUnit = viewport.barWidth + viewport.barSpacing;
  const offsetX = -viewport.offset + viewport.chartRect.x + viewport.barWidth / 2;
  inDevicePixels(ctx, (px) => {
    // The border is as thick as the wick: a CSS pixel.
    const { body, wick } = barColumns(viewport.barWidth, px.ratio);
    const rects = new InkedRects();
    for (const candle of candles) {
      const stem = px.left(candle.index * barUnit + offsetX, wick);
      const high = px.y(toY(candle.bar.high));
      const low = px.y(toY(candle.bar.low));
      const open = px.y(toY(candle.bar.open));
      const close = px.y(toY(candle.bar.close));
      const top = Math.min(open, close);
      const height = Math.max(Math.abs(close - open), wick);
      const left = stem - (body - wick) / 2;
      // The stem from the high to the low, less the rows the body takes.
      const from = Math.min(high, low);
      const to = from + Math.max(Math.abs(low - high), 1);
      rects.add(candle.wick, stem, from, wick, Math.min(top, to) - from);
      const under = Math.max(top + height, from);
      rects.add(candle.wick, stem, under, wick, to - under);
      addBody(rects, color, candle.border, left, top, body, height, wick);
    }
    rects.fill(ctx);
  });
}

/** A body in `color`, inside a frame `edge` thick in `border` when it has one; too thin for an inside, it is all border. */
function addBody(
  rects: InkedRects, color: string, border: string | undefined,
  left: number, top: number, width: number, height: number, edge: number,
): void {
  if (border === undefined || border === color) {
    rects.add(color, left, top, width, height);
    return;
  }
  if (width <= 2 * edge || height <= 2 * edge) {
    rects.add(border, left, top, width, height);
    return;
  }
  rects.add(border, left, top, width, edge);
  rects.add(border, left, top + height - edge, width, edge);
  rects.add(border, left, top + edge, edge, height - 2 * edge);
  rects.add(border, left + width - edge, top + edge, edge, height - 2 * edge);
  rects.add(color, left + edge, top + edge, width - 2 * edge, height - 2 * edge);
}
