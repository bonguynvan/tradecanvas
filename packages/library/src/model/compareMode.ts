import type { PriceScaleMode } from '@tradecanvas/commons';

/** How compare lines are drawn: rebased onto the chart's first bar on screen, or at their own prices. */
export type CompareMode = 'percent' | 'absolute';

/**
 * The way compare lines read on a price scale: rebased on one that reads
 * change (in percent, or indexed to 100), where every line shares a start;
 * at their own prices on one that reads prices (regular or logarithmic),
 * where a rebased line would read as a price the other symbol never had.
 */
export function compareModeForScale(scale: PriceScaleMode): CompareMode {
  return scale === 'percentage' || scale === 'indexedTo100' ? 'percent' : 'absolute';
}
