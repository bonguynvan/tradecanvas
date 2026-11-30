// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DataAdapter, DataSeries, IndicatorOutput, OHLCBar } from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const START = Date.UTC(2026, 0, 1);
/** Thirty bars up a point each: a brick of four every four bars. */
const WALK: OHLCBar[] = Array.from({ length: 30 }, (_, i) => ({ time: START + i * 60_000, open: 100 + i, high: 101 + i, low: 99 + i, close: 100.5 + i, volume: 1 }));

/** Says how many bars it was computed on, and on which. */
class Probe extends IndicatorBase {
  lengths: number[] = [];
  readonly descriptor = { id: 'probe', name: 'Probe', placement: 'overlay' as const, defaultConfig: {} };
  calculate(data: DataSeries): IndicatorOutput {
    this.lengths.push(data.length);
    const out: IndicatorOutput = { values: new IndicatorValueMap(), series: [] };
    data.forEach((bar, i) => this.writePoint(out, data, i, { value: bar.close }));
    return out;
  }
}

/** A feed that sends what it is told to. */
function feed(): { adapter: DataAdapter; bar: (bar: OHLCBar) => void } {
  const listeners = new Map<string, ((payload: unknown) => void)[]>();
  const adapter = {
    name: 'fake',
    connect: () => {},
    disconnect: () => {},
    getConnectionState: () => 'connected',
    fetchHistory: () => Promise.resolve(WALK.map((bar) => ({ ...bar }))),
    on: (type: string, handler: (payload: unknown) => void) => void listeners.set(type, [...(listeners.get(type) ?? []), handler]),
    off: () => {},
    dispose: () => {},
  } as unknown as DataAdapter;
  return { adapter, bar: (bar) => listeners.get('bar')?.forEach((handler) => handler({ data: { bar, closed: false } })) };
}

let host: HTMLDivElement;
let chart: Chart;
let probe: Probe;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { chartType: 'renko', chartTypeOptions: { renko: { boxSize: 4 } } });
  probe = new Probe();
  chart.registerIndicator(probe);
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The bricks' closes a chart that only loaded those bars computes the probe on. */
function closesOf(bars: OHLCBar[]): number[] {
  const at = sizedHost();
  const fresh = new Chart(at, { chartType: 'renko', chartTypeOptions: { renko: { boxSize: 4 } } });
  fresh.registerIndicator(new Probe());
  fresh.setData(bars.map((bar) => ({ ...bar })));
  const id = fresh.addIndicator('probe')!;
  const closes = read(fresh, id);
  fresh.destroy();
  at.remove();
  return closes;
}
const read = (of: Chart, id: string): number[] => of.getIndicatorOutput(id)!.series!.map((point) => point!.value!);

describe('Indicators on a Renko chart stay on the bricks', () => {
  it('when the exchange’s zone or its trading day moves', () => {
    chart.setData(WALK);
    const id = chart.addIndicator('probe')!;
    const before = read(chart, id);
    expect(before.length).toBeLessThan(WALK.length);
    chart.setSymbolInfo({ symbol: 'BHP', timeZone: 'Australia/Sydney' });
    expect(read(chart, id)).toEqual(before);
    chart.setMarket({ type: 'stock', timeZone: 'Asia/Tokyo' });
    chart.setSymbolInfo({ symbol: 'ES', timeZone: 'America/Chicago', sessions: [{ start: '17:00', end: '16:00' }] });
    expect(read(chart, id)).toEqual(before);
    expect(probe.lengths.length).toBeGreaterThan(1);
    expect(new Set(probe.lengths)).toEqual(new Set([before.length]));
  });

  it('when a loaded bar is corrected, before the next frame too', () => {
    chart.setData(WALK);
    const id = chart.addIndicator('probe')!;
    read(chart, id);
    for (const [i, close] of [[29, 150], [12, 60]]) {
      const bar = { ...WALK[i], close, high: Math.max(WALK[i].high, close), low: Math.min(WALK[i].low, close) };
      expect(chart.updateBar(bar)).toBe(true);
      expect(probe.lengths).not.toContain(WALK.length);
    }
    const now = chart.getData().map((bar) => ({ ...bar }));
    expect(read(chart, id)).toEqual(closesOf(now));
    expect(probe.lengths).not.toContain(WALK.length);
  });

  it('as a stream’s bars come, before the next frame too, and once for all that came since', async () => {
    const { adapter, bar } = feed();
    await chart.connect({ adapter, symbol: 'AAA', timeframe: '1m', historyLimit: 100 });
    const id = chart.addIndicator('probe')!;
    expect(read(chart, id)).toEqual(closesOf(WALK));
    const runs = probe.lengths.length;
    const last = { ...WALK[29], time: WALK[29].time + 60_000, open: 130, high: 151, low: 129 };
    for (const close of [131, 150, 140]) bar({ ...last, close });
    expect(chart.getData()).toHaveLength(31);
    expect(read(chart, id)).toEqual(closesOf(chart.getData()));
    expect(probe.lengths.length - runs).toBe(1);
    expect(probe.lengths).not.toContain(31);
    bar({ ...last, close: 170, high: 170 });
    expect(read(chart, id)).toEqual(closesOf(chart.getData()));
    expect(probe.lengths.length - runs).toBe(2);
    // Read already, the frame has nothing left to compute.
    chart.setSymbolInfo({ symbol: 'AAA' });
    expect(probe.lengths.length - runs).toBe(2);
    // A tick and a new zone before the same read.
    bar({ ...last, close: 190, high: 190 });
    chart.setMarket({ type: 'stock', timeZone: 'Asia/Tokyo' });
    expect(read(chart, id)).toEqual(closesOf(chart.getData()));
    // Candles again: each bar has its value.
    bar({ ...last, close: 200, high: 200 });
    chart.setChartType('candlestick');
    expect(read(chart, id)).toEqual(chart.getData().map((b) => b.close));
    bar({ ...last, close: 201, high: 201 });
    expect(read(chart, id).at(-1)).toBe(201);
    chart.setChartType('renko');
    bar({ ...last, close: 210, high: 210 });
    expect(read(chart, id)).toEqual(closesOf(chart.getData()));
  });
});
