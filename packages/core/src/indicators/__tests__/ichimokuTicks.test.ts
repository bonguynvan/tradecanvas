import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { registerBuiltInIndicators } from '../registry.js';
import { IchimokuIndicator } from '../overlay/Ichimoku.js';
import { indicatorConfig } from './fixtures.js';
import { expectSameOutput, makeBars, tick } from './tickParity.js';

type Params = Record<string, number>;

/** The default lines, no displacement, one longer than every window, and windows of one bar. */
const CASES: Params[] = [
  {},
  { displacement: 0 },
  { tenkan: 3, kijun: 5, senkou: 8, displacement: 40 },
  { tenkan: 1, kijun: 1, senkou: 1, displacement: 1 },
  { tenkan: 30, kijun: 4, senkou: 12, displacement: 7 },
];

/** `bars`, and which of them were read since. */
function watched(bars: OHLCBar[]): { bars: OHLCBar[]; read: Set<number> } {
  const read = new Set<number>();
  const proxy = new Proxy(bars, {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/.test(key)) read.add(Number(key));
      return Reflect.get(target, key, receiver);
    },
  });
  return { bars: proxy, read };
}

/** The same points, cloud ahead and what a reader of `meta` gets, to the last digit. */
function expectTheSame(actual: IndicatorOutput, expected: IndicatorOutput): void {
  expect(actual.series).toEqual(expected.series);
  expect([...actual.values.entries()]).toEqual([...expected.values.entries()]);
  expect(actual.ahead).toEqual(expected.ahead);
  expect(actual.meta).toEqual(expected.meta);
}

describe.each(CASES)('ichimoku %j on a tick', (params) => {
  const plugin = new IchimokuIndicator();
  const config = indicatorConfig('ichimoku', params);
  const whole = (bars: OHLCBar[]) => plugin.calculate(bars, config);

  it('reads the end of the bars alone, and gives what all the bars give', () => {
    const bars = makeBars(600);
    const prev = whole(bars);
    const ticked = [...bars];
    ticked[ticked.length - 1] = tick(bars[bars.length - 1], 1.013);
    const seen = watched(ticked);

    const out = plugin.update(seen.bars, config, prev, ticked.length - 1);

    expect(out, 'should resume, not decline').toBe(prev);
    expect(seen.read.size).toBeLessThan(bars.length / 3);
    expectTheSame(out!, whole(ticked));
  });

  it('moves the lagging span of the bar the displacement back, and says how far back it writes', () => {
    const displacement = params.displacement ?? 26;
    const bars = makeBars(600);
    const prev = whole(bars);
    const ticked = [...bars];
    ticked[599] = tick(bars[599], 1.05);

    plugin.update(ticked, config, prev, 599);

    expect(plugin.revisesBefore(config)).toBe(displacement);
    expect(prev.series![599 - displacement]!.chikou).toBe(ticked[599].close);
  });

  it('stays what all the bars give over many ticks', () => {
    let bars = makeBars(600);
    const out = whole(bars);
    for (const f of [1.002, 0.995, 1.01, 0.98, 1.004, 1.0]) {
      bars = [...bars];
      bars[bars.length - 1] = tick(bars[bars.length - 1], f);
      expect(plugin.update(bars, config, out, bars.length - 1)).toBe(out);
    }
    expectTheSame(out, whole(bars));
  });

  it('follows a bar closing, a new bar, and several bars at once', () => {
    const all = makeBars(640);
    const prev = whole(all.slice(0, 600));
    const after = all.slice(0, 601);
    after[599] = tick(all[599], 0.997);

    expect(plugin.update(after, config, prev, 599)).toBe(prev);
    expectTheSame(prev, whole(after));
    const more = [...after, ...all.slice(601)];
    expect(plugin.update(more, config, prev, 600)).toBe(prev);
    expectTheSame(prev, whole(more));
  });

  it('grows from its first bar, a bar and a tick at a time, as all the bars give', () => {
    const all = makeBars(170);
    let out = whole(all.slice(0, 1));
    for (let n = 2; n <= all.length; n++) {
      const bars = all.slice(0, n);
      out = plugin.update(bars, config, out, n - 2) ?? whole(bars);
      expectTheSame(out, whole(bars));
      const ticked = [...bars];
      ticked[n - 1] = tick(bars[n - 1], n % 2 ? 1.006 : 0.994);
      out = plugin.update(ticked, config, out, n - 1) ?? whole(ticked);
      expectTheSame(out, whole(ticked));
      all[n - 1] = ticked[n - 1];
    }
  });

  it('follows a bar corrected some way back', () => {
    const bars = makeBars(600);
    const prev = whole(bars);
    const corrected = [...bars];
    corrected[450] = { ...tick(bars[450], 0.97), high: bars[450].high * 1.01 };

    const out = plugin.update(corrected, config, prev, 450) ?? whole(corrected);

    expectTheSame(out, whole(corrected));
  });

  it('declines near the first bars, past the end of what it has, and a bar at another time', () => {
    const bars = makeBars(600);
    const prev = whole(bars.slice(0, 100));
    const moved = bars.slice(0, 100);
    moved[99] = { ...moved[99], time: moved[99].time + 1 };

    expect(plugin.update(bars.slice(0, 100), config, prev, 1)).toBeNull();
    expect(plugin.update(bars, config, prev, 250)).toBeNull();
    expect(plugin.update(moved, config, prev, 99)).toBeNull();
  });
});

describe('ichimoku in an engine', () => {
  it('follows ticks and new bars as all the bars computed again do, and so does an average of its lagging span', () => {
    const all = makeBars(410);
    let bars = all.slice(0, 400);
    const live = new IndicatorEngine();
    registerBuiltInIndicators(live);
    const cloud = live.addIndicator('ichimoku', {}, bars)!;
    const average = live.addIndicator('sma', { period: 5, source: `ind:${cloud}:chikou` }, bars)!;
    for (let n = 400; n <= 410; n++) {
      bars = [...all.slice(0, n)];
      live.recalculateFrom(bars, Math.max(0, n - 2));
      bars[n - 1] = tick(bars[n - 1], n % 2 ? 1.004 : 0.996);
      live.recalculateFrom(bars, n - 1);
      all[n - 1] = bars[n - 1];
    }

    const fresh = new IndicatorEngine();
    registerBuiltInIndicators(fresh);
    const cloudAgain = fresh.addIndicator('ichimoku', {}, bars)!;
    const averageAgain = fresh.addIndicator('sma', { period: 5, source: `ind:${cloudAgain}:chikou` }, bars)!;
    expect(live.getOutput(cloud)!.series).toEqual(fresh.getOutput(cloudAgain)!.series);
    expect(live.getOutput(cloud)!.ahead).toEqual(fresh.getOutput(cloudAgain)!.ahead);
    expect(live.getOutput(average)!.series!.some((point) => point !== null)).toBe(true);
    // An average goes on from its sum: the same within rounding, as on the bars' own closes.
    expectSameOutput(live.getOutput(average)!, fresh.getOutput(averageAgain)!);
  });
});
