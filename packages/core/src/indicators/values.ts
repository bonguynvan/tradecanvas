import type { IndicatorValue } from '@tradecanvas/commons';

/** Whether `index` is a place in a list of `count`. */
export const isIndex = (index: number | undefined, count: number): index is number =>
  index !== undefined && Number.isInteger(index) && index >= 0 && index < count;

/** A point's value under `key`, when it has one that is a number. */
export function finite(val: IndicatorValue | null | undefined, key: string): number | undefined {
  const v = val?.[key];
  return v !== undefined && Number.isFinite(v) ? v : undefined;
}
