import type { IndicatorValue } from '@tradecanvas/commons';
import type { BarColors, FillGradientOutput, ScriptDeclarations, ScriptOutput, ShiftDeclaration } from './outputs.js';

// How a script's output reads as the chart's values: one point a bar, under keys.

/** What a mark placed by its bar or its pane, a background, is stored as on its bars: any number marks it. */
const MARKED = 1;

export const plotKey = (i: number) => `p${i}`;
export const shapeKey = (i: number) => `s${i}`;
/** An arrow's value; the marks of the bars it is up on and down on are under this key and `u`, `d`. */
export const arrowKey = (i: number) => `w${i}`;
export const arrowMarkKeys = (i: number) => ({ up: `w${i}u`, down: `w${i}d` });
/** A candle's close; its open, high and low are under this key and `o`, `h`, `l`. */
export const candleKey = (i: number) => `k${i}`;
export const candleFields = (i: number) => ({ open: `k${i}o`, high: `k${i}h`, low: `k${i}l` });
/** The fields a candle's wick's and border's colours are under, a bar each: places in the output's palette. */
export const candleInkFields = (i: number) => ({ wickColor: `k${i}w`, borderColor: `k${i}b` });
export const backgroundKey = (i: number) => `bg${i}`;
export const barColorKey = (i: number) => `bc${i}`;
/** The field that holds a bar's colour, by its place in the output's palette. */
export const colorKey = (key: string) => `${key}c`;
/** The field that holds the colour of a marked bar's words, by its place in the output's palette. */
export const textColorKey = (key: string) => `${key}t`;
export const fillColorKey = (i: number) => `f${i}c`;
/** The fields a fill's gradient is under, a bar each: its two values, and the place in the output's palette of the colour at each. */
export const fillGradientKeys = (i: number) => ({ top: `f${i}gt`, bottom: `f${i}gb`, topColor: `f${i}gtc`, bottomColor: `f${i}gbc` });
/** The field that marks the bars a fill kept to its last bars is shaded on. */
export const fillKey = (i: number) => `f${i}`;
export const conditionKey = (i: number) => `a${i}`;

/** Set `key` on `point` to bar `i`'s palette place, when the bar was given a colour. */
function withColor(point: IndicatorValue, key: string, colors: BarColors, i: number): void {
  const color = colors[i];
  if (color > 0) point[key] = color - 1;
}

/** Set a fill's gradient on `point` as bar `i` asked for it, when it did. */
function withGradient(point: IndicatorValue, fill: number, gradient: FillGradientOutput | undefined, i: number): void {
  // A bar that asked has both values and both colours.
  if (!gradient || !Number.isFinite(gradient.top[i])) return;
  const keys = fillGradientKeys(fill);
  point[keys.top] = gradient.top[i];
  point[keys.bottom] = gradient.bottom[i];
  point[keys.topColor] = gradient.topColors[i] - 1;
  point[keys.bottomColor] = gradient.bottomColors[i] - 1;
}

/** The bar whose value is drawn at bar `i`, or -1: none there. */
function sourceAt(shift: ShiftDeclaration, i: number, length: number): number {
  const source = i - (shift.offset ?? 0);
  if (source < 0 || source >= length) return -1;
  return shift.last !== undefined && source < length - shift.last ? -1 : source;
}

/** What is drawn at bar `i`, under its keys, or null for nothing; a bar past the last has what is drawn on from it. */
export function pointAt(output: ScriptOutput, i: number): IndicatorValue | null {
  const { length } = output;
  const point: IndicatorValue = {};
  output.plots.forEach((plot, k) => {
    const from = sourceAt(plot, i, length);
    if (from < 0) return;
    const value = plot.values[from];
    if (!Number.isFinite(value)) return;
    point[plotKey(k)] = value;
    withColor(point, colorKey(plotKey(k)), plot.colors, from);
  });
  output.shapes.forEach((shape, k) => {
    const from = sourceAt(shape, i, length);
    if (from < 0 || shape.on[from] !== 1) return;
    point[shapeKey(k)] = shape.values ? shape.values[from] : MARKED;
    withColor(point, colorKey(shapeKey(k)), shape.colors, from);
    withColor(point, textColorKey(shapeKey(k)), shape.textColors, from);
  });
  output.arrows.forEach((arrow, k) => {
    const from = sourceAt(arrow, i, length);
    const value = from < 0 ? Number.NaN : arrow.values[from];
    // At 0 there is no way to point.
    if (!Number.isFinite(value) || value === 0) return;
    const marks = arrowMarkKeys(k);
    point[arrowKey(k)] = value;
    point[value > 0 ? marks.up : marks.down] = MARKED;
    withColor(point, colorKey(arrowKey(k)), arrow.colors, from);
  });
  output.candles.forEach((candle, k) => {
    const from = sourceAt(candle, i, length);
    // All four were set or none: the close says which.
    if (from < 0 || !Number.isFinite(candle.close[from])) return;
    const fields = candleFields(k);
    point[fields.open] = candle.open[from];
    point[fields.high] = candle.high[from];
    point[fields.low] = candle.low[from];
    point[candleKey(k)] = candle.close[from];
    withColor(point, colorKey(candleKey(k)), candle.colors, from);
    const inks = candleInkFields(k);
    if (candle.wickColors) withColor(point, inks.wickColor, candle.wickColors, from);
    if (candle.borderColors) withColor(point, inks.borderColor, candle.borderColors, from);
  });
  output.backgrounds.forEach((background, k) => {
    const from = sourceAt(background, i, length);
    if (from < 0 || background.colors[from] === 0) return;
    point[backgroundKey(k)] = MARKED;
    withColor(point, colorKey(backgroundKey(k)), background.colors, from);
  });
  output.fills.forEach((fill, k) => {
    // Its colours go where its first plot is drawn, and so do the last bars it is kept to.
    const from = sourceAt(output.plots[fill.between[0]], i, length);
    if (from < 0) return;
    withColor(point, fillColorKey(k), fill.colors, from);
    withGradient(point, k, fill.gradient, from);
    if (fill.last !== undefined && from >= length - fill.last) point[fillKey(k)] = MARKED;
  });
  if (i < length) withBar(point, output, i);
  for (const _ in point) return point;
  return null;
}

/** What only a bar of the chart has: its candle's colour, as moved on or back, and the moments it says. */
function withBar(point: IndicatorValue, output: ScriptOutput, i: number): void {
  output.barColors.forEach((colors, k) => {
    const from = sourceAt(output.barColorShifts[k], i, output.length);
    if (from < 0 || colors[from] === 0) return;
    point[barColorKey(k)] = MARKED;
    withColor(point, colorKey(barColorKey(k)), colors, from);
  });
  // A condition is 1 or 0 on every bar: an alert sees it turn true.
  output.alertConditions.forEach((condition, k) => {
    point[conditionKey(k)] = condition.on[i] === 1 ? 1 : 0;
  });
}

type Shifted = Pick<ScriptDeclarations, 'plots' | 'shapes' | 'arrows' | 'candles' | 'backgrounds' | 'barColorShifts' | 'fills'>;

/** What may be drawn past the last bar: a painted bar is not, there is no candle there. */
const drawnOn = (declared: Shifted): readonly ShiftDeclaration[] => [...declared.plots, ...declared.shapes, ...declared.arrows, ...declared.candles, ...declared.backgrounds];

/** The last bars each fill kept to them is shaded on: counted where its first plot is drawn. */
const fillShifts = (declared: Shifted): ShiftDeclaration[] =>
  declared.fills.flatMap((fill) => (fill.last === undefined ? [] : [{ offset: declared.plots[fill.between[0]].offset ?? 0, last: fill.last }]));

const shifts = (declared: Shifted): readonly ShiftDeclaration[] => [...drawnOn(declared), ...declared.barColorShifts, ...fillShifts(declared)];

/** What is drawn past the last bar, the first a bar after it; undefined when nothing is drawn on. */
export function aheadOf(output: ScriptOutput): (IndicatorValue | null)[] | undefined {
  const most = drawnOn(output).reduce((far, shift) => Math.max(far, shift.offset ?? 0), 0);
  if (most === 0) return undefined;
  return Array.from({ length: most }, (_, k) => pointAt(output, output.length + k));
}

/** How far before a bar run what is drawn may change with it. */
export function reachBack(declared: Shifted): number {
  // The bar before a new one runs again as it closes; one drawn back changes there; the first of the last bars goes.
  return shifts(declared).reduce((far, { offset = 0, last }) => Math.max(far, 1 - offset, last === undefined ? 0 : last + 1 - offset), 1);
}

/** The first bar drawn otherwise once the bars from `from` on were run, `before` bars having been there. */
export function firstChanged(output: ScriptOutput, from: number, before: number): number {
  let first = from;
  for (const { offset = 0, last } of shifts(output)) {
    first = Math.min(first, from + offset);
    // The bars that are among the last no more.
    if (last !== undefined && output.length > before) first = Math.min(first, before - last + offset);
  }
  return Math.max(0, first);
}
