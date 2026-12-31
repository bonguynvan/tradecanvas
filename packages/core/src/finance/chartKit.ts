import type { Theme } from '@tradecanvas/commons';
import { TC_SERIES_COLORS, alphaOf, contrastRatio, lerpColor } from '@tradecanvas/commons';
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
/** The size of a chart's figures and names, px: an axis, the legend, the card. */
export const LABEL_SIZE = 12;
/** A step under it, for what is written by a mark. */
export const NOTE_SIZE = 11;
const LEGEND_SWATCH = 8;
/** How round a swatch is, px. */
const SWATCH_CORNER = 2;
/** A legend entry's stretch of line, and one long enough for dashes, or two colours, to read as such. */
const LEGEND_LINE = 14;
const LEGEND_LONG_LINE = 22;
const LEGEND_LINE_WIDTH = 2;
const LEGEND_GAP = 6;
const LEGEND_ITEM_GAP = 16;
export const LEGEND_ROW = 20;
/** Between a legend's last row and the plot's first label, over what a chart leaves between its parts, px. */
const LEGEND_FOOT = 2;
const CARD_PAD_X = 10;
const CARD_PAD_Y = 8;
const CARD_LINE = 18;
/** Between a card's names and its figures, at the least, px. */
const CARD_COLUMN_GAP = 16;
/** How far from the pointer the card stands, px. */
const CARD_AWAY = 14;
const CARD_CORNER = 3;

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
  /** What the entry comes to (a share), after its name and in the text's own ink. */
  figure?: string;
}

/** How wide an entry's sample is, before its text. */
const sampleWidth = (item: LegendItem) => {
  if (!item.line) return LEGEND_SWATCH;
  return item.line.dash?.length || (item.line.colors?.length ?? 0) > 1 ? LEGEND_LONG_LINE : LEGEND_LINE;
};

export interface LegendLayout {
  /** Each entry's place; `figureX` is where its figure ends in a column of them, or starts in a row. */
  items: (LegendItem & { x: number; y: number; figureX?: number })[];
  /** One entry a row: the figures end in line. */
  column?: boolean;
  rows: number;
  height: number;
  /** How far its widest row reaches. */
  width: number;
}

/** Legend entries in rows that fit `maxWidth`, from (0, 0); `column`: one entry a row. */
export function layoutLegend(items: readonly LegendItem[], maxWidth: number, measure: Measure, column = false): LegendLayout {
  const placed: LegendLayout['items'] = [];
  let x = 0;
  let row = 0;
  let reach = 0;
  const nameEnd = (item: LegendItem): number => sampleWidth(item) + LEGEND_GAP + measure(item.label, LABEL_SIZE);
  // In a column the figures end in line, clear of the longest name.
  const figures = column ? Math.max(0, ...items.map((item) => (item.figure ? nameEnd(item) + LEGEND_ITEM_GAP + measure(item.figure, LABEL_SIZE) : 0))) : 0;
  for (const item of items) {
    const width = nameEnd(item) + (item.figure ? LEGEND_GAP + measure(item.figure, LABEL_SIZE) : 0);
    if (x > 0 && (column || x + width > maxWidth)) {
      row++;
      x = 0;
    }
    const figureX = column ? Math.min(maxWidth, figures) : x + nameEnd(item) + LEGEND_GAP;
    // In a column too narrow for the longest name, a name is cut before its figure.
    const label = column && item.figure
      ? fitText(item.label, figureX - measure(item.figure, LABEL_SIZE) - LEGEND_GAP * 2 - sampleWidth(item), measure)
      : item.label;
    placed.push({ ...item, label, x, y: row * LEGEND_ROW, ...(item.figure ? { figureX } : {}) });
    reach = Math.max(reach, column && item.figure ? figureX : x + width);
    x += width + LEGEND_ITEM_GAP;
  }
  const rows = items.length === 0 ? 0 : row + 1;
  return { items: placed, rows, width: Math.min(maxWidth, reach), height: rows * LEGEND_ROW + (rows > 0 && !column ? LEGEND_FOOT : 0), ...(column ? { column } : {}) };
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
      drawSwatch(ctx, ox + item.x, cy, item.color);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.textSecondary;
    ctx.fillText(item.label, ox + item.x + sampleWidth(item) + LEGEND_GAP, cy);
    if (item.figure && item.figureX !== undefined) {
      ctx.textAlign = layout.column ? 'right' : 'left';
      ctx.fillStyle = theme.text;
      ctx.fillText(item.figure, ox + item.figureX, cy);
    }
  }
  ctx.restore();
}

/** A square of a colour, its middle at `cy`. */
function drawSwatch(ctx: CanvasRenderingContext2D, x: number, cy: number, color: string): void {
  ctx.fillStyle = color;
  if (typeof ctx.roundRect !== 'function') {
    ctx.fillRect(x, cy - LEGEND_SWATCH / 2, LEGEND_SWATCH, LEGEND_SWATCH);
    return;
  }
  ctx.beginPath();
  ctx.roundRect(x, cy - LEGEND_SWATCH / 2, LEGEND_SWATCH, LEGEND_SWATCH, SWATCH_CORNER);
  ctx.fill();
}

/** An entry's sample as the line it stands for: its colours one after another, dashed where the line is. */
function drawLegendLine(ctx: CanvasRenderingContext2D, item: LegendItem, x: number, y: number): void {
  const colors = item.line?.colors?.length ? item.line.colors : [item.color];
  const part = sampleWidth(item) / colors.length;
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

/** A row of the card: a figure and what it is, or a text alone. */
export interface TooltipLine {
  /** The figure, or the row's whole text when it has no `label`. */
  text: string;
  /** What the figure is: at the card's left, the figure at its right. Empty: a figure in line with the others, with no name. */
  label?: string;
  /** A swatch before the row. */
  color?: string;
  bold?: boolean;
}

/** Whether a colour can be mixed with: read, and with nothing showing through it. */
const mixes = (color: string): boolean => (alphaOf(color) ?? 0) >= 1;

/**
 * An ink `share` of the way from the chart's ground to its text. A ground or
 * a text that can't be mixed (see-through, a name, `hsl()`) would give the
 * ground itself, and a mark nobody sees: the theme's own `instead` is used.
 */
export function groundInk(theme: Theme, share: number, instead: string): string {
  return mixes(theme.background) && mixes(theme.text) ? lerpColor(theme.background, theme.text, share) : instead;
}

/** The card's grounds where the chart's own can't be mixed. */
const PLAIN_CARD = { dark: '#1b1d20', light: '#ffffff' };

/** The card's ground, edge and shadow: a step off the chart's ground, as the widget's menus are. */
function cardLook(theme: Theme): { ground: string; edge: string; shadow: string } {
  // On a ground that can't be read the text says it: light text is for a dark one.
  const plain = !mixes(theme.background);
  const dark = plain ? !readsDark(theme.text) : readsDark(theme.background);
  return {
    ground: plain ? PLAIN_CARD[dark ? 'dark' : 'light'] : dark ? groundInk(theme, 0.055, theme.background) : theme.background,
    edge: groundInk(theme, dark ? 0.2 : 0.18, theme.axisLine),
    shadow: dark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 19, 26, 0.16)',
  };
}

/** Whether a ground is a dark one: nearer black than white. */
function readsDark(color: string): boolean {
  return (contrastRatio(color, '#ffffff') ?? 0) > (contrastRatio(color, '#000000') ?? 0);
}

/** Where a card `w` × `h` goes: beside the pointer on the side with room, inside `bounds`. */
function cardPlace(anchor: { x: number; y: number }, w: number, h: number, bounds: Rect): { x: number; y: number } {
  let x = anchor.x + CARD_AWAY;
  let y = anchor.y + CARD_AWAY;
  if (x + w > bounds.x + bounds.width) x = anchor.x - CARD_AWAY - w;
  if (y + h > bounds.y + bounds.height) y = anchor.y - CARD_AWAY - h;
  return { x: Math.round(Math.max(bounds.x, x)), y: Math.round(Math.max(bounds.y, y)) };
}

/** A card of rows by the pointer, kept inside `bounds`: names at its left, figures at its right. */
export function drawTooltip(
  ctx: CanvasRenderingContext2D,
  lines: readonly TooltipLine[],
  anchor: { x: number; y: number },
  bounds: Rect,
  theme: Theme,
): void {
  if (lines.length === 0) return;
  ctx.save();
  // A row with no colour starts at the card's edge: the heading stands over the swatches, not in from them.
  const inset = (line: TooltipLine): number => (line.color ? LEGEND_SWATCH + LEGEND_GAP : 0);
  const widthOf = (line: TooltipLine): number => {
    ctx.font = fontOf(theme, LABEL_SIZE, line.bold ? '600' : '');
    const figure = ctx.measureText(line.text).width;
    return inset(line) + (line.label === undefined ? figure : ctx.measureText(line.label).width + CARD_COLUMN_GAP + figure);
  };
  const w = Math.ceil(Math.max(...lines.map(widthOf)) + CARD_PAD_X * 2);
  const h = lines.length * CARD_LINE + CARD_PAD_Y * 2 - 2;
  const { x, y } = cardPlace(anchor, w, h, bounds);
  const look = cardLook(theme);
  const trace = (by: number): void => {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x + by, y + by, w - by * 2, h - by * 2, CARD_CORNER);
    else ctx.rect(x + by, y + by, w - by * 2, h - by * 2);
  };
  // The shadow is the ground's alone: under the edge and the text too it would be drawn again and again.
  ctx.save();
  ctx.shadowColor = look.shadow;
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = look.ground;
  trace(0);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = look.edge;
  ctx.lineWidth = 1;
  trace(0.5);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => {
    const cy = y + CARD_PAD_Y - 1 + i * CARD_LINE + CARD_LINE / 2;
    if (line.color) drawSwatch(ctx, x + CARD_PAD_X, cy, line.color);
    ctx.textAlign = 'left';
    ctx.font = fontOf(theme, LABEL_SIZE, line.bold ? '600' : '');
    if (line.label !== undefined) {
      ctx.fillStyle = theme.textSecondary;
      ctx.fillText(line.label, x + CARD_PAD_X + inset(line), cy);
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.text;
      ctx.fillText(line.text, x + w - CARD_PAD_X, cy);
      return;
    }
    ctx.fillStyle = theme.text;
    ctx.fillText(line.text, x + CARD_PAD_X + inset(line), cy);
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

/** How far from the ground towards the text zero's line is, so it is told from the grid. */
const ZERO_INK = 0.3;
export const zeroInk = (theme: Theme): string => groundInk(theme, ZERO_INK, theme.axisLine);

/**
 * The labels of a value scale along one side of the plot, and its grid
 * lines, zero's stronger than the others. `grid` off: the labels alone, for
 * the axis of a chart that is read against the other one.
 */
export function drawValueAxis(
  ctx: CanvasRenderingContext2D,
  plot: Rect,
  scale: NiceScale,
  orientation: 'vertical' | 'horizontal',
  theme: Theme,
  format: (value: number) => string,
  grid = true,
): void {
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE);
  ctx.fillStyle = theme.axisLabel;
  const zero = zeroInk(theme);
  for (const tick of scale.ticks) {
    ctx.strokeStyle = tick === 0 ? zero : theme.grid;
    if (orientation === 'vertical') {
      const y = scaleToPx(scale, tick, plot.y, plot.height, true);
      if (grid) strokeHairline(ctx, plot.x, y, plot.x + plot.width, y);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(format(tick), plot.x - LABEL_GAP, Math.round(y));
    } else {
      const x = scaleToPx(scale, tick, plot.x, plot.width);
      if (grid) strokeHairline(ctx, x, plot.y, x, plot.y + plot.height);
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
  ctx.font = fontOf(theme, NOTE_SIZE);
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
