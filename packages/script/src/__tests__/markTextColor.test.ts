import { describe, expect, it } from 'vitest';
import type { IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ScriptRun, type Script } from '../index.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { readRunAnswer } from '../worker/readResponse.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import { scriptWorkerIndicator, type ScriptWorkerLike } from '../worker/scriptWorkerIndicator.js';
import type { ScriptWorkerRequest, ScriptWorkerResponse } from '../worker/messages.js';
import { seededBars } from './bars.js';

const BARS = seededBars(60);
const UP = '#22c55e';
const DOWN = '#ef5350';

/** A mark on every bar but each fifth, its words green on a bar that closed up, red on one that closed down, and on each third the mark's own. */
const moves = defineScript({
  id: 'moves',
  name: 'Moves',
  overlay: true,
  setup({ shape }) {
    const move = shape('Move', { text: 'move', color: '#2962ff', textColor: '#888888', offset: 1 });
    return (bar) => {
      const on = bar.index % 5 !== 4;
      if (bar.index % 3 === 2) move.set(on);
      else move.set(on, undefined, bar.close >= bar.open ? UP : DOWN);
    };
  },
});
const config = { id: 'moves', instanceId: 'm', params: {} };

describe("a mark's words coloured bar by bar", () => {
  it("are declared with the field their bars' colours are under", () => {
    expect(scriptIndicator(moves).descriptor.plots![0]).toMatchObject({ key: 's0', kind: 'markers', paletteBy: 's0c', textPaletteBy: 's0t', textColor: '#888888' });
  });

  it("give each marked bar its words' colour, where the mark is drawn", () => {
    const output = scriptIndicator(moves).calculate(BARS, config);
    // Drawn a bar on: bar 1's mark is bar 0's.
    const from = BARS[0];
    const point = output.series![1]!;
    expect(point.s0).toBe(1);
    expect(output.palette![point.s0t!]).toBe(from.close >= from.open ? UP : DOWN);
    // The mark's own colour was given no bar.
    expect(point.s0c).toBeUndefined();
  });

  it('give none to a bar set without one, nor to a bar not marked', () => {
    const series = scriptIndicator(moves).calculate(BARS, config).series!;
    // Bar 2 is marked with no colour for its words; bar 4 is not marked, whatever it was given.
    expect(series[3]).toEqual({ s0: 1 });
    expect(series[5]).toBeNull();
  });

  it('are no colour of a shape that has no words', () => {
    const wordless = defineScript({
      id: 'wordless',
      name: 'Wordless',
      setup({ shape }) {
        const mark = shape('M');
        return () => void mark.set(true, undefined, UP);
      },
    });
    const indicator = scriptIndicator(wordless);
    expect(indicator.descriptor.plots![0]).not.toHaveProperty('textPaletteBy');
    const output = indicator.calculate(BARS.slice(0, 2), { id: 'wordless', instanceId: 'w', params: {} });
    expect(output.series).toEqual([{ s0: 1 }, { s0: 1 }]);
    expect(output.palette ?? []).toEqual([]);
  });

  it("drop a bar's colour when a tick sets it again without one", () => {
    const flips = defineScript({
      id: 'flips',
      name: 'Flips',
      setup({ shape }) {
        const mark = shape('M', { text: 'm' });
        return (bar) => void mark.set(true, undefined, bar.close >= bar.open ? UP : undefined);
      },
    });
    const bars = BARS.slice(0, 3).map((bar) => ({ ...bar, close: bar.open + 1 }));
    const run = new ScriptRun(flips);
    run.load(bars);
    expect(run.output.palette[run.output.shapes[0].textColors[2] - 1]).toBe(UP);
    run.tick({ ...bars[2], close: bars[2].open - 1 });
    expect(run.output.shapes[0].textColors[2]).toBe(0);
    expect(run.output.shapes[0].on[2]).toBe(1);
  });

  it('come back from a worker: the field declared, the key read, and no key like it', () => {
    const from = scriptIndicator(moves).descriptor;
    expect(readDescriptor(from, 'moves').plots![0]).toMatchObject({ textPaletteBy: 's0t' });
    expect(() => readDescriptor({ ...from, plots: [{ ...from.plots![0], textPaletteBy: 7 }] }, 'moves')).toThrow(/textPaletteBy/);
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([moves as unknown as Script], (message) => void posted.push(structuredClone(message)));
    handle({ type: 'load', run: 1, seq: 1, script: 'moves', params: {}, options: {}, bars: BARS.slice(0, 1) } as ScriptWorkerRequest);
    const answer = (point: Record<string, number>) => readRunAnswer({ ...posted[0], points: [point] }, { run: 1, seq: 1, bars: 1 });
    const marked = { s0: 1, s0c: 0, s0t: 1, s12345t: 2 };
    expect(answer(marked)).toMatchObject({ points: [marked] });
    for (const key of ['p0t', 'bg0t', 's0tc', 's0tt', 'st', 's123456t']) expect(() => answer({ [key]: 1 }), key).toThrow(/is not a plot's key/);
  });

  it('are drawn from a worker as on the page, loaded and fed a tick and a bar at a time', () => {
    // A worker in this thread: what is posted to it is answered by the handler at once.
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([moves as unknown as Script], (message) => void posted.push(structuredClone(message)));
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
    const drawn = ({ series, ahead, palette }: IndicatorOutput) => ({ series, ahead, palette });
    const away = scriptWorkerIndicator(moves as unknown as Script, { spawn: () => worker });
    const data: OHLCBar[] = BARS.slice(0, 40);
    let got = away.calculate(data, config);
    for (let i = 40; i < BARS.length; i++) {
      // The live bar first closes the other way: its words change colour on the next tick.
      data.push({ ...BARS[i], close: 2 * BARS[i].open - BARS[i].close });
      got = away.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = away.update!(data, config, got, i)!;
    }
    const here = scriptIndicator(moves).calculate(BARS, config);
    expect(drawn(got).series).toEqual(drawn(here).series);
    expect(drawn(got).ahead).toEqual(drawn(here).ahead);
    // The same colours, in whatever order each run first met them.
    const inks = (output: IndicatorOutput) => output.series!.map((point) => (point?.s0t === undefined ? null : output.palette![point.s0t]));
    expect(inks(got)).toEqual(inks(here));
  });
});
