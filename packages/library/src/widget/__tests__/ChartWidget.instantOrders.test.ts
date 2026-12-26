// @vitest-environment jsdom
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import type { OHLCBar, OrderPlaceIntent, TradingOrder } from '@tradecanvas/commons';
import { PaperExecutionAdapter } from '@tradecanvas/core';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';
import { ChartWidget } from '../ChartWidget.js';
import { preloadDialogs } from '../widgetDialogs.js';
import type { ChartWidgetOptions } from '../types.js';

const BARS: OHLCBar[] = Array.from({ length: 60 }, (_, i) => ({
  time: i * 60_000, open: 100, high: 101, low: 99, close: 100 + (i % 5), volume: 10,
}));

let host: HTMLDivElement;
let widget: ChartWidget;
/** The orders the chart asked the broker for. */
let asked: OrderPlaceIntent[];

beforeAll(preloadDialogs);

beforeEach(() => {
  localStorage.clear();
  installChartStubs();
  host = sizedHost();
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A widget on AAA at 104 with a broker connected: the paper account unless another is given. */
function open(options: Partial<ChartWidgetOptions> = {}, broker: PaperExecutionAdapter = new PaperExecutionAdapter({ markPrice: 104 })): PaperExecutionAdapter {
  widget = new ChartWidget(host, { symbol: 'AAA', trading: true, ...options });
  widget.getChart().setData(BARS);
  asked = [];
  widget.getChart().on('orderPlace', (e) => asked.push(e.payload));
  widget.getChart().connectExecution(broker);
  return broker;
}

/** A broker that says nothing of an order, until the test does. */
class SilentBroker extends PaperExecutionAdapter {
  answer: { take: (order: TradingOrder) => void; refuse: (why: Error) => void } | null = null;
  override placeOrder(): Promise<TradingOrder> {
    return new Promise((take, refuse) => { this.answer = { take, refuse }; });
  }
}

type Trading = { trading: { setFeed(health: 'live' | 'quiet' | 'down'): void; setSessionPhase(phase: string | null): void } };
const trading = () => (widget as unknown as Trading).trading;
const buttons = () => host.querySelector<HTMLElement>('.tcw-quote-buttons')!;
const buy = () => buttons().querySelector<HTMLButtonElement>('.tcw-quote-buy')!;
const sell = () => buttons().querySelector<HTMLButtonElement>('.tcw-quote-sell')!;
const fieldBox = () => buttons().querySelector<HTMLElement>('.tcw-quote-quantity')!;
const field = () => fieldBox().querySelector<HTMLInputElement>('input')!;
const type = (text: string) => {
  field().value = text;
  field().dispatchEvent(new Event('input'));
};
const toasts = () => [...host.querySelectorAll<HTMLElement>('.tcw-toast')].map((t) => t.textContent?.trim() ?? '');
const ticketOpen = () => host.querySelector('.tcw-order-ticket') !== null;
const dialog = () => host.querySelector<HTMLElement>('.tcw-confirm')?.closest<HTMLElement>('.tcw-modal-backdrop') ?? null;
const confirming = () => dialog() !== null && !dialog()!.hidden;
const words = () => host.querySelector('.tcw-confirm-text')?.textContent ?? '';
const yes = () => host.querySelector<HTMLButtonElement>('.tcw-confirm .tcw-done-btn')!;
const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
/** Let the broker's answer come back. */
const answered = () => new Promise((resolve) => setTimeout(resolve, 0));
/** Past the moment after an order in which another press is the same press. */
const pressAgain = () => new Promise((resolve) => setTimeout(resolve, 520));
const held = (broker: PaperExecutionAdapter) => broker.getPositions().map((p) => [p.side, p.quantity]);

describe('ChartWidget: instant orders, off', () => {
  it('are off until asked for: Sell and Buy open the ticket, and no quantity is on the chart', () => {
    open();
    expect(widget.isInstantOrders()).toBe(false);
    expect(fieldBox().hidden).toBe(true);
    buy().click();
    expect(ticketOpen()).toBe(true);
    expect(asked).toEqual([]);
  });

  it('stay off under their switch, whatever the option says: a broker that must not offer them', () => {
    open({ instantOrders: true, features: { instantOrders: false } });
    expect(widget.isInstantOrders()).toBe(false);
    expect(fieldBox().hidden).toBe(true);
    widget.setInstantOrders(true);
    expect(widget.isInstantOrders()).toBe(false);
    buy().click();
    expect(asked).toEqual([]);
    expect(ticketOpen()).toBe(true);
  });
});

describe('ChartWidget: instant orders from Sell and Buy on the chart', () => {
  it('ask first, saying the order in full, and send it at the market on a yes', async () => {
    const broker = open({ instantOrders: true });
    expect(widget.isInstantOrders()).toBe(true);
    expect(field().value).toBe('1');
    buy().click();
    expect(ticketOpen()).toBe(false);
    expect(asked).toEqual([]);
    expect(confirming()).toBe(true);
    expect(words()).toBe('Buy at the market, quantity 1, AAA');
    yes().click();
    expect(asked.map((o) => [o.side, o.type, o.quantity])).toEqual([['buy', 'market', 1]]);
    await answered();
    expect(held(broker)).toEqual([['buy', 1]]);
  });

  it('send in one press with confirmations off, for the quantity typed between the buttons', async () => {
    const broker = open({ instantOrders: true, confirmOrders: false });
    type('3');
    sell().click();
    expect(confirming()).toBe(false);
    expect(asked.map((o) => [o.side, o.type, o.quantity])).toEqual([['sell', 'market', 3]]);
    await answered();
    expect(held(broker)).toEqual([['sell', 3]]);
    expect(toasts().at(-1)).toMatch(/Sell|sell/);
  });

  it('value a buy at the ask and a sell at the bid', async () => {
    open({ instantOrders: true, confirmOrders: false });
    widget.getChart().setBidAsk({ bid: 103.5, ask: 104.5 });
    await frame();
    buy().click();
    await pressAgain();
    sell().click();
    expect(asked.map((o) => [o.side, o.price])).toEqual([['buy', 104.5], ['sell', 103.5]]);
  });

  // The paper account answered in a few milliseconds, and the second click of a double click was a second order.
  it('take a double press for one order, however fast the broker answers', async () => {
    const broker = open({ instantOrders: true, confirmOrders: false });
    sell().click();
    await answered();
    expect(held(broker)).toEqual([['sell', 1]]);
    expect([buy().disabled, sell().disabled]).toEqual([true, true]);
    sell().click();
    buy().click();
    expect(asked).toHaveLength(1);
    await pressAgain();
    expect([buy().disabled, sell().disabled]).toEqual([false, false]);
    sell().click();
    expect(asked).toHaveLength(2);
  });

  it('take one press for one order: the buttons wait for the broker’s answer', async () => {
    const broker = new SilentBroker({ markPrice: 104 });
    open({ instantOrders: true, confirmOrders: false }, broker);
    buy().click();
    expect([buy().disabled, sell().disabled]).toEqual([true, true]);
    buy().click();
    sell().click();
    expect(asked).toHaveLength(1);
    // The chart hands the order to the broker a tick after it is asked for.
    await answered();
    expect(buy().disabled).toBe(true);
    broker.answer!.take({ id: 'o1', side: 'buy', type: 'market', price: 104, quantity: 1 } as TradingOrder);
    await pressAgain();
    expect([buy().disabled, sell().disabled]).toEqual([false, false]);
    expect(toasts().at(-1)).toBe('Order sent: Buy 1 @ 104.00');
  });

  it('are free again when the broker refuses the order, which is said with its reason', async () => {
    const broker = new SilentBroker({ markPrice: 104 });
    open({ instantOrders: true, confirmOrders: false }, broker);
    buy().click();
    await answered();
    broker.answer!.refuse(new Error('Not enough margin'));
    await pressAgain();
    expect(buy().disabled).toBe(false);
    expect(toasts().at(-1)).toBe('The broker refused the order: Not enough margin');
  });

  it('are free again when no answer comes, and say to check the orders before another is sent', () => {
    vi.useFakeTimers();
    open({ instantOrders: true, confirmOrders: false }, new SilentBroker({ markPrice: 104 }));
    buy().click();
    vi.advanceTimersByTime(9000);
    expect(buy().disabled).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(buy().disabled).toBe(false);
    expect(toasts().at(-1)).toContain('No answer from the broker yet');
  });

  it('wait on for their own order when the broker answers another', async () => {
    const broker = new SilentBroker({ markPrice: 104 });
    open({ instantOrders: true, confirmOrders: false }, broker);
    buy().click();
    await pressAgain();
    widget.getChart().placeOrderIntent({ side: 'sell', type: 'limit', price: 110, quantity: 1 });
    await answered();
    broker.answer!.take({ id: 'o2', side: 'sell', type: 'limit', price: 110, quantity: 1 } as TradingOrder);
    await answered();
    expect(buy().disabled).toBe(true);
  });

  it('leave the keyboard where it was: on the button pressed, once it takes a press again', async () => {
    open({ instantOrders: true, confirmOrders: false });
    buy().focus();
    buy().click();
    expect(buy().disabled).toBe(true);
    await pressAgain();
    expect(document.activeElement).toBe(buy());
  });

  it('hold only the buttons that send: turned off while an order is on its way, they open the ticket', () => {
    open({ instantOrders: true, confirmOrders: false }, new SilentBroker({ markPrice: 104 }));
    buy().click();
    widget.setInstantOrders(false);
    expect([buy().disabled, sell().disabled]).toEqual([false, false]);
    sell().click();
    expect(ticketOpen()).toBe(true);
    expect(asked).toHaveLength(1);
  });

  it('keep the quantity typed while the broker goes and comes back', () => {
    const broker = open({ instantOrders: true, confirmOrders: false });
    type('5');
    widget.getChart().disconnectExecution();
    widget.getChart().connectExecution(broker);
    expect(field().value).toBe('5');
  });

  it('are free again when the broker is gone', async () => {
    open({ instantOrders: true, confirmOrders: false }, new SilentBroker({ markPrice: 104 }));
    buy().click();
    await pressAgain();
    expect(buy().disabled).toBe(true);
    widget.getChart().disconnectExecution();
    widget.getChart().connectExecution(new PaperExecutionAdapter({ markPrice: 104 }));
    expect(buy().disabled).toBe(false);
  });
});

describe('ChartWidget: an instant order that is held back', () => {
  it('is not sent without a quantity, and says so', () => {
    open({ instantOrders: true, confirmOrders: false });
    type('');
    buy().click();
    expect(asked).toEqual([]);
    expect(toasts().at(-1)).toBe('Enter a quantity above 0.');
    expect(ticketOpen()).toBe(false);
  });

  it('keeps to the market’s lot: the field starts on one lot and moves by it, and a part of a lot is refused', () => {
    open({ instantOrders: true, confirmOrders: false });
    widget.getChart().setMarket({ volumeUnit: 100 });
    expect(field().value).toBe('100');
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }));
    expect(field().value).toBe('200');
    type('150');
    buy().click();
    expect(asked).toEqual([]);
    expect(toasts().at(-1)).toContain('whole lots of 100');
    type('200');
    buy().click();
    expect(asked.map((o) => o.quantity)).toEqual([200]);
  });

  it('is not sent on a price that is no longer live: a feed that is down, or quiet', () => {
    open({ instantOrders: true, confirmOrders: false });
    for (const health of ['down', 'quiet'] as const) {
      trading().setFeed(health);
      buy().click();
      expect(asked).toEqual([]);
      expect(toasts().at(-1)).toContain('No live price');
    }
    trading().setFeed('live');
    buy().click();
    expect(asked).toHaveLength(1);
  });

  it('is not sent while trading is halted', () => {
    open({ instantOrders: true, confirmOrders: false });
    trading().setSessionPhase('halted');
    sell().click();
    expect(asked).toEqual([]);
    expect(toasts().at(-1)).toMatch(/halted/i);
  });

  it('is not sent when the feed went down while it was asked about', () => {
    open({ instantOrders: true });
    buy().click();
    trading().setFeed('down');
    yes().click();
    expect(asked).toEqual([]);
    expect(toasts().at(-1)).toContain('No live price');
  });

  // The dialog stayed open over a mode turned off, and its Place still sent the order.
  it('is not sent when instant orders were turned off while it was asked about', () => {
    open({ instantOrders: true });
    buy().click();
    expect(confirming()).toBe(true);
    widget.setInstantOrders(false);
    expect(confirming()).toBe(false);
    buy().click();
    expect(asked).toEqual([]);
    expect(ticketOpen()).toBe(true);
  });

  it('goes by the broker’s own kind of market order, or not at all where it takes none', () => {
    open({ instantOrders: true, confirmOrders: false });
    widget.setOrderRules({ orderKinds: [{ code: 'LO', type: 'limit' }] });
    buy().click();
    expect(asked).toEqual([]);
    expect(toasts().at(-1)).toBe('The broker takes no order of this kind here');
    widget.setOrderRules({ orderKinds: [{ code: 'LO', type: 'limit' }, { code: 'MTL', type: 'market' }] });
    buy().click();
    expect(asked.map((o) => [o.type, o.exchangeType])).toEqual([['market', 'MTL']]);
  });
});

describe('ChartWidget: instant orders switched on and off', () => {
  it('follow setInstantOrders, say so, and tell the app, which may keep the choice', () => {
    const onInstantOrdersChange = vi.fn();
    open({ onInstantOrdersChange });
    widget.setInstantOrders(true);
    expect(widget.isInstantOrders()).toBe(true);
    expect(fieldBox().hidden).toBe(false);
    expect(buy().title).toBe('Buy at the market');
    expect(toasts().at(-1)).toContain('Instant orders on');
    expect(onInstantOrdersChange.mock.calls).toEqual([[true]]);
    // Asked for what is so already: nothing is said twice.
    widget.setInstantOrders(true);
    expect(onInstantOrdersChange).toHaveBeenCalledTimes(1);
    widget.setInstantOrders(false);
    expect(widget.isInstantOrders()).toBe(false);
    expect(fieldBox().hidden).toBe(true);
    expect(toasts().at(-1)).toContain('Instant orders off');
    expect(onInstantOrdersChange.mock.calls).toEqual([[true], [false]]);
    buy().click();
    expect(ticketOpen()).toBe(true);
  });

  it('have a ticked entry in the toolbar’s Trade menu', () => {
    open();
    const entry = () => {
      host.querySelector<HTMLButtonElement>('[data-role="trade"]')!.click();
      return [...document.querySelectorAll<HTMLElement>('.tcw-context-menu [role^="menuitem"]')].find((item) => item.textContent?.includes('Instant orders'))!;
    };
    const first = entry();
    expect(first.getAttribute('aria-checked')).toBe('false');
    first.click();
    expect(widget.isInstantOrders()).toBe(true);
    expect(entry().getAttribute('aria-checked')).toBe('true');
  });

  it('leave the Trade menu with their switch, and with the buttons’', () => {
    open({ features: { instantOrders: false } });
    host.querySelector<HTMLButtonElement>('[data-role="trade"]')!.click();
    const labels = () => [...document.querySelectorAll<HTMLElement>('.tcw-context-menu [role^="menuitem"]')].map((item) => item.textContent ?? '');
    expect(labels().some((label) => label.includes('Instant orders'))).toBe(false);
  });

  it('go off with their switch, and the buttons open the ticket again', () => {
    open({ instantOrders: true, confirmOrders: false });
    widget.setFeatures({ instantOrders: false });
    expect(widget.isInstantOrders()).toBe(false);
    expect(fieldBox().hidden).toBe(true);
    buy().click();
    expect(asked).toEqual([]);
    expect(ticketOpen()).toBe(true);
  });

  it('start another symbol on its own quantity, not on what was typed for the last', async () => {
    open({ instantOrders: true, confirmOrders: false });
    type('7');
    widget.setSymbol('BBB');
    await frame();
    expect(field().value).toBe('1');
  });
});
