import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { indicatorSource } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { registerBuiltInIndicators } from '../registry.js';
import { ZigZagIndicator } from '../overlay/ZigZag.js';
import { indicatorConfig } from './fixtures.js';
import { expectSameOutput, makeBars, tick } from './tickParity.js';

/** The default swing, and ones small enough for a walk of 1% bars to turn often, or at every bar. */
const CASES = [{}, { deviation: 2 }, { deviation: 0.5 }, { deviation: 0.05 }];

/** Ticks that leave the swing as it is, extend it, turn it, and take the turn back. */
const TICKS = [1.002, 0.995, 1.08, 0.9, 1.0, 1.3, 0.7, 1.001];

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

/** The same swing points on the same bars, and the same list of them for the line. */
function expectTheSame(actual: IndicatorOutput, expected: IndicatorOutput): void {
  expect(actual.series).toEqual(expected.series);
  expect([...actual.values.entries()]).toEqual([...expected.values.entries()]);
  expect(actual.meta).toEqual(expected.meta);
}

describe.each(CASES)('zigzag %j on a tick', (params) => {
  const plugin = new ZigZagIndicator();
  const config = indicatorConfig('zigzag', params);
  const whole = (bars: OHLCBar[]) => plugin.calculate(bars, config);

  it('reads the last bars alone, and gives what all the bars give', () => {
    const bars = makeBars(600);
    const prev = whole(bars);
    const ticked = [...bars];
    ticked[599] = tick(bars[599], 1.013);
    const seen = watched(ticked);

    const out = plugin.update(seen.bars, config, prev, 599);

    expect(out, 'should resume, not decline').toBe(prev);
    expect(seen.read.size).toBeLessThan(20);
    expectTheSame(out!, whole(ticked));
  });

  it('stays what all the bars give as ticks extend the swing, turn it and take the turn back', () => {
    const first = makeBars(600);
    const out = whole(first);
    for (const f of TICKS) {
      const bars = [...first];
      bars[599] = tick(first[599], f);
      expect(plugin.update(bars, config, out, 599)).toBe(out);
      expectTheSame(out, whole(bars));
    }
  });

  it('follows a bar closing, a new bar, and several bars at once', () => {
    const all = makeBars(640);
    const prev = whole(all.slice(0, 600));
    const after = all.slice(0, 601);
    after[599] = tick(all[599], 0.9);

    expect(plugin.update(after, config, prev, 599)).toBe(prev);
    expectTheSame(prev, whole(after));
    const more = [...after, ...all.slice(601)];
    expect(plugin.update(more, config, prev, 600)).toBe(prev);
    expectTheSame(prev, whole(more));
    // The last bar closed far from where it was, then a quiet bar comes under its high and only that one is asked for:
    // it is taken from the swing as the closed bar left it, not as it was before that bar.
    const spiked = [...more];
    spiked[639] = tick(more[639], 1.5);
    expect(plugin.update(spiked, config, prev, 639)).toBe(prev);
    const close = spiked[639].close;
    const next = [...spiked, { time: spiked[639].time + 60_000, open: close * 0.9999, high: close * 0.9999, low: close * 0.9998, close: close * 0.9998, volume: 10 }];
    expect(plugin.update(next, config, prev, 640)).toBe(prev);
    expectTheSame(prev, whole(next));
    for (const f of [0.8, 1.01, 1.4]) {
      const ticked = [...next];
      ticked[640] = tick(next[640], f);
      expect(plugin.update(ticked, config, prev, 640)).toBe(prev);
      expectTheSame(prev, whole(ticked));
    }
  });

  it('grows from its first bars, a bar and a tick at a time, as all the bars give', () => {
    const all = makeBars(160);
    let out = whole(all.slice(0, 1));
    for (let n = 2; n <= all.length; n++) {
      const bars = all.slice(0, n);
      out = plugin.update(bars, config, out, n - 2) ?? whole(bars);
      expectTheSame(out, whole(bars));
      const ticked = [...bars];
      ticked[n - 1] = tick(bars[n - 1], TICKS[n % TICKS.length]);
      const resumed = plugin.update(ticked, config, out, n - 1);
      if (n > 3) expect(resumed, `a tick at ${n} bars should resume`).toBe(out);
      out = resumed ?? whole(ticked);
      expectTheSame(out, whole(ticked));
      all[n - 1] = ticked[n - 1];
    }
  });

  it.each([450, 3])('declines a bar corrected at %i, before the one its state is of', (k) => {
    const bars = makeBars(600);
    const prev = whole(bars);
    const corrected = [...bars];
    corrected[k] = { ...tick(bars[k], 0.97), high: bars[k].high * 1.01 };

    expect(plugin.update(corrected, config, prev, k)).toBeNull();
  });

  it('goes on from an output a worker computed, given the state sent with it', () => {
    const bars = makeBars(600);
    const inWorker = whole(bars);
    const adopted: IndicatorOutput = { values: whole(bars).values, series: structuredClone(inWorker.series), meta: structuredClone(inWorker.meta) };
    plugin.adoptWorkerState(adopted, structuredClone(plugin.workerState(inWorker)));
    const ticked = [...bars];
    ticked[599] = tick(bars[599], 0.9);

    expect(plugin.update(ticked, config, adopted, 599)).toBe(adopted);
    expectTheSame(adopted, whole(ticked));
  });

  it('keeps no state sent for another bar than the output ends at', () => {
    const bars = makeBars(600);
    const shorter = whole(bars.slice(0, 500));
    const adopted = whole(bars);
    const copy: IndicatorOutput = { values: adopted.values, series: adopted.series, meta: adopted.meta };
    plugin.adoptWorkerState(copy, structuredClone(plugin.workerState(shorter)));

    expect(plugin.update(bars, config, copy, 599)).toBeNull();
  });

  it('declines past the end of what it has, and an output it did not make', () => {
    const bars = makeBars(600);
    const prev = whole(bars.slice(0, 100));
    const copy: IndicatorOutput = { values: prev.values, series: prev.series, meta: prev.meta };

    expect(plugin.update(bars, config, prev, 250)).toBeNull();
    expect(plugin.update(bars.slice(0, 100), config, copy, 99)).toBeNull();
  });
});

describe('zigzag in an engine', () => {
  it('says a tick may move a swing any number of bars back', () => {
    expect(new ZigZagIndicator().revisesBefore()).toBe(Infinity);
  });

  it('follows ticks and new bars as all the bars computed again do, and so does an average of its swings', () => {
    const all = makeBars(420);
    let bars = all.slice(0, 400);
    const live = new IndicatorEngine();
    registerBuiltInIndicators(live);
    const swings = live.addIndicator('zigzag', { deviation: 0.5 }, bars)!;
    const average = live.addIndicator('sma', { period: 3, source: indicatorSource(swings, 'pivot') }, bars)!;
    for (let n = 400; n <= 420; n++) {
      bars = [...all.slice(0, n)];
      live.recalculateFrom(bars, Math.max(0, n - 2));
      bars[n - 1] = tick(bars[n - 1], TICKS[n % TICKS.length]);
      live.recalculateFrom(bars, n - 1);
      all[n - 1] = bars[n - 1];
    }

    const fresh = new IndicatorEngine();
    registerBuiltInIndicators(fresh);
    const swingsAgain = fresh.addIndicator('zigzag', { deviation: 0.5 }, bars)!;
    const averageAgain = fresh.addIndicator('sma', { period: 3, source: indicatorSource(swingsAgain, 'pivot') }, bars)!;
    expect(live.getOutput(swings)!.series).toEqual(fresh.getOutput(swingsAgain)!.series);
    expect(live.getOutput(swings)!.meta).toEqual(fresh.getOutput(swingsAgain)!.meta);
    expect(live.getOutput(average)!.series!.some((point) => point !== null)).toBe(true);
    expectSameOutput(live.getOutput(average)!, fresh.getOutput(averageAgain)!);
  });
});
