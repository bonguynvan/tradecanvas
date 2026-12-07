import type { BookDelta, BookSnapshot, ChartEventMap, DepthData } from '@tradecanvas/commons';
import { SequencedBook, type BookStep } from './model/SequencedBook.js';

/** What a book feed tells the chart it feeds. */
export interface BookFeedHost {
  /** The book as it is now: once a frame at most, however many changes came in it. */
  draw(depth: DepthData): void;
  /** A delta came after a gap: the book waits for a snapshot. Once a gap. */
  gap(event: ChartEventMap['bookGap']): void;
  /** The book became out of date, or current again. */
  staleChanged(stale: boolean): void;
}

/** Where a book feed is: the number of its last change, whether it waits for a snapshot, whether it is drawn out of date. */
export interface BookState {
  seq: number | null;
  waiting: boolean;
  stale: boolean;
}

const nextFrame = (run: () => void): void => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => run());
  else setTimeout(run, 0);
};

/**
 * A book fed by snapshots and numbered deltas, drawn once a frame.
 *
 * It is out of date while the host says so (its feed went quiet, or is
 * reconnecting) and while it waits for a snapshot after a gap: the chart
 * draws it faint then.
 */
export class BookFeed {
  private readonly book = new SequencedBook();
  private framed = false;
  private toldStale = false;
  private staleByHost = false;

  constructor(private readonly host: BookFeedHost, private readonly schedule: (run: () => void) => void = nextFrame) {}

  /** Take the whole book, and the deltas held after it; false for one with no number. */
  snapshot(snapshot: BookSnapshot): boolean {
    if (!this.book.snapshot(snapshot)) return false;
    this.changed();
    this.tellGap();
    this.tellStale();
    return true;
  }

  /** Put a delta in the book, if it follows it; after a gap the host is told, once. */
  delta(delta: BookDelta): BookStep {
    const step = this.book.delta(delta);
    if (step === 'applied') this.changed();
    if (step === 'gap') {
      this.tellGap();
      this.tellStale();
    }
    return step;
  }

  /** Whether the host says the book is out of date: its feed went quiet, or is reconnecting. */
  setStale(stale: boolean): void {
    this.staleByHost = stale;
    this.tellStale();
  }

  /** Whether the book is drawn out of date: so told, or waiting for a snapshot after a gap. */
  isStale(): boolean {
    return this.staleByHost || (this.book.isWaiting() && this.book.getSeq() !== null);
  }

  state(): BookState {
    return { seq: this.book.getSeq(), waiting: this.book.isWaiting(), stale: this.isStale() };
  }

  /** Whether there is a book: a snapshot was taken since the start or the last `clear`. */
  hasBook(): boolean {
    return this.book.getSeq() !== null;
  }

  /** Forget the book: it waits for a snapshot again, and a frame asked for draws nothing. */
  clear(): void {
    this.book.clear();
    this.tellStale();
  }

  private changed(): void {
    if (this.framed) return;
    this.framed = true;
    this.schedule(() => {
      this.framed = false;
      const depth = this.book.depth();
      if (depth) this.host.draw(depth);
    });
  }

  private tellGap(): void {
    const gap = this.book.takeGap();
    if (!gap) return;
    const { delta } = gap;
    this.host.gap({ seq: gap.seq, firstSeq: Number.isFinite(delta.firstSeq) ? delta.firstSeq! : delta.seq, prevSeq: delta.prevSeq ?? null });
  }

  private tellStale(): void {
    const stale = this.isStale();
    if (stale === this.toldStale) return;
    this.toldStale = stale;
    this.host.staleChanged(stale);
  }
}
