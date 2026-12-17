/** A price range, low to high. */
export interface PriceSpan {
  min: number;
  max: number;
}

/** Room above and below what the left scale is fit to, as a share of its span. */
export const LEFT_SCALE_PADDING = 0.08;

/** Both ranges as one, either of them missing. */
export function joinSpans(a: PriceSpan | null, b: PriceSpan | null): PriceSpan | null {
  if (!a) return b;
  if (!b) return a;
  return { min: Math.min(a.min, b.min), max: Math.max(a.max, b.max) };
}

/**
 * The left scale's range for what is on it: `span` with room above and
 * below. On a log scale the room is taken in log terms, so it is the same
 * on screen at both ends. A range of nothing under zero gets no room under
 * zero: prices never go there, and a label of one would be read as one.
 */
export function padLeftSpan(span: PriceSpan, log: boolean): PriceSpan {
  if (log && span.min > 0) {
    const low = Math.log(span.min);
    const high = Math.log(span.max);
    const room = (high - low || Math.abs(high) || 1) * LEFT_SCALE_PADDING;
    return { min: Math.exp(low - room), max: Math.exp(high + room) };
  }
  const room = (span.max - span.min || Math.abs(span.max) || 1) * LEFT_SCALE_PADDING;
  const min = span.min - room;
  return { min: span.min >= 0 ? Math.max(0, min) : min, max: span.max + room };
}
