// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DataAdapter, DataSeries, IndicatorConfig, IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const BARS: OHLCBar[] = Array.from({ length: 5 }, (_, i) => ({ time: Date.UTC(2026, 0, 1) + i * 60_000, open: 1, high: 2, low: 0, close: 1, volume: 1 }));

/** An indicator of the host's that says the interval it was computed for. */
class Probe extends IndicatorBase {
  seen: (string | undefined)[] = [];
  lengths: number[] = [];
  readonly descriptor = { id: 'probe', name: 'Probe', placement: 'panel' as const, defaultConfig: {}, readsExchangeTimeZone: false, readsInterval: true };
  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    this.seen.push(config.interval);
    this.lengths.push(data.length);
    return { values: new IndicatorValueMap(), series: data.map(() => ({ value: 1 })) };
  }
}

let host: HTMLDivElement;
let chart: Chart;
let probe: Probe;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { chartType: 'candlestick' });
  probe = new Probe();
  chart.registerIndicator(probe);
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Chart tells indicators its interval', () => {
  it('said before or after the bars, and says their values moved', async () => {
    chart.setDataTimeframe('5m');
    chart.setData(BARS);
    const id = chart.addIndicator('probe')!;
    chart.getIndicatorOutput(id);
    expect(probe.seen.at(-1)).toBe('5m');
    const updates: number[] = [];
    chart.on('indicatorUpdate', (e) => updates.push((e.payload as { from: number }).from));
    chart.setDataTimeframe('15m');
    chart.getIndicatorOutput(id);
    expect(probe.seen.at(-1)).toBe('15m');
    await Promise.resolve();
    expect(updates).toEqual([0]);
    const runs = probe.seen.length;
    chart.setDataTimeframe('15m');
    chart.getIndicatorOutput(id);
    expect(probe.seen).toHaveLength(runs);
    chart.setDataTimeframe(null);
    chart.getIndicatorOutput(id);
    expect(probe.seen.at(-1)).toBeUndefined();
  });

  it('on the bricks a Renko chart draws, as they were computed before', () => {
    const walk = Array.from({ length: 30 }, (_, i) => ({ ...BARS[0], time: BARS[0].time + i * 60_000, open: 100 + i, high: 101 + i, low: 99 + i, close: 100.5 + i }));
    chart.destroy();
    chart = new Chart(host, { chartType: 'renko', chartTypeOptions: { renko: { boxSize: 4 } } });
    chart.registerIndicator(probe);
    chart.setData(walk);
    const id = chart.addIndicator('probe')!;
    chart.getIndicatorOutput(id);
    const bricks = probe.lengths.at(-1)!;
    expect(bricks).toBeLessThan(walk.length);
    chart.setDataTimeframe('15m');
    expect(chart.getIndicatorOutput(id)!.series).toHaveLength(bricks);
    expect(probe.seen.at(-1)).toBe('15m');
  });

  it('once, on the new bars, when a stream switches: never the old bars with the new interval', async () => {
    let answer: (bars: OHLCBar[]) => void = () => {};
    let asked = 0;
    const more = [...BARS, { ...BARS[0], time: BARS[4].time + 60_000 }];
    const adapter: DataAdapter = {
      name: 'fake',
      connect: () => {},
      disconnect: () => {},
      getConnectionState: () => 'connected',
      fetchHistory: () => (asked++ === 0 ? Promise.resolve(BARS) : new Promise((resolve) => { answer = resolve; })),
      on: () => {},
      off: () => {},
      dispose: () => {},
    };
    await chart.connect({ adapter, symbol: 'AAA', timeframe: '5m', historyLimit: 10 });
    const id = chart.addIndicator('probe')!;
    chart.getIndicatorOutput(id);
    probe.seen.length = probe.lengths.length = 0;
    const switched = chart.switchStream('AAA', '1h');
    await Promise.resolve();
    chart.getIndicatorOutput(id);
    expect(probe.seen).toEqual([]);
    answer(more);
    await switched;
    chart.getIndicatorOutput(id);
    expect([...new Set(probe.seen)]).toEqual(['1h']);
    expect([...new Set(probe.lengths)]).toEqual([more.length]);
  });

  it('and does not save it with a layout', () => {
    chart.setDataTimeframe('5m');
    chart.setData(BARS);
    chart.addIndicator('probe');
    const saved = JSON.parse(chart.saveState()!);
    expect(saved.indicators).toHaveLength(1);
    expect(JSON.stringify(saved.indicators)).not.toContain('"interval"');
  });
});
