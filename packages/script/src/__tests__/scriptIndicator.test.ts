import { describe, expect, it } from 'vitest';
import type { IndicatorConfig } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ta } from '../index.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { seededBars } from './bars.js';

const BARS = seededBars(300);

const cross = defineScript({
  id: 'emaCross',
  name: 'EMA Cross',
  shortName: 'Cross',
  overlay: true,
  inputs: { fast: { default: 9, kind: 'int', min: 1 }, slow: { default: 21, kind: 'int', min: 1 } },
  setup({ inputs, plot, shape }) {
    const fast = ta.ema(inputs.fast);
    const slow = ta.ema(inputs.slow);
    const up = ta.crossover();
    const fastLine = plot('Fast', { color: '#f5c542' });
    const slowLine = plot('Slow', { color: '#3b82f6', width: 2 });
    const mark = shape('Up', { shape: 'triangleUp', position: 'belowBar', color: '#22c55e' });
    return (bar) => {
      const f = fastLine.set(fast(bar.close));
      const s = slowLine.set(slow(bar.close));
      mark.set(up(f, s));
    };
  },
});

const oscillator = defineScript({
  id: 'rsiLevels',
  name: 'RSI',
  setup({ plot, hline }) {
    const rsi = ta.rsi(14);
    const line = plot('RSI', { kind: 'line' });
    hline(70);
    hline(30);
    return (bar) => line.set(rsi(bar.close));
  },
});

const configOf = (params: Record<string, number> = {}): IndicatorConfig => ({ id: 'emaCross', instanceId: 'x', params: { fast: 9, slow: 21, ...params } });

describe('scriptIndicator: a script as an indicator the chart draws', () => {
  it('describes its lines, marks, inputs, levels and colours', () => {
    const plugin = scriptIndicator(cross);
    expect(plugin.descriptor).toMatchObject({
      id: 'emaCross',
      name: 'EMA Cross',
      shortName: 'Cross',
      placement: 'overlay',
      defaultConfig: { fast: 9, slow: 21 },
      inputs: { fast: { kind: 'int', min: 1 }, slow: { kind: 'int', min: 1 } },
      plots: [
        { key: 'p0', title: 'Fast', color: 0 },
        { key: 'p1', title: 'Slow', color: 1 },
        { key: 's0', title: 'Up', color: 2, kind: 'markers', shape: 'triangleUp', position: 'belowBar' },
      ],
    });
    expect(plugin.descriptor.defaultStyle).toMatchObject({ colors: ['#f5c542', '#3b82f6', '#22c55e'] });
    const levels = scriptIndicator(oscillator).descriptor;
    expect(levels.placement).toBe('panel');
    expect(levels.levels).toEqual([70, 30]);
  });

  it('gives a value a bar under each key, marks as 1 on their bars', () => {
    const output = scriptIndicator(cross).calculate(BARS, configOf());
    const series = output.series ?? [];
    expect(series).toHaveLength(BARS.length);
    expect(series[0]?.p0).toBeUndefined();
    expect(series[50]?.p0).toBeTypeOf('number');
    const marked = series.filter((point) => point?.s0 === 1);
    expect(marked.length).toBeGreaterThan(2);
    expect(output.values.get(BARS[50].time)).toEqual(series[50]);
  });

  it('runs only the live bar on a tick and a new bar, as a full calculate would', () => {
    const plugin = scriptIndicator(cross);
    const data = BARS.slice(0, 200);
    const prev = plugin.calculate(data, configOf());
    const ticked = [...data.slice(0, -1), { ...data[199], close: data[199].close + 1.5, high: data[199].high + 1.5 }];
    const afterTick = plugin.update!(ticked, configOf(), prev, 199);
    expect(afterTick).not.toBeNull();
    expect(afterTick!.series).toEqual(plugin.calculate(ticked, configOf()).series);
    const grown = [...ticked.slice(0, -1), data[199], BARS[200], BARS[201]];
    const afterBars = plugin.update!(grown, configOf(), afterTick!, 199);
    expect(afterBars!.series).toEqual(plugin.calculate(grown, configOf()).series);
  });

  it('runs bars added after an unchanged live bar', () => {
    const plugin = scriptIndicator(cross);
    const prev = plugin.calculate(BARS.slice(0, 100), configOf());
    const grown = BARS.slice(0, 103);
    expect(plugin.update!(grown, configOf(), prev, 100)!.series).toEqual(plugin.calculate(grown, configOf()).series);
  });

  it('says where a script stopped, and why', () => {
    const stops = defineScript({
      id: 'stops',
      name: 'Stops',
      setup({ plot }) {
        const line = plot('close');
        return (bar) => {
          if (bar.index === 10) throw new Error('bar ten');
          line.set(bar.close);
        };
      },
    });
    const output = scriptIndicator(stops).calculate(BARS.slice(0, 20), { id: 'stops', instanceId: 's', params: {} });
    expect(output.meta?.errors).toEqual([{ bar: 10, message: 'bar ten' }]);
    expect(output.series?.[11]).toBeNull();
  });

  it('asks for a full calculate when older bars changed or the inputs did', () => {
    const plugin = scriptIndicator(cross);
    const prev = plugin.calculate(BARS.slice(0, 100), configOf());
    expect(plugin.update!(BARS.slice(0, 100), configOf(), prev, 50)).toBeNull();
    expect(plugin.update!(BARS.slice(0, 100), configOf({ fast: 5 }), prev, 99)).toBeNull();
  });
});

const painted = defineScript({
  id: 'painted',
  name: 'Painted',
  setup({ plot, shape, fill, bgcolor }) {
    const rsi = ta.rsi(14);
    const line = plot('RSI', { color: '#a855f7' });
    const high = plot('High', { color: '#64748b' });
    const low = plot('Low', { color: '#64748b' });
    const zone = fill(high, low, { color: '#3b82f633' });
    const hot = bgcolor({ title: 'Hot' });
    const over = shape('Over', { shape: 'triangleDown', position: 'aboveBar', color: '#ef4444' });
    return (bar) => {
      const r = line.set(rsi(bar.close), bar.close > bar.open ? '#22c55e' : '#ef4444');
      high.set(70);
      low.set(30);
      zone.set(r > 60 ? '#22c55e33' : undefined);
      hot.set(r > 65 ? '#f9731622' : undefined);
      over.set(r > 70);
    };
  },
});

describe('scriptIndicator: colours a bar at a time, fills, backgrounds, marks in a pane', () => {
  const config = { id: 'painted', instanceId: 'p', params: {} };

  it('declares its plots coloured from the output, its fill, its background and its marks at the pane top', () => {
    const { plots, fills } = scriptIndicator(painted).descriptor;
    expect(plots).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'p0', paletteBy: 'p0c' }),
      expect.objectContaining({ key: 'bg0', title: 'Hot', kind: 'background', paletteBy: 'bg0c' }),
      expect.objectContaining({ key: 's0', kind: 'markers', position: 'top' }),
    ]));
    expect(fills).toEqual([expect.objectContaining({ between: ['p1', 'p2'], paletteBy: 'f0c', opacity: 1 })]);
  });

  it('names each bar colour by its place in the palette of the output', () => {
    const output = scriptIndicator(painted).calculate(BARS, config);
    const palette = output.palette ?? [];
    const series = output.series ?? [];
    const bar = BARS.findIndex((b, i) => i > 20 && b.close > b.open);
    expect(palette[series[bar]!.p0c!]).toBe('#22c55e');
    const hot = series.findIndex((point) => point?.bg0 !== undefined);
    expect(hot).toBeGreaterThan(0);
    expect(palette[series[hot]!.bg0c!]).toBe('#f9731622');
    // No background where none was given: nothing to draw there.
    expect(series.filter((point) => point && point.bg0 === undefined && point.bg0c !== undefined)).toEqual([]);
    const zoned = series.find((point) => point?.f0c !== undefined);
    expect(palette[zoned!.f0c!]).toBe('#22c55e33');
    expect(series.some((point) => point?.s0 === 1)).toBe(true);
  });

  it('keeps the palette as a tick brings a colour', () => {
    const plugin = scriptIndicator(painted);
    const data = BARS.slice(0, 100);
    const prev = plugin.calculate(data, config);
    const last = data[99];
    const ticked = [...data.slice(0, -1), { ...last, close: last.open + 5, high: last.open + 5 }];
    const after = plugin.update!(ticked, config, prev, 99)!;
    const fresh = plugin.calculate(ticked, config);
    expect(after.series).toEqual(fresh.series);
    expect(after.palette).toEqual(fresh.palette);
  });
});

describe('scriptIndicator: conditions an alert can be set on', () => {
  const crossing = defineScript({
    id: 'crossAlert',
    name: 'Cross alert',
    overlay: true,
    setup({ plot, alertCondition }) {
      const fast = ta.ema(5);
      const slow = ta.ema(20);
      const up = ta.crossover();
      const line = plot('Fast');
      const crossUp = alertCondition('Cross up', { message: 'EMA 5 crossed over EMA 20' });
      return (bar) => {
        const f = line.set(fast(bar.close));
        crossUp.set(up(f, slow(bar.close)));
      };
    },
  });
  const config = { id: 'crossAlert', instanceId: 'c', params: {} };

  it('says them on its descriptor, keyed a0, a1…', () => {
    expect(scriptIndicator(crossing).descriptor.alertConditions).toEqual([{ key: 'a0', title: 'Cross up', message: 'EMA 5 crossed over EMA 20' }]);
  });

  it('holds 1 on the bars a condition holds and 0 on every other bar it ran', () => {
    const series = scriptIndicator(crossing).calculate(BARS, config).series ?? [];
    const values = series.map((p) => p?.a0);
    expect(values.every((v) => v === 0 || v === 1)).toBe(true);
    expect(values.filter((v) => v === 1).length).toBeGreaterThan(2);
  });

  it('takes a condition back when a tick undoes it', () => {
    const plugin = scriptIndicator(crossing);
    const series = plugin.calculate(BARS, config).series ?? [];
    const at = series.findIndex((p, i) => i > 30 && p?.a0 === 1);
    const data = BARS.slice(0, at + 1);
    const prev = plugin.calculate(data, config);
    expect(prev.series?.[at]?.a0).toBe(1);
    // The live bar falls back: no cross on it now.
    const ticked = [...data.slice(0, -1), { ...data[at], close: data[at].low - 5, low: data[at].low - 5 }];
    const after = plugin.update!(ticked, config, prev, at)!;
    expect(after.series?.[at]?.a0).toBe(0);
  });
});

describe('scriptIndicator: areas and bars painted', () => {
  const painted = defineScript({
    id: 'paintBars',
    name: 'Paint bars',
    overlay: true,
    setup({ plot, barcolor }) {
      const ema = ta.ema(10);
      const area = plot('EMA', { kind: 'area', color: '#2962ff' });
      const bars = barcolor();
      return (bar) => {
        const e = area.set(ema(bar.close));
        bars.set(bar.close > e ? '#22c55e' : undefined);
      };
    },
  });
  const config = { id: 'paintBars', instanceId: 'p', params: {} };

  it('declares an area plot and bars painted, coloured from the output', () => {
    const { plots } = scriptIndicator(painted).descriptor;
    expect(plots).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'p0', kind: 'area' }),
      expect.objectContaining({ key: 'bc0', kind: 'barColor', paletteBy: 'bc0c' }),
    ]));
  });

  it('marks only the bars given a colour, by its place in the palette', () => {
    const output = scriptIndicator(painted).calculate(BARS, config);
    const series = output.series ?? [];
    const coloured = series.filter((p) => p?.bc0 !== undefined);
    expect(coloured.length).toBeGreaterThan(10);
    expect(coloured.every((p) => output.palette?.[p!.bc0c!] === '#22c55e')).toBe(true);
    expect(series.some((p) => p && p.bc0 === undefined && p.p0 !== undefined)).toBe(true);
  });
});

describe('scriptIndicator: hline looks', () => {
  it('hands the colour, dash and title of an hline to the pane as the level look, and none for a plain one', () => {
    const banded = defineScript({
      id: 'banded',
      name: 'Banded',
      setup({ plot, hline }) {
        hline(70, { color: '#ef4444', lineStyle: 'solid', title: 'Overbought' });
        hline(50);
        hline(30, { color: '#22c55e' });
        const line = plot('x');
        return (bar) => { line.set(bar.close); };
      },
    });
    const descriptor = scriptIndicator(banded).descriptor;
    expect(descriptor.levels).toEqual([70, 50, 30]);
    expect(descriptor.levelLooks).toEqual([
      { price: 70, color: '#ef4444', lineStyle: 'solid', title: 'Overbought' },
      { price: 30, color: '#22c55e' },
    ]);
  });

  it('declares how wide a level is drawn, and how large a shape\'s marks', () => {
    const sized = defineScript({
      id: 'sized',
      name: 'Sized',
      setup({ shape, hline }) {
        hline(70, { width: 3 });
        hline(30);
        const big = shape('Big', { size: 24 });
        const plain = shape('Plain');
        return (bar) => {
          big.set(bar.close > bar.open);
          plain.set(bar.close < bar.open);
        };
      },
    });

    const { levelLooks, plots } = scriptIndicator(sized).descriptor;

    expect(levelLooks).toEqual([{ price: 70, width: 3 }]);
    expect(plots!.find((plot) => plot.title === 'Big')).toMatchObject({ kind: 'markers', size: 24 });
    expect(plots!.find((plot) => plot.title === 'Plain')).not.toHaveProperty('size');
    // A script from a worker is described to the page the same.
    const fromWorker = readDescriptor(structuredClone(scriptIndicator(sized).descriptor), 'sized');
    expect(fromWorker.levelLooks).toEqual(levelLooks);
    expect(fromWorker.plots!.find((plot) => plot.title === 'Big')).toMatchObject({ size: 24 });
  });

  it.each([
    ['a shape of no size', (api: { shape: (title: string, options: object) => unknown }) => api.shape('X', { size: 0 }), /shape: its size/],
    ['a shape whose size is no number', (api: { shape: (title: string, options: object) => unknown }) => api.shape('X', { size: Number.NaN }), /shape: its size/],
    ['a level of no width', (api: { hline: (price: number, options: object) => unknown }) => api.hline(70, { width: -1 }), /hline: its width/],
    ['a level whose width is no number', (api: { hline: (price: number, options: object) => unknown }) => api.hline(70, { width: Number.POSITIVE_INFINITY }), /hline: its width/],
  ])('refuses %s', (_what, declare, message) => {
    const wrong = defineScript({
      id: 'wrong',
      name: 'Wrong',
      setup(api) {
        declare(api as never);
        const line = api.plot('x');
        return (bar) => { line.set(bar.close); };
      },
    });

    expect(() => scriptIndicator(wrong)).toThrow(message);
  });
});

