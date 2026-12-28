import type { WidgetAccountPanel } from './WidgetAccountPanel.js';
import type { LazyPanel } from './lazyPart.js';
import type { WidgetOrderTicket, OrderTicketStart } from './WidgetOrderTicket.js';
import { bandPrice, ticketTimeInForce, type OrderTicketRules, type PriceLimitName } from './orderTicket.js';
import { instantOrder, type InstantOrderProblem } from './instantOrder.js';
import { WidgetBracketBar } from './WidgetBracketBar.js';
import type { WidgetDepthLadder } from './WidgetDepthLadder.js';
import type { WidgetQuoteButtons } from './WidgetQuoteButtons.js';
import type { DepthData, ExecutionErrorPayload, FillEvent, OrderPlaceIntent, OrderPriceBand, OrderSide, SessionPhase } from '@tradecanvas/commons';
import { stepDecimals, stopsMarketOrders, tickerOf } from '@tradecanvas/commons';
import { fill, type MessageKey } from './i18n.js';
import { positionLevels, type BracketSize } from '@tradecanvas/core';
import type { ChartWidget } from './ChartWidget.js';
import { ofSymbol } from '../model/TradingBook.js';
import type { FeedHealth } from './feedHealth.js';
import type { BrokerOrderRules } from './types.js';

/** Prices that differ by less than this are the same price (float dust), as the order ticket has it. */
const LIMIT_EPSILON = 1e-9;

/** The digits a quantity is written to when it is a sum of parts: the sum's rounding is past them. */
const QUANTITY_DIGITS = 12;

/** How long Sell and Buy wait for the broker's answer to an instant order before they take a press again: as long as the ticket waits before it says so. */
const INSTANT_ANSWER_MS = 10_000;

/**
 * The moment after an instant order went in which another press is the same press: the second
 * click of a double click, however fast the broker answered the first. Longer than a double
 * click takes; a trader who means two orders presses twice.
 */
const INSTANT_HOLD_MS = 500;

/** An instant order on its way: what the broker's answer is known by, and what is said once it is taken. */
interface InstantSent {
  id: string;
  text: string;
  /** The note showing when it went: one shown since says more of the order than "sent". */
  note: HTMLElement | null;
  timer: ReturnType<typeof setTimeout>;
}

/** Why the adapter refused something: its own words when it gave them, else the error's. */
export function refusalReason(error: Pick<ExecutionErrorPayload, 'message' | 'cause'>): string {
  const { cause } = error;
  return cause instanceof Error ? cause.message : typeof cause === 'string' ? cause : error.message;
}

/** What trading reads of the widget around it, and asks of it. */
export interface TradingHost {
  readonly chart: ChartWidget['chart'];
  readonly destroyed: ChartWidget['destroyed'];
  readonly dock: ChartWidget['docking']['dock'];
  readonly featureState: ChartWidget['featureState'];
  formatAlertPrice: ChartWidget['formatAlertPrice'];
  say: ChartWidget['say'];
  sayHeld: ChartWidget['sayHeld'];
  /** The note showing now, or null. */
  shownNote: () => HTMLElement | null;
  setHeldAction: ChartWidget['setHeldAction'];
  /** The order the ticket shows the day's ceiling, reference and floor in (`priceLimitOrder`). */
  readonly priceLimitOrder: readonly PriceLimitName[] | undefined;
  /** Where the ticket opens (`ticketPlace`): a page of the dock unless the widget says a dialog. */
  readonly ticketPlace: 'dock' | 'dialog';
  /** Whether the dock's rail shows now: its switch on, and the widget wide enough for it. */
  dockShown: () => boolean;
  /** Ask before something that cannot be taken back; with confirmations off (`confirmOrders: false`) it is done at once. */
  confirm: ChartWidget['confirmTrade'];
  readonly state: ChartWidget['state'];
  readonly t: ChartWidget['t'];
}

/**
 * Trading in the widget: the account panel, the order ticket and its rules, orders placed at
 * a price on the chart, the depth ladder and the bracket bar.
 */
export class WidgetTrading {
  constructor(private readonly host: TradingHost) {}

  /** The account panel: its code loads when it is first opened. Null with trading off. */
  accountPart: LazyPanel<typeof import('./WidgetAccountPanel.js'), WidgetAccountPanel> | null = null;

  /** Whether the account panel is to be open: it may still be on its way. */
  private accountWanted = false;

  /** The account panel once it is made. */
  get accountPanel(): WidgetAccountPanel | null {
    return this.accountPart?.current() ?? null;
  }

  /** The order ticket: its code loads when it is first opened. Null with trading off. */
  ticketPart: LazyPanel<typeof import('./WidgetOrderTicket.js'), WidgetOrderTicket> | null = null;

  /** The order ticket once it is made: what only updates it waits for nothing until then. */
  get orderTicket(): WidgetOrderTicket | null {
    return this.ticketPart?.current() ?? null;
  }

  /** Whether the ticket is a page of the dock in this widget (`ticketPlace`), where the dock can show it. */
  get ticketInDock(): boolean {
    return this.host.ticketPlace === 'dock';
  }
  private feed: FeedHealth = 'live';
  /** Why no order at the market can trade now, by the session phase the host gave; null when one can. */
  private marketStop: MessageKey | null = null;

  accountFrame = 0;

  bracketBar: WidgetBracketBar | null = null;

  /** The quantity last typed for a bracket: the next one starts with it. */
  private bracketQuantity: number | null = null;

  /** The depth ladder (opt-in): its code loads when it is first opened. */
  ladderPart: LazyPanel<typeof import('./WidgetDepthLadder.js'), WidgetDepthLadder> | null = null;

  /** The depth ladder once it is made: what only updates it waits for nothing until then. */
  get depthLadder(): WidgetDepthLadder | null {
    return this.ladderPart?.current() ?? null;
  }

  /** The book as it last came (`setDepth`): a ladder made later starts on it. */
  lastDepth: DepthData | null = null;

  /** Whether the chart draws its book out of date (`bookStale`): a ladder made later starts dimmed. */
  bookStale = false;

  /** The book the chart drew from its snapshots and deltas: the ladder shows the same. */
  showBook(depth: DepthData): void {
    this.lastDepth = depth;
    this.depthLadder?.setData(depth);
  }

  /** The chart's book became out of date, or current again: the ladder dims with it. */
  setBookStale(stale: boolean): void {
    this.bookStale = stale;
    this.depthLadder?.setStale(stale);
  }

  /** Sell and Buy on the chart, under its legend. */
  quoteButtons: WidgetQuoteButtons | null = null;

  /** The activity log as last read, and whether something was logged since: it is read again only then. */
  private log: ReturnType<TradingHost['chart']['getActivityLog']> = [];
  private logStale = true;

  /** An order the adapter refused: the widget had said it was sent, so it says this too, with the toasts off as well. */
  sayOrderRefused(error: ExecutionErrorPayload): void {
    this.host.say(fill(this.host.t('order.refused'), { reason: refusalReason(error) }), 'error');
  }

  /**
   * An order from the ticket refused after the ticket was shut: a note that stays until it is
   * closed, which opens the ticket again on what was typed, with why it was refused. On another
   * symbol now, a note as for any order refused: the ticket would send it on this one.
   */
  sayTicketRefused(error: ExecutionErrorPayload): void {
    const ticket = this.orderTicket;
    const symbol = ticket?.refusedSymbol();
    if (!ticket || (symbol !== undefined && symbol !== this.host.state.symbol)) {
      ticket?.forgetRefused();
      this.sayOrderRefused(error);
      return;
    }
    const message = fill(this.host.t('order.refused'), { reason: refusalReason(error) });
    this.host.sayHeld(message, { label: this.host.t('order.reopenTicket'), run: () => this.reopenRefusedTicket() }, () => ticket.forgetRefused());
  }

  /**
   * The ticket opened or shut, or another symbol shows: Reopen on the note of an order refused while
   * the ticket was shut waits while a ticket is open, and goes on another symbol, with what was kept.
   */
  heldChanged(): void {
    const ticket = this.orderTicket;
    if (!ticket?.hasRefused()) return;
    const symbol = ticket.refusedSymbol();
    if (symbol !== undefined && symbol !== this.host.state.symbol) {
      ticket.forgetRefused();
      this.host.setHeldAction('gone');
      return;
    }
    this.host.setHeldAction(ticket.isOpen() ? 'waiting' : 'on');
  }

  /**
   * The ticket again on the order refused while it was shut. Not over a ticket open now (what is
   * typed there would go): the note stays until it is shut. On another symbol now, or with the
   * ticket switched off, there is nothing to open, and the note goes.
   */
  private reopenRefusedTicket(): boolean {
    const ticket = this.orderTicket;
    if (!ticket || !this.host.featureState.orderTicket) return true;
    if (ticket.isOpen()) return false;
    const symbol = ticket.refusedSymbol();
    if (symbol !== undefined && symbol !== this.host.state.symbol) return true;
    this.openTicket(ticket, undefined, {}, true);
    return true;
  }

  /** A fill that dropped the rest of its order (immediate-or-cancel, filled in part): how much filled, of how much. */
  sayPartDropped(event: FillEvent): void {
    const { quantity, dropped } = event;
    if (dropped === undefined || !(dropped > 0)) return;
    const asked = Number((quantity + dropped).toPrecision(QUANTITY_DIGITS));
    this.host.say(fill(this.host.t('order.partDropped'), { filled: quantity, quantity: asked }));
  }

  /** Something the log records happened: the panel reads it again on its next frame. */
  markLogStale(): void {
    this.logStale = true;
  }

  /**
   * The Sell and Buy buttons with the prices now: the best bid and ask, or
   * the last price for both where the feed gives none or one side only, and on a replay,
   * whose prices are not the live quote's. Shown while an execution adapter
   * is connected to the chart (there is a broker to send to), and the order
   * ticket and the buttons are switched on. Returns whether they are shown.
   */
  refreshQuote(): boolean {
    const buttons = this.quoteButtons;
    if (!buttons) return false;
    const shown = this.host.featureState.orderTicket && this.host.featureState.tradeButtons && this.host.chart.getExecutionAdapter() != null;
    buttons.setShown(shown);
    if (!shown) return false;
    const last = this.host.chart.getData().at(-1)?.close ?? null;
    // Both sides or neither: one side beside the last price is no spread, and a bid is no price to buy at.
    buttons.update(this.quote() ?? { bid: last, ask: last });
    this.showInstant(buttons);
    return true;
  }

  /** Whether Sell and Buy on the chart send at the market (`instantOrders`, `setInstantOrders`). */
  private instant = false;

  /** What the buttons' quantity was last started for: the symbol and its lot, or null with instant orders off. */
  private instantFor: string | null = null;

  /** The instant order the broker has not answered yet: until it does, the buttons take no press. */
  private instantSent: InstantSent | null = null;

  /** Runs out `INSTANT_HOLD_MS` after an instant order went: until then the buttons take no press either. */
  private instantHold: ReturnType<typeof setTimeout> | null = null;

  /** Whether instant orders are on. */
  isInstant(): boolean {
    return this.instant;
  }

  /**
   * Instant orders on or off: on, a press on Sell or Buy on the chart asks for an order at the
   * market, for the quantity between them. They stay off under their switch. Returns whether
   * anything changed.
   */
  setInstantOrders(on: boolean): boolean {
    const next = on && this.host.featureState.instantOrders;
    if (next === this.instant) return false;
    this.instant = next;
    this.refreshQuote();
    return true;
  }

  /** The buttons' quantity field follows instant orders, and starts over with the symbol and with its lot. */
  private showInstant(buttons: WidgetQuoteButtons): void {
    const lot = this.lot();
    const now = this.instant ? `${this.host.state.symbol}|${lot ?? ''}` : null;
    if (now === this.instantFor) return;
    this.instantFor = now;
    if (now === null) {
      buttons.setInstant(null);
      return;
    }
    const board = lot !== undefined && lot > 1 ? lot : null;
    // A lot, else the quantity's own last digit, as the bracket's field and the ticket step.
    buttons.setInstant({ quantity: this.quickQuantity(), step: (q) => board ?? lastDigitStep(q) });
  }

  /** Sell or Buy on the chart was pressed: the ticket on that side, or with instant orders on, the order itself. */
  quoteTrade(side: OrderSide): void {
    if (this.instant) this.placeInstantOrder(side);
    else this.openOrderTicket(undefined, { side });
  }

  /** Ask for an order at the market for the quantity between the buttons, once it is confirmed. */
  private placeInstantOrder(side: OrderSide): void {
    const quantity = this.quoteButtons?.quantity() ?? Number.NaN;
    if (!this.instantIntent(side, quantity)) return;
    const symbol = this.host.state.symbol;
    const order = this.host.t(side === 'buy' ? 'order.buyMarket' : 'order.sellMarket');
    this.host.confirm({
      title: this.host.t('confirm.place'),
      text: fill(this.host.t('confirm.order'), { order, quantity: String(quantity), symbol: symbol ? tickerOf(symbol) : '' }).replace(/\s+/g, ' ').trim(),
      confirmLabel: this.host.t('confirm.place'),
    }, () => {
      // Asked a moment ago: instant orders may be off since, the order was this symbol's, and the
      // feed, the session and the price may have moved.
      if (!this.instant || this.host.state.symbol !== symbol) return;
      const intent = this.instantIntent(side, quantity);
      if (intent) this.sendInstant(intent);
    });
  }

  /**
   * The instant order for `quantity` as things stand now, or null having said why none goes: no
   * live price (a market order fills at whatever the market is), trading halted, a quantity the
   * market does not take, a broker that takes no order at the market. Null without a word while
   * one is on its way, or went a moment ago.
   */
  private instantIntent(side: OrderSide, quantity: number): OrderPlaceIntent | null {
    if (this.instantSent || this.instantHold !== null) return null;
    if (this.feed !== 'live') {
      this.host.say(this.host.t('order.noLivePrice'), 'error');
      return null;
    }
    if (!this.marketOpenToOrders()) return null;
    const rules = this.orderRules();
    const quote = this.quote();
    const price = quote ? (side === 'buy' ? quote.ask : quote.bid) : this.host.chart.getData().at(-1)?.close ?? null;
    const made = instantOrder(side, quantity, price, rules);
    if ('intent' in made) return made.intent;
    this.host.say(this.instantProblemText(made.problem, rules), 'error');
    return null;
  }

  /** Why no instant order goes, in the ticket's own words. */
  private instantProblemText(problem: InstantOrderProblem, rules: OrderTicketRules): string {
    if (problem === 'kind') return this.host.t('order.kindNotTaken');
    const text = this.host.t(`ticket.problem.${problem}` as MessageKey);
    if (problem === 'lot') return fill(text, { lot: rules.lot ?? 1 });
    const { limits } = rules;
    if (problem !== 'priceLimits' || !limits) return text;
    return fill(text, { floor: this.host.formatAlertPrice(limits.floor), ceiling: this.host.formatAlertPrice(limits.ceiling) });
  }

  /** Send the order, and hold the buttons until the broker answers it: one press is one order. */
  private sendInstant(intent: OrderPlaceIntent): void {
    const text = fill(this.host.t('ticket.sent'), {
      side: this.host.t(intent.side === 'buy' ? 'ticket.buy' : 'ticket.sell'),
      quantity: intent.quantity ?? 1,
      price: this.host.formatAlertPrice(intent.price),
    });
    const note = this.host.shownNote();
    const id = this.host.chart.placeOrderIntent(intent)?.clientOrderId;
    // Trading is off in the chart: nothing went.
    if (id === undefined) return;
    this.instantHold = setTimeout(() => {
      this.instantHold = null;
      this.showInstantBusy();
    }, INSTANT_HOLD_MS);
    // With no broker the order is an event for the app, and nobody will say what became of it.
    if (this.host.chart.getExecutionAdapter()) {
      const timer = setTimeout(() => this.instantUnanswered(id), INSTANT_ANSWER_MS);
      this.instantSent = { id, text, note, timer };
    } else {
      this.host.say(text);
    }
    this.showInstantBusy();
  }

  /** The buttons take no press while an instant order awaits its answer, and for a moment after one went. */
  private showInstantBusy(): void {
    this.quoteButtons?.setBusy(this.instantSent !== null || this.instantHold !== null);
  }

  /**
   * The broker answered an order (taken or refused): where it is the instant order waited on,
   * the buttons take a press again. Returns what is said of it once taken; null for another order.
   */
  instantAnswered(id: string | undefined): Pick<InstantSent, 'text' | 'note'> | null {
    const sent = this.instantSent;
    if (!sent || sent.id !== id) return null;
    this.dropInstantWait();
    return sent;
  }

  /** The buttons stop waiting for an answer: it came, or the broker it was asked of is gone. */
  dropInstantWait(): void {
    if (!this.instantSent) return;
    clearTimeout(this.instantSent.timer);
    this.instantSent = null;
    this.showInstantBusy();
  }

  /** The widget is going: no timer of an instant order outlives it. */
  endInstantOrders(): void {
    if (this.instantHold !== null) clearTimeout(this.instantHold);
    this.instantHold = null;
    this.dropInstantWait();
  }

  /** No answer in time: the buttons are not held for good, and the trader is told to look before sending again. */
  private instantUnanswered(id: string): void {
    if (this.instantSent?.id !== id) return;
    this.dropInstantWait();
    this.host.say(this.host.t('ticket.noAnswer'), 'error');
  }

  /** Open or close the account panel (no argument: the other way from now). */
  toggleAccountPanel(open?: boolean): void {
    const lazy = this.accountPart;
    if (!lazy) return;
    const shown = lazy.current()?.isOpen() ?? this.accountWanted;
    const want = open ?? !shown;
    // Switched off, it only closes.
    if (want === shown || (want && !this.host.featureState.accountPanel)) return;
    this.accountWanted = want;
    // Pressed again while its code came: it opens as the last press said.
    lazy.with((panel) => {
      if (panel.isOpen() !== this.accountWanted) panel.toggle();
    }, () => {
      // Its code failed (and said so): it is shut, and the next press tries again.
      this.accountWanted = false;
    });
  }

  /** The order ticket, at a price from the chart (or the market), and with the fields a caller fills. */
  openOrderTicket(price?: number, start: Partial<OrderTicketStart> = {}): void {
    if (!this.host.featureState.orderTicket) return;
    // Its code may come first: the ticket opens on the price and the rules as they are then.
    this.ticketPart?.with((ticket) => this.openTicket(ticket, price, start));
  }

  /** `again`: on the order refused while the ticket was shut (`reopenRefused`), not a new one. */
  private openTicket(ticket: WidgetOrderTicket, price: number | undefined, start: Partial<OrderTicketStart>, again = false): void {
    // Switched off while its code came: it does not open.
    if (!this.host.featureState.orderTicket) return;
    const data = this.host.chart.getData();
    // Beside the chart where the dock has the page and shows; else (no dock, a phone) the dialog.
    const docked = this.ticketInDock && this.host.dock?.has('orderTicket') === true && this.host.dockShown();
    // Open as a dialog while its page is the dock's: the page shuts, the ticket with it, before it opens again.
    if (!docked) this.host.dock?.closePage('orderTicket');
    const opened: OrderTicketStart = {
      ...start,
      price: price ?? start.price,
      lastPrice: data.length > 0 ? data[data.length - 1].close : null,
      quote: this.quote(),
      rules: this.orderRules(),
      symbol: this.host.state.symbol,
      // − and + move a price by the market's step; a click on the chart lands between steps.
      step: (p) => this.host.chart.getPriceStep(p),
      round: (p) => this.host.chart.roundPrice(p),
    };
    if (again) ticket.reopenRefused(opened, docked ? 'dock' : 'dialog');
    else ticket.open(opened, docked ? 'dock' : 'dialog');
    ticket.setPriceLive(this.feed === 'live');
    ticket.setMarketStop(this.marketStop);
    // After the ticket has its order: the page's `onShow` finds it open and starts no other. Then the
    // keyboard, which a page still hidden could not take.
    if (docked) {
      this.host.dock?.open('orderTicket');
      ticket.focusStart();
    }
  }

  /** A market's rules for the order ticket (`setMarket`): its step, the day's limits, its lot. */
  private orderRules(): OrderTicketRules {
    const market = this.host.chart.getMarket();
    const broker = this.brokerRules;
    // The broker's kinds, times in force and lot stand over the market's preset.
    const given: OrderTicketRules = broker ? {
      ...(broker.orderKinds && broker.orderKinds.length > 0 ? { kinds: broker.orderKinds } : {}),
      ...(broker.timesInForce ? { timesInForce: broker.timesInForce } : {}),
      ...(broker.lot !== undefined ? { lot: broker.lot } : {}),
    } : {};
    // The symbol's own step is a grid as a market's is: the chart snaps a price set by hand to it.
    const tick = this.host.chart.getSymbolInfo()?.minTick;
    const roundPrice = (p: number) => this.host.chart.roundPrice(p);
    // What the exchange takes limits in now is the symbol's, on a market with rules of its own or none.
    const band = this.host.chart.getOrderPriceBand();
    if (!market) return typeof tick === 'number' && tick > 0 ? { band, roundPrice, ...given } : { band, ...given };
    const stepped = market.priceStep !== undefined || (market.priceSteps?.length ?? 0) > 0 || (typeof tick === 'number' && tick > 0);
    return {
      band,
      roundPrice: stepped ? roundPrice : undefined,
      limits: this.host.chart.getPriceLimits(),
      limitOrder: this.host.priceLimitOrder,
      lot: market.volumeUnit,
      multiplier: market.contractMultiplier,
      ...given,
    };
  }

  /** The broker's rules for the symbol now (`orderRules`, `setOrderRules`); null with none. */
  private brokerRules: BrokerOrderRules | null = null;

  /** The broker's rules for orders now: a ticket that is open takes them at once. */
  setOrderRules(rules: BrokerOrderRules | null): void {
    this.brokerRules = rules;
    this.orderTicket?.setRules(this.orderRules());
    // Its lot is what the buttons' quantity starts on and moves by.
    this.refreshQuote();
  }

  /** The working orders the ladder marks on its rows: those of the symbol whose book it shows. */
  refreshLadderOrders(): void {
    this.depthLadder?.setOrders(ofSymbol(this.host.chart.getOrders(), this.host.chart.getSymbol()));
  }

  /** Redraw the account panel once a frame at most (ticks, fills and order changes come in bursts). */
  refreshAccountSoon(): void {
    if (this.accountFrame || (!this.accountPart && !this.quoteButtons && !this.orderTicket?.isOpen())) return;
    this.accountFrame = requestAnimationFrame(() => {
      this.accountFrame = 0;
      if (!this.host.destroyed) this.refreshAccount();
    });
  }

  /**
   * What prices are written with, or the step they keep to, changed (the symbol's details, the
   * market: an exchange changes a contract's price step): the account panel's rows are written
   * again with the next redraw, the same as they are, and a ticket that is open is checked by the
   * rules there are now, so a price off the new step is said before the order goes.
   */
  rewritePrices(): void {
    this.accountStale = true;
    this.refreshAccountSoon();
    this.orderTicket?.recheck(this.orderRules());
  }

  /** Whether the panel's rows are to be written again though none changed. */
  private accountStale = false;

  refreshAccount(): void {
    this.refreshQuote();
    // An account that moved with the price where it was (a fill, a cancel) is still news to the ticket.
    this.orderTicket?.refreshAccount();
    const data = this.host.chart.getData();
    const price = data.length > 0 ? data[data.length - 1].close : null;
    // The panel once it is made: it is given all this as it opens.
    this.accountPanel?.update({
      positions: this.host.chart.getPositions(),
      orders: this.host.chart.getOrders(),
      fills: this.host.chart.getFills(),
      price,
      symbol: this.host.chart.getSymbol() || undefined,
      realisedPnl: this.host.chart.getRealisedPnl(),
      account: this.host.chart.getAccount(),
      log: this.activityLog(),
      multiplier: this.host.chart.getMarket()?.contractMultiplier,
    });
    if (this.accountStale && this.accountPanel) {
      this.accountStale = false;
      this.accountPanel.rewrite();
    }
    this.orderTicket?.setLastPrice(price, this.quote());
  }

  /**
   * The best bid and ask now, where the feed gives both: what a Sell and a Buy trade at, on the
   * buttons and in the ticket. Null with one side only (a bid is no price to buy at), with none,
   * and on a replay, whose bars carry no quote: both sides are then at the last price.
   */
  private quote(): { bid: number; ask: number } | null {
    const live = this.host.chart.isReplayActive() ? null : this.host.chart.getBidAsk();
    // A bid over its ask is a feed that fell behind on one side: no pair of prices to trade by.
    return live?.bid !== undefined && live.ask !== undefined && live.bid <= live.ask ? { bid: live.bid, ask: live.ask } : null;
  }

  /** What an order asked for in one press is for: the market's lot where it trades in lots (HOSE: 100 shares), else one. */
  private quickQuantity(): number {
    const lot = this.lot();
    return lot !== undefined && lot > 1 ? lot : 1;
  }

  /** The lot orders are in: the broker's, else the market's. */
  private lot(): number | undefined {
    return this.brokerRules?.lot ?? this.host.chart.getMarket()?.volumeUnit;
  }

  /**
   * What the price on the chart is worth (`feedHealth`). Not live, the ticket says so and sends
   * no order at the market. With the feed down, an order asked for in one press, or a bracket
   * or a draft confirmed, is held back too: the chart itself has stopped. A feed that is only
   * quiet holds none of those back: their price is the trader's own, and a market after hours
   * is quiet.
   */
  setFeed(health: FeedHealth): void {
    this.feed = health;
    this.orderTicket?.setPriceLive(health === 'live');
  }

  /**
   * Where the market's day stands, as the host said it (`Chart.setSessionPhase`). While trading is
   * halted or the venue is in maintenance no order goes at the market, from the ticket or as a
   * position closed or reversed; an order at a price waits on the book, and goes.
   */
  setSessionPhase(phase: SessionPhase | null): void {
    this.marketStop = !stopsMarketOrders(phase) ? null : phase === 'halted' ? 'order.marketHalted' : 'order.marketMaintenance';
    this.orderTicket?.setMarketStop(this.marketStop);
  }

  /** Whether an order at the market may go out now: not in a halt or maintenance, and it says why. */
  private marketOpenToOrders(): boolean {
    if (this.marketStop === null) return true;
    this.host.say(this.host.t(this.marketStop), 'error');
    return false;
  }

  /**
   * Whether an order asked for in one press may go out: not while the feed is down, and it says why.
   * Those orders (the menu's, the ladder's, a bracket's, a draft's) are at a price: a halt holds none
   * of them back. An order at the market asked for this way would go through `marketOpenToOrders` too.
   */
  feedUp(): boolean {
    if (this.feed !== 'down') return true;
    this.host.say(this.host.t('order.noLivePrice'), 'error');
    return false;
  }

  /** A limit order from a rung of the depth ladder, for the market's lot. Past the day's limits it is not asked for. */
  placeLadderOrder(side: 'buy' | 'sell', price: number): void {
    this.placeOrderAt(side === 'buy' ? 'buyLimit' : 'sellLimit', price);
  }

  /** The quantity an order asked for in one press is for: what the ladder's cells say before the press. */
  oneTouchQuantity(): number {
    return this.quickQuantity();
  }

  /** Close a position at the market, once it is confirmed: from its row in the account panel, or its button on the chart. */
  closePosition(positionId: string, send: () => void = () => this.host.chart.closePositionIntent(positionId)): void {
    const text = this.positionText('confirm.close', positionId);
    // Gone since its button was drawn: there is nothing to ask about.
    if (text === null || !this.marketOpenToOrders()) return;
    this.host.confirm({ title: this.host.t('account.closePosition'), text, confirmLabel: this.host.t('account.closePosition'), about: 'position' }, () => {
      // Asked a moment ago: trading may have been halted since.
      if (this.marketOpenToOrders()) send();
    });
  }

  /** Reverse a position at the market, once it is confirmed. */
  reversePosition(positionId: string, send: () => void = () => this.host.chart.reversePositionIntent(positionId)): void {
    const text = this.positionText('confirm.reverse', positionId);
    if (text === null || !this.marketOpenToOrders()) return;
    this.host.confirm({ title: this.host.t('account.reverse'), text, confirmLabel: this.host.t('account.reverse'), about: 'position' }, () => {
      // Asked a moment ago: trading may have been halted since.
      if (this.marketOpenToOrders()) send();
    });
  }

  /** What is about to be done to a position, in full: its side, what is open of it and its symbol. Null for one the account no longer holds. */
  private positionText(key: 'confirm.close' | 'confirm.reverse', positionId: string): string | null {
    const position = this.host.chart.getPositions().find((p) => p.id === positionId);
    if (!position) return null;
    const symbol = position.symbol ?? this.host.state.symbol;
    return fill(this.host.t(key), {
      side: this.host.t(position.side === 'buy' ? 'account.long' : 'account.short'),
      quantity: String(position.quantity - (position.closedQuantity ?? 0)),
      symbol: symbol ? tickerOf(symbol) : '',
    }).replace(/\s+/g, ' ').trim();
  }

  /** The activity log, read from the chart only when something was logged since the last read. */
  private activityLog(): ReturnType<TradingHost['chart']['getActivityLog']> {
    if (this.logStale) {
      this.log = this.host.chart.getActivityLog();
      this.logStale = false;
    }
    return this.log;
  }

  /**
   * Whether an order may be at `price` today: inside the day's ceiling and
   * floor, where the market has them. Past them it says what today's prices
   * are, in the ticket's own words, and answers no.
   */
  allowedToday(price: number): boolean {
    const limits = this.host.chart.getPriceLimits();
    if (!limits || (price <= limits.ceiling + LIMIT_EPSILON && price >= limits.floor - LIMIT_EPSILON)) return true;
    const { formatAlertPrice } = this.host;
    this.host.say(fill(this.host.t('ticket.problem.priceLimits'), { floor: formatAlertPrice(limits.floor), ceiling: formatAlertPrice(limits.ceiling) }), 'error');
    return false;
  }

  /**
   * Whether a limit of `side` may be at `price` now: on its side of the band the exchange takes
   * limits in (`chart.setOrderPriceBand`). Past it, it says what the side goes at, in the ticket's
   * own words, and answers no.
   */
  private insideBand(side: 'buy' | 'sell', price: number): boolean {
    const which = side === 'buy' ? 'maxBuy' : 'minSell';
    const bound = bandPrice(this.host.chart.getOrderPriceBand(), which);
    if (bound === undefined || (side === 'buy' ? price <= bound + LIMIT_EPSILON : price >= bound - LIMIT_EPSILON)) return true;
    this.host.say(fill(this.host.t(`ticket.problem.${which}`), { price: this.host.formatAlertPrice(bound) }), 'error');
    return false;
  }

  /** The band the exchange takes limits in moved (`orderPriceBandChange`): a ticket that is open shows it and checks its order by it. */
  setOrderPriceBand(band: OrderPriceBand | null): void {
    this.orderTicket?.setBand(band);
  }

  /** Ask for a limit or stop order at `price`, for the market's lot, and say so. Past the day's limits it is not asked for. */
  placeOrderAt(kind: 'buyLimit' | 'sellLimit' | 'buyStop' | 'sellStop', price: number): void {
    if (!this.feedUp() || !this.allowedToday(price)) return;
    const side = kind.startsWith('buy') ? 'buy' : 'sell';
    const stop = kind.endsWith('Stop');
    // A stop's price is where it wakes: the exchange's band holds a limit's alone.
    if (!stop && !this.insideBand(side, price)) return;
    const quantity = this.quickQuantity();
    // Under a broker's rules it is one of the broker's kinds, by the exchange's name and with a time in force it takes.
    const rules = this.orderRules();
    const taken = rules.kinds?.find((k) => k.type === (stop ? 'stop' : 'limit'));
    if (rules.kinds && !taken) {
      this.host.say(this.host.t('order.kindNotTaken'), 'error');
      return;
    }
    const named = {
      ...(taken ? { exchangeType: taken.code } : {}),
      ...(rules.kinds || rules.timesInForce ? { timeInForce: ticketTimeInForce({ type: stop ? 'stop' : 'limit', kind: taken?.code, timeInForce: 'gtc' }, rules) } : {}),
    };
    const order = fill(this.host.t(`order.${kind}` as MessageKey), { price: this.host.formatAlertPrice(price) });
    const symbol = this.host.state.symbol;
    this.host.confirm({
      title: this.host.t('confirm.place'),
      text: fill(this.host.t('confirm.order'), { order, quantity: String(quantity), symbol: symbol ? tickerOf(symbol) : '' }).replace(/\s+/g, ' ').trim(),
      confirmLabel: this.host.t('confirm.place'),
    }, () => {
      // Asked a moment ago: the feed may have gone since, and the price was this symbol's.
      if (this.host.state.symbol !== symbol || !this.feedUp()) return;
      // The band moves with the mark price: it may have left the order outside it.
      if (!stop && !this.insideBand(side, price)) return;
      this.host.chart.placeOrderIntent(stop ? { side, type: 'stop', price, stopPrice: price, quantity, ...named } : { side, type: 'limit', price, quantity, ...named });
      this.host.say(order);
    });
  }

  /** The depth ladder, a page of the dock: open or shut it (the Trade menu's entry). */
  toggleLadder(): void {
    if (!this.ladderPart || !this.host.featureState.depthLadder) return;
    this.host.dock?.toggle('depthLadder');
  }

  /** Feed order-book depth to the chart overlay, depth ladder, and heatmap. */
  setDepth(depth: DepthData | null): void {
    this.host.chart.setDepthData(depth);
    this.lastDepth = depth;
    this.depthLadder?.setData(depth);
    if (depth) this.host.chart.pushDepthSnapshot(depth);
  }

  /**
   * Begin a draggable bracket order at the latest price and show the action
   * bar. Its quantity is typed in the bar: it starts at `size.quantity`,
   * else at the one last typed, else at the market's lot (one without). A
   * bracket sized by `size.risk` has no field: its quantity follows its lines.
   */
  startBracket(side: 'buy' | 'sell', size?: BracketSize): void {
    if (size?.risk !== undefined) {
      if (this.host.chart.startBracket(side, undefined, size)) this.bracketBar?.show(side);
      return;
    }
    const lot = this.lot();
    const board = lot !== undefined && lot > 1 ? lot : null;
    const quantity = firstQuantity(size?.quantity, this.bracketQuantity, board);
    if (!this.host.chart.startBracket(side, undefined, { ...size, quantity })) return;
    this.bracketBar?.show(side, {
      quantity,
      // A lot, else the quantity's own last digit (0.5 moves by 0.1), as the order ticket steps.
      step: (q) => board ?? lastDigitStep(q),
    });
  }

  /** The bar's quantity field was typed in: the bracket takes it, and the next one starts with it. */
  setBracketQuantity(quantity: number | null): void {
    if (quantity !== null) this.bracketQuantity = quantity;
    this.host.chart.setBracketSize(quantity === null ? undefined : { quantity });
  }

  /** Open the order ticket from a Long/Short Position drawing, filled with its levels. */
  openOrderTicketFromDrawing(id: string): void {
    const levels = positionLevels(this.host.chart.getDrawings().find((d) => d.id === id), this.host.chart.getMarket()?.contractMultiplier);
    if (!levels) return;
    // The size the drawing writes: its risk unrounded, taken down to the decimals it shows.
    const decimals = Math.max(0, Math.min(8, Math.round(levels.quantityDecimals)));
    const step = 10 ** decimals;
    this.openOrderTicket(levels.entry, {
      side: levels.side,
      stopLoss: levels.stopLoss,
      takeProfit: levels.takeProfit,
      quantity: Math.floor(levels.quantity * step) / step,
    });
  }
}

/** The quantity a bracket starts with: the one asked for, else the one last typed when the market's lot takes it, else a lot (one without). */
function firstQuantity(asked: number | undefined, typed: number | null, lot: number | null): number {
  if (asked !== undefined && Number.isFinite(asked) && asked > 0) return asked;
  if (typed !== null && (lot === null || typed % lot === 0)) return typed;
  return lot ?? 1;
}

/** One of a quantity's last digit: 0.1 for 0.5, 1 for a whole number or none. */
function lastDigitStep(quantity: number): number {
  const decimals = Number.isFinite(quantity) ? stepDecimals(quantity) : 0;
  return decimals > 0 ? Number((10 ** -decimals).toFixed(decimals)) : 1;
}
