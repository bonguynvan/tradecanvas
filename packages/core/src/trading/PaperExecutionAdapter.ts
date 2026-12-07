import type {
  OrderContext,
  AccountSummary,
  ExecutionAdapter,
  ExecutionConfig,
  ExecutionEventType,
  ExecutionListener,
  FillEvent,
  FillReason,
  MarginCall,
  ConnectionState,
  TradingOrder,
  TradingPosition,
  OrderLabel,
  OrderType,
  OrderPlaceIntent,
  OrderModifyIntent,
  OrderCancelIntent,
  PositionModifyIntent,
  PositionCloseIntent,
  PositionReverseIntent,
  TakeProfitLevel,
} from '@tradecanvas/commons';
import { sameSymbol } from '@tradecanvas/commons';

export interface PaperExecutionOptions {
  /** Mark price used to fill market orders before `setMarkPrice` is called. */
  markPrice?: number;
  /**
   * How fills become positions. `'hedge'` (the default): each filled order
   * opens a position of its own, a buy beside a sell. `'net'`: there is one
   * position, as on a futures account: a fill the same way adds to it at the
   * average of their prices, a fill the other way takes from it and realises
   * that part, and a larger one turns it round.
   */
  positions?: 'hedge' | 'net';
  /**
   * The cash the account starts with. With it the account keeps its money
   * (`getAccount()`, the `account` event): closes move the balance, open
   * positions hold margin, and an order the free margin cannot carry is
   * refused. Without it there is no account, and any order is taken.
   */
  balance?: number;
  /** How many times the margin a position's value may be: 10 holds a tenth of it. Default 1, the whole value. */
  leverage?: number;
  /**
   * What a move of one in price is worth for one unit: a contract's multiplier. Without one the
   * account takes the market's of the chart it is connected to (`contractMultiplier`), and 1 with
   * no chart or no market.
   */
  multiplier?: number;
  /** What each fill costs, opening or closing. */
  commission?: PaperCommission;
  /**
   * The most of a limit order that fills at one price. A larger one fills
   * in parts, one at each price the account is told (`setMarkPrice`) that
   * reaches its limit, and works on for the rest: its `filledQuantity`
   * says how far it has got, each fill's `remaining` what it left. Of an
   * immediate-or-cancel order what fills at once fills and the rest is
   * dropped; a fill-or-kill order larger than this is refused. A market
   * order and a stop fill whole: the paper market takes them at the price
   * there is. Without it every order fills whole.
   */
  fillSize?: number;
  /**
   * Where the account is warned, as the equity's part of the margin its
   * positions hold (the margin level): `1` warns when the equity falls under
   * the margin. It says so once (the `marginCall` event), and again only
   * after the equity has been back over it. Nothing is closed. It is counted
   * as each price comes (`setMarkPrice`), after the orders and the stops the
   * price reached: a fill that brings the equity under the level is warned
   * of at the next price. Needs `balance`; without a level there is no
   * warning.
   */
  marginCallLevel?: number;
  /**
   * Where the account is stopped out, as the equity's part of the margin
   * held: `0.5` closes positions when the equity falls under half the
   * margin. They are closed at the price there is, the one losing most
   * first, until the account is back over the level or holds none (fills
   * with `reason: 'liquidation'`). Counted as each price comes, as the
   * warning is. The orders that wait are left working: one whose money has
   * gone is cancelled when its price comes, as ever. Needs `balance`;
   * without a level nothing is closed, and the equity may go under zero.
   */
  stopOutLevel?: number;
}

/** What a fill costs on the paper account: a part of its value and an amount a unit, and no less than `min`. */
export interface PaperCommission {
  /** A part of the fill's value: 0.001 is 0.1%. */
  rate?: number;
  /** An amount for each unit filled. */
  perUnit?: number;
  /** The least a fill costs. */
  min?: number;
}

const positive = (value: number | undefined): value is number => value !== undefined && Number.isFinite(value) && value > 0;

/**
 * `position` with its trailing stop brought to its distance behind `price`
 * (above it, for a short) when that is nearer than where the stop is: a stop
 * only ever tightens. The same position when it does not trail, the price is
 * not known, or the stop stays.
 */
function trailed(position: TradingPosition, price: number): TradingPosition {
  const distance = position.trailingStop;
  if (distance === undefined || !(distance > 0) || !Number.isFinite(price) || !(price > 0)) return position;
  const long = position.side === 'buy';
  const at = long ? price - distance : price + distance;
  const current = position.stopLoss;
  if (current !== undefined && (long ? at <= current : at >= current)) return position;
  return { ...position, stopLoss: at };
}

/**
 * Reference in-memory `ExecutionAdapter`: virtual fills, a position per
 * filled order (or one net position, `positions: 'net'`), and pending
 * limit/stop orders triggered via `setMarkPrice()`. A stop-limit becomes a
 * limit at its stop; of a group where one cancels the others (`ocoGroup`)
 * the first to fill cancels the rest; an order ends at its date (`'gtd'`) or
 * is refused unless it fills at once (`'ioc'`, `'fok'`); a limit order
 * larger than the market fills at one price (`fillSize`) fills in parts.
 * SL/TP auto-close
 * when the mark crosses them. Every fill is reported, closes included (with
 * the profit or loss they realise), so a host can keep a trade history. An
 * account with money can be warned as its equity falls against its margin
 * (`marginCallLevel`) and stopped out (`stopOutLevel`).
 *
 * The safe sandbox for demos and tests, and the shape real broker adapters
 * mirror. No network, no real money.
 */
export class PaperExecutionAdapter implements ExecutionAdapter {
  readonly name = 'paper';

  private state: ConnectionState = 'disconnected';
  private listeners = new Map<ExecutionEventType, Set<ExecutionListener>>();
  private orders: TradingOrder[] = [];
  private positions: TradingPosition[] = [];
  private markPrice: number;
  /** The mark's time (ms), when the caller gives one (a replay). */
  private markTime: number | undefined;
  private seq = 0;
  /**
   * The latest price of each symbol the account was given one of. With none (an account told no
   * symbols) it is one market, as it was: everything is worked and valued at `markPrice`.
   */
  private marks = new Map<string, number>();
  /** The best bid and ask of each symbol the account was given a quote of: what a market order of it trades at. */
  private quotes = new Map<string, TradeQuote>();
  /** The quote of everything held, given with no symbol; null: none. */
  private quote: TradeQuote | null = null;
  /** The symbol the price now being worked is of: only its orders and positions are worked by it. Undefined: all are. */
  private working: string | undefined;
  /** The orders placed, by the id they came with: one sent again is the order it was. */
  private placedById = new Map<string, TradingOrder>();
  private readonly net: boolean;
  /** The cash, when the account keeps its money; null: no account. */
  private balance: number | null;
  private realised = 0;
  private commissionPaid = 0;
  private readonly leverage: number;
  private multiplier: number;
  /** Whether the host gave a multiplier of its own, which the chart's market's then leaves alone. */
  private readonly ownMultiplier: boolean;
  /** What each waiting order's price was worth when it was placed, by its id. */
  private readonly orderWorth = new Map<string, number>();
  /** Whether a chart has said a multiplier: positions carry theirs from then on, a 1 too. */
  private everSaid = false;
  /** What each position's price was worth when it opened, by its id. */
  private readonly openedWorth = new Map<string, number>();
  /** What a closing fill's price is worth, for its commission once its position is gone. */
  private readonly fillWorth = new WeakMap<FillEvent, number>();
  private readonly commission: PaperCommission;
  /** The account as last told, to tell it again only when it changed. */
  private accountTold = '';
  private readonly marginCallLevel: number | null;
  private readonly stopOutLevel: number | null;
  /** The warning is out: no other until the equity has been back over the level. */
  private called = false;
  /** The most of a limit order that fills at one price; null: all of it. */
  private readonly fillSize: number | null;
  /** The position each part-filled order is building, where every order has one of its own: its next part adds to it. */
  private readonly building = new Map<string, string>();

  /**
   * The market's multiplier of the chart the account is connected to, taken when the account was
   * given none of its own: its margin, its profit and its commission are then in the money the
   * chart and the panel count in. None, or one that is no multiplier, is 1. It is for the orders
   * placed from now on: an order keeps what its price was worth when it was placed, and a
   * position what it opened with (`TradingPosition.multiplier`), so a chart shown another market
   * or another symbol revalues nothing. An order given its own beside it (`placeOrder`'s second argument,
   * which a chart reads as the order leaves) is counted by that, so charts that share an account
   * each place at their own market's.
   */
  setMultiplier(multiplier: number | undefined, _symbol?: string): void {
    if (this.ownMultiplier) return;
    if (!this.everSaid) {
      // What is open was opened at the account's own count: said on each position, now that one is told.
      this.everSaid = true;
      this.positions = this.positions.map((p) => (p.multiplier === undefined ? { ...p, multiplier: this.multiplierOf(p) } : p));
    }
    this.multiplier = positive(multiplier) ? multiplier : 1;
  }

  /** What is kept of orders and positions that are gone is dropped: a long session keeps what is live. */
  private forget(): void {
    for (const id of [...this.orderWorth.keys()]) if (!this.orders.some((o) => o.id === id)) this.orderWorth.delete(id);
    for (const id of [...this.openedWorth.keys()]) if (!this.positions.some((p) => p.id === id)) this.openedWorth.delete(id);
  }

  /** What a price is worth for a position: what it was when it opened. */
  private multiplierOf(position: TradingPosition): number {
    if (positive(position.multiplier)) return position.multiplier;
    return this.openedWorth.get(position.id) ?? this.multiplier;
  }

  constructor(options: PaperExecutionOptions = {}) {
    this.markPrice = options.markPrice ?? 0;
    this.net = options.positions === 'net';
    this.balance = options.balance !== undefined && Number.isFinite(options.balance) ? options.balance : null;
    this.leverage = positive(options.leverage) ? options.leverage : 1;
    this.ownMultiplier = positive(options.multiplier);
    this.multiplier = positive(options.multiplier) ? options.multiplier : 1;
    this.commission = options.commission ?? {};
    this.marginCallLevel = positive(options.marginCallLevel) ? options.marginCallLevel : null;
    this.stopOutLevel = positive(options.stopOutLevel) ? options.stopOutLevel : null;
    this.fillSize = positive(options.fillSize) ? options.fillSize : null;
  }

  /** The account's money now, or null when it keeps none (no `balance` was given). */
  getAccount(): AccountSummary | null {
    if (this.balance === null) return null;
    let unrealisedPnl = 0;
    let marginUsed = 0;
    for (const p of this.positions) {
      const open = p.quantity - (p.closedQuantity ?? 0);
      const mark = this.markOf(p);
      if (mark > 0) unrealisedPnl += (mark - p.entryPrice) * open * (p.side === 'buy' ? 1 : -1) * this.multiplierOf(p);
      marginUsed += this.marginOf(open, p.entryPrice, this.multiplierOf(p));
    }
    const equity = this.balance + unrealisedPnl;
    const account: AccountSummary = { balance: this.balance, equity, unrealisedPnl, realisedPnl: this.realised, marginUsed, freeMargin: equity - marginUsed, commission: this.commissionPaid };
    // No level with no margin held: there is nothing the equity is a part of.
    if (marginUsed > 0) account.marginLevel = equity / marginUsed;
    return account;
  }

  /** What a position of `quantity` at `price` holds of the account, a price worth `multiplier`. */
  private marginOf(quantity: number, price: number, multiplier: number): number {
    return (quantity * price * multiplier) / this.leverage;
  }

  /** What a fill of `quantity` at `price` costs. */
  private commissionOf(quantity: number, price: number, multiplier: number): number {
    const { rate, perUnit, min } = this.commission;
    const cost = (positive(rate) ? quantity * price * multiplier * rate : 0) + (positive(perUnit) ? quantity * perUnit : 0);
    return Math.max(cost, positive(min) ? min : 0);
  }

  /** Tell the account, when it changed since it was last told. */
  private tellAccount(): void {
    const account = this.getAccount();
    if (!account) return;
    // Back over the level, or holding nothing: the next fall under it is warned of again.
    if (!this.under(account, this.marginCallLevel)) this.called = false;
    const told = JSON.stringify(account);
    if (told === this.accountTold) return;
    this.accountTold = told;
    this.emit('account', account);
  }

  /** A fill's cost off the balance and on the fill; nothing written when it costs nothing. */
  private charge(fill: FillEvent): void {
    // A fill of a position costs by the position's multiplier; one that opened none, by its symbol's.
    const held = fill.positionId === undefined ? undefined : this.positions.find((p) => p.id === fill.positionId);
    const cost = this.commissionOf(fill.quantity, fill.price, this.fillWorth.get(fill) ?? (held ? this.multiplierOf(held) : this.orderWorth.get(fill.orderId) ?? this.multiplier));
    if (!(cost > 0)) return;
    fill.commission = cost;
    this.commissionPaid += cost;
    if (this.balance !== null) this.balance -= cost;
  }

  /** What a closed part made or lost, into the balance. */
  private realise(pnl: number): void {
    this.realised += pnl;
    if (this.balance !== null) this.balance += pnl;
  }

  /**
   * Why the account cannot carry `order` filled at `price`, or null when it
   * can (or keeps no money). It needs the margin of what it opens and its
   * commission; what it closes of a net position frees that part's margin.
   */
  private cannotCarry(order: TradingOrder, price: number): string | null {
    const account = this.getAccount();
    if (!account) return null;
    const held = this.net ? this.netPosition(order) : undefined;
    let opens = order.quantity;
    let freed = 0;
    if (held && held.side !== order.side) {
      const open = held.quantity - (held.closedQuantity ?? 0);
      const closes = Math.min(open, order.quantity);
      opens = order.quantity - closes;
      freed = this.marginOf(closes, held.entryPrice, this.multiplierOf(held));
    }
    const worth = held ? this.multiplierOf(held) : this.orderWorth.get(order.id) ?? this.multiplier;
    const needed = this.marginOf(opens, price, worth) + this.commissionOf(order.quantity, price, worth);
    return short(needed, account.freeMargin + freed);
  }

  /** The price an order is sized at: where it fills. A stop fills at its stop, the rest at their price. */
  private sizedAt(order: TradingOrder): number {
    return order.type === 'stop' ? order.stopPrice ?? order.price : order.price;
  }

  connect(_config: ExecutionConfig): void {
    this.state = 'connected';
    this.emit('connectionChange', this.state);
    this.emit('orders', this.orders);
    this.emit('positions', this.positions);
    this.tellAccount();
  }

  disconnect(): void {
    this.state = 'disconnected';
    this.emit('connectionChange', this.state);
  }

  getConnectionState(): ConnectionState {
    return this.state;
  }

  /**
   * Feed the latest traded price, and its time (fills are stamped with it: a
   * replay's fills land on the replayed bars; without one, fills are stamped
   * now); fills triggered limit/stop orders and SL/TP.
   *
   * `symbol` says what the price is of: only the orders and positions of that
   * symbol (and those that name none) are worked by it, and each position is
   * valued at its own symbol's latest price. Left out, the account is one
   * market: the price is of everything it holds.
   */
  setMarkPrice(price: number, time?: number, symbol?: string): void {
    this.markPrice = price;
    this.markTime = time !== undefined && Number.isFinite(time) ? time : undefined;
    // A price that names no symbol is the price of everything held: what was known by symbol is known no more.
    if (symbol === undefined) this.marks.clear();
    else {
      // One price a symbol, the latest, under whichever of its names it came.
      for (const known of [...this.marks.keys()]) if (sameSymbol(known, symbol)) this.marks.delete(known);
      this.marks.set(symbol, price);
    }
    this.working = symbol;
    try {
      this.expireOrders();
      this.checkPendingOrders();
      this.checkStops();
    } finally {
      this.working = undefined;
    }
    // What the orders and the stops left is what the margin is counted on.
    this.warnOfMargin();
    this.stopOut();
    this.tellAccount();
  }

  /**
   * Feed the best bid and ask: a market order then buys at the ask and sells at the bid, as the
   * buttons and the ticket show it, and a position is closed or turned round at the side that
   * takes it out (a long at the bid). Without both sides, with a bid over its ask, or with null,
   * there is no quote, and a market order fills at the last traded price (`setMarkPrice`), as
   * before. Limit orders, stops and what positions are worth stay on the last traded price.
   *
   * `symbol` says what the quote is of, as for `setMarkPrice`; left out, it is of everything held.
   * A quote of a symbol replaces one of everything, and an order or a position that names no
   * symbol then has none. A quote stands until another or null replaces it: a feed that stops
   * sending them should say null.
   */
  setQuote(quote: { bid?: number; ask?: number } | null, symbol?: string): void {
    const pair = tradeQuote(quote);
    if (symbol === undefined) {
      this.quotes.clear();
      this.quote = pair;
      return;
    }
    for (const known of [...this.quotes.keys()]) if (sameSymbol(known, symbol)) this.quotes.delete(known);
    if (!pair) return;
    // Quoted by symbol, the account is quoted symbol by symbol: a quote of everything is of none now.
    this.quote = null;
    this.quotes.set(symbol, pair);
  }

  /** The quote an order or a position trades at: its symbol's, or the one of everything; null with none. */
  private quoteOf(item: { symbol?: string }): TradeQuote | null {
    const symbol = item.symbol;
    if (symbol === undefined || this.quotes.size === 0) return this.quote;
    const named = this.quotes.get(symbol);
    if (named) return named;
    for (const [known, pair] of this.quotes) if (sameSymbol(known, symbol)) return pair;
    return null;
  }

  /** What a market order on this side trades at now: the ask to buy, the bid to sell, and the last trade with no quote. */
  private marketPrice(item: { symbol?: string }, side: 'buy' | 'sell'): number {
    const pair = this.quoteOf(item);
    if (pair) return side === 'buy' ? pair.ask : pair.bid;
    return this.markOf(item);
  }

  /** Whether the price being worked is this order's or position's: its symbol's, or it names none, or the price names none. */
  private mine(item: { symbol?: string }): boolean {
    return this.working === undefined || item.symbol === undefined || sameSymbol(item.symbol, this.working);
  }

  /**
   * The price an order or a position is valued at: its own symbol's latest, 0 with none of it yet.
   * Of what names no symbol, and on an account never told one, the latest price there is.
   */
  private markOf(item: { symbol?: string }): number {
    const symbol = item.symbol;
    if (symbol === undefined || this.marks.size === 0) return this.markPrice;
    const named = this.marks.get(symbol);
    if (named !== undefined) return named;
    // Under its other name: its ticker alone, or with its venue.
    for (const [known, price] of this.marks) if (sameSymbol(known, symbol)) return price;
    return 0;
  }

  /** What a position is worth a unit: its symbol's price, and what it was opened at until one has come. */
  private worthOf(position: TradingPosition): number {
    return this.markOf(position) || position.entryPrice;
  }

  /** On a net account, the one position of an order's symbol: the one that names none, for an order that names none. */
  private netPosition(order: { symbol?: string }): TradingPosition | undefined {
    return this.positions.find((p) => (p.symbol === undefined || order.symbol === undefined ? p.symbol === order.symbol : sameSymbol(p.symbol, order.symbol)));
  }

  /** Whether the account's equity is under `level` of the margin it holds. */
  private under(account: AccountSummary | null, level: number | null): boolean {
    return account !== null && level !== null && account.marginLevel !== undefined && account.marginLevel < level;
  }

  /** The margin call: said once as the equity falls under its level. */
  private warnOfMargin(): void {
    const account = this.getAccount();
    if (!account || this.marginCallLevel === null || !this.under(account, this.marginCallLevel)) return;
    if (this.called) return;
    this.called = true;
    const call: MarginCall = { marginLevel: account.marginLevel!, level: this.marginCallLevel, equity: account.equity, marginUsed: account.marginUsed };
    this.emit('marginCall', call);
  }

  /**
   * The stop-out: while the equity is under its level, the position losing
   * most at the price is closed there. Closing one frees its margin, which
   * may be enough; with the equity under zero nothing is, and all go.
   */
  private stopOut(): void {
    if (this.stopOutLevel === null || !(this.markPrice > 0)) return;
    let closed = false;
    while (this.under(this.getAccount(), this.stopOutLevel)) {
      const worst = this.losingMost();
      if (!worst) break;
      this.close(worst, this.worthOf(worst), 'liquidation');
      closed = true;
    }
    if (closed) this.emit('positions', this.positions);
  }

  /** The position with the lowest open profit at its price, or undefined with none. One with no price yet has neither profit nor loss. */
  private losingMost(): TradingPosition | undefined {
    const pnl = (p: TradingPosition) => (this.worthOf(p) - p.entryPrice) * (p.quantity - (p.closedQuantity ?? 0)) * (p.side === 'buy' ? 1 : -1) * this.multiplierOf(p);
    return this.positions.reduce<TradingPosition | undefined>((worst, p) => (worst === undefined || pnl(p) < pnl(worst) ? p : worst), undefined);
  }

  /** When fills happen: the mark's time when one was given, else now. */
  private fillTime(): number {
    return this.markTime ?? Date.now();
  }

  getOrders(): TradingOrder[] {
    return [...this.orders];
  }

  getPositions(): TradingPosition[] {
    return [...this.positions];
  }

  async placeOrder(intent: OrderPlaceIntent, context?: OrderContext): Promise<TradingOrder> {
    // Sent again with its id (a press sent twice, a retry): the order it was, and no second one.
    const id = intent.clientOrderId;
    const before = id === undefined ? undefined : this.placedById.get(id);
    if (before) return before;
    const order = this.take(intent, context);
    if (id !== undefined) this.remember(id, order);
    return order;
  }

  /** The order an id was placed as, kept for the latest ids only. */
  private remember(id: string, order: TradingOrder): void {
    this.placedById.set(id, order);
    if (this.placedById.size > CLIENT_IDS_KEPT) this.placedById.delete(this.placedById.keys().next().value as string);
  }

  /** Take an order asked for: refuse it with why, or make it and fill or keep it. */
  private take(intent: OrderPlaceIntent, context?: OrderContext): TradingOrder {
    const atOnce = intent.timeInForce === 'ioc' || intent.timeInForce === 'fok';
    if (atOnce && (intent.type === 'stop' || intent.type === 'stopLimit')) {
      throw new Error(`A ${intent.type === 'stop' ? 'stop' : 'stop-limit'} order waits for its stop: it cannot be ${intent.timeInForce}`);
    }
    const dated = intent.timeInForce === 'gtd';
    if (dated && !(intent.expireTime !== undefined && Number.isFinite(intent.expireTime))) {
      throw new Error("A good-till-date order (timeInForce: 'gtd') needs its expireTime");
    }
    if (dated && intent.expireTime! <= this.fillTime()) {
      throw new Error('The date of the good-till-date order has passed');
    }
    const order: TradingOrder = {
      id: this.nextId('ord'),
      side: intent.side,
      type: intent.type,
      price: intent.price,
      stopPrice: intent.stopPrice,
      quantity: intent.quantity ?? 1,
      label: intent.type === 'market' ? undefined : labelFor(intent.type),
      draggable: true,
      stopLoss: intent.stopLoss,
      takeProfit: intent.takeProfit,
      timeInForce: intent.timeInForce,
    };
    // The symbol it is of, where the order names one: its position and its fills are of it too.
    if (intent.symbol !== undefined) order.symbol = intent.symbol;
    // The exchange's own name for it, kept as given: it trades here as the kind the chart knows.
    if (intent.exchangeType !== undefined) order.exchangeType = intent.exchangeType;
    // What its price is worth is the chart's market's now: it may show another before the order fills.
    this.forget();
    this.orderWorth.set(order.id, !this.ownMultiplier && positive(context?.multiplier) ? context.multiplier : this.multiplier);
    // The price of its own symbol: what it fills at now, and is sized by.
    const mark = this.markOf(order);
    // A trail is a distance: anything else asked for is not taken.
    if (intent.trailingStop !== undefined && Number.isFinite(intent.trailingStop) && intent.trailingStop > 0) order.trailingStop = intent.trailingStop;
    if (dated) order.expireTime = intent.expireTime;
    if (intent.ocoGroup) order.ocoGroup = intent.ocoGroup;
    const levels = levelsOf(intent.takeProfits, intent.side);
    if (levels) order.takeProfits = levels;

    // An order that fills now is sized at the price there is; one that waits, at where it will fill.
    // A market order's is its side's: the ask to buy, the bid to sell, where there is a quote.
    const now = intent.type === 'market' ? this.marketPrice(order, order.side) : mark;
    const fillsNow = intent.type === 'market' || (atOnce && mark > 0);
    const lack = this.cannotCarry(order, fillsNow ? now || intent.price : this.sizedAt(order));
    if (lack) throw new Error(lack);

    if (intent.type === 'market') {
      this.fill(order, now || intent.price);
    } else if (atOnce) {
      // With no price yet there is nothing to fill it at.
      if (!(mark > 0) || !this.isTriggered(order, mark)) throw new Error(`The ${intent.timeInForce} order was not filled at once: it is cancelled`);
      // What the market fills of it at this price: all of it, unless it fills in parts.
      const part = this.partOf(order);
      const whole = part >= order.quantity * (1 - QUANTITY_SLACK);
      // All of it now or none of it.
      if (!whole && intent.timeInForce === 'fok') throw new Error('The fok order was not filled at once: it is cancelled');
      // At the price there is: its limit is the worst it takes. Of an immediate-or-cancel order the rest is dropped.
      this.fill(order, mark, part, false);
      if (!whole) order.filledQuantity = part;
    } else {
      this.orders = [...this.orders, order];
      this.emit('orders', this.orders);
    }
    return order;
  }

  async modifyOrder(intent: OrderModifyIntent): Promise<void> {
    this.orders = this.orders.map((o) => {
      if (o.id !== intent.orderId) return o;
      return movedOrder(o, intent);
    });
    this.emit('orders', this.orders);
  }

  async cancelOrder(intent: OrderCancelIntent): Promise<void> {
    this.orders = this.orders.filter((o) => o.id !== intent.orderId);
    this.building.delete(intent.orderId);
    this.emit('orders', this.orders);
  }

  async modifyPosition(intent: PositionModifyIntent): Promise<void> {
    // Left out keeps a stop, null removes it.
    const pick = (next: number | null | undefined, current: number | undefined) =>
      next === undefined ? current : next ?? undefined;
    this.positions = this.positions.map((p) => {
      if (p.id !== intent.positionId) return p;
      const next: TradingPosition = { ...p, stopLoss: pick(intent.stopLoss, p.stopLoss), takeProfit: pick(intent.takeProfit, p.takeProfit) };
      // Its levels, all of them: null (or none usable) takes them off; left out, or no list, keeps them.
      if (intent.takeProfits === null || Array.isArray(intent.takeProfits)) {
        const levels = beyondEntry(levelsOf(intent.takeProfits, p.side), p.side, p.entryPrice);
        if (levels) next.takeProfits = levels;
        else delete next.takeProfits;
      }
      // A distance starts the trail, null ends it; anything that is not a distance is not taken.
      if (intent.trailingStop === null) delete next.trailingStop;
      else if (intent.trailingStop !== undefined && Number.isFinite(intent.trailingStop) && intent.trailingStop > 0) next.trailingStop = intent.trailingStop;
      // The stop taken away: nothing left to trail.
      if (intent.stopLoss === null) delete next.trailingStop;
      // A stop put somewhere by hand stays there, looser than its distance too: it follows on from it.
      return typeof intent.stopLoss === 'number' ? next : trailed(next, this.markOf(next));
    });
    this.emit('positions', this.positions);
  }

  async closePosition(intent: PositionCloseIntent): Promise<void> {
    const position = this.positions.find((p) => p.id === intent.positionId);
    if (!position) return;
    this.close(position, this.closingPrice(position), 'close');
    this.emit('positions', this.positions);
    this.tellAccount();
  }

  /**
   * Close a position and open the same size the other way, both at one price: the side that
   * takes it out (a long's bid, which the short it turns into sells at too), or the mark.
   */
  async reversePosition(intent: PositionReverseIntent): Promise<void> {
    const position = this.positions.find((p) => p.id === intent.positionId);
    if (!position) return;
    const price = this.closingPrice(position);
    const quantity = position.quantity - (position.closedQuantity ?? 0);
    // Both halves or neither: the close frees the position's margin and costs a commission, as the opening does.
    const account = this.getAccount();
    if (account) {
      const worth = this.multiplierOf(position);
      const lack = short(this.marginOf(quantity, price, worth) + 2 * this.commissionOf(quantity, price, worth), account.freeMargin + this.marginOf(quantity, position.entryPrice, worth));
      if (lack) throw new Error(lack);
    }
    this.close(position, price, 'reverse');
    const order: TradingOrder = { id: this.nextId('ord'), side: opposite(position.side), type: 'market', price, quantity };
    // The position it turns into is of the same market as the one it turned.
    this.orderWorth.set(order.id, this.multiplierOf(position));
    if (position.symbol !== undefined) order.symbol = position.symbol;
    this.fill(order, price);
  }

  /** What a position is taken out at by hand: a long sold at the bid, a short bought at the ask, or its price with no quote. */
  private closingPrice(position: TradingPosition): number {
    const pair = this.quoteOf(position);
    if (pair) return position.side === 'buy' ? pair.bid : pair.ask;
    return this.worthOf(position);
  }

  on<T = unknown>(event: ExecutionEventType, listener: ExecutionListener<T>): void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as ExecutionListener);
  }

  off<T = unknown>(event: ExecutionEventType, listener: ExecutionListener<T>): void {
    this.listeners.get(event)?.delete(listener as ExecutionListener);
  }

  dispose(): void {
    this.placedById.clear();
    this.quotes.clear();
    this.quote = null;
    this.disconnect();
    this.listeners.clear();
    this.orders = [];
    this.positions = [];
    this.building.clear();
  }

  // --- internal ---

  /** What is left of an order to fill. */
  private leftOf(order: TradingOrder): number {
    return tidy(order.quantity - (order.filledQuantity ?? 0));
  }

  /**
   * How much of an order fills at one price: what is left of it, or for a
   * limit order in a market that fills in parts, no more than that market's
   * size. A market order and a stop are taken whole.
   */
  private partOf(order: TradingOrder): number {
    const left = this.leftOf(order);
    return this.fillSize !== null && order.type === 'limit' ? Math.min(left, this.fillSize) : left;
  }

  /**
   * Fill `part` of an order at `price` (all that is left of it, without
   * one). A part that leaves some of it stays on the book with what has
   * filled counted, when `rests`; else the rest is dropped.
   */
  private fill(order: TradingOrder, price: number, part = this.leftOf(order), rests = true): void {
    const left = this.leftOf(order);
    // A part as large as what is left (to a hair) is the last of it.
    const last = part >= left * (1 - QUANTITY_SLACK);
    const quantity = last ? left : part;
    const working = !last && rests;
    // The orders it cancels are off the book, the rest of its group; and so is it, unless a part of it still works.
    this.orders = this.orders
      .filter((o) => (o.id === order.id ? working : !(order.ocoGroup !== undefined && o.ocoGroup === order.ocoGroup)))
      .map((o) => (o.id === order.id ? { ...o, filledQuantity: tidy((o.filledQuantity ?? 0) + quantity) } : o));
    const fill: FillEvent = {
      orderId: order.id,
      side: order.side,
      price,
      quantity,
      time: this.fillTime(),
      reason: 'order',
    };
    if (order.symbol !== undefined) fill.symbol = order.symbol;
    if (working) fill.remaining = tidy(left - quantity);
    // A part of an order that does not wait: the rest goes with it.
    else if (!last) fill.dropped = tidy(left - quantity);
    // The part as an order of its own size: what a position is opened by, or added to.
    const { filledQuantity: _filled, ...whole } = order;
    const filled: TradingOrder = { ...whole, quantity };
    // A part after the first adds to a position and brings no plan a second time: the first
    // brought the order's stops and levels, and what was done to them since stands.
    const later = (order.filledQuantity ?? 0) > 0;
    const bare: TradingOrder = { id: order.id, side: order.side, type: order.type, price: order.price, quantity };
    const held = this.net ? this.netPosition(order) : this.positions.find((p) => p.id === this.building.get(order.id));
    // On a net account a part that takes from the position, or turns it round, is the order as it is.
    if (held && this.net) this.fillInto(held, later && held.side === order.side ? bare : filled, price, fill);
    else if (held) {
      // Another part of an order whose first opened this position: it grows, at the average of their prices.
      this.positions = this.positions.map((p) => (p.id === held.id ? this.added(held, bare, price) : p));
      fill.positionId = held.id;
    } else {
      const position = this.opened(filled, price, quantity);
      this.positions = [...this.positions, position];
      fill.positionId = position.id;
    }
    // The position its next part goes into, where each order has its own.
    if (working && !this.net && fill.positionId !== undefined) this.building.set(order.id, fill.positionId);
    else this.building.delete(order.id);
    // The orders its filling took off the book build nothing more.
    if (order.ocoGroup !== undefined) this.forgetBuilt();
    this.charge(fill);
    // The account first: what hears of the fill or the positions reads it as they left it.
    this.tellAccount();
    this.emit('fill', fill);
    this.emit('orders', this.orders);
    this.emit('positions', this.positions);
  }

  /** The position a fill of `quantity` opens, with the order's stops. */
  private opened(order: TradingOrder, price: number, quantity: number, sameMarketAs?: TradingPosition): TradingPosition {
    const position: TradingPosition = {
      id: this.nextId('pos'),
      side: order.side,
      entryPrice: price,
      quantity,
      stopLoss: order.stopLoss,
      takeProfit: order.takeProfit,
    };
    // What its price is worth is fixed here: the chart may show another market before it closes.
    const worth = sameMarketAs ? this.multiplierOf(sameMarketAs) : this.orderWorth.get(order.id) ?? this.multiplier;
    this.openedWorth.set(position.id, worth);
    // Said on the position once a chart has said one, or where the account counts by another than 1: an account with no chart and no multiplier is as it was.
    if (worth !== 1 || this.everSaid || this.ownMultiplier) position.multiplier = worth;
    if (order.symbol !== undefined) position.symbol = order.symbol;
    if (order.trailingStop !== undefined) position.trailingStop = order.trailingStop;
    const levels = beyondEntry(order.takeProfits, order.side, price);
    if (levels) position.takeProfits = levels;
    return position;
  }

  /** The positions with `held` replaced by `next`, or taken off with none: those of other symbols stay as they are. */
  private inPlaceOf(held: TradingPosition, next: TradingPosition | null): TradingPosition[] {
    return this.positions.flatMap((p) => (p.id === held.id ? (next ? [next] : []) : [p]));
  }

  /**
   * A fill on a net account that holds `held`: added to it the same way, at
   * the average of their prices; taken from it the other way, with what that
   * part realised on the fill; and what is left of a larger one opens the
   * other way.
   */
  private fillInto(held: TradingPosition, order: TradingOrder, price: number, fill: FillEvent): void {
    const open = held.quantity - (held.closedQuantity ?? 0);
    if (order.side === held.side) {
      this.positions = this.inPlaceOf(held, this.added(held, order, price));
      fill.positionId = held.id;
      return;
    }
    // Sizes built of fractions differ by a hair from their sum (0.1 + 0.2 and 0.3): as large is the same size.
    const same = Math.abs(order.quantity - open) <= QUANTITY_SLACK * Math.max(order.quantity, open);
    const closed = same ? open : Math.min(open, order.quantity);
    this.fillWorth.set(fill, this.multiplierOf(held));
    fill.pnl = (price - held.entryPrice) * closed * (held.side === 'buy' ? 1 : -1) * this.multiplierOf(held);
    this.realise(fill.pnl);
    fill.positionId = held.id;
    if (!same && order.quantity < open) {
      const left: TradingPosition = { ...held, quantity: open - closed };
      delete left.closedQuantity;
      this.positions = this.inPlaceOf(held, left);
      return;
    }
    const turned = !same && order.quantity > open ? this.opened(order, price, order.quantity - open, held) : null;
    this.positions = this.inPlaceOf(held, turned);
    if (turned) fill.positionId = turned.id;
  }

  /**
   * `held` with a fill the same way added to it: what is open of it and the
   * fill, at the average of their prices.
   */
  private added(held: TradingPosition, order: TradingOrder, price: number): TradingPosition {
    const open = held.quantity - (held.closedQuantity ?? 0);
    const quantity = open + order.quantity;
    const added: TradingPosition = {
      ...held,
      quantity,
      entryPrice: (held.entryPrice * open + price * order.quantity) / quantity,
      // The fill's stops when it brings them; else the position keeps its own.
      stopLoss: order.stopLoss ?? held.stopLoss,
      takeProfit: order.takeProfit ?? held.takeProfit,
    };
    delete added.closedQuantity;
    if (order.trailingStop !== undefined) added.trailingStop = order.trailingStop;
    // The fill's levels when it brings them, as its stops: they are the plan for the whole position now.
    // With none, the position keeps its own, those still a profit from the average its entry has become.
    const levels = beyondEntry(order.takeProfits ?? held.takeProfits, order.side, added.entryPrice);
    if (levels) added.takeProfits = levels;
    else delete added.takeProfits;
    return added;
  }

  /** Take a position off the book at `price`, reporting the fill and what it realised. */
  private close(position: TradingPosition, price: number, reason: FillReason, part?: number): void {
    const open = position.quantity - (position.closedQuantity ?? 0);
    // A part as large as what is open (to a hair) is all of it.
    const whole = part === undefined || part >= open * (1 - QUANTITY_SLACK);
    const quantity = whole ? open : part;
    this.positions = whole
      ? this.positions.filter((p) => p.id !== position.id)
      : this.positions.map((p) => (p.id === position.id ? { ...p, closedQuantity: (p.closedQuantity ?? 0) + quantity } : p));
    const direction = position.side === 'buy' ? 1 : -1;
    const fill: FillEvent = {
      orderId: this.nextId('ord'),
      side: opposite(position.side),
      price,
      quantity,
      time: this.fillTime(),
      positionId: position.id,
      reason,
      pnl: (price - position.entryPrice) * quantity * direction * this.multiplierOf(position),
    };
    this.fillWorth.set(fill, this.multiplierOf(position));
    if (position.symbol !== undefined) fill.symbol = position.symbol;
    this.realise(fill.pnl!);
    this.charge(fill);
    this.tellAccount();
    this.emit('fill', fill);
  }

  /** The good-till-date orders whose date has come (by the mark's time, else by the clock) come off the book. */
  private expireOrders(): void {
    const now = this.fillTime();
    const working = this.orders.filter((o) => !(o.timeInForce === 'gtd' && o.expireTime !== undefined && o.expireTime <= now));
    if (working.length === this.orders.length) return;
    this.orders = working;
    this.forgetBuilt();
    this.emit('orders', this.orders);
  }

  /** The positions being built by orders that are off the book are built no more. */
  private forgetBuilt(): void {
    for (const id of [...this.building.keys()]) {
      if (!this.orders.some((o) => o.id === id)) this.building.delete(id);
    }
  }

  private checkPendingOrders(): void {
    // A stop-limit whose stop was reached works on as a limit at its price, and may fill at once.
    const reached = new Set(this.orders.filter((o) => o.type === 'stopLimit' && this.mine(o) && this.isTriggered(o)).map((o) => o.id));
    if (reached.size > 0) {
      this.orders = this.orders.map((o) => {
        if (!reached.has(o.id)) return o;
        const { stopPrice: _stop, ...rest } = o;
        return { ...rest, type: 'limit', label: 'LIMIT', state: 'triggered' };
      });
      this.emit('orders', this.orders);
    }
    for (const o of this.orders.filter((o) => this.mine(o) && this.isTriggered(o))) {
      // One of its group filled before it in this pass, and cancelled it.
      if (!this.orders.includes(o)) continue;
      // What fills of it at this price: all that is left, or a part where the market fills in parts.
      const part = this.partOf(o);
      // The money it needed has gone since it was placed: it comes off, and says why.
      const lack = this.cannotCarry({ ...o, quantity: part }, reached.has(o.id) ? this.markPrice : this.sizedAt(o));
      if (lack) {
        this.orders = this.orders.filter((other) => other.id !== o.id);
        this.building.delete(o.id);
        this.emit('orders', this.orders);
        this.emit('error', { message: `Order ${o.id} was cancelled. ${lack}`, command: 'orderPlace' });
        continue;
      }
      // A limit that waited fills at its price; one that began working at this price fills at it, within its limit.
      this.fill(o, o.type !== 'limit' ? o.stopPrice ?? o.price : reached.has(o.id) ? this.markPrice : o.price, part);
    }
  }

  /** Whether the price reaches the order: the price being worked, or `mark` (its own symbol's, as it is placed). */
  private isTriggered(o: TradingOrder, mark = this.markPrice): boolean {
    if (o.type === 'limit') {
      return o.side === 'buy' ? mark <= o.price : mark >= o.price;
    }
    if (o.type === 'stop' || o.type === 'stopLimit') {
      const trigger = o.stopPrice ?? o.price;
      return o.side === 'buy' ? mark >= trigger : mark <= trigger;
    }
    return false;
  }

  /** Each trailing stop brought up behind the price (down, for a short). True when one moved. */
  private trailStops(): boolean {
    let moved = false;
    this.positions = this.positions.map((p) => {
      const next = this.mine(p) ? trailed(p, this.markPrice) : p;
      if (next !== p) moved = true;
      return next;
    });
    return moved;
  }

  private checkStops(): void {
    // The stops that were there are checked first: a price that falls through one fills it
    // where it was, and only then do the others follow the price.
    let changed = false;
    for (const held of this.positions.filter((p) => this.mine(p))) {
      const long = held.side === 'buy';
      const reached = (target: number) => (long ? this.markPrice >= target : this.markPrice <= target);
      const hitSL =
        held.stopLoss !== undefined &&
        (long ? this.markPrice <= held.stopLoss : this.markPrice >= held.stopLoss);
      // Its levels first, the nearest first: each takes its part off at its own price.
      if (!hitSL && this.closeLevels(held, reached)) changed = true;
      const p = this.positions.find((other) => other.id === held.id);
      if (!p) continue;
      const hitTP = p.takeProfit !== undefined && reached(p.takeProfit);
      if (!hitSL && !hitTP) continue;
      // Filled at the stop's price, as a stop order would be.
      this.close(p, hitSL ? p.stopLoss! : p.takeProfit!, hitSL ? 'stopLoss' : 'takeProfit');
      changed = true;
    }
    if (this.trailStops()) changed = true;
    if (changed) this.emit('positions', this.positions);
  }

  /**
   * The parts of a position its take-profit levels take off at the price
   * now: each level reached closes its quantity (or what is left) at its own
   * price and goes. True when one did.
   */
  private closeLevels(position: TradingPosition, reached: (target: number) => boolean): boolean {
    let closed = false;
    for (;;) {
      const p = this.positions.find((other) => other.id === position.id);
      const level = p?.takeProfits?.[0];
      if (!p || !level || !reached(level.price)) return closed;
      const rest = p.takeProfits!.slice(1);
      // The level goes before its part does: what the close leaves has the levels still to come.
      this.positions = this.positions.map((other) => {
        if (other.id !== p.id) return other;
        const { takeProfits: _levels, ...without } = other;
        return rest.length > 0 ? { ...without, takeProfits: rest } : without;
      });
      this.close(this.positions.find((other) => other.id === p.id)!, level.price, 'takeProfit', level.quantity);
      closed = true;
    }
  }

  private nextId(prefix: string): string {
    return `${prefix}-${++this.seq}`;
  }

  private emit(type: ExecutionEventType, data: unknown): void {
    const set = this.listeners.get(type);
    if (set) {
      const event = { type, data, timestamp: Date.now() };
      for (const listener of set) listener(event);
    }
  }
}

/**
 * Take-profit levels as the account keeps them: those with a price and a
 * quantity above 0, the nearest to the entry first (the lowest for a long,
 * the highest for a short). Undefined with none.
 */
function levelsOf(levels: readonly TakeProfitLevel[] | null | undefined, side: TradingOrder['side']): TakeProfitLevel[] | undefined {
  if (!Array.isArray(levels)) return undefined;
  const usable = levels
    .filter((level) => level && positive(level.price) && positive(level.quantity))
    .map((level) => ({ price: level.price, quantity: level.quantity }))
    .sort((a, b) => (side === 'buy' ? a.price - b.price : b.price - a.price));
  return usable.length > 0 ? usable : undefined;
}

/**
 * The levels that are a profit from `entry`: past it the winning way. One at
 * the entry or on the losing side would close its part at once, at a price
 * the market is not at. Copies; undefined with none left.
 */
function beyondEntry(levels: readonly TakeProfitLevel[] | undefined, side: TradingOrder['side'], entry: number): TakeProfitLevel[] | undefined {
  const kept = (levels ?? []).filter((level) => (side === 'buy' ? level.price > entry : level.price < entry)).map((level) => ({ ...level }));
  return kept.length > 0 ? kept : undefined;
}

/** How far short of an order's need the account may be and still carry it, as a part of the need: a sum's rounding. */
const MONEY_SLACK = 1e-9;
/** How many client order ids the account remembers: enough for a press sent twice or a retry, not a ledger. */
const CLIENT_IDS_KEPT = 200;

/** Why `available` does not carry `needed`, or null when it does. */
function short(needed: number, available: number): string | null {
  return needed > available + MONEY_SLACK * Math.max(1, Math.abs(needed)) ? `Not enough free margin: the order needs ${money(needed)}, the account has ${money(available)}` : null;
}

/** A sum for a message: to the cent, or to four figures where it is under one. */
function money(amount: number): string {
  return String(Number(Math.abs(amount) >= 1 ? amount.toFixed(2) : amount.toPrecision(4)));
}

/**
 * An order moved as `intent` asks. A stop-limit's stop goes where it is told
 * (`newStopPrice`); not told, a stop moves with its line, and a stop-limit's
 * as far as its limit: the room between them stays. A stop order's stop is
 * its price, whatever stop it is told.
 */
function movedOrder(order: TradingOrder, intent: OrderModifyIntent): TradingOrder {
  if (order.stopPrice === undefined) return { ...order, price: intent.newPrice };
  const told = intent.newStopPrice;
  if (order.type === 'stopLimit' && told !== undefined && Number.isFinite(told) && told > 0) return { ...order, price: intent.newPrice, stopPrice: told };
  // A stop at its price goes to the new one itself, not there by a sum that could leave it a hair off.
  const stopPrice = order.stopPrice === order.price ? intent.newPrice : order.stopPrice + (intent.newPrice - order.price);
  return { ...order, price: intent.newPrice, stopPrice };
}

/** How near two sizes are, as a part of the larger, to be the same size. */
const QUANTITY_SLACK = 1e-9;

/** A size that is a sum of parts, with the sum's rounding taken off: three tenths less two is one tenth. */
function tidy(size: number): number {
  return Number(size.toPrecision(12));
}

function opposite(side: TradingOrder['side']): TradingOrder['side'] {
  return side === 'buy' ? 'sell' : 'buy';
}

function labelFor(type: OrderType): OrderLabel {
  switch (type) {
    case 'stop':
      return 'STOP';
    case 'stopLimit':
      return 'STOP LIMIT';
    case 'limit':
    default:
      return 'LIMIT';
  }
}

/** A best bid and ask a market order can trade at. */
interface TradeQuote {
  bid: number;
  ask: number;
}

/**
 * The pair of prices a quote gives, or null: both sides, each a price, the bid at most the ask. A
 * bid over its ask is a feed that fell behind on one side, as the order ticket reads it.
 */
function tradeQuote(quote: { bid?: number; ask?: number } | null): TradeQuote | null {
  const bid = quote?.bid;
  const ask = quote?.ask;
  return positive(bid) && positive(ask) && bid <= ask ? { bid, ask } : null;
}
