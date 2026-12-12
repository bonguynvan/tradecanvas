import { describe, it, expect } from 'vitest';
import { emaNext, emaOf, smoothing, type Num } from '../math.js';

/** A walk with gaps: a few before its first value, and some after. */
function walk(length: number, gaps: readonly number[]): Num[] {
  let seed = 11;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let value = 100;
  return Array.from({ length }, (_, i) => (gaps.includes(i) ? undefined : (value += random() - 0.5)));
}

describe('a smoothing taken a value at a time', () => {
  it.each([1, 2, 9, 40])('gives the points of the whole series, to the last digit (period %i)', (period) => {
    const series = walk(200, [0, 1, 17, 18, 60, 199]);
    const ema = smoothing();

    expect(series.map((v) => emaNext(ema, v, period))).toEqual(emaOf(series, period));
  });

  it('has no point before as many values as its period, gaps not counted', () => {
    const state = smoothing();

    expect([1, undefined, 2, undefined, 3, 4].map((v) => emaNext(state, v, 3))).toEqual([undefined, undefined, undefined, undefined, 2, 3]);
  });
});
