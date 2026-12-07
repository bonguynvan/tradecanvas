import { describe, it, expect } from 'vitest';
import { BOOK_DELTAS_HELD, SequencedBook } from '../SequencedBook.js';

const snap = (seq: number) => ({
  seq,
  bids: [{ price: 99, volume: 2 }, { price: 100, volume: 1 }],
  asks: [{ price: 102, volume: 4 }, { price: 101, volume: 3 }],
});

describe('a book kept by its snapshots and their deltas', () => {
  it('is nothing before a snapshot, and drops what comes before one', () => {
    const book = new SequencedBook();
    expect(book.depth()).toBeNull();
    expect(book.delta({ seq: 5, bids: [{ price: 100, volume: 9 }] })).toBe('waiting');
    expect(book.isWaiting()).toBe(true);
  });

  it('gives the snapshot best first on each side', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    expect(book.depth()).toEqual({
      bids: [{ price: 100, volume: 1 }, { price: 99, volume: 2 }],
      asks: [{ price: 101, volume: 3 }, { price: 102, volume: 4 }],
    });
    expect(book.isWaiting()).toBe(false);
    expect(book.getSeq()).toBe(10);
  });

  it('applies a delta that follows, a size of 0 taking a level away', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    expect(book.delta({ seq: 11, bids: [{ price: 100, volume: 0 }, { price: 98, volume: 5 }], asks: [{ price: 101, volume: 7 }] })).toBe('applied');
    expect(book.depth()).toEqual({
      bids: [{ price: 99, volume: 2 }, { price: 98, volume: 5 }],
      asks: [{ price: 101, volume: 7 }, { price: 102, volume: 4 }],
    });
    expect(book.getSeq()).toBe(11);
  });

  it('drops a delta the snapshot already has', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    expect(book.delta({ seq: 10, bids: [{ price: 100, volume: 9 }] })).toBe('old');
    expect(book.delta({ seq: 7, firstSeq: 3 })).toBe('old');
    expect(book.depth()!.bids[0]).toEqual({ price: 100, volume: 1 });
  });

  it('takes a range of changes that holds the next one (first U <= seq + 1 <= u)', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    expect(book.delta({ firstSeq: 8, seq: 14, asks: [{ price: 101, volume: 1 }] })).toBe('applied');
    expect(book.delta({ firstSeq: 15, seq: 20, asks: [{ price: 101, volume: 2 }] })).toBe('applied');
    expect(book.getSeq()).toBe(20);
  });

  it('takes a delta by the change it follows, when it names one (OKX)', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    expect(book.delta({ prevSeq: 10, seq: 37, bids: [{ price: 100, volume: 4 }] })).toBe('applied');
    expect(book.delta({ prevSeq: 37, seq: 52 })).toBe('applied');
    expect(book.delta({ prevSeq: 60, seq: 70 })).toBe('gap');
  });

  // OKX numbers again from lower after maintenance: the change still names the one it follows.
  it('takes a delta that names the book’s last change though its own number is lower, and calls one that names another a gap', () => {
    const book = new SequencedBook();
    book.snapshot(snap(500));
    expect(book.delta({ prevSeq: 500, seq: 3, bids: [{ price: 100, volume: 6 }] })).toBe('applied');
    expect(book.getSeq()).toBe(3);
    expect(book.delta({ prevSeq: 3, seq: 3 })).toBe('old');
    expect(book.delta({ prevSeq: 1, seq: 2 })).toBe('old');
    expect(book.delta({ prevSeq: 9, seq: 2 })).toBe('gap');
  });

  it('stops at a gap: keeps the book it had, and puts no delta in until a snapshot', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    expect(book.delta({ seq: 12, bids: [{ price: 100, volume: 9 }] })).toBe('gap');
    expect(book.takeGap()).toEqual({ seq: 10, delta: { seq: 12, bids: [{ price: 100, volume: 9 }] } });
    expect(book.takeGap()).toBeNull();
    expect(book.isWaiting()).toBe(true);
    expect(book.depth()!.bids[0]).toEqual({ price: 100, volume: 1 });
    expect(book.delta({ seq: 13 })).toBe('waiting');
    book.snapshot(snap(20));
    expect(book.isWaiting()).toBe(false);
    expect(book.delta({ seq: 21, asks: [{ price: 101, volume: 0 }] })).toBe('applied');
    expect(book.depth()!.asks).toEqual([{ price: 102, volume: 4 }]);
  });

  // Binance: the stream runs while the snapshot is fetched, so the snapshot is older than deltas already come.
  it('holds the deltas that come before a snapshot, and puts in those after it once it comes', () => {
    const book = new SequencedBook();
    expect(book.delta({ firstSeq: 1, seq: 8, bids: [{ price: 100, volume: 3 }] })).toBe('waiting');
    expect(book.delta({ firstSeq: 9, seq: 12, bids: [{ price: 100, volume: 4 }] })).toBe('waiting');
    expect(book.delta({ firstSeq: 13, seq: 15, asks: [{ price: 101, volume: 9 }] })).toBe('waiting');
    book.snapshot(snap(10));
    expect(book.isWaiting()).toBe(false);
    expect(book.takeGap()).toBeNull();
    expect(book.getSeq()).toBe(15);
    expect(book.depth()!.bids[0]).toEqual({ price: 100, volume: 4 });
    expect(book.depth()!.asks[0]).toEqual({ price: 101, volume: 9 });
  });

  it('drops the deltas held when the snapshot is newer than all of them', () => {
    const book = new SequencedBook();
    book.delta({ seq: 4, bids: [{ price: 100, volume: 7 }] });
    book.delta({ seq: 5, bids: [{ price: 100, volume: 8 }] });
    book.snapshot(snap(10));
    expect(book.getSeq()).toBe(10);
    expect(book.depth()!.bids[0]).toEqual({ price: 100, volume: 1 });
    expect(book.delta({ seq: 11 })).toBe('applied');
  });

  it('waits again when the snapshot is older than the deltas held: one is missing between', () => {
    const book = new SequencedBook();
    book.delta({ firstSeq: 20, seq: 25 });
    book.delta({ firstSeq: 26, seq: 30, bids: [{ price: 100, volume: 6 }] });
    book.snapshot(snap(10));
    expect(book.isWaiting()).toBe(true);
    expect(book.takeGap()).toEqual({ seq: 10, delta: { firstSeq: 20, seq: 25 } });
    // The next snapshot puts in the deltas still held after it.
    book.snapshot(snap(25));
    expect(book.isWaiting()).toBe(false);
    expect(book.getSeq()).toBe(30);
    expect(book.depth()!.bids[0]).toEqual({ price: 100, volume: 6 });
  });

  it('holds a delta after a gap for the next snapshot', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    book.delta({ firstSeq: 15, seq: 18, bids: [{ price: 100, volume: 2 }] });
    book.snapshot(snap(16));
    expect(book.getSeq()).toBe(18);
    expect(book.depth()!.bids[0]).toEqual({ price: 100, volume: 2 });
  });

  it('holds the latest deltas only: more than it holds and the oldest are gone, which a snapshot as old finds a gap', () => {
    const book = new SequencedBook();
    for (let seq = 11; seq <= 10 + BOOK_DELTAS_HELD + 5; seq++) book.delta({ seq });
    book.snapshot(snap(10));
    expect(book.isWaiting()).toBe(true);
    expect(book.takeGap()!.delta.seq).toBe(16);
  });

  it('refuses a number that is no number, and leaves out a level of no price or size', () => {
    const book = new SequencedBook();
    expect(book.snapshot({ seq: Number.NaN, bids: [], asks: [] })).toBe(false);
    expect(book.isWaiting()).toBe(true);
    book.snapshot({ seq: 1, bids: [{ price: Number.NaN, volume: 1 }, { price: 100, volume: -1 }, { price: 99, volume: 1 }], asks: [{ price: 0, volume: 1 }] });
    expect(book.depth()).toEqual({ bids: [{ price: 99, volume: 1 }], asks: [] });
    expect(book.delta({ seq: Number.NaN })).toBe('refused');
    expect(book.delta({ seq: 2, bids: [{ price: 99, volume: Number.POSITIVE_INFINITY }] })).toBe('applied');
    expect(book.depth()!.bids).toEqual([{ price: 99, volume: 1 }]);
  });

  it('gives the same book again until it changes', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    const first = book.depth();
    expect(book.depth()).toBe(first);
    book.delta({ seq: 11 });
    expect(book.depth()).not.toBe(first);
  });

  it('forgets all of it when cleared, the deltas held too', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    book.delta({ seq: 15 });
    book.clear();
    book.snapshot(snap(14));
    expect(book.getSeq()).toBe(14);
    book.clear();
    expect(book.depth()).toBeNull();
    expect(book.isWaiting()).toBe(true);
    expect(book.getSeq()).toBeNull();
  });
});
