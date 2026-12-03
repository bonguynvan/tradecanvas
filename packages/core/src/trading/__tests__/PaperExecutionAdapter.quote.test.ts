import { describe, it, expect, beforeEach } from 'vitest';
import type { FillEvent, TradingPosition } from '@tradecanvas/commons';
import { PaperExecutionAdapter } from '../PaperExecutionAdapter.js';

let paper: PaperExecutionAdapter;
let positions: TradingPosition[];
let fills: FillEvent[];

function account(options: ConstructorParameters<typeof PaperExecutionAdapter>[0] = { markPrice: 100 }): void {
  paper = new PaperExecutionAdapter(options);
  positions = [];
  fills = [];
  paper.on<TradingPosition[]>('positions', (e) => { positions = e.data; });
  paper.on<FillEvent>('fill', (e) => { fills.push(e.data); });
  paper.connect({});
}

beforeEach(() => account());

const BTC = 'BTCUSDT';
const ETH = 'ETHUSDT';

// The Buy button showed the ask and the ticket counted the order at it, but the account filled a
// market order at the last trade: 100.0 where the trader had been shown 100.2.
describe('PaperExecutionAdapter: a market order with a quote', () => {
  it('buys at the ask and sells at the bid', async () => {
    paper.setQuote({ bid: 99.8, ask: 100.2 });
    const buy = await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1 });
    expect(fills.at(-1)?.price).toBe(100.2);
    expect(positions.at(-1)?.entryPrice).toBe(100.2);
    expect(buy.side).toBe('buy');
    await paper.placeOrder({ side: 'sell', type: 'market', price: 100, quantity: 1 });
    expect(fills.at(-1)?.price).toBe(99.8);
  });

  it('closes a long at the bid and a short at the ask', async () => {
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1 });
    await paper.placeOrder({ side: 'sell', type: 'market', price: 100, quantity: 1 });
    paper.setQuote({ bid: 99.8, ask: 100.2 });
    const [long, short] = positions;
    await paper.closePosition({ positionId: long.id });
    expect(fills.at(-1)).toMatchObject({ reason: 'close', price: 99.8 });
    await paper.closePosition({ positionId: short.id });
    expect(fills.at(-1)).toMatchObject({ reason: 'close', price: 100.2 });
  });

  it('reverses a long at the bid, its close and its new short alike', async () => {
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 2 });
    paper.setQuote({ bid: 99.8, ask: 100.2 });
    await paper.reversePosition({ positionId: positions[0].id });
    expect(fills.slice(-2).map((f) => f.price)).toEqual([99.8, 99.8]);
    expect(positions).toHaveLength(1);
    expect(positions[0]).toMatchObject({ side: 'sell', entryPrice: 99.8, quantity: 2 });
  });

  it('sizes the order at the price it fills at: the ask is what the free margin must carry', async () => {
    account({ markPrice: 100, balance: 1000 });
    paper.setQuote({ bid: 99, ask: 101 });
    // Ten at the last trade is the whole balance; at the ask it is more than there is.
    await expect(paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 10 })).rejects.toThrow(/Not enough free margin/);
    await paper.placeOrder({ side: 'sell', type: 'market', price: 100, quantity: 10 });
    expect(fills.at(-1)?.price).toBe(99);
  });
});

describe('PaperExecutionAdapter: a quote it does not trade on', () => {
  it('one side only fills at the last trade, as with none', async () => {
    paper.setQuote({ ask: 100.2 });
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1 });
    expect(fills.at(-1)?.price).toBe(100);
  });

  it('a bid over its ask, a price that is none, or null: the last trade', async () => {
    for (const quote of [{ bid: 100.3, ask: 100.1 }, { bid: 0, ask: 100.2 }, { bid: Number.NaN, ask: 100.2 }, null]) {
      paper.setQuote(quote);
      await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1 });
      expect(fills.at(-1)?.price).toBe(100);
    }
  });

  it('null takes back the quote given', async () => {
    paper.setQuote({ bid: 99.8, ask: 100.2 });
    paper.setQuote(null);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1 });
    expect(fills.at(-1)?.price).toBe(100);
  });

  it('leaves limit orders, stops and what positions are worth at the last trade', async () => {
    paper.setQuote({ bid: 99.8, ask: 100.2 });
    await paper.placeOrder({ side: 'buy', type: 'limit', price: 99, quantity: 1, stopLoss: 95 });
    paper.setMarkPrice(99);
    expect(fills.at(-1)?.price).toBe(99);
    paper.setMarkPrice(94);
    expect(fills.at(-1)).toMatchObject({ reason: 'stopLoss', price: 95 });
  });
});

describe('PaperExecutionAdapter: a quote of a symbol', () => {
  it('trades that symbol’s orders, under its other name too, and no other’s', async () => {
    paper.setMarkPrice(100, undefined, BTC);
    paper.setMarkPrice(10, undefined, ETH);
    paper.setQuote({ bid: 99.8, ask: 100.2 }, BTC);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1, symbol: 'BINANCE:BTCUSDT' });
    expect(fills.at(-1)?.price).toBe(100.2);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 10, quantity: 1, symbol: ETH });
    expect(fills.at(-1)?.price).toBe(10);
  });

  it('is taken back by null for that symbol, the others’ kept', async () => {
    paper.setMarkPrice(100, undefined, BTC);
    paper.setMarkPrice(10, undefined, ETH);
    paper.setQuote({ bid: 99.8, ask: 100.2 }, BTC);
    paper.setQuote({ bid: 9.9, ask: 10.1 }, ETH);
    paper.setQuote(null, BTC);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1, symbol: BTC });
    expect(fills.at(-1)?.price).toBe(100);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 10, quantity: 1, symbol: ETH });
    expect(fills.at(-1)?.price).toBe(10.1);
  });

  it('null for a symbol leaves the quote of everything, and the other symbols’ quotes', async () => {
    paper.setQuote({ bid: 99.8, ask: 100.2 });
    paper.setQuote(null, BTC);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1, symbol: ETH });
    expect(fills.at(-1)?.price).toBe(100.2);
  });

  it('one that names no symbol is of everything held, and replaces those by symbol', async () => {
    paper.setQuote({ bid: 9.9, ask: 10.1 }, ETH);
    paper.setQuote({ bid: 99.8, ask: 100.2 });
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1, symbol: ETH });
    expect(fills.at(-1)?.price).toBe(100.2);
  });
});
