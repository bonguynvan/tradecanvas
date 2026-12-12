import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { VolumeProfileIndicator } from '../panel/VolumeProfile.js';
import { indicatorConfig } from './fixtures.js';
import { makeBars, tick } from './tickParity.js';

const CASES = [{}, { rows: 1 }, { rows: 200 }];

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

/** The same rows, to the last digit, and a place for every bar. */
function expectTheSame(actual: IndicatorOutput, expected: IndicatorOutput): void {
  expect(actual.series).toEqual(expected.series);
  expect([...actual.values.entries()]).toEqual([...expected.values.entries()]);
  expect(actual.meta).toEqual(expected.meta);
}

/** The bar as it would be with nothing of it outside the prices `bars` already cover. */
function inside(bar: OHLCBar, factor: number): OHLCBar {
  return { ...bar, close: bar.low + (bar.high - bar.low) * factor, volume: bar.volume + 40 };
}

describe.each(CASES)('volume profile %j on a tick', (params) => {
  const plugin = new VolumeProfileIndicator();
  const config = indicatorConfig('volumeProfile', params);
  const whole = (bars: OHLCBar[]) => plugin.calculate(bars, config);

  it('adds the last bar to the rows of the bars before it, reading that bar alone', () => {
    const bars = makeBars(600);
    const prev = whole(bars);
    const ticked = [...bars];
    ticked[599] = inside(bars[599], 0.25);
    const seen = watched(ticked);

    const out = plugin.update(seen.bars, config, prev, 599);

    expect(out, 'should resume, not decline').toBe(prev);
    expect([...seen.read]).toEqual([599]);
    expectTheSame(out!, whole(ticked));
  });

  it('stays what all the bars give over many ticks between the prices the bars cover', () => {
    const first = makeBars(600);
    const out = whole(first);
    for (const f of [0.1, 0.9, 0.5, 0, 1, 0.33]) {
      const bars = [...first];
      bars[599] = inside(first[599], f);
      expect(plugin.update(bars, config, out, 599)).toBe(out);
      expectTheSame(out, whole(bars));
    }
  });

  it('computes all the bars again when a tick moves the highest or the lowest price, and goes on after', () => {
    const first = makeBars(600);
    let out = whole(first);
    // Past every high, back inside, below every low, inside again.
    for (const f of [3, 1.001, 0.2, 0.999, 1.5, 1.5, 1.0]) {
      const bars = [...first];
      bars[599] = tick(first[599], f);
      out = plugin.update(bars, config, out, 599) ?? whole(bars);
      expectTheSame(out, whole(bars));
    }
    const calm = [...first];
    calm[599] = inside(first[599], 0.6);
    out = plugin.update(calm, config, out, 599) ?? whole(calm);
    expectTheSame(out, whole(calm));
    const again = [...first];
    again[599] = inside(first[599], 0.4);
    expect(plugin.update(again, config, out, 599), 'between the same prices as before, it resumes').toBe(out);
    expectTheSame(out, whole(again));
  });

  it('follows a bar closing, a new bar, and several bars at once', () => {
    const all = makeBars(640);
    let out = whole(all.slice(0, 600));
    const after = all.slice(0, 601);
    after[599] = inside(all[599], 0.7);

    out = plugin.update(after, config, out, 599) ?? whole(after);
    expectTheSame(out, whole(after));
    out = plugin.update(all, config, out, 600) ?? whole(all);
    expectTheSame(out, whole(all));
    const ticked = [...all];
    ticked[639] = inside(all[639], 0.2);
    expect(plugin.update(ticked, config, out, 639)).toBe(out);
    expectTheSame(out, whole(ticked));
  });

  it('goes on resuming after the bar with the highest price closes', () => {
    const bars = makeBars(600);
    bars[599] = { ...bars[599], high: bars[599].high * 4 };
    const out = whole(bars);
    const next = [...bars, inside({ ...bars[598], time: bars[599].time + 60_000 }, 0.5)];

    expect(plugin.update(next, config, out, 600)).toBe(out);
    expectTheSame(out, whole(next));
    const ticked = [...next];
    ticked[600] = inside(next[600], 0.8);
    // The bar that closed is among the bars before the last now: its high is still the rows' top.
    expect(plugin.update(ticked, config, out, 600)).toBe(out);
    expectTheSame(out, whole(ticked));
  });

  it('grows from its first bar, a bar and a tick at a time, as all the bars give', () => {
    const all = makeBars(120);
    let out = whole(all.slice(0, 1));
    for (let n = 2; n <= all.length; n++) {
      const bars = all.slice(0, n);
      out = plugin.update(bars, config, out, n - 2) ?? whole(bars);
      expectTheSame(out, whole(bars));
      const ticked = [...bars];
      ticked[n - 1] = n % 3 ? inside(bars[n - 1], 0.3) : tick(bars[n - 1], 1.02);
      out = plugin.update(ticked, config, out, n - 1) ?? whole(ticked);
      expectTheSame(out, whole(ticked));
      all[n - 1] = ticked[n - 1];
    }
  });

  it('gives what all the bars give on bars of one price', () => {
    const flat = makeBars(50).map((bar) => ({ ...bar, open: 20, high: 20, low: 20, close: 20 }));
    const out = whole(flat);
    const ticked = [...flat];
    ticked[49] = { ...flat[49], volume: flat[49].volume + 5 };

    expect(plugin.update(ticked, config, out, 49)).toBe(out);
    expectTheSame(out, whole(ticked));
  });

  it.each([450, 3])('declines a bar corrected at %i, before the one its rows stop at', (k) => {
    const bars = makeBars(600);
    const prev = whole(bars);
    const corrected = [...bars];
    corrected[k] = inside(bars[k], 0.5);

    expect(plugin.update(corrected, config, prev, k)).toBeNull();
  });

  it('declines rows of another count than the ones it kept', () => {
    const bars = makeBars(600);
    const prev = whole(bars);
    const other = indicatorConfig('volumeProfile', { rows: (params.rows ?? 24) + 3 });

    expect(plugin.update(bars, other, prev, 599)).toBeNull();
  });

  it('goes on from an output a worker computed, given the state sent with it', () => {
    const bars = makeBars(600);
    const inWorker = whole(bars);
    const adopted: IndicatorOutput = { values: whole(bars).values, series: structuredClone(inWorker.series), meta: structuredClone(inWorker.meta) };
    plugin.adoptWorkerState(adopted, structuredClone(plugin.workerState(inWorker)));
    const ticked = [...bars];
    ticked[599] = inside(bars[599], 0.15);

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
