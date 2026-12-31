export type OrderSide = 'buy' | 'sell';
export type OrderType = 'market' | 'limit' | 'stop' | 'stopLimit';
export type OrderStatus = 'pending' | 'filled' | 'cancelled' | 'rejected';
export type OrderLabel = 'LIMIT' | 'STOP' | 'SL' | 'TP' | 'STOP LIMIT';

/**
 * Where an order stands with the broker (`TradingOrder.state`).
 *
 * - `'submitted'`: sent, and not yet taken onto the book.
 * - `'working'`: on the book, waiting for its price. An order with no state is this.
 * - `'triggered'`: a stop or a stop-limit whose stop was reached, now worked (a
 *   stop-limit as a limit at its price).
 * - `'rejected'`: refused, when it was sent or when its stop was reached (a
 *   trigger reject), with `rejectReason`. It stays on the chart, faint, until
 *   the adapter leaves it out of its orders.
 */
export type OrderState = 'submitted' | 'working' | 'triggered' | 'rejected';

/**
 * How long an order works: good till cancelled (`'gtc'`), for the day
 * (`'day'`), till a date (`'gtd'`, with `expireTime`), or not at all unless
 * it fills at once: immediate or cancel (`'ioc'`), fill or kill (`'fok'`).
 */
export type TimeInForce = 'gtc' | 'day' | 'gtd' | 'ioc' | 'fok';

/** A part of a position taken off at a price: one of its take-profit levels. */
export interface TakeProfitLevel {
  price: number;
  /** How much of the position closes there. */
  quantity: number;
}

export interface TradingOrder {
  id: string;
  /** The exchange's own name for the order (`ATO`, `ATC`…), where it was asked for by one: kept as given. */
  exchangeType?: string;
  /**
   * The symbol the order is of. An adapter for an account that trades more than one names it: the
   * chart draws the orders of the symbol it shows, and keeps the others. Left out, the order is
   * drawn on whatever symbol the chart shows: the chart does not guess whose it is.
   */
  symbol?: string;
  side: OrderSide;
  type: OrderType;
  price: number;
  stopPrice?: number;
  quantity: number;
  /**
   * How much of it has filled so far, for an order that fills in parts: the
   * rest still works. Left out while nothing of it has filled.
   */
  filledQuantity?: number;
  /**
   * Where it stands with the broker, as the adapter says: its tag and its row
   * in the account panel say so. A sent or refused order is drawn faint and
   * cannot be dragged. Left out: working.
   */
  state?: OrderState;
  /** Why the broker refused it, with `state: 'rejected'`: on its tag (cut short) and its row. */
  rejectReason?: string;
  /** The `clientOrderId` it was sent with, when the adapter keeps it: an `executionError` naming that id is then known as this order's. */
  clientOrderId?: string;
  label?: OrderLabel;
  draggable?: boolean;
  /** Stop-loss and take-profit the position gets when the order fills. */
  stopLoss?: number;
  takeProfit?: number;
  /** The distance the position's stop-loss trails the price by once the order fills (see `TradingPosition.trailingStop`). */
  trailingStop?: number;
  timeInForce?: TimeInForce;
  /** Take-profit levels the position gets when the order fills: a part of it closes at each (see `TradingPosition.takeProfits`). */
  takeProfits?: TakeProfitLevel[];
  /** When a good-till-date order ends (ms since the epoch). */
  expireTime?: number;
  /** The group it is one of, where one cancels the others: when one of them fills, the rest are cancelled. */
  ocoGroup?: string;
  meta?: Record<string, unknown>;
}

export interface TradingPosition {
  id: string;
  /**
   * The symbol the position is of. An adapter for an account that trades more than one names it:
   * the chart draws the positions of the symbol it shows, and keeps the others. Left out, the
   * position is drawn on whatever symbol the chart shows: the chart does not guess whose it is.
   */
  symbol?: string;
  /**
   * The price the account values the position at, where the adapter says. The widget's account
   * panel and the chart's tag on the position count its profit and loss at it, so a row agrees
   * with the account's own total (`AccountSummary.unrealisedPnl`) where the broker's mark is not
   * the chart's last trade: say the positions again as it moves. With none, a position of the
   * symbol the chart shows is counted at the chart's latest price, and one of another symbol
   * shows no profit (the chart's price is not that symbol's).
   */
  markPrice?: number;
  /**
   * What a move of one in price is worth for one unit of this position (its market's contract
   * multiplier), where the adapter says: the paper account fixes it when the position opens. The
   * chart's tags and the widget's account panel count the position's profit by it; without one
   * they use the chart's market's.
   */
  multiplier?: number;
  side: OrderSide;
  entryPrice: number;
  quantity: number;
  /** Quantity already closed (for partial-close visualization). 0 ≤ closedQuantity ≤ quantity. */
  closedQuantity?: number;
  stopLoss?: number;
  takeProfit?: number;
  /**
   * Take-profit levels, the nearest first: a part of the position closes at
   * each as the price reaches it, and the level goes. What they leave stays
   * open, for `takeProfit` to close (or the stop-loss). The account takes
   * the parts off (the paper account does; a broker's adapter reports its
   * own), counting them in `closedQuantity`.
   */
  takeProfits?: TakeProfitLevel[];
  /**
   * The distance (in price) its stop-loss trails the best price by: the stop
   * follows the price up for a long and down for a short, and never moves
   * back. `stopLoss` is where the stop is now; its tag reads TSL. The account
   * moves it (the paper account does; a broker's adapter reports its own).
   */
  trailingStop?: number;
  meta?: Record<string, unknown>;
}

/** Threshold-based P&L color stop. Sorted ascending by `pnl` is recommended. */
export interface PnLThreshold {
  /** Inclusive lower bound. Use -Infinity for the bottom-most stop. */
  pnl: number;
  color: string;
}

/** Tokens passed to position label templates. */
export interface PositionLabelContext {
  side: OrderSide;
  quantity: number;
  closedQuantity: number;
  openQuantity: number;
  entryPrice: number;
  currentPrice: number;
  pnl: number;
  pnlPct: number;
  precision: number;
  /** The chart's price format, for `{entry}` and `{price}` (decimals at `precision` without one). */
  formatPrice?: (price: number) => string;
  /** The number locale `{pnl}` (and prices without a format) are grouped in. Unset: en-US. */
  locale?: string;
}

export interface DepthLevel {
  price: number;
  volume: number;
}

export interface DepthData {
  bids: DepthLevel[];
  asks: DepthLevel[];
}

/**
 * The whole order book as the exchange numbered it (`Chart.setBookSnapshot`):
 * the deltas after it are applied to it in their order.
 */
export interface BookSnapshot {
  /** The number of the last change in it: the exchange's update id (Binance `lastUpdateId`, OKX `seqId`). */
  seq: number;
  /** The symbol whose book it is: when given, a chart showing another symbol refuses it (one fetched before the symbol changed). Compared exactly with the chart's symbol, case and all. */
  symbol?: string;
  bids: DepthLevel[];
  asks: DepthLevel[];
}

/**
 * A change to the order book (`Chart.applyBookDelta`): the levels whose size
 * changed, each with its size now; a size of 0 takes the level away.
 *
 * Told in order by `seq`. A delta follows the book when its `prevSeq` is the
 * book's `seq` (OKX), or, without one, when the book's next number falls in
 * `firstSeq`…`seq` (Binance `U`…`u`; `firstSeq` is `seq` when left out, for
 * a feed that numbers each change). One that comes after a gap is not
 * applied: the book waits for a snapshot and is drawn out of date until then.
 * Deltas that come while it waits are held (the latest 1,000) and put in after
 * the snapshot, those it already has dropped.
 *
 * A level is taken away only by a size of 0: a feed that stops naming far
 * levels without one keeps them in the book.
 */
export interface BookDelta {
  /** The number of the last change in it. */
  seq: number;
  /** The symbol whose book it changes: when given, a chart showing another symbol refuses it. Compared exactly with the chart's symbol, case and all. */
  symbol?: string;
  /** The number of the first change in it; `seq` when left out. */
  firstSeq?: number;
  /** The number of the change it follows: when given, the book's `seq` must be this. */
  prevSeq?: number;
  bids?: DepthLevel[];
  asks?: DepthLevel[];
}

/** How the depth overlay draws the order book (`Chart.setDepthOverlay`, `TradingConfig.depthOverlay`). */
export interface DepthOverlayConfig {
  /** Draw the overlay. Default `true` with `features.depth`, else `false`. */
  enabled?: boolean;
  /**
   * `'cumulative'` (the default) draws the size resting at a price and nearer
   * the market, so the bars grow away from it; `'level'` draws the size at each
   * price alone, so a wall shows as one long bar.
   */
  mode?: 'cumulative' | 'level';
  bidColor?: string;
  askColor?: string;
  /**
   * The longest a bar can be, in pixels (never more than the plot is wide).
   * Default 100, and three tenths of a plot too narrow for that.
   */
  maxWidth?: number;
  /**
   * The height of a bar in price, for a book whose levels are closer than the
   * chart can show or have gaps: the levels are added up into rows this far
   * apart, each row centred on a multiple of it and drawn from half a row below
   * to half a row above. Unset: one bar a level, as tall as the gap between the
   * two levels nearest the market. With a row size, `markBest` lines the
   * middle of the best rows.
   */
  rowSize?: number;
  /**
   * Where the rows start, in price, with `rowSize`: row k runs from
   * `rowOrigin + k · rowSize` up to the next one, and a level on a row's
   * start is in that row. A footprint whose cells start at multiples of its
   * row size, each tick centred on its price, lines up with `-tick / 2`.
   * A bid and an ask may then share the row by the market, as they share a
   * footprint's cell: the longer bar is drawn first, and `markBest` lines the
   * bid on the row's lower edge and the ask on its upper. `0` starts rows at
   * multiples of `rowSize`; without it each row is centred on one.
   */
  rowOrigin?: number;
  /** Draw a line at the best bid and at the best ask, as wide as the overlay. Default `false`. */
  markBest?: boolean;
  /** The colour of the best bid's line. Default green. */
  bestBidColor?: string;
  /** The colour of the best ask's line. Default red. */
  bestAskColor?: string;
  /**
   * Keep the book's width free past the newest bar, so the book is drawn
   * beside the latest bars, not over them. A view panned into history is
   * left where it is. Default `true`.
   */
  room?: boolean;
  /**
   * Under the pointer, write the level of the book there (its side, price,
   * size and the size from the market to it) and, with the liquidity heatmap
   * shown, the cell there (its side, price, size and time), in a card beside
   * it. Not with `features.crosshairTooltip: false`. Default `true`.
   */
  readout?: boolean;
  /** The words the readout writes, in the page's language. Default English. */
  readoutLabels?: DepthReadoutLabelWords;
}

/** The words of the book's readout (`DepthOverlayConfig.readoutLabels`); those left out keep theirs. */
export interface DepthReadoutLabelWords {
  /** Default "Bid". */
  bid?: string;
  /** Default "Ask". */
  ask?: string;
  /** Default "Size". */
  size?: string;
  /** The size from the market to the level. Default "Total". */
  total?: string;
}

export interface TradingConfig {
  enabled: boolean;
  orderColors?: { buy?: string; sell?: string };
  positionColors?: { profit?: string; loss?: string; entry?: string };
  /**
   * Optional gradient of colors keyed to P&L value. When provided, the rendered
   * position zone uses the color of the highest threshold whose `pnl` ≤ live P&L.
   * Falls back to `positionColors.profit`/`.loss` when unset.
   */
  pnlThresholds?: PnLThreshold[];
  /**
   * The words on a position's tag after its open quantity, in place of its
   * side and its open profit. A template with the tokens {side} {qty}
   * {closedQty} {openQty} {entry} {price} {pnl} {pnlPct} {pnlSign}, or a
   * function for full control. Unset: the side ("Long", "Short") and the
   * profit in the profit or loss colour.
   */
  positionLabel?: string | ((ctx: PositionLabelContext) => string);
  depthOverlay?: DepthOverlayConfig;
  contextMenu?: { enabled?: boolean };
  /**
   * Buttons on the lines: × on an order cancels it, × on a position closes it
   * and ⇅ reverses it, × on a stop-loss or take-profit removes it, the
   * trail button on a stop-loss starts or ends its trailing (`trailStop`), and
   * SL and TP on a position's tag add the stop-loss or take-profit it has not
   * got (`addStops`). All on by default.
   */
  lineButtons?: { cancel?: boolean; close?: boolean; reverse?: boolean; removeStops?: boolean; trailStop?: boolean; addStops?: boolean };
  /**
   * When an order's, a position's, a stop's and a target's price has a tag on
   * the price axis. `'dragged'` (the default): only while its line is dragged;
   * at rest the line's own tag writes the price when it is pointed at or
   * tapped. `'always'`: every one of them, all the time. A bracket or an order
   * being placed has its prices there either way.
   */
  axisPrices?: 'dragged' | 'always';
  /** Marks where orders filled (from the execution adapter's fills). On by default. */
  fillMarks?: boolean;
  /** Decimals of the prices on the trading tags; unset, the price axis's (the market's or the range's). */
  pricePrecision?: number;
  /**
   * What a move of one in price is worth for one unit, in the amounts on the trading tags (a
   * position's profit, what a stop or a target would make). `setMarket` sets it from the market's
   * `contractMultiplier`. Default 1.
   */
  amountMultiplier?: number;
  dragThreshold?: number;
}

export interface OrderPlaceIntent {
  side: OrderSide;
  type: OrderType;
  price: number;
  stopPrice?: number;
  quantity?: number;
  /** Stop-loss and take-profit for the position the order opens. */
  stopLoss?: number;
  takeProfit?: number;
  /** The distance, in price, the position's stop-loss is to trail the price by. */
  trailingStop?: number;
  timeInForce?: TimeInForce;
  /** Take-profit levels for the position the order opens: a part of it closes at each. */
  takeProfits?: TakeProfitLevel[];
  /** When the order ends (ms since the epoch), with `timeInForce: 'gtd'`. */
  expireTime?: number;
  /** A name shared by orders of which one cancels the others: when one fills, the rest are cancelled. */
  ocoGroup?: string;
  /**
   * The symbol the order is for: the one the chart shows as it is asked for, unless the order
   * names another. An adapter keeps it on the order and the position it opens.
   */
  symbol?: string;
  /**
   * The exchange's own name for the order (HOSE: `LO`, `ATO`, `ATC`, `MTL`), where the broker's
   * rules give kinds of their own (`ChartWidget`'s `orderRules`). `type` is the kind the chart
   * knows it as; an adapter sends this one to the broker as it is.
   */
  exchangeType?: string;
  /**
   * The id the order goes out with, its own: the chart gives one to every order asked for
   * (`placeOrderIntent`) that has none. A broker that takes it turns away a repeat of the same
   * order (a press sent twice, a retry after a slow answer), and `orderPlaced` and
   * `executionError` name the order by it.
   */
  clientOrderId?: string;
}

export interface OrderModifyIntent {
  orderId: string;
  newPrice: number;
  /** The price before the change, when known (e.g. from a drag). Optional so
   *  the chart's `orderModify` event payload routes straight to an adapter. */
  previousPrice?: number;
  /**
   * Where a stop-limit order's stop goes (see `OrderModifyPayload`). Left out,
   * the paper account moves the stop with the order, the room between them kept.
   */
  newStopPrice?: number;
  /** The stop before the change, when known. */
  previousStopPrice?: number;
}

export interface OrderCancelIntent {
  orderId: string;
}

export interface PositionModifyIntent {
  positionId: string;
  /** A new stop-loss; null removes it, left out keeps it. */
  stopLoss?: number | null;
  /** A new take-profit; null removes it, left out keeps it. */
  takeProfit?: number | null;
  /** New take-profit levels, all of them; null removes them, left out keeps them. */
  takeProfits?: TakeProfitLevel[] | null;
  /**
   * The distance (in price) the stop-loss is to trail the price by; null ends
   * the trail and leaves the stop where it is, left out keeps it.
   */
  trailingStop?: number | null;
}

export interface PositionCloseIntent {
  positionId: string;
}

/** Close a position and open the same size the other way. */
export interface PositionReverseIntent {
  positionId: string;
}

export const DEFAULT_TRADING_CONFIG: TradingConfig = {
  enabled: true,
  orderColors: { buy: '#1fa874', sell: '#e8505b' },
  positionColors: { profit: '#1fa874', loss: '#e8505b', entry: '#4c8dff' },
  depthOverlay: { enabled: false, bidColor: 'rgba(31, 168, 116,0.15)', askColor: 'rgba(232, 80, 91,0.15)', maxWidth: 100 },
  contextMenu: { enabled: true },
  lineButtons: { cancel: true, close: true, reverse: true, removeStops: true, trailStop: true, addStops: true },
  fillMarks: true,
  dragThreshold: 3,
};
