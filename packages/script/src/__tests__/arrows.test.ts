import { describe, expect, it } from 'vitest';
import type { IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ScriptRun, type ArrowOptions, type Script } from '../index.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { readRunAnswer } from '../worker/readResponse.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import { scriptWorkerIndicator, type ScriptWorkerLike } from '../worker/scriptWorkerIndicator.js';
import type { ScriptWorkerRequest, ScriptWorkerResponse } from '../worker/messages.js';
import { seededBars } from './bars.js';

const BARS = seededBars(60);
const UP = '#22c55e';
const DOWN = '#ef5350';
const DOJI = '#facc15';

/** An arrow a bar as long as its move, none on each fifth, each seventh in a colour of its own. */
const moves = defineScript({
  id: 'moves',
  name: 'Moves',
  overlay: true,
  setup({ arrows }) {
    const move = arrows('Move', { upColor: UP, downColor: DOWN, minLength: 4, maxLength: 48 });
    return (bar) => {
      if (bar.index % 5 === 4) return;
      move.set(bar.close - bar.open, bar.index % 7 === 6 ? DOJI : undefined);
    };
  },
});
const config = { id: 'moves', instanceId: 'm', params: {} };

/** A script that sets `values`, a bar each, on one `arrows()` made with `options`. */
const fixed = (values: readonly number[], options: ArrowOptions = {}, overlay = true) => defineScript({
  id: 'fixed',
  name: 'Fixed',
  overlay,
  setup({ arrows }) {
    const arrow = arrows('A', options);
    return (bar) => void arrow.set(values[bar.index]);
  },
});
const seriesOf = (script: ReturnType<typeof fixed>, count: number) => scriptIndicator(script).calculate(BARS.slice(0, count), { id: 'fixed', instanceId: 'f', params: {} });

describe("a script's arrows", () => {
  it('are declared as arrows up under the bars and arrows down over them, their lengths by one field', () => {
    const { plots, defaultStyle } = scriptIndicator(moves).descriptor;
    const length = { by: 'w0', min: 4, max: 48 };
    expect(plots).toEqual([
      { key: 'w0u', title: 'Move up', color: 0, kind: 'markers', shape: 'arrowUp', position: 'belowBar', paletteBy: 'w0c', length },
      { key: 'w0d', title: 'Move down', color: 1, kind: 'markers', shape: 'arrowDown', position: 'aboveBar', paletteBy: 'w0c', length },
    ]);
    expect(defaultStyle!.colors).toEqual([UP, DOWN]);
  });

  it('leave the lengths to the chart when they set none, and are green and red when they name no colour', () => {
    const { plots, defaultStyle } = scriptIndicator(fixed([1])).descriptor;
    expect(plots!.map((plot) => plot.length)).toEqual([{ by: 'w0' }, { by: 'w0' }]);
    expect(defaultStyle!.colors).toEqual(['#26a69a', '#ef5350']);
  });

  it('are at the bottom and the top of a pane of its own', () => {
    expect(scriptIndicator(fixed([1], {}, false)).descriptor.plots!.map((plot) => plot.position)).toEqual(['bottom', 'top']);
  });

  it('mark a bar up where its value is over 0 and down where it is under, with the value', () => {
    expect(seriesOf(fixed([2, -3, 0.5]), 3).series).toEqual([{ w0: 2, w0u: 1 }, { w0: -3, w0d: 1 }, { w0: 0.5, w0u: 1 }]);
  });

  it('leave a bar at 0, one that is not a number and one never set without an arrow', () => {
    const series = seriesOf(fixed([0, Number.NaN, Number.POSITIVE_INFINITY, 1]), 4).series;
    expect(series).toEqual([null, null, null, { w0: 1, w0u: 1 }]);
    expect(scriptIndicator(moves).calculate(BARS, config).series![4]).toBeNull();
  });

  it('give a bar its own colour, over its side\'s', () => {
    const output = scriptIndicator(moves).calculate(BARS, config);
    const point = output.series![6]!;
    expect(output.palette![point.w0c!]).toBe(DOJI);
    expect(output.series![0]).not.toHaveProperty('w0c');
  });

  it('return the value they were set to', () => {
    const seen: number[] = [];
    const script = defineScript({
      id: 'back',
      name: 'Back',
      setup({ arrows }) {
        const arrow = arrows('A');
        return (bar) => void seen.push(arrow.set(bar.index - 1));
      },
    });
    scriptIndicator(script).calculate(BARS.slice(0, 3), { id: 'back', instanceId: 'b', params: {} });
    expect(seen).toEqual([-1, 0, 1]);
  });

  it('are drawn bars on of the bar that set them, past the last bar too', () => {
    const output = seriesOf(fixed([2, -3, 4], { offset: 1 }), 3);
    expect(output.series).toEqual([null, { w0: 2, w0u: 1 }, { w0: -3, w0d: 1 }]);
    expect(output.ahead).toEqual([{ w0: 4, w0u: 1 }]);
  });

  it('are kept to the last bars asked for', () => {
    expect(seriesOf(fixed([2, -3, 4], { last: 1 }), 3).series).toEqual([null, null, { w0: 4, w0u: 1 }]);
  });

  it('turn with a tick that turns the live bar', () => {
    const live = defineScript({
      id: 'live',
      name: 'Live',
      overlay: true,
      setup({ arrows }) {
        const arrow = arrows('A');
        return (bar) => void arrow.set(bar.close - bar.open, bar.close < bar.open ? DOWN : undefined);
      },
    });
    const bars = BARS.slice(0, 3).map((bar) => ({ ...bar, close: bar.open + 1 }));
    const run = new ScriptRun(live);
    run.load(bars);
    expect(run.output.arrows[0].values[2]).toBe(1);
    expect(run.output.arrows[0].colors[2]).toBe(0);
    run.tick({ ...bars[2], close: bars[2].open - 2 });
    expect(run.output.arrows[0].values[2]).toBe(-2);
    expect(run.output.palette[run.output.arrows[0].colors[2] - 1]).toBe(DOWN);
    run.tick({ ...bars[2], close: bars[2].open });
    expect(run.output.arrows[0].values[2]).toBe(0);
    expect(run.output.arrows[0].colors[2]).toBe(0);
  });

  it('are numbered apart, beside a shape and a plot', () => {
    const both = defineScript({
      id: 'both',
      name: 'Both',
      overlay: true,
      setup({ arrows, shape, plot }) {
        const line = plot('Line');
        const mark = shape('Mark');
        const first = arrows('First');
        const second = arrows('Second');
        return (bar) => {
          line.set(bar.close);
          mark.set(true);
          first.set(1);
          second.set(-1);
        };
      },
    });
    const indicator = scriptIndicator(both);
    expect(indicator.descriptor.plots!.map((plot) => plot.key)).toEqual(['p0', 's0', 'w0u', 'w0d', 'w1u', 'w1d']);
    const [point] = indicator.calculate(BARS.slice(0, 1), { id: 'both', instanceId: 'b', params: {} }).series!;
    expect(point).toEqual({ p0: BARS[0].close, s0: 1, w0: 1, w0u: 1, w1: -1, w1d: 1 });
  });

  it('refuse a length that is none, and a most under the least', () => {
    const declare = (options: ArrowOptions) => () => scriptIndicator(fixed([1], options));
    expect(declare({ minLength: 0 })).toThrow(/minLength/);
    expect(declare({ maxLength: Number.NaN })).toThrow(/maxLength/);
    expect(declare({ minLength: 30, maxLength: 10 })).toThrow(/maxLength/);
    expect(declare({ minLength: 10, maxLength: 10 })).not.toThrow();
    expect(declare({ offset: 0.5 })).toThrow(/offset/);
  });

  it('are declared in setup, not on a bar', () => {
    const late = defineScript({
      id: 'late',
      name: 'Late',
      setup({ arrows }) {
        return () => void arrows('Late');
      },
    });
    const run = new ScriptRun(late);
    run.load(BARS.slice(0, 2));
    expect(run.output.errors[0].message).toMatch(/arrows is declared in the script's setup/);
  });

  it('come back from a worker: the length declared, the keys read, and no key like them', () => {
    const from = scriptIndicator(moves).descriptor;
    expect(readDescriptor(from, 'moves').plots).toEqual(from.plots);
    const withLength = (length: unknown) => () => readDescriptor({ ...from, plots: [{ ...from.plots![0], length }] }, 'moves');
    expect(withLength('w0')).toThrow(/length/);
    expect(withLength({ min: 4 })).toThrow(/length\.by/);
    expect(withLength({ by: 'w0', max: '48' })).toThrow(/length\.max/);
    // Only what a length has is kept.
    expect(readDescriptor({ ...from, plots: [{ ...from.plots![0], length: { by: 'w0', other: 1 } }] }, 'moves').plots![0].length).toEqual({ by: 'w0' });
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([moves as unknown as Script], (message) => void posted.push(structuredClone(message)));
    handle({ type: 'load', run: 1, seq: 1, script: 'moves', params: {}, options: {}, bars: BARS.slice(0, 1) } as ScriptWorkerRequest);
    const answer = (point: Record<string, number>) => readRunAnswer({ ...posted[0], points: [point] }, { run: 1, seq: 1, bars: 1 });
    const marked = { w0: -2.5, w0d: 1, w0c: 3, w12345u: 1 };
    expect(answer(marked)).toMatchObject({ points: [marked] });
    for (const key of ['w', 'w0x', 'w0ud', 'w0t', 'wu0', 'w123456', 'W0']) expect(() => answer({ [key]: 1 }), key).toThrow(/is not a plot's key/);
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
    const away = scriptWorkerIndicator(moves as unknown as Script, { spawn: () => worker });
    const data: OHLCBar[] = BARS.slice(0, 40);
    let got = away.calculate(data, config);
    for (let i = 40; i < BARS.length; i++) {
      // The live bar first closes the other way: its arrow turns on the next tick.
      data.push({ ...BARS[i], close: 2 * BARS[i].open - BARS[i].close });
      got = away.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = away.update!(data, config, got, i)!;
    }
    const here = scriptIndicator(moves).calculate(BARS, config);
    // The same arrows, and the same colours in whatever order each run first met them.
    const arrows = (output: IndicatorOutput) => output.series!.map((point) => (point ? { ...point, w0c: point.w0c === undefined ? null : output.palette![point.w0c] } : null));
    expect(arrows(got)).toEqual(arrows(here));
    expect(away.descriptor.plots).toEqual(scriptIndicator(moves).descriptor.plots);
  });
});
