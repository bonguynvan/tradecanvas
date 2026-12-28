import { describe, it, expect } from 'vitest';
import { ATRIndicator } from '../panel/ATR.js';
import { ohlcBars, indicatorConfig } from './fixtures.js';

describe('ATRIndicator', () => {
  const atr = new ATRIndicator();

  it('returns empty output when data length < 2', () => {
    const data = ohlcBars([{ o: 10, h: 11, l: 9, c: 10 }]);
    const { values } = atr.calculate(data, indicatorConfig('atr', { period: 14 }));
    expect(values.size).toBe(0);
  });

  it('returns empty output (instead of throwing) when there are fewer bars than the period', () => {
    // e.g. a newly listed stock with 10 daily bars and the default ATR(14)
    const data = ohlcBars(Array.from({ length: 10 }, (_, i) => ({ o: 10 + i, h: 11 + i, l: 9 + i, c: 10.5 + i })));
    const { values, series } = atr.calculate(data, indicatorConfig('atr', { period: 14 }));
    expect(values.size).toBe(0);
    expect(series!.every((v) => v === null)).toBe(true);
  });

  it('first non-null index equals period - 1', () => {
    const data = ohlcBars(
      Array.from({ length: 30 }, (_, i) => ({
        o: 100 + i,
        h: 102 + i,
        l: 99 + i,
        c: 101 + i,
      })),
    );
    const { series } = atr.calculate(data, indicatorConfig('atr', { period: 14 }));
    expect(series!.findIndex((v) => v !== null)).toBe(13);
  });

  it('equals the high-low spread on a stable repeated bar', () => {
    // Each bar h-l = 5 with no gaps → TR is always 5 → ATR converges to 5.
    const data = ohlcBars(
      Array.from({ length: 30 }, () => ({ o: 100, h: 102.5, l: 97.5, c: 100 })),
    );
    const { series } = atr.calculate(data, indicatorConfig('atr', { period: 14 }));
    const last = series![data.length - 1]!;
    expect(last.value!).toBeCloseTo(5, 6);
  });

  it('captures gap risk via |high − prevClose| and |low − prevClose|', () => {
    // Two bars: first with H=101 L=99 C=100, second with O=110 H=110 L=109 C=110.
    // True range on bar 1 = max(110-109, |110-100|, |109-100|) = 10.
    const data = ohlcBars([
      { o: 100, h: 101, l: 99, c: 100 },
      { o: 110, h: 110, l: 109, c: 110 },
    ]);
    const { series } = atr.calculate(data, indicatorConfig('atr', { period: 2 }));
    const v = series![1]!;
    // ATR(2) = (TR0 + TR1) / 2 = (2 + 10) / 2 = 6
    expect(v.value!).toBeCloseTo(6);
  });

  it('is non-negative on every emitted bar', () => {
    const data = ohlcBars(
      Array.from({ length: 50 }, (_, i) => ({
        o: 100 + i + Math.random(),
        h: 101 + i + Math.random(),
        l: 99 + i - Math.random(),
        c: 100 + i,
      })),
    );
    const { series } = atr.calculate(data, indicatorConfig('atr', { period: 14 }));
    for (const v of series!) {
      if (v !== null) expect(v.value!).toBeGreaterThanOrEqual(0);
    }
  });

  it('is unchanged when every price is shifted by the same constant', () => {
    // True range is built from price differences only, so a constant added to
    // every open, high, low and close cancels out. Bars 3 and 5 gap away from
    // the previous close, so the |high − prevClose| and |low − prevClose| terms
    // are the ones that set the true range there.
    const rows = [
      { o: 100, h: 102, l: 99, c: 101 },
      { o: 101, h: 103, l: 100, c: 102 },
      { o: 102, h: 104, l: 101, c: 103 },
      { o: 110, h: 112, l: 109, c: 111 }, // gap up: TR = |112 − 103| = 9
      { o: 111, h: 112, l: 108, c: 109 },
      { o: 101, h: 102, l: 99, c: 100 }, // gap down: TR = |99 − 109| = 10
      { o: 100, h: 101.5, l: 98.5, c: 99 },
    ];
    const shift = 1000.25;
    const shiftedRows = rows.map((r) => ({
      o: r.o + shift,
      h: r.h + shift,
      l: r.l + shift,
      c: r.c + shift,
    }));
    const cfg = indicatorConfig('atr', { period: 3 });

    const base = atr.calculate(ohlcBars(rows), cfg).series!;
    const shifted = atr.calculate(ohlcBars(shiftedRows), cfg).series!;

    // Same warm-up: the first two bars are empty in both, the third is the seed.
    expect(shifted).toHaveLength(base.length);
    expect(base.map((v) => v === null)).toEqual([true, true, false, false, false, false, false]);
    expect(shifted.map((v) => v === null)).toEqual(base.map((v) => v === null));

    // Pin the base values, so a mistake shared by both runs cannot pass: the
    // seed is (3 + 3 + 3) / 3, and each gap then enters through Wilder smoothing.
    expect(base[2]!.value!).toBeCloseTo(3, 9);
    expect(base[3]!.value!).toBeCloseTo(5, 9);
    expect(base[5]!.value!).toBeCloseTo(58 / 9, 9);

    for (let i = 2; i < base.length; i++) {
      expect(shifted[i]!.value!).toBeCloseTo(base[i]!.value!, 9);
    }
  });
});
