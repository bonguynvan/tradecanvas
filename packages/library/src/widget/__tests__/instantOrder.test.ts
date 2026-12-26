import { describe, it, expect } from 'vitest';
import { instantOrder } from '../instantOrder.js';

describe('instantOrder, the order a press on Sell or Buy sends in instant mode', () => {
  it('is an order at the market for the quantity in the field, valued at the side’s price', () => {
    expect(instantOrder('buy', 2, 101.5)).toEqual({ intent: { side: 'buy', type: 'market', price: 101.5, quantity: 2 } });
    expect(instantOrder('sell', 0.5, 101)).toEqual({ intent: { side: 'sell', type: 'market', price: 101, quantity: 0.5 } });
  });

  it('is none without a quantity', () => {
    expect(instantOrder('buy', Number.NaN, 100)).toEqual({ problem: 'quantity' });
    expect(instantOrder('buy', 0, 100)).toEqual({ problem: 'quantity' });
    expect(instantOrder('sell', -1, 100)).toEqual({ problem: 'quantity' });
    expect(instantOrder('sell', Number.POSITIVE_INFINITY, 100)).toEqual({ problem: 'quantity' });
  });

  it('is none with no market price to fill at', () => {
    expect(instantOrder('buy', 1, null)).toEqual({ problem: 'market' });
    expect(instantOrder('buy', 1, 0)).toEqual({ problem: 'market' });
  });

  it('keeps to the market’s lot: whole shares, and whole lots above one', () => {
    expect(instantOrder('buy', 150, 50, { lot: 100 })).toEqual({ problem: 'lot' });
    expect(instantOrder('buy', 0.5, 50, { lot: 100 })).toEqual({ problem: 'wholeUnits' });
    expect(instantOrder('buy', 300, 50, { lot: 100 })).toEqual({ intent: { side: 'buy', type: 'market', price: 50, quantity: 300 } });
    // An odd lot is an order of its own.
    expect(instantOrder('sell', 37, 50, { lot: 100 })).toEqual({ intent: { side: 'sell', type: 'market', price: 50, quantity: 37 } });
  });

  it('goes by the broker’s own kind of market order, named for the exchange', () => {
    const kinds = [{ code: 'LO', type: 'limit' as const }, { code: 'MTL', type: 'market' as const }];
    expect(instantOrder('buy', 100, 50, { kinds, lot: 100 })).toEqual({
      intent: { side: 'buy', type: 'market', price: 50, quantity: 100, exchangeType: 'MTL' },
    });
  });

  it('is none where the broker takes no order at the market', () => {
    expect(instantOrder('buy', 100, 50, { kinds: [{ code: 'LO', type: 'limit' }] })).toEqual({ problem: 'kind' });
  });
});
