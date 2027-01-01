import type { EquityBand, EquityCurveOptions, EquityLevel, EquityMark, EquityPoint, EquitySpan, Theme } from '@tradecanvas/commons';
import { withAlpha } from '@tradecanvas/commons';
import {
  AXIS_GAP,
  BOTTOM_LABELS,
  CHART_PAD,
  LABEL_GAP,
  LABEL_SIZE,
  axisFormat,
  dateFormat,
  decimalsFor,
  fixedFormat,
  numberFormat,
  drawLegend,
  drawTooltip,
  drawValueAxis,
  fitText,
  fontOf,
  layoutLegend,
  niceScale,
  scaleToPx,
  timeTicks,
  type LegendItem,
  type LegendLayout,
  type Measure,
  type NiceScale,
  type Rect,
  type TooltipLine,
} from './chartKit.js';
import { drawEmptyText } from './emptyText.js';
import { readableText } from './colorScale.js';
import { AREA_TOP_ALPHA, drawDot, drawReadLine, fade } from './marks.js';
import { spreadLabels } from '../ui/axisValueLabels.js';

export interface EquityLayout {
  plot: Rect;
  scale: NiceScale;
  /** The curve's first and last time, ms: the benchmark is shown over the same stretch. */
  timeMin: number;
  timeMax: number;
  /** The benchmark's name, over the plot. */
  legend: LegendLayout | null;
  /** The levels the scale shows, each with its value as its tag at the axis writes it. */
  tags: LevelTag[];
}

/** A level in view and its value as its tag writes it. */
export interface LevelTag {
  level: EquityLevel;
  text: string;
}

/** How strongly the fall from a peak is shaded when no colour is given. */
const DRAWDOWN_ALPHA = 0.19;
const DAY = 86_400_000;
/** Room a time label wants along the axis, px. */
const TIME_LABEL_ROOM = 80;
const HOVER_DOT = 3.5;
const FLAT_RANGE = 0.05;
const DEFAULT_BENCHMARK_LABEL = 'Benchmark';
/** How strongly a band is tinted when no colour is given. */
const BAND_ALPHA = 0.12;
/** A level's dash when none is given, px. */
const LEVEL_DASH = [6, 4];
/** Room around a level's value in its tag at the axis, px. */
const TAG_PAD_X = 4;
const TAG_PAD_Y = 2;
/** Room kept between two levels' tags moved apart, px. */
const TAG_GAP = 1;
/** Room between a level or band and its name, px. */
const NAME_GAP = 3;
/** The rim of background around a name, so it reads where the curve crosses it, px. */
const NAME_HALO = 3;
/** A mark's dash, px: finer than a level's, so the two are told apart where they cross. */
const MARK_DASH = [2, 3];
/** How many rows at the plot's top a mark's name may go in: past them it is left to the readout. */
const MARK_NAME_ROWS = 2;
/** How near the pointer, or the point read out, a mark is named in the readout, px. */
const MARK_REACH = 4;
/** The most of the chart's width a level's tag may take, so a long value cannot squeeze the plot away. */
const MAX_TAG_SHARE = 0.25;

/** Number formats by language and decimals: made once, not on every frame. */
const fixedFormats = new Map<string, (value: number) => string>();

/** `value` with as many decimals as it has, in `locale`. */
function fullFormat(value: number, locale: string | undefined): string {
  const decimals = decimalsFor([value]);
  const key = `${locale ?? ''}|${decimals}`;
  let format = fixedFormats.get(key);
  if (!format) {
    format = fixedFormat(locale, decimals);
    fixedFormats.set(key, format);
  }
  return format(value);
}

/**
 * A level's value as its tag writes it: in full (a price to read off), unless
 * `valueFormat` says how; written as the axis's ticks are when that is too
 * wide for `room`, and cut to fit it all the same.
 */
function tagText(value: number, options: EquityCurveOptions, axis: (value: number) => string, room: number, measure: Measure): string {
  const whole = options.valueFormat ? options.valueFormat(value) : fullFormat(value, options.locale);
  const text = measure(whole, LABEL_SIZE) <= room ? whole : axis(value);
  return fitText(text, room, measure);
}

/** `color` as the canvas reads it (a name or hsl() as hex), so the ink on it can be worked out. */
function resolvedColor(ctx: CanvasRenderingContext2D, color: string): string {
  ctx.save();
  ctx.fillStyle = color;
  const resolved = String(ctx.fillStyle);
  ctx.restore();
  return resolved;
}

/** `text` at (`x`, `y`) on a rim of the background, so a line under it does not cut it. */
function fillName(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, theme: Theme): void {
  ctx.save();
  ctx.strokeStyle = theme.background;
  ctx.lineWidth = NAME_HALO;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.restore();
  ctx.fillText(text, x, y);
}

/** The levels whose values are numbers. */
function finiteLevels(options: EquityCurveOptions): EquityLevel[] {
  return (options.levels ?? []).filter((level) => Number.isFinite(level.value));
}

/** The bands whose edges are both numbers. */
function finiteBands(options: EquityCurveOptions): EquityBand[] {
  return (options.bands ?? []).filter((band) => Number.isFinite(band.from) && Number.isFinite(band.to));
}

/** The marks within the curve's stretch of time. */
function marksInView(options: EquityCurveOptions, { timeMin, timeMax }: EquityLayout): EquityMark[] {
  return (options.marks ?? []).filter((mark) => mark.time >= timeMin && mark.time <= timeMax);
}

/** A span as it shows: its edges in order and cut at the curve's ends. */
interface ShownSpan {
  span: EquitySpan;
  from: number;
  to: number;
}

/** The spans that overlap the curve's stretch of time. */
function spansInView(options: EquityCurveOptions, { timeMin, timeMax }: EquityLayout): ShownSpan[] {
  return (options.spans ?? []).flatMap((span) => {
    const end = span.to ?? Math.max(span.from, timeMax);
    const from = Math.max(timeMin, Math.min(span.from, end));
    const to = Math.min(timeMax, Math.max(span.from, end));
    return from <= to ? [{ span, from, to }] : [];
  });
}

/** The levels the scale shows: all of them when it was widened for them, else those within it. */
function levelsInView(options: EquityCurveOptions, scale: NiceScale): EquityLevel[] {
  return finiteLevels(options).filter((level) => level.value >= scale.min && level.value <= scale.max);
}

/** The point of `points` nearest `time`, or -1 when there are none. */
function nearestIndex(points: readonly EquityPoint[], time: number): number {
  let nearest = -1;
  let distance = Infinity;
  for (let i = 0; i < points.length; i++) {
    const d = Math.abs(points[i].time - time);
    if (d < distance) {
      distance = d;
      nearest = i;
    }
  }
  return nearest;
}

/** The point of `points` the readout gives at `x`, px across the chart: the nearest in time, or none beside the plot. */
export function equityPointAt(points: readonly EquityPoint[], { plot, timeMin, timeMax }: EquityLayout, x: number): EquityPoint | null {
  if (x < plot.x || x > plot.x + plot.width) return null;
  const time = timeMin + ((x - plot.x) / plot.width) * (timeMax - timeMin || 1);
  // No point is nearest when the times are no numbers.
  return points[nearestIndex(points, time)] ?? null;
}

/**
 * How the axis's times read, by the step between them: a clock for steps
 * under a day (with the day when the curve runs past one), the day for steps
 * of days, the month for steps of months. Whole days are read in
 * UTC, where the ticks are cut, so a day's tick is not the evening before.
 */
function axisTimeFormat(stepMs: number, rangeMs: number, locale: string | undefined): (ts: number) => string {
  const options: Intl.DateTimeFormatOptions = stepMs < DAY
    ? { ...(rangeMs > DAY ? { month: 'short', day: 'numeric' } : {}), hour: '2-digit', minute: '2-digit' }
    : stepMs >= 28 * DAY
      // Steps of months stand on the first of each: the month says it all, with the year once the curve runs past one.
      ? { month: 'short', ...(rangeMs >= 365 * DAY ? { year: 'numeric' } : {}), timeZone: 'UTC' }
      : { month: 'short', day: 'numeric', timeZone: 'UTC' };
  return dateFormat(locale, options);
}

/** A point's time in full: its day, the year on a curve of a year or more, the clock on one of under a week. */
function pointTimeFormat(rangeMs: number, locale: string | undefined): (ts: number) => string {
  const intraday = rangeMs < 7 * DAY;
  return dateFormat(locale, {
    month: 'short',
    day: 'numeric',
    ...(rangeMs >= 365 * DAY ? { year: 'numeric' } : {}),
    ...(intraday ? { hour: '2-digit', minute: '2-digit' } : { timeZone: 'UTC' }),
  });
}

/** The points in order of time: as given when they are, else a sorted copy. */
function byTime(points: readonly EquityPoint[]): readonly EquityPoint[] {
  for (let i = 1; i < points.length; i++) {
    if (points[i].time < points[i - 1].time) return [...points].sort((a, b) => a.time - b.time);
  }
  return points;
}

/** The lines' names over the plot: the benchmark's, after the curve's own when it has one. */
function legendItems(options: EquityCurveOptions, lineColor: string, benchmarkColor: string): LegendItem[] {
  const benchmark = { label: options.benchmarkLabel ?? DEFAULT_BENCHMARK_LABEL, color: benchmarkColor, line: {} };
  return options.label ? [{ label: options.label, color: lineColor, line: {} }, benchmark] : [benchmark];
}

/** Where the curve goes, for a chart `width` by `height`. */
export function computeEquityLayout(options: EquityCurveOptions, width: number, height: number, measure: Measure, benchmarkColor = '', lineColor = ''): EquityLayout {
  const { data, benchmark } = options;
  let lo = Infinity;
  let hi = -Infinity;
  let timeMin = Infinity;
  let timeMax = -Infinity;
  for (const pt of data) {
    if (Number.isFinite(pt.value)) {
      lo = Math.min(lo, pt.value);
      hi = Math.max(hi, pt.value);
    }
    // The curve need not come in order of time.
    if (Number.isFinite(pt.time)) {
      timeMin = Math.min(timeMin, pt.time);
      timeMax = Math.max(timeMax, pt.time);
    }
  }
  for (const pt of benchmark ?? []) {
    if (!Number.isFinite(pt.value)) continue;
    lo = Math.min(lo, pt.value);
    hi = Math.max(hi, pt.value);
  }
  if (options.fitLevels !== false) {
    // Levels and bands in view: the scale reaches them, wherever the curve is.
    for (const level of finiteLevels(options)) {
      lo = Math.min(lo, level.value);
      hi = Math.max(hi, level.value);
    }
    for (const band of finiteBands(options)) {
      lo = Math.min(lo, band.from, band.to);
      hi = Math.max(hi, band.from, band.to);
    }
  }
  // Values all the same have no range: a twentieth of the value either side, so the line runs through the middle.
  const flat = lo === hi ? Math.abs(lo) * FLAT_RANGE || 1 : 0;
  const scale = niceScale(lo - flat, hi + flat, 5);
  const format = options.valueFormat ?? axisFormat(scale, options.locale);
  // A level's value is written in its tag, which wants its room at the axis too.
  const room = Math.max(0, width * MAX_TAG_SHARE - TAG_PAD_X);
  const tags = levelsInView(options, scale).map((level) => ({ level, text: tagText(level.value, options, format, room, measure) }));
  const tickWidth = Math.max(0, ...scale.ticks.map((t) => measure(format(t), LABEL_SIZE)), ...tags.map((tag) => measure(tag.text, LABEL_SIZE) + TAG_PAD_X));
  const legend = benchmark && benchmark.length >= 2
    ? layoutLegend(legendItems(options, lineColor, benchmarkColor), width - CHART_PAD * 2, measure)
    : null;
  const left = CHART_PAD + tickWidth + AXIS_GAP;
  const top = CHART_PAD + (legend ? legend.height + LABEL_GAP : 0);
  const plot: Rect = { x: left, y: top, width: Math.max(1, width - left - CHART_PAD), height: Math.max(1, height - top - CHART_PAD - BOTTOM_LABELS) };
  return { plot, scale, timeMin, timeMax, legend, tags };
}

function drawTimeAxis(ctx: CanvasRenderingContext2D, layout: EquityLayout, width: number, theme: Theme, given: ((ts: number) => string) | undefined, locale: string | undefined): void {
  const { plot, timeMin, timeMax } = layout;
  const ticks = timeTicks(timeMin, timeMax, Math.max(1, Math.floor(plot.width / TIME_LABEL_ROOM)));
  const format = given ?? axisTimeFormat(ticks.length > 1 ? ticks[1] - ticks[0] : timeMax - timeMin, timeMax - timeMin, locale);
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE);
  ctx.fillStyle = theme.axisLabel;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const t of ticks) {
    const x = plot.x + ((t - timeMin) / (timeMax - timeMin)) * plot.width;
    const text = format(t);
    const half = ctx.measureText(text).width / 2;
    // A label that would run off the chart is left out.
    if (x - half >= 0 && x + half <= width) ctx.fillText(text, Math.round(x), plot.y + plot.height + LABEL_GAP);
  }
  ctx.restore();
}

/** The bands, tinted across the plot: under everything of the curve. */
function drawBands(ctx: CanvasRenderingContext2D, bands: readonly EquityBand[], plot: Rect, toY: (v: number) => number, theme: Theme): void {
  for (const band of bands) {
    const top = toY(Math.max(band.from, band.to));
    const bottom = toY(Math.min(band.from, band.to));
    ctx.fillStyle = band.color ?? withAlpha(theme.textSecondary, BAND_ALPHA);
    ctx.fillRect(plot.x, top, plot.width, bottom - top);
  }
}

/** Where a name is written in the plot, px. */
interface NameBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A name placed in the plot: its text, where it stands (its top, and its left or right by `align`) and its colour. */
interface PlacedName {
  text: string;
  x: number;
  top: number;
  align: CanvasTextAlign;
  color: string;
}

/** The first of `taken` that `box` overlaps, if any. */
function overlapping(box: NameBox, taken: readonly NameBox[]): NameBox | undefined {
  return taken.find((t) => box.left < t.right && t.left < box.right && box.top < t.bottom && t.top < box.bottom);
}

/**
 * Where the levels' names go: at their line's end (or start, by `labelAt`),
 * over the line, or under it when there is no room over it or another name is
 * there. Each one placed is added to `taken`.
 */
function placeLevelNames(tags: readonly LevelTag[], plot: Rect, toY: (v: number) => number, theme: Theme, measure: Measure, taken: NameBox[]): PlacedName[] {
  const placed: PlacedName[] = [];
  const bottom = plot.y + plot.height;
  for (const { level } of tags) {
    if (!level.label) continue;
    const text = fitText(level.label, plot.width - LABEL_GAP * 2, measure);
    const width = measure(text, LABEL_SIZE);
    const atStart = level.labelAt === 'start';
    const x = atStart ? plot.x + LABEL_GAP : plot.x + plot.width - LABEL_GAP;
    const left = atStart ? x : x - width;
    const y = Math.round(toY(level.value));
    const boxAt = (top: number): NameBox => ({ left, top, right: left + width, bottom: top + LABEL_SIZE });
    const tops = [y - NAME_GAP - LABEL_SIZE, y + NAME_GAP].filter((top) => top >= plot.y && top + LABEL_SIZE <= bottom);
    // A plot too low for a name on either side: none, rather than one over the time axis.
    if (tops.length === 0) continue;
    // Neither side clear of the others: over the line all the same, where there is room.
    const top = tops.find((t) => !overlapping(boxAt(t), taken)) ?? tops[0];
    taken.push(boxAt(top));
    placed.push({ text, x, top, align: atStart ? 'left' : 'right', color: level.color ?? theme.textSecondary });
  }
  return placed;
}

/**
 * Where the bands' names go: in each band's top left corner, or lower in the
 * band where a name already placed is in the way; left out when the band, as
 * it shows in the plot, has no room for it.
 */
function placeBandNames(bands: readonly EquityBand[], plot: Rect, toY: (v: number) => number, theme: Theme, measure: Measure, taken: NameBox[]): PlacedName[] {
  const placed: PlacedName[] = [];
  const left = plot.x + LABEL_GAP;
  for (const band of bands) {
    if (!band.label) continue;
    const bandTop = Math.max(plot.y, toY(Math.max(band.from, band.to)));
    const bandBottom = Math.min(plot.y + plot.height, toY(Math.min(band.from, band.to)));
    const text = fitText(band.label, plot.width - LABEL_GAP * 2, measure);
    const width = measure(text, LABEL_SIZE);
    let top = Math.round(bandTop + NAME_GAP);
    while (top + LABEL_SIZE + NAME_GAP <= bandBottom) {
      const box: NameBox = { left, top, right: left + width, bottom: top + LABEL_SIZE };
      const hit = overlapping(box, taken);
      if (!hit) {
        taken.push(box);
        placed.push({ text, x: left, top, align: 'left', color: theme.axisLabel });
        break;
      }
      top = Math.ceil(hit.bottom + NAME_GAP);
    }
  }
  return placed;
}

/** Where the spans' names go: each in its top left corner, or lower where a name is in the way; left out of a span too narrow for it. */
function placeSpanNames(spans: readonly ShownSpan[], plot: Rect, toX: (t: number) => number, theme: Theme, measure: Measure, taken: NameBox[]): PlacedName[] {
  const placed: PlacedName[] = [];
  for (const { span, from, to } of spans) {
    if (!span.label) continue;
    const left = Math.round(toX(from)) + LABEL_GAP;
    const right = left + measure(span.label, LABEL_SIZE);
    if (right > toX(to)) continue;
    const boxAt = (top: number): NameBox => ({ left, top, right, bottom: top + LABEL_SIZE });
    const top = topRows(plot, MARK_NAME_ROWS).find((t) => !overlapping(boxAt(t), taken));
    if (top === undefined) continue;
    taken.push(boxAt(top));
    placed.push({ text: span.label, x: left, top, align: 'left', color: theme.axisLabel });
  }
  return placed;
}

/** The tops of the first `count` rows of names under the plot's top, as many as it has room for. */
function topRows(plot: Rect, count: number): number[] {
  return Array.from({ length: count }, (_, row) => plot.y + NAME_GAP + row * (LABEL_SIZE + NAME_GAP))
    .filter((top) => top + LABEL_SIZE <= plot.y + plot.height);
}

/** Where the marks' names go: at the plot's top, right of the line or left of it, where no other name is. */
function placeMarkNames(marks: readonly EquityMark[], plot: Rect, toX: (t: number) => number, theme: Theme, measure: Measure, taken: NameBox[]): PlacedName[] {
  const placed: PlacedName[] = [];
  const tops = topRows(plot, MARK_NAME_ROWS);
  for (const mark of marks) {
    if (!mark.label) continue;
    const text = mark.label;
    const width = measure(text, LABEL_SIZE);
    const line = Math.round(toX(mark.time));
    const spots = tops.flatMap((top) => [line + LABEL_GAP, line - LABEL_GAP - width].map((left): NameBox => ({ left, top, right: left + width, bottom: top + LABEL_SIZE })));
    const spot = spots.find((box) => box.left >= plot.x && box.right <= plot.x + plot.width && !overlapping(box, taken));
    if (!spot) continue;
    taken.push(spot);
    placed.push({ text, x: spot.left, top: spot.top, align: 'left', color: mark.color ?? theme.textSecondary });
  }
  return placed;
}

/** The names placed in the plot, each on a rim of the background. */
function drawNames(ctx: CanvasRenderingContext2D, names: readonly PlacedName[], theme: Theme): void {
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE);
  ctx.textBaseline = 'top';
  for (const name of names) {
    ctx.fillStyle = name.color;
    ctx.textAlign = name.align;
    fillName(ctx, name.text, name.x, name.top, theme);
  }
  ctx.restore();
}

/** The levels' lines across the plot: one on its top or bottom edge is drawn just inside it. */
function drawLevelLines(ctx: CanvasRenderingContext2D, levels: readonly EquityLevel[], plot: Rect, toY: (v: number) => number, theme: Theme): void {
  ctx.save();
  ctx.lineWidth = 1;
  for (const level of levels) {
    const y = Math.min(plot.y + plot.height - 0.5, Math.max(plot.y + 0.5, Math.round(toY(level.value)) + 0.5));
    ctx.strokeStyle = level.color ?? theme.textSecondary;
    ctx.setLineDash(level.dash ?? LEVEL_DASH);
    ctx.beginPath();
    ctx.moveTo(plot.x, y);
    ctx.lineTo(plot.x + plot.width, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** The marks' lines up the plot: one on its left or right edge is drawn just inside it. */
function drawMarkLines(ctx: CanvasRenderingContext2D, marks: readonly EquityMark[], plot: Rect, toX: (t: number) => number, theme: Theme): void {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.setLineDash(MARK_DASH);
  for (const mark of marks) {
    const x = Math.min(plot.x + plot.width - 0.5, Math.max(plot.x + 0.5, Math.round(toX(mark.time)) + 0.5));
    ctx.strokeStyle = mark.color ?? theme.textSecondary;
    ctx.beginPath();
    ctx.moveTo(x, plot.y);
    ctx.lineTo(x, plot.y + plot.height);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Where each level's tag is drawn, by index in `tags`: at its line, unless
 * another's is too close, when they move apart as little as they can within
 * the plot's height. When they cannot all fit, the lowest are left out (`null`).
 */
function tagPlaces(tags: readonly LevelTag[], plot: Rect, toY: (v: number) => number, tagHeight: number): (number | null)[] {
  const order = tags.map((tag, i) => ({ i, y: Math.round(toY(tag.level.value)) })).sort((a, b) => a.y - b.y);
  const half = tagHeight / 2;
  const bottom = plot.y + plot.height;
  // A tag's centre may be on the plot's edge, as a level's line is: `spreadLabels` keeps a centre half its spacing inside the bounds.
  const pad = half + TAG_GAP / 2;
  const spread = spreadLabels(order.map((o) => o.y), plot.y - pad, bottom + pad, tagHeight + TAG_GAP);
  const places: (number | null)[] = tags.map(() => null);
  order.forEach((o, k) => {
    places[o.i] = spread[k] <= bottom ? spread[k] : null;
  });
  return places;
}

/** Each level's value in a tag of its colour at the axis, over the axis's own labels. */
function drawLevelTags(ctx: CanvasRenderingContext2D, tags: readonly LevelTag[], plot: Rect, toY: (v: number) => number, theme: Theme): void {
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE);
  const tagHeight = LABEL_SIZE + TAG_PAD_Y * 2;
  const places = tagPlaces(tags, plot, toY, tagHeight);
  tags.forEach(({ level, text: value }, i) => {
    const color = level.color ?? theme.textSecondary;
    const at = places[i];
    if (at === null) return;
    const tagWidth = ctx.measureText(value).width + LABEL_GAP + TAG_PAD_X;
    ctx.fillStyle = color;
    ctx.fillRect(plot.x - tagWidth, at - tagHeight / 2, tagWidth, tagHeight);
    ctx.fillStyle = readableText(resolvedColor(ctx, color));
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, plot.x - LABEL_GAP, at);
  });
  ctx.restore();
}

export function renderEquityCurve(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: EquityCurveOptions,
  theme: Theme,
  crosshairPos: { x: number; y: number } | null,
  measure?: Measure,
  given?: EquityLayout | null,
): void {
  if (width <= 0 || height <= 0) return;
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);
  if (options.data.length < 2) {
    drawEmptyText(ctx, width, height, options, theme);
    return;
  }
  const data = byTime(options.data);
  const benchmark = options.benchmark && byTime(options.benchmark);

  const measureText: Measure = measure ?? ((text, size = LABEL_SIZE) => {
    ctx.font = fontOf(theme, size);
    return ctx.measureText(text).width;
  });
  const lineColor = options.lineColor ?? theme.lineColor;
  const benchmarkColor = options.benchmarkColor ?? theme.textSecondary;
  const layout = given ?? computeEquityLayout(options, width, height, measureText, benchmarkColor, lineColor);
  const { plot, scale, timeMin, timeMax, legend } = layout;
  if (!(timeMax >= timeMin)) return;
  const timeRange = timeMax - timeMin || 1;
  const toX = (ts: number): number => plot.x + ((ts - timeMin) / timeRange) * plot.width;
  const toY = (v: number): number => scaleToPx(scale, v, plot.y, plot.height, true);
  const bottom = plot.y + plot.height;
  const formatTime = options.timeFormat ?? pointTimeFormat(timeRange, options.locale);

  drawValueAxis(ctx, plot, scale, 'vertical', theme, options.valueFormat ?? axisFormat(scale, options.locale));
  drawTimeAxis(ctx, layout, width, theme, options.timeFormat, options.locale);
  if (legend) drawLegend(ctx, legend, plot.x, CHART_PAD, theme);

  const trace = (points: readonly EquityPoint[], value: (i: number) => number = (i) => points[i].value): void => {
    ctx.moveTo(toX(points[0].time), toY(value(0)));
    for (let i = 1; i < points.length; i++) ctx.lineTo(toX(points[i].time), toY(value(i)));
  };

  ctx.save();
  // Everything of the curves stays in the plot: a benchmark may run before or past the curve.
  ctx.beginPath();
  ctx.rect(plot.x, plot.y, plot.width, plot.height);
  ctx.clip();

  const bands = finiteBands(options);
  const levels = layout.tags.map((tag) => tag.level);
  const spans = spansInView(options, layout);
  const marks = marksInView(options, layout);
  for (const { span, from, to } of spans) {
    ctx.fillStyle = span.color ?? withAlpha(theme.textSecondary, BAND_ALPHA);
    ctx.fillRect(toX(from), plot.y, toX(to) - toX(from), plot.height);
  }
  drawBands(ctx, bands, plot, toY, theme);

  if (options.drawdown === true) {
    // The gap between the highest value so far and the curve: forward along the peaks, back along the curve.
    const peaks: number[] = [];
    let peak = -Infinity;
    // A value that is no number is no peak: it would make every peak after it none.
    for (const pt of data) peaks.push((peak = Number.isFinite(pt.value) ? Math.max(peak, pt.value) : peak));
    ctx.fillStyle = options.drawdownColor ?? withAlpha(theme.candleDown, DRAWDOWN_ALPHA);
    ctx.beginPath();
    trace(data, (i) => peaks[i]);
    for (let i = data.length - 1; i >= 0; i--) ctx.lineTo(toX(data[i].time), toY(data[i].value));
    ctx.closePath();
    ctx.fill();
  }

  if (options.fillArea === true) {
    // From the curve to its foot, fading towards it: the plot's bottom, or the value asked for (a drawdown hangs from 0).
    const base = options.fillBase;
    const based = base !== undefined && Number.isFinite(base);
    const foot = based ? Math.min(bottom, Math.max(plot.y, toY(base))) : bottom;
    ctx.fillStyle = fade(ctx, plot.y, bottom, lineColor, AREA_TOP_ALPHA, based ? foot : undefined);
    ctx.beginPath();
    trace(data);
    ctx.lineTo(toX(data[data.length - 1].time), foot);
    ctx.lineTo(toX(data[0].time), foot);
    ctx.closePath();
    ctx.fill();
  }

  // Under the curves, so the curve reads where it crosses one.
  drawLevelLines(ctx, levels, plot, toY, theme);
  drawMarkLines(ctx, marks, plot, toX, theme);

  ctx.lineJoin = 'round';
  if (benchmark && benchmark.length >= 2) {
    ctx.strokeStyle = benchmarkColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    trace(benchmark);
    ctx.stroke();
  }
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = options.lineWidth ?? 1.5;
  ctx.beginPath();
  trace(data);
  ctx.stroke();
  ctx.restore();

  // The levels' names first, at their lines; the bands', the spans' and the marks' keep clear of those before them.
  const taken: NameBox[] = [];
  const levelNames = placeLevelNames(layout.tags, plot, toY, theme, measureText, taken);
  const names = [
    ...placeBandNames(bands, plot, toY, theme, measureText, taken),
    ...placeSpanNames(spans, plot, toX, theme, measureText, taken),
    ...placeMarkNames(marks, plot, toX, theme, measureText, taken),
  ];
  drawNames(ctx, [...names, ...levelNames], theme);
  drawLevelTags(ctx, layout.tags, plot, toY, theme);

  const pt = crosshairPos && equityPointAt(data, layout, crosshairPos.x);
  if (!crosshairPos || !pt) return;
  drawReadLine(ctx, toX(pt.time), plot, theme);
  ctx.save();
  drawDot(ctx, toX(pt.time), toY(pt.value), HOVER_DOT, lineColor, theme.background);
  ctx.restore();

  const format = options.valueFormat ?? numberFormat(options.locale);
  const lines: TooltipLine[] = [{ text: formatTime(pt.time), bold: true }, { ...(options.label ? { label: options.label } : {}), text: format(pt.value), color: lineColor }];
  // The benchmark has times of its own: read at the pointed time, not at the curve's index.
  const at = benchmark ? nearestIndex(benchmark, pt.time) : -1;
  if (benchmark && at >= 0) {
    lines.push({ label: options.benchmarkLabel ?? DEFAULT_BENCHMARK_LABEL, text: format(benchmark[at].value), color: benchmarkColor });
  }
  for (const mark of marks) {
    // By the pointer too: a mark may fall between two points far apart.
    const near = Math.min(Math.abs(toX(mark.time) - toX(pt.time)), Math.abs(toX(mark.time) - crosshairPos.x));
    if (mark.label && near <= MARK_REACH) lines.push({ text: mark.label, color: mark.color ?? theme.textSecondary });
  }
  drawTooltip(ctx, lines, crosshairPos, { x: 0, y: 0, width, height }, theme);
}
