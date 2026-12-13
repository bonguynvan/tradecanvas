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
const HOT = '#ef535080';
const CLEAR = '#ef535000';
const COLD = '#2962ff80';

/** A band from each bar's high to its low: shaded down from the high on a bar that closed up, plain on each fifth bar, and up from the low on the others. */
const band = defineScript({
  id: 'band',
  name: 'Band',
  overlay: true,
  setup({ plot, fill }) {
    const high = plot('High');
    const low = plot('Low', { offset: 1 });
    const between = fill(high, low, { color: '#88888840' });
    const flat = fill(high, low);
    return (bar) => {
      high.set(bar.high);
      low.set(bar.low);
      if (bar.index % 5 === 4) between.set('#00ff0040');
      else if (bar.close >= bar.open) between.gradient(bar.high, bar.low, HOT, CLEAR);
      else between.gradient(bar.low, bar.high, COLD, CLEAR);
      void flat;
    };
  },
});
const config = { id: 'band', instanceId: 'b', params: {} };

describe('a fill shaded from one colour to another', () => {
  it('is declared with the fields its bars say it under', () => {
    const [between, flat] = scriptIndicator(band).descriptor.fills!;
    expect(between.gradient).toEqual({ top: 'f0gt', bottom: 'f0gb', topColor: 'f0gtc', bottomColor: 'f0gbc' });
    expect(flat.gradient).toEqual({ top: 'f1gt', bottom: 'f1gb', topColor: 'f1gtc', bottomColor: 'f1gbc' });
  });

  it('gives each bar its two values and its two colours, and none to a bar that asks for none', () => {
    const output = scriptIndicator(band).calculate(BARS, config);
    const up = BARS.findIndex((bar, i) => i % 5 !== 4 && bar.close >= bar.open);
    const down = BARS.findIndex((bar, i) => i % 5 !== 4 && bar.close < bar.open);
    const inked = (i: number) => {
      const point = output.series![i]!;
      return [point.f0gt, point.f0gb, output.palette![point.f0gtc!], output.palette![point.f0gbc!]];
    };
    expect(inked(up)).toEqual([BARS[up].high, BARS[up].low, HOT, CLEAR]);
    expect(inked(down)).toEqual([BARS[down].low, BARS[down].high, COLD, CLEAR]);
    const plain = output.series![4]!;
    expect(output.palette![plain.f0c!]).toBe('#00ff0040');
    expect(plain).not.toHaveProperty('f0gt');
    expect(plain).not.toHaveProperty('f0gtc');
    // The fill that asks for none on any bar has none.
    expect(Object.keys(output.series![up]!).filter((key) => key.startsWith('f1'))).toEqual([]);
  });

  it('is plain on a bar whose values are not numbers', () => {
    const odd = defineScript({
      id: 'odd',
      name: 'Odd',
      setup({ plot, fill }) {
        const a = plot('A');
        const b = plot('B');
        const between = fill(a, b);
        return (bar) => {
          a.set(bar.high);
          b.set(bar.low);
          between.gradient(bar.index === 1 ? Number.NaN : bar.high, bar.index === 2 ? Number.POSITIVE_INFINITY : bar.low, HOT, COLD);
        };
      },
    });
    const series = scriptIndicator(odd).calculate(BARS.slice(0, 4), { id: 'odd', instanceId: 'o', params: {} }).series!;
    expect(series.map((point) => point?.f0gt !== undefined)).toEqual([true, false, false, true]);
    expect(series[1]).not.toHaveProperty('f0gtc');
  });

  it('is in the output once a bar asks for it, and a tick that asks for none takes the bar\'s away', () => {
    const live = defineScript({
      id: 'live',
      name: 'Live',
      setup({ plot, fill }) {
        const a = plot('A');
        const b = plot('B');
        const between = fill(a, b);
        const never = fill(a, b);
        return (bar) => {
          a.set(bar.high);
          b.set(bar.low);
          if (bar.close >= bar.open) between.gradient(bar.high, bar.low, HOT, COLD);
          void never;
        };
      },
    });
    const bars = BARS.slice(0, 3).map((bar) => ({ ...bar, close: bar.open + 1 }));
    const run = new ScriptRun(live);
    run.load(bars);
    const [between, never] = run.output.fills;
    expect(never.gradient).toBeUndefined();
    expect(between.gradient!.top[2]).toBe(bars[2].high);
    expect(run.output.palette[between.gradient!.topColors[2] - 1]).toBe(HOT);
    run.tick({ ...bars[2], close: bars[2].open - 1 });
    const after = run.output.fills[0].gradient!;
    expect(Number.isNaN(after.top[2])).toBe(true);
    expect(after.topColors[2]).toBe(0);
    expect(after.top[1]).toBe(bars[1].high);
  });

  it('is said on a bar, of a fill declared in the setup', () => {
    const run = new ScriptRun(band);
    run.load(BARS.slice(0, 3));
    expect(run.errors).toEqual([]);
  });

  it('comes back from a worker: the fields declared, the keys read, and no key like them', () => {
    const from = scriptIndicator(band).descriptor;
    expect(readDescriptor(from, 'band').fills![0].gradient).toEqual(from.fills![0].gradient);
    const broken = { ...from, fills: [{ ...from.fills![0], gradient: { top: 'f0gt', bottom: 'f0gb', topColor: 7, bottomColor: 'f0gbc' } }] };
    expect(() => readDescriptor(broken, 'band')).toThrow(/gradient\.topColor/);
    expect(() => readDescriptor({ ...from, fills: [{ ...from.fills![0], gradient: { top: 'f0gt' } }] }, 'band')).toThrow(/gradient/);
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([band as unknown as Script], (message) => void posted.push(structuredClone(message)));
    handle({ type: 'load', run: 1, seq: 1, script: 'band', params: {}, options: {}, bars: BARS.slice(0, 1) } as ScriptWorkerRequest);
    const answer = (point: Record<string, number>) => readRunAnswer({ ...posted[0], points: [point] }, { run: 1, seq: 1, bars: 1 });
    const shaded = { f0gt: 4.5, f0gb: 1, f0gtc: 0, f0gbc: 1, f12345gbc: 2 };
    expect(answer(shaded)).toMatchObject({ points: [shaded] });
    for (const key of ['f0g', 'f0gx', 'f0gtt', 'f0gtcc', 'p0gt', 's0gb', 'fgt', 'f123456gt']) expect(() => answer({ [key]: 1 }), key).toThrow(/is not a plot's key/);
  });

  it('is drawn from a worker as on the page, loaded and fed a tick and a bar at a time', () => {
    // A worker in this thread: what is posted to it is answered by the handler at once.
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([band as unknown as Script], (message) => void posted.push(structuredClone(message)));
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
    const away = scriptWorkerIndicator(band as unknown as Script, { spawn: () => worker });
    const data: OHLCBar[] = BARS.slice(0, 40);
    let got = away.calculate(data, config);
    for (let i = 40; i < BARS.length; i++) {
      // The live bar first closes the other way: its gradient turns over on the next tick.
      data.push({ ...BARS[i], close: 2 * BARS[i].open - BARS[i].close });
      got = away.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = away.update!(data, config, got, i)!;
    }
    const drawn = ({ series, ahead, palette }: IndicatorOutput) => ({ series, ahead, palette });
    expect(drawn(got)).toEqual(drawn(scriptIndicator(band).calculate(BARS, config)));
  });
});
