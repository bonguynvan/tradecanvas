import type { ChartType, ViewportState } from '@tradecanvas/commons';
import { isDense } from '../charts/denseBars.js';
import { barColumns, inDevicePixels } from '../charts/pixelGrid.js';
import { priceToYMapper } from '../viewport/ScaleMapping.js';

/** The shape the chart draws its bars in, which a `barColor` plot paints over. */
export type BarShape = 'candle' | 'bar';

/**
 * The bar shape of a chart type whose bars are the data's own and are drawn
 * solid: candles and OHLC bars. Any other draws bars of its own (Renko,
 * Heikin-Ashi), none (a line), or bars a paint would change rather than
 * colour (hollow candles, whose rising bars are outlines): null.
 */
export function barShapeOf(type: ChartType | string | undefined): BarShape | null {
  if (type === undefined || type === 'candlestick') return 'candle';
  if (type === 'bar') return 'bar';
  return null;
}

export interface PaintedBar {
  open: number;
  high: number;
  low: number;
  close: number;
}

/**
 * Bars `indexes` of `bars` drawn again in `color`, in the very rectangles the
 * candle and bar renderers draw them in (on whole device pixels), so the
 * colour covers the bar the chart drew and nothing beside it. Zoomed out
 * below a pixel a bar, where the chart draws a column of several bars,
 * nothing: a column would be painted for a part of it.
 */
export function paintBars(
  ctx: CanvasRenderingContext2D,
  /** The bars by their place, or what gives the bar at a place. */
  bars: readonly PaintedBar[] | ((index: number) => PaintedBar | undefined),
  indexes: readonly number[],
  color: string,
  viewport: ViewportState,
  shape: BarShape,
): void {
  if (indexes.length === 0 || isDense(viewport)) return;
  const barAt = typeof bars === 'function' ? bars : (i: number) => bars[i];
  const toY = priceToYMapper(viewport);
  const barUnit = viewport.barWidth + viewport.barSpacing;
  const offsetX = -viewport.offset + viewport.chartRect.x + viewport.barWidth / 2;
  inDevicePixels(ctx, (px) => {
    const { body, wick } = barColumns(viewport.barWidth, px.ratio);
    ctx.beginPath();
    for (const i of indexes) {
      const bar = barAt(i);
      if (!bar) continue;
      const stem = px.left(i * barUnit + offsetX, wick);
      const high = px.y(toY(bar.high));
      const low = px.y(toY(bar.low));
      ctx.rect(stem, Math.min(high, low), wick, Math.max(Math.abs(low - high), shape === 'bar' ? wick : 1));
      if (shape === 'candle') {
        const a = px.y(toY(bar.open));
        const b = px.y(toY(bar.close));
        ctx.rect(stem - (body - wick) / 2, Math.min(a, b), body, Math.max(Math.abs(b - a), wick));
      } else {
        const tick = Math.max((body - wick) / 2, wick);
        ctx.rect(stem - tick, px.y(toY(bar.open)) - Math.floor(wick / 2), tick, wick);
        ctx.rect(stem + wick, px.y(toY(bar.close)) - Math.floor(wick / 2), tick, wick);
      }
    }
    ctx.fillStyle = color;
    ctx.fill();
  });
}
