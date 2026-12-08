import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IndicatorConfig, IndicatorOutput, IndicatorPluginHost, OHLCBar } from '@tradecanvas/commons';
import { createScriptHandler, defineScript, scriptIndicator, scriptWorkerIndicator, ta } from '../index.js';
import type { Script, ScriptInputs, ScriptWorkerLike } from '../index.js';
import { seededBars } from './bars.js';

const BARS = seededBars(300);

const emaCross = defineScript({
  id: 'emaCross',
  name: 'EMA Cross',
  overlay: true,
  inputs: { fast: { default: 9, kind: 'int', min: 1 } },
  setup({ inputs, plot, shape, drawings }) {
    const fast = ta.ema(inputs.fast);
    const slow = ta.ema(21);
    const up = ta.crossover();
    const a = plot('Fast', { color: '#f5c542' });
    const b = plot('Slow');
    const mark = shape('Up', { shape: 'triangleUp', position: 'belowBar' });
    const draw = drawings({ maxLabels: 5 });
    return (bar) => {
      const f = a.set(fast(bar.close), bar.close > bar.open ? '#22c55e' : undefined);
      const s = b.set(slow(bar.close));
      if (mark.set(up(f, s))) draw.label({ at: { bar: bar.index, value: bar.low }, text: 'up' });
    };
  },
});

/** A worker on this thread: what it is sent and what it answers go through a structured clone a task later, as a real one's do. */
class InProcessWorker implements ScriptWorkerLike {
  sent: { type: string }[] = [];
  terminated = false;
  private listeners: ((event: MessageEvent) => void)[] = [];
  private readonly handle;

  constructor(scripts: readonly Script<ScriptInputs>[], private readonly silent = false) {
    this.handle = createScriptHandler(scripts, (message) => {
      const copy = structuredClone(message);
      queueMicrotask(() => {
        if (!this.terminated) for (const listen of this.listeners) listen({ data: copy } as MessageEvent);
      });
    });
  }

  postMessage(message: unknown): void {
    const copy = structuredClone(message) as { type: string };
    this.sent.push(copy);
    if (this.silent) return;
    queueMicrotask(() => {
      if (!this.terminated) this.handle(copy as never);
    });
  }

  addEventListener(_type: 'message', listener: (event: MessageEvent) => void): void {
    this.listeners.push(listener);
  }

  terminate(): void {
    this.terminated = true;
  }
}

const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

const configOf = (params: Record<string, number> = {}): IndicatorConfig => ({ id: 'emaCross', instanceId: 'e1', params: { fast: 9, ...params } });

/** The chart's side: the configs it was asked to compute again. */
const hostOf = () => {
  const asked: IndicatorConfig[] = [];
  const host: IndicatorPluginHost = { recompute: (config) => asked.push(config) };
  return { host, asked };
};

const valuesOf = (out: IndicatorOutput) => out.series!.map((point) => (point ? { ...point } : null));

/** What the script gives on this thread, for the same bars. */
const expected = (bars: OHLCBar[], params: Record<string, number> = {}) => {
  const out = scriptIndicator(emaCross).calculate(bars, configOf(params));
  return { values: valuesOf(out), drawings: out.drawings, palette: out.palette };
};

describe('a script run in a worker', () => {
  afterEach(() => vi.useRealTimers());

  it('draws nothing till the worker answers, then asks the chart to compute it again and gives the worker’s output', async () => {
    const worker = new InProcessWorker([emaCross]);
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => worker });
    const { host, asked } = hostOf();
    plugin.connect!(host);
    const config = configOf();
    const first = plugin.calculate(BARS, config);
    expect(first.series!.every((point) => point === null)).toBe(true);
    await settle();
    expect(asked).toEqual([config]);
    const out = plugin.calculate(BARS, config);
    const want = expected(BARS);
    expect(valuesOf(out)).toEqual(want.values);
    expect(out.drawings).toEqual(want.drawings);
    expect(out.palette).toEqual(want.palette);
    expect(worker.sent.filter((m) => m.type === 'load')).toHaveLength(1);
  });

  it('sends a tick and a new bar as one bar each, and ends where the script on this thread ends', async () => {
    const worker = new InProcessWorker([emaCross]);
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => worker });
    const { host } = hostOf();
    plugin.connect!(host);
    const config = configOf();
    const bars = BARS.slice(0, 200);
    plugin.calculate(bars, config);
    await settle();
    let out = plugin.calculate(bars, config);
    for (let i = 200; i < 230; i++) {
      const last = bars[bars.length - 1];
      bars[bars.length - 1] = { ...last, close: (last.high + last.low) / 2 };
      out = plugin.update!(bars, config, out, bars.length - 1) ?? plugin.calculate(bars, config);
      bars.push(BARS[i]);
      out = plugin.update!(bars, config, out, bars.length - 1) ?? plugin.calculate(bars, config);
      // A computation asked for meanwhile gives what it has, and loads nothing again.
      out = plugin.calculate(bars, config);
    }
    await settle();
    out = plugin.calculate(bars, config);
    expect(valuesOf(out)).toEqual(expected(bars).values);
    expect(worker.sent.filter((m) => m.type === 'load')).toHaveLength(1);
    expect(worker.sent.filter((m) => m.type === 'tick')).toHaveLength(30);
    expect(worker.sent.filter((m) => m.type === 'next')).toHaveLength(30);
  });

  it('loads again for other inputs, and for other bars', async () => {
    const worker = new InProcessWorker([emaCross]);
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => worker });
    plugin.connect!(hostOf().host);
    const config = configOf();
    plugin.calculate(BARS, config);
    await settle();
    config.params.fast = 5;
    plugin.calculate(BARS, config);
    await settle();
    expect(valuesOf(plugin.calculate(BARS, config))).toEqual(expected(BARS, { fast: 5 }).values);
    const other = BARS.slice(0, 120);
    plugin.calculate(other, config);
    await settle();
    expect(valuesOf(plugin.calculate(other, config))).toEqual(expected(other, { fast: 5 }).values);
    expect(worker.sent.filter((m) => m.type === 'load')).toHaveLength(3);
  });

  it('keeps each instance’s run apart in one worker', async () => {
    const worker = new InProcessWorker([emaCross]);
    let spawned = 0;
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => (spawned++, worker) });
    plugin.connect!(hostOf().host);
    const a = configOf({ fast: 4 });
    const b = { ...configOf({ fast: 12 }), instanceId: 'e2' };
    plugin.calculate(BARS, a);
    plugin.calculate(BARS, b);
    await settle();
    expect(valuesOf(plugin.calculate(BARS, a))).toEqual(expected(BARS, { fast: 4 }).values);
    expect(valuesOf(plugin.calculate(BARS, b))).toEqual(expected(BARS, { fast: 12 }).values);
    expect(spawned).toBe(1);
  });

  it('stops a worker that does not answer in time, says so, and starts another only for other inputs', async () => {
    vi.useFakeTimers();
    const workers: InProcessWorker[] = [];
    const plugin = scriptWorkerIndicator(emaCross, {
      spawn: () => {
        const worker = new InProcessWorker([emaCross], workers.length === 0);
        workers.push(worker);
        return worker;
      },
      timeoutMs: 500,
    });
    const { host, asked } = hostOf();
    plugin.connect!(host);
    const config = configOf();
    plugin.calculate(BARS, config);
    vi.advanceTimersByTime(499);
    expect(workers[0].terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(workers[0].terminated).toBe(true);
    expect(asked).toEqual([config]);
    const stopped = plugin.calculate(BARS, config);
    expect((stopped.meta as { errors: { limit?: string; message: string }[] }).errors[0]).toMatchObject({ limit: 'time' });
    expect(workers).toHaveLength(1);
    config.params.fast = 6;
    plugin.calculate(BARS, config);
    expect(workers).toHaveLength(2);
    await vi.runAllTimersAsync();
    expect(valuesOf(plugin.calculate(BARS, config))).toEqual(expected(BARS, { fast: 6 }).values);
  });

  it('loads again when an older bar changed and the last did not', async () => {
    const worker = new InProcessWorker([emaCross]);
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => worker });
    plugin.connect!(hostOf().host);
    const config = configOf();
    const bars = BARS.slice(0, 200);
    plugin.calculate(bars, config);
    await settle();
    const out = plugin.calculate(bars, config);
    bars[100] = { ...bars[100], close: bars[100].close + 20 };
    expect(plugin.update!(bars, config, out, 100)).toBeNull();
    plugin.calculate(bars, config);
    await settle();
    expect(valuesOf(plugin.calculate(bars, config))).toEqual(expected(bars).values);
    expect(worker.sent.filter((m) => m.type === 'load')).toHaveLength(2);
  });

  it('stops only the run the worker hung on, and loads the others again', async () => {
    vi.useFakeTimers();
    const hang = defineScript({
      id: 'emaCross',
      name: 'Hangs on a flag',
      inputs: { fast: { default: 9, kind: 'int', min: 1 } },
      setup({ inputs, plot }) {
        const line = plot('x');
        return (bar) => { line.set(inputs.fast === 1 && bar.index > 50 ? Number.NaN : bar.close); };
      },
    });
    const workers: InProcessWorker[] = [];
    // The first worker answers nothing for the instance with fast 1: as if its bar never returned.
    const plugin = scriptWorkerIndicator(hang, {
      spawn: () => {
        const worker = new InProcessWorker([hang], false);
        if (workers.length === 0) {
          const post = worker.postMessage.bind(worker);
          worker.postMessage = (message) => {
            const m = message as { params?: { fast?: number }; type: string };
            if (m.type === 'load' && m.params?.fast === 1) {
              worker.sent.push(m);
              worker.postMessage = (later) => { worker.sent.push(later as { type: string }); };
              return;
            }
            post(message);
          };
        }
        workers.push(worker);
        return worker;
      },
      timeoutMs: 500,
    });
    const { host } = hostOf();
    plugin.connect!(host);
    const healthy = { ...configOf({ fast: 5 }), instanceId: 'ok' };
    const stuck = { ...configOf({ fast: 1 }), instanceId: 'stuck' };
    plugin.calculate(BARS, healthy);
    await vi.advanceTimersByTimeAsync(0);
    plugin.calculate(BARS, stuck);
    const out = plugin.calculate(BARS, healthy);
    plugin.update!(BARS, healthy, out, BARS.length - 1);
    await vi.advanceTimersByTimeAsync(500);
    expect(workers[0].terminated).toBe(true);
    expect((plugin.calculate(BARS, stuck).meta as { errors: { limit?: string }[] }).errors[0]).toMatchObject({ limit: 'time' });
    // The healthy one loads again in a new worker, with no error.
    plugin.calculate(BARS, healthy);
    await vi.advanceTimersByTimeAsync(0);
    const back = plugin.calculate(BARS, healthy);
    expect((back.meta as { errors: unknown[] }).errors).toEqual([]);
    expect(back.series!.filter(Boolean).length).toBeGreaterThan(0);
  });

  it('lets an instance’s run go, and the worker once nothing is left', async () => {
    const worker = new InProcessWorker([emaCross]);
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => worker });
    const disconnect = plugin.connect!(hostOf().host) as () => void;
    const a = configOf();
    const b = { ...configOf({ fast: 3 }), instanceId: 'e2' };
    plugin.calculate(BARS, a);
    plugin.calculate(BARS, b);
    await settle();
    plugin.release!(a);
    expect(worker.sent.at(-1)).toMatchObject({ type: 'drop' });
    expect(worker.terminated).toBe(false);
    plugin.release!(b);
    disconnect();
    expect(worker.terminated).toBe(true);
  });

  it('keeps drawing what it had while it loads again', async () => {
    const worker = new InProcessWorker([emaCross]);
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => worker });
    plugin.connect!(hostOf().host);
    const config = configOf();
    plugin.calculate(BARS, config);
    await settle();
    const shorter = BARS.slice(0, 250);
    const meanwhile = plugin.calculate(shorter, config);
    expect(meanwhile.series).toHaveLength(250);
    expect(valuesOf(meanwhile).slice(0, 250)).toEqual(expected(BARS).values.slice(0, 250));
  });

  it('asks the chart once for the answers that came in one task', async () => {
    const worker = new InProcessWorker([emaCross]);
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => worker });
    const { host, asked } = hostOf();
    plugin.connect!(host);
    const config = configOf();
    const bars = BARS.slice(0, 200);
    plugin.calculate(bars, config);
    await settle();
    asked.length = 0;
    let out = plugin.calculate(bars, config);
    for (let t = 0; t < 5; t++) {
      bars[199] = { ...bars[199], close: bars[199].close + 0.1 };
      out = plugin.update!(bars, config, out, 199)!;
    }
    await settle();
    expect(asked).toHaveLength(1);
  });

  it('says why a worker could not run the script', async () => {
    const worker = new InProcessWorker([]);
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => worker });
    const { host, asked } = hostOf();
    plugin.connect!(host);
    const config = configOf();
    plugin.calculate(BARS, config);
    await settle();
    expect(asked).toHaveLength(1);
    const out = plugin.calculate(BARS, config);
    expect((out.meta as { errors: { message: string }[] }).errors[0].message).toMatch(/serveScripts/);
  });

  it('passes the limits on to the worker’s run', async () => {
    const looping = defineScript({
      id: 'loops',
      name: 'Loops',
      setup({ loop, plot }) {
        const line = plot('x');
        return (bar) => {
          for (let k = 0; k < 50; k++) loop();
          line.set(bar.close);
        };
      },
    });
    const worker = new InProcessWorker([looping]);
    const plugin = scriptWorkerIndicator(looping, { spawn: () => worker, limits: { loopSteps: 10 } });
    plugin.connect!(hostOf().host);
    const config = { id: 'loops', instanceId: 'l', params: {} };
    plugin.calculate(BARS, config);
    await settle();
    expect((plugin.calculate(BARS, config).meta as { errors: { limit?: string }[] }).errors[0]).toMatchObject({ bar: 0, limit: 'loop' });
  });

  it('has the descriptor the script has on this thread', () => {
    const plugin = scriptWorkerIndicator(emaCross, { spawn: () => new InProcessWorker([emaCross]) });
    expect(plugin.descriptor).toEqual(scriptIndicator(emaCross).descriptor);
  });
});

describe('a script run in a worker that reads another symbol', () => {
  const OTHER = seededBars(300, 99);
  const ratio = defineScript({
    id: 'ratio',
    name: 'Ratio',
    inputs: { other: { default: 'ETH' } },
    setup({ inputs, plot, request }) {
      const other = request.security(null, () => (bar) => bar.close, { symbol: inputs.other, atClose: true });
      const line = plot('Ratio');
      return (bar) => { line.set(bar.close / other(bar)); };
    },
  });
  const config: IndicatorConfig = { id: 'ratio', instanceId: 'r1', params: { other: 'ETH' } };
  const context = (held: Record<string, OHLCBar[]>) => ({ symbolSeries: (symbol: string) => held[symbol] });

  it('says the symbols its run read once the worker answered, and loads again with their bars', async () => {
    const worker = new InProcessWorker([ratio]);
    const plugin = scriptWorkerIndicator(ratio, { spawn: () => worker });
    const { host } = hostOf();
    plugin.connect!(host);
    expect(plugin.symbolsOf?.(config)).toEqual([]);
    plugin.calculate(BARS, config, context({}));
    await settle();
    expect(plugin.symbolsOf?.(config)).toEqual(['ETH']);
    // No bars of it yet: nothing new to send.
    plugin.calculate(BARS, config, context({}));
    expect(worker.sent.filter((m) => m.type === 'load')).toHaveLength(1);
    plugin.calculate(BARS, config, context({ ETH: OTHER }));
    await settle();
    const out = plugin.calculate(BARS, config, context({ ETH: OTHER }));
    const want = scriptIndicator(ratio).calculate(BARS, config, context({ ETH: OTHER }));
    expect(valuesOf(out)).toEqual(valuesOf(want));
    expect(worker.sent.filter((m) => m.type === 'load')).toHaveLength(2);
    // New bars of it: the run starts again rather than ticking on.
    expect(plugin.update?.(BARS, config, out, 299, context({ ETH: OTHER.slice(0, 200) }))).toBeNull();
  });

  it('refuses a worker that names a symbol that is no text', async () => {
    const { readRunAnswer } = await import('../worker/readResponse.js');
    const answer = { type: 'patch', run: 1, seq: 1, from: 0, points: [], palette: [], drawings: [], errors: [] };
    expect(readRunAnswer({ ...answer, symbols: ['ETH'] }, { run: 1, seq: 1, bars: 0 })).toMatchObject({ symbols: ['ETH'] });
    expect(() => readRunAnswer({ ...answer, symbols: [7] }, { run: 1, seq: 1, bars: 0 })).toThrow(/it\.symbols\[0\]/);
    expect(() => readRunAnswer({ ...answer, symbols: ['ETH\nUSDT'] }, { run: 1, seq: 1, bars: 0 })).toThrow(/it\.symbols\[0\]/);
    expect(() => readRunAnswer({ ...answer, symbols: ['x'.repeat(201)] }, { run: 1, seq: 1, bars: 0 })).toThrow(/it\.symbols\[0\]/);
    expect(() => readRunAnswer({ ...answer, symbols: Array.from({ length: 41 }, (_, i) => `S${i}`) }, { run: 1, seq: 1, bars: 0 })).toThrow(/it\.symbols/);
  });
});

describe('a script run in a worker that reads a lower interval', () => {
  const MINUTES = seededBars(1500, 7).map((bar, i) => ({ ...bar, time: BARS[0].time + i * 60_000 }));
  const inside = defineScript({
    id: 'inside',
    name: 'Inside',
    setup({ plot, request }) {
      const volumes = request.lower('1m', () => (bar) => bar.volume);
      const line = plot('Most');
      return (bar) => {
        const got = volumes(bar);
        line.set(got.length > 0 ? Math.max(...got) : Number.NaN);
      };
    },
  });
  const config: IndicatorConfig = { id: 'inside', instanceId: 'i1', params: {}, interval: '5m' };
  const context = (bars: OHLCBar[] | undefined) => ({ symbolSeries: () => undefined, intervalSeries: (interval: string) => (interval === '1m' ? bars : undefined) });

  it('says the lower intervals its run read once the worker answered, and loads again with their bars', async () => {
    const worker = new InProcessWorker([inside]);
    const plugin = scriptWorkerIndicator(inside, { spawn: () => worker });
    plugin.connect!(hostOf().host);
    expect(plugin.intervalsOf?.(config)).toEqual([]);
    plugin.calculate(BARS, config, context(undefined));
    await settle();
    expect(plugin.intervalsOf?.(config)).toEqual([{ interval: '1m' }]);
    plugin.calculate(BARS, config, context(MINUTES));
    await settle();
    const out = plugin.calculate(BARS, config, context(MINUTES));
    expect(valuesOf(out)).toEqual(valuesOf(scriptIndicator(inside).calculate(BARS, config, context(MINUTES))));
    expect(worker.sent.filter((m) => m.type === 'load')).toHaveLength(2);
    expect(plugin.update?.(BARS, config, out, 299, context(MINUTES.slice(0, 100)))).toBeNull();
  });

  it('sends the live bar’s new lower bars with its tick, and loads again only when older ones changed', async () => {
    const worker = new InProcessWorker([inside]);
    const plugin = scriptWorkerIndicator(inside, { spawn: () => worker });
    plugin.connect!(hostOf().host);
    plugin.calculate(BARS, config, context(MINUTES.slice(0, 1497)));
    await settle();
    plugin.calculate(BARS, config, context(MINUTES.slice(0, 1497)));
    await settle();
    const out = plugin.calculate(BARS, config, context(MINUTES.slice(0, 1497)));
    const loads = worker.sent.filter((m) => m.type === 'load').length;
    expect(plugin.update?.(BARS, config, out, 299, context(MINUTES))).toBe(out);
    await settle();
    expect(worker.sent.filter((m) => m.type === 'load')).toHaveLength(loads);
    const tick = worker.sent[worker.sent.length - 1] as { type: string; intervals?: Record<string, { bars: OHLCBar[] }> };
    expect(tick.type).toBe('tick');
    // The three minutes that came, not the bars before them.
    expect(Object.values(tick.intervals ?? {})[0].bars).toHaveLength(3);
    const now = plugin.calculate(BARS, config, context(MINUTES));
    expect(valuesOf(now)).toEqual(valuesOf(scriptIndicator(inside).calculate(BARS, config, context(MINUTES))));
    // A minute long closed changed: the run is loaded again.
    const changed = MINUTES.map((bar, i) => (i === 10 ? { ...bar, volume: bar.volume + 1 } : bar));
    expect(plugin.update?.(BARS, config, now, 299, context(changed))).toBeNull();
  });

  it('runs its bars again in the worker when the lower bars that came fall in a bar before the live one', async () => {
    const worker = new InProcessWorker([inside]);
    const plugin = scriptWorkerIndicator(inside, { spawn: () => worker });
    plugin.connect!(hostOf().host);
    // Bar 298 holds minutes 1490 to 1494; the last of them, its busiest, comes late.
    const all = MINUTES.map((bar, i) => (i === 1494 ? { ...bar, volume: 1e9 } : bar));
    const late = all.slice(0, 1494);
    plugin.calculate(BARS, config, context(late));
    await settle();
    plugin.calculate(BARS, config, context(late));
    await settle();
    const out = plugin.calculate(BARS, config, context(late));
    expect(plugin.update?.(BARS, config, out, 299, context(all))).toBe(out);
    await settle();
    const now = plugin.calculate(BARS, config, context(all));
    expect(valuesOf(now)[298]).toEqual({ p0: 1e9 });
    expect(valuesOf(now)).toEqual(valuesOf(scriptIndicator(inside).calculate(BARS, config, context(all))));
  });

  it('refuses a worker that names a lower interval it cannot read', async () => {
    const { readRunAnswer } = await import('../worker/readResponse.js');
    const answer = { type: 'patch', run: 1, seq: 1, from: 0, points: [], palette: [], drawings: [], errors: [] };
    const asked = { run: 1, seq: 1, bars: 0 };
    expect(readRunAnswer({ ...answer, intervals: [{ interval: '1m' }, { interval: '5m', symbol: 'ETH' }] }, asked)).toMatchObject({ intervals: [{ interval: '1m' }, { interval: '5m', symbol: 'ETH' }] });
    expect(() => readRunAnswer({ ...answer, intervals: [{ interval: '7x' }] }, asked)).toThrow(/it\.intervals\[0\]\.interval/);
    expect(() => readRunAnswer({ ...answer, intervals: [{ interval: '0m' }] }, asked)).toThrow(/it\.intervals\[0\]\.interval/);
    expect(() => readRunAnswer({ ...answer, intervals: [{ interval: '1m', symbol: 7 }] }, asked)).toThrow(/it\.intervals\[0\]\.symbol/);
    expect(() => readRunAnswer({ ...answer, intervals: Array.from({ length: 9 }, () => ({ interval: '1m' })) }, asked)).toThrow(/it\.intervals/);
  });
});
