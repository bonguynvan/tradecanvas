// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import type { Chart as ChartClass } from '../Chart.js';

// The modules made afresh, as on a page that has just loaded: no indicator's code loaded by a
// test before. In 3.x a chart has every built-in's code at once, so a value is read as an
// indicator is added; loading it the first time one is added waits for 4.0, where
// `whenIndicatorsReady` is what to await before a read.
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

describe('a built-in indicator’s values on the first chart of a page', () => {
  it('are there as it is added', () => {
    const chart = make();
    const id = chart.addIndicator('rsi', { period: 14 })!;
    expect(chart.getIndicatorOutput(id)?.pending).toBeUndefined();
    expect(last(chart, id)).toBeGreaterThan(0);
    expect(last(chart, id)).toBeLessThan(100);
  });

  it('are there as a layout is loaded', () => {
    const saved = make();
    saved.addIndicator('ema', { period: 9 });
    saved.addIndicator('macd');
    const state = saved.saveState()!;
    const restored = make();
    restored.loadState(state);
    expect(restored.getActiveIndicators()).toHaveLength(2);
    for (const { instanceId } of restored.getActiveIndicators()) {
      expect(restored.getIndicatorOutput(instanceId)?.series?.at(-1)).toBeTruthy();
    }
  });

  it('need nothing awaited: whenIndicatorsReady and preloadIndicators resolve', async () => {
    const chart = make();
    chart.addIndicator('atr', { period: 14 });
    await expect(chart.whenIndicatorsReady()).resolves.toBeUndefined();
    await expect(Chart.preloadIndicators()).resolves.toBeUndefined();
    expect(Chart.indicators().map((d) => d.id)).toContain('atr');
  });
});
