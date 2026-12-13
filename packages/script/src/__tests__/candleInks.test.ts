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
const CLEAR = '#00000000';
const GREY = '#787b86';

/** Hollow candles of the chart's prices: a clear body, the border green up and red down, the wick grey but on each fifth bar. */
const hollow = defineScript({
  id: 'hollow',
  name: 'Hollow',
  setup({ candles }) {
    const own = candles('Own', { color: CLEAR, wickColor: GREY });
    const plain = candles('Plain');
    const bars = candles('Bars', { shape: 'bar', wickColor: GREY, borderColor: UP });
    return (bar) => {
      const tone = bar.close >= bar.open ? UP : DOWN;
      own.set(bar.open, bar.high, bar.low, bar.close, undefined, bar.index % 5 === 4 ? tone : undefined, tone);
      plain.set(bar.open, bar.high, bar.low, bar.close);
      bars.set(bar.open, bar.high, bar.low, bar.close, undefined, DOWN, DOWN);
    };
  },
});
const config = { id: 'hollow', instanceId: 'h', params: {} };

describe("a script's candles with a wick and a border in colours of their own", () => {
  it('are declared with the fields of the two colours, and bars without them', () => {
    const [own, plain, bars] = scriptIndicator(hollow).descriptor.plots;
    expect(own.candle).toEqual({ open: 'k0o', high: 'k0h', low: 'k0l', wickColor: 'k0w', borderColor: 'k0b' });
    expect(plain.candle).toEqual({ open: 'k1o', high: 'k1h', low: 'k1l', wickColor: 'k1w', borderColor: 'k1b' });
    expect(bars.candle).toEqual({ open: 'k2o', high: 'k2h', low: 'k2l' });
  });

  it("give each bar its wick's colour and its border's: the bar's own, else the candles' own, else none", () => {
    const output = scriptIndicator(hollow).calculate(BARS, config);
    const inked = (i: number, key: string) => {
      const place = output.series![i]![key];
      return place === undefined ? undefined : output.palette![place];
    };
    const tone = (i: number) => (BARS[i].close >= BARS[i].open ? UP : DOWN);
    expect([inked(0, 'k0w'), inked(0, 'k0b')]).toEqual([GREY, tone(0)]);
    expect([inked(4, 'k0w'), inked(4, 'k0b')]).toEqual([tone(4), tone(4)]);
    // Candles that say neither have neither, and OHLC bars none whatever they say.
    expect(Object.keys(output.series![0]!).filter((key) => /^k[12][wb]$/.test(key))).toEqual([]);
  });

  it('have none on a bar with no candle, and a tick that takes the candle away takes them too', () => {
    const live = defineScript({
      id: 'live',
      name: 'Live',
      setup({ candles }) {
        const own = candles('Own');
        const never = candles('Never');
        return (bar) => {
          own.set(bar.open, bar.close >= bar.open ? bar.high : Number.NaN, bar.low, bar.close, undefined, UP, DOWN);
          never.set(bar.open, bar.high, bar.low, bar.close);
        };
      },
    });
    const bars = BARS.slice(0, 3).map((bar) => ({ ...bar, close: bar.open + 1, high: bar.open + 2 }));
    const run = new ScriptRun(live);
    run.load(bars);
    const [own, never] = run.output.candles;
    expect(never.wickColors).toBeUndefined();
    expect(never.borderColors).toBeUndefined();
    expect(run.output.palette[own.wickColors![2] - 1]).toBe(UP);
    expect(run.output.palette[own.borderColors![2] - 1]).toBe(DOWN);
    run.tick({ ...bars[2], close: bars[2].open - 1 });
    const after = run.output.candles[0];
    expect([after.wickColors![2], after.borderColors![2]]).toEqual([0, 0]);
    expect(after.wickColors![1]).toBeGreaterThan(0);
    const points = scriptIndicator(live).calculate([...bars.slice(0, 2), { ...bars[2], close: bars[2].open - 1 }], { id: 'live', instanceId: 'l', params: {} }).series!;
    expect(points[2]).not.toHaveProperty('k0w');
    expect(points[1]).toHaveProperty('k0w');
  });

  it('go where the candle goes when it is drawn bars on', () => {
    const shifted = defineScript({
      id: 'shifted',
      name: 'Shifted',
      setup({ candles }) {
        const c = candles('C', { offset: 2, borderColor: GREY });
        return (bar) => c.set(bar.open, bar.high, bar.low, bar.close, undefined, bar.index === 0 ? UP : undefined);
      },
    });
    const output = scriptIndicator(shifted).calculate(BARS.slice(0, 10), { id: 'shifted', instanceId: 's', params: {} });
    const inked = (point: Record<string, number> | null | undefined, key: string) => (point?.[key] === undefined ? undefined : output.palette![point[key]]);
    expect([inked(output.series![0], 'k0w'), inked(output.series![0], 'k0b')]).toEqual([undefined, undefined]);
    expect([inked(output.series![2], 'k0w'), inked(output.series![2], 'k0b')]).toEqual([UP, GREY]);
    expect([inked(output.series![3], 'k0w'), inked(output.series![3], 'k0b')]).toEqual([undefined, GREY]);
    expect(inked(output.ahead![1], 'k0b')).toBe(GREY);
  });

  it('come back from a worker: the fields declared, the keys read, and no key like them', () => {
    const from = scriptIndicator(hollow).descriptor;
    expect(readDescriptor(from, 'hollow').plots![0].candle).toEqual(from.plots[0].candle);
    const broken = { ...from, plots: [{ ...from.plots[0], candle: { ...from.plots[0].candle, wickColor: 7 } }] };
    expect(() => readDescriptor(broken, 'hollow')).toThrow(/candle\.wickColor/);
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([hollow as unknown as Script], (message) => void posted.push(structuredClone(message)));
    handle({ type: 'load', run: 1, seq: 1, script: 'hollow', params: {}, options: {}, bars: BARS.slice(0, 1) } as ScriptWorkerRequest);
    const answer = (point: Record<string, number>) => readRunAnswer({ ...posted[0], points: [point] }, { run: 1, seq: 1, bars: 1 });
    const candle = { k0: 4, k0o: 1, k0h: 5, k0l: 0.5, k0c: 0, k0w: 1, k0b: 2, k12345b: 0 };
    expect(answer(candle)).toMatchObject({ points: [candle] });
    for (const key of ['k0wb', 'k0ww', 'k0bc', 'kw', 'p0w', 's0b', 'k123456w']) expect(() => answer({ [key]: 1 }), key).toThrow(/is not a plot's key/);
  });

  it('are drawn from a worker as on the page, loaded and fed a tick and a bar at a time', () => {
    // A worker in this thread: what is posted to it is answered by the handler at once.
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([hollow as unknown as Script], (message) => void posted.push(structuredClone(message)));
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
    const away = scriptWorkerIndicator(hollow as unknown as Script, { spawn: () => worker });
    const data: OHLCBar[] = BARS.slice(0, 40);
    let got = away.calculate(data, config);
    for (let i = 40; i < BARS.length; i++) {
      // The live bar first closes the other way: its border turns over on the next tick.
      data.push({ ...BARS[i], close: 2 * BARS[i].open - BARS[i].close });
      got = away.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = away.update!(data, config, got, i)!;
    }
    const drawn = ({ series, ahead, palette }: IndicatorOutput) => ({ series, ahead, palette });
    expect(drawn(got)).toEqual(drawn(scriptIndicator(hollow).calculate(BARS, config)));
  });
});
