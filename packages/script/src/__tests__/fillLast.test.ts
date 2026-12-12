import { describe, expect, it } from 'vitest';
import type { IndicatorConfig, IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, type Script } from '../index.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import { scriptWorkerIndicator, type ScriptWorkerLike } from '../worker/scriptWorkerIndicator.js';
import type { ScriptWorkerRequest, ScriptWorkerResponse } from '../worker/messages.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { seededBars } from './bars.js';

const BARS = seededBars(40);
const configOf = (id: string): IndicatorConfig => ({ id, instanceId: 'x', params: {} });

/** A band shaded on the last four bars, one across gaps, one plain, one on the last three bars of plots drawn two bars on, one of no bars, one of plots drawn two bars back, and one of a plot that is itself on the last two bars only. */
const bands = defineScript({
  id: 'bands',
  name: 'Bands',
  overlay: true,
  setup({ plot, fill }) {
    const high = plot('High');
    const low = plot('Low');
    const on = plot('On', { offset: 2 });
    const under = plot('Under', { offset: 2 });
    fill(high, low, { last: 4 });
    fill(high, low, { acrossGaps: true });
    fill(high, low);
    fill(on, under, { last: 3, acrossGaps: true });
    fill(high, low, { last: 0 });
    const back = plot('Back', { offset: -2 });
    const few = plot('Few', { last: 2 });
    fill(back, low, { last: 3 });
    fill(few, low, { last: 5 });
    return (bar) => {
      high.set(bar.high);
      low.set(bar.low);
      on.set(bar.high);
      under.set(bar.low);
      back.set(bar.high);
      few.set(bar.high);
    };
  },
});

const marked = (out: IndicatorOutput, key: string) => out.series!.flatMap((point, i) => (point?.[key] !== undefined ? [i] : []));
const drawn = ({ series, ahead, palette }: IndicatorOutput) => ({ series, ahead, palette });

describe('a fill on the last bars only, and one across gaps', () => {
  const plugin = scriptIndicator(bands);
  const out = plugin.calculate(BARS, configOf('bands'));

  it('declares where it is shaded and that it goes across gaps, only where asked', () => {
    const fills = plugin.descriptor.fills!;
    expect(fills.map(({ where, acrossGaps }) => ({ where, acrossGaps }))).toEqual([
      { where: 'f0' }, { acrossGaps: true }, {}, { where: 'f3', acrossGaps: true }, { where: 'f4' }, { where: 'f5' }, { where: 'f6' },
    ]);
    expect(fills[1]).not.toHaveProperty('where');
    expect(fills[0]).not.toHaveProperty('acrossGaps');
  });

  it('marks the last so many bars, and none for a fill of no bars', () => {
    expect(marked(out, 'f0')).toEqual([36, 37, 38, 39]);
    expect(marked(out, 'f4')).toEqual([]);
    for (const key of ['f1', 'f2']) expect(marked(out, key)).toEqual([]);
  });

  it('marks them where its first plot is drawn, past the last bar too', () => {
    // The last three bars' values are drawn two bars on: at bars 39, 40 and 41.
    expect(marked(out, 'f3')).toEqual([39]);
    expect(out.ahead!.map((point) => point?.f3)).toEqual([1, 1]);
    // The last three bars' values drawn two bars back: at bars 35, 36 and 37.
    expect(marked(out, 'f5')).toEqual([35, 36, 37]);
  });

  it('marks no bar its first plot is not drawn on', () => {
    // The plot is on the last two bars only: the fill's five are those two.
    expect(marked(out, 'f6')).toEqual([38, 39]);
  });

  it('moves the marks on as a bar comes, a tick and a bar at a time as all the bars give', () => {
    const live = scriptIndicator(bands);
    let prev = live.calculate(BARS.slice(0, 30), configOf('bands'));
    expect(marked(prev, 'f0')).toEqual([26, 27, 28, 29]);
    for (let length = 31; length <= 40; length++) {
      const bars = BARS.slice(0, length);
      const next = live.update!(bars, configOf('bands'), prev, length - 1);
      prev = next ?? live.calculate(bars, configOf('bands'));
      const ticked = [...bars.slice(0, -1), { ...bars[length - 1], close: bars[length - 1].close + 1, high: bars[length - 1].high + 2 }];
      const afterTick = live.update!(ticked, configOf('bands'), prev, length - 1) ?? live.calculate(ticked, configOf('bands'));
      expect(drawn(afterTick)).toEqual(drawn(scriptIndicator(bands).calculate(ticked, configOf('bands'))));
      prev = live.update!(bars, configOf('bands'), afterTick, length - 1) ?? live.calculate(bars, configOf('bands'));
      expect(drawn(prev)).toEqual(drawn(scriptIndicator(bands).calculate(bars, configOf('bands'))));
    }
    expect(marked(prev, 'f0')).toEqual([36, 37, 38, 39]);
    expect(marked(prev, 'f3')).toEqual([39]);
    expect(marked(prev, 'f5')).toEqual([35, 36, 37]);
    expect(marked(prev, 'f6')).toEqual([38, 39]);
  });

  it('takes its mark off the bar that is among the last no more, for plots drawn bars back and nothing else to say so', () => {
    const backOnly = defineScript({
      id: 'backOnly',
      name: 'Back only',
      setup({ plot, fill }) {
        const back = plot('Back', { offset: -3 });
        const low = plot('Low', { offset: -3 });
        fill(back, low, { last: 2 });
        return (bar) => {
          back.set(bar.high);
          low.set(bar.low);
        };
      },
    });
    const live = scriptIndicator(backOnly);
    let prev = live.calculate(BARS.slice(0, 30), configOf('backOnly'));
    expect(marked(prev, 'f0')).toEqual([25, 26]);
    for (let length = 31; length <= 40; length++) {
      const bars = BARS.slice(0, length);
      prev = live.update!(bars, configOf('backOnly'), prev, length - 1)!;
      expect(prev, `at ${length} bars`).not.toBeNull();
      expect(marked(prev, 'f0')).toEqual([length - 5, length - 4]);
      expect(drawn(prev)).toEqual(drawn(scriptIndicator(backOnly).calculate(bars, configOf('backOnly'))));
    }
  });

  it('refuses a last that is not a whole number of bars', () => {
    for (const last of [-1, 2.5, Number.NaN, '3' as unknown as number]) {
      const bad = defineScript({ id: 'bad', name: 'Bad', setup: ({ plot, fill }) => { const a = plot('A'); fill(a, a, { last }); return () => {}; } });
      expect(() => scriptIndicator(bad)).toThrow(/fill: last is a whole number of bars/);
    }
  });

  it('describes a script from a worker to the page the same, and refuses another type', () => {
    const fromWorker = readDescriptor(structuredClone(plugin.descriptor), 'bands').fills!;
    expect(fromWorker.map(({ where, acrossGaps }) => ({ where, acrossGaps }))).toEqual(plugin.descriptor.fills!.map(({ where, acrossGaps }) => ({ where, acrossGaps })));
    const descriptor = structuredClone(plugin.descriptor) as unknown as { fills: Record<string, unknown>[] };
    const withFill = (change: Record<string, unknown>) => ({ ...descriptor, fills: [{ ...descriptor.fills[0], ...change }] });
    expect(() => readDescriptor(withFill({ where: 4 }), 'x')).toThrow(/fills\[0\]\.where is not a text/);
    expect(() => readDescriptor(withFill({ acrossGaps: 'yes' }), 'x')).toThrow(/fills\[0\]\.acrossGaps is not true or false/);
  });

  it('gives the same from a worker, a tick and a bar at a time', () => {
    // A worker in this thread: what is posted to it is answered by the handler at once.
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([bands as unknown as Script], (message) => void posted.push(structuredClone(message)));
    let listener: (event: MessageEvent) => void = () => {};
    const worker: ScriptWorkerLike = {
      postMessage: (message) => {
        handle(structuredClone(message) as ScriptWorkerRequest);
        const answer = posted.pop();
        if (answer) listener({ data: answer } as MessageEvent);
      },
      addEventListener: (_type, added) => { listener = added; },
      terminate: () => {},
    };
    const away = scriptWorkerIndicator(bands as unknown as Script, { spawn: () => worker });
    const config = configOf('bands');
    const data: OHLCBar[] = BARS.slice(0, 30);
    let got = away.calculate(data, config);
    for (let i = 30; i < BARS.length; i++) {
      data.push({ ...BARS[i], close: BARS[i].open });
      got = away.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = away.update!(data, config, got, i)!;
    }
    expect(drawn(got)).toEqual(drawn(out));
  });
});
