// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { OrderPlaceIntent } from '@tradecanvas/commons';
import { orderTicketProblems, type OrderTicketDraft } from '../orderTicket.js';
import { WidgetOrderTicket } from '../WidgetOrderTicket.js';

const draft = (over: Partial<OrderTicketDraft> = {}): OrderTicketDraft => ({
  side: 'buy', type: 'limit', quantity: 1, price: 95, stopLoss: null, takeProfit: null, timeInForce: 'gtc', ...over,
});
/** A buy is taken at 105 or under, a sell at 95 or over. */
const BAND = { maxBuy: 105, minSell: 95 };

// An exchange takes a buy limit up to a price and a sell limit down to one, both counted from the mark price.
describe('order ticket rules: the band an exchange takes limits in', () => {
  it('holds a stop-limit’s limit on its own side, and lets the other side be', () => {
    const stopLimit = (over: Partial<OrderTicketDraft>) => draft({ type: 'stopLimit', ...over });
    expect(orderTicketProblems(stopLimit({ stopPrice: 104, price: 106 }), 100, { band: BAND })).toEqual(['maxBuy']);
    expect(orderTicketProblems(stopLimit({ stopPrice: 104, price: 105 }), 100, { band: BAND })).toEqual([]);
    expect(orderTicketProblems(stopLimit({ side: 'sell', stopPrice: 96, price: 94 }), 100, { band: BAND })).toEqual(['minSell']);
    expect(orderTicketProblems(stopLimit({ side: 'sell', stopPrice: 96, price: 95 }), 100, { band: BAND })).toEqual([]);
  });

  it('holds a limit past the market that far: where the market itself is outside the band', () => {
    // The last trade ran over the band (it is counted from the mark price): a buy under the last is still over the most a buy goes at.
    expect(orderTicketProblems(draft({ price: 107 }), 110, { band: BAND })).toEqual(['maxBuy']);
    expect(orderTicketProblems(draft({ side: 'sell', price: 93 }), 90, { band: BAND })).toEqual(['minSell']);
  });

  it('holds no stop and no market order, nor a stop-loss or a target', () => {
    expect(orderTicketProblems(draft({ type: 'stop', price: 120 }), 100, { band: BAND })).toEqual([]);
    expect(orderTicketProblems(draft({ type: 'market', price: 0 }), 100, { band: BAND })).toEqual([]);
    expect(orderTicketProblems(draft({ side: 'sell', price: 101, stopLoss: 120, takeProfit: 80 }), 100, { band: BAND })).toEqual([]);
  });

  it('holds one side alone where one is given, and nothing with none', () => {
    const over = draft({ type: 'stopLimit', stopPrice: 104, price: 200 });
    expect(orderTicketProblems(over, 100, { band: { minSell: 95 } })).toEqual([]);
    expect(orderTicketProblems(over, 100, { band: null })).toEqual([]);
    expect(orderTicketProblems(over, 100, {})).toEqual([]);
  });
});

describe('the order ticket on a market with a band for limits', () => {
  let host: HTMLDivElement;
  let ticket: WidgetOrderTicket;
  let sent: OrderPlaceIntent[];

  const cells = () => [...host.querySelectorAll<HTMLButtonElement>('.tcw-ticket-band .tcw-ticket-limit')];
  const texts = () => cells().map((cell) => cell.textContent);
  const price = () => host.querySelector<HTMLInputElement>('input[data-ticket-field="price"]')!;
  const problems = () => host.querySelector('.tcw-ticket-problems')?.textContent ?? '';
  const place = () => host.querySelector<HTMLButtonElement>('.tcw-ticket-place')!;
  const type = (name: string, value: string) => {
    const input = host.querySelector<HTMLInputElement>(`input[data-ticket-field="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const pick = (type: string) => host.querySelector<HTMLElement>(`[data-ticket-field="type"] [role=radio][data-value="${type}"]`)!.click();

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    sent = [];
    ticket = new WidgetOrderTicket(host, { onSubmit: (intent) => { sent.push(intent); return 'c1'; }, formatPrice: (p) => p.toFixed(2) });
  });

  afterEach(() => {
    ticket.destroy();
    host.remove();
  });

  it('shows the most a buy goes at and the least a sell does over the price, and none for a market order', () => {
    ticket.open({ lastPrice: 100, price: 99, rules: { band: BAND } });
    expect(texts()).toEqual(['Max buy 105.00', 'Min sell 95.00']);
    pick('market');
    expect(cells()).toEqual([]);
  });

  it('shows the one side given, and no row with none', () => {
    ticket.open({ lastPrice: 100, price: 99, rules: { band: { minSell: 95 } } });
    expect(texts()).toEqual(['Min sell 95.00']);
    ticket.close();
    ticket.open({ lastPrice: 100, price: 99, rules: {} });
    expect(host.querySelector('.tcw-ticket-band')).toBeNull();
  });

  it('draws the row as it is now once a broker has answered, where a side went while the order was on its way', () => {
    ticket.open({ lastPrice: 100, price: 99, rules: { band: BAND } });
    place().click();
    ticket.setBand(null);
    // On its way, the ticket is as it was sent from.
    expect(cells()).toHaveLength(2);
    expect(ticket.refused('c1', 'Not enough margin')).toBe(true);
    expect(cells()).toEqual([]);
    expect(problems()).toContain('Not enough margin');
    expect(price().value).toBe('99');
  });

  it('takes a price pressed as the order’s', () => {
    ticket.open({ lastPrice: 100, price: 99, rules: { band: BAND } });
    cells()[1].click();
    expect(price().value).toBe('95');
  });

  it('says what a buy goes at when the limit is over it, and sends nothing', () => {
    ticket.open({ lastPrice: 100, price: 99, rules: { band: BAND } });
    pick('stopLimit');
    type('stopPrice', '104');
    type('price', '106');
    expect(problems()).toBe('A buy goes at 105.00 or under now.');
    expect(place().disabled).toBe(true);
    place().click();
    expect(sent).toEqual([]);
  });

  // The band comes with every tick of the mark price: the ticket is not drawn anew for each.
  it('follows the band as it moves without being drawn anew: what is typed, and what the broker said, stay', () => {
    ticket.open({ lastPrice: 100, price: 99, rules: { band: BAND } });
    const field = price();
    place().click();
    ticket.refused('c1', 'Not enough margin');
    ticket.setBand({ maxBuy: 106, minSell: 96 });
    expect(texts()).toEqual(['Max buy 106.00', 'Min sell 96.00']);
    expect(price()).toBe(field);
    expect(problems()).toContain('Not enough margin');
  });

  it('checks the order by the band as it moves, and shows a side that comes or goes', () => {
    ticket.open({ lastPrice: 100, price: 99, rules: { band: BAND } });
    pick('stopLimit');
    type('stopPrice', '104');
    type('price', '105');
    expect(place().disabled).toBe(false);
    ticket.setBand({ maxBuy: 104.5, minSell: 95 });
    expect(problems()).toContain('104.50');
    expect(place().disabled).toBe(true);
    ticket.setBand({ minSell: 95 });
    expect(texts()).toEqual(['Min sell 95.00']);
    expect(place().disabled).toBe(false);
    ticket.setBand(null);
    expect(host.querySelector('.tcw-ticket-band')).toBeNull();
  });
});
