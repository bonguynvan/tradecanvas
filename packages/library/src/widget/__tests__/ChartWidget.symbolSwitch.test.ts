// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { DataAdapter, DataFeed, OHLCBar } from '@tradecanvas/commons';
import { adapterFromFeed } from '@tradecanvas/core';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';
import { ChartWidget } from '../ChartWidget.js';

const MINUTE = 60_000;
const series = (start: number): OHLCBar[] => Array.from({ length: 60 }, (_, i) => ({ time: i * MINUTE, open: start, high: start + 1, low: start - 1, close: start, volume: 1 }));

let host: HTMLDivElement;
let widget: ChartWidget;
let release: (() => void) | null = null;
const handlers = new Map<string, Set<(e: { type: string; data: unknown; timestamp: number }) => void>>();
const emit = (type: string, data: unknown) => handlers.get(type)?.forEach((h) => h({ type, data, timestamp: Date.now() }));

const feed: DataAdapter = {
  name: 'slow',
  connect: () => {},
  disconnect: () => {},
  getConnectionState: () => 'connected',
  resolveSymbol: async (symbol: string) => ({ symbol, pricePrecision: symbol === 'ETH' ? 1 : 2 }),
  fetchHistory: (symbol: string) => (symbol === 'ETH'
    ? new Promise<OHLCBar[]>((resolve) => { release = () => resolve(series(3_000)); })
    : Promise.resolve(series(46_000))),
  on: (type: string, h: (e: { type: string; data: unknown; timestamp: number }) => void) => {
    if (!handlers.has(type)) handlers.set(type, new Set());
    handlers.get(type)!.add(h);
  },
  off: (type: string, h: (e: { type: string; data: unknown; timestamp: number }) => void) => { handlers.get(type)?.delete(h); },
  dispose: () => {},
};

beforeEach(async () => {
  localStorage.clear();
  installChartStubs();
  host = sizedHost();
  widget = new ChartWidget(host, { symbol: 'BTC', watchlist: false, timeframe: '1m', adapter: feed });
  await vi.waitFor(() => expect(widget.getChart().getData()).toHaveLength(60));
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a symbol switch whose bars are slow', () => {
  it('veils the last symbol’s bars until the new ones come', async () => {
    const overlay = () => host.querySelector('.tcw-loading-overlay')!;
    const switching = widget.setSymbol('ETH');
    await new Promise((r) => setTimeout(r, 300));
    expect(overlay().classList.contains('tcw-loading-overlay--hidden')).toBe(false);
    release!();
    await switching;
    expect(overlay().classList.contains('tcw-loading-overlay--hidden')).toBe(true);
  });

  it('keeps the veil when a bar of the last symbol comes in meanwhile', async () => {
    const overlay = () => host.querySelector('.tcw-loading-overlay')!;
    const switching = widget.setSymbol('ETH');
    // A new bar of the last symbol: the series grows, as a live one does.
    emit('bar', { bar: { time: 60 * MINUTE, open: 46_000, high: 46_020, low: 45_990, close: 46_010, volume: 3 }, closed: false });
    emit('connectionChange', 'connected');
    await new Promise((r) => setTimeout(r, 300));
    expect(overlay().classList.contains('tcw-loading-overlay--hidden')).toBe(false);
    release!();
    await switching;
  });

  it('keeps the veil over a feed that names the new symbol before its bars come', async () => {
    widget.destroy();
    let releaseEth: (() => void) | null = null;
    const slowFeed: DataFeed = {
      getBars: ({ symbol }) => (symbol === 'ETH'
        ? new Promise<OHLCBar[]>((resolve) => { releaseEth = () => resolve(series(3_000)); })
        : Promise.resolve(series(46_000))),
      subscribeBars: ({ symbol }, to) => {
        to.symbolInfo?.({ symbol, pricePrecision: symbol === 'ETH' ? 1 : 2 });
        to.connection?.('connected');
        return () => {};
      },
    };
    widget = new ChartWidget(host, { symbol: 'BTC', watchlist: false, timeframe: '1m', adapter: adapterFromFeed(slowFeed) });
    await vi.waitFor(() => expect(widget.getChart().getData()).toHaveLength(60));
    const overlay = () => host.querySelector('.tcw-loading-overlay')!;
    const switching = widget.setSymbol('ETH');
    await new Promise((r) => setTimeout(r, 300));
    expect(overlay().classList.contains('tcw-loading-overlay--hidden')).toBe(false);
    releaseEth!();
    await switching;
  });
});
