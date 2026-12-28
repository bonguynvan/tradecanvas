import type { ActivityEntry } from '../model/ActivityLog.js';
import type { AccountSummary, FillEvent, TradingOrder, TradingPosition } from '@tradecanvas/commons';
import { MAX_PRICE_DECIMALS, orderQuantityText, positionMark, sameSymbol, tickerOf } from '@tradecanvas/commons';
import { createIcon } from './icons.js';
import { EN_TRANSLATOR, type MessageKey, type Translator } from './i18n.js';
import { markPart } from './widgetFeatures.js';
import { signed, toneOf } from './signedFigure.js';
import { MARGIN_LEVEL_DECIMALS } from './accountNumbers.js';
import { decimalsOfPrices } from './priceDecimals.js';

export { MARGIN_LEVEL_DECIMALS };

export interface AccountPanelCallbacks {
  onClosePosition: (id: string) => void;
  onReversePosition: (id: string) => void;
  onCancelOrder: (id: string) => void;
  onNewOrder: () => void;
  /** A price of the chart's symbol, as the chart writes it. */
  formatPrice: (price: number) => string;
  /**
   * A price an order of the chart's symbol rests at, or a fill of it was at: one off today's
   * price step is written whole (`Chart.formatOrderPrice`). Unset, as `formatPrice` writes it.
   */
  formatOrderPrice?: (price: number) => string;
  /**
   * The decimals another symbol's prices are written with, where its symbol says (`pricePrecision`).
   * Unset or undefined, they are read from its rows' prices.
   */
  pricePrecisionOf?: (symbol: string) => number | undefined;
  formatTime: (ms: number) => string;
  /** Money made or lost (a P&L); unset, to two decimals. */
  formatAmount?: (value: number) => string;
  /** A plain figure to `decimals` (a percent), in the number locale; unset, with a point. */
  formatNumber?: (value: number, decimals: number) => string;
  /** Called when the panel opens or closes (the chart above resizes). */
  onToggle?: (open: boolean) => void;
}

export interface AccountSnapshot {
  positions: readonly TradingPosition[];
  orders: readonly TradingOrder[];
  fills: readonly FillEvent[];
  /** The latest price of the symbol the chart shows, for the profit and loss of the positions of that symbol. */
  price: number | null;
  /**
   * The symbol the chart shows. A row of another symbol names its own, and a position of another
   * is valued by the adapter's own price for it (`markPrice`), or not at all: the chart's price is
   * not that symbol's. Left out, every row is taken for the chart's.
   */
  symbol?: string;
  /** The P&L realised by every fill (the list may keep only the latest); else the listed fills' sum. */
  realisedPnl?: number;
  /** The account's money, from a broker that keeps one: its balance, equity and free margin head the totals. */
  account?: AccountSummary | null;
  /** What a move of one in price is worth for one unit (the market's contract multiplier), in the positions' P&L. Default 1. */
  multiplier?: number;
  /** What happened to the orders, oldest first (`chart.getActivityLog()`): the Log tab. */
  log?: readonly ActivityEntry[];
}

type Tab = 'positions' | 'orders' | 'history' | 'log';

/** One market however it is written: its ticker in capitals, so "binance:pepeusdt" and "PEPEUSDT" share their decimals. */
const symbolKey = (symbol: string): string => tickerOf(symbol.toUpperCase());
const TABS: readonly Tab[] = ['positions', 'orders', 'history', 'log'];
const EVENTS = ['placed', 'moved', 'cancelled', 'filled', 'rejected'] as const;
const REASONS = ['order', 'close', 'reverse', 'stopLoss', 'takeProfit', 'liquidation', 'adjustment'] as const;
const ORDER_TYPES = ['market', 'limit', 'stop', 'stopLimit'] as const;
/** Where an order stands, of those its row names (a working order's names nothing more). */
const ORDER_STATES = ['submitted', 'triggered', 'rejected'] as const;
const TIME_IN_FORCE = ['gtc', 'day', 'gtd', 'ioc', 'fok'] as const;
/** What a cell holds where there is nothing (no stop, no price yet). */
const NONE = '—';
/** Where the totals' words take their figure. */
const PNL_SLOT = '{pnl}';
const AMOUNT_SLOT = '{amount}';
/** The positions table's column of the latest price, rewritten on a tick. */
const PRICE_COLUMN = 3;

/** A table's column: its heading, and whether it holds figures (set right, in the mono type). */
interface Column {
  key: MessageKey | null;
  num?: boolean;
}

/** `value` when it is one of `known`, else `fallback` (a host may send what the panel has no words for). */
function known<T extends string>(known: readonly T[], value: string | undefined, fallback: T): T {
  return (known as readonly string[]).includes(value ?? '') ? (value as T) : fallback;
}

/** The same log: as long, and ending with the same line (it grows at its end, and a fill may take a line's place). */
function sameLog(a: readonly ActivityEntry[] | undefined, b: readonly ActivityEntry[] | undefined): boolean {
  if ((a?.length ?? 0) !== (b?.length ?? 0)) return false;
  const last = a?.at(-1);
  const other = b?.at(-1);
  return last?.time === other?.time && last?.kind === other?.kind && last?.orderId === other?.orderId && last?.message === other?.message && last?.price === other?.price;
}

/** The same money: the figures the totals show. */
function sameAccount(a: AccountSummary | null | undefined, b: AccountSummary | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.balance === b.balance && a.equity === b.equity && a.freeMargin === b.freeMargin && a.unrealisedPnl === b.unrealisedPnl && a.marginLevel === b.marginLevel;
}

/** A time the panel can write: a good-till-date order's date. */
const writable = (time: number | undefined): time is number => time !== undefined && Number.isFinite(time);

/** Same rows: the same objects in the same order (a tick changes only the price). */
function sameRows(a: readonly object[], b: readonly object[]): boolean {
  return a.length === b.length && a.every((row, i) => row === b[i]);
}

/** The cells a tick changes on an open position's row. */
interface LiveCells {
  position: TradingPosition;
  price: HTMLTableCellElement;
  pnl: HTMLSpanElement;
}

/** A position's open profit or loss at `price` (a point worth `multiplier` a unit), and as a percent of what went in. */
export function positionPnl(position: TradingPosition, price: number | null, multiplier = 1): { pnl: number; pct: number } | null {
  if (price === null) return null;
  const open = position.quantity - (position.closedQuantity ?? 0);
  const direction = position.side === 'buy' ? 1 : -1;
  const pnl = (price - position.entryPrice) * open * direction * multiplier;
  const pct = position.entryPrice !== 0 ? ((price - position.entryPrice) / position.entryPrice) * 100 * direction : 0;
  return { pnl, pct };
}

/** What stands between a total's name and its figure: a colon of any script, and the room about it. */
const TOTAL_SEP = /[\s\u00a0]*[:\uFF1A\uFE55]?[\s\u00a0]*$/;

/**
 * A total's parts, each one a look can set apart: its name, what stands between (which a look may
 * leave out), its figure, and any words after the figure. Read together they are the words as written.
 */
function writeTotal(el: HTMLElement, words: string, at: number, slot: number, figure: HTMLSpanElement): void {
  const before = at < 0 ? `${words} ` : words.slice(0, at);
  const sep = TOTAL_SEP.exec(before)?.[0] ?? '';
  const part = (name: string, text: string) => {
    const span = document.createElement('span');
    span.className = `tcw-account-total-${name}`;
    span.textContent = text;
    return span;
  };
  figure.className = 'tcw-account-total-figure';
  const name = before.slice(0, before.length - sep.length);
  if (name !== '') el.append(part('name', name));
  if (sep !== '') el.append(part('sep', sep));
  el.append(figure);
  const after = at < 0 ? '' : words.slice(at + slot);
  if (after !== '') el.append(part('name', after));
}

/** A figure that reads left to right in any widget: its sign stays before it. */
function ltr(text: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.dir = 'ltr';
  span.textContent = text;
  return span;
}

/** On a profit's figure, a position's or a fill's: a look may set it strong. */
const PNL_CLASS = 'tcw-account-pnl';

/** A signed figure's colour: a gain up, a loss down, what reads as nothing neither. */
function toneClass(figure: string): string {
  const tone = toneOf(figure);
  return tone ? `tcw-account-${tone}` : '';
}

/**
 * The account at the bottom of the widget: open positions with their profit
 * and loss, working orders, and the fills so far, each with its actions
 * (close, reverse, cancel), a button for a new order, and the open and
 * realised P&L in its head on every tab. On a phone each row is a card.
 */
export class WidgetAccountPanel {
  private el: HTMLElement;
  private tabButtons = new Map<Tab, HTMLButtonElement>();
  private tabLabels = new Map<Tab, string>();
  private tabCounts = new Map<Tab, HTMLSpanElement>();
  private totalsEl: HTMLDivElement;
  private content: HTMLDivElement;
  private tab: Tab = 'positions';
  private snapshot: AccountSnapshot = { positions: [], orders: [], fills: [], price: null };
  /** The decimals of each other symbol's prices, read from its rows: the most seen, so a tick never narrows a column. */
  private readonly otherDecimals = new Map<string, number>();
  /** The symbol of each order the rows have known, for the Log's rows, which name orders only: kept when the order goes. */
  private readonly orderSymbols = new Map<string, string>();
  private open = false;
  private live: LiveCells[] = [];

  /** The panel's own element. */
  get element(): HTMLElement {
    return this.el;
  }

  constructor(host: HTMLElement, private readonly callbacks: AccountPanelCallbacks, private readonly t: Translator = EN_TRANSLATOR) {
    this.el = document.createElement('section');
    this.el.className = 'tcw-account';
    this.el.hidden = true;
    this.el.setAttribute('aria-label', this.t('account.title'));

    const head = document.createElement('div');
    head.className = 'tcw-account-head';
    const tabs = document.createElement('div');
    tabs.className = 'tcw-account-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.addEventListener('keydown', (e) => this.onTabKey(e));
    for (const tab of TABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tcw-account-tab';
      btn.setAttribute('role', 'tab');
      btn.id = `tcw-account-tab-${tab}`;
      const label = document.createElement('span');
      label.className = 'tcw-account-tab-label';
      label.textContent = this.t(`account.${tab}` as MessageKey);
      const count = document.createElement('span');
      count.className = 'tcw-account-count';
      btn.append(label, count);
      btn.addEventListener('click', () => this.selectTab(tab));
      this.tabButtons.set(tab, btn);
      this.tabLabels.set(tab, label.textContent);
      this.tabCounts.set(tab, count);
      tabs.appendChild(btn);
    }
    this.totalsEl = document.createElement('div');
    this.totalsEl.className = 'tcw-account-totals';
    const newOrder = document.createElement('button');
    newOrder.type = 'button';
    newOrder.className = 'tcw-account-new';
    markPart(newOrder, 'orderTicket');
    newOrder.innerHTML = createIcon('plus', 13);
    newOrder.append(this.t('account.newOrder'));
    newOrder.addEventListener('click', () => this.callbacks.onNewOrder());
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'tcw-tree-close';
    close.setAttribute('aria-label', this.t('account.close'));
    close.innerHTML = createIcon('x', 14);
    close.addEventListener('click', () => this.closePanel());
    head.append(tabs, this.totalsEl, newOrder, close);

    this.content = document.createElement('div');
    this.content.className = 'tcw-account-body';
    this.content.setAttribute('role', 'tabpanel');
    this.el.append(head, this.content);
    host.appendChild(this.el);
    this.renderTabs();
  }

  isOpen(): boolean {
    return this.open;
  }

  toggle(): void {
    if (this.open) this.closePanel();
    else this.openPanel();
  }

  openPanel(): void {
    this.open = true;
    this.el.hidden = false;
    this.render();
    this.callbacks.onToggle?.(true);
  }

  closePanel(): void {
    if (!this.open) return;
    this.open = false;
    this.el.hidden = true;
    this.callbacks.onToggle?.(false);
  }

  /**
   * New positions, orders, fills or price; the tabs' counts and the totals
   * follow, the open tab redraws. A new price alone only rewrites the price
   * and P&L cells and the open total, so a tick never takes a button from
   * under the pointer or the focus.
   */
  update(snapshot: AccountSnapshot): void {
    const before = this.snapshot;
    this.snapshot = snapshot;
    this.readOtherSymbols();
    const rowsSame = sameRows(before.positions, snapshot.positions)
      && sameRows(before.orders, snapshot.orders)
      && sameRows(before.fills, snapshot.fills)
      // Another symbol shown: other rows are the chart's own, and are valued by its price.
      && before.symbol === snapshot.symbol
      && before.realisedPnl === snapshot.realisedPnl
      && before.multiplier === snapshot.multiplier
      && sameLog(before.log, snapshot.log);
    if (rowsSame) {
      if (before.price !== snapshot.price || !sameAccount(before.account, snapshot.account)) {
        this.renderTotals();
        if (this.open && this.tab === 'positions') this.patchPrices();
      }
      return;
    }
    this.renderTabs();
    if (this.open) this.render();
  }

  /** The rows written again as they are: what writes their prices changed (the symbol's decimals), and no row did. */
  rewrite(): void {
    this.renderTabs();
    if (this.open) this.render();
  }

  destroy(): void {
    this.el.remove();
  }

  private selectTab(tab: Tab): void {
    this.tab = tab;
    this.renderTabs();
    this.render();
  }

  /** Left and Right move between the tabs. */
  private onTabKey(e: KeyboardEvent): void {
    const at = TABS.indexOf(this.tab);
    const next = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : -2;
    if (next === -2) return;
    e.preventDefault();
    const tab = TABS[(next + TABS.length) % TABS.length];
    this.selectTab(tab);
    this.tabButtons.get(tab)?.focus();
  }

  private renderTabs(): void {
    const counts: Record<Tab, number> = {
      positions: this.snapshot.positions.length,
      orders: this.snapshot.orders.length,
      history: this.snapshot.fills.length,
      log: this.snapshot.log?.length ?? 0,
    };
    for (const [tab, btn] of this.tabButtons) {
      const selected = tab === this.tab;
      this.tabCounts.get(tab)!.textContent = String(counts[tab]);
      // "Positions (1)": a reader hears the count as part of the name, not run into it.
      btn.setAttribute('aria-label', `${this.tabLabels.get(tab)} (${counts[tab]})`);
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
      if (selected) this.content.setAttribute('aria-labelledby', btn.id);
    }
    this.renderTotals();
  }

  /**
   * The account's balance, equity and free margin (from a broker that keeps
   * them) and its margin level while positions hold margin, the open P&L
   * (with positions and a price) and the realised (once there are fills or
   * a figure), on every tab.
   */
  private renderTotals(): void {
    const { positions, fills, realisedPnl, account } = this.snapshot;
    const totals: HTMLElement[] = [];
    if (account) {
      totals.push(this.sum('account.balance', account.balance), this.sum('account.equity', account.equity), this.sum('account.freeMargin', account.freeMargin));
      if (account.marginLevel !== undefined && Number.isFinite(account.marginLevel)) totals.push(this.sum('account.marginLevel', account.marginLevel, this.level(account.marginLevel)));
    }
    // The broker's own figure when it keeps the account; else the rows' sum.
    const open = account && positions.length > 0 ? account.unrealisedPnl : positions.reduce<number | null>((sum, p) => {
      const pnl = this.pnlOf(p);
      return pnl === null ? sum : (sum ?? 0) + pnl.pnl;
    }, null);
    if (open !== null) {
      const total = this.total('account.openPnl', open);
      // The figure a trader looks for first: a look may set it first and strong.
      total.classList.add('tcw-account-open');
      totals.push(total);
    }
    if (fills.length > 0 || (realisedPnl !== undefined && realisedPnl !== 0)) {
      totals.push(this.total('account.realised', realisedPnl ?? fills.reduce((sum, f) => sum + (f.pnl ?? 0), 0)));
    }
    this.totalsEl.replaceChildren(...totals);
  }

  private multiplier(): number {
    const m = this.snapshot.multiplier;
    return m !== undefined && Number.isFinite(m) && m > 0 ? m : 1;
  }

  /** Whether an order, a position or a fill is of the symbol the chart shows: its own says so, or it names none, or the chart's is not told. */
  private ofChart(item: { symbol?: string }): boolean {
    const shown = this.snapshot.symbol;
    return shown === undefined || item.symbol === undefined || sameSymbol(item.symbol, shown);
  }

  /** Each other symbol's decimals, from every price its rows carry, and which symbol each order is of. */
  private readOtherSymbols(): void {
    const { positions, orders, fills } = this.snapshot;
    const prices = new Map<string, number[]>();
    const add = (item: { symbol?: string }, ...values: (number | undefined)[]) => {
      if (item.symbol === undefined || this.ofChart(item)) return;
      const key = symbolKey(item.symbol);
      const list = prices.get(key) ?? [];
      for (const v of values) if (v !== undefined) list.push(v);
      prices.set(key, list);
    };
    for (const p of positions) add(p, p.entryPrice, p.stopLoss, p.takeProfit, positionMark(p) ?? undefined, ...(p.takeProfits ?? []).map((l) => l.price));
    for (const o of orders) add(o, o.price, o.stopPrice, o.stopLoss, o.takeProfit, ...(o.takeProfits ?? []).map((l) => l.price));
    for (const f of fills) add(f, f.price);
    for (const [symbol, list] of prices) {
      const read = decimalsOfPrices(list);
      if (read !== undefined) this.otherDecimals.set(symbol, Math.max(this.otherDecimals.get(symbol) ?? 0, read));
    }
    for (const item of [...orders, ...fills.map((f) => ({ id: f.orderId, symbol: f.symbol }))]) {
      if (item.symbol !== undefined) this.orderSymbols.set(item.id, item.symbol);
    }
  }

  /**
   * A price of a row: in the chart's format for the chart's symbol; another symbol's in its own
   * decimals, or those its prices have, where the chart's would write a coin's 0.00000382 as 0.00.
   */
  private priceOf(item: { symbol?: string }, value: number, resting = false): string {
    if (this.ofChart(item)) return (resting ? this.callbacks.formatOrderPrice?.(value) : undefined) ?? this.callbacks.formatPrice(value);
    const symbol = item.symbol!;
    // Its information by its name as written, else by its ticker (a row of "BINANCE:PEPEUSDT", a list of "PEPEUSDT").
    const own = this.callbacks.pricePrecisionOf?.(symbol) ?? this.callbacks.pricePrecisionOf?.(tickerOf(symbol));
    const decimals = own !== undefined && Number.isInteger(own) && own >= 0 ? Math.min(own, MAX_PRICE_DECIMALS) : this.otherDecimals.get(symbolKey(symbol));
    if (decimals === undefined) return this.callbacks.formatPrice(value);
    return this.callbacks.formatNumber ? this.callbacks.formatNumber(value, decimals) : value.toFixed(decimals);
  }

  /** Whether the rows name their symbols: once one of them is of another symbol than the chart's. */
  private namesSymbols(): boolean {
    const { positions, orders, fills } = this.snapshot;
    return [...positions, ...orders, ...fills].some((item) => !this.ofChart(item));
  }

  /** A row's symbol as its first cell reads: the ticker, without the venue before it; the chart's for one that names none. */
  private symbolText(item: { symbol?: string }): string {
    const symbol = item.symbol ?? this.snapshot.symbol;
    return symbol === undefined ? NONE : tickerOf(symbol);
  }

  /**
   * The price a position is valued at: the adapter's own price for it where it gives one, which
   * is what the account's total is counted at; without, the chart's latest for a position of the
   * symbol it shows, and none for one of another (the chart's price is not its own).
   */
  private markOf(position: TradingPosition): number | null {
    const mark = positionMark(position);
    if (mark !== null) return mark;
    return this.ofChart(position) ? this.snapshot.price : null;
  }

  /**
   * A position's open profit and loss at its own price, by its own multiplier where the adapter
   * says one. Without, the chart's market's for a position of the chart's symbol, and none for
   * another symbol's.
   */
  private pnlOf(position: TradingPosition): ReturnType<typeof positionPnl> {
    const own = position.multiplier;
    const multiplier = own !== undefined && Number.isFinite(own) && own > 0 ? own : this.ofChart(position) ? this.multiplier() : 1;
    return positionPnl(position, this.markOf(position), multiplier);
  }

  /** A sum of money that is no profit or loss: its words and the figure, in no tone; a debt reads with its minus. */
  private sum(key: MessageKey, value: number, written?: string): HTMLElement {
    const el = document.createElement('span');
    el.className = 'tcw-account-total tcw-account-sum';
    const words = this.t(key);
    const at = words.indexOf(AMOUNT_SLOT);
    const figure = ltr(written ?? (value < 0 ? `-${this.money(-value)}` : this.money(value)));
    writeTotal(el, words, at, AMOUNT_SLOT.length, figure);
    return el;
  }

  /** A total: its words, the figure in them read left to right ("+6.00", never "6.00+"); after them, if they have no place for it. */
  private total(key: MessageKey, value: number): HTMLElement {
    const el = document.createElement('span');
    const amount = this.amount(value);
    el.className = `tcw-account-total ${toneClass(amount)}`.trim();
    const words = this.t(key);
    const at = words.indexOf(PNL_SLOT);
    const figure = ltr(amount);
    writeTotal(el, words, at, PNL_SLOT.length, figure);
    return el;
  }

  private render(): void {
    // The button in use keeps focus through the rebuild (the same action on the same row).
    const active = document.activeElement;
    const focused = active instanceof HTMLElement && this.content.contains(active) ? active.dataset.focusKey : undefined;
    this.live = [];
    if (this.tab === 'positions') this.renderPositions();
    else if (this.tab === 'orders') this.renderOrders();
    else if (this.tab === 'history') this.renderHistory();
    else this.renderLog();
    if (focused) [...this.content.querySelectorAll<HTMLElement>('[data-focus-key]')].find((el) => el.dataset.focusKey === focused)?.focus();
  }

  /** The price and P&L cells, rewritten in place. */
  private patchPrices(): void {
    for (const cells of this.live) {
      const price = this.markOf(cells.position);
      cells.price.textContent = price === null ? NONE : this.priceOf(cells.position, price);
      this.writePnl(cells.pnl, this.pnlOf(cells.position));
    }
  }

  private amount(value: number): string {
    return signed(this.money(Math.abs(value)), value, this.money(0));
  }

  private money(value: number): string {
    return this.callbacks.formatAmount ? this.callbacks.formatAmount(value) : value.toFixed(2);
  }

  /** A margin level as a percent: the equity's part of the margin held. */
  private level(value: number): string {
    const percent = value * 100;
    const figure = this.callbacks.formatNumber ? this.callbacks.formatNumber(Math.abs(percent), MARGIN_LEVEL_DECIMALS) : Math.abs(percent).toFixed(MARGIN_LEVEL_DECIMALS);
    return `${percent < 0 ? '-' : ''}${figure}%`;
  }

  private percent(value: number): string {
    const figure = (v: number) => (this.callbacks.formatNumber ? this.callbacks.formatNumber(v, 2) : v.toFixed(2));
    return `${signed(figure(Math.abs(value)), value, figure(0))}%`;
  }

  private writePnl(span: HTMLSpanElement, result: { pnl: number; pct: number } | null): void {
    if (result === null) {
      span.className = PNL_CLASS;
      span.textContent = NONE;
      return;
    }
    const amount = this.amount(result.pnl);
    span.className = `${PNL_CLASS} ${toneClass(amount)}`.trim();
    span.textContent = `${amount} · ${this.percent(result.pct)}`;
  }

  /**
   * A table of `rows` under `columns`, each cell named by its column (a phone
   * shows rows as cards); else what is empty. Its roles are set, not left to
   * the elements: a card's `display` takes a table's away in some browsers.
   */
  private table(columns: readonly Column[], rows: readonly (readonly (string | HTMLElement)[])[], empty: MessageKey): HTMLTableElement | null {
    if (rows.length === 0) {
      const p = document.createElement('p');
      p.className = 'tcw-account-empty';
      p.textContent = this.t(empty);
      this.content.replaceChildren(p);
      return null;
    }
    const labels = columns.map((c) => (c.key ? this.t(c.key) : ''));
    const table = document.createElement('table');
    table.className = 'tcw-account-table';
    table.setAttribute('role', 'table');
    const head = table.createTHead().insertRow();
    head.setAttribute('role', 'row');
    columns.forEach((column, i) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.setAttribute('role', 'columnheader');
      th.textContent = labels[i];
      if (column.num) th.className = 'tcw-num';
      head.appendChild(th);
    });
    const body = table.createTBody();
    for (const cells of rows) {
      const tr = body.insertRow();
      tr.setAttribute('role', 'row');
      cells.forEach((cell, i) => {
        const td = tr.insertCell();
        td.setAttribute('role', 'cell');
        td.dataset.label = labels[i];
        if (columns[i].num) td.className = 'tcw-num';
        if (typeof cell === 'string') td.textContent = cell;
        else td.appendChild(cell);
      });
    }
    this.content.replaceChildren(table);
    return table;
  }

  /** Long or Short for a position; Buy or Sell for an order or a fill (closing a long is a sell). */
  private sideCell(side: 'buy' | 'sell', kind: 'position' | 'trade' = 'position'): HTMLElement {
    const span = document.createElement('span');
    span.className = `tcw-account-side tcw-account-${side}`;
    span.textContent = this.sideText(side, kind);
    return span;
  }

  private sideText(side: 'buy' | 'sell', kind: 'position' | 'trade'): string {
    if (kind === 'trade') return this.t(side === 'buy' ? 'ticket.buy' : 'ticket.sell');
    return this.t(side === 'buy' ? 'account.long' : 'account.short');
  }

  private actions(...buttons: { icon: string; label: string; key: string; run: () => void; danger?: boolean }[]): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'tcw-account-actions';
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tcw-tree-btn${b.danger ? ' tcw-tree-del' : ''}`;
      btn.setAttribute('aria-label', b.label);
      btn.title = b.label;
      btn.dataset.focusKey = b.key;
      btn.innerHTML = createIcon(b.icon, 14);
      btn.addEventListener('click', b.run);
      wrap.appendChild(btn);
    }
    return wrap;
  }

  /**
   * The take-profit cell: the target, or with take-profit levels the
   * nearest of them and how many more targets there are, the take-profit
   * that closes the rest among them ("110.00 +2").
   */
  private target(of: Pick<TradingPosition, 'takeProfit' | 'takeProfits' | 'symbol'>): string {
    const levels = of.takeProfits ?? [];
    if (levels.length === 0) return this.price(of, of.takeProfit);
    const more = levels.length - 1 + (of.takeProfit !== undefined ? 1 : 0);
    const first = this.priceOf(of, levels[0].price);
    return more > 0 ? `${first} +${more}` : first;
  }

  /** How long an order works, with a dated order's date after it. */
  private timeInForceText(order: TradingOrder): string {
    if (!order.timeInForce) return NONE;
    const name = this.t(`ticket.tif.${known(TIME_IN_FORCE, order.timeInForce, 'gtc')}` as MessageKey);
    return order.timeInForce === 'gtd' && writable(order.expireTime) ? `${name} · ${this.callbacks.formatTime(order.expireTime)}` : name;
  }

  private price(item: { symbol?: string }, value: number | undefined): string {
    return value === undefined ? NONE : this.priceOf(item, value);
  }

  private renderPositions(): void {
    const named = this.namesSymbols();
    const pnls: HTMLSpanElement[] = [];
    const rows = this.snapshot.positions.map((p) => {
      const open = p.quantity - (p.closedQuantity ?? 0);
      const price = this.markOf(p);
      const pnl = ltr('');
      this.writePnl(pnl, this.pnlOf(p));
      pnls.push(pnl);
      // "Close position: Long 2 @ 100.00", so each row's buttons say which.
      const which = `${this.sideText(p.side, 'position')} ${open} @ ${this.priceOf(p, p.entryPrice)}`;
      return [
        ...(named ? [this.symbolText(p)] : []),
        this.sideCell(p.side),
        String(open),
        this.priceOf(p, p.entryPrice),
        price === null ? NONE : this.priceOf(p, price),
        this.price(p, p.stopLoss),
        this.target(p),
        pnl,
        // What is done about a position is done on reading its profit: the figures stand together, the profit last, and the buttons right after it.
        this.actions(
          { icon: 'arrowUpDown', label: `${this.t('account.reverse')}: ${which}`, key: `reverse:${p.id}`, run: () => this.callbacks.onReversePosition(p.id) },
          { icon: 'x', label: `${this.t('account.closePosition')}: ${which}`, key: `close:${p.id}`, run: () => this.callbacks.onClosePosition(p.id), danger: true },
        ),
      ];
    });
    const table = this.table(
      [
        ...this.symbolColumn(named),
        { key: 'account.side' }, { key: 'account.quantity', num: true }, { key: 'account.entry', num: true },
        { key: 'account.price', num: true }, { key: 'account.stopLoss', num: true },
        { key: 'account.takeProfit', num: true }, { key: 'account.pnl', num: true }, { key: null },
      ],
      rows,
      'account.noPositions',
    );
    if (!table) return;
    const trs = [...table.tBodies[0].rows];
    const priceColumn = PRICE_COLUMN + (named ? 1 : 0);
    this.snapshot.positions.forEach((position, i) => this.live.push({ position, price: trs[i].cells[priceColumn], pnl: pnls[i] }));
  }

  /** The column that names each row's symbol, when they are named. */
  private symbolColumn(named: boolean): Column[] {
    return named ? [{ key: 'watchlist.columnSymbol' }] : [];
  }

  private renderOrders(): void {
    const named = this.namesSymbols();
    const formatPrice = (o: TradingOrder, value: number) => this.priceOf(o, value, true);
    const rows = this.snapshot.orders.map((o) => {
      const type = known(ORDER_TYPES, o.type, 'limit');
      // A stop-limit's two prices, its stop before its limit as its name has them: one figure, left to right in any row.
      const stop = o.type === 'stopLimit' && o.stopPrice !== undefined && Number.isFinite(o.stopPrice) && o.stopPrice !== o.price ? o.stopPrice : null;
      // Filled of the whole, once a part of it has filled, as its tag on the chart says: one figure, left to right in any row.
      const quantity = orderQuantityText(o, ' / ');
      const which = `${this.sideText(o.side, 'trade')} ${o.quantity} @ ${formatPrice(o, o.price)}`;
      return [
        ...(named ? [this.symbolText(o)] : []),
        this.sideCell(o.side, 'trade'),
        this.orderTypeText(o, type),
        quantity === String(o.quantity) ? quantity : ltr(quantity),
        stop === null ? formatPrice(o, o.price) : ltr(`${formatPrice(o, stop)} / ${formatPrice(o, o.price)}`),
        this.price(o, o.stopLoss),
        this.target(o),
        this.timeInForceText(o),
        this.actions({ icon: 'x', label: `${this.t('account.cancelOrder')}: ${which}`, key: `cancel:${o.id}`, run: () => this.callbacks.onCancelOrder(o.id), danger: true }),
      ];
    });
    this.table(
      [
        ...this.symbolColumn(named),
        { key: 'account.side' }, { key: 'ticket.type' }, { key: 'account.quantity', num: true }, { key: 'account.price', num: true },
        { key: 'account.stopLoss', num: true }, { key: 'account.takeProfit', num: true }, { key: 'ticket.timeInForce' }, { key: null },
      ],
      rows,
      'account.noOrders',
    );
  }

  /**
   * An order's type, then where it stands with the broker where it is not simply working (and why
   * one was refused, all of it), then OCO for one of a group where one cancels the others: as its
   * tag on the chart says.
   */
  private orderTypeText(order: TradingOrder, type: (typeof ORDER_TYPES)[number]): string {
    const parts = [this.t(`ticket.type.${type}` as MessageKey)];
    // One it does not know, from an untyped adapter, says nothing, as on its tag.
    const state = ORDER_STATES.find((known) => known === order.state) ?? null;
    if (state !== null) {
      const word = this.t(`account.state.${state}` as MessageKey);
      const reason = state === 'rejected' && typeof order.rejectReason === 'string' ? order.rejectReason.trim() : '';
      parts.push(reason === '' ? word : `${word}: ${reason}`);
    }
    if (order.ocoGroup) parts.push(this.t('account.oco'));
    return parts.join(' · ');
  }

  private renderHistory(): void {
    const { formatTime } = this.callbacks;
    const named = this.namesSymbols();
    // The newest first.
    const rows = [...this.snapshot.fills].reverse().map((f) => {
      const pnl = ltr('');
      if (f.pnl !== undefined) {
        pnl.textContent = this.amount(f.pnl);
        pnl.className = `${PNL_CLASS} ${toneClass(pnl.textContent)}`.trim();
      } else {
        pnl.textContent = NONE;
      }
      return [
        ...(named ? [this.symbolText(f)] : []),
        formatTime(f.time),
        this.sideCell(f.side, 'trade'),
        String(f.quantity),
        this.priceOf(f, f.price, true),
        this.t(`account.reason.${known(REASONS, f.reason, 'order')}` as MessageKey),
        pnl,
      ];
    });
    this.table(
      [
        ...this.symbolColumn(named),
        { key: 'account.time' }, { key: 'account.side' }, { key: 'account.quantity', num: true },
        { key: 'account.price', num: true }, { key: 'account.reason' }, { key: 'account.pnl', num: true },
      ],
      rows,
      'account.noFills',
    );
  }

  /** What happened to the orders, the newest first: when, what, the order, and why for a fill or a refusal. */
  private renderLog(): void {
    const { formatTime } = this.callbacks;
    // An entry names its order only: its price in the order's symbol's decimals where the rows know it.
    const ofOrder = (entry: ActivityEntry) => ({ symbol: entry.orderId === undefined ? undefined : this.orderSymbols.get(entry.orderId) });
    const rows = [...(this.snapshot.log ?? [])].reverse().map((entry) => [
      formatTime(entry.time),
      this.t(`account.event.${known(EVENTS, entry.kind, 'placed')}` as MessageKey),
      entry.side ? this.sideCell(entry.side, 'trade') : NONE,
      entry.quantity !== undefined ? String(entry.quantity) : NONE,
      entry.price !== undefined ? this.priceOf(ofOrder(entry), entry.price, true) : NONE,
      // A refusal's own words; a fill's reason.
      entry.message ?? (entry.reason ? this.t(`account.reason.${known(REASONS, entry.reason, 'order')}` as MessageKey) : NONE),
    ]);
    this.table(
      [
        { key: 'account.time' }, { key: 'account.event' }, { key: 'account.side' }, { key: 'account.quantity', num: true },
        { key: 'account.price', num: true }, { key: 'account.reason' },
      ],
      rows,
      'account.noLog',
    );
  }
}
