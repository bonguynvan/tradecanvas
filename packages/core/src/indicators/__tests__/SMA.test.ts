import { describe, it, expect } from 'vitest';
import { SMAIndicator } from '../overlay/SMA.js';
import { bars, indicatorConfig } from './fixtures.js';

describe('SMAIndicator', () => {
  const sma = new SMAIndicator();

  it('emits null until the period is filled, then the simple average', () => {
    const data = bars([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const { series } = sma.calculate(data, indicatorConfig('sma', { period: 3 }));

    expect(series).toBeDefined();
    expect(series![0]).toBeNull();
    expect(series![1]).toBeNull();
    expect(series![2]?.value).toBeCloseTo(2);
    expect(series![3]?.value).toBeCloseTo(3);
    expect(series![9]?.value).toBeCloseTo(9);
  });

  it('keys values map by bar timestamp', () => {
    const data = bars([10, 20, 30, 40]);
    const { values } = sma.calculate(data, indicatorConfig('sma', { period: 2 }));

    expect(values.get(data[0].time)).toBeUndefined();
    expect(values.get(data[1].time)?.value).toBeCloseTo(15);
    expect(values.get(data[3].time)?.value).toBeCloseTo(35);
  });

  it('produces a value for every bar once warmed up', () => {
    const data = bars(Array.from({ length: 50 }, (_, i) => i + 1));
    const { series } = sma.calculate(data, indicatorConfig('sma', { period: 10 }));

    const nullCount = series!.filter((v) => v === null).length;
    expect(nullCount).toBe(9);
  });

  it.each([1, 3])('stays at the price of a flat series in every window of period %i', (period) => {
    const price = 101.37;
    const data = bars(new Array(10).fill(price));
    const { series } = sma.calculate(data, indicatorConfig('sma', { period }));

    expect(series).toHaveLength(data.length);
    expect(series!.slice(0, period - 1)).toEqual(new Array(period - 1).fill(null));
    for (const point of series!.slice(period - 1)) {
      expect(point?.value).toBeCloseTo(price, 10);
    }
  });
});
