import type { Theme } from '@tradecanvas/commons';
import { TC_SERIES_COLORS, withAlpha } from '@tradecanvas/commons';
import { toPixel } from '../charts/pixelGrid.js';

/** How wide `text` is at a font size, px (the canvas's measureText, or a stand-in in tests). */
export type Measure = (text: string, size?: number) => number;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NiceScale {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

/** How strongly a line's colour fills the area under it. */
export const AREA_FILL_ALPHA = 0.25;
/**
 * The room the finance charts leave, px, on the even ladder the widget is
 * spaced by (4, 6, 8, 12): between the chart's edge and what it draws,
 * between an axis and its labels, between a plot and the labels under it,
 * and the height those labels take.
 */
export const CHART_PAD = 12;
export const AXIS_GAP = 8;
export const LABEL_GAP = 6;
export const BOTTOM_LABELS = 20;
/** Room for a label's text around it, px. */
export const LABEL_SIZE = 11;
const LEGEND_SWATCH = 10;
/** A legend entry's stretch of line: long enough for dashes to read as dashes. */
const LEGEND_LINE = 22;
const LEGEND_LINE_WIDTH = 2;
const LEGEND_GAP = 6;
const LEGEND_ITEM_GAP = 16;
const LEGEND_ROW = 18;
const TOOLTIP_PAD = 8;
const TOOLTIP_LINE = 16;

const MAX_DECIMALS = 15;
const UNIT_SCALE: NiceScale = { min: 0, max: 1, step: 0.2, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] };

/** Decimals in a step, for printing ticks without float dust. */
function stepDecimals(step: number): number {
  for (let d = 0; d <= MAX_DECIMALS; d++) {
    const scaled = step * 10 ** d;
    const whole = Math.round(scaled);
    // Relative slack: a step of 1e-13 is not "0 at 0 decimals".
    if (whole !== 0 && Math.abs(whole - scaled) < 1e-9 * Math.abs(scaled)) return d;
  }
  return MAX_DECIMALS;
}

const clean = (value: number, decimals: number) => {
  const v = Number(value.toFixed(decimals));
  return v === 0 ? 0 : v;
};

/** More steps than a scale of a few ticks ever has: past it the range was too narrow for its values. */
const MAX_STEPS = 64;
/** The room given either side of values too near each other to scale, of the larger of them. */
const NO_RANGE_ROOM = 0.05;

/**
 * A scale over `min`–`max` in whole steps of 1, 2, 2.5 or 5 times a power
 * of ten, about `maxTicks` of them; a range of one value, or of values too
 * near each other to be told apart, is opened up around them. `widened` is
 * its own: the range was opened once already.
 */
export function niceScale(min: number, max: number, maxTicks = 5, widened = false): NiceScale {
  let lo = Math.min(min, max);
  let hi = Math.max(min, max);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    lo = 0;
    hi = 1;
  }
  if (lo === hi) {
    const span = Math.abs(lo) || 1;
    lo -= span / 2;
    hi += span / 2;
  }
  // Halves first, so a range near the largest numbers doesn't overflow.
  const raw = ((hi / 2 - lo / 2) / Math.max(1, maxTicks)) * 2;
  if (!Number.isFinite(raw) || raw <= 0) return UNIT_SCALE;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / magnitude;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = nice * magnitude;
  if (!Number.isFinite(step) || step <= 0) return UNIT_SCALE;
  const decimals = stepDecimals(step);
  const first = Math.floor(lo / step + 1e-9);
  const last = Math.ceil(hi / step - 1e-9);
  // A range narrower than its values can be told apart in (100,000 and the next number after it): a step that
  // adds nothing to them, or a count of steps past what a number counts exactly, and the loop below never ends.
  // Such a range is no range: the values are drawn as one, with room either side.
  if (!widened && (lo + step === lo || hi - step === hi || !Number.isSafeInteger(first) || !Number.isSafeInteger(last) || last - first > MAX_STEPS)) {
    const room = (Math.abs(lo) > Math.abs(hi) ? Math.abs(lo) : Math.abs(hi)) * NO_RANGE_ROOM || 1;
    return niceScale(lo - room, hi + room, maxTicks, true);
  }
  if (last - first > MAX_STEPS) return UNIT_SCALE;
  const ticks: number[] = [];
  for (let k = first; k <= last; k++) ticks.push(clean(k * step, decimals));
  if (ticks.length < 2 || !ticks.every(Number.isFinite)) return UNIT_SCALE;
  return { min: ticks[0], max: ticks[ticks.length - 1], step: clean(step, decimals), ticks };
}

/**
 * How far `value` is from `min` to `max`: 0 at `min`, 1 at `max`. By halves
 * where the two are further apart than the largest number, so that values
 * at both ends of what a number can hold still have a place between them.
 */
export function shareBetween(value: number, min: number, max: number): number {
  const span = max - min;
  return Number.isFinite(span) ? (value - min) / span : (value / 2 - min / 2) / (max / 2 - min / 2);
}

/** Where `value` falls along a span of pixels, `start` at the scale's min (or max when `inverted`). */
export function scaleToPx(scale: NiceScale, value: number, start: number, length: number, inverted = false): number {
  const t = scale.max === scale.min ? 0.5 : (value - scale.min) / (scale.max - scale.min);
  return inverted ? start + length * (1 - t) : start + length * t;
}

/** An `Intl` format made once for a locale and its options: a chart asks for the same few every frame. */
function cached<F>(make: (locale: string | undefined) => F): (locale?: string) => F {
  const made = new Map<string, F>();
  return (locale) => {
    const key = locale ?? '';
    let format = made.get(key);
    if (!format) {
      // A tag the browser can't read falls back to its own language instead of throwing in a frame.
      try {
        format = make(locale);
      } catch {
        format = make(undefined);
      }
      made.set(key, format);
    }
    return format;
  };
}

const plainFor = cached((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }));
const compactFor = cached((locale) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }));
const percentFor = cached((locale) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }));

/** Numbers as people read them in `locale` (the browser's when none): 1,234.5, and 12.3K past ten thousand. */
export function numberFormat(locale?: string): (value: number) => string {
  const plain = plainFor(locale);
  const compact = compactFor(locale);
  return (value) => (Math.abs(value) >= 10_000 ? compact.format(value) : plain.format(value));
}

/** A share as a percentage in `locale`: 0.123 as 12.3%. */
export function percentFormat(locale?: string): (share: number) => string {
  const percent = percentFor(locale);
  return (share) => percent.format(share);
}

/**
 * A date or a time in `locale`, by `Intl.DateTimeFormat`'s options; a tag it can't read falls back to the browser's.
 * A time no date can be (past ±8.64e15 ms, or not a number) reads as nothing, instead of throwing mid-frame.
 */
export function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions): (ts: number) => string {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat(locale, options);
  } catch {
    format = new Intl.DateTimeFormat(undefined, options);
  }
  return (ts) => {
    const date = new Date(ts);
    return Number.isNaN(date.getTime()) ? '' : format.format(date);
  };
}

/** A number with exactly `decimals` decimals in `locale`. */
export function fixedFormat(locale: string | undefined, decimals: number): (value: number) => string {
  let format: Intl.NumberFormat;
  try {
    format = new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  } catch {
    format = new Intl.NumberFormat(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
  return (value) => format.format(value);
}

/** Numbers as people read them, in the browser's language: 1,234.5, and 12.3K past ten thousand. */
export function defaultFormat(value: number): string {
  return numberFormat()(value);
}

/**
 * How a scale's ticks read: as many decimals as its step needs, and 20K or
 * 1.5M when that keeps every tick apart.
 */
export function axisFormat(scale: NiceScale, locale?: string): (value: number) => string {
  const big = Math.max(Math.abs(scale.min), Math.abs(scale.max)) >= 10_000;
  if (big && scale.step % 1000 === 0) {
    const short = shortFor(locale);
    const labels = scale.ticks.map((t) => short.format(t));
    if (new Set(labels).size === labels.length) return (value) => short.format(value);
  }
  return fixedFormat(locale, stepDecimals(scale.step));
}

/** How a value reads between a scale's ticks, by how many decimals its steps have. */
const readoutFor = Array.from({ length: MAX_DECIMALS + 1 }, (_, decimals) => cached((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: decimals })));

/**
 * A value read between a scale's ticks: up to two more decimals than its
 * steps have, so a price of 0.0431 on steps of 0.01 is not written 0.04.
 */
export function readoutFormat(scale: NiceScale, locale?: string): (value: number) => string {
  const format = readoutFor[Math.min(MAX_DECIMALS, stepDecimals(scale.step) + 2)](locale);
  return (value) => format.format(value);
}

const shortFor = cached((locale) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 2 }));

/** A series' colour: its own, else the palette's in turn. */
export function seriesColor(index: number, color?: string): string {
  return color ?? TC_SERIES_COLORS[index % TC_SERIES_COLORS.length];
}

export function fontOf(theme: Theme, size: number, weight = ''): string {
  return `${weight ? `${weight} ` : ''}${size}px ${theme.font.family}`;
}

/** A Measure from a canvas, in the theme's font. */
export function canvasMeasure(ctx: CanvasRenderingContext2D, theme: Theme): Measure {
  return (text, size = LABEL_SIZE) => {
    ctx.font = fontOf(theme, size);
    return ctx.measureText(text).width;
  };
}

export interface LegendItem {
  label: string;
  color: string;
  /**
   * Shown as a stretch of line in place of a square, where a square's
   * colour would not say which line is meant: the colours along it, in
   * equal parts (the entry's own without any), and its dashes.
   */
  line?: { colors?: readonly string[]; dash?: readonly number[] };
}

/** How wide an entry's sample is, before its text. */
const sampleWidth = (item: LegendItem) => (item.line ? LEGEND_LINE : LEGEND_SWATCH);

export interface LegendLayout {
  items: (LegendItem & { x: number; y: number })[];
  rows: number;
  height: number;
}

/** Legend entries in rows that fit `maxWidth`, from (0, 0); `column`: one entry a row. */
export function layoutLegend(items: readonly LegendItem[], maxWidth: number, measure: Measure, column = false): LegendLayout {
  const placed: LegendLayout['items'] = [];
  let x = 0;
  let row = 0;
  for (const item of items) {
    const width = sampleWidth(item) + LEGEND_GAP + measure(item.label, LABEL_SIZE);
    if (x > 0 && (column || x + width > maxWidth)) {
      row++;
      x = 0;
    }
    placed.push({ ...item, x, y: row * LEGEND_ROW });
    x += width + LEGEND_ITEM_GAP;
  }
  const rows = items.length === 0 ? 0 : row + 1;
  return { items: placed, rows, height: rows * LEGEND_ROW };
}

export function drawLegend(ctx: CanvasRenderingContext2D, layout: LegendLayout, ox: number, oy: number, theme: Theme): void {
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (const item of layout.items) {
    const cy = oy + item.y + LEGEND_ROW / 2;
    if (item.line) drawLegendLine(ctx, item, ox + item.x, cy);
    else {
      ctx.fillStyle = item.color;
      ctx.fillRect(ox + item.x, cy - LEGEND_SWATCH / 2, LEGEND_SWATCH, LEGEND_SWATCH);
    }
    ctx.fillStyle = theme.textSecondary;
    ctx.fillText(item.label, ox + item.x + sampleWidth(item) + LEGEND_GAP, cy);
  }
  ctx.restore();
}

/** An entry's sample as the line it stands for: its colours one after another, dashed where the line is. */
function drawLegendLine(ctx: CanvasRenderingContext2D, item: LegendItem, x: number, y: number): void {
  const colors = item.line?.colors?.length ? item.line.colors : [item.color];
  const part = LEGEND_LINE / colors.length;
  ctx.save();
  ctx.lineWidth = LEGEND_LINE_WIDTH;
  ctx.setLineDash([...(item.line?.dash ?? [])]);
  colors.forEach((color, i) => {
    ctx.beginPath();
    ctx.moveTo(x + part * i, y);
    ctx.lineTo(x + part * (i + 1), y);
    ctx.strokeStyle = color;
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.restore();
}

export interface TooltipLine {
  text: string;
  /** A swatch before the text. */
  color?: string;
  bold?: boolean;
}

/** A box of lines by the pointer, kept inside `bounds`. */
export function drawTooltip(
  ctx: CanvasRenderingContext2D,
  lines: readonly TooltipLine[],
  anchor: { x: number; y: number },
  bounds: Rect,
  theme: Theme,
): void {
  if (lines.length === 0) return;
  ctx.save();
  const swatch = lines.some((l) => l.color) ? LEGEND_SWATCH + LEGEND_GAP : 0;
  let width = 0;
  for (const line of lines) {
    ctx.font = fontOf(theme, LABEL_SIZE, line.bold ? '600' : '');
    width = Math.max(width, ctx.measureText(line.text).width);
  }
  const w = width + swatch + TOOLTIP_PAD * 2;
  const h = lines.length * TOOLTIP_LINE + TOOLTIP_PAD * 2 - 4;
  let x = anchor.x + 14;
  let y = anchor.y + 14;
  if (x + w > bounds.x + bounds.width) x = anchor.x - 14 - w;
  if (y + h > bounds.y + bounds.height) y = anchor.y - 14 - h;
  x = Math.max(bounds.x, x);
  y = Math.max(bounds.y, y);
  ctx.fillStyle = withAlpha(theme.axisLabelBackground, 0.94);
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, 6);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  lines.forEach((line, i) => {
    const cy = y + TOOLTIP_PAD + i * TOOLTIP_LINE + TOOLTIP_LINE / 2 - 2;
    if (line.color) {
      ctx.fillStyle = line.color;
      ctx.fillRect(x + TOOLTIP_PAD, cy - 4, 8, 8);
    }
    ctx.font = fontOf(theme, LABEL_SIZE, line.bold ? '600' : '');
    ctx.fillStyle = line.bold ? theme.text : theme.textSecondary;
    ctx.fillText(line.text, x + TOOLTIP_PAD + swatch, cy);
  });
  ctx.restore();
}

/** Where a one-pixel line goes to fall on whole device pixels, in the canvas's own units. */
export interface Hairline {
  /** The x of a vertical line through `v`. */
  x(v: number): number;
  /** The y of a horizontal line through `v`. */
  y(v: number): number;
  /** The line's width: one CSS pixel, held to whole device pixels. */
  width: number;
}

/**
 * Hairlines for the canvas as it is scaled now. A line one pixel wide drawn
 * at a fraction of a device pixel spreads over two at half strength; at a
 * ratio like 1.25 or 1.5 that is every line placed by rounding CSS pixels.
 * A canvas whose transform can't be read (a test stand-in) is taken as 1:1.
 */
export function hairline(ctx: CanvasRenderingContext2D): Hairline {
  const m = typeof ctx.getTransform === 'function' ? ctx.getTransform() : undefined;
  const a = m && Number.isFinite(m.a) && m.a > 0 ? m.a : 1;
  const d = m && Number.isFinite(m.d) && m.d > 0 ? m.d : 1;
  const e = m && Number.isFinite(m.e) ? m.e : 0;
  const f = m && Number.isFinite(m.f) ? m.f : 0;
  const px = Math.max(1, Math.floor(a));
  return {
    x: (v) => (toPixel(v * a + e - px / 2) + px / 2 - e) / a,
    y: (v) => (toPixel(v * d + f - px / 2) + px / 2 - f) / d,
    width: px / a,
  };
}

/** A straight one-pixel line from (x1, y1) to (x2, y2), level or upright, on whole device pixels. */
export function strokeHairline(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  const line = hairline(ctx);
  ctx.lineWidth = line.width;
  ctx.beginPath();
  if (y1 === y2) {
    const y = line.y(y1);
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
  } else {
    const x = line.x(x1);
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
  }
  ctx.stroke();
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Steps a time axis may take up to a fortnight: the round ones of a clock and a week. */
const TIME_STEPS = [MINUTE, 5 * MINUTE, 15 * MINUTE, 30 * MINUTE, HOUR, 2 * HOUR, 4 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY, 14 * DAY];
/** Past a fortnight a step is whole months of the calendar: one, a quarter, a year, a decade. */
const MONTH_STEPS = [1, 2, 3, 6, 12, 24, 60, 120];
const MEAN_MONTH = 30.44 * DAY;

/**
 * Up to `maxTicks` times between `min` and `max` (ms), a round step apart
 * and on that step's own marks: whole hours, whole days, the first of a
 * month (all UTC), not multiples of whatever the range divides into.
 */
export function timeTicks(min: number, max: number, maxTicks: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [];
  const want = (max - min) / Math.max(1, maxTicks);
  const step = TIME_STEPS.find((s) => s >= want);
  const ticks: number[] = [];
  if (step !== undefined) {
    for (let at = Math.ceil(min / step) * step; at <= max; at += step) ticks.push(at);
    return ticks;
  }
  // Months have no one length: counted on the calendar, from the year's start.
  const months = MONTH_STEPS.find((m) => m * MEAN_MONTH >= want) ?? Math.ceil(want / (12 * MEAN_MONTH)) * 12;
  const first = new Date(min);
  let index = first.getUTCFullYear() * 12 + first.getUTCMonth();
  index = Math.ceil(index / months) * months;
  for (let guard = 0; guard <= maxTicks + 2; guard++, index += months) {
    const at = Date.UTC(Math.floor(index / 12), index % 12, 1);
    if (at < min) continue;
    if (at > max) break;
    ticks.push(at);
  }
  return ticks;
}

/** The decimals it takes to write every one of `values` in full, up to `cap`. */
export function decimalsFor(values: Iterable<number>, cap = 8): number {
  let decimals = 0;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    while (decimals < cap && Math.abs(v * 10 ** decimals - Math.round(v * 10 ** decimals)) > 1e-9 * Math.max(1, Math.abs(v * 10 ** decimals))) decimals++;
  }
  return decimals;
}

/** Grid lines and labels of a value scale along one side of the plot. */
export function drawValueAxis(
  ctx: CanvasRenderingContext2D,
  plot: Rect,
  scale: NiceScale,
  orientation: 'vertical' | 'horizontal',
  theme: Theme,
  format: (value: number) => string,
): void {
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE);
  ctx.fillStyle = theme.axisLabel;
  ctx.strokeStyle = theme.grid;
  for (const tick of scale.ticks) {
    if (orientation === 'vertical') {
      const y = scaleToPx(scale, tick, plot.y, plot.height, true);
      strokeHairline(ctx, plot.x, y, plot.x + plot.width, y);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(format(tick), plot.x - LABEL_GAP, Math.round(y));
    } else {
      const x = scaleToPx(scale, tick, plot.x, plot.width);
      strokeHairline(ctx, x, plot.y, x, plot.y + plot.height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(format(tick), Math.round(x), plot.y + plot.height + LABEL_GAP);
    }
  }
  ctx.restore();
}

/** `text` cut with an ellipsis to fit `width`. */
export function fitText(text: string, width: number, measure: Measure, size = LABEL_SIZE): string {
  if (measure(text, size) <= width) return text;
  let cut = text;
  while (cut.length > 1 && measure(`${cut}…`, size) > width) cut = cut.slice(0, -1);
  return cut.length > 1 ? `${cut}…` : '';
}

/**
 * The lowest and the highest of `values`, by a loop: spread into `Math.min`
 * they run out of stack past a hundred thousand or so. Null with none.
 */
export function extent(values: Iterable<number>): { min: number; max: number } | null {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return min <= max ? { min, max } : null;
}

/** A line down the plot at `x` (px), with `text` over the plot. */
export interface TopMark {
  x: number;
  text: string;
  color: string;
}

/** No more rows of texts than this go into a plot: a mark past them keeps its line and loses its text. */
const MAX_MARK_ROWS = 3;
/** The room the texts of drawTopMarks take over a plot, px. */
export const TOP_MARK_ROOM = 16;

/**
 * Dashed lines down the plot, each with its text over it: a price now, a
 * breakeven, a strike at the money. A text that would run into one already
 * written goes a row lower, inside the plot, three rows at most.
 */
export function drawTopMarks(ctx: CanvasRenderingContext2D, plot: Rect, marks: readonly TopMark[], theme: Theme): void {
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE - 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 1;
  const taken: { from: number; to: number; row: number }[] = [];
  for (const mark of marks) {
    const x = Math.round(mark.x) + 0.5;
    ctx.strokeStyle = mark.color;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x, plot.y);
    ctx.lineTo(x, plot.y + plot.height);
    ctx.stroke();
    ctx.setLineDash([]);
    const half = ctx.measureText(mark.text).width / 2 + 4;
    let row = 0;
    while (row < MAX_MARK_ROWS && taken.some((t) => t.row === row && x - half < t.to && x + half > t.from)) row++;
    if (row === MAX_MARK_ROWS) continue;
    taken.push({ from: x - half, to: x + half, row });
    const baseline = plot.y - 3 + row * (LABEL_SIZE + 3);
    if (row > 0) {
      // Inside the plot the text lies on its own line: a ground of its own keeps it readable.
      ctx.fillStyle = theme.background;
      ctx.fillRect(x - half + 2, baseline - LABEL_SIZE, half * 2 - 4, LABEL_SIZE + 1);
    }
    ctx.fillStyle = mark.color;
    ctx.fillText(mark.text, x, baseline);
  }
  ctx.restore();
}
