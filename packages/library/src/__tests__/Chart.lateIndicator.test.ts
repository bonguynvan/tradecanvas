// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { IndicatorConfig, IndicatorPlugin, IndicatorPluginHost, OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { defineIndicator } from '../index.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const MINUTE = 60_000;
const bars = (n: number): OHLCBar[] =>
  Array.from({ length: n }, (_, i) => ({ time: i * MINUTE, open: 100, high: 101, low: 99, close: 100 + i, volume: 5 }));

let host: HTMLDivElement;
let chart: Chart;

beforeEach(() => {
  installChartStubs();
  host = sizedHost(800, 500);
  chart = new Chart(host, { chartType: 'candlestick' });
  chart.setData(bars(40));
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.unstubAllGlobals();
});

/** An indicator whose value comes later: none until `answer` is set, as a worker's reply would. */
function lateIndicator() {
  const state = { answer: Number.NaN, hosts: [] as IndicatorPluginHost[], configs: [] as IndicatorConfig[], gone: 0 };
  const base = defineIndicator({
    id: 'late',
    name: 'Late',
    calculate: ({ bars: b }) => ({ value: b.close.map(() => state.answer) }),
  });
  const plugin: IndicatorPlugin = {
    ...base,
    descriptor: base.descriptor,
    calculate: (data, config) => {
      state.configs.push(config);
      return base.calculate(data, config);
    },
    render: base.render.bind(base),
    connect: (h) => {
      state.hosts.push(h);
      return () => {
        state.gone++;
      };
    },
  };
  return { plugin, state };
}

describe('Chart: an indicator whose output comes later', () => {
  it('computes it again, and draws it, when the plugin says its output is in', () => {
    const { plugin, state } = lateIndicator();
    chart.registerIndicator(plugin);
    const id = chart.addIndicator('late')!;
    expect(chart.getIndicatorOutput(id)!.series!.at(-1)?.value).toBeUndefined();
    state.answer = 42;
    state.hosts[0].recompute(state.configs.at(-1)!);
    expect(chart.getIndicatorOutput(id)!.series!.at(-1)?.value).toBe(42);
  });

  it('lets the plugin go when the chart is destroyed', () => {
    const { plugin, state } = lateIndicator();
    chart.registerIndicator(plugin);
    chart.addIndicator('late');
    chart.destroy();
    expect(state.gone).toBe(1);
    // A reply that comes after is passed over.
    expect(() => state.hosts[0].recompute(state.configs.at(-1)!)).not.toThrow();
  });
});
