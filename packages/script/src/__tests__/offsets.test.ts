import { describe, expect, it } from 'vitest';
import type { IndicatorConfig, IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, type Script } from '../index.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import { scriptWorkerIndicator, type ScriptWorkerLike } from '../worker/scriptWorkerIndicator.js';
import type { ScriptWorkerRequest, ScriptWorkerResponse } from '../worker/messages.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { seededBars } from './bars.js';

const BARS = seededBars(40);
const configOf = (params: Record<string, number> = {}): IndicatorConfig => ({ id: 'shifted', instanceId: 'x', params });

/** Closes drawn on and back, marks and a background with them, and a pair filled between. */
const shifted = defineScript({
  id: 'shifted',
  name: 'Shifted',
  overlay: true,
  inputs: { by: { default: 3, kind: 'int' } },
  setup({ inputs, plot, shape, bgcolor, fill, alertCondition }) {
    const on = plot('On', { offset: inputs.by });
    const back = plot('Back', { offset: -2 });
    const few = plot('Few', { last: 4 });
    const mark = shape('Mark', { offset: 1, position: 'top' });
    const shade = bgcolor({ offset: -1 });
    const other = plot('Other', { offset: inputs.by });
    const band = fill(on, other);
    const held = alertCondition('Held');
    return (bar) => {
      on.set(bar.close, bar.index % 2 ? '#ff0000' : undefined);
      other.set(bar.close + 1);
      back.set(bar.close);
      few.set(bar.close);
      mark.set(bar.index % 5 === 0);
      shade.set(bar.index % 5 === 0 ? '#00ff0022' : undefined);
      band.set(bar.index % 2 ? '#0000ff22' : undefined);
      held.set(true);
    };
  },
});

/** The chart's output of a plugin, without what it keeps for itself. */
const drawn = ({ series, ahead, palette }: IndicatorOutput) => ({ series, ahead, palette });

describe('a plot drawn some bars on or back', () => {
  const out = scriptIndicator(shifted).calculate(BARS, configOf());
  const series = out.series!;

  it('has at each bar the value of the bar it was set on', () => {
    expect(series[2]?.p0).toBeUndefined();
    expect(series[10]!.p0).toBe(BARS[7].close);
    expect(series[10]!.p1).toBe(BARS[12].close);
    expect(series[38]!.p1).toBeUndefined();
    expect(out.values.get(BARS[10].time)).toEqual(series[10]);
  });

  it('goes on past the last bar, as far as it is moved on', () => {
    expect(out.ahead).toHaveLength(3);
    expect(out.ahead!.map((point) => point!.p0)).toEqual(BARS.slice(-3).map((bar) => bar.close));
    expect(out.ahead![0]).not.toHaveProperty('a0');
    expect(out.ahead![0]).not.toHaveProperty('p1');
    expect(scriptIndicator(defineScript({ id: 'n', name: 'N', setup: ({ plot }) => { const p = plot('x', { offset: -1 }); return (bar) => void p.set(bar.close); } })).calculate(BARS, configOf())).not.toHaveProperty('ahead');
  });

  it('takes its colours, its marks, its backgrounds and its fill with it', () => {
    expect(out.palette![series[10]!.p0c!]).toBe('#ff0000');
    expect(series[11]!.p0c).toBeUndefined();
    expect(series[10]!.f0c).toBeDefined();
    expect(series[11]!.f0c).toBeUndefined();
    expect(series.flatMap((point, i) => (point?.s0 ? [i] : []))).toEqual([1, 6, 11, 16, 21, 26, 31, 36]);
    expect(series.flatMap((point, i) => (point?.bg0 ? [i] : []))).toEqual([4, 9, 14, 19, 24, 29, 34]);
    expect(series.every((point) => point?.a0 === 1)).toBe(true);
  });

  it('may be drawn on the last bars only', () => {
    expect(series.flatMap((point, i) => (point?.p2 !== undefined ? [i] : []))).toEqual([36, 37, 38, 39]);
  });

  it('follows its inputs', () => {
    const more = scriptIndicator(shifted).calculate(BARS, configOf({ by: 6 }));
    expect(more.series![10]!.p0).toBe(BARS[4].close);
    expect(more.ahead).toHaveLength(6);
    // The mark is still drawn a bar on, where there is none.
    expect(scriptIndicator(shifted).calculate(BARS, configOf({ by: 0 })).ahead).toEqual([null]);
  });

  it('is the same from ticks and new bars as from all the bars', () => {
    const plugin = scriptIndicator(shifted);
    const config = configOf();
    let data: OHLCBar[] = BARS.slice(0, 30);
    let got = plugin.calculate(data, config);
    for (let i = 30; i < BARS.length; i++) {
      const forming = { ...BARS[i], close: BARS[i].open };
      data = [...data, forming];
      got = plugin.update!(data, config, got, i)!;
      expect(drawn(got)).toEqual(drawn(scriptIndicator(shifted).calculate(data, configOf())));
      data = [...data.slice(0, -1), BARS[i]];
      got = plugin.update!(data, config, got, i)!;
    }
    expect(drawn(got)).toEqual(drawn(out));
  });

  it('says how far back a bar changes what is drawn', () => {
    const plugin = scriptIndicator(shifted);
    const config = configOf();
    const before = plugin.calculate(BARS.slice(0, 39), config);
    const was = structuredClone(before.series);
    const after = plugin.update!(BARS, config, before, 39)!;
    const first = after.series!.findIndex((point, i) => JSON.stringify(point) !== JSON.stringify(was![i]));
    expect(first).toBe(35);
    expect(39 - plugin.revisesBefore!(config)).toBeLessThanOrEqual(first);
    // One with none of its own is rewritten no further than the bar before, as it was.
    const plain = scriptIndicator(defineScript({ id: 'p', name: 'P', setup: ({ plot }) => { const p = plot('x'); return (bar) => void p.set(bar.close); } }));
    plain.calculate(BARS, config);
    expect(plain.revisesBefore!(config)).toBe(1);
  });

  it('is the same from a worker, loaded and fed', () => {
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([shifted as unknown as Script], (message) => void posted.push(structuredClone(message)));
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
    const plugin = scriptWorkerIndicator(shifted as unknown as Script, { spawn: () => worker });
    const config = configOf();
    const data = BARS.slice(0, 30);
    let got = plugin.calculate(data, config);
    for (let i = 30; i < BARS.length; i++) {
      data.push({ ...BARS[i], close: BARS[i].open });
      got = plugin.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = plugin.update!(data, config, got, i)!;
    }
    expect(drawn(got)).toEqual(drawn(out));
    // Drawn on no more: what was drawn past the last bar goes.
    const moved = plugin.calculate(data, { ...config, params: { by: 0 } });
    expect(moved.ahead).toEqual([null]);
  });

  it('leaves nothing past the last bar once its input draws it back', () => {
    const one = defineScript({ id: 'one', name: 'One', inputs: { by: { default: 2, kind: 'int' } }, setup: ({ plot, inputs }) => { const p = plot('x', { offset: inputs.by }); return (bar) => void p.set(bar.close); } }) as unknown as Script;
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([one], (message) => void posted.push(message));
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
    const plugin = scriptWorkerIndicator(one, { spawn: () => worker });
    const config = configOf();
    expect(plugin.calculate(BARS, config).ahead).toHaveLength(2);
    config.params = { by: -1 };
    expect(plugin.calculate(BARS, config)).not.toHaveProperty('ahead');
  });

  it('is a whole number of bars within reach, and so are the last drawn', () => {
    const make = (options: { offset?: number; last?: number }) => () => scriptIndicator(defineScript({ id: 'b', name: 'B', setup: ({ plot }) => { const p = plot('x', options); return (bar) => void p.set(bar.close); } }));
    for (const offset of [1.5, NaN, 501, -501, Infinity]) expect(make({ offset })).toThrow(/offset/);
    for (const last of [0.5, -1, NaN]) expect(make({ last })).toThrow(/last/);
    expect(make({ offset: -500, last: 100_000 })).not.toThrow();
  });
});

/** Bars painted two bars back of the one that says so, the last ten only, and one painted on. */
const paintedBack = defineScript({
  id: 'paintedBack',
  name: 'Painted back',
  overlay: true,
  setup({ barcolor }) {
    const back = barcolor({ offset: -2 });
    const few = barcolor({ last: 10 });
    const on = barcolor({ offset: 3 });
    return (bar) => {
      back.set(bar.index % 5 === 0 ? '#ff0000' : undefined);
      few.set('#00ff00');
      on.set(bar.index % 5 === 0 ? '#0000ff' : undefined);
    };
  },
});

describe('a bar painted some bars on or back', () => {
  const config: IndicatorConfig = { id: 'paintedBack', instanceId: 'b', params: {} };
  const out = scriptIndicator(paintedBack).calculate(BARS, config);
  const series = out.series!;
  const painted = (key: string) => series.flatMap((point, i) => (point?.[key] !== undefined ? [i] : []));

  it('paints the bar that many bars back of the one that says so', () => {
    expect(painted('bc0')).toEqual([3, 8, 13, 18, 23, 28, 33]);
    expect(out.palette?.[series[3]!.bc0c!]).toBe('#ff0000');
  });

  it('paints the last bars only when it is told how many', () => {
    expect(painted('bc1')).toEqual([30, 31, 32, 33, 34, 35, 36, 37, 38, 39]);
  });

  it('paints no bar past the last: there is no candle there', () => {
    expect(painted('bc2')).toEqual([3, 8, 13, 18, 23, 28, 33, 38]);
    expect(out).not.toHaveProperty('ahead');
  });

  it('is the same from ticks and new bars as from all the bars', () => {
    const plugin = scriptIndicator(paintedBack);
    let data: OHLCBar[] = BARS.slice(0, 30);
    let got = plugin.calculate(data, config);
    for (let i = 30; i < BARS.length; i++) {
      data = [...data, { ...BARS[i], close: BARS[i].open }];
      got = plugin.update!(data, config, got, i)!;
      expect(drawn(got)).toEqual(drawn(scriptIndicator(paintedBack).calculate(data, config)));
      data = [...data.slice(0, -1), BARS[i]];
      got = plugin.update!(data, config, got, i)!;
    }
    expect(drawn(got)).toEqual(drawn(out));
  });

  it('is the same from a worker, loaded and fed', () => {
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([paintedBack as unknown as Script], (message) => void posted.push(structuredClone(message)));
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
    const plugin = scriptWorkerIndicator(paintedBack as unknown as Script, { spawn: () => worker });
    const data = BARS.slice(0, 30);
    let got = plugin.calculate(data, config);
    for (let i = 30; i < BARS.length; i++) {
      data.push({ ...BARS[i], close: BARS[i].open });
      got = plugin.update!(data, config, got, i)!;
      data[i] = BARS[i];
      got = plugin.update!(data, config, got, i)!;
    }
    expect(drawn(got)).toEqual(drawn(out));
  });

  it('is a whole number of bars within reach, and so are the last painted', () => {
    const make = (options: { offset?: number; last?: number }) => () => scriptIndicator(defineScript({ id: 'b', name: 'B', overlay: true, setup: ({ barcolor }) => { const b = barcolor(options); return () => void b.set('#ff0000'); } }));
    expect(make({ offset: 1.5 })).toThrow(/barcolor: offset/);
    expect(make({ last: -1 })).toThrow(/barcolor: last/);
    expect(make({ offset: -500, last: 100_000 })).not.toThrow();
  });
});

describe('a mark', () => {
  const marked = defineScript({
    id: 'marked',
    name: 'Marked',
    overlay: true,
    setup({ shape }) {
      const mark = shape('Buy', { shape: 'labelUp', text: 'Buy', textColor: '#ffffff', color: '#00aa00' });
      return (bar) => void mark.set(bar.index % 2 === 0, bar.index % 4 === 0 ? '#ff0000' : undefined);
    },
  });

  it('has words, and a colour a bar', () => {
    const plugin = scriptIndicator(marked);
    expect(plugin.descriptor.plots).toMatchObject([{ key: 's0', shape: 'labelUp', text: 'Buy', textColor: '#ffffff', paletteBy: 's0c' }]);
    const out = plugin.calculate(BARS, configOf());
    expect(out.palette![out.series![4]!.s0c!]).toBe('#ff0000');
    expect(out.series![6]).toEqual({ s0: 1 });
  });

  it('has no more words than can be read', () => {
    const make = (options: { text?: string; textColor?: string }) => () => scriptIndicator(defineScript({ id: 'b', name: 'B', setup: ({ shape }) => { const s = shape('x', options); return () => void s.set(true); } }));
    expect(make({ text: 'x'.repeat(1001) })).toThrow(/text/);
    const from = scriptIndicator(marked).descriptor;
    expect(() => readDescriptor({ ...from, plots: [{ ...from.plots![0], text: 'x'.repeat(1001) }] }, 'a')).toThrow(/text/);
    expect(make({ text: 'x'.repeat(1000) })).not.toThrow();
  });

  it('is put back on a tick', () => {
    const plugin = scriptIndicator(marked);
    const config = configOf();
    const data = BARS.slice(0, 5);
    const got = plugin.update!([...data.slice(0, 4), { ...data[4], close: 1 }], config, plugin.calculate(data, config), 4)!;
    expect(got.series![4]).toMatchObject({ s0: 1, s0c: 0 });
  });
});
