import type { TradingOrder } from '../types/trading.js';

/**
 * Whether an order is off the book: sent and not yet taken, or refused. It
 * waits at no price, so it is drawn faint, cannot be dragged, and is not
 * marked on the depth ladder.
 */
export function isOffBook(order: Pick<TradingOrder, 'state'>): boolean {
  return order.state === 'submitted' || order.state === 'rejected';
}
