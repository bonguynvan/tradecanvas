import { expect } from 'vitest';
import type { IndicatorOutput, OHLCBar } from '@tradecanvas/commons';

/** Deterministic random walk so failures are reproducible. */
export function makeBars(n: number, seed = 7): OHLCBar[] {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const bars: OHLCBar[] = [];
  let price = 100;
  for (let i = 0; i < n; i++) {
    const open = price;
    const close = open * (1 + (rnd() - 0.5) * 0.02);
    bars.push({
      time: 1_700_000_000_000 + i * 60_000,
      open,
      close,
      high: Math.max(open, close) * (1 + rnd() * 0.005),
      low: Math.min(open, close) * (1 - rnd() * 0.005),
      volume: 10 + rnd() * 1000,
    });
    price = close;
  }
  return bars;
}

/** A forming bar's next tick: same time, new close/high/low/volume. */
export function tick(bar: OHLCBar, factor: number): OHLCBar {
  const close = bar.close * factor;
  return {
    ...bar,
    close,
    high: Math.max(bar.high, close),
    low: Math.min(bar.low, close),
    volume: bar.volume + 25,
  };
}

/** The same points at the same bars, each value within rounding of the other's. */
export function expectSameOutput(actual: IndicatorOutput, expected: IndicatorOutput): void {
  const a = actual.series!;
  const e = expected.series!;
  expect(a.length).toBe(e.length);
  for (let i = 0; i < e.length; i++) {
    const ev = e[i];
    const av = a[i];
    if (!ev) {
      expect(av ?? null, `bar ${i} should be empty`).toBeNull();
      continue;
    }
    expect(av, `bar ${i} should have a value`).toBeTruthy();
    expect(Object.keys(av!).sort()).toEqual(Object.keys(ev).sort());
    for (const key of Object.keys(ev)) {
      const x = av![key]!;
      const y = ev[key]!;
      expect(Math.abs(x - y), `bar ${i} key ${key}: ${x} vs ${y}`).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(y)));
    }
  }
  expect(actual.values.size).toBe(expected.values.size);
  for (const t of expected.values.keys()) expect(actual.values.has(t)).toBe(true);
}
