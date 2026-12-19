// The decimals a price is written with when nothing sets them: read from the prices themselves,
// as a feed sends them. The watchlist reads its rows' this way, the account panel another symbol's.

/** How far from a whole a price scaled by its decimals may be, and the float's error per unit of it. */
const DECIMALS_TOLERANCE = 1e-6;
const FLOAT_SLACK = 4 * Number.EPSILON;
/** The fewest decimals a price of 1 or more is written with, read from its feed. */
export const FEED_MIN_DECIMALS = 2;
/** The most decimals a price is read with from its feed; one with more is a value worked out, not a price. */
const MAX_FEED_DECIMALS = 8;

/** How many decimals `v` is written with (60.21 has 2), or null past `MAX_FEED_DECIMALS`. */
export function decimalsOf(v: number): number | null {
  for (let d = 0; d <= MAX_FEED_DECIMALS; d++) {
    const scaled = v * 10 ** d;
    // A price that is not nothing is not written as nothing: 0.0000004 has seven decimals, not none.
    if (v !== 0 && Math.round(scaled) === 0) continue;
    // Within a millionth of a whole, or of the float's own error where that is more (a price in the billions).
    if (Math.abs(scaled - Math.round(scaled)) <= Math.max(DECIMALS_TOLERANCE, Math.abs(scaled) * FLOAT_SLACK)) return d;
  }
  return null;
}

/**
 * The decimals a symbol's prices are written with, read from them: the most any has, two at the
 * least where one is 1 or more (50.00 beside 60.21). A price worked out (0.1 + 0.2) tells nothing.
 * Undefined when none tells.
 */
export function decimalsOfPrices(prices: Iterable<number>): number | undefined {
  let most: number | undefined;
  let large = false;
  for (const price of prices) {
    if (!Number.isFinite(price)) continue;
    const d = decimalsOf(price);
    if (d === null) continue;
    most = Math.max(most ?? 0, d);
    if (Math.abs(price) >= 1) large = true;
  }
  return most === undefined ? undefined : large ? Math.max(most, FEED_MIN_DECIMALS) : most;
}
