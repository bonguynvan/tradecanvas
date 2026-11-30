import { describe, it, expect } from 'vitest';
import type { IndicatorConfig } from '@tradecanvas/commons';
import { defineScript, type Script } from '../defineScript.js';
import { ScriptRun } from '../ScriptRun.js';
import { scriptIndicator } from '../scriptIndicator.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import { scriptWorkerIndicator, type ScriptWorkerLike } from '../worker/scriptWorkerIndicator.js';
import type { PatchResponse, ScriptWorkerRequest, ScriptWorkerResponse } from '../worker/messages.js';

const BARS = Array.from({ length: 3 }, (_, i) => ({ time: i * 60_000, open: 1, high: 2, low: 0, close: 1, volume: 1 }));

const ZONES = ['UTC', 'Asia/Tokyo', 'America/New_York'];
const tells = defineScript({
  id: 'tells',
  name: 'Tells',
  setup({ plot, chart }) {
    const interval = plot('interval');
    const zone = plot('zone');
    return () => {
      interval.set(chart.interval === null ? -1 : Number.parseInt(chart.interval, 10));
      zone.set(ZONES.indexOf(chart.timeZone));
    };
  },
});
const inSetup = defineScript({ id: 'inSetup', name: 'In setup', setup: ({ plot, chart }) => { const p = plot('x'); const n = chart.interval === '5m' ? 5 : 0; return () => void p.set(n); } });
const config = (more: Partial<IndicatorConfig> = {}): IndicatorConfig => ({ id: 'tells', instanceId: 'a', params: {}, ...more } as IndicatorConfig);
const lastOf = (values: ArrayLike<number>) => values[2];

describe('the chart a script runs on', () => {
  it('is UTC with no interval unless told, as a run\'s options say', () => {
    const run = new ScriptRun(tells);
    run.load(BARS);
    expect(run.output.plots.map((p) => lastOf(p.values))).toEqual([-1, 0]);
    const told = new ScriptRun(tells, {}, { interval: '15m', exchangeTimeZone: 'Asia/Tokyo' });
    told.load(BARS);
    expect(told.output.plots.map((p) => lastOf(p.values))).toEqual([15, 1]);
  });

  it('cannot be changed by the script', () => {
    expect(() => new ScriptRun(defineScript({ id: 'w', name: 'W', setup: ({ chart }) => { (chart as { interval: string }).interval = 'x'; return () => {}; } }) as unknown as Script)).toThrow();
  });

  it('is the chart\'s own in an indicator, on this thread and in a worker', () => {
    const own = scriptIndicator(tells).calculate(BARS, config({ interval: '30m', exchangeTimeZone: 'America/New_York' }));
    expect(own.series![2]).toMatchObject({ p0: 30, p1: 2 });
    const sent: ScriptWorkerRequest[] = [];
    const worker: ScriptWorkerLike = { postMessage: (m) => void sent.push(m as ScriptWorkerRequest), addEventListener: () => {}, terminate: () => {} };
    const plugin = scriptWorkerIndicator(tells, { spawn: () => worker });
    plugin.calculate(BARS, config({ interval: '30m', exchangeTimeZone: 'America/New_York' }));
    const posted: ScriptWorkerResponse[] = [];
    createScriptHandler([tells as unknown as Script], (m) => void posted.push(m))(sent[0]);
    expect((posted[0] as PatchResponse).points[2]).toMatchObject({ p0: 30, p1: 2 });
  });

  it('is loaded again by a worker when the interval changes on the same bars', () => {
    const sent: ScriptWorkerRequest[] = [];
    const worker: ScriptWorkerLike = { postMessage: (m) => void sent.push(m as ScriptWorkerRequest), addEventListener: () => {}, terminate: () => {} };
    const plugin = scriptWorkerIndicator(inSetup, { spawn: () => worker });
    const c = config({ id: 'inSetup', interval: '5m' });
    plugin.calculate(BARS, c);
    plugin.calculate(BARS, c);
    c.interval = '15m';
    plugin.calculate(BARS, c);
    expect(sent.filter((m) => m.type === 'load')).toHaveLength(2);
  });

  it('is made again, not resumed, by an indicator whose interval changed', () => {
    const plugin = scriptIndicator(inSetup);
    const c = config({ id: 'inSetup', interval: '1h' });
    const prev = plugin.calculate(BARS, c);
    c.interval = '5m';
    expect(plugin.update!(BARS, c, prev, 2)).toBeNull();
  });

  it('leaves alone a script that reads no interval when it changes', () => {
    const plain = defineScript({ id: 'plain', name: 'Plain', setup: ({ plot }) => { const p = plot('x'); return (bar) => void p.set(bar.close); } });
    const plugin = scriptIndicator(plain);
    const c = config({ id: 'plain', interval: '1h' });
    const prev = plugin.calculate(BARS, c);
    c.interval = '5m';
    expect(plugin.update!(BARS, c, prev, 2)).toBe(prev);
    const sent: ScriptWorkerRequest[] = [];
    const worker: ScriptWorkerLike = { postMessage: (m) => void sent.push(m as ScriptWorkerRequest), addEventListener: () => {}, terminate: () => {} };
    const inWorker = scriptWorkerIndicator(plain, { spawn: () => worker });
    const w = config({ id: 'plain', interval: '1h' });
    inWorker.calculate(BARS, w);
    w.interval = '5m';
    inWorker.calculate(BARS, w);
    expect(sent.filter((m) => m.type === 'load')).toHaveLength(1);
  });

  it('is said to be read by a script that reads the interval in its setup alone', () => {
    expect(scriptIndicator(inSetup).descriptor.readsInterval).toBe(true);
    expect(scriptIndicator(defineScript({ id: 'n', name: 'N', setup: () => () => {} })).descriptor.readsInterval).toBeUndefined();
  });
});
