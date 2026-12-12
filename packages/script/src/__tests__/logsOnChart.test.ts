import { describe, expect, it } from 'vitest';
import type { IndicatorConfig, IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { createScriptHandler, defineScript, MOST_LOG_TEXT, MOST_LOGS, scriptIndicator, scriptWorkerIndicator, SETUP_BAR } from '../index.js';
import type { Script, ScriptInputs, ScriptLog, ScriptWorkerLike } from '../index.js';
import type { PatchResponse, ScriptWorkerResponse } from '../worker/messages.js';
import { seededBars } from './bars.js';

const BARS = seededBars(6);
const [FIRST, SECOND, THIRD, FOURTH] = BARS;

/** A line in its setup, a line a bar, a second on a bar that closed above 500, and a throw on a close below zero. */
const talker = defineScript({
  id: 'talker',
  name: 'Talker',
  setup({ log, plot }) {
    const line = plot('Close');
    log.info('ready');
    return (bar) => {
      line.set(bar.close);
      log.info(`close ${bar.close}`);
      if (bar.close > 500) log.warning(`high at ${bar.index}`);
      if (bar.close < 0) throw new Error('below zero');
    };
  },
});

const configOf = (): IndicatorConfig => ({ id: 'talker', instanceId: 't1', params: {} });
const logsOf = (output: IndicatorOutput) => (output.meta?.logs ?? []) as ScriptLog[];
const said = (output: IndicatorOutput) => logsOf(output).map((line) => `${line.bar} ${line.level} ${line.message}`);

/** A worker on this thread, answering a task later through a structured clone, as a real one does. */
class InProcessWorker implements ScriptWorkerLike {
  answered: ScriptWorkerResponse[] = [];
  terminated = false;
  private listeners: ((event: MessageEvent) => void)[] = [];
  private readonly handle;

  constructor(scripts: readonly Script<ScriptInputs>[], private readonly change: (answer: ScriptWorkerResponse) => unknown = (answer) => answer) {
    this.handle = createScriptHandler(scripts, (message) => {
      this.answered.push(structuredClone(message));
      const copy = structuredClone(this.change(message));
      queueMicrotask(() => {
        for (const listen of this.listeners) listen({ data: copy } as MessageEvent);
      });
    });
  }

  postMessage(message: unknown): void {
    const copy = structuredClone(message);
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
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

const inWorker = (script: Script<ScriptInputs> = talker as never, change?: (answer: ScriptWorkerResponse) => unknown) => {
  const workers: InProcessWorker[] = [];
  const plugin = scriptWorkerIndicator(script, {
    spawn: () => {
      const worker = new InProcessWorker([script], change);
      workers.push(worker);
      return worker;
    },
  });
  return { plugin, workers };
};

describe('a script drawn on a chart gives the chart its lines', () => {
  it('gives those of the setup and of the bars loaded, in its output', () => {
    const plugin = scriptIndicator(talker);

    const output = plugin.calculate([FIRST, SECOND], configOf());

    expect(logsOf(output)).toEqual([
      { bar: SETUP_BAR, time: Number.NaN, level: 'info', message: 'ready' },
      { bar: 0, time: FIRST.time, level: 'info', message: `close ${FIRST.close}` },
      { bar: 1, time: SECOND.time, level: 'info', message: `close ${SECOND.close}` },
    ]);
  });

  it('gives the live bar as a tick last ran it, then a new bar after it', () => {
    const plugin = scriptIndicator(talker);
    const config = configOf();
    let bars: OHLCBar[] = [FIRST, SECOND];
    const output = plugin.calculate(bars, config);

    bars = [FIRST, { ...SECOND, close: 600 }];
    plugin.update!(bars, config, output, 1);
    const ticked = said(output);
    bars = [...bars, THIRD];
    plugin.update!(bars, config, output, 1);

    expect(ticked).toEqual([`${SETUP_BAR} info ready`, `0 info close ${FIRST.close}`, '1 info close 600', '1 warning high at 1']);
    expect(said(output)).toEqual([...ticked, `2 info close ${THIRD.close}`]);
  });

  it('gives what the bar it stopped on said, beside where it stopped', () => {
    const plugin = scriptIndicator(talker);

    const output = plugin.calculate([FIRST, { ...SECOND, close: -1 }, THIRD], configOf());

    expect(said(output)).toEqual([`${SETUP_BAR} info ready`, `0 info close ${FIRST.close}`, '1 info close -1']);
    expect((output.meta?.errors as { bar: number }[]).map((error) => error.bar)).toEqual([1]);
  });
});

describe('a script run in a worker gives the chart its lines', () => {
  it('gives what the same script gives on the page, through a load, ticks and new bars', async () => {
    const page = scriptIndicator(talker);
    const { plugin } = inWorker();
    const [pageConfig, config] = [configOf(), configOf()];
    // One list of bars, changed in place as a chart's is: a worker's run goes on only from the bars it was given.
    const bars: OHLCBar[] = [FIRST, SECOND];
    const onPage = page.calculate(bars, pageConfig);
    const output = plugin.calculate(bars, config);
    await settle();
    const loaded = said(output);
    /** Each step: what becomes of the bars, and the first bar it changes. */
    const steps: [() => void, number][] = [
      [() => { bars[1] = { ...SECOND, close: 600 }; }, 1],
      [() => { bars[1] = { ...SECOND, close: 601 }; }, 1],
      [() => { bars[1] = { ...SECOND, close: 7 }; bars.push(THIRD); }, 1],
      [() => { bars[2] = { ...THIRD, close: 900 }; }, 2],
      [() => { bars.push(FOURTH); }, 2],
    ];

    expect(loaded).toEqual(said(onPage));
    expect(loaded).toHaveLength(3);
    for (const [change, from] of steps) {
      change();
      expect(page.update!(bars, pageConfig, onPage, from)).toBe(onPage);
      expect(plugin.update!(bars, config, output, from)).toBe(output);
      await settle();
      expect(logsOf(output)).toEqual(logsOf(onPage));
    }
    expect(said(output)).toEqual([`${SETUP_BAR} info ready`, `0 info close ${FIRST.close}`, '1 info close 7', '2 info close 900', '2 warning high at 2', `3 info close ${FOURTH.close}`]);
  });

  it('is sent only the lines of the bars a tick ran, not every line again', async () => {
    const { plugin, workers } = inWorker();
    const config = configOf();
    const bars = [FIRST, SECOND, THIRD];
    const output = plugin.calculate(bars, config);
    await settle();

    expect(plugin.update!(bars, config, output, 2)).toBe(output);
    await settle();

    const patches = workers[0].answered.filter((answer): answer is PatchResponse => answer.type === 'patch');
    expect(patches[0].logsFrom).toBe(SETUP_BAR);
    expect(patches[0].logs).toHaveLength(4);
    expect(patches[1].logsFrom).toBe(2);
    expect(patches[1].logs).toEqual([{ bar: 2, time: THIRD.time, level: 'info', message: `close ${THIRD.close}` }]);
    expect(said(output)).toHaveLength(4);
  });

  it('holds the latest lines only, as the run does', async () => {
    const many = defineScript({
      id: 'many',
      name: 'Many',
      setup({ log }) {
        return (bar) => {
          for (let k = 0; k < (bar.close > 1000 ? 10 : 700); k++) log.info(`${bar.index}.${k}`);
        };
      },
    });
    const page = scriptIndicator(many);
    const { plugin } = inWorker(many as never);
    const [pageConfig, config]: IndicatorConfig[] = [{ id: 'many', instanceId: 'p', params: {} }, { id: 'many', instanceId: 'w', params: {} }];
    const bars: OHLCBar[] = [FIRST, SECOND, THIRD];
    const onPage = page.calculate(bars, pageConfig);
    const output = plugin.calculate(bars, config);
    await settle();
    const loaded = logsOf(output).length;

    bars[2] = { ...THIRD, close: 2000 };
    expect(page.update!(bars, pageConfig, onPage, 2)).toBe(onPage);
    expect(plugin.update!(bars, config, output, 2)).toBe(output);
    await settle();

    expect(loaded).toBe(MOST_LOGS);
    expect(logsOf(output)).toHaveLength(310);
    expect(logsOf(output)).toEqual(logsOf(onPage));
  });

  it('has none for a script that logs nothing, and is sent none', async () => {
    const quiet = defineScript({ id: 'quiet', name: 'Quiet', setup: ({ plot }) => { const line = plot('Close'); return (bar) => line.set(bar.close); } });
    const { plugin, workers } = inWorker(quiet as never);
    const output = plugin.calculate([FIRST, SECOND], { id: 'quiet', instanceId: 'q', params: {} });
    await settle();

    expect(logsOf(output)).toEqual([]);
    expect(workers[0].answered[0]).not.toHaveProperty('logs');
  });

  it('gives the lines of the setup of a run that has no bar yet', async () => {
    const page = scriptIndicator(talker);
    const { plugin } = inWorker();

    const onPage = page.calculate([], configOf());
    const output = plugin.calculate([], configOf());
    await settle();

    expect(said(onPage)).toEqual([`${SETUP_BAR} info ready`]);
    expect(logsOf(output)).toEqual(logsOf(onPage));
  });

  it('gives lines that stay as they were read, on the page and from a worker', async () => {
    const page = scriptIndicator(talker);
    const { plugin } = inWorker();
    const [pageConfig, config] = [configOf(), configOf()];
    const bars: OHLCBar[] = [FIRST, SECOND];
    const onPage = page.calculate(bars, pageConfig);
    const output = plugin.calculate(bars, config);
    await settle();
    const [readOnPage, read] = [logsOf(onPage), logsOf(output)];
    const before = said(output);

    bars[1] = { ...SECOND, close: 600 };
    page.update!(bars, pageConfig, onPage, 1);
    plugin.update!(bars, config, output, 1);
    await settle();

    expect(readOnPage.map((line) => `${line.bar} ${line.level} ${line.message}`)).toEqual(before);
    expect(read.map((line) => `${line.bar} ${line.level} ${line.message}`)).toEqual(before);
    expect(said(output)).toHaveLength(before.length + 1);
  });

  it('shows no line of the run before, beside the error of a worker stopped as it loaded other bars', async () => {
    let answers = 0;
    const { plugin, workers } = inWorker(talker as never, (answer) => (answer.type === 'patch' && ++answers === 2 ? { ...answer, logs: 'none' } : answer));
    const config = configOf();
    const output = plugin.calculate([FIRST, SECOND], config);
    await settle();
    const loaded = said(output);

    const after = plugin.calculate([THIRD, FOURTH], config);
    await settle();

    expect(loaded).toHaveLength(3);
    expect(workers[0].terminated).toBe(true);
    expect(after.meta?.errors).toHaveLength(1);
    expect(logsOf(after)).toEqual([]);
  });

  it('cuts a line whose words are too long', async () => {
    const { plugin } = inWorker(talker as never, (answer) => {
      const patch = answer as PatchResponse;
      return patch.logs ? { ...patch, logs: patch.logs.map((line) => ({ ...line, message: 'x'.repeat(MOST_LOG_TEXT + 900) })) } : answer;
    });

    const output = plugin.calculate([FIRST, SECOND], configOf());
    await settle();

    expect(logsOf(output).map((line) => line.message.length)).toEqual([MOST_LOG_TEXT, MOST_LOG_TEXT, MOST_LOG_TEXT]);
  });

  it.each([
    ['lines that are no list', { logs: 'all of them' }],
    ['more lines than a run holds', { logs: Array.from({ length: MOST_LOGS + 1 }, () => ({ bar: 0, time: FIRST.time, level: 'info', message: 'x' })) }],
    ['a line of a bar it does not hold', { logs: [{ bar: 9, time: FIRST.time, level: 'info', message: 'x' }] }],
    ['a line of a bar before those it says it sends', { logsFrom: 1, logs: [{ bar: 0, time: FIRST.time, level: 'info', message: 'x' }] }],
    ['a line of the setup among those of later bars', { logsFrom: 1, logs: [{ bar: SETUP_BAR, time: Number.NaN, level: 'info', message: 'x' }] }],
    ['a line of no time', { logs: [{ bar: 0, time: Number.POSITIVE_INFINITY, level: 'info', message: 'x' }] }],
    ['a line at no level', { logs: [{ bar: 0, time: FIRST.time, level: 'shout', message: 'x' }] }],
    ['lines from no bar', { logsFrom: -2 }],
    ['lines from past its bars', { logsFrom: 99 }],
  ])('stops a worker that answers %s', async (_what, over) => {
    const { plugin, workers } = inWorker(talker as never, (answer) => (answer.type === 'patch' ? { ...answer, ...over } : answer));

    const output = plugin.calculate([FIRST, SECOND], configOf());
    await settle();

    expect(workers[0].terminated).toBe(true);
    expect(logsOf(output)).toEqual([]);
  });
});
