import { describe, expect, it } from 'vitest';
import type { IndicatorConfig, IndicatorSymbol } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ScriptRun, type Script } from '../index.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import { readDescriptor } from '../worker/readDescriptor.js';
import { scriptWorkerIndicator, type ScriptWorkerLike } from '../worker/scriptWorkerIndicator.js';
import type { PatchResponse, ScriptWorkerRequest, ScriptWorkerResponse } from '../worker/messages.js';
import { seededBars } from './bars.js';

const BARS = seededBars(6);
const SYMBOL: IndicatorSymbol = { symbol: 'VNM', minTick: 0.05, currency: 'VND', pointValue: 1000 };
const config = (more: Partial<IndicatorConfig> = {}): IndicatorConfig => ({ id: 'tells', instanceId: 'a', params: {}, ...more });

const tells = defineScript({
  id: 'tells',
  name: 'Tells',
  setup({ plot, chart }) {
    const { symbol } = chart;
    const tick = plot('tick');
    const start = plot('start');
    return () => {
      tick.set(symbol?.minTick ?? -1);
      start.set(chart.dayStart);
    };
  },
});
const silent = defineScript({ id: 'silent', name: 'Silent', setup: ({ plot }) => { const p = plot('x'); return (bar) => void p.set(bar.close); } });
const script = tells as unknown as Script;

describe('the symbol a script runs on', () => {
  it('is none unless told, as the run options say, and read only', () => {
    const run = new ScriptRun(script);
    run.load(BARS);
    expect(run.output.plots.map((p) => p.values[5])).toEqual([-1, 0]);
    const told = new ScriptRun(script, {}, { symbol: SYMBOL, sessionStart: 1020 });
    told.load(BARS);
    expect(told.output.plots.map((p) => p.values[5])).toEqual([0.05, 1020]);
    expect(() => new ScriptRun(defineScript({ id: 'w', name: 'W', setup: ({ chart }) => { (chart.symbol as { symbol: string }).symbol = 'x'; return () => {}; } }) as unknown as Script, {}, { symbol: { symbol: 'A' } })).toThrow();
    expect(SYMBOL.symbol).toBe('VNM');
  });

  it('is said in the descriptor of one that reads it in setup, and kept by a descriptor from elsewhere', () => {
    expect(scriptIndicator(script).descriptor.readsSymbol).toBe(true);
    expect(scriptIndicator(silent as unknown as Script).descriptor).not.toHaveProperty('readsSymbol');
    expect(readDescriptor(scriptIndicator(script).descriptor, 'other').readsSymbol).toBe(true);
  });

  it('is the chart own in an indicator, which another symbol runs anew', () => {
    const plugin = scriptIndicator(script);
    const own = plugin.calculate(BARS, config({ symbol: SYMBOL, sessionStart: 60 }));
    expect(own.series![5]).toMatchObject({ p0: 0.05, p1: 60 });
    expect(plugin.update!(BARS, config({ symbol: SYMBOL }), own, 5)).not.toBeNull();
    expect(plugin.update!(BARS, config({ symbol: { ...SYMBOL, minTick: 1 } }), own, 5)).toBeNull();
  });

  it('is sent to a worker, which loads again for another', () => {
    const sent: ScriptWorkerRequest[] = [];
    const worker: ScriptWorkerLike = { postMessage: (m) => void sent.push(structuredClone(m) as ScriptWorkerRequest), addEventListener: () => {}, terminate: () => {} };
    const plugin = scriptWorkerIndicator(script, { spawn: () => worker });
    const c = config({ symbol: Object.freeze({ ...SYMBOL }) });
    plugin.calculate(BARS, c);
    const posted: ScriptWorkerResponse[] = [];
    createScriptHandler([script], (m) => void posted.push(m))(sent[0]);
    expect((posted[0] as PatchResponse).points[5]).toMatchObject({ p0: 0.05 });
    plugin.calculate(BARS, c);
    expect(sent.filter((m) => m.type === 'load')).toHaveLength(1);
    c.symbol = { ...SYMBOL, minTick: 1 };
    plugin.calculate(BARS, c);
    expect(sent.filter((m) => m.type === 'load')).toHaveLength(2);
  });
});

describe('the last bar of the run', () => {
  const counts = defineScript({ id: 'c', name: 'C', setup: ({ plot }) => { const p = plot('x'); return (bar) => void p.set(bar.lastIndex); } }) as unknown as Script;

  it('is the last loaded, then each new one', () => {
    const run = new ScriptRun(counts);
    run.load(BARS.slice(0, 4));
    expect([...run.output.plots[0].values]).toEqual([3, 3, 3, 3]);
    run.tick(BARS[3]);
    run.next(BARS[4]);
    run.next(BARS[5]);
    expect([...run.output.plots[0].values]).toEqual([3, 3, 3, 3, 4, 5]);
  });
});
