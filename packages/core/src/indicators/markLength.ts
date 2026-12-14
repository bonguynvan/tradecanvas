import type { IndicatorMarkLength, IndicatorValue } from '@tradecanvas/commons';
import { finite } from './values.js';

/** The lengths an arrow is kept within, px from its tip to its tail. */
const LENGTH_RANGE = [2, 200] as const;
/** The shortest arrow and the longest, px, of a plot that sets neither. */
const DEFAULT_MIN = 5;
const DEFAULT_MAX = 60;

/** The length a mark has at a point, px; none where its bar has no measure. */
export type LengthOf = (val: IndicatorValue) => number | undefined;

const within = (length: number): number => Math.min(LENGTH_RANGE[1], Math.max(LENGTH_RANGE[0], length));

/** A length a plot sets, kept within reason; undefined for one that is no number. */
const set = (length: unknown): number | undefined => (typeof length === 'number' && Number.isFinite(length) ? within(length) : undefined);

/**
 * The shortest and the longest of a plot's arrows. The one it sets wins
 * over the one it leaves out: a most under the usual least brings the least
 * down to it, and of two set the wrong way round the least stands.
 */
function bounds(length: IndicatorMarkLength): { min: number; max: number } {
  const most = set(length.max) ?? DEFAULT_MAX;
  const min = set(length.min) ?? Math.min(DEFAULT_MIN, most);
  return { min, max: Math.max(min, most) };
}

/**
 * How long each of a plot's arrows is among the bars `from` to `to`: its
 * bar's measure against the largest of them, which is `max` long, and no
 * shorter than `min`. The largest is of every bar in view with the field,
 * whichever plot marks it. Undefined for a plot whose marks have no length
 * of their own.
 */
export function lengthsInView(length: IndicatorMarkLength | undefined, series: readonly (IndicatorValue | null)[], from: number, to: number): LengthOf | undefined {
  const field = length?.by;
  if (length === undefined || typeof field !== 'string' || field === '') return undefined;
  const { min, max } = bounds(length);
  let largest = 0;
  for (let i = from; i <= to; i++) {
    const measure = finite(series[i], field);
    if (measure !== undefined && Math.abs(measure) > largest) largest = Math.abs(measure);
  }
  return (val) => {
    const measure = finite(val, field);
    if (measure === undefined) return undefined;
    // With no measure above 0 in view, every arrow is the shortest. Its share of the largest
    // is taken first: a measure near the largest number there is stays a number.
    return largest > 0 ? Math.max(min, (Math.abs(measure) / largest) * max) : min;
  };
}
