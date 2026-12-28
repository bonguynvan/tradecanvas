// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { OHLCBar, SymbolInfo } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const MINUTE = 60_000;
const T0 = Date.UTC(2025, 0, 1);
const bars = (n: number): OHLCBar[] =>
  Array.from({ length: n }, (_, i) => ({ time: T0 + i * MINUTE, open: 0.2413, high: 0.2421, low: 0.2405, close: 0.2414, volume: 1 }));
const info = (minTick: number, pricePrecision?: number): SymbolInfo => ({ symbol: 'DYMUSDT', minTick, ...(pricePrecision === undefined ? {} : { pricePrecision }) });

let host: HTMLDivElement;
let chart: Chart;

beforeEach(() => {
  installChartStubs();
  host = sizedHost(800, 500);
  chart = new Chart(host, { chartType: 'candlestick', features: { trading: true } });
  chart.setData(bars(60));
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// An exchange changes a contract's price step while orders rest at prices of the step before.
describe('Chart: a symbol whose price step changes while the chart runs', () => {
  it('follows a finer step at once: the grid, the step and the decimals prices are written with', () => {
    chart.setSymbolInfo(info(0.00001, 5));
    chart.setOrders([{ id: 'o1', side: 'buy', type: 'limit', price: 0.24137, quantity: 1 }]);
    expect([chart.roundPrice(0.2413749), chart.getPriceStep(), chart.formatPrice(0.24137)]).toEqual([0.24137, 0.00001, '0.24137']);

    chart.setSymbolInfo(info(0.000001, 6));
    expect([chart.roundPrice(0.2413749), chart.getPriceStep(), chart.formatPrice(0.24137)]).toEqual([0.241375, 0.000001, '0.241370']);
    // The order placed on the step before rests where it was.
    expect(chart.getOrders()[0].price).toBe(0.24137);
  });

  // A host that passes the exchange's tick size alone had a grid of six decimals written in four.
  it('writes prices in the step’s decimals where the symbol gives a step and no precision', () => {
    chart.setSymbolInfo(info(0.000001));
    expect(chart.formatPrice(0.241375)).toBe('0.241375');
    chart.setSymbolInfo(info(0.00001));
    expect(chart.formatPrice(0.24137)).toBe('0.24137');
    chart.setSymbolInfo(info(0.5));
    expect(chart.formatPrice(101.5)).toBe('101.5');
  });

  // A step of 1e-10 read as no decimals: every price of the coin was written 0.
  it('writes the decimals of a step however small', () => {
    chart.setSymbolInfo(info(1e-10));
    expect(chart.formatPrice(0.0000012345)).toBe('0.0000012345');
    expect(chart.roundPrice(0.00000123454)).toBe(0.0000012345);
  });

  it('keeps the precision the symbol gives over its step’s, and the market’s over both', () => {
    chart.setSymbolInfo(info(0.00001, 3));
    expect(chart.formatPrice(0.24137)).toBe('0.241');
    chart.setMarket({ pricePrecision: 2 });
    chart.setSymbolInfo(info(0.00001));
    expect(chart.formatPrice(0.24137)).toBe('0.24');
  });

  it('goes back to the decimals of the range on view with the symbol’s step gone', () => {
    chart.setSymbolInfo(info(0.000001));
    chart.setSymbolInfo(null);
    expect(chart.formatPrice(0.24137)).toBe('0.2414');
  });

  // The step grew: an order at 0.241375 read 0.24138, a price it does not rest at.
  it('writes an order resting off today’s step at its own price, and any other price as the scale does', () => {
    chart.setSymbolInfo(info(0.00001, 5));
    expect(chart.formatOrderPrice(0.241375)).toBe('0.241375');
    expect(chart.formatOrderPrice(0.24137)).toBe('0.24137');
    expect(chart.formatPrice(0.241375)).toBe('0.24138');
    // A value worked out is no price of a finer step: an average, a stop a per cent away.
    expect(chart.formatOrderPrice(0.2413749213)).toBe('0.24137');
  });

  it('writes an order’s price as the scale does where nothing sets the decimals, or the host’s format writes it', () => {
    expect(chart.formatOrderPrice(0.241375)).toBe(chart.formatPrice(0.241375));
    chart.setSymbolInfo(info(0.00001, 5));
    chart.setPriceFormat((price) => `~${price.toFixed(1)}`);
    expect(chart.formatOrderPrice(0.241375)).toBe('~0.2');
  });
});
