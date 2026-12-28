import { describe, it, expect, beforeEach } from 'vitest';
import type { OrderSide, TradingOrder } from '@tradecanvas/commons';
import { TradingManager } from '../TradingManager.js';
import { unitViewport } from '../../drawings/__tests__/fixtures.js';

let manager: TradingManager;
let events: { event: string; data: unknown }[];

/** Well left of the tags, which sit at the lines' right end. Prices 0–100 over a 100 px plot: y is 100 less the price. */
const X = 40;
const MAX_BUY = 75;
const MIN_SELL = 65;

/** Presses at y `from`, drags to `to` and lets go. */
function drag(from: number, to: number): void {
  manager.onPointerDown({ x: X, y: from }, unitViewport);
  manager.onPointerMove({ x: X, y: to }, unitViewport);
  manager.onPointerUp({ x: X, y: to });
}

const order = (side: OrderSide, type: TradingOrder['type'], price: number, over: Partial<TradingOrder> = {}): TradingOrder => ({ id: 'o1', side, type, price, quantity: 1, ...over });
const moved = () => (events.at(-1)?.data as { newPrice?: number; newStopPrice?: number } | undefined);

beforeEach(() => {
  manager = new TradingManager();
  events = [];
  manager.setEventCallback((event, data) => events.push({ event, data }));
  manager.setCurrentPrice(70);
  manager.setPriceRounding((price) => Math.round(price));
  // An exchange takes a buy at 75 or under and a sell at 65 or over: a limit's price, on its own side only.
  manager.setOrderPriceBounds((of) => {
    if (!of || (of.type !== 'limit' && of.type !== 'stopLimit')) return null;
    return of.side === 'buy' ? { floor: -Infinity, ceiling: MAX_BUY } : { floor: MIN_SELL, ceiling: Infinity };
  });
});

describe('an order dragged, on a market that takes a buy up to a price and a sell down to one', () => {
  it('a buy limit stops at the most a buy goes at, and goes as low as it is dragged', () => {
    manager.setOrders([order('buy', 'limit', 60)]);
    drag(40, 10);
    expect(moved()?.newPrice).toBe(MAX_BUY);
    manager.setOrders([order('buy', 'limit', MAX_BUY)]);
    drag(25, 90);
    expect(moved()?.newPrice).toBe(10);
  });

  it('a sell limit stops at the least a sell goes at, and goes as high as it is dragged', () => {
    manager.setOrders([order('sell', 'limit', 80)]);
    drag(20, 60);
    expect(moved()?.newPrice).toBe(MIN_SELL);
    manager.setOrders([order('sell', 'limit', MIN_SELL)]);
    drag(35, 5);
    expect(moved()?.newPrice).toBe(95);
  });

  it('a stop order is held by neither: its price is where it wakes, not what it trades at', () => {
    manager.setOrders([order('buy', 'stop', 72)]);
    drag(28, 10);
    expect(moved()?.newPrice).toBe(90);
  });

  it('a stop-limit’s limit is held, and its stop alone is not', () => {
    manager.setOrders([order('buy', 'stopLimit', 73, { stopPrice: 72 })]);
    // The stop's own line, at y 28, to 90.
    drag(28, 10);
    expect(moved()?.newStopPrice).toBe(90);
  });

  it('a stop-limit’s limit goes all the way to its side’s price, its stop taken with it past that', () => {
    // The stop is four over the limit: the band holds the limit, and is no bound of the stop's.
    manager.setOrders([order('buy', 'stopLimit', 60, { stopPrice: 64 })]);
    drag(40, 10);
    expect(moved()).toMatchObject({ newPrice: MAX_BUY, newStopPrice: MAX_BUY + 4 });
  });

  it('with a ceiling for the day too, the stop beside it stops at the ceiling before the limit reaches its own', () => {
    const day = { floor: 20, ceiling: 78 };
    manager.setOrderPriceBounds((of) => (of && of.type !== 'stop' && of.side === 'buy' ? { floor: day.floor, ceiling: MAX_BUY } : day));
    manager.setOrders([order('buy', 'stopLimit', 60, { stopPrice: 64 })]);
    drag(40, 10);
    expect(moved()).toMatchObject({ newPrice: 74, newStopPrice: 78 });
    // Nearer than the stop is far, the band is what stops it.
    manager.setOrders([order('buy', 'stopLimit', 60, { stopPrice: 61 })]);
    drag(40, 10);
    expect(moved()).toMatchObject({ newPrice: MAX_BUY, newStopPrice: MAX_BUY + 1 });
  });
});
