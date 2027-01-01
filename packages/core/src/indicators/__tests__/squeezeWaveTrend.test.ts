import { describe, expect, it } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { SqueezeMomentumIndicator } from '../panel/SqueezeMomentum.js';
import { WaveTrendIndicator } from '../panel/WaveTrend.js';
import { indicatorConfig } from './fixtures.js';
import { makeBars } from './tickParity.js';

const mean = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;
const bar = (i: number, close: number, half: number): OHLCBar => ({ time: i * 60_000, open: close, high: close + half, low: close - half, close, volume: 1 });

describe('Squeeze Momentum', () => {
  const squeeze = (bars: OHLCBar[], params = {}) => new SqueezeMomentumIndicator().calculate(bars, indicatorConfig('squeeze', params)).series!;

  it('is the end of a line fitted through how far the closes lean', () => {
    const bars = makeBars(60);
    const period = 5;
    const lean = (i: number): number => {
      const last = bars.slice(i - period + 1, i + 1);
      const middle = (Math.max(...last.map((b) => b.high)) + Math.min(...last.map((b) => b.low))) / 2;
      return bars[i].close - (middle + mean(last.map((b) => b.close))) / 2;
    };
    const at = 40;
    // The fit by its normal equations, x from 0 to 4.
    const ys = [0, 1, 2, 3, 4].map((x) => lean(at - 4 + x));
    const slope = (5 * ys.reduce((s, y, x) => s + x * y, 0) - 10 * ys.reduce((s, y) => s + y, 0)) / (5 * 30 - 100);
    const end = mean(ys) - slope * 2 + slope * 4;

    const series = squeeze(bars, { period });

    expect(series[at]!.value).toBeCloseTo(end, 9);
    expect(series[2 * period - 3]).toBeNull();
    expect(series[2 * period - 2]).not.toBeNull();
  });

  it('is on while the closes keep closer than the ranges are wide, and off once they spread', () => {
    // Forty bars that close in place with a range of 2, then closes that run off by 3 a bar.
    const bars = [...Array.from({ length: 40 }, (_, i) => bar(i, 100 + (i % 2) * 0.1, 1)), ...Array.from({ length: 20 }, (_, i) => bar(40 + i, 103 + 3 * i, 1))];

    const series = squeeze(bars);

    expect(series[39]).toMatchObject({ on: 0 });
    expect(series[39]).not.toHaveProperty('off');
    expect(series[59]).toMatchObject({ off: 0 });
    expect(series[59]).not.toHaveProperty('on');
  });

  it('counts the gaps between bars in the ranges', () => {
    // Closes 2 apart each way, with no range of their own: the deviation is 1, the true range 2.
    const bars = Array.from({ length: 50 }, (_, i) => bar(i, 100 + (i % 2) * 2, 0));

    expect(squeeze(bars)[49]).toHaveProperty('on');
    expect(squeeze(bars, { mult: 0.9 })[49]).toHaveProperty('off');
  });

  it('shades each bar by its side of zero and whether it grows', () => {
    const series = squeeze(makeBars(300));
    const shades = new Set<number>();

    for (let i = 39; i < series.length; i++) {
      const { value, shade } = series[i]! as { value: number; shade: number };
      const rising = value >= series[i - 1]!.value!;
      expect(shade).toBe(value >= 0 ? (rising ? 0 : 1) : rising ? 3 : 2);
      shades.add(shade);
    }
    expect([...shades].sort()).toEqual([0, 1, 2, 3]);
  });
});

describe('WaveTrend', () => {
  const wave = (bars: OHLCBar[], params = {}) => new WaveTrendIndicator().calculate(bars, indicatorConfig('wavetrend', params)).series!;

  it('is the average of the distances from the average, in average distances', () => {
    const ema = (values: number[], period: number): number[] => {
      const out = [mean(values.slice(0, period))];
      for (const v of values.slice(period)) out.push((v * 2 + out[out.length - 1] * (period - 1)) / (period + 1));
      return out;
    };
    const bars = makeBars(120);
    const typical = bars.map((b) => (b.high + b.low + b.close) / 3);
    const centre = ema(typical, 10);
    const gaps = centre.map((c, k) => typical[k + 9] - c);
    const distance = ema(gaps.map(Math.abs), 10);
    const waves = ema(distance.map((d, k) => gaps[k + 9] / (0.015 * d)), 21);

    const series = wave(bars);
    const last = series[119]!;

    expect(last.wave).toBeCloseTo(waves[waves.length - 1], 6);
    expect(last.signal).toBeCloseTo(mean(waves.slice(-4)), 6);
    expect(last.histogram).toBeCloseTo(last.wave! - last.signal!, 9);
    // 10 + 10 + 21 bars, each average starting on the last one's first.
    expect(series[37]).toBeNull();
    expect(Object.keys(series[38]!)).toEqual(['wave']);
    expect(Object.keys(series[41]!)).toEqual(['wave', 'signal', 'histogram']);
  });

  it('rests at zero in a market that does not move, whatever its price rounds to', () => {
    const still = Array.from({ length: 80 }, (_, i) => bar(i, 0.1 + 0.2, 0));

    expect(wave(still)[79]).toEqual({ wave: 0, signal: 0, histogram: 0 });
  });
});
