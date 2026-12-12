import { describe, expect, it } from 'vitest';
import { defineScript, scriptIndicator, ScriptRun } from '../index.js';
import { readDescriptor } from '../worker/readDescriptor.js';

const looks = defineScript({
  id: 'plotLooks',
  name: 'Plot looks',
  setup({ plot }) {
    const columns = plot('Columns', { kind: 'histogram', base: 50 });
    const shade = plot('Shade', { kind: 'area', base: -1.5 });
    const fromZero = plot('From zero', { kind: 'histogram', base: 0 });
    const joined = plot('Joined', { kind: 'dots', join: true });
    const tracked = plot('Tracked', { trackPrice: true });
    const plain = plot('Plain', { kind: 'dots', join: false, trackPrice: false });
    return (bar) => {
      for (const handle of [columns, shade, fromZero, joined, tracked, plain]) handle.set(bar.close);
    };
  },
});

describe('a plot’s base, its joined dots and the line at its last value', () => {
  const plots = scriptIndicator(looks).descriptor.plots!;
  const named = (title: string, from = plots) => from.find((plot) => plot.title === title)!;

  it('declares what a histogram grows from and an area is shaded to, zero too', () => {
    expect(named('Columns')).toMatchObject({ kind: 'histogram', base: 50 });
    expect(named('Shade')).toMatchObject({ kind: 'area', base: -1.5 });
    expect(named('From zero')).toMatchObject({ kind: 'histogram', base: 0 });
  });

  it('declares dots joined by a line and a line at the last value, only where asked', () => {
    expect(named('Joined')).toMatchObject({ kind: 'dots', join: true });
    expect(named('Tracked')).toMatchObject({ trackPrice: true });
    for (const title of ['Columns', 'Tracked', 'Plain']) expect(named(title)).not.toHaveProperty('join');
    for (const title of ['Columns', 'Joined', 'Plain']) expect(named(title)).not.toHaveProperty('trackPrice');
    for (const title of ['Joined', 'Tracked', 'Plain']) expect(named(title)).not.toHaveProperty('base');
  });

  it('tells them in what the run declares', () => {
    const declared = new ScriptRun(looks).declarations.plots;
    expect(declared.map(({ base, join, trackPrice }) => ({ base, join, trackPrice }))).toEqual([
      { base: 50 }, { base: -1.5 }, { base: 0 }, { join: true }, { trackPrice: true }, {},
    ]);
  });

  it('refuses a base that is not a number', () => {
    for (const base of [Number.NaN, Number.POSITIVE_INFINITY, '50' as unknown as number]) {
      const bad = defineScript({ id: 'bad', name: 'Bad', setup: ({ plot }) => { plot('P', { kind: 'histogram', base }); return () => {}; } });
      expect(() => scriptIndicator(bad)).toThrow(/plot: its base is a number/);
    }
  });

  it('describes a script from a worker to the page the same', () => {
    const fromWorker = readDescriptor(structuredClone(scriptIndicator(looks).descriptor), 'plotLooks').plots!;
    expect(named('Columns', fromWorker)).toMatchObject({ base: 50 });
    expect(named('From zero', fromWorker)).toMatchObject({ base: 0 });
    expect(named('Joined', fromWorker)).toMatchObject({ join: true });
    expect(named('Tracked', fromWorker)).toMatchObject({ trackPrice: true });
  });

  it('refuses from a worker a base, a join or a tracked price of another type', () => {
    const descriptor = structuredClone(scriptIndicator(looks).descriptor) as unknown as { plots: Record<string, unknown>[] };
    const withPlot = (change: Record<string, unknown>) => ({ ...descriptor, plots: [{ ...descriptor.plots[0], ...change }] });
    expect(() => readDescriptor(withPlot({ base: '50' }), 'x')).toThrow(/plots\[0\]\.base is not a number/);
    expect(() => readDescriptor(withPlot({ base: Number.NaN }), 'x')).toThrow(/plots\[0\]\.base is not a number/);
    expect(() => readDescriptor(withPlot({ join: 1 }), 'x')).toThrow(/plots\[0\]\.join is not true or false/);
    expect(() => readDescriptor(withPlot({ trackPrice: 'yes' }), 'x')).toThrow(/plots\[0\]\.trackPrice is not true or false/);
  });
});
