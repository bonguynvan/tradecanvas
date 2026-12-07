import { describe, it, expect } from 'vitest';
import { SequencedBook } from '../SequencedBook.js';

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

  it('stops at a gap: keeps the book it had, and drops every delta until a snapshot', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    expect(book.delta({ seq: 12, bids: [{ price: 100, volume: 9 }] })).toBe('gap');
    expect(book.isWaiting()).toBe(true);
    expect(book.depth()!.bids[0]).toEqual({ price: 100, volume: 1 });
    expect(book.delta({ seq: 13 })).toBe('waiting');
    book.snapshot(snap(20));
    expect(book.isWaiting()).toBe(false);
    expect(book.delta({ seq: 21, asks: [{ price: 101, volume: 0 }] })).toBe('applied');
    expect(book.depth()!.asks).toEqual([{ price: 102, volume: 4 }]);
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

  it('forgets all of it when cleared', () => {
    const book = new SequencedBook();
    book.snapshot(snap(10));
    book.clear();
    expect(book.depth()).toBeNull();
    expect(book.isWaiting()).toBe(true);
    expect(book.getSeq()).toBeNull();
  });
});
