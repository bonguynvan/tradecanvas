import type {
  IndicatorCandleFields,
  IndicatorDescriptor,
  IndicatorFill,
  IndicatorFillGradient,
  IndicatorLayer,
  IndicatorMarkerPosition,
  IndicatorOutput,
  IndicatorPlot,
  IndicatorValue,
  ResolvedIndicatorStyle,
  ViewportState,
} from '@tradecanvas/commons';
import { fadeBy, lineDash } from '@tradecanvas/commons';
import { barIndexToX, priceToYMapper } from '../viewport/ScaleMapping.js';
import { LinePen, fillDenseBand, isDenseSlots } from './linePen.js';
import { breaksBetween } from './periods.js';
import { paintBars, type BarShape } from './barPaint.js';
import { drawMarks, drawnAsLabels, type MarkWords } from './marks.js';
import { lengthsInView } from './markLength.js';
import { drawCandles, type CandleInks } from './candlePlot.js';
import { anyShaded, drawGradientFill, gradientAt, hasGradient, type BarGradient } from './fillGradient.js';
import { finite, isIndex } from './values.js';

/** Room left above and below the values in an auto-fitted pane, as a share of their span. */
const PANE_PADDING = 0.1;

/** Whether a plot marks bars (`kind: 'markers'`) instead of drawing a value through them. */
export function isMarkerPlot(plot: IndicatorPlot): boolean {
  return plot.kind === 'markers';
}

/** Whether a plot shades the pane behind its bars (`kind: 'background'`) instead of drawing a value. */
export function isBackgroundPlot(plot: IndicatorPlot): boolean {
  return plot.kind === 'background';
}

/** Whether a plot paints the price bars (`kind: 'barColor'`) instead of drawing a value. */
export function isBarColorPlot(plot: IndicatorPlot): boolean {
  return plot.kind === 'barColor';
}

/** Whether an indicator has backgrounds, drawn behind the bars in a pass of their own. */
export function hasBackground(descriptor: Pick<IndicatorDescriptor, 'plots'>): boolean {
  return !!descriptor.plots?.some(isBackgroundPlot);
}

/** Whether an indicator paints the price bars, in a pass of its own right after them. */
export function hasBarColors(descriptor: Pick<IndicatorDescriptor, 'plots'>): boolean {
  return !!descriptor.plots?.some(isBarColorPlot);
}

/** The pass a plot is drawn in. */
function layerOfPlot(plot: IndicatorPlot): IndicatorLayer {
  if (isBackgroundPlot(plot)) return 'background';
  return isBarColorPlot(plot) ? 'bars' : 'front';
}

/** The plots that show values: every one but markers and backgrounds. Legends, axis tags, exports and line sources list these. */
export function valuePlots(plots: readonly IndicatorPlot[]): IndicatorPlot[] {
  return plots.filter((plot) => !isMarkerPlot(plot) && !isBackgroundPlot(plot) && !isBarColorPlot(plot));
}

/**
 * Where a markers plot's marks go: the top or the bottom of any pane; above
 * or below the bars on the price pane only, at the value in a pane of its
 * own (its scale is not prices).
 */
export function markerPosition(plot: IndicatorPlot, pricePane: boolean): IndicatorMarkerPosition {
  const position = plot.position ?? 'value';
  if (position === 'top' || position === 'bottom') return position;
  return pricePane ? position : 'value';
}

/**
 * The output fields an indicator draws on its scale; null = every field (no
 * `plots` declared). On the price pane, marks above or below the bars sit on
 * the bars, not on the scale, and are left out; in a pane they are at their
 * values and count.
 */
export function drawnKeys(descriptor: Pick<IndicatorDescriptor, 'plots'>, pricePane = true): readonly string[] | null {
  if (!descriptor.plots) return null;
  return descriptor.plots
    .filter((p) => !isBackgroundPlot(p) && !isBarColorPlot(p) && (!isMarkerPlot(p) || markerPosition(p, pricePane) === 'value'))
    // A candle's high and low are on the scale as well as its close.
    .flatMap((p) => (p.kind === 'candles' && p.candle ? [p.key, p.candle.open, p.candle.high, p.candle.low] : [p.key]));
}

/** Whether a two-tone plot is drawn in its up colour at `val`. */
export function isUpTone(plot: IndicatorPlot, val: IndicatorValue): boolean {
  if (!plot.tone) return true;
  // A candle is up when it closes at or over its open, whatever the sign of its prices.
  if (plot.tone === 'sign' && plot.kind === 'candles' && plot.candle) return (val[plot.key] ?? 0) >= (val[plot.candle.open] ?? 0);
  if (plot.tone === 'sign') return (val[plot.key] ?? 0) >= 0;
  return val[plot.tone.field] === 1;
}

/** Whether `plot` is shown in `style` (a plot is hidden only when its style says so). */
export function plotShown(plot: IndicatorPlot, style: Pick<ResolvedIndicatorStyle, 'plots'>): boolean {
  return style.plots?.[plot.key]?.visible !== false;
}

/** The dashes an indicator's lines take when `dashed`. */
const PLOT_DASH = [6, 4];

/**
 * A plot's own look, for an indicator that draws it itself: whether it
 * shows, and its dashes at `width` (none when solid).
 */
export function plotLook(style: Pick<ResolvedIndicatorStyle, 'plots'>, key: string, width: number): { visible: boolean; dash: number[] } {
  const own = style.plots?.[key];
  return { visible: own?.visible !== false, dash: lineDash(own?.lineStyle ?? 'solid', PLOT_DASH, width) };
}

/** A plot or a fill that may be coloured bar by bar. */
export type BarColoring = Pick<IndicatorPlot, 'color' | 'colorBy' | 'paletteBy'>;

/** The colours a candles plot's bars give their wicks and borders, or null: it names no field for either, or there is no palette to read them in. */
function candleInks(fields: IndicatorCandleFields, palette: readonly string[] | undefined): CandleInks | null {
  if (!palette || (fields.wickColor === undefined && fields.borderColor === undefined)) return null;
  const inkAt = (field: string | undefined) => (val: IndicatorValue) => {
    const index = field === undefined ? undefined : val[field];
    // A colour a worker's answer had refused is an empty place: no colour of its own.
    return isIndex(index, palette.length) && palette[index] !== '' ? palette[index] : undefined;
  };
  return { wick: inkAt(fields.wickColor), border: inkAt(fields.borderColor) };
}

/** Whether a plot or a fill is coloured bar by bar. */
export function isColoredByBar(item: BarColoring): boolean {
  return item.colorBy !== undefined || item.paletteBy !== undefined;
}

/**
 * The colour a plot or a fill is drawn in at `val`: the output's `palette`
 * colour its `paletteBy` field names, else the style colour its `colorBy`
 * names, else its own. A field naming no colour there is passed over.
 */
export function colorAtBar(item: BarColoring, style: Pick<ResolvedIndicatorStyle, 'colors'>, palette: readonly string[] | undefined, val: IndicatorValue | null | undefined): string {
  // A shorter colour list (one colour set by hand) falls back to its first colour.
  const own = style.colors[item.color] ?? style.colors[0];
  if (!val) return own;
  if (item.paletteBy !== undefined && palette) {
    const index = val[item.paletteBy];
    if (isIndex(index, palette.length)) return palette[index];
  }
  if (item.colorBy !== undefined) {
    const index = val[item.colorBy];
    if (isIndex(index, style.colors.length)) return style.colors[index];
  }
  return own;
}

/** The colour a markers plot's words have at a point, by its `textPaletteBy`: none where the bar gives them none; undefined for a plot whose words are not coloured bar by bar. */
function wordsColorOf(plot: IndicatorPlot, palette: readonly string[] | undefined): ((val: IndicatorValue) => string | undefined) | undefined {
  const field = plot.textPaletteBy;
  if (field === undefined || !palette) return undefined;
  return (val) => {
    const index = val[field];
    return isIndex(index, palette.length) ? palette[index] : undefined;
  };
}

/** The colour `plot` is drawn in at `val`: the one its `paletteBy` or `colorBy` names, or its down colour on a down bar of a two-tone plot. */
export function plotColor(plot: IndicatorPlot, style: ResolvedIndicatorStyle, val: IndicatorValue | null, palette?: readonly string[]): string {
  if (isColoredByBar(plot)) return colorAtBar(plot, style, palette, val);
  const up = style.colors[plot.color] ?? style.colors[0];
  if (!plot.tone || plot.downColor === undefined || !val || isUpTone(plot, val)) return up;
  return style.colors[plot.downColor] ?? up;
}

export interface PaneRangeOptions {
  /** Fields to scan; null = all. */
  keys: readonly string[] | null;
  /** Fixed bounds and zero. */
  scale?: IndicatorDescriptor['scale'];
  /** Reference levels kept in view. */
  levels?: readonly number[];
  /** Keep zero in view (histograms grow from it). */
  zero?: boolean;
  /** Values kept in view, as zero is: what the pane's histograms grow from. */
  keep?: readonly number[];
}

/**
 * The value range of an indicator pane over bars `[from, to]`: its drawn
 * values, padded, then widened to its levels and zero and clamped to fixed
 * bounds. Null when nothing is visible and no bound is fixed.
 *
 * Walks `output.series` over the visible bars only: it runs every frame
 * while panning.
 */
export function paneValueRange(
  output: IndicatorOutput | null,
  from: number,
  to: number,
  options: PaneRangeOptions,
): { min: number; max: number } | null {
  let { lo, hi } = valueSpan(output, from, to, options.keys);
  const scale = options.scale;
  const fixedMin = scale?.min;
  const fixedMax = scale?.max;
  if (lo === Infinity) {
    if (fixedMin === undefined && fixedMax === undefined) return null;
    lo = fixedMin ?? 0;
    hi = fixedMax ?? lo + 1;
  } else {
    const span = hi - lo || Math.abs(hi) || 1;
    lo -= span * PANE_PADDING;
    hi += span * PANE_PADDING;
  }
  for (const level of options.levels ?? []) {
    if (level < lo) lo = level;
    if (level > hi) hi = level;
  }
  if (options.zero || scale?.zero) {
    if (lo > 0) lo = 0;
    if (hi < 0) hi = 0;
  }
  for (const value of options.keep ?? []) {
    if (value < lo) lo = value;
    if (value > hi) hi = value;
  }
  if (fixedMin !== undefined) lo = fixedMin;
  if (fixedMax !== undefined) hi = fixedMax;
  if (!(hi > lo)) hi = lo + 1;
  return { min: lo, max: hi };
}

/**
 * `paneValueRange` for a logarithmic scale: padded by ratio, without zero
 * and levels (or values to keep) at or below it. Null when nothing is visible (and no positive
 * bounds are fixed); false when a value there is at or below zero, which a
 * log scale has no place for.
 */
export function paneLogRange(
  output: IndicatorOutput | null,
  from: number,
  to: number,
  options: PaneRangeOptions,
): { min: number; max: number } | null | false {
  let { lo, hi } = valueSpan(output, from, to, options.keys);
  const positive = (v: number | undefined): v is number => v !== undefined && v > 0;
  const fixedMin = positive(options.scale?.min) ? options.scale?.min : undefined;
  const fixedMax = positive(options.scale?.max) ? options.scale?.max : undefined;
  if (lo === Infinity) {
    if (fixedMin === undefined || fixedMax === undefined) return null;
    lo = fixedMin;
    hi = fixedMax;
  } else {
    if (!(lo > 0)) return false;
    // The same padding as a linear pane, on the log of the values.
    const pad = Math.exp((Math.log(hi / lo) || Math.LN2 / 4) * PANE_PADDING);
    lo /= pad;
    hi *= pad;
  }
  for (const level of [...(options.levels ?? []), ...(options.keep ?? [])]) {
    if (!(level > 0)) continue;
    if (level < lo) lo = level;
    if (level > hi) hi = level;
  }
  if (fixedMin !== undefined) lo = fixedMin;
  if (fixedMax !== undefined) hi = fixedMax;
  return hi > lo ? { min: lo, max: hi } : null;
}

/** The lowest and highest drawn value over bars `[from, to]` (Infinity / -Infinity when none). */
function valueSpan(output: IndicatorOutput | null, from: number, to: number, keys: readonly string[] | null): { lo: number; hi: number } {
  let lo = Infinity;
  let hi = -Infinity;
  const take = (v: number | undefined): void => {
    if (v === undefined || !Number.isFinite(v)) return;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  };
  const scan = (val: IndicatorValue | null | undefined): void => {
    if (!val) return;
    if (keys) {
      for (let k = 0; k < keys.length; k++) take(val[keys[k]]);
      return;
    }
    for (const key in val) take(val[key]);
  };
  const series = output?.series;
  if (series) {
    const end = Math.min(to, series.length - 1);
    for (let i = Math.max(0, from); i <= end; i++) scan(series[i]);
    // What is drawn past the last bar sits just right of it.
    if (to >= series.length - 1) output.ahead?.forEach(scan);
  } else if (output) {
    // A plugin without `series`: its values in bar order stand for bars 0…n-1.
    let i = 0;
    for (const val of output.values.values()) {
      if (i > to) break;
      if (i >= from) scan(val);
      i++;
    }
  }
  return { lo, hi };
}

/** Whether a plot list has a histogram (its pane then keeps in view what it grows from: `plotBases`). */
export function hasHistogram(plots: readonly IndicatorPlot[] | undefined): boolean {
  return !!plots?.some((p) => p.kind === 'histogram');
}

/** What a histogram's columns grow from, or an area is shaded to: the plot's `base`, zero unless it is a number. */
function baseOf(plot: IndicatorPlot): number {
  return plot.base !== undefined && Number.isFinite(plot.base) ? plot.base : 0;
}

/** What the histograms among `plots` grow from, each value once: their pane keeps these in view. */
export function plotBases(plots: readonly IndicatorPlot[] | undefined): number[] {
  const bases = new Set<number>();
  for (const plot of plots ?? []) if (plot.kind === 'histogram') bases.add(baseOf(plot));
  return [...bases];
}

/**
 * Draw `plots` from `output` with the viewport's value scale, so the lines
 * sit where the axis, crosshair and labels say they are. Gaps (bars with no
 * value) break lines, and so do changes of a plot's `breakOn` field. Plot
 * `n` uses a width the style sets for its place after the first, else its
 * own `width`, else the first width. `fills` are shaded first, under the
 * plots, and the line at a plot's last value (`trackPrice`) last.
 */
export function renderPlots(
  ctx: CanvasRenderingContext2D,
  output: IndicatorOutput,
  viewport: ViewportState,
  style: ResolvedIndicatorStyle,
  plots: readonly IndicatorPlot[],
  fills: readonly IndicatorFill[] = [],
  /** Drawn on the price pane: marks above and below the bars read their highs and lows. Default true. */
  pricePane = true,
  /** Only the backgrounds, or all but them (fills included); unset: all. */
  layer?: IndicatorLayer,
  /** The shape of the price bars a `barColor` plot paints over; none: it paints nothing. */
  barShape?: BarShape,
  /** The face and the ink of the words by its marks. */
  words: MarkWords = DEFAULT_WORDS,
): void {
  if (!output.series) return;
  // What is drawn past the last bar is drawn with the bars in view, as one stretch.
  const ahead = aheadInView(output, viewport);
  drawPlots(ctx, ahead?.output ?? output, ahead?.viewport ?? viewport, style, plots, fills, pricePane, layer, barShape, words, { output, base: ahead?.base ?? 0 });
  if (layer === undefined || layer === 'front') drawTrackedPrices(ctx, output, viewport, style, plots);
}

/** The plots and the fills over the bars in view, from an output whose `series` holds all that is drawn. */
function drawPlots(
  ctx: CanvasRenderingContext2D,
  output: IndicatorOutput,
  viewport: ViewportState,
  style: ResolvedIndicatorStyle,
  plots: readonly IndicatorPlot[],
  fills: readonly IndicatorFill[],
  pricePane: boolean,
  layer: IndicatorLayer | undefined,
  barShape: BarShape | undefined,
  words: MarkWords,
  /** All the output has, and the place in it of the first bar of `output`: a fill across gaps reaches bars that are not among those drawn. */
  whole: { output: IndicatorOutput; base: number },
): void {
  const series = output.series;
  if (!series) return;
  const from = Math.max(0, viewport.visibleRange.from);
  const to = Math.min(viewport.visibleRange.to, series.length - 1);
  if (to < from) return;
  const toY = priceToYMapper(viewport);
  // Fills are in front, under the plots there.
  for (const fill of layer === undefined || layer === 'front' ? fills : []) {
    // A colour see-through of its own stays so, times the fill's strength.
    const shade = (color: string) => fadeBy(color, fill.opacity ?? FILL_OPACITY);
    const where = fill.where;
    const shown = where === undefined ? null : (point: Point) => finite(point, where) !== undefined;
    // Looked for once a fill, not once a colour.
    const ends = fill.acrossGaps === true ? gapEnds(whole.output, whole.base, fill.between, from, to) : null;
    // The stretches shaded from one colour to another, and the plain fill on the others.
    const graded = gradedBars(fill.gradient, output.palette, series, from, to, ends?.after?.point);
    const plain = graded ? (point: Point) => !graded.has(point) && (!shown || shown(point)) : shown;
    if (graded) drawGradientFill(ctx, series, fill.between, from, to, viewport, toY, (point) => graded.has(point) && (!shown || shown(point)), graded.at, shade, ends);
    if (!isColoredByBar(fill)) {
      drawFill(ctx, series, fill.between, from, to, viewport, toY, shade(colorAtBar(fill, style, undefined, null)), plain, ends);
      continue;
    }
    const colorOf = (point: Point) => colorAtBar(fill, style, output.palette, point);
    // A bar shaded from one colour to another has no plain colour to pass over the bars for.
    const colors = colorsIn(from, to, (i) => (graded?.has(series[i]) ? null : colorOf(series[i])));
    // A stretch that leaves the view across a gap takes the colour of the bar it ends on, past the last in view.
    const beyond = ends?.after && !graded?.has(ends.after.point) ? colorOf(ends.after.point) : null;
    for (const color of beyond === null || colors.includes(beyond) ? colors : [...colors, beyond]) {
      drawFill(ctx, series, fill.between, from, to, viewport, toY, shade(color), (point) => colorOf(point) === color && (!plain || plain(point)), ends);
    }
  }
  for (let n = 0; n < plots.length; n++) {
    const plot = plots[n];
    if (!plotShown(plot, style)) continue;
    if (layer !== undefined && layerOfPlot(plot) !== layer) continue;
    // The first width is the indicator's own; a plot with a width of its own keeps to that.
    const width = (n > 0 ? style.lineWidths[n] : undefined) ?? plot.width ?? style.lineWidths[0] ?? 1.5;
    const dash = lineDash(style.plots?.[plot.key]?.lineStyle ?? plot.lineStyle ?? 'solid', PLOT_DASH, width);
    const kind = plot.kind ?? 'line';
    const field = plot.breakOn;
    const breaks = field === undefined ? null : (a: number, b: number) => breaksBetween(series, a, b, field);
    const alpha = ctx.globalAlpha;
    const background = kind === 'background';
    // A background's or an area's strength is in its shade (below), not on top of it.
    if (plot.opacity !== undefined && !background && kind !== 'area') ctx.globalAlpha = alpha * plot.opacity;
    try {
      // Labels are drawn one at a time, each in its own colour.
      const labels = kind === 'markers' && drawnAsLabels(plot, style.plots?.[plot.key], viewport);
      const passes = labels ? [{ color: style.colors[plot.color] ?? style.colors[0], take: null }] : plotPasses(plot, style, output.palette, series, from, to);
      const colorOf = (val: IndicatorValue) => plotColor(plot, style, val, output.palette);
      const inkOf = kind === 'markers' ? wordsColorOf(plot, output.palette) : undefined;
      // Measured once a plot, not once a colour: its arrows are on one scale.
      const lengthOf = kind === 'markers' ? lengthsInView(plot.length, series, from, to) : undefined;
      for (const { color, take } of passes) {
        const every = take ?? EVERY;
        if (kind === 'histogram') drawHistogram(ctx, series, plot.key, from, to, viewport, toY, color, every, baseOf(plot));
        else if (kind === 'dots') {
          // The line first: the dots sit on it.
          if (plot.join) drawPath(ctx, series, plot.key, from, to, viewport, toY, color, width, false, take, dash, breaks);
          drawDots(ctx, series, plot.key, from, to, viewport, toY, color, every);
        }
        else if (kind === 'markers') drawMarks({ ctx, output, series, plot, own: style.plots?.[plot.key], from, to, viewport, toY, color, colorOf, inkOf, lengthOf, take: every, position: markerPosition(plot, pricePane), words });
        else if (kind === 'barColor') drawBarColors(ctx, series, plot.key, from, to, viewport, color, every, barShape);
        else if (kind === 'candles') {
          // A shape it does not know is a candle.
          if (plot.candle) drawCandles(ctx, series, plot.key, plot.candle, from, to, viewport, toY, color, every, plot.candleShape === 'bar' ? 'bar' : 'candle', candleInks(plot.candle, output.palette));
        }
        else if (kind === 'area') {
          drawArea(ctx, series, plot.key, from, to, viewport, toY, fadeBy(color, plot.opacity ?? AREA_OPACITY), take, breaks, baseOf(plot));
          drawPath(ctx, series, plot.key, from, to, viewport, toY, color, width, false, take, dash, breaks);
        } else if (background) drawBackground(ctx, series, plot.key, from, to, viewport, fadeBy(color, plot.opacity ?? BACKGROUND_OPACITY), every);
        else drawPath(ctx, series, plot.key, from, to, viewport, toY, color, width, kind === 'step', take, dash, breaks);
      }
    } finally {
      // The chart draws the next indicator on the same context.
      ctx.globalAlpha = alpha;
    }
  }
}

/** The face of a mark's words when no theme gives one. */
const DEFAULT_WORDS: MarkWords = { fontSize: 11, fontFamily: 'sans-serif', ink: '#787b86' };

/** How far back of the end a plot's last value is looked for: a plot drawn some bars back has none on its last bars. */
const TRACK_PRICE_REACH = 500;
/** How wide the line at a plot's last value is, px. */
const TRACK_PRICE_WIDTH = 1;

/**
 * The last value under `key` with the bar that has it, among what is drawn
 * past the last bar and then the bars, the last `TRACK_PRICE_REACH` of them
 * at most.
 */
function lastWithValue(output: IndicatorOutput, key: string): { at: IndicatorValue; value: number } | null {
  const { series = [], ahead = [] } = output;
  const total = series.length + ahead.length;
  for (let i = total - 1; i >= Math.max(0, total - TRACK_PRICE_REACH); i--) {
    const at = i >= series.length ? ahead[i - series.length] : series[i];
    const value = finite(at, key);
    if (at && value !== undefined) return { at, value };
  }
  return null;
}

/**
 * A dotted line across the pane at the last value of each plot that asks
 * for one (`trackPrice`), in the colour and at the strength the plot has
 * there. A value off the pane has no line.
 */
function drawTrackedPrices(
  ctx: CanvasRenderingContext2D, output: IndicatorOutput, viewport: ViewportState,
  style: ResolvedIndicatorStyle, plots: readonly IndicatorPlot[],
): void {
  const { x, y: top, width, height } = viewport.chartRect;
  let toY: ((v: number) => number) | null = null;
  for (const plot of plots) {
    if (!plot.trackPrice || !plotShown(plot, style) || layerOfPlot(plot) !== 'front' || isMarkerPlot(plot)) continue;
    const last = lastWithValue(output, plot.key);
    if (!last) continue;
    toY ??= priceToYMapper(viewport);
    // On a pixel row, so a line a pixel wide is one row of pixels.
    const y = Math.round(toY(last.value)) + TRACK_PRICE_WIDTH / 2;
    if (!(y >= top && y <= top + height)) continue;
    ctx.save();
    // As strong as the plot's own line: an area's strength is its shade's, and its line is whole.
    if (plot.kind !== 'area') ctx.globalAlpha *= plot.opacity ?? 1;
    ctx.strokeStyle = plotColor(plot, style, last.at, output.palette);
    ctx.lineWidth = TRACK_PRICE_WIDTH;
    // Round ends left by another stroke would close the gaps between the dots.
    ctx.lineCap = 'butt';
    ctx.setLineDash(lineDash('dotted', [], TRACK_PRICE_WIDTH));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * The bars in view and what the output has past the last of them, as an
 * output and a viewport of their own (bars counted from the one before the
 * first in view), when any of it is in view; null otherwise.
 */
function aheadInView(output: IndicatorOutput, viewport: ViewportState): { output: IndicatorOutput; viewport: ViewportState; base: number } | null {
  const { series, ahead } = output;
  if (!series || series.length === 0 || !ahead || ahead.length === 0) return null;
  const unit = viewport.barWidth + viewport.barSpacing;
  const last = Math.min(Math.ceil((viewport.offset + viewport.chartRect.width) / unit), series.length - 1 + ahead.length);
  if (!(last >= series.length)) return null;
  // A stretch into the first bar in view starts on the one before it.
  const base = Math.min(Math.max(0, viewport.visibleRange.from - 1), series.length - 1);
  return {
    base,
    output: { ...output, series: series.slice(base).concat(ahead.slice(0, last - series.length + 1)), ahead: undefined },
    viewport: {
      ...viewport,
      offset: viewport.offset - base * unit,
      visibleRange: { from: viewport.visibleRange.from - base, to: last - base },
      ...(viewport.data ? { data: viewport.data.slice(base) } : {}),
    },
  };
}

/** A fill's strength when its descriptor gives none. */
const FILL_OPACITY = 0.1;
/** A background's strength when its plot gives none: a plain colour is a shade, not a wall over the grid. */
const BACKGROUND_OPACITY = 0.1;
/** An area's shade under its line when its plot gives none. */
const AREA_OPACITY = 0.2;

type Series = readonly (IndicatorValue | null)[];
/** What a bar holds, or nothing. */
type Point = IndicatorValue | null | undefined;
type Take = (val: IndicatorValue) => boolean;

const EVERY: Take = () => true;

/**
 * The bars of a fill whose stretch is shaded from one colour to another,
 * and in what, or null: the fill names no gradient, or no bar drawn has
 * one, as for a script's fill that asks for none, and it is drawn as plain
 * as before.
 */
function gradedBars(
  fields: IndicatorFillGradient | undefined, palette: readonly string[] | undefined,
  series: Series, from: number, to: number, beyond: Point,
): { has: (point: Point) => boolean; at: (point: Point) => BarGradient | null } | null {
  if (!fields || !palette) return null;
  const has = (point: Point) => hasGradient(fields, palette, point);
  return anyShaded(series, from, to, beyond, has) ? { has, at: (point) => gradientAt(fields, palette, point) } : null;
}

/**
 * The colours `colorAt` gives the bars from `from` to `to`, each once; a bar
 * it gives none (nothing to draw there) is passed over. Each is a pass over
 * the bars in view: a few dozen colours cost little, a gradient of hundreds
 * that many passes.
 */
function colorsIn(from: number, to: number, colorAt: (i: number) => string | null): string[] {
  const seen = new Set<string>();
  for (let i = from; i <= to; i++) {
    const color = colorAt(i);
    if (color !== null) seen.add(color);
  }
  return [...seen];
}

/**
 * The colours a plot is drawn in, each with the bars it takes (null: all):
 * one pass a colour its `colorBy` gives the bars in view, an up and a down
 * pass for a two-tone plot, else one pass.
 */
function plotPasses(
  plot: IndicatorPlot, style: ResolvedIndicatorStyle, palette: readonly string[] | undefined, series: Series, from: number, to: number,
): { color: string; take: Take | null }[] {
  // A shorter colour list (one colour set by hand) falls back to its first colour.
  const own = style.colors[plot.color] ?? style.colors[0];
  if (isColoredByBar(plot)) {
    const colorOf = (val: IndicatorValue | null | undefined) => colorAtBar(plot, style, palette, val);
    const colorAt = (i: number) => (finite(series[i], plot.key) === undefined ? null : colorOf(series[i]));
    return colorsIn(from, to, colorAt).map((color) => ({ color, take: (val: IndicatorValue) => colorOf(val) === color }));
  }
  if (plot.tone && plot.downColor !== undefined) {
    const down = style.colors[plot.downColor] ?? own;
    return [
      { color: own, take: (val: IndicatorValue) => isUpTone(plot, val) },
      { color: down, take: (val: IndicatorValue) => !isUpTone(plot, val) },
    ];
  }
  return [{ color: own, take: null }];
}

/** The price bars with a value, painted again in `color` (the bars the viewport carries: the price pane's). */
function drawBarColors(
  ctx: CanvasRenderingContext2D, series: Series, key: string, from: number, to: number,
  viewport: ViewportState, color: string, take: Take, shape: BarShape | undefined,
): void {
  const bars = viewport.data as readonly { open: number; high: number; low: number; close: number }[] | undefined;
  if (!shape || !bars) return;
  const indexes: number[] = [];
  for (let i = from; i <= to; i++) {
    const val = series[i];
    if (finite(val, key) !== undefined && take(val!)) indexes.push(i);
  }
  paintBars(ctx, bars, indexes, color, viewport, shape);
}

/**
 * The space between a line and its base (zero unless the plot sets one),
 * under it: a piece per run of bars with a value (by the bar each stretch
 * ends on, when `take` picks some).
 */
function drawArea(
  ctx: CanvasRenderingContext2D, series: Series, key: string, from: number, to: number,
  viewport: ViewportState, toY: (v: number) => number, color: string, take: Take | null,
  breaks: ((a: number, b: number) => boolean) | null, baseValue: number,
): void {
  // The base, or the pane's edge nearer it when it is off the pane: a price far from zero shades to the bottom.
  const { y: top, height } = viewport.chartRect;
  const base = Math.min(top + height, Math.max(top, toY(baseValue)));
  const dense = isDenseSlots(viewport);
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (i: number, v: number) => {
    const x = barIndexToX(i, viewport);
    // Zoomed out, a point a pixel column: thousands of bars are a few hundred columns.
    if (dense && xs.length > 0 && Math.floor(x) === Math.floor(xs[xs.length - 1])) {
      ys[ys.length - 1] = Math.min(ys[ys.length - 1], toY(v));
      return;
    }
    xs.push(x);
    ys.push(toY(v));
  };
  const flush = () => {
    if (xs.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(xs[0], base);
      for (let i = 0; i < xs.length; i++) ctx.lineTo(xs[i], ys[i]);
      ctx.lineTo(xs[xs.length - 1], base);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    xs.length = 0;
    ys.length = 0;
  };
  // The stretch that ends on the first bar in view starts on the one before it, off the left edge.
  let prev = take && from > 0 && finite(series[from - 1], key) !== undefined ? from - 1 : -1;
  for (let i = from; i <= to; i++) {
    const v = finite(series[i], key);
    if (v === undefined) {
      flush();
      prev = -1;
      continue;
    }
    if (prev >= 0 && breaks?.(prev, i)) {
      // Where the line breaks (a new session), so does its shade.
      flush();
      prev = take ? -1 : prev;
    }
    if (!take) {
      add(i, v);
    } else if (prev >= 0 && take(series[i]!)) {
      // A stretch starts at the bar before the one it ends on.
      if (xs.length === 0) add(prev, finite(series[prev], key)!);
      add(i, v);
    } else {
      flush();
    }
    prev = i;
  }
  flush();
}

/** The pane's whole height behind each bar with a value, a bar's slot wide, so neighbours meet. */
function drawBackground(
  ctx: CanvasRenderingContext2D, series: Series, key: string, from: number, to: number,
  viewport: ViewportState, color: string, take: Take,
): void {
  const slot = viewport.barWidth + viewport.barSpacing;
  const { y, height } = viewport.chartRect;
  ctx.beginPath();
  ctx.fillStyle = color;
  for (let i = from; i <= to; i++) {
    const val = series[i];
    if (finite(val, key) === undefined || !take(val!)) continue;
    ctx.rect(barIndexToX(i, viewport) - slot / 2, y, slot, height);
  }
  ctx.fill();
}

/** Whether a bar has a value under both of a fill's fields. */
function hasBoth(point: Point, between: readonly [string, string]): boolean {
  return finite(point, between[0]) !== undefined && finite(point, between[1]) !== undefined;
}

/**
 * How far out of the view a fill drawn across gaps looks for the bar a gap
 * ends on, each way: a scroll through a plot that never has a value reads
 * this many bars a frame and no more.
 */
const GAP_REACH = 100_000;

/**
 * A bar a fill drawn across gaps reaches out of those drawn: its place
 * counted as theirs are, so before the first of them or past the last, and
 * what it holds.
 */
interface GapEnd {
  i: number;
  point: Point;
}

interface GapEnds {
  /** The last bar with both of its fields before the first in view. */
  before: GapEnd | null;
  /** The first with both after the last in view, when that one has not both. */
  after: GapEnd | null;
}

/**
 * Where a fill across gaps comes from into the bars `from` to `to` and where
 * it goes on to, looked for in all the output has: the bars drawn may be the
 * end of them only (`base` is the place of the first), and what is drawn past
 * the last bar goes on further than the view.
 */
function gapEnds(all: IndicatorOutput, base: number, between: readonly [string, string], from: number, to: number): GapEnds {
  const series = all.series ?? [];
  const ahead = all.ahead ?? [];
  const at = (place: number): Point => (place < series.length ? series[place] : ahead[place - series.length]);
  const first = from + base;
  const last = to + base;
  let before: GapEnd | null = null;
  for (let k = first - 1, stop = Math.max(0, first - GAP_REACH); k >= stop && !before; k--) {
    if (hasBoth(at(k), between)) before = { i: k - base, point: at(k) };
  }
  let after: GapEnd | null = null;
  if (!hasBoth(at(last), between)) {
    for (let k = last + 1, stop = Math.min(series.length + ahead.length - 1, last + GAP_REACH); k <= stop && !after; k++) {
      if (hasBoth(at(k), between)) after = { i: k - base, point: at(k) };
    }
  }
  return { before, after };
}

/**
 * The area between two fields, one piece per run of bars that have both;
 * given `ends`, it goes on over the bars that have not, from the last that
 * has to the next, in the view or out of it. Zoomed out below a pixel per
 * bar, it is filled a pixel column at a time.
 */
function drawFill(
  ctx: CanvasRenderingContext2D, series: Series, between: readonly [string, string], from: number, to: number,
  viewport: ViewportState, toY: (v: number) => number, color: string,
  /** The stretches it shades, by what the bar each ends on holds; null: all. */
  takeEnd: ((point: Point) => boolean) | null,
  /** Drawn across the bars without a value: the bars it reaches out of the view. Null: it breaks at them. */
  ends: GapEnds | null,
): void {
  // Two more than the bars in view: a stretch may start on a bar before the first and, across a gap, end on one after the last.
  const size = to - from + 3;
  const xs = new Float64Array(size);
  const tops = new Float64Array(size);
  const bottoms = new Float64Array(size);
  const dense = isDenseSlots(viewport);
  let count = 0;
  const flush = () => {
    if (count >= 2) {
      if (!dense) fillPolygon(ctx, xs, tops, bottoms, color, count);
      else if (ends) fillDenseAcrossGaps(ctx, xs, tops, bottoms, color, count, viewport.chartRect);
      else fillDenseBand(ctx, xs, tops, bottoms, color, count);
    }
    count = 0;
  };
  const add = (i: number, point: Point) => {
    xs[count] = barIndexToX(i, viewport);
    tops[count] = toY(finite(point, between[0])!);
    bottoms[count] = toY(finite(point, between[1])!);
    count++;
  };
  // The bar a stretch to the next one starts on, when there is one: a stretch that ends on the first bar in view starts off the left edge, on the bar before it or, across a gap, on the last with both.
  let prev: Point = null;
  let prevAt = 0;
  if (ends?.before) {
    prev = ends.before.point;
    prevAt = ends.before.i;
  } else if (!ends && from > 0 && hasBoth(series[from - 1], between)) {
    prev = series[from - 1];
    prevAt = from - 1;
  }
  if (ends && !takeEnd && prev) add(prevAt, prev);
  const take = (i: number, point: Point) => {
    if (!takeEnd) {
      add(i, point);
    } else if (prev && takeEnd(point)) {
      // A stretch starts at the bar before the one it ends on.
      if (count === 0) add(prevAt, prev);
      add(i, point);
    } else {
      flush();
    }
    prev = point;
    prevAt = i;
  };
  for (let i = from; i <= to; i++) {
    const point = series[i];
    if (hasBoth(point, between)) {
      take(i, point);
    } else if (!ends) {
      flush();
      prev = null;
    }
  }
  // A band that leaves the view in a gap goes on to the next bar with both.
  if (ends?.after && prev) take(ends.after.i, ends.after.point);
  flush();
}

/**
 * A band across gaps, zoomed out below a pixel a bar: each run of points a
 * pixel column apart at most as `fillDenseBand` fills it, and the columns of
 * a gap between two runs. A run starts on its own values: `fillDenseBand`
 * joins a column to the point before it, which across a gap is its far end.
 */
function fillDenseAcrossGaps(
  ctx: CanvasRenderingContext2D, xs: Float64Array, tops: Float64Array, bottoms: Float64Array, color: string, count: number,
  rect: { x: number; width: number },
): void {
  let start = 0;
  for (let k = 1; k <= count; k++) {
    if (k < count && Math.floor(xs[k]) - Math.floor(xs[k - 1]) <= 1) continue;
    fillDenseBand(ctx, xs.subarray(start, k), tops.subarray(start, k), bottoms.subarray(start, k), color, k - start);
    start = k;
  }
  fillColumnsBetween(ctx, xs, tops, bottoms, color, count, rect);
}

/**
 * The pixel columns between each two points of a band that are more than a
 * column apart, each from the band's top to its bottom there, on the
 * straight lines between the two: the columns `fillDenseBand` has no point in.
 */
function fillColumnsBetween(
  ctx: CanvasRenderingContext2D, xs: Float64Array, tops: Float64Array, bottoms: Float64Array, color: string, count: number,
  /** No column is filled outside it: a gap may start or end far out of the view. */
  rect: { x: number; width: number },
): void {
  ctx.beginPath();
  ctx.fillStyle = color;
  const first = Math.floor(rect.x);
  const end = Math.ceil(rect.x + rect.width);
  for (let k = 1; k < count; k++) {
    const width = xs[k] - xs[k - 1];
    for (let col = Math.max(first, Math.floor(xs[k - 1]) + 1), stop = Math.min(end, Math.floor(xs[k])); col < stop; col++) {
      // Where the column's middle is between the two points.
      const along = (col + 0.5 - xs[k - 1]) / width;
      const top = tops[k - 1] + (tops[k] - tops[k - 1]) * along;
      const bottom = bottoms[k - 1] + (bottoms[k] - bottoms[k - 1]) * along;
      ctx.rect(col, Math.min(top, bottom), 1, Math.abs(bottom - top));
    }
  }
  ctx.fill();
}

/** One edge left to right, the other back: a band's outline, filled. */
function fillPolygon(
  ctx: CanvasRenderingContext2D, xs: Float64Array, tops: Float64Array, bottoms: Float64Array, color: string, count: number,
): void {
  ctx.beginPath();
  ctx.moveTo(xs[0], tops[0]);
  for (let i = 1; i < count; i++) ctx.lineTo(xs[i], tops[i]);
  for (let i = count - 1; i >= 0; i--) ctx.lineTo(xs[i], bottoms[i]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * A line (or steps). Two-tone: each segment takes the colour of the bar it
 * ends on. Zoomed out below a pixel per bar, the pen fills a span per pixel
 * column instead of stroking thousands of segments. `breaks` says where the
 * line stops between two bars that both have a value.
 */
function drawPath(
  ctx: CanvasRenderingContext2D, series: Series, key: string, from: number, to: number,
  viewport: ViewportState, toY: (v: number) => number, color: string, width: number,
  step: boolean, take: Take | null, dash: readonly number[] = [],
  breaks: ((a: number, b: number) => boolean) | null = null,
): void {
  const pen = new LinePen(ctx, color, width, isDenseSlots(viewport), dash);
  let prevX = 0;
  let prevY = 0;
  let hasPrev = false;
  let prevIndex = -1;
  for (let i = from; i <= to; i++) {
    const val = series[i];
    const v = finite(val, key);
    if (v === undefined) {
      hasPrev = false;
      pen.gap();
      continue;
    }
    if (hasPrev && breaks?.(prevIndex, i)) {
      hasPrev = false;
      pen.gap();
    }
    prevIndex = i;
    const x = barIndexToX(i, viewport);
    const y = toY(v);
    if (!take) {
      // One colour: one continuous line, so joins are rounded.
      if (hasPrev && step) pen.add(x, prevY);
      pen.add(x, y);
    } else if (hasPrev && take(val!)) {
      if (step) {
        pen.segment(prevX, prevY, x, prevY);
        pen.add(x, y);
      } else {
        pen.segment(prevX, prevY, x, y);
      }
    }
    prevX = x;
    prevY = y;
    hasPrev = true;
  }
  pen.finish();
}

/** Dots; zoomed out, one per pixel column (the first there). */
function drawDots(
  ctx: CanvasRenderingContext2D, series: Series, key: string, from: number, to: number,
  viewport: ViewportState, toY: (v: number) => number, color: string, take: Take,
): void {
  const r = Math.max(1.5, viewport.barWidth * 0.15);
  const dense = isDenseSlots(viewport);
  let lastCol = NaN;
  ctx.beginPath();
  ctx.fillStyle = color;
  for (let i = from; i <= to; i++) {
    const val = series[i];
    const v = finite(val, key);
    if (v === undefined || !take(val!)) continue;
    const x = barIndexToX(i, viewport);
    if (dense) {
      const col = Math.floor(x);
      if (col === lastCol) continue;
      lastCol = col;
    }
    const y = toY(v);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** Columns from the base (zero unless the plot sets one); zoomed out, one per pixel column (the value furthest from the base). */
function drawHistogram(
  ctx: CanvasRenderingContext2D, series: Series, key: string, from: number, to: number,
  viewport: ViewportState, toY: (v: number) => number, color: string, take: Take, baseValue: number,
): void {
  const base = toY(baseValue);
  ctx.beginPath();
  ctx.fillStyle = color;
  if (isDenseSlots(viewport)) {
    let col = NaN;
    let extreme = 0;
    const flush = () => {
      if (Number.isNaN(col)) return;
      const y = toY(extreme);
      ctx.rect(col, Math.min(y, base), 1, Math.max(1, Math.abs(y - base)));
    };
    for (let i = from; i <= to; i++) {
      const val = series[i];
      const v = finite(val, key);
      if (v === undefined || !take(val!)) continue;
      const c = Math.floor(barIndexToX(i, viewport));
      if (c !== col) {
        flush();
        col = c;
        extreme = v;
      } else if (Math.abs(v - baseValue) > Math.abs(extreme - baseValue)) {
        extreme = v;
      }
    }
    flush();
    ctx.fill();
    return;
  }
  const w = Math.max(1, viewport.barWidth);
  for (let i = from; i <= to; i++) {
    const val = series[i];
    const v = finite(val, key);
    if (v === undefined || !take(val!)) continue;
    const x = barIndexToX(i, viewport);
    const y = toY(v);
    ctx.rect(x - w / 2, Math.min(y, base), w, Math.max(1, Math.abs(y - base)));
  }
  ctx.fill();
}
