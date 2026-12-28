// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { FillEvent, OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2025, 0, 1);
const hourly = (n: number): OHLCBar[] =>
  Array.from({ length: n }, (_, i) => ({ time: T0 + i * HOUR, open: 100, high: 102, low: 98, close: 100, volume: 1 }));
const fill = (over: Partial<FillEvent> = {}): FillEvent => ({ orderId: 'o1', side: 'buy', price: 100, quantity: 1, time: T0 + 10 * HOUR, ...over });

let host: HTMLDivElement;
let chart: Chart;
let told: FillEvent[];

beforeEach(() => {
  installChartStubs();
  host = sizedHost(800, 500);
  chart = new Chart(host, { chartType: 'candlestick', features: { trading: true } });
  chart.setData(hourly(50));
  told = [];
  chart.on('executionFill', (e) => told.push(e.payload));
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// A fill read again from the broker's history, after its stream told of it, was a second fill.
describe('Chart: a fill told twice', () => {
  it('is one fill where it names its id: kept, told, logged and counted once', () => {
    chart.addFill(fill({ id: 'f1', pnl: 4 }));
    chart.addFill(fill({ id: 'f1', pnl: 4 }));
    expect(chart.getFills()).toHaveLength(1);
    expect(told).toHaveLength(1);
    expect(chart.getActivityLog().filter((entry) => entry.kind === 'filled')).toHaveLength(1);
    expect(chart.getRealisedPnl()).toBe(4);
  });

  it('is two fills where it names none, as it always was', () => {
    chart.addFill(fill({ pnl: 4 }));
    chart.addFill(fill({ pnl: 4 }));
    expect(chart.getFills()).toHaveLength(2);
    expect(told).toHaveLength(2);
    expect(chart.getRealisedPnl()).toBe(8);
  });

  it('comes again after the fills are cleared', () => {
    chart.addFill(fill({ id: 'f1' }));
    chart.clearFills();
    chart.addFill(fill({ id: 'f1' }));
    expect(chart.getFills()).toHaveLength(1);
    expect(told).toHaveLength(2);
  });
});

describe('Chart: a fill that restates a position', () => {
  it('is kept and told with its reason, and logged with it', () => {
    chart.addFill(fill({ id: 'r1', side: 'sell', reason: 'adjustment' }));
    chart.addFill(fill({ id: 'r2', side: 'buy', price: 50, quantity: 2, reason: 'adjustment' }));
    expect(chart.getFills().map((f) => f.reason)).toEqual(['adjustment', 'adjustment']);
    expect(told.map((f) => f.id)).toEqual(['r1', 'r2']);
    expect(chart.getActivityLog().map((entry) => entry.reason)).toEqual(['adjustment', 'adjustment']);
  });
});
