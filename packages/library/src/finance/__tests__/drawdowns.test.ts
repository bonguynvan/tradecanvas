import { describe, it, expect } from 'vitest';
import { computeDrawdownCurve, findDrawdowns } from '../performanceData.js';

const curveOf = (...values: number[]) => values.map((value, i) => ({ time: i, value }));

describe('findDrawdowns', () => {
  it('gives each fall from a peak: where it began, was deepest and was made good', () => {
    const falls = findDrawdowns(curveOf(100, 120, 90, 110, 120, 130, 117, 140));
    expect(falls).toEqual([
      { from: 1, peak: 120, lowTime: 2, low: 90, to: 4, depthPct: -25 },
      { from: 5, peak: 130, lowTime: 6, low: 117, to: 7, depthPct: expect.closeTo(-10, 9) },
    ]);
  });

  it('says a fall not yet made good has no end', () => {
    expect(findDrawdowns(curveOf(100, 80, 90))).toEqual([{ from: 0, peak: 100, lowTime: 1, low: 80, to: null, depthPct: expect.closeTo(-20, 9) }]);
  });

  it('begins a fall at the last time the peak was held', () => {
    expect(findDrawdowns(curveOf(100, 100, 100, 95, 101))[0].from).toBe(2);
  });

  it('leaves out falls shallower than minDepthPct, given with either sign', () => {
    const curve = curveOf(100, 99, 101, 80, 102);
    expect(findDrawdowns(curve)).toHaveLength(2);
    expect(findDrawdowns(curve, { minDepthPct: 5 }).map((f) => f.from)).toEqual([2]);
    expect(findDrawdowns(curve, { minDepthPct: -5 }).map((f) => f.from)).toEqual([2]);
  });

  it('keeps a fall of exactly minDepthPct', () => {
    for (const depth of [5, 7, 10, 20, 35]) {
      for (const peak of [100, 104, 1234.5]) expect(findDrawdowns(curveOf(peak, peak * (1 - depth / 100)), { minDepthPct: depth })).toHaveLength(1);
    }
  });

  it('takes a backtest\'s equity samples, and agrees with the drawdown curve', () => {
    const samples = Array.from({ length: 300 }, (_, i) => ({ time: i, equity: 1000 + Math.sin(i / 11) * 120 + i }));
    const deepest = Math.min(...findDrawdowns(samples).map((f) => f.depthPct));
    expect(deepest).toBeCloseTo(Math.min(...computeDrawdownCurve(samples).map((p) => p.value)), 9);
  });

  it('reads points in order of time, past values that are no numbers, and leaves the curve as it was', () => {
    const curve = [{ time: 3, value: 120 }, { time: 1, value: 100 }, { time: 2, value: 90 }, { time: 2.5, value: NaN }];
    expect(findDrawdowns(curve)).toEqual([{ from: 1, peak: 100, lowTime: 2, low: 90, to: 3, depthPct: expect.closeTo(-10, 9) }]);
    expect(curve[0].time).toBe(3);
  });

  it('has none for a curve that only climbs, an empty one, or one never above zero', () => {
    expect(findDrawdowns(curveOf(1, 2, 3))).toEqual([]);
    expect(findDrawdowns([])).toEqual([]);
    expect(findDrawdowns(curveOf(-1, -5, 0, -3))).toEqual([]);
  });
});
