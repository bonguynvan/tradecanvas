// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { DataAdapter, OHLCBar } from '@tradecanvas/commons';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';
import { ChartWidget } from '../ChartWidget.js';

const MINUTE = 60_000;
const bars: OHLCBar[] = Array.from({ length: 60 }, (_, i) => ({ time: i * MINUTE, open: 100, high: 101, low: 99, close: 100, volume: 1 }));

const handlers = new Map<string, Set<(e: { type: string; data: unknown; timestamp: number }) => void>>();
const emit = (type: string, data: unknown) => handlers.get(type)?.forEach((h) => h({ type, data, timestamp: Date.now() }));
const feed: DataAdapter = {
  name: 'live',
  connect: () => {},
  disconnect: () => {},
  getConnectionState: () => 'connected',
  resolveSymbol: async (symbol: string) => ({ symbol, pricePrecision: 2 }),
  fetchHistory: () => Promise.resolve(bars),
  on: (type: string, h: (e: { type: string; data: unknown; timestamp: number }) => void) => {
    if (!handlers.has(type)) handlers.set(type, new Set());
    handlers.get(type)!.add(h);
  },
  off: (type: string, h: (e: { type: string; data: unknown; timestamp: number }) => void) => { handlers.get(type)?.delete(h); },
  dispose: () => {},
};

let host: HTMLDivElement;
let widget: ChartWidget;
const dot = () => host.querySelector('.tcw-status-dot')!;
const words = () => host.querySelector('.tcw-status-dot')?.nextElementSibling?.textContent;

beforeEach(async () => {
  localStorage.clear();
  installChartStubs();
  host = sizedHost();
  widget = new ChartWidget(host, { symbol: 'BTC', watchlist: false, timeframe: '1m', adapter: feed });
  await vi.waitFor(() => expect(widget.getChart().getData()).toHaveLength(60));
  emit('connectionChange', 'connected');
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.unstubAllGlobals();
});

describe('the status bar in a replay', () => {
  it('says "Replay" with its own dot, not the live one, and "Live" again once it ends', async () => {
    await vi.waitFor(() => expect(dot().classList.contains('tcw-connected')).toBe(true));
    widget.getChart().replayStart({ startIndex: 30 });
    expect(dot().classList.contains('tcw-connected')).toBe(false);
    expect(dot().classList.contains('tcw-replay')).toBe(true);
    expect(words()).toBe('Replay');
    widget.getChart().replayStop();
    expect(dot().classList.contains('tcw-replay')).toBe(false);
    expect(dot().classList.contains('tcw-connected')).toBe(true);
    expect(words()).toBe('Live');
  });

  it('still says the feed is lost while a replay runs', async () => {
    widget.getChart().replayStart({ startIndex: 30 });
    expect(words()).toBe('Replay');
    emit('connectionChange', 'error');
    // The feed tries again: the status bar says so, not "Replay".
    await vi.waitFor(() => expect(words()).not.toBe('Replay'));
    expect(dot().classList.contains('tcw-replay')).toBe(false);
  });
});
