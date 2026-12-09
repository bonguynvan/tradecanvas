import { describe, expect, it } from 'vitest';
import type { IndicatorConfig } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ScriptRun, type Script } from '../index.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { seededBars } from './bars.js';

const BARS = seededBars(6);
const DARK = { background: '#131416', foreground: '#e8e9eb' };
const LIGHT = { background: '#ffffff', foreground: '#1a1c20' };
const config = (more: Partial<IndicatorConfig> = {}): IndicatorConfig => ({ id: 'ctx', instanceId: 'a', params: {}, ...more });

/** Plots whether the chart's background is the light one, and the first and last bar times in view. */
const reads = defineScript({
  id: 'ctx',
  name: 'Context',
  setup({ plot, chart }) {
    const light = plot('light');
    const from = plot('from');
    const to = plot('to');
    const colors = chart.colors;
    const range = chart.visibleRange;
    return () => {
      light.set(colors === null ? -1 : colors.background === '#ffffff' ? 1 : 0);
      from.set(range?.from ?? -1);
      to.set(range?.to ?? -1);
    };
  },
}) as unknown as Script;
const silent = defineScript({ id: 'silent', name: 'Silent', setup: ({ plot }) => { const p = plot('x'); return (bar) => void p.set(bar.close); } }) as unknown as Script;

describe("the chart's colours and the bars in view", () => {
  it('are none unless told, then as the run options say, read only', () => {
    const run = new ScriptRun(reads);
    run.load(BARS);
    expect(run.output.plots.map((p) => p.values[5])).toEqual([-1, -1, -1]);
    const range = { from: BARS[1].time, to: BARS[4].time };
    const told = new ScriptRun(reads, {}, { colors: LIGHT, visibleRange: range });
    told.load(BARS);
    expect(told.output.plots.map((p) => p.values[5])).toEqual([1, BARS[1].time, BARS[4].time]);
    expect(told.readsChartColors && told.readsVisibleRange).toBe(true);
    const writes = defineScript({ id: 'w', name: 'W', setup: ({ chart }) => { (chart.colors as { background: string }).background = 'x'; return () => {}; } }) as unknown as Script;
    expect(() => new ScriptRun(writes, {}, { colors: LIGHT })).toThrow();
    expect(LIGHT.background).toBe('#ffffff');
  });

  it('are said in the descriptor of a script that reads them, and kept by a descriptor from elsewhere', () => {
    const { descriptor } = scriptIndicator(reads);
    expect(descriptor).toMatchObject({ readsChartColors: true, readsVisibleRange: true });
    expect(scriptIndicator(silent).descriptor).not.toHaveProperty('readsChartColors');
    expect(scriptIndicator(silent).descriptor).not.toHaveProperty('readsVisibleRange');
    expect(readDescriptor(descriptor, 'other')).toMatchObject({ readsChartColors: true, readsVisibleRange: true });
  });

  it('are the chart’s in an indicator, which other ones run anew', () => {
    const plugin = scriptIndicator(reads);
    const range = { from: BARS[0].time, to: BARS[5].time };
    const own = plugin.calculate(BARS, config({ chartColors: DARK, visibleRange: range }));
    expect(own.series![5]).toMatchObject({ p0: 0, p1: BARS[0].time, p2: BARS[5].time });
    expect(plugin.update!(BARS, config({ chartColors: DARK, visibleRange: range }), own, 5)).not.toBeNull();
    expect(plugin.update!(BARS, config({ chartColors: LIGHT, visibleRange: range }), own, 5)).toBeNull();
    expect(plugin.update!(BARS, config({ chartColors: DARK, visibleRange: { ...range, from: BARS[2].time } }), own, 5)).toBeNull();
  });

  it('do not run again a script that reads neither', () => {
    const plugin = scriptIndicator(silent);
    const own = plugin.calculate(BARS, config({ chartColors: DARK }));
    expect(plugin.update!(BARS, config({ chartColors: LIGHT, visibleRange: { from: 1, to: 2 } }), own, 5)).not.toBeNull();
  });
});

describe("the last bar's time", () => {
  const times = defineScript({ id: 't', name: 'T', setup: ({ plot }) => { const p = plot('x'); return (bar) => void p.set(bar.lastTime); } }) as unknown as Script;

  it('is the last loaded on every bar, then each new one’s', () => {
    const run = new ScriptRun(times);
    run.load(BARS.slice(0, 4));
    expect([...run.output.plots[0].values]).toEqual([BARS[3].time, BARS[3].time, BARS[3].time, BARS[3].time]);
    run.next(BARS[4]);
    expect(run.output.plots[0].values[4]).toBe(BARS[4].time);
  });
});
