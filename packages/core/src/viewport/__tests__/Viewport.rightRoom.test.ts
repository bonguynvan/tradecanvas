import { describe, it, expect } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { Viewport } from '../Viewport.js';

function bars(n: number): OHLCBar[] {
  return Array.from({ length: n }, (_, i) => ({ time: i * 60_000, open: 100, high: 101, low: 99, close: 100, volume: 1 }));
}

/** The px where the newest bar's slot ends, from the plot's right edge. */
function pastNewest(vp: Viewport, count: number): number {
  const s = vp.getState();
  const unit = s.barWidth + s.barSpacing;
  return s.chartRect.width - (count * unit - s.offset);
}

// The book drawn by the price axis lay over the newest bars: the view resting at them left
// only its bars' room past them, and the book's 100 px covered the last few.
describe('Viewport: room past the newest bar for something drawn there', () => {
  it('rests the newest bar that far from the edge, and still at the end', () => {
    const vp = new Viewport(1000, 600);
    vp.updateData(bars(300), false);
    vp.scrollToEnd();
    expect(pastNewest(vp, 300)).toBeLessThan(100);
    vp.setRightRoom(100);
    expect(pastNewest(vp, 300)).toBeCloseTo(100, 6);
    expect(vp.isAtEnd()).toBe(true);
  });

  // On a phone the book's room on top of the margin's left half the plot empty.
  it('counts the right margin’s empty room toward it: no more room where the margin is wider', () => {
    const vp = new Viewport(1000, 600, 2, undefined, 20);
    vp.updateData(bars(300), false);
    vp.scrollToEnd();
    const before = pastNewest(vp, 300);
    expect(before).toBeGreaterThan(100);
    vp.setRightRoom(100);
    expect(pastNewest(vp, 300)).toBeCloseTo(before, 6);
  });

  it('leaves a view panned into history where it is', () => {
    const vp = new Viewport(1000, 600);
    vp.updateData(bars(300), false);
    vp.scrollToEnd();
    vp.scrollBy(-400);
    const offset = vp.getState().offset;
    vp.setRightRoom(100);
    expect(vp.getState().offset).toBe(offset);
  });

  it('gives the room back at 0', () => {
    const vp = new Viewport(1000, 600);
    vp.updateData(bars(300), false);
    vp.scrollToEnd();
    const before = pastNewest(vp, 300);
    vp.setRightRoom(100);
    vp.setRightRoom(0);
    expect(pastNewest(vp, 300)).toBeCloseTo(before, 6);
  });

  it('keeps no more than a third of a narrow plot for it', () => {
    // No right margin: the room is the book's alone.
    const vp = new Viewport(300, 600, 2, undefined, 0);
    vp.updateData(bars(300), false);
    vp.scrollToEnd();
    vp.setRightRoom(500);
    expect(pastNewest(vp, 300)).toBeCloseTo(vp.getState().chartRect.width / 3, 6);
  });
});
