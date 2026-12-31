<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Trading overlay — TradeCanvas docs</title>
  <meta name="description" content="Render positions, orders, signal markers, and trade zones directly on the chart with TradeCanvas's trading overlay." />
</svelte:head>

<h1>Trading overlay</h1>
<p>
  Render positions, orders, signal markers, and trade zones directly on the chart.
  Designed to integrate with both manual and algorithmic trading flows.
</p>

<h2>Disabling trading</h2>
<p>
  The trading overlay is on by default; the right-click order menu is not (since 1.3).
</p>
<pre><code>{`// Drop the entire trading subsystem (no orders, no positions, no overlay)
new Chart(host, { features: { trading: false } })

// Opt in to the right-click "Buy / Sell here" order menu
new Chart(host, { features: { tradingContextMenu: true } })
new ChartWidget(host, { chartOptions: { features: { tradingContextMenu: true } } })`}</code></pre>

<p>
  Without the menu, native browser right-click works on the chart as expected.
</p>

<h2>Positions</h2>
<pre><code>{`chart.setPositions([{
  id: 'pos-1',
  side: 'buy',
  entryPrice: 65_200,
  quantity: 0.5,
  closedQuantity: 0.1,   // partial-close band on the left edge
  stopLoss: 64_800,
  takeProfit: 66_000,
}])`}</code></pre>

<p>
  Each line has a tag at its right end, by the price axis. The entry's gives the quantity, the side
  and the open profit or loss, then <strong>⇅</strong> and <strong>×</strong>; the stop's and the target's say
  what the position would make or lose there. Point at a tag, or tap it, and it says its price, the crosshair's line and price out of its way; while a line is
  dragged its price is on the axis. Tags that would cover each other stand side by side.
  <code>setTradingConfig({'{'} axisPrices: 'always' {'}'})</code> keeps every one of these prices on the axis, for a chart
  that is read or saved as a picture with no pointer over it. Drag a stop or a target by its line or by its tag.
</p>
<p>
  A position with no stop-loss or no take-profit has an <strong>SL</strong> or a <strong>TP</strong> button on its
  entry's tag. Press it and drag the new line where you want it, or just click to set it where it starts. A stop
  starts 1% of the entry away and a target at twice the stop's distance, as a bracket does, and both start at
  least 1% beyond the price now, so neither is hit the moment it is set. Letting go sends
  <code>positionModify</code>, as dragging a stop does, so a connected execution adapter applies it.
  <code>lineButtons: {'{'} addStops: false {'}'}</code> leaves the buttons out.
  While a line is dragged to a price, the crosshair draws no horizontal line and no price on the axis: the
  line's own tag has the price.
  A price set by hand keeps to the market's grid: an order, a stop, a target or a level dragged, a bracket's and a draft order's lines, an alert dragged, the price a right-click or the “+” by the axis gives. It is on the market's price step (<code>setMarket</code>, or the symbol's <code>minTick</code>), else to the decimals the price axis shows: <code>chart.roundPrice</code>. The crosshair writes the price under the pointer on the same grid, so what it reads is what the “+” beside it places at.
  On a market with a ceiling and a floor for the day (<code>setPriceLimits</code>), an order's own price keeps inside them too: its line stops at the limit when dragged past it, a bracket's entry and a draft order start and stay inside, and the menu offers no order past them, nor does the depth ladder place one. A position's stop, target and levels are not held: they are no orders of today's.
</p>
<p>
  The positions, the orders and their fills can be hidden, and their lines locked. Hidden, none is drawn and none
  can be pressed; they are still kept and still follow the execution adapter, and a bracket or an order being
  placed still shows. Locked, no line or tag of theirs can be dragged, and a position offers no SL or TP to drag
  out; their buttons (close, cancel, reverse, trail, remove a stop) still act. In the widget, the hide and lock
  buttons' menus on the drawing sidebar do it.
</p>
<pre><code>{`chart.setTradingVisible(false)   // isTradingVisible()
chart.setTradingLocked(true)     // isTradingLocked()
chart.setIndicatorsVisible(ids, false)   // several indicators at once, one undo step`}</code></pre>

<h2>Orders</h2>
<pre><code>{`chart.setOrders([{
  id: 'ord-1',
  side: 'sell',
  type: 'limit',
  price: 65_500,
  quantity: 0.25,
  stopLoss: 66_000,      // dotted until it fills
  takeProfit: 64_500,
}])`}</code></pre>

<p>
  The order's tag gives its quantity and its kind (<code>0.25</code>, <code>Sell limit</code>), then
  <strong>×</strong> to cancel it; pointed at, or tapped, it says its price too, written as the axis writes it.
  An order that opens with a stop and a target shows them as dotted lines, with what they would make. Drag the
  line, or its tag, to modify; subscribe via <code>chart.on('orderModify', ...)</code>.
</p>

<h2>Live execution (connect an adapter)</h2>
<p>
  By default the chart <em>emits</em> order/position intents (<code>orderPlace</code>,
  <code>orderModify</code>, <code>orderCancel</code>, <code>positionModify</code>,
  <code>positionClose</code>) for your backend — it never trades itself. Connect an
  <code>ExecutionAdapter</code> and the chart instead routes those intents into the
  adapter and renders the authoritative orders/positions it emits back (the adapter is
  the single source of truth).
</p>
<pre><code>{`import { PaperExecutionAdapter } from '@tradecanvas/chart'

chart.connectExecution(new PaperExecutionAdapter({ markPrice: 64_000 }))

chart.on('executionError', (e) => toast(e.payload.message))   // e.payload.command: the intent that failed
// A confirmed bracket goes to it too: see Bracket orders
// chart.disconnectExecution()`}</code></pre>
<p>
  Implement <code>ExecutionAdapter</code> (it mirrors <code>DataAdapter</code>) to wire a
  real broker / OMS: <code>placeOrder</code>, <code>modifyOrder</code>, <code>cancelOrder</code>,
  <code>modifyPosition</code>, <code>closePosition</code>, plus <code>orders</code> /
  <code>positions</code> / <code>fill</code> / <code>error</code> events.
  <code>PaperExecutionAdapter</code> is a virtual-fill sandbox for demos and tests.
</p>

<h3 id="order-outcome">What became of an order</h3>
<p>
  Every order asked for goes out with a <code>clientOrderId</code>, an id of its own: the one it came with, else one
  the chart gives it, and <code>placeOrderIntent</code> returns the order as it was sent. Until the adapter answers,
  the order is on its way. <code>orderPlaced</code> says the adapter took it, with the order it made of it;
  <code>executionError</code> with <code>command: 'orderPlace'</code> and the same <code>clientOrderId</code> says it
  was refused. An adapter's <code>placeOrder</code> must settle either way: resolve with the order, or reject with
  why. Send the id on to a broker that takes one, and answer a repeat of it with the order already made, so that a
  press sent twice is one order (the paper account does).
</p>
<pre><code>{`const sent = chart.placeOrderIntent({ side: 'buy', type: 'limit', price: 63_500, quantity: 1 })
chart.on('orderPlaced', (e) => { if (e.payload.intent.clientOrderId === sent?.clientOrderId) done(e.payload.order) })
chart.on('executionError', (e) => { if (e.payload.clientOrderId === sent?.clientOrderId) failed(e.payload.cause) })`}</code></pre>

<h3 id="order-kinds">Orders that work together, and for how long</h3>
<p>
  An order's intent (<code>chart.placeOrderIntent</code>, the adapter's <code>placeOrder</code>) says more than
  its price:
</p>
<ul>
  <li>
    <strong><code>ocoGroup</code></strong>: a name shared by orders of which one cancels the others, as a target
    and a stop for the same exit. When one fills, the rest of the group are cancelled. Their tags on the chart read
    OCO.
  </li>
  <li>
    <strong><code>timeInForce</code></strong>: <code>'gtc'</code> (good till cancelled), <code>'day'</code>,
    <code>'gtd'</code> (good till a date: <code>expireTime</code>, in milliseconds), and <code>'ioc'</code> or
    <code>'fok'</code> for an order that fills at once or not at all.
  </li>
  <li>
    <strong><code>type: 'stopLimit'</code></strong>: <code>stopPrice</code> is where it starts working and
    <code>price</code> the limit it then works at. Its line on the chart is its limit, and its stop has a line of its own in dashes and dots, tagged STOP, with its price on the
    axis. Dragging the order's line moves both, the room between them kept; dragging the stop's, or its tag, moves the stop alone.
    <code>orderModify</code> then carries <code>newStopPrice</code> beside <code>newPrice</code>, which the paper account follows.
  </li>
</ul>
<pre><code>{`// A target and a stop for one exit: whichever fills first takes the other off
chart.placeOrderIntent({ side: 'sell', type: 'limit', price: 66_000, quantity: 1, ocoGroup: 'exit' })
chart.placeOrderIntent({ side: 'sell', type: 'stop', price: 63_000, stopPrice: 63_000, quantity: 1, ocoGroup: 'exit' })

// Works until midnight UTC
chart.placeOrderIntent({ side: 'buy', type: 'limit', price: 63_500, quantity: 1, timeInForce: 'gtd', expireTime: Date.UTC(2027, 0, 1) })`}</code></pre>
<p>
  The paper account does what a broker would with each. Of a group, the first to fill cancels the rest. A
  stop-limit becomes a limit order at its <code>price</code> once the price reaches its stop, and fills only
  within that limit (at the price that reached the stop, when that is within it). A <code>'gtd'</code> order
  comes off when the time given with <code>setMarkPrice</code> reaches its date (the clock's, with no time
  given), and one whose date has passed is refused. An <code>'ioc'</code> or <code>'fok'</code> limit fills at
  once, at the price there is, when that is within it, and is refused when it is not (<code>executionError</code>). The paper market has no size of its own, so the two are the
  same there, unless it is given one (<a href="#partial-fills">below</a>). The widget's order ticket offers both for a limit order, and its account panel writes OCO beside
  an order of a group and a dated order's date. It leaves <code>'day'</code> to the app, which knows when its market's day ends.
  The ticket offers good till a date for a limit and a stop order: a date and a time on the chart's own clock, a day from now to start with, and it places no order that would end in the past.
  A limit that fills at once or not at all may be priced through the market: it fills at the market, and the ticket counts its value, its risk and its targets from there.
  The ticket takes a stop-limit order too, with a stop price and a limit price, good till cancelled, for the day or till a date. It may fill anywhere from its stop to its limit, so its stop-loss goes beyond its stop and its take-profit beyond its limit; the account panel names it and writes both prices, the stop first.
</p>
<p>
  <strong>One net position.</strong> By default the paper account opens a position for each filled order, a buy
  beside a sell (<code>positions: 'hedge'</code>). <code>{`new PaperExecutionAdapter({ positions: 'net' })`}</code>
  keeps one position, as a futures account does: a fill the same way adds to it at the average of their prices, a
  fill the other way takes from it and realises that part (<code>pnl</code> on the fill), and a larger one turns
  it round, the rest opening at the fill's price. A fill that adds to it brings its stops when it has them; one
  that takes from it leaves the position's stops as they are; one that turns it round brings its own.
</p>
<h3 id="partial-fills">Orders that fill in parts</h3>
<p>
  A limit order rests in the market and is filled as others come to it, often a part at a time. Given a
  <code>fillSize</code>, the paper account fills no more than that of a limit order at one price: a larger one
  fills a part at each price that reaches its limit (each <code>setMarkPrice</code>), and works on for the
  rest. The order stays in <code>chart.getOrders()</code> with its <code>filledQuantity</code>; each part is a
  fill of its own (<code>executionFill</code>), whose <code>remaining</code> is what it left working, and the
  last part takes the order off. The chart writes what has filled on the order's tag (<code>2/5</code>), and
  the widget's account panel in its row; the tags on the order's stop and target say what the rest of it would
  make, since what has filled is a position with tags of its own.
</p>
<pre><code>{`const broker = new PaperExecutionAdapter({ fillSize: 2 })   // two of a limit order at each price
chart.connectExecution(broker)
chart.placeOrderIntent({ side: 'buy', type: 'limit', price: 95, quantity: 5 })

chart.on('executionFill', (e) => console.log(e.payload.quantity, e.payload.remaining))   // 2 3, then 2 1, then 1 undefined
chart.on('ordersChange', (e) => console.log(e.payload.orders[0]?.filledQuantity))        // 2, 4, then no order`}</code></pre>
<p>
  The parts of one order build one position, at the average of their prices; on a net account they add to its
  position, or take from it. The position has the order's stop-loss, take-profit and levels from its first
  part, and a later part brings them no second time: a stop you moved since, or took off, stays as you left
  it. A part that fills after its position was closed opens another, with the order's stops again. A level is
  a size of the whole plan, so the first parts may not fill it: it takes no more than is open. A stop-limit
  fills in parts too, once it works as a limit. A part pays its own commission, and one the account can no longer carry cancels what is left of the
  order (<code>executionError</code>). What is left can be moved, cancelled, or end at its date, and the first
  part cancels the rest of the order's group. Of an <code>'ioc'</code> order what fills at once fills and the
  rest is dropped (its fill says how much: its <code>dropped</code>, beside a <code>quantity</code> of less than was asked, and the
  order that <code>placeOrder</code> gives back has its <code>filledQuantity</code>; the activity log writes the
  rest as cancelled, and the widget says how much filled); a <code>'fok'</code> order larger than the size is refused. A market order and
  a stop fill whole, as do closes: the paper market takes them at the price there is, and models no slippage.
  An adapter of your own reports its broker's parts the same way: the order with its
  <code>filledQuantity</code> in <code>orders</code>, and a <code>fill</code> for each.
</p>

<h3 id="order-state">Where an order stands</h3>
<p>
  An adapter says where each order stands with its broker in its <code>state</code>. An order with none is
  <code>'working'</code>: on the book, waiting for its price.
</p>
<ul>
  <li><code>'submitted'</code>: sent, and not yet taken onto the book. Its tag says "Sent".</li>
  <li><code>'triggered'</code>: a stop or a stop-limit whose stop was reached, now worked; a stop-limit works as a limit at
    its price. Its tag says "Triggered". The paper account marks a stop-limit so once its stop is reached.</li>
  <li><code>'rejected'</code>: refused, when it was sent or when its stop was reached (a trigger reject), with the broker's
    words in <code>rejectReason</code>. Its tag says "Rejected" and the start of the reason (the word alone where the
    tag would not fit the plot). It stays on the chart until
    the adapter leaves it out of its orders; its × still asks to cancel it, which an adapter can take as clearing it.</li>
</ul>
<p>
  The widget's account panel writes the state beside the order's type, with the whole reason, and its Log writes a
  refusal once, with the reason, and no cancellation as the order goes. An order sent or refused waits at no price: its
  lines and its price on the axis are drawn faint while its tag stays readable, they cannot be dragged, and the depth
  ladder does not mark it.
</p>
<p>
  An adapter that also raises an <code>executionError</code> for a refusal (for the toast, or the order ticket) names the
  order in it: <code>orderId</code> for one already listed, or the <code>clientOrderId</code> it was sent with, which an
  order listed can carry too. The Log then writes that refusal once, whichever comes first. An error about a change to
  an order (its <code>command</code> an <code>'orderModify'</code> or an <code>'orderCancel'</code>) is logged, but the
  order stays working: it is not taken as refused.
</p>
<pre><code>{`// an adapter of your own, telling its 'orders' listeners as its broker answers
emit('orders', [
  { id: 'a1', side: 'buy', type: 'limit', price: 64_000, quantity: 1, state: 'submitted' },
  { id: 'a2', side: 'sell', type: 'limit', price: 66_500, quantity: 1, state: 'triggered' },
  { id: 'a3', side: 'sell', type: 'stop', price: 63_000, stopPrice: 63_000, quantity: 1,
    state: 'rejected', rejectReason: 'Insufficient margin' },
])`}</code></pre>

<h3 id="take-profit-levels">Taking profit in parts</h3>
<p>
  A position can be taken off in parts. <code>takeProfits</code> on an order's intent, or on a position
  (<code>chart.modifyPositionIntent</code>), is a list of levels, each a <code>price</code> and the
  <code>quantity</code> that closes there. As the price reaches a level, its part is closed at the level's price
  and the level goes; what the levels leave stays open for <code>takeProfit</code> to close, or the stop-loss.
  The stop-loss closes all that is left whatever levels were waiting, a level past the take-profit is never
  reached, and a level takes no more than is still open.
  The chart draws a line and a tag for each (TP1 is the nearest), with its part and what that would make, and
  the widget's account panel writes the nearest level and how many more there are.
</p>
<pre><code>{`chart.placeOrderIntent({
  side: 'buy', type: 'market', price: 64_000, quantity: 3,
  stopLoss: 63_000,
  takeProfits: [{ price: 65_000, quantity: 1 }, { price: 66_000, quantity: 1 }],   // a third at each
  takeProfit: 67_000,                                                              // the rest
})

chart.modifyPositionIntent({ positionId: 'pos-1', takeProfits: [{ price: 65_500, quantity: 2 }] })   // all of them, anew
chart.modifyPositionIntent({ positionId: 'pos-1', takeProfits: null })                               // none`}</code></pre>
<p>
  The paper account closes the parts (a fill each, with <code>reason: 'takeProfit'</code> and what it
  realised) and counts them in the position's <code>closedQuantity</code>. It takes only levels that are a
  profit from the entry, and on a net account an order that brings levels gives the position its levels, as it
  gives it its stops. TP1 on the chart is the nearest level still waiting. An adapter of your own reports its
  broker's. In the widget's order ticket, a take-profit can be reached in one, two or three
  <strong>Targets</strong>: with more than one, an even part of the quantity comes off at each target on the
  way, evenly spaced from the entry, and the take-profit closes what is left. The ticket lists what comes off
  where before it is placed.
</p>
<p>
  A position's level is dragged on the chart as its stop-loss and take-profit are, by its line or by its tag:
  the line follows the pointer, with where it was left faint behind it, and letting go raises
  <code>positionModify</code> with all the position's <code>takeProfits</code>, that one moved, the nearest
  first. A level is a profit, so one let go at the entry or past it the losing way goes back where it was, and
  nothing is raised. Of two levels within reach of a press the nearer is taken; an order's line, the stop-loss
  or the take-profit at the same place is taken before a level, which its tag still moves. The levels of an
  order that still waits are a plan the order brings and are not handles; nor is any while the lines are
  locked.
</p>

<h3 id="account">An account with money</h3>
<p>
  Given a <code>balance</code>, the paper account keeps its money as a broker does. What a close makes or loses
  goes into the balance, open positions hold margin (their value, over <code>leverage</code>), and each fill
  pays its <code>commission</code>. An order the free margin cannot carry is refused
  (<code>executionError</code>), and so is a reverse; a waiting order whose money has gone by the time its
  price comes is cancelled, which <code>executionError</code> says too. <code>multiplier</code> is what a move
  of one in price is worth for one unit (a futures contract's money per point, or 1,000 where a share's
  price is in thousands, as on HOSE). Without one the account takes the market's
  <code>contractMultiplier</code> from the chart it is connected to, which the widget's panel counts the positions' profit by. The account is told
  before the fill that changed it, so <code>chart.getAccount()</code> in an <code>executionFill</code> listener
  reads it as the fill left it. Without a <code>balance</code> there is no account, and any order is taken, as
  before.
</p>
<p>
  While positions hold margin the account says how its equity stands to it: <code>marginLevel</code>, the
  equity as a part of the margin used (<code>1.5</code> is 150%). Two levels act on it, each left out unless
  given. Under <code>marginCallLevel</code> the account warns once, the <code>marginCall</code> event, and
  again only after the equity has been back over the level; it closes nothing. Under
  <code>stopOutLevel</code> it closes positions at the price there is, the one losing most first, until it is
  back over the level or holds none: closing one frees its margin, which may be enough. Each is a fill with
  <code>reason: 'liquidation'</code>. Both are counted as each price comes, after the orders and the stops it
  reached, so a stop-loss closes its position first, and a fill that brings the equity under a level is acted
  on at the next price. A position's margin is held at its entry's price, so the level moves with the equity
  alone. A stop-out leaves the orders that wait working: one whose money has gone is cancelled when its price
  comes. With neither level, nothing is closed and a balance can go below zero.
</p>
<pre><code>{`const broker = new PaperExecutionAdapter({
  balance: 10_000,
  leverage: 10,                                 // a position holds a tenth of its value
  commission: { rate: 0.0004, min: 0.1 },       // 0.04% of each fill's value, no less than 0.1; perUnit: an amount a unit
  positions: 'net',
  marginCallLevel: 1,                           // warn when the equity falls under the margin held
  stopOutLevel: 0.5,                            // close positions when it falls under half of it
})
chart.connectExecution(broker)

chart.getAccount()   // { balance, equity, unrealisedPnl, realisedPnl, marginUsed, freeMargin, commission, marginLevel? } or null
chart.on('accountChange', (e) => console.log(e.payload.account?.equity))
chart.on('executionFill', (e) => console.log(e.payload.commission, e.payload.reason))   // 'liquidation' for a stop-out
chart.on('marginCall', (e) => warn(e.payload))   // { marginLevel: 0.9, level: 1, equity, marginUsed }`}</code></pre>
<p>
  The widget's account panel heads its totals with the balance, the equity and the free margin, and the margin
  level while there is one; it shows a margin call as a warning, and names a stop-out's fill in its history. An
  adapter of your own does the same by implementing <code>getAccount()</code> and emitting <code>account</code>
  with an <code>AccountSummary</code> as its money changes, and <code>marginCall</code> when its broker warns.
</p>

<h3 id="symbols">An account of more than one symbol</h3>
<p>
  A chart shows one symbol, and an account may hold many. An order, a position and a fill can each name the symbol
  it is of (<code>symbol</code>). The chart draws those of the symbol it shows, and those that name none; what
  names another symbol it keeps, and draws again when that symbol is shown. <code>getOrders()</code>,
  <code>getPositions()</code> and <code>getFills()</code> give the whole account, as <code>ordersChange</code> and
  <code>positionsChange</code> do; <code>chart.getSymbol()</code> says which of it is on the chart. An order the
  chart asks for names the symbol shown (<code>symbol</code> in <code>orderPlace</code>), and the paper account
  keeps it on the order, on the position it opens and on their fills. An adapter of your own for an account of
  several symbols names it on each. The chart never guesses: what names no symbol is drawn on every symbol, as
  before. Two names are one symbol in any case of letters, and by their ticker where one alone names its venue
  (<code>BTCUSDT</code> and <code>BINANCE:BTCUSDT</code>); two that each name a venue must name the same.
</p>
<p>
  A fill is a mark on one symbol's bars, so the chart gives each a symbol: its own, else its position's or its
  order's, else the one shown as it came. The widget's account panel lists every symbol's rows and names the
  symbol once one is of another; a position of another symbol shows the adapter's own price for it
  (<code>markPrice</code> on the position) and the profit at that price, or neither: the chart's price is not its
  own. The depth ladder marks the orders of the symbol whose book it shows.
</p>
<p>
  A broker counts a position at its mark, which is not always the last trade the chart shows. Where the adapter
  gives a position its <code>markPrice</code>, the panel's row and the chart's tag count the profit at it, for a
  position of the chart's own symbol too, so the rows agree with the account's Open P&amp;L. Send the positions
  again as the mark moves. Without one, a position of the chart's symbol is counted at the chart's latest price.
</p>
<p>
  With a stream (<code>connect</code>, <code>switchStream</code>) the chart knows its symbol. With bars you set
  yourself, say it as you change them; <code>ChartWidget</code> does when its symbol is picked.
</p>
<pre><code>{`chart.setData(barsOf('ETHUSDT'))
chart.setSymbol('ETHUSDT')        // draws ETHUSDT's orders and positions; '' draws all again
chart.getSymbol()                 // 'ETHUSDT'

chart.setPositions([
  { id: 'p1', symbol: 'BTCUSDT', side: 'buy', entryPrice: 64_000, quantity: 1, markPrice: 64_250 },   // kept, not drawn
  { id: 'p2', symbol: 'ETHUSDT', side: 'sell', entryPrice: 3_150, quantity: 2 },                      // drawn
])`}</code></pre>
<p>
  A price is of one symbol too. Name it as you feed the paper account, and each price works only that symbol's
  orders and stops and values its positions alone; a position is closed, reversed and stopped out at its own
  symbol's latest price, and a net account keeps one position a symbol. A price that names no symbol is the price
  of everything the account holds, as before. Name it on every price you feed, or on none: one that names none makes
  the account one market again. In a replay the chart names the symbol on the prices it feeds.
</p>
<pre><code>{`feed.onTrade((trade) => broker.setMarkPrice(trade.price, trade.time, trade.symbol))`}</code></pre>
<p>
  Give it the quote too, and a market order fills at it: a buy at the ask, a sell at the bid, as the chart's
  buttons and the order ticket show it, and a position closed or reversed by hand at the side that takes it out (a
  long at the bid). Without both sides, with a bid over its ask, or with <code>null</code>, a market order fills at
  the last price, as before; limit orders, stops and what positions are worth stay on the last price. A chart tells
  the account connected to it the quote it shows (<code>setBidAsk</code>, or the ticks of its feed), of the symbol it
  shows, and takes it back when another symbol is shown, when its stream is disconnected and during a replay. Feed it
  yourself to an account no chart
  is connected to, and say <code>null</code> when the quotes stop.
</p>
<pre><code>{`feed.onQuote((q) => broker.setQuote({ bid: q.bid, ask: q.ask }, q.symbol))`}</code></pre>

<h3 id="live-price">A price that is no longer live</h3>
<p>
  The price on the chart is live while the widget's feed is connected and telling. A feed that is not connected, or
  that is connected and has told nothing for a minute (<code>feedQuietAfter</code>, seconds), leaves the last price
  standing: the status bar then says so in place of “Live”, and the ticket sends no market order and warns on any
  other, whose price is the trader's own. While the feed is not connected, an order asked for in one press (the
  right-click menu, the depth ladder) and a bracket or a draft order confirmed on the chart are held back too, with a
  note (<code>chart.setOrderGate</code> is what holds the last two). Closing a position and cancelling an order are
  never held back. A market that is shut (the symbol's <code>sessions</code>) is quiet by nature and is not judged,
  and neither are a replay or bars of your own (no <code>adapter</code>): hold orders back there in your own
  <code>orderPlace</code> handler.
</p>
<pre><code>{`new ChartWidget(host, { adapter, symbol: 'BTCUSDT', trading: true, feedQuietAfter: 30 })   // seconds; 0: never
chart.getFeedTime()   // when the stream last told anything, ms; null before it has`}</code></pre>

<h3 id="session-phase">Where the market's day stands</h3>
<p>
  The symbol's <code>sessions</code> say when its market opens and shuts. What only your feed or broker knows (trading
  halted by a circuit breaker, the venue down for maintenance, an auction, the hours before or after the regular
  ones) is given with <code>chart.setSessionPhase</code>: <code>'regular'</code>, <code>'premarket'</code>,
  <code>'postmarket'</code>, <code>'overnight'</code>, <code>'auction'</code>, <code>'closed'</code>,
  <code>'halted'</code> or <code>'maintenance'</code>, with a <code>reason</code> and an <code>until</code> (ms) if
  known. It wins over the hours: <code>ChartWidget</code>'s status bar and its symbol info say it (the reason and the
  end in the status bar's tooltip), a feed that tells nothing in an auction, a halt or maintenance is not called
  quiet, and while trading is halted or in maintenance the ticket sends no order at the market and a position is not
  closed or reversed, each with a note. An order at a price is still sent: it waits on the book, and your broker
  decides. The phase stands until you say another: <code>until</code> is shown, not acted on, and no longer shown
  once it has gone by. The phase is the symbol's: another symbol starts with none, and <code>null</code> goes back to the hours.
  <code>sessionPhaseChange</code> tells each change; <code>stopsMarketOrders(phase)</code> is the widget's rule, for
  a headless chart of your own.
</p>
<pre><code>{`feed.onStatus((s) => chart.setSessionPhase(s.halted
  ? { phase: 'halted', reason: s.reason, until: s.resumesAt }
  : s.phase))   // 'premarket', 'regular'…
chart.on('sessionPhaseChange', (e) => console.log(e.payload.phase))   // { phase: 'halted', reason: 'Volatility pause', until: … } or null`}</code></pre>

<h3 id="order-price-band">The band an exchange takes limits in</h3>
<p>
  A futures exchange takes a limit order only so far from the mark price: a buy at a price or under, a sell at a
  price or over, and it sends both with its ticker (a "max buy price" and a "min sell price", or a buy and a sell
  limit). Give them with <code>chart.setOrderPriceBand</code>, again each time the feed sends them: they move with the
  mark price. One side alone is taken. Unlike the day's limits (<code>setPriceLimits</code>), each holds one side: a
  buy may be as low as it likes.
</p>
<p>
  A limit order dragged on the chart stops at its side's price, and a stop-limit's limit with it. A stop order's
  own price is where it wakes, not what it trades at, and is not held. <code>ChartWidget</code>'s order ticket shows
  both over its price (a press on one is the order's price), names a limit past its side's before the order goes,
  and follows the band as it moves without being drawn anew; a limit asked for from the chart's menu or the depth
  ladder past its side's is not sent, with a note. On a market with a ceiling and a floor too, an order is held by
  whichever is nearer. The band is the symbol's: another symbol starts with none, and <code>null</code> takes it
  away. <code>orderPriceBandChange</code> tells each change.
</p>
<p>
  An exchange counts the band from the mark price, which is seldom a price of the grid:
  <code>getOrderPriceBand</code> and the event give each side as a price an order may be at, the highest step not
  over the most a buy goes at and the lowest not under the least a sell does. The order draft, a bracket's entry
  and the headless chart's own right-click menu are held by the day's limits alone: past the band, the exchange
  answers, and <code>executionError</code> tells it.
</p>
<pre><code>{`feed.on('ticker', (t) => chart.setOrderPriceBand({ maxBuy: t.buyLimit, minSell: t.sellLimit }))
chart.getOrderPriceBand()   // { maxBuy: 67553.9, minSell: 66216.3 } on a step of 0.1, or null
chart.on('orderPriceBandChange', (e) => console.log(e.payload.band))`}</code></pre>

<h3 id="confirmations">Confirmations</h3>
<p>
  A trade that one press would make is confirmed first in <code>ChartWidget</code>: a position closed or reversed
  (its row in the account panel, its buttons on the chart), an order from the right-click menu or the depth
  ladder, and an <a href="#instant-orders">instant order</a> from Sell or Buy on the chart. The dialog says the trade in full (the side, the quantity, the price, the symbol); Enter does it, Escape
  leaves it undone. <code>confirmOrders: false</code> is one-click trading, for a broker whose traders ask for it.
  The order ticket is not asked about twice: its Place is the confirmation. On the depth ladder a press on a bid
  places a buy limit at that price, joining the bids there, and a press on an ask a sell limit; each cell says so,
  with the quantity, before it is pressed.
</p>
<pre><code>{`new ChartWidget(host, { adapter, symbol: 'BTCUSDT', trading: true, confirmOrders: false })   // one-click trading
chart.setPositionGuard((action, positionId, send) => ask(action, positionId).then((yes) => yes && send()))   // your own, on a headless Chart`}</code></pre>

<h3 id="broker-rules">The broker's order rules</h3>
<p>
  An exchange's preset (<code>setMarket</code>) has its price steps and its lot. What a broker takes for a symbol in a
  session is the broker's own, and changes with no release of the library: give it as <code>orderRules</code>, and
  again with <code>widget.setOrderRules</code> as the symbol or the session changes. <code>orderKinds</code> are the
  kinds of order the ticket offers in place of Market, Limit, Stop and Stop-limit, each by the exchange's name
  (<code>code</code>) and the kind the chart knows it as (<code>type</code>): that decides whether the ticket asks a
  price for it and how it is drawn, and the name goes with the order as <code>exchangeType</code>, for the broker.
  <code>timesInForce</code> are those taken (a kind may have its own), and <code>lot</code> stands over the market's.
  The paper account keeps the name on the order and trades it as its <code>type</code>: an opening or a closing
  auction is not simulated. An order from the right-click menu or the depth ladder goes out as the broker's kind of
  its type, with a time in force it takes, or not at all where the broker has none (a stop on HOSE). A bracket, a
  draft order dragged on the chart, and a position closed or reversed are not named: your adapter gives those the
  exchange's kind. An order at the market never carries a time in force.
</p>
<pre><code>{`const widget = new ChartWidget(host, {
  adapter, symbol: 'VNM', trading: true,
  orderRules: {
    orderKinds: [
      { code: 'LO', type: 'limit' },
      { code: 'ATO', type: 'market' },
      { code: 'ATC', type: 'market' },
      { code: 'MTL', type: 'market' },
    ],
    timesInForce: ['day'],
    lot: 100,
  },
})
// Another session, another list: an open ticket takes it at once
widget.setOrderRules({ orderKinds: [{ code: 'ATC', type: 'market' }, { code: 'LO', type: 'limit' }], timesInForce: ['day'], lot: 100 })

chart.on('orderPlace', (e) => send(e.payload.exchangeType ?? e.payload.type, e.payload))   // 'ATO', and type: 'market'`}</code></pre>

<h2>Act on orders and positions from the chart</h2>
<p>
  Order and position lines carry small buttons at their right end: <strong>×</strong>
  cancels an order or closes a position, <strong>⇅</strong> reverses a position, and an
  × on a stop-loss or take-profit line removes it. They raise the same intents as the
  API (<code>orderCancel</code>, <code>positionClose</code>, <code>positionReverse</code>,
  <code>positionModify</code> with <code>null</code>), so a connected adapter acts on them
  and a host without one gets the events. A button acts when it is released over it:
  a press that slides off does nothing. Turn any of them off with
  <code>lineButtons</code> in <code>setTradingConfig</code>.
</p>
<pre><code>{`chart.setTradingConfig({ lineButtons: { reverse: false } })  // keep cancel, close and remove-stops

chart.cancelOrderIntent('ord-1')
chart.closePositionIntent('pos-1')
chart.reversePositionIntent('pos-1')                 // close, then the same size the other way
chart.modifyPositionIntent({ positionId: 'pos-1', stopLoss: null }) // null removes the stop
chart.modifyPositionIntent({ positionId: 'pos-1', trailingStop: 150 }) // the stop trails the price by 150; null ends the trail`}</code></pre>
<p>
  An adapter that can reverse in one step implements <code>reversePosition</code>;
  without it the chart closes the position and sends a market order the other way.
  Orders take a <code>stopLoss</code>, a <code>takeProfit</code> and a
  trailing distance that carry over to the position they open.
</p>
<p>
  <strong>For adapter authors:</strong> in <code>PositionModifyIntent</code>,
  <code>stopLoss: null</code> (or <code>takeProfit: null</code>) means remove it, while a
  missing field means leave it as it is. Code written as
  <code>intent.stopLoss ?? position.stopLoss</code> would keep a stop the user removed.
</p>
<p>
  A <strong>trailing stop</strong> is a stop-loss that follows the price: a position's <code>trailingStop</code> is the distance, in price, its stop keeps behind the best price, up for a long and down for a short, and it never moves back. On the chart its tag reads TSL. A button on the stop's tag starts a trail at the stop's distance from the price now, or ends one; <code>lineButtons: {'{'} trailStop: false {'}'}</code> hides it. The paper account moves the stop itself. An adapter for a broker passes <code>trailingStop</code> on from <code>modifyPosition</code> (a number starts the trail, <code>null</code> ends it and leaves the stop where it is) and reports the position's <code>stopLoss</code> as the broker moves it. An order carries it too: <code>trailingStop</code> on an order makes the position it opens trail from the start, and a waiting order's stop reads TSL. In the order ticket it is the Trailing stop switch under the stop-loss, which trails at the stop's distance from the entry. The trail button on a stop's tag is filled while its stop is trailing.
</p>

<h2>Fills on the chart</h2>
<p>
  A fill shows as a small mark on its bar: solid where it opened a position,
  hollow where it closed one. The chart records the fills an adapter reports and
  emits <code>executionFill</code> with why it happened (<code>'order'</code>,
  <code>'close'</code>, <code>'reverse'</code>, <code>'stopLoss'</code>,
  <code>'takeProfit'</code>, <code>'liquidation'</code>, or <code>'adjustment'</code>,
  which has no mark: see below) and the profit or loss it realised.
</p>
<p id="fill-ids">
  Give a fill the <code>id</code> the broker gives it (a trade or an execution id) and it is kept once: one that
  comes again with an id the account was told already is that fill, not another, and is left out, so a fill read
  from the broker's history after its stream told of it is marked, logged and counted once, as it was first
  told, and no second <code>executionFill</code> follows. That is how to bring in what a stream leaves out: read
  the history and give each fill to <code>addFill</code>. An id is the fill's own within the
  <code>symbol</code> it names (some exchanges number their trades symbol by symbol), so name the symbol, the
  same each time; the ids are remembered until <code>clearFills</code>. Fills are kept in the order they are
  told: one read late is the last of them, whatever its time. A fill with no <code>id</code> is always a fill
  of its own.
</p>
<p id="fill-adjustments">
  Some fills are no trade of the trader's: after a stock split or a reverse split an exchange restates a
  position with a fill that closes it at the old size and one that opens it at the new one. Give those
  <code>reason: 'adjustment'</code>. They are kept with the fills, and the widget's History and Log name them
  "Adjustment" where an unknown reason reads "Order"; the chart puts no mark on their bars, since nothing was
  traded at their price. Their <code>pnl</code>, if they carry one, is counted like any fill's.
</p>
<pre><code>{`chart.on('executionFill', (e) => {
  const { id, side, price, quantity, reason, pnl } = e.payload
})

chart.addFill({ id: 't-91', symbol: 'BTCUSDT', orderId: 'o-7', side: 'buy', price: 64_150, quantity: 1, time: Date.now() })
chart.addFill({ id: 't-91', symbol: 'BTCUSDT', orderId: 'o-7', side: 'buy', price: 64_150, quantity: 1, time: Date.now() })  // the same fill: left out
chart.addFill({ id: 't-92', symbol: 'AAPL', orderId: 'o-8', side: 'sell', price: 180, quantity: 10, time: Date.now(), reason: 'adjustment' })
chart.getFills()        // the latest 1000
chart.getRealisedPnl()  // every fill's P&L since the last clearFills
chart.clearFills()
chart.setTradingConfig({ fillMarks: false })  // no marks`}</code></pre>

<h3>Three fills in one five-minute candle</h3>
<p>
  Start with a fresh chart with trading enabled and no broker connected. The first candle runs from
  14:30 to 14:35 UTC. In that interval the journal records one entry for two units and two exits for
  one unit each.
</p>
<pre><code>{`const start = Date.UTC(2025, 0, 6, 14, 30)
const minute = 60_000
chart.setData([
  { time: start,              open: 100, high: 104, low: 99,  close: 103, volume: 80 },
  { time: start + 5 * minute, open: 103, high: 105, low: 101, close: 104, volume: 60 },
])
chart.clearFills()
chart.addFill({ orderId: 'entry', side: 'buy',  price: 100, quantity: 2, time: start + minute })
chart.addFill({ orderId: 'exit1', side: 'sell', price: 102, quantity: 1, time: start + 2 * minute })
chart.addFill({ orderId: 'exit2', side: 'sell', price: 103, quantity: 1, time: start + 4 * minute })

chart.getFills().map(({ time, side, price, quantity }) => [
  new Date(time).toISOString().slice(11, 16), side, price, quantity,
])
// [['14:31', 'buy', 100, 2], ['14:32', 'sell', 102, 1], ['14:34', 'sell', 103, 1]]`}</code></pre>
<p>
  The candle summarizes market prices for five minutes. The fills keep their individual times, sides,
  prices and quantities. Marks on the same candle can overlap, so use <code>getFills()</code> to count
  the executions and check the two exits.
</p>

<h2>Right-click menus and the “+” by the price axis</h2>
<p>
  A right-click on the chart emits <code>chartContextMenu</code> with the part that was
  clicked (<code>'plot'</code>, <code>'pane'</code>, <code>'priceAxis'</code> or
  <code>'timeAxis'</code>) and the price and time there. On the left scale, while it reads
  lines of its own (compare lines, overlays on it), the area is <code>'priceAxis'</code> with
  <code>side: 'left'</code> and no price: its prices are the lines', not the chart's. With
  <code>features.priceAxisAddButton</code> a “+” follows the crosshair along the price
  axis; pressing it emits <code>priceAxisAdd</code> with its price. While it shows, the order
  and position tags end left of it, so it never covers their buttons.
</p>
<pre><code>{`const chart = new Chart(host, { features: { priceAxisAddButton: true } })

chart.on('chartContextMenu', (e) => {
  const { area, x, y, price, time } = e.payload
  openMyMenu(x, y)
})
chart.on('priceAxisAdd', (e) => openMyMenu(e.payload.x, e.payload.y, e.payload.price))`}</code></pre>
<p>
  ChartWidget builds its menus on these. Right-click the plot for an alert, a buy and a
  sell at that price (a limit on the side of the market where it would wait, a stop on
  the other), an order ticket and a horizontal line; then reset view, paste the drawings
  you copied, hide or remove the drawings, remove the indicators (a comparison with
  another symbol stays), export the data, and the settings.
</p>
<p>
  Right-click the price axis for its reset, auto scale, the inverted and the left-hand
  scale, one of its four modes (regular, logarithmic, percentage, indexed to 100), the
  labels on it and the lines across the chart in two submenus, an alert at the price, and
  the settings open on their Scales tab. The left scale, while it reads lines of its own, has a
  menu of its own: its reset, where the compare lines go (by their prices, all on the left scale
  or all on the price scale) and the settings; the price axis's menu offers where they go too, as
  with every line on the price scale the left scale and its menu are gone. The time axis has its reset, go to date and the
  time zone.
</p>
<p>
  An entry shows the widget's shortcut for it while that key is on: <kbd>Alt</kbd> +
  <kbd>R</kbd> reset view, <kbd>Alt</kbd> + <kbd>I</kbd> invert the scale, <kbd>Alt</kbd> +
  <kbd>G</kbd> go to date. A submenu opens on a click, <kbd>Enter</kbd>, <kbd>→</kbd> or a
  pointer resting on it, and <kbd>←</kbd> or <kbd>Escape</kbd> goes back; on a phone, where
  menus open from the bottom, its first row leads back. Add your own entries with
  <code>chartMenuItems</code> (see the <a href={href('/docs/api')}>API reference</a>).
</p>

<h2>Order ticket and account panel (ChartWidget)</h2>
<p>
  <strong>Account</strong> in the toolbar's <strong>Trade</strong> menu opens an account panel under the chart: open positions
  with their profit and loss, working orders, the fills so far with the P&amp;L
  realised, and a log of what happened to the orders. Each row closes, reverses or cancels. <strong>New order</strong> opens an
  order ticket: buy or sell, market, limit or stop, quantity, price, an optional
  stop-loss and take-profit, and time in force. It checks the order as you fill it in
  (a buy limit goes below the market, a stop-loss on the losing side of the entry…)
  and shows the reward:risk, and over the order's value what the account has free to pay for it
  (<code>freeMargin</code>), followed by the account's <code>currency</code> where the adapter names one.
  Placing it sends an <code>orderPlace</code> intent. With a
  market set (<code>chart.setMarket</code>), it also keeps its prices on the market's step and
  the order's price inside the day's ceiling and floor, starts at one lot, and takes whole lots above one
  (fewer shares are an odd-lot order of their own).
</p>
<p>
  Where the feed gives a bid and an ask, the ticket values, checks and sends a Buy at the ask and a Sell at the bid;
  else both at the last price. With an execution adapter connected it waits for the adapter's answer: it stays open
  with <strong>Sending…</strong> in place of its button and nothing to be changed, shuts once the order is taken, and
  when the order is refused it keeps what was typed and says why until the order is changed. After ten seconds with no answer it says so, and waits on: check your orders before sending again. A press outside the
  ticket does not shut it; Escape, Cancel and the cross do. Shut while the order is on its way, the ticket keeps what was
  typed until the answer comes: a refusal then stays as a note until it is closed, with <strong>Reopen ticket</strong>,
  which opens the ticket on what was typed and says why it was refused, as if it had stayed open. It is off while a
  ticket is open meanwhile, and on again once that is shut; once another symbol shows it goes, and the note keeps only
  what it says. On a phone the note sits above the drawing button. A ticket opened again
  before the answer comes is left as it is, and the refusal is a note that goes. An order taken keeps nothing. An order asked for in one press, from the right-click menu
  or a rung of the depth ladder, is for the market's lot (<code>volumeUnit</code>) where it has one, else for one.
</p>
<p>
  The ticket names the symbol beside its title. The type and the time in force are choices in a row
  (the arrow keys move between them); − and + move the quantity by a lot and a price by the market's step, and a
  price from the chart starts rounded to that step. A stop-loss or a take-profit, switched on, says how far it is from
  the entry in percent and what it would make or lose; under them a receipt sums the order up: its value, its risk,
  its reward and the one over the other. Switching between buy and sell keeps a waiting order where it was put (a buy
  stop over the market becomes a sell limit), and Place takes the side's colour.
</p>
<p>
  In the widget, a selected Long/Short Position drawing offers <b>Create order</b> in its toolbar while trading is on. It opens this ticket filled from
  the drawing: its side, entry as the price, stop-loss and take-profit, and the
  quantity its risk buys, taken down to the decimals the drawing writes. The
  order type follows the entry against the market, and nothing is sent until
  Place.
</p>
<p>
  The account panel's head keeps the open P&amp;L and the P&amp;L realised in sight on every tab. Its figures are
  set right in the mono type, money to the price step's decimals in the number locale; on a phone each row is a card
  of named figures.
</p>
<p>
  The widget says what became of an order it sent: one the adapter refused, in the adapter's own words, and one
  that filled in part with the rest dropped, how much of it filled.
</p>
<p>
  <strong>The Log tab</strong> lists what happened to the orders, the newest first: each one placed, moved,
  cancelled or filled, and what the broker refused with its reason. The chart keeps it, for a chart of your own
  too: <code>chart.getActivityLog()</code> gives the latest 200 entries, oldest first, each
  <code>{`{ time, kind, orderId, side, type, quantity, price, reason, pnl, message }`}</code> with what its
  <code>kind</code> has (<code>'placed'</code>, <code>'moved'</code>, <code>'cancelled'</code>,
  <code>'filled'</code>, <code>'rejected'</code>). It is read from the orders, fills and errors the chart is told,
  by an execution adapter or by <code>setOrders</code> and <code>addFill</code>. The orders there when it began
  are not in it, nor those there when an adapter is connected or taken away, or (with no adapter) when the symbol
  changes: they are what is there, not orders placed. An order filled in part and then taken off is logged
  cancelled. <code>chart.clearActivityLog()</code> empties it.
</p>
<p>
  <strong>Sell and Buy on the chart.</strong> While an execution adapter is connected, the widget shows two
  buttons under the chart's legend, each with the price it would trade at: the best bid on Sell and the best ask
  on Buy with the spread between them (<code>chart.setBidAsk</code>, or a feed whose ticks carry them), else the
  last price on both, as on a replay or when the feed gives one side only. A press opens the order ticket on that
  side, or with <a href="#instant-orders">instant orders</a> on, asks for the order itself.
  <code>executionChange</code> says when an adapter is connected or taken away, <code>bidAskChange</code>
  when the bid and the ask change, and the <code>tradeButtons</code> switch turns the buttons off.
</p>
<pre><code>{`const widget = new ChartWidget(host, {
  trading: true,         // default
  accountPanel: true,    // default when trading is on
  features: { tradeButtons: true },   // default: Sell and Buy under the legend, with a broker connected
})
widget.getChart().connectExecution(new PaperExecutionAdapter({ markPrice: 64_000 }))
widget.toggleAccountPanel(true)
// The panel follows ordersChange, positionsChange, executionFill and each tick.

widget.getChart().getActivityLog().at(-1)   // { time, kind: 'filled', side: 'buy', quantity: 1, price: 64_000, reason: 'order' }`}</code></pre>

<h3 id="instant-orders">Instant orders</h3>
<p>
  With instant orders on, a quantity takes the spread's place between Sell and Buy on the chart, and a press on
  either asks for an order at the market for that quantity, where it otherwise opens the ticket. The buttons are
  filled while they do, and each says what a press sends. They are off until asked for:
  <code>instantOrders: true</code> starts with them on, the trader turns them on and off in the toolbar's Trade
  menu, <code>widget.setInstantOrders(on)</code> does it from code and <code>widget.isInstantOrders()</code> reads
  it.
</p>
<p>
  The order is confirmed first, as any trade one press would make is, so it takes
  <code>confirmOrders: false</code> as well for one press to send it. It is held back where the ticket's own
  market order is, with a note that says why: with no live price (a feed that is down, or quiet for longer than
  <code>feedQuietAfter</code>), while trading is halted, without a quantity or with one the market's lot does not
  take, and under a broker's rules that have no order at the market; where they have one, the order goes by its
  name (<code>exchangeType</code>). The quantity starts on the market's lot (else 1), its − and + move it by
  that, and it starts over with the symbol.
</p>
<p>
  After an order goes, the buttons take no press until the broker answers it, and for half a second at least:
  a double press is one order, however fast the broker is. With no answer in ten seconds they take a press
  again and say to check the orders first. The widget does not keep the choice between visits:
  <code>onInstantOrdersChange</code> says when it changes, for an app that does. The
  <code>instantOrders</code> switch takes the entry out of the Trade menu and keeps them off, for a broker that
  must not offer them.
</p>
<pre><code>{`const widget = new ChartWidget(host, {
  trading: true,
  instantOrders: localStorage.getItem('instant') === '1',                         // as the trader left it
  onInstantOrdersChange: (on) => localStorage.setItem('instant', on ? '1' : '0'),
  // confirmOrders: false,                 // one press sends, with no dialog
  // features: { instantOrders: false },   // never offered
})
widget.setInstantOrders(true)
widget.isInstantOrders()   // true`}</code></pre>
<p>
  Fill marks belong to the symbol on the chart: switching symbol in the widget starts
  the next one with none.
</p>

<h2>Drag-to-create orders</h2>
<p>
  Start a single draggable order line, drag it to a price, and confirm — the order type
  (limit vs stop) is inferred from where you drop it relative to the current price. Pairs
  with <code>connectExecution</code> so a confirmed draft fills immediately.
</p>
<pre><code>{`chart.startOrderDraft('buy')   // draggable line at the latest close
chart.confirmOrderDraft()      // emits orderPlace -> a connected adapter fills it
chart.cancelOrderDraft()`}</code></pre>

<h2>Bracket orders (drag to place)</h2>
<p>
  Start a draggable bracket — entry plus stop-loss and take-profit zones — then
  drag the three lines to tune entry, risk, and reward. Confirm with
  <kbd>Enter</kbd> (or the Place button), cancel with <kbd>Esc</kbd>. In the
  widget, the green/red toolbar arrows start a long/short bracket. The chart
  emits a single <code>bracketPlace</code> event, and sends the bracket to a connected
  execution adapter (below); with none, the event is for your backend to act on.
</p>
<p>
  <strong>Its size.</strong> A bracket is for the quantity it is sized with. <code>{`{ quantity: 2 }`}</code> is
  that quantity. <code>{`{ risk: 50 }`}</code> is the money lost at the stop: the quantity is then 50 over the
  stop's distance from the entry (times <code>multiplier</code>, what a move of one in price is worth for one
  unit), rounded down to <code>quantityStep</code>, and follows the lines as they are dragged. The quantity is
  written on the entry's tag, and <code>bracketPlace</code> carries it. In the widget it is typed in a field
  on the bracket's bar, which starts at the quantity last typed, else at the market's lot, and
  <code>widget.startBracket(side, size)</code> takes a size too: a bracket sized by its risk has no field.
  <code>bracketQuantity(bracket, size)</code> is the same sum for your own code.
</p>
<p>
  With an execution adapter connected, the chart also sends a confirmed bracket to the
  adapter as one order: the entry, a limit when the price has to come back to it and a stop when it has to
  run on to it, its quantity, and its stop-loss and take-profit on it. Once the adapter took it, the chart
  sends <code>bracketOrder</code> with the order. If the adapter refuses it, it sends
  <code>executionError</code> with <code>command: 'bracketPlace'</code>. The widget says "placed" only then,
  and says why when it was refused. A bracket with no quantity is not confirmed, since no one saw a size to
  place: <code>confirmBracket()</code> returns false, and the bracket stays on the chart to be given one. One
  confirmed before the chart has a price to tell a limit entry from a stop is not sent.
  <code>executionError</code> gives the <code>reason</code> (<code>'noQuantity'</code>, <code>'noPrice'</code>),
  and the widget says so. An app that places the event's bracket itself connects with
  <code>brackets: 'event'</code>: the bracket then stays an event, and the widget says it was confirmed.
  Before 3.0 that was the default (see <a href={href('/docs/migration-3')}>Moving to 3.0</a>).
</p>
<pre><code>{`chart.startBracket('buy')          // entry defaults to the latest close
chart.startBracket('sell', 64_800) // or pin the entry price
chart.startBracket('buy', undefined, { quantity: 2 })                   // for two
chart.startBracket('buy', undefined, { risk: 50, quantityStep: 0.001 }) // for what loses 50 at the stop
chart.setBracketSize({ quantity: 3 })   // while it is placed
chart.getBracket()                      // { side, entry, stopLoss, takeProfit, quantity } or null

chart.on('bracketPlace', (e) => {
  const { side, entry, stopLoss, takeProfit, quantity, riskReward } = e.payload
  // with no adapter (or brackets: 'event'): submit to your OMS, then reflect fills back via chart.setOrders/setPositions
})

// The connected adapter places it
chart.connectExecution(broker)
chart.placesBrackets()   // true
chart.on('bracketOrder', (e) => console.log(e.payload.order.id))
// chart.connectExecution(broker, { brackets: 'event' })   // only the event: your code places it

chart.confirmBracket()  // same as Enter
chart.cancelBracket()   // same as Esc`}</code></pre>

<h2>Depth ladder (click to trade)</h2>
<p>
  An opt-in depth-of-market ladder renders the order book as price rows with
  bid/ask size columns — click an ask cell to buy, a bid cell to sell at that
  price. Enable with <code>depthLadder: true</code> and feed the book via
  <code>widget.setDepth</code>; clicks emit <code>orderPlace</code> intents for
  your OMS (the chart never trades itself). The same data also drives the
  on-chart depth overlay.
</p>
<p>
  The ladder is a page of the dock beside the chart (a sheet on a phone): open it from the Trade menu, its rail
  button or <code>widget.openPanel('depthLadder')</code>, and take its rail button away with
  <code>dock.depthLadder: false</code>. Asks sit over bids with the spread between them, each size on a bar grown from
  the price; the rows where your working orders wait carry their quantity.
</p>
<pre><code>{`const widget = new ChartWidget(host, { depthLadder: true })
widget.openPanel('depthLadder')   // a page of the dock; the Trade menu opens it too

widget.setDepth({
  bids: [{ price: 64_190, volume: 3.1 }, { price: 64_185, volume: 5.4 }],
  asks: [{ price: 64_205, volume: 2.0 }, { price: 64_210, volume: 8.7 }],
})

widget.getChart().on('orderPlace', (e) => {
  // { side, type: 'limit', price } — submit to your backend
})`}</code></pre>

<h2>Order book on the plot</h2>
<p>
  <code>features.depth</code> draws the order book on the plot, from the right edge, for a chart that only shows
  prices: it needs no orders and no trading UI, and works with <code>trading: false</code>. Feed it with
  <code>chart.setDepthData</code> (<code>widget.setDepth</code> does that too); the overlay is on once
  <code>features.depth</code> is, and <code>setDepthOverlay</code> changes how it looks.
</p>
<ul>
  <li><code>mode</code>: <code>'cumulative'</code> (default) adds each level to the ones nearer the market, so the bars grow away from it; <code>'level'</code> draws the size at each price alone, so a wall shows as one long bar.</li>
  <li><code>rowSize</code>: a bar's height in price. The levels are added up into rows that far apart, so a dense book under a coarse scale, or one with empty levels, still draws even bars (match it to your footprint's rows). <code>markBest</code> then lines the middle of the best rows.</li>
  <li><code>rowOrigin</code>: where the rows start, in price. Row k then runs from <code>rowOrigin + k × rowSize</code> to the next row's start, and a level on a row's start is in that row. A footprint whose cells start at multiples of its row size, each tick centred on its price, lines up with <code>rowOrigin: -tick / 2</code>. Without it each row is centred on a multiple of <code>rowSize</code>.</li>
  <li><code>markBest</code>: a line at the best bid and the best ask (<code>bestBidColor</code>, <code>bestAskColor</code>).</li>
  <li><code>maxWidth</code>: the longest bar in pixels (never more than the plot), <code>bidColor</code>, <code>askColor</code>.</li>
</ul>
<p>
  The book keeps its own lane by the price axis. Resting at the newest bars, the chart leaves the book's width
  free past them: the empty room of <code>rightMargin</code> counts toward it, and it takes a third of the plot at most.
  Panned into history, the view is left where it is. The volume profile's rows end left of the lane, so the
  two are not drawn over each other. <code>room: false</code> keeps the old layout, the book over the newest bars.
  With trading on, <code>{`setTradingConfig({ depthOverlay: { enabled: true } })`}</code> still turns it on as before.
</p>
<p>
  Under the pointer, a card beside it reads the level of the book there: its side, its price, its size and
  the size from the market to it (<code>Total</code>). Over the liquidity heatmap it reads the cell there, with
  the time its book was recorded. It is drawn with the crosshair, not with <code>features.crosshairTooltip: false</code>;
  <code>readout: false</code> turns it off, and <code>readoutLabels</code> gives its words in your language
  (the widget gives them in its own).
</p>
<pre><code>{`const chart = new Chart(host, {
  features: { trading: false, depth: true },       // display only: no orders, no trading UI
  depthOverlay: { mode: 'level', markBest: true, maxWidth: 140 },
})
chart.setDepthData(orderBook)                       // { bids, asks }; null clears it
chart.setDepthOverlay({ mode: 'cumulative' })       // change the look later
chart.setDepthOverlay({ readoutLabels: { bid: 'Mua', ask: 'Bán', size: 'KL', total: 'Tổng' } })`}</code></pre>

<h2>A book from snapshots and deltas</h2>
<p>
  An exchange's book stream sends the whole book once, then only the levels that changed, each message
  numbered. Give the first to <code>chart.setBookSnapshot</code> and each change to
  <code>chart.applyBookDelta</code> (<code>widget.setBookSnapshot</code> and <code>widget.applyBookDelta</code>
  do the same): the chart keeps the book, and draws it on the overlay, the ladder and the heatmap once a
  frame however many changes come in it (<code>bookUpdate</code> tells each frame's book). A size of 0
  takes a level away.
</p>
<ul>
  <li>A change follows the book when its <code>prevSeq</code> is the book's <code>seq</code> (OKX), or, without one, when
    <code>firstSeq</code>…<code>seq</code> holds the book's next number (Binance's <code>U</code>…<code>u</code>; leave
    <code>firstSeq</code> out for a feed that numbers each change). One the book already has is dropped (<code>'old'</code>).
    A change naming the book's last still follows when its own number is lower, as OKX numbers again after maintenance.
    Another symbol shown forgets the book: give the new one's snapshot. A snapshot or a change that names its
    <code>symbol</code> is refused while another is shown, as one fetched before the symbol changed would be.</li>
  <li>Start the stream first, then fetch the snapshot, as the exchanges ask. The changes that come before the
    snapshot, or while a new one is fetched, are held (<code>'waiting'</code>, the latest 1,000); once it comes,
    those it already has are dropped and the rest put in.</li>
  <li>One after a gap is not put in (<code>'gap'</code>): the book may be wrong from there on. <code>bookGap</code> is told
    once and the book is drawn faint until a new snapshot comes: fetch one when <code>bookGap</code> fires. It is told too
    when the changes held begin after the snapshot given, which is then older than they are.</li>
  <li>The book and the heatmap's newest column are drawn faint, and the ladder dimmed with "Book out of date" in its
    header, while the book waits, and while <code>chart.setDepthStale(true)</code> says its feed
    is quiet or reconnecting. The widget says so by itself while its own feed is quiet (<code>feedQuietAfter</code>),
    connecting, reconnecting or failed; a stream disconnected on purpose leaves the book as you give it.
    <code>bookStale</code> tells when it changes, <code>chart.getBookState()</code> where the book is.</li>
</ul>
<pre><code>{`const resync = async () => {
  const book = await fetchSnapshot(symbol)                                   // { seq: lastUpdateId, bids, asks }
  chart.setBookSnapshot({ ...book, symbol })                                 // refused if the chart moved on
}
socket.onmessage = (m) => {
  const d = JSON.parse(m.data)                                               // Binance depth diff
  chart.applyBookDelta({ symbol, firstSeq: d.U, seq: d.u, bids: levels(d.b), asks: levels(d.a) })
}
socket.onopen = resync                                                       // the stream first, then the book
chart.on('bookGap', resync)
chart.setDepthStale(true)    // your own book feed dropped; false once it is back`}</code></pre>

<h2>Liquidity heatmap</h2>
<p>
  Accumulate order-book snapshots into a heatmap behind the candles — each
  snapshot is a vertical strip where resting size lights up per price level
  (bids green, asks red). Liquidity walls that persist over time stand out.
  Toggle from the settings sheet (or <code>chart.setDepthHeatmapVisible</code>);
  <code>widget.setDepth</code> records a snapshot on every book update.
  With the heatmap on and a book in it, the volume profile's rows are drawn whole in one neutral colour, the theme's
  secondary text, not split into rising and falling volume: in the heatmap's two colours they would
  read as more of the book.
</p>
<p>
  It has only the books it was given. Fed live, it starts empty and gains one column per bar from then
  on: on an hourly chart, one column an hour. The settings sheet says so under its switch. To show it
  over the bars already on the chart, give it the books your server recorded for them, each with its
  bar's time (<code>chart.pushDepthSnapshot(book, bar.time)</code>), before or after the live ones. A book
  stamped with a bar's time replaces the one there, so the last book of each bar is the one shown.
  During a replay, a book recorded with no time belongs to the live series' last bar, the heatmap
  shows only the books of the bars the replay has shown, and the order book at the plot's edge,
  the live market's, is hidden until the replay ends.
</p>
<pre><code>{`chart.setDepthHeatmapVisible(true)
chart.setDepthHeatmapConfig({ opacity: 0.7, capacity: 240 })
chart.setDepthHeatmapConfig({ bidColor: '#1e88e5', askColor: '#fb8c00' })   // colours of its own; null: the theme's candles'

// each book update both draws the overlay/ladder and records a heatmap column
widget.setDepth(orderBook)
// low-level: chart.pushDepthSnapshot(orderBook) · chart.clearDepthHeatmap()
// books recorded for older bars, oldest first: chart.pushDepthSnapshot(orderBook, bar.time)`}</code></pre>

<h2>Signal markers</h2>
<p>Bot or signal-trading integrations can place directional arrows on the overlay.</p>
<pre><code>{`chart.addSignalMarker({
  id: 'sig-12',
  time: bar.time,
  price: bar.close,
  direction: 'long',
  confidence: 0.86,
  source: 'momentum-bot',
  label: 'EMA cross',
})

// A marker under the pointer, and a click on one
chart.on('signalMarkerHover', (e) => showNote(e.payload.marker, e.payload.x, e.payload.y))  // marker null: off it
chart.on('signalMarkerClick', (e) => openSignal(e.payload.marker))`}</code></pre>
<p>
  ChartWidget shows a note by a marker under the pointer: its label and source, side,
  price, confidence and time.
</p>

<h2>Marks</h2>
<p>
  What happened at a time (a headline, an earnings date, a dividend, a split) as a small badge at
  the foot of the price pane, on the bar that holds its time: a ring and a letter in its colour,
  filled under the pointer. The pointer over a badge reads its
  title and text; badges that would overlap gather into one with a count. A replay shows each
  mark as it reaches it. Renko, Kagi, line break, point &amp; figure and range bars draw none: their
  bars are not times.
</p>
<pre><code>{`chart.setMarks([
  { id: 'q3', time: reportedAt, kind: 'earnings', title: 'Q3 earnings', text: 'EPS 1.42 vs 1.31 expected' },
  { id: 'div', time: exDate, kind: 'dividend', title: 'Dividend 0.24 a share' },
  { id: 'n1', time: publishedAt, kind: 'news', title: headline, text: source, url: 'https://example.com/story' },
])
const id = chart.addMark({ time: Date.now(), title: 'Trading halted', label: 'H', color: '#e5484d' })
chart.removeMark('div')
chart.getMarks()      // earliest first
chart.clearMarks()

chart.on('markClick', (e) => openStory(e.payload.marks))   // one mark, or the several a badge gathers
// a click on a badge is a markClick, not a click or a barClick
chart.on('markHover', (e) => e.payload.marks)              // null: the pointer left the badge
chart.on('marksChange', (e) => e.payload.count)

new Chart(host, { features: { marks: false } })            // or chart.setFeatures({ marks: false })`}</code></pre>
<p>
  <code>kind</code> picks the letter and the colour: <code>news</code> N, <code>earnings</code> E,
  <code>dividend</code> D, <code>split</code> S, and <code>event</code> (or none) i. <code>label</code>
  (one or two characters) and <code>color</code> replace them. A mark needs a <code>title</code> and
  a <code>time</code>; only http(s) links are kept; a chart keeps up to 2,000. Marks are the feed's,
  not the user's: <code>saveState</code> does not hold them, so set them again after a load.
</p>
<p>
  ChartWidget puts the symbol's headlines on the chart from its news source (<code>news</code>, or
  the adapter's <code>fetchNews</code>); <code>newsMarks: false</code> keeps them to the symbol info
  panel. A click on a mark opens its link in a new tab; on a badge of several, a list of them, newest
  first. The widget's <code>marks</code> feature switch hides every mark. Your own
  <code>setMarks</code> and <code>clearMarks</code> leave the widget's headlines on the chart.
</p>

<h2>Trade zones</h2>
<p>Visualize entry → exit rectangles with P&amp;L coloring and direction badges.</p>
<pre><code>{`chart.addTradeZone({
  id: 'tz-1',
  direction: 'long',
  entryTime: openedAt,
  exitTime: closedAt,
  entryPrice: 65_100,
  exitPrice: 65_800,
})`}</code></pre>

<h2>Position label tokens</h2>
<p>
  Write a position's tag your way: <code>positionLabel</code> takes the place of the side and the profit
  after its quantity. It accepts a template string or a function returning a string.
</p>
<pre><code>{`chart.setTradingConfig({
  positionLabel: '{side} @ {entry} · {pnlSign}{pnlPct}%',
})`}</code></pre>

<p>
  Available tokens:
  <code>{'{side}'}</code>, <code>{'{qty}'}</code>, <code>{'{openQty}'}</code>,
  <code>{'{closedQty}'}</code>, <code>{'{entry}'}</code>, <code>{'{price}'}</code>,
  <code>{'{pnl}'}</code>, <code>{'{pnlPct}'}</code>, <code>{'{pnlSign}'}</code>.
</p>

<h2>P&amp;L gradient stops</h2>
<pre><code>{`chart.setTradingConfig({
  pnlThresholds: [
    { pnl: -Infinity, color: '#ef4444' },
    { pnl: 0,         color: '#94a3b8' },
    { pnl: 500,       color: '#10b981' },   // 500 or more in profit
  ],
})`}</code></pre>

<p>
  The open profit on the tag and the band to the price take the colour of the highest stop whose
  <code>pnl</code> is at or under the position's profit or loss, in money.
</p>
