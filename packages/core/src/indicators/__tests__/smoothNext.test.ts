import { describe, it, expect } from 'vitest';
import { emaNext, emaOf, keepRecent, meanOfRecent, recent, rmaNext, rmaOf, rsiNext, smoothing, trueRangeAt, trueRanges, wilderRsi, type Num } from '../math.js';
import { makeBars } from './tickParity.js';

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

  it.each([1, 2, 9, 40])('gives the points of a Wilder average too (period %i)', (period) => {
    const series = walk(200, [0, 1, 17, 18, 60, 199]);
    const rma = smoothing();

    expect(series.map((v) => rmaNext(rma, v, period))).toEqual(rmaOf(series, period));
  });

  it('has no point before as many values as its period, gaps not counted', () => {
    const state = smoothing();

    expect([1, undefined, 2, undefined, 3, 4].map((v) => emaNext(state, v, 3))).toEqual([undefined, undefined, undefined, undefined, 2, 3]);
  });
});

describe('a true range read at one bar', () => {
  it('is the one the whole series gives there, the first bar having its own range', () => {
    const bars = makeBars(60);

    expect(bars.map((_bar, i) => trueRangeAt(bars, i))).toEqual(trueRanges(bars));
    expect(trueRangeAt(bars, 0)).toBe(bars[0].high - bars[0].low);
  });
});

describe('an RSI taken a value at a time', () => {
  /** Wilder's RSI the long way: the first changes averaged, each later one smoothed in. */
  function rsiOf(values: readonly number[], period: number): Num[] {
    const out: Num[] = values.map(() => undefined);
    let gain = 0;
    let loss = 0;
    for (let i = 1; i < values.length; i++) {
      const change = values[i] - values[i - 1];
      const up = Math.max(change, 0);
      const down = Math.max(-change, 0);
      if (i <= period) {
        gain += up / period;
        loss += down / period;
      } else {
        gain = (gain * (period - 1) + up) / period;
        loss = (loss * (period - 1) + down) / period;
      }
      if (i >= period) out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
    }
    return out;
  }

  it.each([1, 2, 14, 30])('gives the RSI of Wilder at each bar from the one its period ends at (period %i)', (period) => {
    const values = walk(120, []) as number[];
    const state = wilderRsi();

    const stepped = values.map((v, i) => rsiNext(state, v, i, period));

    const whole = rsiOf(values, period);
    expect(stepped.slice(0, period)).toEqual(new Array(period).fill(undefined));
    stepped.forEach((v, i) => {
      if (whole[i] === undefined) expect(v).toBeUndefined();
      else expect(v).toBeCloseTo(whole[i]!, 9);
    });
  });

  it('is 100 while nothing fell, and 0 while nothing rose', () => {
    const rising = wilderRsi();
    const falling = wilderRsi();

    expect([1, 2, 3, 4, 5].map((v, i) => rsiNext(rising, v, i, 3))).toEqual([undefined, undefined, undefined, 100, 100]);
    expect([5, 4, 3, 2, 1].map((v, i) => rsiNext(falling, v, i, 3))).toEqual([undefined, undefined, undefined, 0, 0]);
  });
});

describe('the last values of a series, kept as they come', () => {
  it.each([1, 2, 7])('gives back the value that many bars before, none till there is one (kept to %i)', (most) => {
    const kept = recent<number>();

    const left = Array.from({ length: 30 }, (_, i) => keepRecent(kept, i, most));

    expect(left).toEqual(Array.from({ length: 30 }, (_, i) => (i < most ? undefined : i - most)));
    expect(kept.items).toHaveLength(most);
  });

  it.each([1, 3, 10])('averages them the oldest first, as a sum over the bars does (period %i)', (period) => {
    // Sizes far apart: summed in another order, the last digits differ.
    const SIZES = [1e16, 1, -1e16, 3, 0.1, 1e-3, 7e15, 0.7, -3e15, 1e8, 0.3, 2e-7];
    const series = Array.from({ length: 80 }, (_, i) => SIZES[i % SIZES.length] * (1 + i / 7));
    const kept = recent<Num>();

    const means = series.map((v) => {
      keepRecent(kept, v, period);
      return meanOfRecent(kept, period);
    });

    expect(means).toEqual(series.map((_v, i) => {
      if (i < period - 1) return undefined;
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += series[j];
      return sum / period;
    }));
  });

  it('has no average while one of them is missing', () => {
    const kept = recent<Num>();

    const means = [1, undefined, 3, 5, 7].map((v) => {
      keepRecent(kept, v, 2);
      return meanOfRecent(kept, 2);
    });

    expect(means).toEqual([undefined, undefined, undefined, 4, 6]);
  });

  it('gives another sum when the same values are taken the newest first', () => {
    // What the test above rests on: the order is in the result.
    expect(1e16 + 1 + -1e16 + 3).not.toBe(3 + -1e16 + 1 + 1e16);
  });
});
