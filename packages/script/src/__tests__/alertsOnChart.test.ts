import { describe, expect, it } from 'vitest';
import type { IndicatorAlert, IndicatorConfig, IndicatorPluginHost } from '@tradecanvas/commons';
import { createScriptHandler, defineScript, ScriptRun, scriptIndicator, scriptWorkerIndicator } from '../index.js';
import type { Script, ScriptInputs, ScriptWorkerLike } from '../index.js';
import type { PatchResponse, ScriptWorkerResponse } from '../worker/messages.js';
import { seededBars } from './bars.js';

const BARS = seededBars(6);
const [FIRST, SECOND, THIRD] = BARS;

/** Sends on every bar, at each of the three frequencies. */
const sender = defineScript({
  id: 'sender',
  name: 'Sender',
  setup({ alert, plot }) {
    const line = plot('Close');
    const once = alert({ title: 'Once' });
    const atClose = alert({ title: 'At close', frequency: 'close' });
    const each = alert({ frequency: 'all' });
    return (bar) => {
      line.set(bar.close);
      once.send(`once ${bar.index}`);
      atClose.send(`close ${bar.index}`);
      each.send(`all ${bar.index}`);
    };
  },
});

const configOf = (): IndicatorConfig => ({ id: 'sender', instanceId: 's1', params: {} });

/** The chart's side: the alerts it was told, by the config they were of. */
const hostOf = () => {
  const told: { config: IndicatorConfig; alerts: readonly IndicatorAlert[] }[] = [];
  const host: IndicatorPluginHost = { recompute: () => {}, alert: (config, alerts) => told.push({ config, alerts }) };
  const messages = () => told.flatMap((one) => one.alerts.map((alert) => alert.message));
  return { host, told, messages };
};

/** A worker on this thread, answering a task later through a structured clone, as a real one does. */
class InProcessWorker implements ScriptWorkerLike {
  sent: { type: string; options?: { alertsSentAt?: number[] } }[] = [];
  answered: ScriptWorkerResponse[] = [];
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

  terminated = false;

  postMessage(message: unknown): void {
    const copy = structuredClone(message) as { type: string };
    this.sent.push(copy);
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

describe('a run made again', () => {
  it('does not send once a bar twice when told when the run before sent', () => {
    const before = new ScriptRun(sender);
    before.load([FIRST, SECOND]);
    before.tick(SECOND);

    const again = new ScriptRun(sender, {}, { alertsSentAt: before.alertsSentAt });
    again.load([FIRST, SECOND]);
    again.tick(SECOND);

    expect(again.alerts.map((alert) => alert.message)).toEqual(['all 1']);
  });
});

describe('a script drawn on a chart tells the chart its alerts', () => {
  it('tells none for the bars the chart loads', () => {
    const { host, told } = hostOf();
    const plugin = scriptIndicator(sender);
    plugin.connect!(host);

    plugin.calculate([FIRST, SECOND], configOf());

    expect(told).toEqual([]);
  });

  it('tells those of a tick, with the config of the instance', () => {
    const { host, told } = hostOf();
    const plugin = scriptIndicator(sender);
    plugin.connect!(host);
    const config = configOf();
    const bars = [FIRST, SECOND];
    const output = plugin.calculate(bars, config);

    plugin.update!([FIRST, { ...SECOND, close: SECOND.close + 1 }], config, output, 1);

    expect(told).toHaveLength(1);
    expect(told[0].config).toBe(config);
    expect(told[0].alerts).toEqual([
      { time: SECOND.time, message: 'once 1', title: 'Once' },
      { time: SECOND.time, message: 'all 1' },
    ]);
  });

  it('tells those of every bar run when a new bar comes after a tick', () => {
    const { host, messages } = hostOf();
    const plugin = scriptIndicator(sender);
    plugin.connect!(host);
    const config = configOf();
    const output = plugin.calculate([FIRST, SECOND], config);

    plugin.update!([FIRST, SECOND, THIRD], config, output, 1);

    expect(messages()).toEqual(['once 1', 'all 1', 'close 1', 'all 1', 'once 2', 'all 2']);
  });

  it('does not tell once a bar twice when the chart calculates it again', () => {
    const { host, messages } = hostOf();
    const plugin = scriptIndicator(sender);
    plugin.connect!(host);
    const config = configOf();
    const bars = [FIRST, SECOND];
    plugin.update!(bars, config, plugin.calculate(bars, config), 1);

    plugin.update!(bars, config, plugin.calculate(bars, config), 1);

    expect(messages()).toEqual(['once 1', 'all 1', 'all 1']);
  });

  it('tells once a bar again for the bar of another symbol at the same time', () => {
    const { host, messages } = hostOf();
    const plugin = scriptIndicator(sender);
    plugin.connect!(host);
    const config: IndicatorConfig = { ...configOf(), symbol: { symbol: 'AAA' } };
    const bars = [FIRST, SECOND];
    plugin.update!(bars, config, plugin.calculate(bars, config), 1);

    config.symbol = { symbol: 'BBB' };
    plugin.update!(bars, config, plugin.calculate(bars, config), 1);

    expect(messages()).toEqual(['once 1', 'all 1', 'once 1', 'all 1']);
  });

  it('tells only the alerts of its last two bars when many bars come at once', () => {
    const { host, messages } = hostOf();
    const plugin = scriptIndicator(sender);
    plugin.connect!(host);
    const config = configOf();
    const output = plugin.calculate([FIRST, SECOND], config);

    plugin.update!(BARS, config, output, 1);

    expect(messages()).toEqual(['once 4', 'all 4', 'close 4', 'all 4', 'once 5', 'all 5']);
  });

  it('tells no chart that left', () => {
    const { host, told } = hostOf();
    const plugin = scriptIndicator(sender);
    const leave = plugin.connect!(host) as () => void;
    const config = configOf();
    const output = plugin.calculate([FIRST, SECOND], config);

    leave();
    plugin.update!([FIRST, SECOND], config, output, 1);

    expect(told).toEqual([]);
  });
});

describe('a script run in a worker tells the chart its alerts', () => {
  const inWorker = (change?: (answer: ScriptWorkerResponse) => unknown) => {
    const workers: InProcessWorker[] = [];
    const plugin = scriptWorkerIndicator(sender, {
      spawn: () => {
        const worker = new InProcessWorker([sender], change);
        workers.push(worker);
        return worker;
      },
    });
    return { plugin, workers };
  };

  it('tells those of a tick once the worker answers, and none for the load', async () => {
    const { host, told } = hostOf();
    const { plugin } = inWorker();
    plugin.connect!(host);
    const config = configOf();
    const bars = [FIRST, SECOND];
    const output = plugin.calculate(bars, config);
    await settle();
    const afterLoad = told.length;

    plugin.update!(bars, config, output, 1);
    await settle();

    expect(afterLoad).toBe(0);
    expect(told).toHaveLength(1);
    expect(told[0].config).toBe(config);
    expect(told[0].alerts).toEqual([
      { time: SECOND.time, message: 'once 1', title: 'Once' },
      { time: SECOND.time, message: 'all 1' },
    ]);
  });

  it('loads a run again with when the one before sent', async () => {
    const { host, messages } = hostOf();
    const { plugin, workers } = inWorker();
    plugin.connect!(host);
    const config = configOf();
    const bars = [FIRST, SECOND];
    plugin.update!(bars, config, plugin.calculate(bars, config), 1);
    await settle();

    // Other inputs: the run is loaded again.
    config.params.length = 3;
    const again = plugin.calculate(bars, config);
    await settle();
    plugin.update!(bars, config, again, 1);
    await settle();

    const loads = workers[0].sent.filter((request) => request.type === 'load');
    expect(loads).toHaveLength(2);
    expect(loads[1].options?.alertsSentAt?.[0]).toBe(SECOND.time);
    expect(messages()).toEqual(['once 1', 'all 1', 'all 1']);
  });

  it('cuts an alert whose words are too long, and stops a worker whose alert is of no bar it ran', async () => {
    const long = hostOf();
    const wordy = inWorker((answer) => {
      const patch = answer as PatchResponse;
      return patch.alerts ? { ...patch, alerts: patch.alerts.map((alert) => ({ ...alert, message: 'x'.repeat(5000) })) } : answer;
    });
    wordy.plugin.connect!(long.host);
    const config = configOf();
    const bars = [FIRST, SECOND];
    wordy.plugin.update!(bars, config, wordy.plugin.calculate(bars, config), 1);
    await settle();

    const none = hostOf();
    const lying = inWorker((answer) => {
      const patch = answer as PatchResponse;
      return patch.alerts ? { ...patch, alerts: patch.alerts.map((alert) => ({ ...alert, bar: 99 })) } : answer;
    });
    lying.plugin.connect!(none.host);
    const other = configOf();
    lying.plugin.update!(bars, other, lying.plugin.calculate(bars, other), 1);
    await settle();

    expect(long.told[0].alerts[0].message).toHaveLength(4096);
    expect(none.told).toEqual([]);
    expect(lying.workers[0].terminated).toBe(true);
  });

  it.each([
    ['alerts that are no list', { alerts: 'all of them' }],
    ['more alerts than two bars send', { alerts: Array.from({ length: 201 }, () => ({ bar: 1, time: SECOND.time, message: 'x' })) }],
    ['an alert of no time', { alerts: [{ bar: 1, time: Number.POSITIVE_INFINITY, message: 'x' }] }],
    ['times of sending that are no list', { alertsSentAt: { 0: 1 } }],
    ['more times of sending than a run tells', { alertsSentAt: Array.from({ length: 1001 }, () => 1) }],
  ])('stops a worker that answers %s', async (_what, over) => {
    const { host, told } = hostOf();
    const { plugin, workers } = inWorker((answer) => {
      const patch = answer as PatchResponse;
      return patch.alerts ? { ...patch, ...over } : answer;
    });
    plugin.connect!(host);
    const config = configOf();
    const bars = [FIRST, SECOND];

    plugin.update!(bars, config, plugin.calculate(bars, config), 1);
    await settle();

    expect(told).toEqual([]);
    expect(workers[0].terminated).toBe(true);
  });

  it('tells once a bar again in a worker for the bar of another symbol at the same time', async () => {
    const { host, messages } = hostOf();
    const { plugin } = inWorker();
    plugin.connect!(host);
    const config: IndicatorConfig = { ...configOf(), symbol: { symbol: 'AAA' } };
    const bars = [FIRST, SECOND];
    plugin.update!(bars, config, plugin.calculate(bars, config), 1);
    await settle();

    config.symbol = { symbol: 'BBB' };
    // Other inputs load the run again: the script does not read the symbol itself.
    config.params.length = 3;
    const again = plugin.calculate(bars, config);
    await settle();
    plugin.update!(bars, config, again, 1);
    await settle();

    expect(messages()).toEqual(['once 1', 'all 1', 'once 1', 'all 1']);
  });
});
