import { describe, it, expect } from 'vitest';
import { Portfolio } from '../Portfolio.js';
import type { Fill } from '../types.js';

function fill(side: 'long' | 'short', qty: number, price: number, time = 0, commission = 0): Fill {
  return { orderId: `o${time}`, side, quantity: qty, price, time, commission, slippage: 0 };
}

describe('Portfolio', () => {
  it('opens a long position and reports cash/equity correctly', () => {
    const p = new Portfolio({ initialCash: 10_000 });
    p.applyFill(fill('long', 10, 100, 0));
    expect(p.getCash()).toBe(9_000);
    expect(p.getPosition()?.quantity).toBe(10);
    expect(p.equity(100)).toBe(10_000);
    expect(p.equity(110)).toBe(10_100);
  });

  it('realizes pnl on a round-trip long trade', () => {
    const p = new Portfolio({ initialCash: 10_000 });
    p.applyFill(fill('long', 10, 100, 0));
    p.applyFill(fill('short', 10, 110, 1));
    expect(p.getPosition()).toBeNull();
    expect(p.getCash()).toBe(10_100);
    expect(p.getRealizedPnl()).toBe(100);
    expect(p.getTrades()).toHaveLength(1);
    expect(p.getTrades()[0].pnl).toBe(100);
  });

  it('realizes pnl on a short trade where price falls', () => {
    const p = new Portfolio({ initialCash: 10_000 });
    p.applyFill(fill('short', 5, 100, 0));
    p.applyFill(fill('long', 5, 90, 1));
    expect(p.getRealizedPnl()).toBe(50);
    expect(p.getTrades()[0].side).toBe('short');
  });

  it('partial close leaves remaining position and records one trade', () => {
    const p = new Portfolio({ initialCash: 10_000 });
    p.applyFill(fill('long', 10, 100, 0));
    p.applyFill(fill('short', 4, 110, 1));
    expect(p.getPosition()?.quantity).toBe(6);
    expect(p.getTrades()).toHaveLength(1);
    expect(p.getTrades()[0].quantity).toBe(4);
    expect(p.getTrades()[0].pnl).toBe(40);
  });

  it('flip from long to short closes original and opens new', () => {
    const p = new Portfolio({ initialCash: 10_000 });
    p.applyFill(fill('long', 5, 100, 0));
    p.applyFill(fill('short', 8, 110, 1));
    expect(p.getPosition()?.side).toBe('short');
    expect(p.getPosition()?.quantity).toBe(3);
    expect(p.getTrades()).toHaveLength(1);
    expect(p.getTrades()[0].pnl).toBe(50);
  });

  it('averages price when adding to position', () => {
    const p = new Portfolio({ initialCash: 10_000 });
    p.applyFill(fill('long', 10, 100, 0));
    p.applyFill(fill('long', 10, 120, 1));
    expect(p.getPosition()?.averagePrice).toBe(110);
    expect(p.getPosition()?.quantity).toBe(20);
  });

  it('mark records equity curve points', () => {
    const p = new Portfolio({ initialCash: 10_000 });
    p.mark(0, 100);
    p.applyFill(fill('long', 10, 100, 1));
    p.mark(1, 105);
    expect(p.getEquityCurve()).toHaveLength(2);
    expect(p.getEquityCurve()[1].equity).toBe(10_050);
    expect(p.getEquityCurve()[1].unrealizedPnl).toBe(50);
  });

  it('commission reduces cash on open', () => {
    const p = new Portfolio({ initialCash: 10_000 });
    p.applyFill(fill('long', 10, 100, 0, 5));
    expect(p.getCash()).toBe(8_995);
  });

  describe('a trade after its commission', () => {
    it('is a loss when opening and closing cost more than the price moved', () => {
      const p = new Portfolio({ initialCash: 10_000 });
      p.applyFill(fill('long', 1, 100, 0, 2));
      p.applyFill(fill('short', 1, 102, 1, 2));
      expect(p.getTrades()[0]).toMatchObject({ pnl: -2, pnlPct: -0.02, commission: 4 });
      expect(p.getRealizedPnl()).toBe(-2);
      expect(p.getCash()).toBe(9_998);
    });

    it('takes its share of the opening commission when closed in parts', () => {
      const p = new Portfolio({ initialCash: 10_000 });
      p.applyFill(fill('long', 6, 100, 0, 5));
      p.applyFill(fill('long', 4, 100, 1, 3));
      p.applyFill(fill('short', 2.5, 110, 2, 1));
      p.applyFill(fill('short', 7.5, 110, 3, 1));
      expect(p.getTrades().map(t => t.commission)).toEqual([3, 7]);
      expect(p.getTrades().map(t => t.pnl)).toEqual([22, 68]);
    });

    it('splits the commission of a fill that turns the position round', () => {
      const p = new Portfolio({ initialCash: 10_000 });
      p.applyFill(fill('long', 5, 100, 0, 1));
      p.applyFill(fill('short', 20, 110, 1, 8)); // 5 close, 15 open
      p.applyFill(fill('long', 15, 100, 2, 3));
      expect(p.getTrades().map(t => t.commission)).toEqual([3, 9]);
      expect(p.getTrades().map(t => t.pnl)).toEqual([47, 141]);
    });

    it('leaves the figures alone on a fill of no quantity', () => {
      const p = new Portfolio({ initialCash: 10_000 });
      p.applyFill(fill('long', 1, 100, 0, 1));
      p.applyFill(fill('short', 0, 100, 1, 0));
      expect(p.getTrades()).toEqual([]);
      expect(p.getRealizedPnl()).toBe(0);
      expect(p.getPosition()).toMatchObject({ side: 'long', quantity: 1, averagePrice: 100 });
      p.applyFill(fill('short', 1, 110, 2, 1));
      expect(p.getTrades()).toHaveLength(1);
      expect(p.getTrades()[0]).toMatchObject({ pnl: 8, pnlPct: 0.08, commission: 2 });
    });

    it('counts what a fill of no quantity cost, also before a position is open', () => {
      const p = new Portfolio({ initialCash: 10_000 });
      p.applyFill(fill('short', 0, 100, 0, 1));
      expect(p.getPosition()).toBeNull();
      p.applyFill(fill('long', 1, 100, 1, 2));
      p.applyFill(fill('short', 0, 105, 2, 3));
      p.applyFill(fill('short', 1, 110, 3, 2));
      expect(p.getTrades().map(t => t.pnl)).toEqual([2]);
      expect(p.getCash()).toBe(10_002);
    });

    it('starts each trade with its own commission', () => {
      const p = new Portfolio({ initialCash: 10_000 });
      p.applyFill(fill('long', 1, 100, 0, 1));
      p.applyFill(fill('short', 1, 110, 1, 1));
      p.applyFill(fill('long', 1, 100, 2, 1));
      p.applyFill(fill('short', 1, 110, 3, 1));
      expect(p.getTrades().map(t => t.pnl)).toEqual([8, 8]);
    });

    it('adds up to what the account made once it is flat', () => {
      const p = new Portfolio({ initialCash: 10_000 });
      p.applyFill(fill('short', 3, 101, 0, 1.1));
      p.applyFill(fill('long', 7, 97, 1, 2.3));
      p.applyFill(fill('long', 2, 99, 2, 0.7));
      p.applyFill(fill('short', 5, 104, 3, 1.9));
      p.applyFill(fill('short', 1, 95, 4, 0.4));
      expect(p.getPosition()).toBeNull();
      const made = p.getTrades().reduce((sum, t) => sum + t.pnl, 0);
      expect(made).toBeCloseTo(p.getCash() - p.getInitialCash());
      expect(p.getRealizedPnl()).toBeCloseTo(made);
    });
  });
});
