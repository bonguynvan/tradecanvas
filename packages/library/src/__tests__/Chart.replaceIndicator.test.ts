// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { IndicatorConfig, IndicatorDescriptor, IndicatorPlugin, IndicatorPluginHost, IndicatorSettingsChangePayload, OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const MINUTE = 60_000;
const BARS: OHLCBar[] = Array.from({ length: 40 }, (_, i) => ({ time: i * MINUTE, open: 100, high: 101, low: 99, close: 100 + i, volume: 5 }));

let host: HTMLDivElement;
let chart: Chart;
let changes: IndicatorSettingsChangePayload[];

beforeEach(() => {
  installChartStubs();
  host = sizedHost(800, 600);
  chart = new Chart(host, { chartType: 'candlestick' });
  chart.setData(BARS);
  changes = [];
  chart.on('indicatorChange', (event) => changes.push(event.payload as IndicatorSettingsChangePayload));
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.unstubAllGlobals();
});

interface Late { late: boolean; hosts: IndicatorPluginHost[]; configs: IndicatorConfig[] }

/** One version of an indicator of id 'mine', each line the close times `factor`. */
function version(factor: number, placement: 'overlay' | 'panel', titles: string[] = ['Line'], more: Partial<IndicatorDescriptor> = {}): IndicatorPlugin & Late {
  const state: Late = { late: false, hosts: [], configs: [] };
  return Object.assign(state, {
    descriptor: {
      id: 'mine', name: `Mine ${factor}`, placement, defaultConfig: { length: 9 },
      plots: titles.map((title, i) => ({ key: `p${i}`, title, color: i })), ...more,
    },
    calculate: (data: readonly OHLCBar[], config: IndicatorConfig) => {
      state.configs.push(config);
      if (state.late) return { values: new Map(), series: data.map(() => null), pending: true };
      return { values: new Map(), series: data.map((bar) => Object.fromEntries(titles.map((_, i) => [`p${i}`, bar.close * factor]))) };
    },
    render: () => {},
    connect: (h: IndicatorPluginHost) => void state.hosts.push(h),
  });
}

const addMine = (plugin: IndicatorPlugin, params: Record<string, number> = {}) => {
  chart.registerIndicator(plugin);
  return chart.addIndicator('mine', params)!;
};
const last = (id: string, key = 'p0') => chart.getIndicatorOutput(id)!.series!.at(-1)?.[key];
const panes = () => chart.getIndicatorPanes().map((pane) => pane.instanceId);
const paramsOf = (id: string) => chart.getActiveIndicators().find((a) => a.instanceId === id)!.params;
const setupOf = (id: string) => chart.getIndicatorSetup().find((ind) => ind.instanceId === id)!;

describe('Chart.replaceIndicator', () => {
  it('replaces each instance in place, its pane, size, order and style as they were, and says so', () => {
    const id = addMine(version(1, 'panel'), { length: 20 });
    const rsi = chart.addIndicator('rsi')!;
    chart.setPanelSize(id, 140);
    chart.movePane(id, 1);
    chart.updateIndicatorStyle(id, { colors: ['#abcdef'] });
    const before = setupOf(id);
    const order = panes();
    changes.length = 0;
    const second = version(2, 'panel');
    expect(chart.replaceIndicator(second)).toEqual([id]);
    expect(last(id)).toBe(278);
    expect(setupOf(id)).toEqual(before);
    expect(panes()).toEqual(order);
    expect(order).toContain(rsi);
    expect(changes).toEqual([{ instanceId: id, change: 'plugin' }]);
    expect(chart.plugins.list().some((plugin) => plugin.kind === 'indicator' && plugin.plugin === second)).toBe(true);
  });

  it('is no undo step, and an older step is put back on the new plugin', () => {
    const id = addMine(version(1, 'panel', ['Line'], { defaultConfig: { length: 9, gone: 1 } }));
    chart.updateIndicator(id, { length: 20, gone: 5 });
    chart.replaceIndicator(version(2, 'panel', ['Line'], { defaultConfig: { length: 9, fresh: 3 } }));
    expect(paramsOf(id)).toEqual({ length: 20, fresh: 3 });
    chart.undo();
    expect(paramsOf(id)).toEqual({ length: 9, fresh: 3 });
    expect(last(id)).toBe(278);
    chart.redo();
    expect(paramsOf(id)).toEqual({ length: 20, fresh: 3 });
    expect(chart.getActiveIndicators()).toHaveLength(1);
  });

  it('is no part of the step of an edit open meanwhile', () => {
    const id = addMine(version(1, 'panel', ['Line'], { defaultConfig: { length: 9, gone: 1 } }));
    const added = chart.getIndicatorSetup().length;
    chart.beginIndicatorEdit(id);
    chart.updateIndicator(id, { length: 20 });
    chart.replaceIndicator(version(2, 'overlay', ['Line'], { defaultConfig: { length: 9, fresh: 3 } }));
    chart.endIndicatorEdit();
    expect(paramsOf(id)).toEqual({ length: 20, fresh: 3 });
    // One step, the edit's own: its input.
    chart.undo();
    expect(paramsOf(id)).toEqual({ length: 9, fresh: 3 });
    chart.redo();
    expect(paramsOf(id)).toEqual({ length: 20, fresh: 3 });
    chart.undo();
    chart.undo();
    expect(chart.getIndicatorSetup()).toHaveLength(added - 1);
  });

  it('leaves an edit one step while answers of a late one come', () => {
    const first = version(1, 'overlay', ['Line'], { defaultConfig: { length: 9, mult: 1 } });
    const id = addMine(first);
    chart.beginIndicatorEdit(id);
    chart.updateIndicator(id, { length: 20 });
    first.hosts[0].recompute(first.configs.at(-1)!);
    chart.updateIndicator(id, { mult: 2 });
    first.hosts[0].recompute(first.configs.at(-1)!);
    chart.endIndicatorEdit();
    chart.undo();
    expect(paramsOf(id)).toEqual({ length: 9, mult: 1 });
  });

  it('leaves no step for an edit that changed nothing but for the replacing', () => {
    const id = addMine(version(1, 'panel'));
    chart.beginIndicatorEdit(id);
    chart.replaceIndicator(version(2, 'overlay', ['Line'], { defaultConfig: { other: 1 } }));
    chart.endIndicatorEdit();
    chart.undo();
    expect(chart.getActiveIndicators()).toHaveLength(0);
  });

  it('takes nothing once the chart is gone', () => {
    addMine(version(1, 'overlay'));
    chart.destroy();
    const second = version(2, 'overlay');
    expect(chart.replaceIndicator(second)).toEqual([]);
    expect(second.hosts).toEqual([]);
  });

  it('draws the old till a late one has its output, then draws that', async () => {
    const id = addMine(version(1, 'overlay'));
    const second = version(2, 'panel');
    second.late = true;
    expect(chart.replaceIndicator(second)).toEqual([id]);
    expect(changes).toEqual([]);
    expect(last(id)).toBe(139);
    expect(panes()).toEqual([]);
    second.late = false;
    second.hosts[0].recompute(second.configs.at(-1)!);
    expect(last(id)).toBe(278);
    expect(panes()).toEqual([id]);
    expect(changes).toContainEqual({ instanceId: id, change: 'plugin' });
  });

  it('moves one that now draws on the prices out of its pane, and another takes the pane over', () => {
    const id = addMine(version(1, 'panel'));
    const reader = chart.addIndicator('sma', { period: 1, source: `ind:${id}:p0` })!;
    const guest = chart.addIndicator('rsi', {}, 'bottom', { pane: id })!;
    expect(panes()).toEqual([id]);
    chart.replaceIndicator(version(2, 'overlay'));
    expect(panes()).toEqual([guest]);
    // The one that reads its line comes to the prices with it.
    expect(setupOf(reader).pane).toBeUndefined();
    expect(last(reader, 'value')).toBe(278);
    expect(changes).toContainEqual({ instanceId: id, change: 'pane' });
    expect(changes).toContainEqual({ instanceId: reader, change: 'pane' });
  });

  it('takes its pane away when nothing else is drawn there', () => {
    const id = addMine(version(1, 'panel'));
    chart.replaceIndicator(version(2, 'overlay'));
    expect(panes()).toEqual([]);
    expect(setupOf(id).position).toBeUndefined();
  });

  it('gives one that now draws in a pane a pane, off the left scale, its readers with it', () => {
    const id = addMine(version(1, 'overlay'));
    chart.setIndicatorScale(id, 'left');
    const reader = chart.addIndicator('sma', { period: 1, source: `ind:${id}:p0` })!;
    const other = chart.addIndicator('ema', {})!;
    chart.replaceIndicator(version(2, 'panel'));
    expect(panes()).toEqual([id]);
    expect(setupOf(reader).pane).toBe(id);
    expect(setupOf(other).pane).toBeUndefined();
    expect(setupOf(id).scale).toBeUndefined();
    expect(chart.getIndicatorScale(id)).toBe('right');
  });

  it('gives one drawn in another’s pane its own place again when that changes', () => {
    const rsi = chart.addIndicator('rsi')!;
    chart.registerIndicator(version(1, 'panel'));
    const id = chart.addIndicator('mine', {}, 'bottom', { pane: rsi })!;
    chart.replaceIndicator(version(2, 'panel'));
    expect(setupOf(id).pane).toBe(rsi);
    chart.replaceIndicator(version(3, 'overlay'));
    expect(setupOf(id).pane).toBeUndefined();
    expect(panes()).toEqual([rsi]);
  });

  it('follows a line by its name in the alerts on it, and says which lines are gone', () => {
    const id = addMine(version(1, 'panel', ['Fast', 'Slow', 'Old']));
    chart.addAlert(200, 'crossingUp', 'slow', `${id}:p1`);
    chart.addAlert(200, 'crossingUp', 'old', `${id}:p2`);
    chart.replaceIndicator(version(2, 'panel', ['Slow', 'Fast']));
    expect(chart.getAlerts().map((alert) => [alert.message, alert.channel])).toEqual([['slow', `${id}:p0`], ['old', `${id}:p2`]]);
    expect(changes).toContainEqual({ instanceId: id, change: 'plugin', lostLines: ['p2'] });
  });

  it('sets off no alert as a line becomes another, and does on what it does next', () => {
    const fired: string[] = [];
    chart.on('alertTriggered', (event) => fired.push(event.payload.message ?? ''));
    const id = addMine(version(1, 'overlay'));
    chart.addAlert(200, 'crossingUp', 'up', `${id}:p0`);
    const tick = (close: number) => chart.updateLastBar({ ...BARS[39], close });
    tick(140);
    tick(141);
    chart.replaceIndicator(version(2, 'overlay'));
    tick(142);
    expect(fired).toEqual([]);
    tick(90);
    tick(120);
    expect(fired).toEqual(['up']);
  });

  it('goes back to the plugin there was while another waits', () => {
    const first = version(1, 'overlay');
    const id = addMine(first);
    const second = version(2, 'overlay');
    second.late = true;
    chart.replaceIndicator(second);
    expect(chart.replaceIndicator(first)).toEqual([]);
    second.late = false;
    second.hosts[0].recompute(second.configs.at(-1)!);
    expect(last(id)).toBe(139);
    expect(changes).toEqual([]);
  });

  it('only registers an indicator none is drawn of', () => {
    expect(chart.replaceIndicator(version(1, 'overlay'))).toEqual([]);
    expect(changes).toEqual([]);
    expect(chart.addIndicator('mine')).not.toBeNull();
  });

  it('answers nothing for an output that lands after the chart is gone', () => {
    addMine(version(1, 'overlay'));
    const second = version(2, 'overlay');
    second.late = true;
    chart.replaceIndicator(second);
    chart.destroy();
    second.late = false;
    expect(() => second.hosts[0].recompute(second.configs.at(-1)!)).not.toThrow();
  });
});
