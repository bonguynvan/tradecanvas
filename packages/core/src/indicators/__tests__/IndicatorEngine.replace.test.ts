import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IndicatorConfig, IndicatorDescriptor, IndicatorOutput, IndicatorPlugin, IndicatorPluginHost } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { SMAIndicator } from '../overlay/SMA.js';
import { bars } from './fixtures.js';

const DATA = bars([1, 2, 3, 4, 5, 6, 7, 8]);

type Look = Partial<IndicatorDescriptor>;

/** A version of one indicator: its lines (`fast` → its close times `factor`), and what it was asked. */
class Version implements IndicatorPlugin {
  readonly descriptor: IndicatorDescriptor;
  hosts: IndicatorPluginHost[] = [];
  gone = 0;
  released: IndicatorConfig[] = [];
  configs: IndicatorConfig[] = [];
  /** Set: the answer comes later. */
  late = false;
  /** Set: it cannot compute for this config. */
  throws: ((config: IndicatorConfig) => boolean) | null = null;

  constructor(private readonly factor: number, lines: [key: string, title: string][], look: Look = {}) {
    this.descriptor = {
      id: 'mine',
      name: `Mine ${factor}`,
      placement: 'overlay',
      defaultConfig: {},
      plots: lines.map(([key, title], color) => ({ key, title, color })),
      ...look,
    };
  }

  calculate(data: typeof DATA, config: IndicatorConfig): IndicatorOutput {
    this.configs.push(config);
    if (this.throws?.(config)) throw new Error('cannot compute');
    if (this.late) return { values: new Map(), series: data.map(() => null), pending: true };
    const keys = this.descriptor.plots!.map((plot) => plot.key);
    return { values: new Map(), series: data.map((bar) => Object.fromEntries(keys.map((key) => [key, bar.close * this.factor]))) };
  }

  render(): void {}

  connect(host: IndicatorPluginHost): () => void {
    this.hosts.push(host);
    return () => {
      this.gone++;
    };
  }

  release(config: IndicatorConfig): void {
    this.released.push(config);
  }
}

const FAST: [string, string][] = [['p0', 'Fast']];

function engineWith(first: Version, params: Record<string, number | string | boolean> = {}) {
  const engine = new IndicatorEngine();
  engine.register(first);
  engine.register(new SMAIndicator());
  const id = engine.addIndicator('mine', params, DATA);
  const last = (instanceId = id, key = 'p0') => engine.getOutput(instanceId)!.series!.at(-1)?.[key];
  return { engine, id, last };
}

describe('IndicatorEngine.replace', () => {
  afterEach(() => vi.restoreAllMocks());

  it('changes nothing when the new one throws, in any instance', () => {
    const first = new Version(1, FAST);
    const { engine, id, last } = engineWith(first);
    const other = engine.addIndicator('mine', {}, DATA);
    const second = new Version(2, FAST);
    second.throws = (config) => config.instanceId === other;
    expect(() => engine.replace(second, DATA)).toThrow('cannot compute');
    expect([last(), last(other)]).toEqual([8, 8]);
    expect(second.gone).toBe(1);
    expect(second.released.map((config) => config.instanceId)).toEqual([id, other]);
    expect(first.gone).toBe(0);
    expect(engine.getAvailableIndicators().find((d) => d.id === 'mine')!.name).toBe('Mine 1');
    engine.recalculateAll(DATA);
    expect(last()).toBe(8);
  });

  it('lets a late one that throws go, and computes the one there is', () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine, id, last } = engineWith(new Version(1, FAST));
    const second = new Version(2, FAST);
    second.late = true;
    engine.replace(second, DATA);
    second.throws = () => true;
    const more = [...DATA, { ...DATA[7], time: 8 * 60_000, close: 9 }];
    engine.recalculateAll(more);
    expect(last()).toBe(9);
    expect(warned).toHaveBeenCalledTimes(1);
    expect(second.released).toHaveLength(1);
    expect(engine.landReplacement(id, more)).toBeNull();
    second.throws = null;
    engine.replace(second, more);
    second.throws = () => true;
    expect(engine.landReplacement(id, more)).toBeNull();
    expect(last()).toBe(9);
  });

  it('puts the new plugin in the place of the old in every instance, under the same id, and lets the old go', () => {
    const first = new Version(1, FAST);
    const { engine, id, last } = engineWith(first);
    const other = engine.addIndicator('mine', {}, DATA);
    engine.setVisible(id, false);
    const config = engine.getIndicatorConfig(id)!;
    const second = new Version(2, FAST);
    const { instanceIds, replaced } = engine.replace(second, DATA);
    expect(instanceIds).toEqual([id, other]);
    expect(replaced.map((change) => change.instanceId)).toEqual([id, other]);
    expect(last()).toBe(16);
    expect(last(other)).toBe(16);
    expect(engine.isVisible(id)).toBe(false);
    expect(engine.getActiveIndicators().map((a) => a.instanceId)).toEqual([id, other]);
    expect(engine.getIndicatorDescriptor(id)!.name).toBe('Mine 2');
    expect(first.released).toContain(config);
    expect(first.gone).toBe(1);
    expect(second.hosts).toHaveLength(1);
  });

  it('registers a plugin no instance is of', () => {
    const engine = new IndicatorEngine();
    expect(engine.replace(new Version(1, FAST), DATA)).toEqual({ instanceIds: [], replaced: [] });
    expect(engine.getAvailableIndicators().map((d) => d.id)).toEqual(['mine']);
  });

  it('leaves an instance on the plugin it is of already', () => {
    const first = new Version(1, FAST);
    const { engine } = engineWith(first);
    expect(engine.replace(first, DATA)).toEqual({ instanceIds: [], replaced: [] });
    expect(first.released).toEqual([]);
    expect(first.gone).toBe(0);
  });

  it('keeps the old plugin, connected and drawing, till a late one has its output', () => {
    const first = new Version(1, FAST);
    const { engine, id, last } = engineWith(first);
    const second = new Version(2, FAST);
    second.late = true;
    const { instanceIds, replaced } = engine.replace(second, DATA);
    expect(instanceIds).toEqual([id]);
    expect(replaced).toEqual([]);
    expect(last()).toBe(8);
    expect(engine.getIndicatorDescriptor(id)!.name).toBe('Mine 1');
    expect(first.gone).toBe(0);
    expect(engine.landReplacement(id, DATA)).toBeNull();

    // A tick meanwhile is the old one's.
    const more = [...DATA, { ...DATA[7], time: 8 * 60_000, close: 9 }];
    engine.recalculateFrom(more, 8);
    expect(last()).toBe(9);

    second.late = false;
    const asked: string[] = [];
    engine.onRecompute((instanceId) => asked.push(instanceId));
    second.hosts[0].recompute(second.configs.at(-1)!);
    expect(asked).toEqual([id]);
    expect(engine.landReplacement(id, more)).toMatchObject({ instanceId: id });
    expect(last()).toBe(18);
    expect(first.gone).toBe(1);
    expect(first.released).toHaveLength(1);
    expect(engine.landReplacement(id, more)).toBeNull();
  });

  it('asks a late one again for other bars, and takes the viewer’s changes made meanwhile with it', () => {
    const inputs = { defaultConfig: { length: 9 }, inputs: { length: { kind: 'int' as const, min: 1 } } };
    const { engine, id } = engineWith(new Version(1, FAST, inputs));
    const second = new Version(2, FAST, inputs);
    second.late = true;
    engine.replace(second, DATA);
    engine.setVisible(id, false);
    engine.setLevels(id, [5]);
    engine.updateIndicator(id, { length: 4 }, DATA);
    engine.setExchangeTimeZone('Asia/Tokyo');
    const asked = second.configs.length;
    engine.recalculateAll(DATA.slice(0, 4));
    expect(second.configs.length).toBeGreaterThan(asked);
    expect(second.configs.at(-1)).toMatchObject({ params: { length: 4 }, exchangeTimeZone: 'Asia/Tokyo' });
    second.late = false;
    engine.landReplacement(id, DATA);
    expect(engine.getIndicatorConfig(id)).toMatchObject({ visible: false, levels: [5], params: { length: 4 }, exchangeTimeZone: 'Asia/Tokyo' });
    expect(engine.getIndicatorConfig(id)).toBe(second.configs.at(-1));
  });

  it('drops one still waiting for a newer, and with its instance', () => {
    const first = new Version(1, FAST);
    const { engine, id, last } = engineWith(first);
    const second = new Version(2, FAST);
    second.late = true;
    engine.replace(second, DATA);
    const third = new Version(3, FAST);
    engine.replace(third, DATA);
    expect(last()).toBe(24);
    expect(second.released).toHaveLength(1);
    expect(second.gone).toBe(1);
    const fourth = new Version(4, FAST);
    fourth.late = true;
    engine.replace(fourth, DATA);
    engine.removeIndicator(id);
    expect(fourth.released).toHaveLength(1);
    expect(third.released).toHaveLength(1);
    // Nothing draws the third now, and the fourth has its id.
    expect(third.gone).toBe(1);
    expect(fourth.gone).toBe(0);
    engine.disconnectPlugins();
    expect(fourth.gone).toBe(1);
  });

  it('lets every plugin go with the engine, one waiting too', () => {
    const first = new Version(1, FAST);
    const { engine } = engineWith(first);
    const second = new Version(2, FAST);
    second.late = true;
    engine.replace(second, DATA);
    engine.disconnectPlugins();
    expect([first.gone, second.gone]).toEqual([1, 1]);
    expect([first.released.length, second.released.length]).toEqual([1, 1]);
  });

  it('keeps a plugin registered over connected while an instance still draws it', () => {
    const first = new Version(1, FAST);
    const { engine, id } = engineWith(first);
    engine.register(new Version(2, FAST));
    expect(first.gone).toBe(0);
    engine.removeIndicator(id);
    expect(first.gone).toBe(1);
  });

  it('replaces after a plain register of the new plugin', () => {
    const { engine, id, last } = engineWith(new Version(1, FAST));
    const second = new Version(2, FAST);
    engine.register(second);
    expect(engine.replace(second, DATA).instanceIds).toEqual([id]);
    expect(last()).toBe(16);
    expect(second.hosts).toHaveLength(1);
  });

  it('keeps the inputs set that the new one still takes, and starts the rest where it starts them', () => {
    const first = new Version(1, FAST, {
      defaultConfig: { length: 9, kind: 'ema', gone: 1, mult: 2, show: true, untouched: 5, capped: 10 },
      inputs: { kind: { options: ['ema', 'sma'] }, capped: { max: 100 } },
    });
    const { engine, id } = engineWith(first, { length: 20, kind: 'sma', gone: 3, mult: 7, show: false, capped: 90 });
    engine.replace(new Version(2, FAST, {
      defaultConfig: { length: 14, kind: 'ema', mult: 'two', show: true, untouched: 8, capped: 10, fresh: 1 },
      inputs: { kind: { options: [{ value: 'ema', label: 'EMA' }] }, capped: { max: 50 } },
    }), DATA);
    expect(engine.getIndicatorConfig(id)!.params).toEqual({ length: 20, kind: 'ema', mult: 'two', show: false, untouched: 8, capped: 10, fresh: 1 });
  });

  it('fits an older step’s inputs to the plugin there is now, once replaced', () => {
    const { engine } = engineWith(new Version(1, FAST, { defaultConfig: { length: 9, gone: 1 } }));
    expect(engine.fitParams('mine', { length: 'x', gone: 2 })).toEqual({ length: 'x', gone: 2 });
    engine.replace(new Version(2, FAST, { defaultConfig: { length: 14 } }), DATA);
    expect(engine.fitParams('mine', { length: 'x', gone: 2 })).toEqual({});
    expect(engine.fitParams('mine', { length: 3, gone: 2 })).toEqual({ length: 3 });
  });

  it('follows a line by its name to its new key, with the indicators that read it', () => {
    const { engine, id, last } = engineWith(new Version(1, [['p0', 'Fast'], ['p1', 'Slow']]));
    const reader = engine.addIndicator('sma', { period: 1, source: `ind:${id}:p1` }, DATA);
    const { replaced } = engine.replace(new Version(3, [['p0', 'New'], ['p1', 'Fast'], ['p2', 'Slow']]), DATA);
    expect(engine.getIndicatorConfig(reader)!.params.source).toBe(`ind:${id}:p2`);
    expect(last(reader, 'value')).toBe(24);
    expect(replaced[0].lines.get('p0')).toBe('p1');
    expect(replaced[0].lost).toEqual([]);
  });

  it('keeps the key of a line renamed in its place, and says which lines are gone', () => {
    const { engine, id, last } = engineWith(new Version(1, [['p0', 'Fast'], ['p1', 'Slow']], { alertConditions: [{ key: 'c0', title: 'Up' }] }));
    const reader = engine.addIndicator('sma', { period: 1, source: `ind:${id}:p1` }, DATA);
    const { replaced } = engine.replace(new Version(2, [['p0', 'Quick']]), DATA);
    expect(replaced[0].lines.get('p0')).toBe('p0');
    expect(replaced[0].lost).toEqual(['p1', 'c0']);
    // The reader stays, with nothing to read till the line is back.
    expect(last(reader, 'value')).toBeUndefined();
    expect(engine.getIndicatorConfig(reader)!.params.source).toBe(`ind:${id}:p1`);
    engine.replace(new Version(2, [['p0', 'Quick'], ['p1', 'Slow']]), DATA);
    expect(last(reader, 'value')).toBe(16);
  });

  it('takes the new look, but for the colours, widths and hidden lines a viewer chose', () => {
    const look = (...colors: string[]): Look => ({ defaultStyle: { colors } });
    const { engine, id } = engineWith(new Version(1, [['p0', 'Fast'], ['p1', 'Slow']], look('#111111', '#222222')));
    engine.replace(new Version(1, [['p0', 'Fast'], ['p1', 'Slow']], look('#333333', '#444444')), DATA);
    expect(engine.getIndicatorStyle(id)!.colors).toEqual(['#333333', '#444444']);
    expect(engine.getOwnIndicatorStyle(id)!.colors).toBeUndefined();

    engine.updateIndicatorStyle(id, { colors: ['#333333', '#abcdef'], lineWidths: [3], plots: { p1: { visible: false } } });
    engine.replace(new Version(1, [['p0', 'New'], ['p1', 'Fast'], ['p2', 'Slow']], look('#500000', '#600000', '#700000')), DATA);
    const style = engine.getIndicatorStyle(id)!;
    expect(style.colors).toEqual(['#500000', '#600000', '#abcdef']);
    expect(style.lineWidths).toEqual([3]);
    expect(style.plots).toEqual({ p2: { visible: false } });
  });

  it('keeps a colour of its own that no look gave', () => {
    const { engine, id } = engineWith(new Version(1, FAST));
    const before = engine.getIndicatorStyle(id)!.colors;
    engine.replace(new Version(2, FAST), DATA);
    expect(engine.getIndicatorStyle(id)!.colors).toEqual(before);
    engine.updateIndicatorStyle(id, { colors: ['#abcdef'] });
    engine.replace(new Version(3, [['p0', 'New'], ['p1', 'Fast']], { defaultStyle: { colors: ['#500000', '#600000'] } }), DATA);
    expect(engine.getIndicatorStyle(id)!.colors).toEqual(['#500000', '#abcdef']);
  });

  it('reads a price source, or another indicator’s line, as the old one did', () => {
    const inputs: Look = { defaultConfig: { source: 'close' }, inputs: { source: { source: true } } };
    const { engine, id, last } = engineWith(new Version(1, FAST, inputs));
    const base = engine.addIndicator('sma', { period: 1 }, DATA);
    engine.updateIndicator(id, { source: `ind:${base}:value` }, DATA);
    engine.replace(new Version(10, FAST, inputs), DATA);
    expect(engine.getIndicatorConfig(id)!.params.source).toBe(`ind:${base}:value`);
    expect(last()).toBe(80);
    const more = [...DATA, { ...DATA[7], time: 8 * 60_000, close: 9 }];
    engine.recalculateFrom(more, 8);
    expect(last()).toBe(90);
  });
});
