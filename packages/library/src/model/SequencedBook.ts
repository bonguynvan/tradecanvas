import type { BookDelta, BookSnapshot, DepthData, DepthLevel } from '@tradecanvas/commons';

/**
 * What became of a delta: put in the book, one the book already has, one after a gap
 * (held for the next snapshot), one held while a snapshot is awaited, or one refused
 * (no number, or another symbol's).
 */
export type BookStep = 'applied' | 'old' | 'gap' | 'waiting' | 'refused';

/** A gap found: the number of the book's last change, and the delta that did not follow it. */
export interface BookGap {
  seq: number;
  delta: BookDelta;
}

/**
 * How many deltas are held while a snapshot is awaited: at a busy market's
 * hundred a second, ten seconds of them, more than a snapshot takes to fetch.
 */
export const BOOK_DELTAS_HELD = 1000;

/** A level that can be in a book: a price above 0 and a size of 0 or more, both numbers. */
const isLevel = (level: DepthLevel | undefined): level is DepthLevel =>
  !!level && Number.isFinite(level.price) && level.price > 0 && Number.isFinite(level.volume) && level.volume >= 0;

/**
 * The order book of a feed that sends it whole once (a snapshot), then the
 * changes to it (deltas), each numbered.
 *
 * - A delta is put in the book only when it follows the book's last change:
 *   by the change it names (`prevSeq`), or by holding the book's next number
 *   (`firstSeq`…`seq`). One the book already has is dropped.
 * - One that comes after a gap is not put in: the book could be wrong from
 *   there on. It keeps the book it had and waits for a snapshot.
 * - While it waits, the deltas are held (the latest `BOOK_DELTAS_HELD`): a
 *   snapshot is fetched while the stream runs, so it is older than deltas
 *   already come. Once it comes, the held deltas it has are dropped and the
 *   rest put in, as Binance asks; a gap among them means the snapshot is older
 *   than the oldest held, and the book waits again.
 * - The book is given best first on each side (`depth()`), made once for
 *   every change however often it is asked for.
 */
export class SequencedBook {
  private readonly bids = new Map<number, number>();
  private readonly asks = new Map<number, number>();
  private seq: number | null = null;
  private waiting = true;
  private made: DepthData | null = null;
  private held: BookDelta[] = [];
  private gap: BookGap | null = null;

  /** Take the whole book; false for one with no number, which leaves the book as it was. */
  snapshot(snapshot: BookSnapshot): boolean {
    if (!Number.isFinite(snapshot.seq)) return false;
    this.bids.clear();
    this.asks.clear();
    putLevels(this.bids, snapshot.bids);
    putLevels(this.asks, snapshot.asks);
    this.seq = snapshot.seq;
    this.waiting = false;
    this.made = null;
    this.putHeld();
    return true;
  }

  /** Put a delta in the book, if it follows it; one that cannot be yet is held for the next snapshot. */
  delta(delta: BookDelta): BookStep {
    if (!Number.isFinite(delta.seq)) return 'refused';
    if (this.waiting) {
      this.hold(delta);
      return 'waiting';
    }
    const step = this.put(delta);
    if (step === 'gap') this.hold(delta);
    return step;
  }

  /** The gap found last, once: by a delta, or among those held as a snapshot came. */
  takeGap(): BookGap | null {
    const gap = this.gap;
    this.gap = null;
    return gap;
  }

  /** The book best first on each side; null before the first snapshot. The same object until it changes. */
  depth(): DepthData | null {
    if (this.seq === null) return null;
    this.made ??= {
      bids: sortedLevels(this.bids, (a, b) => b - a),
      asks: sortedLevels(this.asks, (a, b) => a - b),
    };
    return this.made;
  }

  /** Whether deltas are dropped until a snapshot comes: before the first, and after a gap. */
  isWaiting(): boolean {
    return this.waiting;
  }

  /** The number of the book's last change; null before the first snapshot. */
  getSeq(): number | null {
    return this.seq;
  }

  /** Forget the book and the deltas held: it waits for a snapshot again. */
  clear(): void {
    this.bids.clear();
    this.asks.clear();
    this.seq = null;
    this.waiting = true;
    this.made = null;
    this.held = [];
    this.gap = null;
  }

  private put(delta: BookDelta): 'applied' | 'old' | 'gap' {
    const seq = this.seq!;
    const step = delta.prevSeq !== undefined ? byPrevious(delta.prevSeq, delta.seq, seq) : byRange(delta, seq);
    if (step === 'gap') {
      this.waiting = true;
      this.gap = { seq, delta };
    }
    if (step !== 'applied') return step;
    putLevels(this.bids, delta.bids);
    putLevels(this.asks, delta.asks);
    this.seq = delta.seq;
    this.made = null;
    return 'applied';
  }

  /** The held deltas after a snapshot: those it has dropped, the rest put in, until a gap, from which they are held again. */
  private putHeld(): void {
    const held = this.held.length > BOOK_DELTAS_HELD ? this.held.slice(-BOOK_DELTAS_HELD) : this.held;
    this.held = [];
    for (let i = 0; i < held.length; i++) {
      if (this.put(held[i]) !== 'gap') continue;
      this.held = held.slice(i);
      return;
    }
  }

  /** Hold a delta; past twice as many as are kept, the oldest go at once (the latest `BOOK_DELTAS_HELD` are put in). */
  private hold(delta: BookDelta): void {
    this.held.push(delta);
    if (this.held.length > 2 * BOOK_DELTAS_HELD) this.held = this.held.slice(-BOOK_DELTAS_HELD);
  }

}

/**
 * A delta that names the change it follows (OKX): it follows when that is the
 * book's last, whatever its own number (the feed numbers again from lower after
 * maintenance). One naming an earlier change, or naming the book's last as its
 * own (a heartbeat), the book already has; one naming a later change comes
 * after a gap.
 */
function byPrevious(prevSeq: number, seq: number, bookSeq: number): 'applied' | 'old' | 'gap' {
  if (prevSeq === bookSeq) return seq === prevSeq ? 'old' : 'applied';
  return prevSeq < bookSeq ? 'old' : 'gap';
}

/** A delta of the changes `firstSeq`…`seq` (Binance): it follows when they hold the book's next number. */
function byRange(delta: BookDelta, bookSeq: number): 'applied' | 'old' | 'gap' {
  if (delta.seq <= bookSeq) return 'old';
  const first = Number.isFinite(delta.firstSeq) ? delta.firstSeq! : delta.seq;
  return first <= bookSeq + 1 ? 'applied' : 'gap';
}

/** Set each level's size; a size of 0 takes the level away. A level of no price or size is left out. */
function putLevels(side: Map<number, number>, levels: readonly DepthLevel[] | undefined): void {
  if (!Array.isArray(levels)) return;
  for (const level of levels) {
    if (!isLevel(level)) continue;
    if (level.volume === 0) side.delete(level.price);
    else side.set(level.price, level.volume);
  }
}

function sortedLevels(side: Map<number, number>, order: (a: number, b: number) => number): DepthLevel[] {
  return [...side.keys()].sort(order).map((price) => ({ price, volume: side.get(price)! }));
}
