import { describe, expect, it, vi } from 'vitest';
import type { IndicatorConfig, IndicatorPluginHost } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { SMAIndicator } from '../overlay/SMA.js';
import { bars } from './fixtures.js';

/** An SMA whose outputs could come later: it keeps the hosts it is connected to. */
class LateSMA extends SMAIndicator {
  hosts: IndicatorPluginHost[] = [];
  configs: IndicatorConfig[] = [];
  disconnected = 0;
  released: IndicatorConfig[] = [];

  release(config: IndicatorConfig): void {
    this.released.push(config);
  }

  connect(host: IndicatorPluginHost): () => void {
    this.hosts.push(host);
    return () => {
      this.disconnected++;
    };
  }

  override calculate(...args: Parameters<SMAIndicator['calculate']>) {
    this.configs.push(args[1]);
    return super.calculate(...args);
  }
}

const DATA = bars([1, 2, 3, 4, 5, 6, 7, 8]);

describe('a plugin whose outputs come later', () => {
  it('is connected once registered, and asks for its instance to be computed again by its config', () => {
    const engine = new IndicatorEngine();
    const plugin = new LateSMA();
    engine.register(plugin);
    expect(plugin.hosts).toHaveLength(1);
    const asked = vi.fn();
    engine.onRecompute(asked);
    const id = engine.addIndicator('sma', { period: 3 }, DATA);
    plugin.hosts[0].recompute(plugin.configs[0]);
    expect(asked).toHaveBeenCalledWith(id);
  });

  it('passes over a config no instance of this engine holds', () => {
    const engine = new IndicatorEngine();
    const plugin = new LateSMA();
    engine.register(plugin);
    const asked = vi.fn();
    engine.onRecompute(asked);
    const id = engine.addIndicator('sma', { period: 3 }, DATA);
    plugin.hosts[0].recompute({ ...plugin.configs[0] });
    plugin.hosts[0].recompute({ id: 'sma', instanceId: 'nope', params: {} });
    expect(asked).not.toHaveBeenCalled();
    engine.removeIndicator(id);
    plugin.hosts[0].recompute(plugin.configs[0]);
    expect(asked).not.toHaveBeenCalled();
  });

  it('is disconnected when another plugin takes its id, and when the engine lets its plugins go', () => {
    const engine = new IndicatorEngine();
    const first = new LateSMA();
    const second = new LateSMA();
    engine.register(first);
    engine.register(second);
    expect(first.disconnected).toBe(1);
    expect(second.disconnected).toBe(0);
    engine.disconnectPlugins();
    expect(second.disconnected).toBe(1);
  });

  it('lets an instance go when it is removed, and every instance when the engine lets its plugins go', () => {
    const engine = new IndicatorEngine();
    const plugin = new LateSMA();
    engine.register(plugin);
    const a = engine.addIndicator('sma', { period: 3 }, DATA);
    engine.addIndicator('sma', { period: 4 }, DATA);
    const configA = engine.getIndicatorConfig(a)!;
    engine.removeIndicator(a);
    expect(plugin.released).toEqual([configA]);
    engine.disconnectPlugins();
    expect(plugin.released.map((config) => config.params.period)).toEqual([3, 4]);
  });

  it('asks nothing of a plugin that registers again as itself', () => {
    const engine = new IndicatorEngine();
    const plugin = new LateSMA();
    engine.register(plugin);
    engine.register(plugin);
    expect(plugin.hosts).toHaveLength(1);
    expect(plugin.disconnected).toBe(0);
  });
});
