import { describe, expect, it } from 'vitest';
import type { IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ScriptRun, type Script } from '../index.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { readRunAnswer } from '../worker/readResponse.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import { scriptWorkerIndicator, type ScriptWorkerLike } from '../worker/scriptWorkerIndicator.js';
import type { ScriptWorkerRequest, ScriptWorkerResponse } from '../worker/messages.js';
import { seededBars } from './bars.js';

const BARS = seededBars(200);

/** Heikin-Ashi candles of the chart's prices, in a pane, green up and red down. */
const heikinAshi = defineScript({
  id: 'haPane',
  name: 'Heikin-Ashi',
  setup({ candles, state }) {
    const ha = candles('HA', { color: '#2962ff' });
    const open = state.var(Number.NaN);
    const close = state.var(Number.NaN);
    return (bar) => {
      const before = { open: open.value, close: close.value };
      const c = (bar.open + bar.high + bar.low + bar.close) / 4;
      const o = Number.isNaN(before.open) ? (bar.open + bar.close) / 2 : (before.open + before.close) / 2;
      open.value = o;
      close.value = c;
      ha.set(o, Math.max(bar.high, o), Math.min(bar.low, o), c, c >= o ? '#22c55e' : '#ef5350');
    };
  },
});
const config = { id: 'haPane', instanceId: 'h', params: {} };

describe('candles a script draws', () => {
  it('are a candles plot to the chart, its open, high and low under keys of their own', () => {
    const { plots, placement } = scriptIndicator(heikinAshi).descriptor;
    expect(placement).toBe('panel');
    expect(plots).toEqual([
      expect.objectContaining({ key: 'k0', title: 'HA', kind: 'candles', candle: expect.objectContaining({ open: 'k0o', high: 'k0h', low: 'k0l' }), paletteBy: 'k0c' }),
    ]);
  });

  it('are bars to the chart when the script asks, and candles when it does not say', () => {
    const bars = defineScript({
      id: 'ohlc',
      name: 'OHLC',
      setup({ candles }) {
        const drawn = candles('Bars', { shape: 'bar' });
        const plain = candles('Candles', { shape: 'candle' });
        return (bar) => {
          drawn.set(bar.open, bar.high, bar.low, bar.close);
          plain.set(bar.open, bar.high, bar.low, bar.close);
        };
      },
    });
    const [drawn, plain] = scriptIndicator(bars).descriptor.plots!;
    expect(drawn).toMatchObject({ key: 'k0', kind: 'candles', candleShape: 'bar' });
    expect(plain).not.toHaveProperty('candleShape');
    expect(scriptIndicator(heikinAshi).descriptor.plots![0]).not.toHaveProperty('candleShape');
  });

  it('refuse a shape that is neither', () => {
    const odd = defineScript({ id: 'odd', name: 'Odd', setup: ({ candles }) => { candles('C', { shape: 'hollow' as 'bar' }); return () => {}; } });
    expect(() => scriptIndicator(odd)).toThrow(/candles: its shape is 'candle' or 'bar'/);
  });

  it('give each bar its four values and its colour', () => {
    const output = scriptIndicator(heikinAshi).calculate(BARS, config);
    const point = output.series?.[50];
    expect(point).toBeDefined();
    const { k0o, k0h, k0l, k0, k0c } = point!;
    expect(k0h).toBeGreaterThanOrEqual(Math.max(k0o!, k0!));
    expect(k0l).toBeLessThanOrEqual(Math.min(k0o!, k0!));
    expect(output.palette?.[k0c!]).toBe(k0! >= k0o! ? '#22c55e' : '#ef5350');
  });

  it('leave out a bar where any of the four is not a number', () => {
    const gappy = defineScript({
      id: 'gappy',
      name: 'Gappy',
      setup({ candles }) {
        const c = candles('C');
        let n = 0;
        return (bar) => {
          n++;
          c.set(bar.open, n % 2 === 0 ? Number.NaN : bar.high, bar.low, bar.close);
        };
      },
    });
    const series = scriptIndicator(gappy).calculate(BARS.slice(0, 4), { id: 'gappy', instanceId: 'g', params: {} }).series ?? [];
    expect(series.map((p) => p?.k0 !== undefined)).toEqual([true, false, true, false]);
    expect(series[1]?.k0o).toBeUndefined();
  });

  it('are drawn on bars on when given an offset, as plots are', () => {
    const shifted = defineScript({
      id: 'shifted',
      name: 'Shifted',
      setup({ candles }) {
        const c = candles('C', { offset: 2 });
        return (bar) => c.set(bar.open, bar.high, bar.low, bar.close);
      },
    });
    const output = scriptIndicator(shifted).calculate(BARS.slice(0, 10), { id: 'shifted', instanceId: 's', params: {} });
    expect(output.series?.[0]?.k0).toBeUndefined();
    expect(output.series?.[2]?.k0).toBe(BARS[0].close);
    expect(output.ahead?.[1]?.k0).toBe(BARS[9].close);
  });

  it("keep to the last bars given, and a tick runs the live bar's candle again", () => {
    const lastTwo = defineScript({
      id: 'lastTwo',
      name: 'Last two',
      setup({ candles }) {
        const c = candles('C', { last: 2 });
        return (bar) => {
          // Only a bar that closed up has a candle.
          if (bar.close >= bar.open) c.set(bar.open, bar.high, bar.low, bar.close);
        };
      },
    });
    const bars = BARS.slice(0, 6).map((bar) => ({ ...bar, open: bar.close - 1 }));
    const run = new ScriptRun(lastTwo);
    run.load(bars);
    const indicator = scriptIndicator(lastTwo);
    const series = indicator.calculate(bars, { id: 'lastTwo', instanceId: 'l', params: {} }).series ?? [];
    expect(series.map((p) => p?.k0 !== undefined)).toEqual([false, false, false, false, true, true]);
    // The live bar turns down on a tick: its candle goes.
    run.tick({ ...bars[5], close: bars[5].open - 1 });
    expect(Number.isNaN(run.output.candles[0].close[5])).toBe(true);
    expect(run.output.candles[0].close[4]).toBe(bars[4].close);
  });

  it('are declared in setup, not on a bar', () => {
    const late = defineScript({
      id: 'late',
      name: 'Late',
      setup({ candles }) {
        return () => {
          candles('C');
        };
      },
    });
    const run = new ScriptRun(late);
    run.load(BARS.slice(0, 3));
    expect(run.errors[0]?.message).toMatch(/candles is declared in the script's setup/);
  });

  it('come back from a worker as a candles plot, its fields checked', () => {
    const plot = { key: 'k0', title: 'HA', color: 0, kind: 'candles', candle: { open: 'k0o', high: 'k0h', low: 'k0l' } };
    const base = { name: 'HA', placement: 'panel', defaultConfig: {} };
    expect(readDescriptor({ ...base, plots: [plot] }, 'ha').plots?.[0]).toEqual(plot);
    expect(() => readDescriptor({ ...base, plots: [{ ...plot, candle: { open: 'k0o', high: 7, low: 'k0l' } }] }, 'ha')).toThrow(/candle\.high/);
    expect(() => readDescriptor({ ...base, plots: [{ ...plot, candle: { open: 'k0o', high: 'k0h' } }] }, 'ha')).toThrow(/candle\.low/);
    expect(() => readDescriptor({ ...base, plots: [{ ...plot, candle: undefined }] }, 'ha')).toThrow(/candle/);
    expect(readDescriptor({ ...base, plots: [{ ...plot, candleShape: 'bar' }] }, 'ha').plots?.[0]).toMatchObject({ candleShape: 'bar' });
    expect(() => readDescriptor({ ...base, plots: [{ ...plot, candleShape: 'hollow' }] }, 'ha')).toThrow(/candleShape/);
  });

  it('are drawn from a worker as on the page, loaded and fed a tick and a bar at a time', () => {
    // A worker in this thread: what is posted to it is answered by the handler at once.
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([heikinAshi as unknown as Script], (message) => void posted.push(structuredClone(message)));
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
    const away = scriptWorkerIndicator(heikinAshi as unknown as Script, { spawn: () => worker });
    const data: OHLCBar[] = BARS.slice(0, 150);
    let got = away.calculate(data, config);
    expect(got.series![100]).toEqual(scriptIndicator(heikinAshi).calculate(data, config).series![100]);
    for (let i = 150; i < BARS.length; i++) {
      data.push({ ...BARS[i], close: BARS[i].open });
      got = away.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = away.update!(data, config, got, i)!;
    }
    expect(drawn(got)).toEqual(drawn(scriptIndicator(heikinAshi).calculate(BARS, config)));
  });

  it('are read from a worker under their own keys, and no key like them', () => {
    // What a worker answers a load with, its points changed for others.
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([heikinAshi as unknown as Script], (message) => void posted.push(structuredClone(message)));
    handle({ type: 'load', run: 1, seq: 1, script: 'haPane', params: {}, options: {}, bars: BARS.slice(0, 1) } as ScriptWorkerRequest);
    const answer = (point: Record<string, number>) => readRunAnswer({ ...posted[0], points: [point] }, { run: 1, seq: 1, bars: 1 });
    const candle = { k0: 4, k0o: 1, k0h: 5, k0l: 0.5, k0c: 0, k12345h: 2 };
    expect(answer(candle)).toMatchObject({ points: [candle] });
    for (const key of ['k0x', 'k0oc', 'k', 'ko', 'k123456', 'k0oo']) expect(() => answer({ [key]: 1 }), key).toThrow(/is not a plot's key/);
  });
});
