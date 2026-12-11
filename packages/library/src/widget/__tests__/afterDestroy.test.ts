// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import type { DataAdapter, DataAdapterConfig, OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../../Chart.js';
import { ChartWidget } from '../ChartWidget.js';
import { ChartWidgetGrid } from '../ChartWidgetGrid.js';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';

const MINUTE = 60_000;
const T0 = Date.UTC(2026, 0, 5);
const bars = (n: number): OHLCBar[] => Array.from({ length: n }, (_, i) => ({ time: T0 + i * MINUTE, open: 100, high: 101, low: 99, close: 100, volume: 10 }));
const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

/** An adapter that counts its open connections and listeners. */
function countingAdapter() {
  const listeners = new Set<unknown>();
  const counts = { connections: 0, connects: [] as string[] };
  const adapter = {
    name: 'counting',
    connect(config: DataAdapterConfig) {
      counts.connections++;
      counts.connects.push(config.symbol);
    },
    disconnect() {
      counts.connections--;
    },
    getConnectionState: () => 'connected' as const,
    fetchHistory: async () => bars(20),
    on: (_event: string, listener: unknown) => void listeners.add(listener),
    off: (_event: string, listener: unknown) => void listeners.delete(listener),
  };
  return { adapter: adapter as unknown as DataAdapter, counts, listeners };
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('after destroy()', () => {
  it('a grid given a layout builds no charts', () => {
    installChartStubs();
    const grid = new ChartWidgetGrid(sizedHost(), { layout: '1', widget: { symbol: 'AAA', watchlist: false } });
    grid.destroy();
    const nodes = document.body.querySelectorAll('*').length;
    grid.setLayout('2x2');
    grid.setActive(1);
    grid.setTheme('light');
    grid.setUI('terminal');
    grid.setSync({ crosshair: true });
    grid.setFeatures({ drawings: false });
    expect(grid.getWidgets()).toHaveLength(0);
    expect(document.body.querySelectorAll('*').length).toBe(nodes);
  });

  it('a widget switched to another symbol opens no connection', async () => {
    installChartStubs();
    const { adapter, counts, listeners } = countingAdapter();
    const widget = new ChartWidget(sizedHost(), { symbol: 'AAA', watchlist: false, adapter });
    await settle();
    widget.destroy();
    await widget.setSymbol('BBB');
    await widget.setTimeframe('5m');
    await settle();
    expect(counts.connects).not.toContain('BBB');
    expect(counts.connections).toBe(0);
    expect(listeners.size).toBe(0);
  });

  it('a chart connects to nothing', async () => {
    installChartStubs();
    const { adapter, counts } = countingAdapter();
    const chart = new Chart(sizedHost(), {});
    chart.destroy();
    await chart.connect({ adapter, symbol: 'AAA', timeframe: '1m' });
    await settle();
    expect(counts.connects).toEqual([]);
  });

  it('a chart connects to no broker', () => {
    installChartStubs();
    const connect = vi.fn();
    const broker = { connect, disconnect: vi.fn(), on: vi.fn(), off: vi.fn() };
    const chart = new Chart(sizedHost(), { features: { trading: true } });
    chart.destroy();
    chart.connectExecution(broker as unknown as Parameters<Chart['connectExecution']>[0]);
    expect(connect).not.toHaveBeenCalled();
  });

  it('a widget with no container leaves no stylesheet behind', () => {
    installChartStubs();
    const before = document.head.querySelectorAll('style').length;
    expect(() => new ChartWidget(null as unknown as HTMLElement, { watchlist: false })).toThrow();
    expect(document.head.querySelectorAll('style').length).toBe(before);
  });
});
