import { describe, expect, it } from 'vitest';
import type { IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { drawnKeys } from '@tradecanvas/core';
import { defineScript, scriptIndicator, ScriptRun, type Script } from '../index.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import { scriptWorkerIndicator, type ScriptWorkerLike } from '../worker/scriptWorkerIndicator.js';
import type { ScriptWorkerRequest, ScriptWorkerResponse } from '../worker/messages.js';
import { seededBars } from './bars.js';

const BARS = seededBars(60);
const UP = '#22c55e';

/** A mark halfway up each bar but each fifth, green on a bar that closed up. */
const middles = defineScript({
  id: 'middles',
  name: 'Middles',
  overlay: true,
  setup({ shape }) {
    const middle = shape('Middle', { shape: 'diamond', position: 'value', size: 12, text: 'mid' });
    return (bar) => void middle.set(bar.index % 5 !== 4, bar.close >= bar.open ? UP : undefined, undefined, (bar.high + bar.low) / 2);
  },
});
const config = { id: 'middles', instanceId: 'm', params: {} };

/** One mark at its value, set by `prices`, a bar each, and drawn `offset` bars on. */
const fixed = (prices: readonly (number | undefined)[], { overlay = true, offset = 0 } = {}) => defineScript({
  id: 'fixed',
  name: 'Fixed',
  overlay,
  setup({ shape }) {
    const mark = shape('M', { position: 'value', offset });
    return (bar) => void mark.set(true, undefined, undefined, prices[bar.index]);
  },
});
const outputOf = (script: ReturnType<typeof fixed>, count: number) => scriptIndicator(script).calculate(BARS.slice(0, count), { id: 'fixed', instanceId: 'f', params: {} });

describe("a script's marks at a price of their own", () => {
  it('are declared at their value, with their shape, size and words', () => {
    expect(scriptIndicator(middles).descriptor.plots![0]).toMatchObject({ key: 's0', kind: 'markers', shape: 'diamond', position: 'value', size: 12, text: 'mid' });
  });

  it('stand at the price each bar gives, in its colour', () => {
    const { series, palette } = scriptIndicator(middles).calculate(BARS, config);
    BARS.forEach((bar, i) => {
      if (i % 5 === 4) {
        expect(series![i]).toBeNull();
        return;
      }
      expect(series![i]!.s0).toBe((bar.high + bar.low) / 2);
      expect(palette![series![i]!.s0c!]).toBe(bar.close >= bar.open ? UP : undefined);
    });
  });

  it('are not drawn on a bar that gives no price to stand at', () => {
    expect(outputOf(fixed([10, undefined, Number.NaN, Number.POSITIVE_INFINITY, 0, -3]), 6).series).toEqual([{ s0: 10 }, null, null, null, { s0: 0 }, { s0: -3 }]);
  });

  it('say whether the bar is marked, which one with no price is not', () => {
    const said: boolean[] = [];
    const asks = defineScript({
      id: 'asks',
      name: 'Asks',
      setup({ shape }) {
        const mark = shape('M', { position: 'value' });
        return (bar) => void said.push(mark.set(bar.index !== 2, UP, undefined, bar.index === 1 ? Number.NaN : 10));
      },
    });
    const run = new ScriptRun(asks);
    run.load(BARS.slice(0, 3));
    expect(said).toEqual([true, false, false]);
    expect([...run.output.shapes[0].colors].map((color) => color > 0)).toEqual([true, false, false]);
  });

  it("are at their value in a pane of their own too, and on either pane's scale", () => {
    for (const overlay of [true, false]) {
      const { descriptor } = scriptIndicator(fixed([1], { overlay }));
      expect(descriptor.plots![0].position).toBe('value');
      expect(drawnKeys(descriptor, overlay)).toEqual(['s0']);
    }
  });

  it('are moved on with their price, past the last bar too', () => {
    const { series, ahead } = outputOf(fixed([10, 11, 12], { offset: 1 }), 3);
    expect(series).toEqual([null, { s0: 10 }, { s0: 11 }]);
    expect(ahead).toEqual([{ s0: 12 }]);
  });

  it('leave a mark placed by its bar as it was, whatever price it is given', () => {
    const under = defineScript({
      id: 'fixed',
      name: 'Under',
      overlay: true,
      setup({ shape }) {
        const mark = shape('M', { position: 'belowBar' });
        return (bar) => void mark.set(true, undefined, undefined, bar.index === 0 ? 99 : Number.NaN);
      },
    });
    expect(outputOf(under, 2).series).toEqual([{ s0: 1 }, { s0: 1 }]);
  });

  it('follow the price a tick gives, and go when it gives none', () => {
    const tops = defineScript({
      id: 'tops',
      name: 'Tops',
      setup({ shape }) {
        const top = shape('Top', { position: 'value' });
        return (bar) => { if (bar.close > bar.open) top.set(true, undefined, undefined, bar.high); };
      },
    });
    const bars = BARS.slice(0, 3).map((bar) => ({ ...bar, close: bar.open + 1 }));
    const run = new ScriptRun(tops);
    run.load(bars);
    expect(run.output.shapes[0].values![2]).toBe(bars[2].high);
    run.tick({ ...bars[2], high: bars[2].high + 5 });
    expect(run.output.shapes[0].values![2]).toBe(bars[2].high + 5);
    run.tick({ ...bars[2], close: bars[2].open - 1 });
    expect(run.output.shapes[0].on[2]).toBe(0);
  });

  it('are drawn from a worker as on the page, loaded and fed a tick and a bar at a time', () => {
    expect(readDescriptor(scriptIndicator(middles).descriptor, 'middles').plots![0].position).toBe('value');
    // A worker in this thread: what is posted to it is answered by the handler at once.
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([middles as unknown as Script], (message) => void posted.push(structuredClone(message)));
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
    const away = scriptWorkerIndicator(middles as unknown as Script, { spawn: () => worker });
    const data: OHLCBar[] = BARS.slice(0, 40);
    let got: IndicatorOutput = away.calculate(data, config);
    for (let i = 40; i < BARS.length; i++) {
      // The live bar is first higher than it ends: its mark comes down with it.
      data.push({ ...BARS[i], high: BARS[i].high + 2 });
      got = away.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = away.update!(data, config, got, i)!;
    }
    expect(got.series).toEqual(scriptIndicator(middles).calculate(BARS, config).series);
  });
});
