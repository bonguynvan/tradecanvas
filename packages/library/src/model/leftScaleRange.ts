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

/** How far a drag may stretch the left scale, either way: fifty times its span, or a fiftieth. */
export const LEFT_SCALE_STRETCH_LIMIT = 50;

/** A stretch within its limit; one that is not a number is none (1). */
export function clampLeftStretch(stretch: number): number {
  if (!Number.isFinite(stretch) || stretch <= 0) return 1;
  return Math.min(LEFT_SCALE_STRETCH_LIMIT, Math.max(1 / LEFT_SCALE_STRETCH_LIMIT, stretch));
}

/**
 * The left scale's range as a drag on it left it: `span` grown about its
 * middle by `stretch` (over 1, more prices on the scale and its lines
 * flatter), in log terms on a log scale. A range of nothing under zero
 * stays above zero, as the padding keeps it.
 */
export function stretchSpan(span: PriceSpan, stretch: number, log: boolean): PriceSpan {
  if (stretch === 1) return span;
  if (log && span.min > 0) {
    const low = Math.log(span.min);
    const high = Math.log(span.max);
    const middle = (low + high) / 2;
    const half = ((high - low) / 2) * stretch;
    return { min: Math.exp(middle - half), max: Math.exp(middle + half) };
  }
  const middle = (span.min + span.max) / 2;
  const half = ((span.max - span.min) / 2) * stretch;
  const min = middle - half;
  return { min: span.min >= 0 ? Math.max(0, min) : min, max: middle + half };
}
