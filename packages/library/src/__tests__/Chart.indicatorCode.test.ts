// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import type { Chart as ChartClass } from '../Chart.js';

// The other tests have every built-in's code in up front (vitest.setup.ts). These see it as a
// page does: the modules made afresh, no indicator's code loaded till one is added.
let Chart: typeof ChartClass;
let installChartStubs: () => void;
let sizedHost: () => HTMLDivElement;

beforeAll(async () => {
  vi.resetModules();
  ({ Chart } = await import('../Chart.js'));
  ({ installChartStubs, sizedHost } = await import('./chartTestEnv.js'));
});

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 0, 5);
const BARS: OHLCBar[] = Array.from({ length: 80 }, (_, i) => {
  const close = 100 + Math.sin(i / 5) * 6 + i * 0.2;
  return { time: T0 + i * HOUR, open: close, high: close + 1, low: close - 1, close, volume: 10 + i };
});

let host: HTMLDivElement;
const charts: ChartClass[] = [];
const make = () => {
  const chart = new Chart(host, {});
  chart.setData(BARS);
  charts.push(chart);
  return chart;
};
const last = (chart: ChartClass, id: string) => chart.getIndicatorOutput(id)?.series?.at(-1)?.value;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
});

afterEach(() => {
  for (const chart of charts.splice(0)) chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// These run in order: the first ones see the code before any test loaded it.
describe('a built-in indicator’s code, loaded when first added', () => {
  it('is listed, added and named at once, its values coming once the code is in', async () => {
    const chart = make();
    expect(Chart.indicators().map((d) => d.id)).toContain('rsi');
    const id = chart.addIndicator('rsi', { period: 14 })!;
    expect(chart.getActiveIndicators().map((i) => [i.instanceId, i.descriptor.id])).toEqual([[id, 'rsi']]);
    expect(chart.getIndicatorOutput(id)?.pending).toBe(true);
    await chart.whenIndicatorsReady();
    expect(chart.getIndicatorOutput(id)?.pending).toBeUndefined();
    expect(last(chart, id)).toBeGreaterThan(0);
    expect(last(chart, id)).toBeLessThan(100);
  });

  it('gives a layout’s indicators, restored, their values once their code is in', async () => {
    const saved = make();
    const ema = saved.addIndicator('ema', { period: 9 })!;
    const macd = saved.addIndicator('macd')!;
    await saved.whenIndicatorsReady();
    const state = saved.saveState()!;
    const before = [last(saved, ema), saved.getIndicatorOutput(macd)?.series?.at(-1)];

    const restored = make();
    restored.loadState(state);
    await restored.whenIndicatorsReady();
    const ids = restored.getActiveIndicators().map((i) => i.instanceId);
    expect(ids).toHaveLength(2);
    expect(ids.map((id) => restored.getIndicatorOutput(id)?.series?.at(-1))).toEqual([{ value: before[0] }, before[1]]);
  });

  it('resolves at once with nothing to wait for', async () => {
    const chart = make();
    await expect(chart.whenIndicatorsReady()).resolves.toBeUndefined();
  });

  it('is in at once after a preload, for a chart made before it as for one made after', async () => {
    const before = make();
    await Chart.preloadIndicators(['atr']);
    for (const chart of [before, make()]) {
      const id = chart.addIndicator('atr', { period: 14 })!;
      expect(chart.getIndicatorOutput(id)?.pending).toBeUndefined();
      expect(last(chart, id)).toBeGreaterThan(0);
    }
  });
});
