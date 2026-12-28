// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { OrderPriceBand, TradingOrder } from '@tradecanvas/commons';
import type { BoundedOrder, PriceBounds } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

let host: HTMLDivElement;
let chart: Chart;
let told: (OrderPriceBand | null)[];

/** The bounds the engine holds a dragged order in, as the chart gives them. */
const boundsOf = (order?: BoundedOrder): PriceBounds | null =>
  (chart as unknown as { tradingManager: { orderBounds: (order?: BoundedOrder) => PriceBounds | null } }).tradingManager.orderBounds(order);
const limit = (side: TradingOrder['side']): BoundedOrder => ({ side, type: 'limit' });

beforeEach(() => {
  installChartStubs();
  host = sizedHost(800, 500);
  chart = new Chart(host, { chartType: 'candlestick', features: { trading: true } });
  told = [];
  chart.on('orderPriceBandChange', (event) => told.push(event.payload.band));
});

afterEach(() => {
  chart.destroy();
  host.remove();
});

// An exchange takes a buy up to a price and a sell down to one, both moving with the mark price.
describe('Chart: the band an exchange takes limit orders in', () => {
  it('is kept as given, read back as a copy, and told when it changes', () => {
    expect(chart.getOrderPriceBand()).toBeNull();
    chart.setOrderPriceBand({ maxBuy: 105, minSell: 95 });
    expect(chart.getOrderPriceBand()).toEqual({ maxBuy: 105, minSell: 95 });
    chart.getOrderPriceBand()!.maxBuy = 1;
    expect(chart.getOrderPriceBand()!.maxBuy).toBe(105);
    // The same again is no news; a side moved is.
    chart.setOrderPriceBand({ maxBuy: 105, minSell: 95 });
    chart.setOrderPriceBand({ maxBuy: 106, minSell: 95 });
    chart.setOrderPriceBand(null);
    expect(told).toEqual([{ maxBuy: 105, minSell: 95 }, { maxBuy: 106, minSell: 95 }, null]);
  });

  it('takes one side alone, and nothing that is no price', () => {
    chart.setOrderPriceBand({ maxBuy: 105 });
    expect(chart.getOrderPriceBand()).toEqual({ maxBuy: 105 });
    chart.setOrderPriceBand({ maxBuy: Number.NaN, minSell: 95 });
    expect(chart.getOrderPriceBand()).toEqual({ minSell: 95 });
    for (const none of [{}, { maxBuy: 0 }, { maxBuy: -1, minSell: Number.POSITIVE_INFINITY }, { maxBuy: '105' as unknown as number }]) {
      chart.setOrderPriceBand({ maxBuy: 105 });
      chart.setOrderPriceBand(none);
      expect(chart.getOrderPriceBand()).toBeNull();
    }
  });

  it('is the symbol’s: another symbol starts with none', () => {
    chart.setSymbol('BTCUSDT');
    chart.setOrderPriceBand({ maxBuy: 105, minSell: 95 });
    chart.setSymbol('ETHUSDT');
    expect(chart.getOrderPriceBand()).toBeNull();
    expect(told.at(-1)).toBeNull();
  });

  it('holds a limit order dragged on its own side, and no stop', () => {
    chart.setOrderPriceBand({ maxBuy: 105, minSell: 95 });
    expect(boundsOf(limit('buy'))).toEqual({ floor: -Infinity, ceiling: 105 });
    expect(boundsOf(limit('sell'))).toEqual({ floor: 95, ceiling: Infinity });
    expect(boundsOf({ side: 'buy', type: 'stopLimit' })).toEqual({ floor: -Infinity, ceiling: 105 });
    expect(boundsOf({ side: 'buy', type: 'stop' })).toBeNull();
    expect(boundsOf()).toBeNull();
  });

  it('holds it inside the day’s limits too, by whichever is nearer', () => {
    chart.setMarket({ type: 'stock', priceLimits: { enabled: true } });
    chart.setPriceLimits({ ceiling: 107, floor: 93, reference: 100 });
    chart.setOrderPriceBand({ maxBuy: 105, minSell: 90 });
    expect(boundsOf(limit('buy'))).toEqual({ floor: 93, ceiling: 105 });
    expect(boundsOf(limit('sell'))).toEqual({ floor: 93, ceiling: 107 });
    expect(boundsOf({ side: 'buy', type: 'stop' })).toEqual({ floor: 93, ceiling: 107 });
  });

  it('leaves the day’s limits holding where the band is past them: the day’s price nearest it', () => {
    chart.setMarket({ type: 'stock', priceLimits: { enabled: true } });
    chart.setPriceLimits({ ceiling: 107, floor: 93, reference: 100 });
    chart.setOrderPriceBand({ maxBuy: 90, minSell: 110 });
    expect(boundsOf(limit('buy'))).toEqual({ floor: 93, ceiling: 93 });
    expect(boundsOf(limit('sell'))).toEqual({ floor: 107, ceiling: 107 });
  });

  it('is read back, and told, as prices an order may be at: on the market’s grid, from inside', () => {
    chart.setMarket({ type: 'stock', priceStep: 0.5 });
    chart.setOrderPriceBand({ maxBuy: 105.9, minSell: 94.1 });
    expect(chart.getOrderPriceBand()).toEqual({ maxBuy: 105.5, minSell: 94.5 });
    expect(told.at(-1)).toEqual({ maxBuy: 105.5, minSell: 94.5 });
    expect(boundsOf(limit('buy'))).toEqual({ floor: -Infinity, ceiling: 105.5 });
    // On a step already, it is the step.
    chart.setOrderPriceBand({ maxBuy: 105.5 });
    expect(chart.getOrderPriceBand()).toEqual({ maxBuy: 105.5 });
  });
});
