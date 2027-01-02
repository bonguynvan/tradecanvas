import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlugin, OHLCBar } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { registerBuiltInIndicators } from '../registry.js';
import { indicatorConfig } from './fixtures.js';
import { makeBars, tick } from './tickParity.js';
import { workerPlugins } from '../worker/workerHandler.js';

type Params = Record<string, number | string>;
/** A plugin that keeps a state beside each output, and hands it over from a worker. */
type Stateful = IndicatorPlugin & { workerState(output: IndicatorOutput): unknown; adoptWorkerState(output: IndicatorOutput, state: unknown): void };

const FIRST_TIME = makeBars(1)[0].time;
const MINUTE = 60_000;

/**
 * Each indicator that carries a state from bar to bar, with its default
 * settings and with ones that take its other paths: a period of one bar, a
 * total that starts over each session, an anchor some bars in.
 */
const CASES: [string, Params][] = [
  ['ad', {}],
  ['pvt', {}],
  ['wad', {}],
  ['asi', {}], ['asi', { limit: 0.5 }],
  ['fi', { period: 13 }], ['fi', { period: 1 }], ['fi', { period: 40 }],
  ['elderray', { period: 13 }], ['elderray', { period: 1 }],
  ['chaikinOsc', { fast: 3, slow: 10 }], ['chaikinOsc', { fast: 10, slow: 3 }],
  ['keltner', {}], ['keltner', { emaPeriod: 5, atrPeriod: 20 }], ['keltner', { emaPeriod: 30, atrPeriod: 3, multiplier: 2.5 }],
  ['psar', {}], ['psar', { step: 0.05, max: 0.3 }],
  ['supertrend', {}], ['supertrend', { period: 1 }], ['supertrend', { period: 30, multiplier: 4.5 }],
  ['voldelta', {}], ['voldelta', { mode: 1 }], ['voldelta', { mode: 1, anchor: 'session' }], ['voldelta', { mode: 1, anchor: 'week' }],
  ['avwap', {}], ['avwap', { anchorTime: FIRST_TIME + 50 * MINUTE }], ['avwap', { anchorTime: FIRST_TIME + 9000 * MINUTE }],
  ['svwap', {}], ['svwap', { bands: 3 }], ['svwap', { bands: 0 }],
  ['tema', { period: 20 }], ['tema', { period: 1 }], ['tema', { period: 45 }],
  ['trix', {}], ['trix', { period: 4, signal: 20 }],
  ['tsi', {}], ['tsi', { longPeriod: 5, shortPeriod: 30, signalPeriod: 12 }],
  ['ppo', {}], ['ppo', { fast: 30, slow: 8, signal: 4 }], ['ppo', { fast: 1, slow: 1, signal: 1 }],
  ['sroc', {}], ['sroc', { ema: 30, roc: 5 }], ['sroc', { ema: 2, roc: 60 }],
  ['nvi', {}], ['nvi', { signal: 20 }],
  ['pvi', {}], ['pvi', { signal: 1 }],
  ['adx', {}], ['adx', { period: 1 }], ['adx', { period: 30 }],
  ['rmi', {}], ['rmi', { period: 3, momentum: 1 }], ['rmi', { period: 30, momentum: 12 }],
  ['pgo', {}], ['pgo', { period: 1 }], ['pgo', { period: 40 }],
  ['kvo', {}], ['kvo', { fast: 5, slow: 3, signal: 1 }],
  ['massindex', {}], ['massindex', { ema: 1, sum: 1 }], ['massindex', { ema: 20, sum: 40 }],
  ['chaikinvol', {}], ['chaikinvol', { ema: 1, roc: 1 }], ['chaikinvol', { ema: 25, roc: 30 }],
  ['smi', {}], ['smi', { period: 1, smooth: 1, signal: 1 }], ['smi', { period: 30, smooth: 8, signal: 12 }],
  ['smiergodic', {}], ['smiergodic', { short: 1, long: 1, signal: 1 }], ['smiergodic', { short: 12, long: 30, signal: 9 }],
  ['fisher', {}], ['fisher', { period: 1 }], ['fisher', { period: 40 }],
  ['rvix', {}], ['rvix', { period: 2, smooth: 1 }], ['rvix', { period: 30, smooth: 5 }],
  ['chandelier', {}], ['chandelier', { period: 1 }], ['chandelier', { period: 40, multiplier: 1.5 }],
  ['volindex', {}], ['volindex', { period: 1, mult: 0.5 }], ['volindex', { period: 30, mult: 5 }],
  ['stochrsi', {}], ['stochrsi', { rsiPeriod: 1, stochPeriod: 1, k: 1, d: 1 }], ['stochrsi', { rsiPeriod: 20, stochPeriod: 30, k: 5, d: 7 }],
  ['crsi', {}], ['crsi', { rsiPeriod: 1, streakPeriod: 1, rankPeriod: 1 }], ['crsi', { rsiPeriod: 10, streakPeriod: 5, rankPeriod: 30 }],
  ['stc', {}], ['stc', { fast: 5, slow: 12, cycle: 1 }], ['stc', { fast: 50, slow: 23, cycle: 25 }],
  ['sonar', {}], ['sonar', { period: 1, lookback: 1, signal: 1 }], ['sonar', { period: 30, lookback: 25, signal: 4 }],
  ['chopzone', {}],
  ['wavetrend', {}], ['wavetrend', { channel: 2, average: 1, signal: 1 }], ['wavetrend', { channel: 30, average: 8, signal: 12 }],
  ['alligator', {}], ['alligator', { jaw: 1, teeth: 1, lips: 1, jawShift: 0, teethShift: 0, lipsShift: 0 }], ['alligator', { jaw: 30, teeth: 4, lips: 9, jawShift: 2, teethShift: 20, lipsShift: 0 }],
  ['gmma', {}],
  ['binarywave', {}], ['binarywave', { ma: 1, fast: 1, slow: 1, signal: 1, roc: 1, stoch: 1 }], ['binarywave', { ma: 40, fast: 30, slow: 8, signal: 5, roc: 25, stoch: 30 }],
  ['mtfma', { timeframe: '5m', period: 3 }], ['mtfma', { timeframe: '15m', period: 1 }], ['mtfma', { timeframe: '1h', period: 2 }],
];

/** More bars than any guard here waits for: the spacing's 64, a slow length of 26, a stop's first two, twice a length of 30. */
const SETTLED = 70;

const PLUGINS = workerPlugins();

function pluginOf(id: string): Stateful {
  const plugin = PLUGINS.get(id);
  if (!plugin) throw new Error(`no built-in named ${id}`);
  return plugin as Stateful;
}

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

/** The same points, to the last digit: a tick takes the steps all the bars take. */
function expectTheSame(actual: IndicatorOutput, expected: IndicatorOutput): void {
  expect(actual.series).toEqual(expected.series);
  expect([...actual.values.entries()]).toEqual([...expected.values.entries()]);
}

describe.each(CASES)('%s %j on a tick', (id, params) => {
  const plugin = pluginOf(id);
  const config = indicatorConfig(id, params);
  const whole = (bars: OHLCBar[]) => plugin.calculate(bars, config);

  it('reads the last bars alone, and gives what all the bars give', () => {
    const bars = makeBars(300);
    const prev = whole(bars);
    const ticked = [...bars];
    ticked[ticked.length - 1] = tick(bars[bars.length - 1], 1.013);
    const seen = watched(ticked);

    const out = plugin.update!(seen.bars, config, prev, ticked.length - 1);

    expect(out, 'should resume, not decline').toBe(prev);
    // The bars before the last a step looks back at, and those a series' spacing is read off: never all of them.
    expect(seen.read.size).toBeLessThan(bars.length / 3);
    expectTheSame(out!, whole(ticked));
  });

  it('stays what all the bars give over many ticks', () => {
    let bars = makeBars(300);
    const out = whole(bars);
    for (const f of [1.002, 0.995, 1.01, 0.98, 1.004, 1.0]) {
      bars = [...bars];
      bars[bars.length - 1] = tick(bars[bars.length - 1], f);
      expect(plugin.update!(bars, config, out, bars.length - 1)).toBe(out);
    }
    expectTheSame(out, whole(bars));
  });

  it('follows a bar closing: its last tick, then a new bar, then that one ticking', () => {
    const all = makeBars(301);
    const prev = whole(all.slice(0, 300));
    const after = [...all];
    after[299] = tick(all[299], 0.997);

    expect(plugin.update!(after, config, prev, after.length - 2)).toBe(prev);
    expectTheSame(prev, whole(after));
    const ticked = [...after];
    ticked[300] = tick(after[300], 1.02);
    expect(plugin.update!(ticked, config, prev, 300)).toBe(prev);
    expectTheSame(prev, whole(ticked));
  });

  it('follows several bars coming at once, and a bar after an unchanged one', () => {
    const all = makeBars(330);
    const prev = whole(all.slice(0, 300));

    expect(plugin.update!(all.slice(0, 320), config, prev, 299)).toBe(prev);
    expectTheSame(prev, whole(all.slice(0, 320)));
    // The last bar closed as it was: only the new ones are asked for.
    expect(plugin.update!(all, config, prev, 320)).toBe(prev);
    expectTheSame(prev, whole(all));
  });

  it('grows from its first bar, a bar and a tick at a time, as all the bars give', () => {
    const all = makeBars(140);
    let out = whole(all.slice(0, 1));
    for (let n = 2; n <= all.length; n++) {
      const bars = all.slice(0, n);
      out = plugin.update!(bars, config, out, n - 2) ?? whole(bars);
      expectTheSame(out, whole(bars));
      const ticked = [...bars];
      ticked[n - 1] = tick(bars[n - 1], n % 2 ? 1.006 : 0.994);
      const resumed = plugin.update!(ticked, config, out, n - 1);
      // Past the bars a first point or a spacing is read off, a tick never falls back to all the bars.
      if (n > SETTLED) expect(resumed, `a tick at ${n} bars should resume`).toBe(out);
      out = resumed ?? whole(ticked);
      expectTheSame(out, whole(ticked));
      // The next bar comes after the tick, not after the bar as first drawn.
      all[n - 1] = ticked[n - 1];
    }
  });

  it('grows a bar at a time when the new bar alone is asked for, as all the bars give', () => {
    // The bar that makes a series long enough for its first points may give them to the bars before it too.
    const all = makeBars(140);
    let out = whole(all.slice(0, 1));
    for (let n = 2; n <= all.length; n++) {
      const bars = all.slice(0, n);
      out = plugin.update!(bars, config, out, n - 1) ?? whole(bars);
      expectTheSame(out, whole(bars));
    }
  });

  it.each([250, 120, 3])('declines a bar corrected at %i, before the one its state is of', (k) => {
    const bars = makeBars(300);
    const prev = whole(bars);
    const corrected = [...bars];
    corrected[k] = { ...tick(bars[k], 0.97), high: bars[k].high * 1.01 };

    expect(plugin.update!(corrected, config, prev, k)).toBeNull();
  });

  it('declines when the last bar was replaced by one at another time', () => {
    const bars = makeBars(300);
    const prev = whole(bars);
    const moved = [...bars];
    moved[moved.length - 1] = { ...bars[bars.length - 1], time: bars[bars.length - 1].time + 1 };

    const pointed = prev.series![moved.length - 1] !== null;
    const out = plugin.update!(moved, config, prev, moved.length - 1);

    // With no point at the bar, nothing of it is kept under its time: it may go on.
    if (pointed) expect(out).toBeNull();
    else expectTheSame(out ?? whole(moved), whole(moved));
  });

  it('declines past the end of what it has, and an output it did not make', () => {
    const bars = makeBars(300);
    const prev = whole(bars.slice(0, 100));
    const copy: IndicatorOutput = { values: prev.values, series: prev.series };

    expect(plugin.update!(bars, config, prev, 250)).toBeNull();
    expect(plugin.update!(bars.slice(0, 100), config, copy, 99)).toBeNull();
  });

  it('goes on from an output a worker computed, given the state sent with it', () => {
    const bars = makeBars(300);
    const inWorker = whole(bars);
    const onPage: IndicatorOutput = structuredClone({ values: new Map(inWorker.values.entries()), series: inWorker.series }) as never;
    const adopted: IndicatorOutput = { values: whole(bars).values, series: onPage.series };
    plugin.adoptWorkerState(adopted, structuredClone(plugin.workerState(inWorker)));
    const ticked = [...bars];
    ticked[ticked.length - 1] = tick(bars[bars.length - 1], 0.985);

    expect(plugin.update!(ticked, config, adopted, ticked.length - 1)).toBe(adopted);
    expectTheSame(adopted, whole(ticked));
  });
});

describe('a running indicator whose periods are read off the bars', () => {
  const DAY = 86_400_000;
  const HOUR = 3_600_000;

  /** Days at midnight, then a bar six hours after the last: the series is no longer one of days. */
  function daysThenHours(days: number): { before: OHLCBar[]; after: OHLCBar[] } {
    const start = Date.UTC(2025, 0, 6);
    const before = makeBars(days).map((bar, i) => ({ ...bar, time: start + i * DAY }));
    const last = before[days - 1];
    return { before, after: [...before, { ...last, time: last.time + 6 * HOUR }] };
  }

  it.each([
    ['svwap', { bands: 2 }],
    ['voldelta', { mode: 1, anchor: 'session' }],
    ['voldelta', { mode: 1, anchor: 'week' }],
    ['mtfma', { timeframe: '1w', period: 2 }],
    ['mtfma', { timeframe: '1d', period: 3 }],
  ] as [string, Params][])('%s %j computes all the bars again while a bar to come may still change how they are read', (id, params) => {
    const plugin = pluginOf(id);
    const config = { ...indicatorConfig(id, params), exchangeTimeZone: 'America/New_York' };
    // One bar short of those the spacing is read off, then the bar that fills them, and one past.
    for (const days of [20, 62, 63]) {
      const { before, after } = daysThenHours(days);
      const prev = plugin.calculate(before, config);

      const out = plugin.update!(after, config, prev, days) ?? plugin.calculate(after, config);

      expectTheSame(out, plugin.calculate(after, config));
    }
  });

  it('svwap goes on from the bars the spacing was read off, once it has them all', () => {
    const plugin = pluginOf('svwap');
    const config = indicatorConfig('svwap', { bands: 2 });
    const { before, after } = daysThenHours(64);
    const prev = plugin.calculate(before, config);

    expect(plugin.update!(after, config, prev, 64)).toBe(prev);
    expectTheSame(prev, plugin.calculate(after, config));
  });
});

/** Bars of kinds a walk never gives: no volume, no range, no move, times in seconds, a bar a day. */
const AWKWARD: [string, (bars: OHLCBar[]) => OHLCBar[]][] = [
  ['no volume', (bars) => bars.map((bar) => ({ ...bar, volume: 0 }))],
  ['no range', (bars) => bars.map((bar) => ({ ...bar, open: bar.close, high: bar.close, low: bar.close }))],
  ['one price', (bars) => bars.map((bar) => ({ ...bar, open: 50, high: 50, low: 50, close: 50 }))],
  ['times in seconds', (bars) => bars.map((bar) => ({ ...bar, time: bar.time / 1000 }))],
  ['a bar a day', (bars) => bars.map((bar, i) => ({ ...bar, time: Date.UTC(2024, 0, 1) + i * 86_400_000 }))],
  ['a bar every four hours', (bars) => bars.map((bar, i) => ({ ...bar, time: Date.UTC(2024, 0, 1) + i * 4 * 3_600_000 }))],
];

describe.each(AWKWARD)('a running indicator on bars with %s', (_kind, shape) => {
  it.each(CASES)('%s %j gives on ticks and new bars what all the bars give', (id, params) => {
    const plugin = pluginOf(id);
    const config = indicatorConfig(id, params);
    const all = shape(makeBars(130));
    let bars = all.slice(0, 120);
    const out = plugin.calculate(bars, config);
    for (let n = 120; n <= 130; n++) {
      bars = all.slice(0, n);
      expect(plugin.update!(bars, config, out, Math.max(119, n - 2)), 'should resume').toBe(out);
      bars[n - 1] = { ...bars[n - 1], close: bars[n - 1].close * 1.001, high: Math.max(bars[n - 1].high, bars[n - 1].close * 1.001), volume: bars[n - 1].volume * 2 };
      expect(plugin.update!(bars, config, out, n - 1), 'should resume').toBe(out);
      all[n - 1] = bars[n - 1];
      expectTheSame(out, plugin.calculate(bars, config));
    }
  });
});

describe('a running indicator in an engine', () => {
  const IDS = [...new Set(CASES.map(([id]) => id))];

  it('follows ticks and new bars as all the bars computed again do', () => {
    const all = makeBars(310);
    let bars = all.slice(0, 300);
    const live = new IndicatorEngine();
    registerBuiltInIndicators(live);
    const ids = IDS.map((id) => live.addIndicator(id, {}, bars));
    for (let n = 300; n <= 310; n++) {
      bars = [...all.slice(0, n)];
      live.recalculateFrom(bars, Math.max(0, n - 2));
      bars[n - 1] = tick(bars[n - 1], n % 2 ? 1.004 : 0.996);
      live.recalculateFrom(bars, n - 1);
      all[n - 1] = bars[n - 1];
    }

    const fresh = new IndicatorEngine();
    registerBuiltInIndicators(fresh);
    IDS.forEach((id, k) => {
      const again = fresh.addIndicator(id, {}, bars);
      expect(live.getOutput(ids[k])!.series, id).toEqual(fresh.getOutput(again)!.series);
    });
  });
});
