import type { OrderPlaceIntent, OrderSide } from '@tradecanvas/commons';
import { orderTicketIntent, orderTicketProblems, type OrderTicketDraft, type OrderTicketProblem, type OrderTicketRules } from './orderTicket.js';

/** Why a press sends no order: what the ticket would say of it, or the broker taking no order at the market. */
export type InstantOrderProblem = OrderTicketProblem | 'kind';

/**
 * The order a press on Sell or Buy sends in instant mode: at the market, for
 * `quantity`, checked as the ticket checks its own (a quantity, a market price,
 * the market's lot) and named as the broker names its orders at the market.
 * `price` is what the side trades at now: the ask for a buy, the bid for a sell,
 * the last price with no quote; null with none.
 */
export function instantOrder(
  side: OrderSide,
  quantity: number,
  price: number | null,
  rules: OrderTicketRules = {},
): { intent: OrderPlaceIntent } | { problem: InstantOrderProblem } {
  // Under a broker's rules it is one of the broker's kinds: with none at the market, there is no such order here.
  const kind = rules.kinds?.find((k) => k.type === 'market');
  if (rules.kinds && !kind) return { problem: 'kind' };
  const market = price !== null && price > 0 ? price : null;
  const draft: OrderTicketDraft = {
    side,
    type: 'market',
    quantity,
    // A market order has no price of its own: with no market either, it is no order.
    price: 0,
    stopLoss: null,
    takeProfit: null,
    timeInForce: 'gtc',
    ...(kind ? { kind: kind.code } : {}),
  };
  const [problem] = orderTicketProblems(draft, market, rules);
  if (problem) return { problem };
  return { intent: orderTicketIntent(draft, market, rules) };
}
