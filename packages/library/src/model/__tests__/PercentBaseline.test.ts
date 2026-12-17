import { describe, it, expect } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { PercentBaseline } from '../PercentBaseline.js';

const bar = (time: number): OHLCBar => ({ time, open: 1, high: 1, low: 1, close: 1, volume: 1 });
const data = Array.from({ length: 20 }, (_, i) => bar(100 + i));

describe('PercentBaseline', () => {
  it('is the first bar on screen while nothing holds it', () => {
    const b = new PercentBaseline();
    expect(b.indexIn(data, 7)).toBe(7);
    expect(b.indexIn(data, -3)).toBe(0);
    expect(b.indexIn(data, 99)).toBe(19);
  });

  it('stays at the bar it was held at, by its time, until let go', () => {
    const b = new PercentBaseline();
    b.hold(data, 7);
    expect(b.indexIn(data, 12)).toBe(7);
    // Older bars in front: the same bar, further on.
    const longer = [bar(90), bar(95), ...data];
    expect(b.indexIn(longer, 12)).toBe(9);
    // A second hold while held keeps the first bar.
    b.hold(data, 12);
    expect(b.indexIn(data, 3)).toBe(7);
    b.release();
    expect(b.indexIn(data, 3)).toBe(3);
  });

  it('goes to the first bar on screen when its bar is gone', () => {
    const b = new PercentBaseline();
    b.hold(data, 7);
    expect(b.indexIn(data.slice(10), 4)).toBe(4);
  });
});
