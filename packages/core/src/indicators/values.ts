import type { IndicatorValue } from '@tradecanvas/commons';

/** A point's value under `key`, when it has one that is a number. */
export function finite(val: IndicatorValue | null | undefined, key: string): number | undefined {
  const v = val?.[key];
  return v !== undefined && Number.isFinite(v) ? v : undefined;
}
