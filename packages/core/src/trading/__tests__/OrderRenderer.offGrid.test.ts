import { describe, it, expect } from 'vitest';
import type { TradingOrder } from '@tradecanvas/commons';
import { restingPriceDecimals } from '@tradecanvas/commons';
import { OrderRenderer } from '../OrderRenderer.js';
import { unitViewport } from '../../drawings/__tests__/fixtures.js';

const order = (price: number, over: Partial<TradingOrder> = {}): TradingOrder => ({ id: 'o1', side: 'buy', type: 'limit', price, quantity: 1, ...over });
const badges = (orders: TradingOrder[], pricePrecision?: number) =>
  new OrderRenderer().axisBadges(orders, unitViewport, pricePrecision === undefined ? {} : { pricePrecision }, null).map((badge) => badge.text);

describe('restingPriceDecimals', () => {
  it('is the scale’s for a price on it', () => {
    expect(restingPriceDecimals(0.24137, 5)).toBe(5);
    expect(restingPriceDecimals(30, 2)).toBe(2);
    expect(restingPriceDecimals(0.1 + 0.2, 1)).toBe(1);
  });

  it('is the price’s own where it has a decimal or two more: a price of a finer step', () => {
    expect(restingPriceDecimals(0.241375, 5)).toBe(6);
    expect(restingPriceDecimals(30.125, 1)).toBe(3);
    expect(restingPriceDecimals(-30.125, 1)).toBe(3);
  });

  it('is the scale’s for a value worked out, and for what is no price', () => {
    expect(restingPriceDecimals(0.2413749213, 5)).toBe(5);
    expect(restingPriceDecimals(1 / 3, 2)).toBe(2);
    expect(restingPriceDecimals(Number.NaN, 2)).toBe(2);
  });
});

// A market's step grew with orders resting on the step before.
describe('OrderRenderer: the price on an order’s axis tag', () => {
  it('is the order’s own where it rests off the scale’s decimals, and its stop’s too', () => {
    expect(badges([order(30.125)], 2)).toEqual(['30.125']);
    expect(badges([order(30.5, { type: 'stopLimit', stopPrice: 31.375 })], 1)).toEqual(['30.5', '31.375']);
  });

  it('is as the scale writes it for a price on the scale, and where nothing sets the decimals', () => {
    expect(badges([order(30.12)], 2)).toEqual(['30.12']);
    expect(badges([order(30.125)])).toEqual(['30.13']);
  });
});
