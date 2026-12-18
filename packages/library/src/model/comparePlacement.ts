import type { PriceSpan } from './leftScaleRange.js';

/**
 * Where compare lines at their own prices are read: `'auto'` each on the
 * price scale when its prices are near the bars', on the left scale when
 * they are not; `'left'` all on the left scale; `'right'` all on the price
 * scale. See `Chart.setCompareScale`.
 */
export type CompareScale = 'auto' | 'left' | 'right';

/**
 * A line joins the price scale when, on one scale fit to it and the bars,
 * the bars would keep at least this share of its height: one market on two
 * exchanges does, a symbol at 1,600 beside one at 45,000 does not.
 */
export const SHARE_JOIN = 0.4;

/**
 * A line on the price scale leaves it below this share. Between the two it
 * stays where it was, so a scroll that only brushes the threshold does not
 * throw the line from scale to scale.
 */
export const SHARE_LEAVE = 0.25;

/** A compare line's prices on screen, by its id; null when it has no point there. */
export interface LineSpan {
  id: string;
  span: PriceSpan | null;
}

/**
 * The share of one scale fit to the bars and a line that the bars would
 * keep: 1 when the line is within their prices, 0 for a line far from them.
 * Only the bars are weighed: a quiet line within their prices stays the
 * flat line it is beside them, which on a scale of its own would be
 * stretched to the plot's height and read as a busy one. Bars that are flat
 * (one price on screen) are weighed by the line instead, as they have no
 * height to keep. On a log scale the shares are taken in log terms, as the
 * scale draws them.
 */
export function sharedFill(bars: PriceSpan, line: PriceSpan, log = false): number {
  const [b, l] = log && bars.min > 0 && line.min > 0 ? [logSpan(bars), logSpan(line)] : [bars, line];
  const union = Math.max(b.max, l.max) - Math.min(b.min, l.min);
  if (!(union > 0)) return 1;
  const height = b.max > b.min ? b.max - b.min : l.max - l.min;
  return height / union;
}

function logSpan(s: PriceSpan): PriceSpan {
  return { min: Math.log(s.min), max: Math.log(s.max) };
}

/**
 * Which compare lines are read on the left scale, frame by frame. Under
 * `'auto'` it remembers where each line was, for the threshold's two sides
 * (`SHARE_JOIN`, `SHARE_LEAVE`); a line not seen yet starts on the left.
 */
export class ComparePlacement {
  private shared = new Map<string, boolean>();

  /** A copy that remembers what this one does, to place lines on another plot (a picture's) and leave this one as it was. */
  clone(): ComparePlacement {
    const copy = new ComparePlacement();
    copy.shared = new Map(this.shared);
    return copy;
  }

  /** Forget where every line was: placed again, each is weighed afresh. */
  forget(): void {
    this.shared = new Map();
  }

  /**
   * The ids of `lines` read on the left scale, under `scale`, beside the
   * bars' prices on screen (`bars`, null with none). A line with no point on
   * screen, or with no bars to weigh it against, stays where it was.
   */
  place(scale: CompareScale, bars: PriceSpan | null, lines: readonly LineSpan[], log = false): string[] {
    if (scale !== 'auto') return scale === 'left' ? lines.map((line) => line.id) : [];
    const next = new Map<string, boolean>();
    for (const { id, span } of lines) {
      const was = this.shared.get(id) ?? false;
      next.set(id, bars && span ? sharedFill(bars, span, log) >= (was ? SHARE_LEAVE : SHARE_JOIN) : was);
    }
    // Lines taken off are forgotten: added again, they are weighed afresh.
    this.shared = next;
    return lines.filter((line) => !next.get(line.id)).map((line) => line.id);
  }
}
