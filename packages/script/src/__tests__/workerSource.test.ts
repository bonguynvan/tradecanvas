import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IndicatorConfig, IndicatorDescriptor, IndicatorOutput } from '@tradecanvas/commons';
import { IndicatorEngine } from '@tradecanvas/core';
import {
  createScriptHandler,
  defineScript,
  errorAtLine,
  scriptFromWorker,
  scriptFromWorkerNow,
  scriptIndicator,
  ScriptRun,
  serveScripts,
  ScriptSourceError,
} from '../index.js';
import type { Script, ScriptInputs, ScriptWorkerLike } from '../index.js';
import { seededBars } from './bars.js';

const BARS = seededBars(120);

/** How many setups ran for a source, on whichever thread. */
let setups = 0;

/**
 * A source language for the tests: `times <n>` draws the close times n,
 * with a mark, a level, inputs and the rest a descriptor can hold.
 */
function resolve(source: string): Script<ScriptInputs> {
  const [word, n] = source.split(' ');
  if (word === 'times') {
    return defineScript({
      id: 'inner',
      name: `Times ${n}`,
      shortName: 'X',
      overlay: true,
      inputs: { mult: { default: 1, kind: 'int', min: 1, max: 5, label: 'Multiplier' }, src: { default: 'close', source: true }, mode: { default: 'a', options: ['a', { value: 'b', label: 'B' }] } },
      setup({ inputs, plot, shape, fill, hline, bgcolor, alertCondition }) {
        setups++;
        const line = plot('Line', { color: '#f5c542', width: 2 });
        const other = plot('Other', { kind: 'area' });
        fill(line, other);
        bgcolor();
        hline(70, { color: '#ef4444', title: 'Top' });
        const mark = shape('Up');
        const up = alertCondition('Up', { message: 'it is up' });
        return (bar) => {
          line.set(bar.close * Number(n) * inputs.mult);
          other.set(bar.open);
          mark.set(bar.close > bar.open);
          up.set(bar.close > bar.open);
        };
      },
    }) as unknown as Script<ScriptInputs>;
  }
  if (word === 'throws') return defineScript({ id: 'inner', name: 'Throws', setup: () => { throw errorAtLine(new Error('no such function'), 4); } });
  if (word === 'late') return defineScript({ id: 'inner', name: 'Late', setup: ({ plot }) => { const p = plot('x'); return (bar) => { if (bar.index === 7) throw errorAtLine(new Error('bad bar'), 9); p.set(1); }; } });
  throw errorAtLine(new Error(`cannot read '${source}'`), 2);
}

class SourceWorker implements ScriptWorkerLike {
  sent: { type: string; source?: string }[] = [];
  terminated = false;
  /** Set: what the worker answers is changed on its way. */
  tamper: ((message: Record<string, unknown>) => unknown) | null = null;
  private listeners: ((event: MessageEvent) => void)[] = [];
  private readonly handle = createScriptHandler([], (message) => {
    const copy = structuredClone(this.tamper ? this.tamper(message as unknown as Record<string, unknown>) : message);
    queueMicrotask(() => {
      if (!this.terminated) for (const listen of this.listeners) listen({ data: copy } as MessageEvent);
    });
  }, { resolve });

  private readonly held: unknown[] = [];

  constructor(private silent = false) {}

  /** Answer what was sent while it was silent, and the rest from now on. */
  release(): void {
    this.silent = false;
    for (const message of this.held) this.handle(message as never);
  }

  postMessage(message: unknown): void {
    const copy = structuredClone(message) as { type: string };
    this.sent.push(copy);
    if (this.silent) this.held.push(copy);
    else queueMicrotask(() => { if (!this.terminated) this.handle(copy as never); });
  }

  addEventListener(_type: 'message', listener: (event: MessageEvent) => void): void {
    this.listeners.push(listener);
  }

  terminate(): void {
    this.terminated = true;
  }
}

function spawner(silent = false) {
  const workers: SourceWorker[] = [];
  return { workers, spawn: () => { const worker = new SourceWorker(silent); workers.push(worker); return worker; } };
}

const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const configOf = (params: Record<string, number | string> = {}): IndicatorConfig => ({ id: 'mine', instanceId: 'e1', params });
const valuesOf = (out: IndicatorOutput) => out.series!.map((point) => (point ? { ...point } : null));
const errorsOf = (out: IndicatorOutput) => (out.meta as { errors: { bar: number; message: string; line?: number }[] }).errors;
const expectedOf = (source: string, params = {}) => valuesOf(scriptIndicator(resolve(source)).calculate(BARS, configOf(params)));

beforeEach(() => {
  setups = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a script made of a source in the worker', () => {
  it('is described there, and never set up on the page', async () => {
    const { workers, spawn } = spawner();
    const post = vi.spyOn(SourceWorker.prototype, 'postMessage');
    const plugin = await scriptFromWorker({ id: 'mine', source: 'times 2', spawn });
    expect(post).toHaveBeenCalledTimes(1);
    expect(setups).toBe(1);
    const { id: _inner, ...want } = scriptIndicator(resolve('times 2')).descriptor;
    expect(plugin.descriptor).toEqual({ ...want, id: 'mine' });
    expect(workers).toHaveLength(1);
    expect(workers[0].terminated).toBe(true);
    post.mockRestore();
  });

  it('draws what the source says, and compiles it once for all its runs', async () => {
    const { workers, spawn } = spawner();
    const plugin = await scriptFromWorker({ id: 'mine', source: 'times 2', spawn });
    plugin.connect!({ recompute: () => {} });
    const a = configOf();
    const b = { ...configOf({ mult: 3 }), instanceId: 'e2' };
    plugin.calculate(BARS, a);
    plugin.calculate(BARS, b);
    await settle();
    expect(valuesOf(plugin.calculate(BARS, a))).toEqual(expectedOf('times 2'));
    expect(valuesOf(plugin.calculate(BARS, b))).toEqual(expectedOf('times 2', { mult: 3 }));
    expect(workers).toHaveLength(2);
    expect(workers[1].sent.filter((m) => m.type === 'load').every((m) => m.source === 'times 2')).toBe(true);
  });

  it('resolves one source once in a worker, however many runs load it', () => {
    const resolved = vi.fn(resolve);
    const handle = createScriptHandler([], () => {}, { resolve: resolved });
    const load = (run: number, source: string) => handle({ type: 'load', run, seq: run, script: 'mine', source, params: {}, options: {}, bars: BARS.slice(0, 3) });
    load(1, 'times 2');
    load(2, 'times 2');
    expect(resolved).toHaveBeenCalledTimes(1);
    expect(resolved).toHaveBeenCalledWith('times 2', 'mine');
    load(3, 'times 3');
    expect(resolved).toHaveBeenCalledTimes(2);
  });

  it('is refused with why, and on which line, when it cannot be made or set up', async () => {
    const { workers, spawn } = spawner();
    const unread = await scriptFromWorker({ id: 'mine', source: 'nonsense', spawn }).catch((error: unknown) => error);
    expect(unread).toBeInstanceOf(ScriptSourceError);
    expect(unread).toMatchObject({ message: "cannot read 'nonsense'", line: 2 });
    expect(await scriptFromWorker({ id: 'mine', source: 'throws', spawn }).catch((error: unknown) => error)).toMatchObject({ message: 'no such function', line: 4 });
    expect(workers.every((worker) => worker.terminated)).toBe(true);
  });

  it('is refused when the worker does not answer in time, and the worker is stopped', async () => {
    vi.useFakeTimers();
    const { workers, spawn } = spawner(true);
    const answer = scriptFromWorker({ id: 'mine', source: 'times 2', spawn, timeoutMs: 300 }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(299);
    expect(workers[0].terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(workers[0].terminated).toBe(true);
    expect(await answer).toMatchObject({ limit: 'time' });
  });

  it('is refused when a worker takes no source', async () => {
    const worker = { sent: [] as unknown[], listen: (_: MessageEvent) => {}, terminate: vi.fn() };
    const handle = createScriptHandler([], (message) => worker.listen({ data: message } as MessageEvent));
    const spawn = (): ScriptWorkerLike => ({
      postMessage: (message) => queueMicrotask(() => handle(message as never)),
      addEventListener: (_type, listener) => { worker.listen = listener; },
      terminate: worker.terminate,
    });
    await expect(scriptFromWorker({ id: 'mine', source: 'times 2', spawn })).rejects.toThrow(/resolve/);
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('is refused with a descriptor that is none', async () => {
    const worker = new SourceWorker();
    worker.tamper = (message) => ({ ...message, descriptor: { id: 'mine', name: 5 } });
    await expect(scriptFromWorker({ id: 'mine', source: 'times 2', spawn: () => worker })).rejects.toThrow(/descriptor/);
  });

  it('refuses at once what it cannot run', async () => {
    const { spawn } = spawner();
    await expect(scriptFromWorker({ id: '', source: 'times 2', spawn })).rejects.toThrow(/id/);
    await expect(scriptFromWorker({ id: 'mine', source: 'times 2', spawn, timeoutMs: 0 })).rejects.toThrow(RangeError);
    await expect(scriptFromWorker({ id: 'mine', source: 'times 2', spawn, limits: { loopSteps: -1 } })).rejects.toThrow(RangeError);
  });

  it('says in its errors which line a bar stopped on', async () => {
    const { spawn } = spawner();
    const plugin = await scriptFromWorker({ id: 'mine', source: 'late', spawn });
    plugin.connect!({ recompute: () => {} });
    const config = configOf();
    plugin.calculate(BARS, config);
    await settle();
    expect(errorsOf(plugin.calculate(BARS, config))).toEqual([{ bar: 7, message: 'bad bar', line: 9 }]);
  });
});

describe('a script made of a source with its descriptor kept', () => {
  it('is there at once, and runs as the one described', async () => {
    const { workers, spawn } = spawner();
    const kept = JSON.parse(JSON.stringify((await scriptFromWorker({ id: 'mine', source: 'times 2', spawn })).descriptor)) as IndicatorDescriptor;
    workers.length = 0;
    setups = 0;
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: kept, spawn });
    expect(plugin.descriptor).toEqual(kept);
    expect(setups).toBe(0);
    expect(workers).toHaveLength(0);
    plugin.connect!({ recompute: () => {} });
    const config = configOf();
    plugin.calculate(BARS, config);
    await settle();
    expect(workers[0].sent.map((m) => m.type)).toEqual(['load']);
    expect(valuesOf(plugin.calculate(BARS, config))).toEqual(expectedOf('times 2'));
  });

  it('keeps of a kept descriptor what a script’s has, under the id it is given', () => {
    const { spawn } = spawner();
    const base = scriptIndicator(resolve('times 2')).descriptor;
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: { ...base, extra: { html: '<b>' }, category: 'trend' } as unknown as IndicatorDescriptor, spawn });
    expect(plugin.descriptor).toEqual({ ...base, id: 'mine' });
  });

  it('says which line a source that no longer compiles stopped on', async () => {
    const { spawn } = spawner();
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'nonsense', descriptor: scriptIndicator(resolve('times 2')).descriptor, spawn });
    plugin.connect!({ recompute: () => {} });
    const config = configOf();
    plugin.calculate(BARS, config);
    await settle();
    expect(errorsOf(plugin.calculate(BARS, config))[0]).toMatchObject({ message: "cannot read 'nonsense'", line: 2 });
  });

  const good = scriptIndicator(resolve('times 2')).descriptor;
  const bad: [string, unknown][] = [
    ['nothing', null],
    ['a text', 'x'],
    ['no name', { ...good, name: undefined }],
    ['a placement of its own', { ...good, placement: 'left' }],
    ['an input start that is no value', { ...good, defaultConfig: { mult: {} } }],
    ['plots that are no list', { ...good, plots: {} }],
    ['a plot with no key', { ...good, plots: [{ title: 'x', color: 0 }] }],
    ['a plot of no kind there is', { ...good, plots: [{ key: 'p0', title: 'x', color: 0, kind: 'script' }] }],
    ['a plot whose colour is no place', { ...good, plots: [{ key: 'p0', title: 'x', color: -1 }] }],
    ['a fill between one', { ...good, fills: [{ between: ['p0'], color: 0 }] }],
    ['a level that is no number', { ...good, levels: ['70'] }],
    ['an input spec that is none', { ...good, inputs: { mult: 'int' } }],
    ['an input bound that is no number', { ...good, inputs: { mult: { min: '1' } } }],
    ['colours that are no texts', { ...good, defaultStyle: { colors: [1] } }],
    ['a colour far off', { ...good, plots: [{ key: 'p0', title: 'x', color: 1e9 }] }],
    ['more plots than any', { ...good, plots: Array.from({ length: 5000 }, (_, i) => ({ key: `p${i}`, title: 'x', color: 0 })) }],
    ['more inputs than any', { ...good, inputs: Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`i${i}`, {}])) }],
    ['a fill between plots it has none of', { ...good, fills: [{ between: ['p0', 'p9'], color: 0 }] }],
    ['a condition with no title', { ...good, alertConditions: [{ key: 'c0' }] }],
  ];
  it.each(bad)('refuses %s', (_what, descriptor) => {
    const { spawn } = spawner();
    expect(() => scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: descriptor as IndicatorDescriptor, spawn })).toThrow(TypeError);
  });

  it('puts no key of a descriptor on an object’s prototype', () => {
    const { spawn } = spawner();
    const descriptor = JSON.parse('{"id":"x","name":"N","placement":"panel","defaultConfig":{"__proto__":{"polluted":1}},"plots":[]}') as IndicatorDescriptor;
    expect(() => scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor, spawn })).toThrow(TypeError);
    const inputs = JSON.parse('{"id":"x","name":"N","placement":"panel","defaultConfig":{"__proto__":1},"plots":[],"inputs":{"__proto__":{"min":1}}}') as IndicatorDescriptor;
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: inputs, spawn });
    expect(Object.getPrototypeOf(plugin.descriptor.defaultConfig)).toBe(Object.prototype);
    expect(({} as { min?: number }).min).toBeUndefined();
  });
});

describe('a worker’s output on its way', () => {
  it('is pending till its first answer, and not again while it loads other bars', async () => {
    const { spawn } = spawner();
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: scriptIndicator(resolve('times 2')).descriptor, spawn });
    plugin.connect!({ recompute: () => {} });
    const config = configOf();
    expect(plugin.calculate(BARS, config).pending).toBe(true);
    expect(plugin.calculate(BARS.slice(0, 50), config).pending).toBe(true);
    await settle();
    expect(plugin.calculate(BARS, config).pending).toBeUndefined();
    expect(plugin.calculate(BARS.slice(0, 60), config).pending).toBeUndefined();
  });

  it('is not pending once the worker was stopped', async () => {
    vi.useFakeTimers();
    const { spawn } = spawner(true);
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: scriptIndicator(resolve('times 2')).descriptor, spawn, timeoutMs: 100 });
    plugin.connect!({ recompute: () => {} });
    const config = configOf();
    plugin.calculate(BARS, config);
    await vi.advanceTimersByTimeAsync(100);
    const out = plugin.calculate(BARS, config);
    expect(out.pending).toBeUndefined();
    expect(errorsOf(out)).toHaveLength(1);
  });

  it('loads once over the same bars made anew, as those of a price source are', async () => {
    const { workers, spawn } = spawner();
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: scriptIndicator(resolve('times 2')).descriptor, spawn });
    const engine = new IndicatorEngine();
    engine.register(plugin);
    let recomputed = 0;
    let bars = BARS;
    engine.onRecompute((id) => {
      recomputed++;
      if (recomputed < 20) engine.updateIndicator(id, {}, bars);
    });
    const id = engine.addIndicator('mine', { src: 'hl2' }, BARS);
    for (let i = 0; i < 10; i++) await settle();
    expect(workers[0].sent.filter((m) => m.type === 'load')).toHaveLength(1);
    expect(recomputed).toBe(1);
    const want = BARS.map((bar) => ((bar.high + bar.low) / 2) * 2);
    expect(engine.getOutput(id)!.series!.map((point) => point!.p0)).toEqual(want);
    // A tick goes as one bar, on the bars made anew.
    bars = [...BARS.slice(0, -1), { ...BARS[BARS.length - 1], high: 900, low: 100 }];
    engine.recalculateFrom(bars, bars.length - 1);
    await settle();
    expect(engine.getOutput(id)!.series!.at(-1)!.p0).toBe(1000);
    expect(workers[0].sent.map((m) => m.type)).toEqual(['load', 'tick']);
  });

  it('lets a load be answered while its bars tick, then loads them as they are', async () => {
    const { workers, spawn } = spawner(true);
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: scriptIndicator(resolve('times 2')).descriptor, spawn });
    const asked: IndicatorConfig[] = [];
    plugin.connect!({ recompute: (c) => void asked.push(c) });
    const config = configOf();
    let bars = [...BARS];
    plugin.calculate(bars, config);
    for (let i = 0; i < 5; i++) {
      // As on Renko, each tick a series of its own; and as an indicator that is asked again without its ticks.
      bars = [...BARS.slice(0, -1), { ...BARS[BARS.length - 1], close: 100 + i }];
      expect(plugin.calculate(bars, config).pending).toBe(true);
      bars[bars.length - 1] = { ...bars[bars.length - 1], close: 200 + i };
      expect(plugin.calculate(bars, config).pending).toBe(true);
    }
    expect(workers[0].sent.map((m) => m.type)).toEqual(['load']);
    workers[0].release();
    await settle();
    expect(asked).toEqual([config]);
    expect(plugin.calculate(bars, config).pending).toBeUndefined();
    await settle();
    expect(workers[0].sent.map((m) => m.type)).toEqual(['load', 'drop', 'load']);
    expect(plugin.calculate(bars, config).series!.at(-1)!.p0).toBe(408);
  });

  it('loads at once the bars of another symbol, or for other inputs', () => {
    const { workers, spawn } = spawner(true);
    const plugin = scriptFromWorkerNow({ id: 'mine', source: 'times 2', descriptor: scriptIndicator(resolve('times 2')).descriptor, spawn });
    plugin.connect!({ recompute: () => {} });
    const config = configOf({ mult: 1 });
    plugin.calculate(BARS, config);
    config.params.mult = 2;
    plugin.calculate(BARS, config);
    plugin.calculate(BARS.map((bar) => ({ ...bar, time: bar.time + 30_000 })), config);
    // Another symbol's, at the same times.
    plugin.calculate(BARS.map((bar) => ({ ...bar, time: bar.time + 30_000, close: bar.close * 3 })), config);
    // Fewer of them.
    plugin.calculate(BARS.slice(0, 60).map((bar) => ({ ...bar, time: bar.time + 30_000, close: bar.close * 3 })), config);
    expect(workers[0].sent.filter((m) => m.type === 'load')).toHaveLength(5);
  });

  it('takes the place of a script that ticks in a worker, on a feed that never rests', async () => {
    const { spawn } = spawner();
    const engine = new IndicatorEngine();
    let bars = [...BARS];
    let landed = 0;
    engine.onRecompute((id) => {
      if (engine.landReplacement(id, bars)) landed++;
      else engine.updateIndicator(id, {}, bars);
    });
    engine.register(await scriptFromWorker({ id: 'mine', source: 'times 2', spawn }));
    engine.addIndicator('mine', {}, bars);
    await settle();
    engine.replace(await scriptFromWorker({ id: 'mine', source: 'times 3', spawn }), bars);
    for (let i = 0; i < 40 && landed === 0; i++) {
      bars[bars.length - 1] = { ...bars[bars.length - 1], close: 100 + i };
      engine.recalculateFrom(bars, bars.length - 1);
      await Promise.resolve();
    }
    expect(landed).toBe(1);
  });

  it('keeps the script before it drawn till it is in', async () => {
    const { spawn } = spawner();
    const first = await scriptFromWorker({ id: 'mine', source: 'times 2', spawn });
    const engine = new IndicatorEngine();
    engine.onRecompute((id) => {
      if (!engine.landReplacement(id, BARS)) engine.updateIndicator(id, {}, BARS);
    });
    engine.register(first);
    const id = engine.addIndicator('mine', {}, BARS);
    await settle();
    const at = () => engine.getOutput(id)!.series!.at(-1)!.p0! / BARS[BARS.length - 1].close;
    expect(at()).toBeCloseTo(2);
    engine.replace(await scriptFromWorker({ id: 'mine', source: 'times 3', spawn }), BARS);
    expect(at()).toBeCloseTo(2);
    await settle();
    expect(at()).toBeCloseTo(3);
  });
});

describe('the line of an error', () => {
  const run = (onBar: () => void) => {
    const script = defineScript({ id: 'x', name: 'X', setup: ({ loop }) => { void loop; return onBar; } });
    const made = new ScriptRun(script);
    made.load(BARS.slice(0, 2));
    return made.errors[0];
  };

  it('is told of an error a bar threw, and of none other', () => {
    expect(run(() => { throw errorAtLine(new Error('x'), 12); })).toEqual({ bar: 0, message: 'x', line: 12 });
    expect(run(() => { throw new Error('x'); })).toEqual({ bar: 0, message: 'x' });
    // An engine's own `line` on an error is a line of JavaScript, not of the source.
    expect(run(() => { throw Object.assign(new Error('x'), { line: 99 }); })).toEqual({ bar: 0, message: 'x' });
  });

  it('is the one nearest the error, and only a line', () => {
    expect(run(() => { throw errorAtLine(errorAtLine(new Error('x'), 3), 8); }).line).toBe(3);
    expect(run(() => { throw errorAtLine('text', 3); })).toEqual({ bar: 0, message: 'text', line: 3 });
    expect(run(() => { throw errorAtLine(new Error('x'), 0); }).line).toBeUndefined();
    expect(run(() => { throw errorAtLine(new Error('x'), 1.5); }).line).toBeUndefined();
  });

  it('is told of a limit gone past', () => {
    const script = defineScript({
      id: 'x',
      name: 'X',
      setup: ({ loop }) => () => {
        try {
          for (;;) loop();
        } catch (error) {
          throw errorAtLine(error, 5);
        }
      },
    });
    const made = new ScriptRun(script, {}, { limits: { loopSteps: 10 } });
    made.load(BARS.slice(0, 1));
    expect(made.errors[0]).toMatchObject({ bar: 0, limit: 'loop', line: 5 });
  });
});

describe('serveScripts', () => {
  it('serves scripts made of sources beside those given', () => {
    const posted: { type: string }[] = [];
    let listen: (event: MessageEvent) => void = () => {};
    serveScripts([], {
      resolve,
      scope: { addEventListener: (_type, listener) => { listen = listener; }, postMessage: (message) => void posted.push(message as { type: string }) },
    });
    listen({ data: { type: 'describe', seq: 1, script: 'mine', source: 'times 2' } } as MessageEvent);
    expect(posted[0]).toMatchObject({ type: 'described', seq: 1, descriptor: { id: 'mine', name: 'Times 2' } });
  });
});

