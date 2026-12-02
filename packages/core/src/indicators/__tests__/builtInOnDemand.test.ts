import { describe, expect, it, vi } from 'vitest';
import type { IndicatorPlugin } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { registerBuiltInIndicators } from '../registry.js';
import { BUILT_IN_CATALOG, type BuiltInEntry } from '../builtInCatalog.js';
import { loadBuiltIn } from '../builtInOnDemand.js';
import { preloadBuiltInIndicators, registerBuiltInIndicatorsOnDemand } from '../builtInRegistryOnDemand.js';
import { SMAIndicator } from '../overlay/SMA.js';
import { bars } from './fixtures.js';

const DATA = bars(Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i / 4) * 5 + i * 0.1));

/** An engine the chart would hold: an instance whose code came in is computed again as the chart does. */
function onDemand(catalog: readonly BuiltInEntry[] = BUILT_IN_CATALOG) {
  const engine = new IndicatorEngine();
  registerBuiltInIndicatorsOnDemand(engine, catalog);
  const asked: string[] = [];
  engine.onRecompute((id) => {
    asked.push(id);
    engine.updateIndicator(id, {}, DATA);
  });
  return { engine, asked };
}

/** What the same indicator gives with its code in from the start. */
function eager(id: string, params: Record<string, number | string> = {}) {
  const engine = new IndicatorEngine();
  registerBuiltInIndicators(engine);
  return engine.getOutput(engine.addIndicator(id, params, DATA));
}

/** An entry of the catalog whose code is new to the page: one no test loaded before. */
function fresh(id: string, load: () => Promise<IndicatorPlugin>): BuiltInEntry {
  const entry = BUILT_IN_CATALOG.find((e) => e.descriptor.id === id)!;
  return { descriptor: entry.descriptor, load };
}

// These run in order: the first ones see the code before any test loaded it.
describe('built-in indicators whose code loads when first added', () => {
  it('are all listed at once, as the chart lists them, with no code loaded', () => {
    const { engine } = onDemand();
    const all = new IndicatorEngine();
    registerBuiltInIndicators(all);
    expect(engine.getAvailableIndicators()).toEqual(all.getAvailableIndicators());
  });

  it('are added at once, their values coming once their code is in, as the same indicator computes them', async () => {
    const { engine, asked } = onDemand();
    const id = engine.addIndicator('rsi', { period: 14 }, DATA);
    expect(engine.getActiveIndicators().map((a) => a.descriptor.id)).toEqual(['rsi']);
    expect(engine.getOutput(id)?.pending).toBe(true);
    await engine.whenPluginsLoaded();
    expect(asked).toEqual([id]);
    const output = engine.getOutput(id)!;
    expect(output.pending).toBeUndefined();
    expect(output.series).toEqual(eager('rsi', { period: 14 })!.series);
  });

  it('are made with their code at once where it is in already: another chart loaded it', () => {
    const { engine } = onDemand();
    const id = engine.addIndicator('rsi', { period: 14 }, DATA);
    expect(engine.getOutput(id)?.pending).toBeUndefined();
    expect(engine.getOutput(id)!.series).toEqual(eager('rsi', { period: 14 })!.series);
  });

  it('load each one’s code once for every instance and chart, and compute each instance', async () => {
    const load = vi.fn(() => import('../overlay/SMA.js').then((m) => new m.SMAIndicator()));
    const catalog = [fresh('sma', load)];
    const a = onDemand(catalog);
    const b = onDemand(catalog);
    const one = a.engine.addIndicator('sma', { period: 5 }, DATA);
    const two = a.engine.addIndicator('sma', { period: 9 }, DATA);
    const three = b.engine.addIndicator('sma', { period: 5 }, DATA);
    await Promise.all([a.engine.whenPluginsLoaded(), b.engine.whenPluginsLoaded()]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(a.asked.sort()).toEqual([one, two].sort());
    expect(b.asked).toEqual([three]);
    expect(a.engine.getOutput(two)!.series).toEqual(eager('sma', { period: 9 })!.series);
  });

  it('leave in place a plugin of the host’s registered under the same id while the code came', async () => {
    let arrive!: (plugin: IndicatorPlugin) => void;
    const { engine } = onDemand([fresh('sma', () => new Promise((resolve) => { arrive = resolve; }))]);
    const id = engine.addIndicator('sma', { period: 5 }, DATA);
    class OwnSMA extends SMAIndicator {}
    const own = new OwnSMA();
    engine.register(own);
    arrive(new SMAIndicator());
    await engine.whenPluginsLoaded();
    expect(engine.getAvailableIndicators().find((d) => d.id === 'sma')).toBe(own.descriptor);
    // The instance added before keeps the built-in, now in.
    expect(engine.getOutput(id)!.series).toEqual(eager('sma', { period: 5 })!.series);
  });

  it('say which code failed to load, and try again only after a while, not at every tick', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let fail = true;
    const load = vi.fn(() => (fail ? Promise.reject(new Error('offline')) : import('../overlay/SMA.js').then((m) => new m.SMAIndicator())));
    const { engine } = onDemand([fresh('sma', load)]);
    const id = engine.addIndicator('sma', { period: 5 }, DATA);
    await expect(engine.whenPluginsLoaded()).rejects.toThrow('sma');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(engine.getOutput(id)?.pending).toBe(true);
    // Ticks a moment later ask for nothing.
    for (let i = 0; i < 5; i++) engine.updateIndicator(id, {}, DATA);
    // Still not in: said again.
    await expect(engine.whenPluginsLoaded()).rejects.toThrow('sma');
    expect(load).toHaveBeenCalledTimes(1);
    // A while later it is asked for again, and comes.
    fail = false;
    vi.setSystemTime(Date.now() + 60_000);
    engine.updateIndicator(id, {}, DATA);
    await engine.whenPluginsLoaded();
    expect(load).toHaveBeenCalledTimes(2);
    expect(engine.getOutput(id)!.series).toEqual(eager('sma', { period: 5 })!.series);
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('take their code at once on a chart made before it came in', async () => {
    const entry = fresh('sma', () => import('../overlay/SMA.js').then((m) => new m.SMAIndicator()));
    const { engine, asked } = onDemand([entry]);
    await loadBuiltIn(entry);
    const id = engine.addIndicator('sma', { period: 5 }, DATA);
    expect(engine.getOutput(id)?.pending).toBeUndefined();
    expect(engine.getOutput(id)!.series).toEqual(eager('sma', { period: 5 })!.series);
    expect(asked).toEqual([]);
  });

  it('leave an engine that went alone when the code comes after', async () => {
    let arrive!: (plugin: IndicatorPlugin) => void;
    const entry = fresh('sma', () => new Promise((resolve) => { arrive = resolve; }));
    const { engine, asked } = onDemand([entry]);
    engine.addIndicator('sma', { period: 5 }, DATA);
    engine.disconnectPlugins();
    arrive(new SMAIndicator());
    await engine.whenPluginsLoaded();
    expect(asked).toEqual([]);
    // Still the one that stood in: its descriptor is the catalog's, not the code's.
    expect(engine.getAvailableIndicators().find((d) => d.id === 'sma')).toBe(entry.descriptor);
  });

  it('are all in at once after a preload', async () => {
    await preloadBuiltInIndicators();
    const { engine } = onDemand();
    for (const { descriptor } of BUILT_IN_CATALOG) {
      const id = engine.addIndicator(descriptor.id, {}, DATA);
      expect(engine.getOutput(id)?.pending, descriptor.id).not.toBe(true);
    }
  });
});
