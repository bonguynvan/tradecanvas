/**
 * How strongly a book out of date is drawn: the overlay, the heatmap and the
 * ladder of a book whose feed went quiet, is reconnecting, or missed a change
 * and waits for a snapshot. Faint enough that it does not read as the market
 * now, strong enough that the levels still read.
 */
export const STALE_BOOK_ALPHA = 0.4;
