import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IndicatorConfig, IndicatorPluginHost } from '@tradecanvas/commons';
import { createScriptHandler, defineScript, scriptFromWorker, scriptWorkerIndicator, ta } from '../index.js';
import type { ScriptWorkerLike } from '../index.js';
import { seededBars } from './bars.js';

// The threat: a script made of a source someone else wrote runs in the worker, and the day what
// makes it is wrong, that code answers the page whatever it likes. The page reads each answer.

const BARS = seededBars(50);

const sma = defineScript({
  id: 'sma',
  name: 'SMA',
  overlay: true,
  inputs: { length: { default: 5, kind: 'int', min: 1 } },
  setup({ inputs, plot }) {
    const avg = ta.sma(inputs.length);
    const line = plot('SMA');
    return (bar) => {
      line.set(avg(bar.close));
    };
  },
});

/** A worker whose answers the test writes, or the real handler's, as `honest` says. */
class TestWorker implements ScriptWorkerLike {
  sent: { type: string; run?: number; seq?: number }[] = [];
  terminated = false;
  private listeners: ((event: MessageEvent) => void)[] = [];
  private readonly handle = createScriptHandler([sma], (message) => this.say(structuredClone(message)));

  constructor(private readonly honest = true) {}

  postMessage(message: unknown): void {
    const copy = structuredClone(message) as { type: string; run?: number; seq?: number };
    this.sent.push(copy);
    if (this.honest) queueMicrotask(() => !this.terminated && this.handle(copy as never));
  }

  /** What the worker posts, a task later. */
  say(data: unknown): void {
    queueMicrotask(() => {
      if (!this.terminated) for (const listen of this.listeners) listen({ data } as MessageEvent);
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

const configOf = (): IndicatorConfig => ({ id: 'sma', instanceId: 's1', params: { length: 5 } });
const host: IndicatorPluginHost = { recompute: () => {} };
const errorsOf = (out: { meta?: Record<string, unknown> }) => (out.meta as { errors: { message: string; limit?: string }[] }).errors;

/** A plugin on a worker that answers only what the test says, with its first load sent. */
function hostile() {
  const workers: TestWorker[] = [];
  const plugin = scriptWorkerIndicator(sma, {
    spawn: () => {
      const worker = new TestWorker(false);
      workers.push(worker);
      return worker;
    },
  });
  plugin.connect!(host);
  const config = configOf();
  plugin.calculate(BARS, config);
  const load = workers[0].sent[0] as { run: number; seq: number };
  return { plugin, config, workers, load };
}

const patch = (load: { run: number; seq: number }, over: Record<string, unknown> = {}) => ({
  type: 'patch', run: load.run, seq: load.seq, from: 0, points: BARS.map(() => ({ p0: 1 })), palette: [], drawings: [], errors: [], ...over,
});

describe('what a worker answers, as the page reads it', () => {
  afterEach(() => vi.useRealTimers());

  it('takes a well-formed answer to the request waiting', async () => {
    const { plugin, config, workers, load } = hostile();
    workers[0].say(patch(load));
    await settle();
    expect(workers[0].terminated).toBe(false);
    expect(plugin.calculate(BARS, config).series![0]).toEqual({ p0: 1 });
  });

  it.each([
    ['an answer to no request', (load: { run: number; seq: number }) => patch(load, { seq: load.seq + 7 })],
    ['an answer of another run', (load: { run: number; seq: number }) => patch(load, { run: load.run + 1 })],
    ['a point past the bars it was sent', (load: { run: number; seq: number }) => patch(load, { points: [...BARS, BARS[0]].map(() => ({ p0: 1 })) })],
    ['a first bar past them', (load: { run: number; seq: number }) => patch(load, { from: BARS.length + 1, points: [] })],
    ['a negative first bar', (load: { run: number; seq: number }) => patch(load, { from: -3 })],
    ['a point that is not numbers', (load: { run: number; seq: number }) => patch(load, { points: BARS.map(() => ({ p0: 'x' })) })],
    ['a drawing of no kind', (load: { run: number; seq: number }) => patch(load, { drawings: [{ kind: 'script', src: 'x' }] })],
    ['more drawings than a run keeps', (load: { run: number; seq: number }) => patch(load, { drawings: Array.from({ length: 6000 }, () => ({ kind: 'label', at: { bar: 0, value: 1 }, text: 'a' })) })],
    ['errors that are not a list', (load: { run: number; seq: number }) => patch(load, { errors: 'boom' })],
    ['a description it did not ask for', (load: { run: number; seq: number }) => ({ type: 'described', seq: load.seq, descriptor: {} })],
    ['a point with a key no plot has', (load: { run: number; seq: number }) => patch(load, { points: BARS.map(() => ({ toString: 1 })) })],
    ['a hole among its drawings', (load: { run: number; seq: number }) => patch(load, { drawings: new Array(3) })],
    ['a hole among its points', (load: { run: number; seq: number }) => patch(load, { points: new Array(BARS.length) })],
    ['more points of polylines than a run keeps', (load: { run: number; seq: number }) => patch(load, {
      drawings: Array.from({ length: 101 }, () => ({ kind: 'polyline', points: Array.from({ length: 10_000 }, (_, bar) => ({ bar, value: 1 })) })),
    })],
  ])('stops the worker, and the runs in it, for %s', async (_what, answer) => {
    const { plugin, config, workers, load } = hostile();
    workers[0].say(answer(load));
    await settle();
    expect(workers[0].terminated).toBe(true);
    const out = plugin.calculate(BARS, config);
    expect(errorsOf(out)[0].message).toMatch(/not a script worker/);
    expect(out.series!.every((point) => point === null)).toBe(true);
  });

  it('stops a worker that posts with nothing asked of it', async () => {
    const { workers, load } = hostile();
    workers[0].say(patch(load));
    workers[0].say(patch(load));
    await settle();
    expect(workers[0].terminated).toBe(true);
  });

  it('cuts long text and leaves out what is no colour', async () => {
    const { plugin, config, workers, load } = hostile();
    workers[0].say(patch(load, {
      palette: ['#22c55e', 'url(https://example.test/x)', 'red;background:url(x)'],
      drawings: [{ kind: 'label', at: { bar: 1, value: 2 }, text: 'x'.repeat(100_000), color: 'url(https://example.test/y)', onclick: 'x' }],
      errors: [{ bar: 1, message: 'y'.repeat(100_000) }],
    }));
    await settle();
    expect(workers[0].terminated).toBe(false);
    const out = plugin.calculate(BARS, config);
    expect(out.palette).toEqual(['#22c55e', '', '']);
    const label = out.drawings![0] as unknown as Record<string, unknown>;
    expect((label.text as string).length).toBe(4096);
    expect(label).not.toHaveProperty('color');
    expect(label).not.toHaveProperty('onclick');
    expect(errorsOf(out)[0].message.length).toBe(4096);
  });

  // A script passes on what it was given: a price that is na, a number where a text goes.
  it('leaves out a drawing at no price and a field it cannot read, and goes on', async () => {
    const { plugin, config, workers, load } = hostile();
    workers[0].say(patch(load, {
      drawings: [
        { kind: 'label', at: { bar: 1, value: Number.NaN }, text: 'na' },
        { kind: 'label', at: { bar: 2, value: 3 }, text: 42, size: Number.NaN, position: 'sideways' },
        { kind: 'polyline', points: [{ bar: 0, value: 1 }, { bar: 1, value: Number.POSITIVE_INFINITY }, { bar: 2, value: 2 }] },
      ],
    }));
    await settle();
    expect(workers[0].terminated).toBe(false);
    const drawings = plugin.calculate(BARS, config).drawings as unknown as Record<string, unknown>[];
    expect(drawings).toEqual([
      { kind: 'label', at: { bar: 2, value: 3 }, text: '42' },
      { kind: 'polyline', points: [{ bar: 0, value: 1 }, { bar: 2, value: 2 }] },
    ]);
  });

  it('starts no other worker for a run it stopped while the bars tick on, and does for other bars', async () => {
    const { plugin, config, workers, load } = hostile();
    workers[0].say(patch(load, { seq: 999 }));
    await settle();
    const ticked = BARS.map((bar, i) => (i === BARS.length - 1 ? { ...bar, close: bar.close + 1 } : bar));
    plugin.calculate(ticked, config);
    plugin.calculate([...ticked, { ...ticked[ticked.length - 1], time: ticked[ticked.length - 1].time + 60_000 }], config);
    expect(workers).toHaveLength(1);
    plugin.calculate(seededBars(40, 11), config);
    expect(workers).toHaveLength(2);
  });

  it('starts no other worker for a run that hung, while the bars tick on', async () => {
    vi.useFakeTimers();
    const { plugin, config, workers } = hostile();
    await vi.advanceTimersByTimeAsync(5000);
    expect(workers[0].terminated).toBe(true);
    expect(errorsOf(plugin.calculate(BARS, config))[0].limit).toBe('time');
    const ticked = BARS.map((bar, i) => (i === BARS.length - 1 ? { ...bar, close: bar.close + 1 } : bar));
    plugin.calculate(ticked, config);
    expect(workers).toHaveLength(1);
  });
});

describe('what a worker answers to describe a source', () => {
  /** scriptFromWorker on a worker that answers `answer`. */
  const described = (answer: unknown) => {
    const worker = new TestWorker(false);
    worker.postMessage = (message) => {
      worker.sent.push(message as { type: string });
      worker.say(answer);
    };
    return { worker, made: scriptFromWorker({ id: 'mine', source: 'x', spawn: () => worker }) };
  };

  it('cuts a long failure, and refuses what is neither a description nor a failure', async () => {
    const long = described({ type: 'failed', run: 0, seq: 0, message: 'z'.repeat(100_000) });
    await expect(long.made).rejects.toThrow(/^z{4096}$/);
    const odd = described({ type: 'patch', run: 0, seq: 0 });
    await expect(odd.made).rejects.toThrow(/did not say what the script draws/);
    expect(odd.worker.terminated).toBe(true);
  });
});
