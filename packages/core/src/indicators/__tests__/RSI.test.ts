import { describe, it, expect } from 'vitest';
import { RSIIndicator } from '../panel/RSI.js';
import { bars, indicatorConfig } from './fixtures.js';

describe('RSIIndicator', () => {
  const rsi = new RSIIndicator();

  it('returns empty output when data length <= period', () => {
    const data = bars([1, 2, 3]);
    const { values, series } = rsi.calculate(data, indicatorConfig('rsi', { period: 14 }));
    expect(values.size).toBe(0);
    expect(series!.every((v) => v === null)).toBe(true);
  });

  it('saturates at 100 for a strictly increasing series', () => {
    const data = bars(Array.from({ length: 30 }, (_, i) => i + 1));
    const { series } = rsi.calculate(data, indicatorConfig('rsi', { period: 14 }));
    expect(series![29]?.value).toBeCloseTo(100, 6);
  });

  it('saturates at 0 for a strictly decreasing series', () => {
    const data = bars(Array.from({ length: 30 }, (_, i) => 100 - i));
    const { series } = rsi.calculate(data, indicatorConfig('rsi', { period: 14 }));
    expect(series![29]?.value).toBeCloseTo(0, 6);
  });

  it('first non-null index equals the period', () => {
    const data = bars(Array.from({ length: 30 }, (_, i) => Math.sin(i) * 10 + 100));
    const { series } = rsi.calculate(data, indicatorConfig('rsi', { period: 14 }));
    const firstIdx = series!.findIndex((v) => v !== null);
    expect(firstIdx).toBe(14);
  });

  it('is unchanged by positive price scaling', () => {
    const closes = [
      100, 102, 102, 101, 104, 103, 103, 106, 105, 108,
      107, 107, 109, 106, 108, 110, 110, 107, 109, 112,
      111, 111, 114, 113, 115, 112, 112, 116, 114, 117,
    ];
    const cfg = indicatorConfig('rsi', { period: 14 });
    const base = rsi.calculate(bars(closes), cfg).series!;
    const scaled = rsi.calculate(bars(closes.map((c) => c * 100)), cfg).series!;

    expect(scaled).toHaveLength(base.length);
    let interiorCount = 0;
    for (let i = 0; i < base.length; i++) {
      if (base[i] === null) {
        expect(scaled[i]).toBeNull();
      } else {
        expect(scaled[i]).not.toBeNull();
        expect(scaled[i]!.value).toBeCloseTo(base[i]!.value, 6);
        if (base[i]!.value > 0 && base[i]!.value < 100) {
          interiorCount++;
        }
      }
    }
    expect(interiorCount).toBeGreaterThan(0);
  });
});
