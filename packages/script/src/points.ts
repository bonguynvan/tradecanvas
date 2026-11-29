import type { IndicatorValue } from '@tradecanvas/commons';
import type { BarColors, ScriptOutput } from './outputs.js';

// How a script's output reads as the chart's values: one point a bar, under keys.

/** What a mark, a background, is stored as on its bars: any number marks it. */
const MARKED = 1;

export const plotKey = (i: number) => `p${i}`;
export const shapeKey = (i: number) => `s${i}`;
export const backgroundKey = (i: number) => `bg${i}`;
export const barColorKey = (i: number) => `bc${i}`;
/** The field that holds a bar's colour, by its place in the output's palette. */
export const colorKey = (key: string) => `${key}c`;
export const fillColorKey = (i: number) => `f${i}c`;
export const conditionKey = (i: number) => `a${i}`;

/** Set `key` on `point` to bar `i`'s palette place, when the bar was given a colour. */
function withColor(point: IndicatorValue, key: string, colors: BarColors, i: number): void {
  const color = colors[i];
  if (color > 0) point[key] = color - 1;
}

/** Bar `i`'s values under their keys, or null when it has none. */
export function pointAt(output: ScriptOutput, i: number): IndicatorValue | null {
  const point: IndicatorValue = {};
  output.plots.forEach((plot, k) => {
    const value = plot.values[i];
    if (!Number.isFinite(value)) return;
    point[plotKey(k)] = value;
    withColor(point, colorKey(plotKey(k)), plot.colors, i);
  });
  output.shapes.forEach((shape, k) => {
    if (shape.on[i] === 1) point[shapeKey(k)] = MARKED;
  });
  output.backgrounds.forEach((background, k) => {
    if (background.colors[i] === 0) return;
    point[backgroundKey(k)] = MARKED;
    withColor(point, colorKey(backgroundKey(k)), background.colors, i);
  });
  output.fills.forEach((fill, k) => withColor(point, fillColorKey(k), fill.colors, i));
  output.barColors.forEach((colors, k) => {
    if (colors[i] === 0) return;
    point[barColorKey(k)] = MARKED;
    withColor(point, colorKey(barColorKey(k)), colors, i);
  });
  // A condition is 1 or 0 on every bar: an alert sees it turn true.
  output.alertConditions.forEach((condition, k) => {
    point[conditionKey(k)] = condition.on[i] === 1 ? 1 : 0;
  });
  for (const _ in point) return point;
  return null;
}

