import { describe, it, expect } from 'vitest';
import type { DepthData } from '@tradecanvas/commons';
import { BookFeed } from '../BookFeed.js';

/** A feed whose frames run when told, and what it told its host. */
function feed() {
  const frames: (() => void)[] = [];
  const drawn: DepthData[] = [];
  const gaps: unknown[] = [];
  const stale: boolean[] = [];
  const book = new BookFeed(
    { draw: (d) => drawn.push(d), gap: (g) => gaps.push(g), staleChanged: (s) => stale.push(s) },
    (run) => frames.push(run),
  );
  const frame = () => frames.splice(0).forEach((run) => run());
  return { book, drawn, gaps, stale, frame, frames };
}

const snap = (seq: number) => ({ seq, bids: [{ price: 100, volume: 1 }], asks: [{ price: 101, volume: 2 }] });

// A book changes many times between frames: drawing each change would draw what no one sees.
describe('BookFeed', () => {
  it('draws the book once a frame, however many changes came in it', () => {
    const { book, drawn, frame, frames } = feed();
    book.snapshot(snap(10));
    for (let seq = 11; seq <= 50; seq++) book.delta({ seq, bids: [{ price: 100, volume: seq }] });
    expect(frames).toHaveLength(1);
    frame();
    expect(drawn).toHaveLength(1);
    expect(drawn[0].bids[0]).toEqual({ price: 100, volume: 50 });
    frame();
    expect(drawn).toHaveLength(1);
  });

  it('asks for no frame for a delta it drops', () => {
    const { book, frame, frames } = feed();
    book.snapshot(snap(10));
    frame();
    book.delta({ seq: 9 });
    expect(frames).toHaveLength(0);
  });

  it('tells of a gap once, and is out of date until a snapshot comes', () => {
    const { book, gaps, stale, frame } = feed();
    book.snapshot(snap(10));
    frame();
    expect(book.isStale()).toBe(false);
    book.delta({ seq: 12, firstSeq: 12 });
    book.delta({ seq: 13 });
    expect(gaps).toEqual([{ seq: 10, firstSeq: 12, prevSeq: null }]);
    expect(book.isStale()).toBe(true);
    expect(stale).toEqual([true]);
    book.snapshot(snap(20));
    expect(book.isStale()).toBe(false);
    expect(stale).toEqual([true, false]);
  });

  it('tells of a gap found as the deltas held are put in after a snapshot', () => {
    const { book, gaps, stale } = feed();
    book.delta({ firstSeq: 20, seq: 25 });
    book.snapshot(snap(10));
    expect(gaps).toEqual([{ seq: 10, firstSeq: 20, prevSeq: null }]);
    expect(book.isStale()).toBe(true);
    expect(stale).toEqual([true]);
  });

  it('is out of date while told so, a gap or not, and says so once a change', () => {
    const { book, stale } = feed();
    book.snapshot(snap(10));
    book.setStale(true);
    book.setStale(true);
    expect(stale).toEqual([true]);
    book.delta({ seq: 15 });
    book.snapshot(snap(20));
    expect(book.isStale()).toBe(true);
    book.setStale(false);
    expect(stale).toEqual([true, false]);
  });

  it('says where the book is: its number, and whether it waits or is out of date', () => {
    const { book } = feed();
    expect(book.state()).toEqual({ seq: null, waiting: true, stale: false });
    book.snapshot(snap(10));
    book.delta({ seq: 11 });
    expect(book.state()).toEqual({ seq: 11, waiting: false, stale: false });
  });

  it('draws nothing once cleared, and stays clear of a frame asked for before', () => {
    const { book, drawn, frame } = feed();
    book.snapshot(snap(10));
    book.clear();
    frame();
    expect(drawn).toHaveLength(0);
    expect(book.state().seq).toBeNull();
  });
});
