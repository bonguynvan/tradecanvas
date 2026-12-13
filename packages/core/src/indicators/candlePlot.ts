import type { IndicatorCandleFields, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { isDense } from '../charts/denseBars.js';
import { inDevicePixels } from '../charts/pixelGrid.js';
import { barIndexToX } from '../viewport/ScaleMapping.js';
import { paintBars, type BarShape, type PaintedBar } from './barPaint.js';
import { paintCandleParts, type PartedCandle } from './candleParts.js';
import { finite } from './values.js';

type Series = readonly (IndicatorValue | null)[];

/** The colours of a candle's wick and of its border at a bar: undefined where the wick is in the body's colour, or the body has no border. */
export interface CandleInks {
  wick: (val: IndicatorValue) => string | undefined;
  border: (val: IndicatorValue) => string | undefined;
}

/** The candle a plot has at a bar, or null where any of its four values is missing. */
export function candleAt(val: IndicatorValue | null | undefined, close: string, fields: IndicatorCandleFields): PaintedBar | null {
  const c = finite(val, close);
  const o = finite(val, fields.open);
  const h = finite(val, fields.high);
  const l = finite(val, fields.low);
  if (c === undefined || o === undefined || h === undefined || l === undefined) return null;
  return { open: o, high: h, low: l, close: c };
}

/**
 * The candles of a plot on bars `from`…`to` that `take` picks, in `color`,
 * as candles or as OHLC bars (`shape`): in the very rectangles the chart's
 * own take, or, zoomed out below a pixel a bar, a line from each one's low
 * to its high. Given `inks`, a candle's wick and border are in the colours
 * they give, and the line of one zoomed out in its wick's; an OHLC bar is
 * in its one colour.
 */
export function drawCandles(
  ctx: CanvasRenderingContext2D, series: Series, close: string, fields: IndicatorCandleFields,
  from: number, to: number, viewport: ViewportState, toY: (v: number) => number, color: string,
  take: (val: IndicatorValue) => boolean, shape: BarShape = 'candle', inks: CandleInks | null = null,
): void {
  const picked = (i: number) => {
    const val = series[i];
    return val && take(val) ? candleAt(val, close, fields) : null;
  };
  if (inks && shape === 'candle') {
    const taken = (i: number) => {
      const val = series[i];
      return val && take(val) ? val : null;
    };
    drawPartedCandles(ctx, taken, (val) => candleAt(val, close, fields), from, to, viewport, toY, color, inks);
    return;
  }
  if (isDense(viewport)) {
    drawDenseCandles(ctx, picked, from, to, viewport, toY, color);
    return;
  }
  // Wide enough to see each candle: the bars in view are as many as the pane has room for.
  const bars = new Map<number, PaintedBar>();
  for (let i = from; i <= to; i++) {
    const bar = picked(i);
    if (bar) bars.set(i, bar);
  }
  paintBars(ctx, (i) => bars.get(i), [...bars.keys()], color, viewport, shape);
}

/**
 * The candles of the bars `taken` gives, bodies in `color`, each with its
 * wick and border as `inks` say; zoomed out, a line each in its wick's
 * colour.
 */
function drawPartedCandles(
  ctx: CanvasRenderingContext2D, taken: (i: number) => IndicatorValue | null, candleOf: (val: IndicatorValue) => PaintedBar | null,
  from: number, to: number, viewport: ViewportState, toY: (v: number) => number, color: string, inks: CandleInks,
): void {
  const wickOf = (val: IndicatorValue) => inks.wick(val) ?? color;
  if (!isDense(viewport)) {
    const candles: PartedCandle[] = [];
    for (let i = from; i <= to; i++) {
      const val = taken(i);
      const bar = val && candleOf(val);
      if (val && bar) candles.push({ index: i, bar, wick: wickOf(val), border: inks.border(val) });
    }
    paintCandleParts(ctx, candles, color, viewport);
    return;
  }
  // A pass over the bars a colour of wick, as a plot coloured bar by bar takes one a colour: a frame may hold a million bars, so a bar's candle is read in its pass alone.
  const wicks = new Set<string>();
  for (let i = from; i <= to; i++) {
    const val = taken(i);
    if (val) wicks.add(wickOf(val));
  }
  for (const wick of wicks) {
    const inWick = (i: number) => {
      const val = taken(i);
      return val && wickOf(val) === wick ? candleOf(val) : null;
    };
    drawDenseCandles(ctx, inWick, from, to, viewport, toY, wick);
  }
}

/** Each candle a line from its low to its high, read as it is drawn: zoomed out, a frame may hold a million bars. */
function drawDenseCandles(
  ctx: CanvasRenderingContext2D, picked: (i: number) => PaintedBar | null,
  from: number, to: number, viewport: ViewportState, toY: (v: number) => number, color: string,
): void {
  inDevicePixels(ctx, (px) => {
    const wick = Math.max(1, Math.floor(px.ratio));
    let any = false;
    ctx.beginPath();
    for (let i = from; i <= to; i++) {
      const bar = picked(i);
      if (!bar) continue;
      any = true;
      const high = px.y(toY(bar.high));
      const low = px.y(toY(bar.low));
      ctx.rect(px.left(barIndexToX(i, viewport), wick), Math.min(high, low), wick, Math.max(Math.abs(low - high), 1));
    }
    if (!any) return;
    ctx.fillStyle = color;
    ctx.fill();
  });
}
