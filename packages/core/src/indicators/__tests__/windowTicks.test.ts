import { describe, it, expect, vi } from 'vitest';
import type { IndicatorPlugin, OHLCBar } from '@tradecanvas/commons';
import { indicatorSource } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { registerBuiltInIndicators } from '../registry.js';
import { indicatorConfig } from './fixtures.js';
import { expectSameOutput, makeBars, tick } from './tickParity.js';
import { workerPlugins } from '../worker/workerHandler.js';

type Params = Record<string, number | string>;

/**
 * Each indicator whose value at a bar is made of a fixed number of bars before
 * it, with its default lengths and with others (longer, in another order, of
 * another kind), so that a reach written for the defaults alone fails.
 */
const CASES: [string, Params][] = [
  ['donchian', { period: 20 }], ['donchian', { period: 55 }],
  ['williamsR', { period: 14 }], ['williamsR', { period: 40 }],
  ['cci', { period: 20 }], ['cci', { period: 50 }],
  ['mfi', { period: 14 }], ['mfi', { period: 30 }],
  ['aroon', { period: 25 }], ['aroon', { period: 60 }],
  ['roc', { period: 12 }], ['roc', { period: 45 }],
  ['cmf', { period: 20 }], ['cmf', { period: 45 }],
  ['stddev', { period: 20 }], ['stddev', { period: 50 }],
  ['vroc', { period: 14 }], ['vroc', { period: 40 }],
  ['uo', { fast: 7, mid: 14, slow: 28 }], ['uo', { fast: 5, mid: 20, slow: 60 }],
  ['coppock', { longRoc: 14, shortRoc: 11, wma: 10 }], ['coppock', { longRoc: 30, shortRoc: 40, wma: 25 }],
  ['kst', {}], ['kst', { roc1: 5, roc2: 10, roc3: 40, roc4: 20, sma1: 30, sma2: 5, sma3: 10, sma4: 35, signal: 20 }],
  ['cmo', { period: 9 }], ['cmo', { period: 35 }],
  ['rvi', { period: 10 }], ['rvi', { period: 40 }],
  ['qstick', { period: 8 }], ['qstick', { period: 30 }],
  ['ao', { fast: 5, slow: 34 }], ['ao', { fast: 10, slow: 80 }], ['ao', { fast: 60, slow: 20 }],
  ['ac', {}],
  ['vortex', { period: 14 }], ['vortex', { period: 50 }],
  ['chop', { period: 14 }], ['chop', { period: 50 }],
  ['dpo', { period: 20 }], ['dpo', { period: 51 }],
  ['bop', { smooth: 14 }], ['bop', { smooth: 40 }],
  ['emv', { period: 14 }], ['emv', { period: 45 }],
  ['disparity', { period: 14 }], ['disparity', { period: 60 }],
  ['seb', { period: 21, mult: 2, smooth: 3 }], ['seb', { period: 60, mult: 1.5, smooth: 10 }],
  ['po', { short: 10, long: 21 }], ['po', { short: 50, long: 8 }],
  ['hma', { period: 21 }], ['hma', { period: 80 }],
  ['maribbon', {}], ['maribbon', { ma1: 5, ma2: 150, ma3: 30, ma4: 60 }],
  ['madouble', {}], ['madouble', { first: 60, second: 15, type: 'wma' }],
  ['matriple', {}], ['matriple', { first: 5, second: 90, third: 30, type: 'wma' }],
  ['rainbow', {}], ['rainbow', { first: 5, step: 7, count: 14 }],
  ['machannel', {}], ['machannel', { upperLength: 30, lowerLength: 50, upperOffset: 5, lowerOffset: 3 }],
  ['pivots', { lookback: 24 }], ['pivots', { lookback: 60, type: 'camarilla' }],
  ['squeeze', {}], ['squeeze', { period: 2 }], ['squeeze', { period: 45, stdDev: 1.5, mult: 2 }],
  ['lrc', { period: 100 }], ['lrc', { period: 40, stdDev: 1 }],
];

const PLUGINS = workerPlugins();

function pluginOf(id: string): IndicatorPlugin {
  const plugin = PLUGINS.get(id);
  if (!plugin) throw new Error(`no built-in named ${id}`);
  return plugin;
}

/** The plugin an engine computes `id` with: the one to watch, where `PLUGINS` holds others of its kind. */
function pluginOfEngine(engine: IndicatorEngine, id: string): IndicatorPlugin {
  const plugin = (engine as unknown as { registry: Map<string, IndicatorPlugin> }).registry.get(id);
  if (!plugin) throw new Error(`no indicator named ${id}`);
  return plugin;
}

describe.each(CASES)('%s %j on a tick', (id, params) => {
  const plugin = pluginOf(id);
  const config = indicatorConfig(id, params);
  const whole = (bars: ReturnType<typeof makeBars>) => plugin.calculate(bars, config);

  it('computes the last bars alone, and gives what all the bars give', () => {
    const bars = makeBars(300);
    const prev = whole(bars);
    const ticked = [...bars];
    ticked[ticked.length - 1] = tick(bars[bars.length - 1], 1.013);
    const calculate = vi.spyOn(plugin, 'calculate');

    const out = plugin.update!(ticked, config, prev, ticked.length - 1);

    const read = calculate.mock.calls.map(([data]) => data.length);
    calculate.mockRestore();
    expect(out, 'should resume, not decline').toBe(prev);
    expect(read).toHaveLength(1);
    expect(read[0]).toBeLessThan(bars.length);
    expectSameOutput(out!, whole(ticked));
  });

  it('stays what all the bars give over many ticks', () => {
    let bars = makeBars(300);
    let out = whole(bars);
    for (const f of [1.002, 0.995, 1.01, 0.98, 1.004, 1.0]) {
      bars = [...bars];
      bars[bars.length - 1] = tick(bars[bars.length - 1], f);
      out = plugin.update!(bars, config, out, bars.length - 1) ?? whole(bars);
    }
    expectSameOutput(out, whole(bars));
  });

  it('follows a bar closing: its last tick, then a new bar', () => {
    const all = makeBars(301);
    const prev = whole(all.slice(0, 300));
    const after = [...all];
    after[299] = tick(all[299], 0.997);

    const out = plugin.update!(after, config, prev, after.length - 2);

    expect(out).not.toBeNull();
    expectSameOutput(out!, whole(after));
  });

  it('follows several bars coming at once', () => {
    const all = makeBars(320);
    const prev = whole(all.slice(0, 300));

    const out = plugin.update!(all, config, prev, 299);

    expect(out).not.toBeNull();
    expectSameOutput(out!, whole(all));
  });

  it.each([250, 120, 3])('follows a bar corrected at %i', (k) => {
    const bars = makeBars(300);
    const prev = whole(bars);
    const corrected = [...bars];
    corrected[k] = { ...tick(bars[k], 0.97), high: bars[k].high * 1.01 };

    const out = plugin.update!(corrected, config, prev, k) ?? whole(corrected);

    expectSameOutput(out, whole(corrected));
  });

  it('declines when the last bar was replaced by one at another time', () => {
    const bars = makeBars(300);
    const prev = whole(bars);
    const moved = [...bars];
    moved[moved.length - 1] = { ...bars[bars.length - 1], time: bars[bars.length - 1].time + 1 };

    expect(plugin.update!(moved, config, prev, moved.length - 1)).toBeNull();
  });

  it('declines past the end of what it has', () => {
    const bars = makeBars(300);
    const prev = whole(bars.slice(0, 100));

    expect(plugin.update!(bars, config, prev, 250)).toBeNull();
  });

  it('stays right on a few bars, before its first value', () => {
    const bars = makeBars(12);
    const prev = whole(bars);
    const ticked = [...bars];
    ticked[ticked.length - 1] = tick(bars[bars.length - 1], 1.02);

    const out = plugin.update!(ticked, config, prev, ticked.length - 1) ?? whole(ticked);

    expectSameOutput(out, whole(ticked));
  });
});

describe('a window indicator given no settings', () => {
  // The lengths its reach falls back to are the ones `calculate` falls back to.
  it.each([...new Set(CASES.map(([id]) => id))])('%s still gives on a tick what all the bars give', (id) => {
    const plugin = pluginOf(id);
    const config = indicatorConfig(id, {});
    const bars = makeBars(300);
    const prev = plugin.calculate(bars, config);
    const ticked = [...bars];
    ticked[ticked.length - 1] = tick(bars[bars.length - 1], 0.991);

    const out = plugin.update!(ticked, config, prev, ticked.length - 1);

    expect(out).toBe(prev);
    expectSameOutput(out!, plugin.calculate(ticked, config));
  });
});

describe('a window indicator given lengths below the least it takes', () => {
  // Each length is raised to its least by `calculate`: the reach is made of the same raised lengths.
  it.each([...new Set(CASES.map(([id]) => id))])('%s still gives on a tick what all the bars give', (id) => {
    const plugin = pluginOf(id);
    const least = Object.fromEntries(Object.entries(plugin.descriptor.defaultConfig).map(([key, v]) => [key, typeof v === 'number' ? 0 : v])) as Params;
    const config = indicatorConfig(id, least);
    const bars = makeBars(300);
    const prev = plugin.calculate(bars, config);
    const ticked = [...bars];
    ticked[ticked.length - 1] = tick(bars[bars.length - 1], 1.007);

    const out = plugin.update!(ticked, config, prev, ticked.length - 1);

    expect(out).toBe(prev);
    expectSameOutput(out!, plugin.calculate(ticked, config));
  });
});

describe('a window indicator on something other than the closes', () => {
  /** An engine with a Hull average of (high + low) / 2 and a price oscillator of an RSI's line. */
  function build(bars: OHLCBar[]) {
    const engine = new IndicatorEngine();
    registerBuiltInIndicators(engine);
    const rsi = engine.addIndicator('rsi', { period: 14 }, bars);
    const onPrice = engine.addIndicator('hma', { period: 21, source: 'hl2' }, bars);
    const onLine = engine.addIndicator('po', { short: 5, long: 12, source: indicatorSource(rsi, 'value') }, bars);
    return { engine, onPrice, onLine };
  }

  it('follows ticks and new bars as all the bars computed again do', () => {
    let bars = makeBars(300);
    const live = build(bars);
    const calculate = vi.spyOn(pluginOfEngine(live.engine, 'hma'), 'calculate');
    for (const f of [1.004, 0.993, 1.011]) {
      bars = [...bars];
      bars[bars.length - 1] = tick(bars[bars.length - 1], f);
      live.engine.recalculateFrom(bars, bars.length - 1);
    }
    bars = [...bars, ...makeBars(303).slice(300)];
    live.engine.recalculateFrom(bars, 299);
    const read = calculate.mock.calls.map(([data]) => data.length);
    calculate.mockRestore();

    const fresh = build(bars);

    // The ticks were not computed on every bar.
    expect(read.length).toBeGreaterThan(0);
    expect(Math.max(...read)).toBeLessThan(100);
    expect(live.engine.getOutput(live.onLine)?.series?.some((p) => p && Number.isFinite(p.value))).toBe(true);
    expectSameOutput(live.engine.getOutput(live.onPrice)!, fresh.engine.getOutput(fresh.onPrice)!);
    expectSameOutput(live.engine.getOutput(live.onLine)!, fresh.engine.getOutput(fresh.onLine)!);
  });
});

describe('an indicator made of every bar before, by its settings', () => {
  it.each<[string, Params]>([
    ['madouble', { type: 'ema' }],
    ['matriple', { type: 'ema' }],
    ['maribbon', { exponential: 1 }],
    ['rainbow', { exponential: 1 }],
    // Drawn some bars back: a tick moves points before its bar.
    ['machannel', { upperOffset: -3 }],
  ])('%s %j leaves a tick to a full computation', (id, params) => {
    const plugin = pluginOf(id);
    const config = indicatorConfig(id, params);
    const bars = makeBars(300);
    const prev = plugin.calculate(bars, config);
    const ticked = [...bars];
    ticked[ticked.length - 1] = tick(bars[bars.length - 1], 1.013);

    expect(plugin.update!(ticked, config, prev, ticked.length - 1)).toBeNull();
  });
});
