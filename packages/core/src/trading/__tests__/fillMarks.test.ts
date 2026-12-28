import { describe, it, expect } from 'vitest';
import type { FillEvent } from '@tradecanvas/commons';
import { renderFillMarks } from '../fillMarks.js';
import { recordingCtx, unitViewport } from '../../drawings/__tests__/fixtures.js';

const fill = (over: Partial<FillEvent> = {}): FillEvent => ({ orderId: 'o1', side: 'buy', price: 50, quantity: 1, time: 50, ...over });
const drawn = (fills: FillEvent[]): string[] => {
  const { ctx, calls } = recordingCtx();
  renderFillMarks(ctx, fills, unitViewport, {});
  return calls.map((call) => call.name).filter((name) => name === 'fill' || name === 'stroke');
};

describe('renderFillMarks', () => {
  it('marks a fill of an order solid and one that closed a position hollow', () => {
    expect(drawn([fill(), fill({ reason: 'order' })])).toEqual(['fill', 'fill']);
    expect(drawn([fill({ reason: 'close' }), fill({ reason: 'liquidation' })])).toEqual(['stroke', 'stroke']);
  });

  // A split restated a position as a close and an open: two marks on the bars the trader never traded at.
  it('marks no fill the exchange made to restate a position: it is no trade of the trader’s', () => {
    expect(drawn([fill({ reason: 'adjustment' }), fill({ side: 'sell', reason: 'adjustment' })])).toEqual([]);
    expect(drawn([fill({ reason: 'adjustment' }), fill({ reason: 'order' })])).toEqual(['fill']);
  });
});
