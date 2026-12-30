import type { DataSeries } from '@tradecanvas/commons';

/** Whether bar `index` rose from its own open: level with it is up. No bar there has not risen. */
export function risesFromOpen(data: DataSeries, index: number): boolean {
  const bar = data[index];
  return bar !== undefined && bar.close >= bar.open;
}

/**
 * Whether bar `index` rose from the close before it, level with it being up.
 * `first` says how the first bar, with no close before it, is drawn: from its
 * own open, or up whatever it did.
 */
export function risesFromCloseBefore(data: DataSeries, index: number, first: 'open' | 'up'): boolean {
  const bar = data[index];
  if (bar === undefined) return false;
  if (index > 0) return bar.close >= data[index - 1].close;
  return first === 'up' || bar.close >= bar.open;
}
