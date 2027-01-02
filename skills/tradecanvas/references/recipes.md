# TradeCanvas recipes

Worked examples. Every `ts` block here is type-checked against the library in
CI (`pnpm docs:check`), so the calls are real.

## Your own data feed: a DataFeed

For a source of your own, a `DataFeed` is the shortest contract: the chart asks
for bars (`getBars`) and subscribes to live ones (`subscribeBars`), and does the
paging back, reconnecting, timeframes the feed lacks and resubscribing on a
switch itself. Give it as `feed` where an adapter would go. One feed serves any
number of charts (each subscribes on its own), so a grid takes one for all.

```ts
import { Chart, type DataFeed, type OHLCBar } from '@tradecanvas/chart';
import { ChartWidget } from '@tradecanvas/chart/widget';

const feed: DataFeed = {
  name: 'my-api',
  // The newest `countBack` bars, or the ones before `before` (the oldest bar's
  // time) when the chart pages back. An empty array means no more.
  getBars: async ({ symbol, timeframe, countBack, before, signal }): Promise<OHLCBar[]> => {
    const url = `/api/candles?symbol=${symbol}&tf=${timeframe}&limit=${countBack}&before=${before ?? ''}`;
    const res = await fetch(url, { signal });
    return res.json();
  },
  subscribeBars: ({ symbol, timeframe }, on) => {
    const ws = new WebSocket(`wss://example.com/klines/${symbol}/${timeframe}`);
    ws.onmessage = (m) => {
      const k: { bar: OHLCBar; closed: boolean } = JSON.parse(m.data);
      on.bar(k.bar, k.closed);             // the forming bar again, a new one, or its final values
    };
    ws.onclose = () => on.connection('disconnected');   // the chart loads and subscribes again
    return () => ws.close();
  },
};

const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
await chart.connect({ feed, symbol: 'AAPL', timeframe: '1h' });
new ChartWidget(document.getElementById('widget')!, { feed, symbol: 'AAPL' });
```

The subscriber also has `tick`, `symbolInfo` and `error`; a feed that never
calls `connection` counts as connected once `subscribeBars` returns. The
`signal` is aborted when the answer is no longer needed (a switch, a
disconnect), and what a subscription sends after its unsubscribe is dropped.
`feedFromAdapter(adapter)` and `adapterFromFeed(feed)` convert between the two
contracts; a connect given both an adapter and a feed throws.

Bars your app already has go through a `ManualFeed`: it keeps each series and
sends the bars you push to the charts subscribed to it, so the bars have one
writer instead of `setData` calls beside a stream.

```ts
import { Chart, ManualFeed, type OHLCBar } from '@tradecanvas/chart';

declare const chart: Chart;
declare const history: OHLCBar[];
declare const forming: OHLCBar;

const feed = new ManualFeed();
feed.setBars('AAPL', '1d', history);
await chart.connect({ feed, symbol: 'AAPL', timeframe: '1d' });
feed.pushBar('AAPL', '1d', forming);          // again as it forms
feed.pushBar('AAPL', '1d', forming, true);    // closed
```

## Your own data feed over REST

`PollingAdapter` turns any "give me the last N bars" endpoint into a live feed:
it loads history, polls, updates the forming bar and closes it on rollover.

```ts
import { Chart, PollingAdapter, type OHLCBar, type TimeFrame } from '@tradecanvas/chart';

const feed = new PollingAdapter({
  name: 'my-api',
  intervalMs: 5_000,
  fetchBars: async (symbol: string, timeframe: TimeFrame, limit: number): Promise<OHLCBar[]> => {
    const res = await fetch(`/api/candles?symbol=${symbol}&tf=${timeframe}&limit=${limit}`);
    const rows: [number, number, number, number, number, number][] = await res.json();
    return rows.map(([time, open, high, low, close, volume]) => ({ time, open, high, low, close, volume }));
  },
});

const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
await chart.connect({ adapter: feed, symbol: 'AAPL', timeframe: '1h', historyLimit: 500 });
```

## Your own data feed over WebSocket

`WebSocketAdapter` handles connecting, reconnecting and the history request;
you describe the URL, the subscribe message and how to read a frame.

```ts
import { Chart, WebSocketAdapter, type OHLCBar } from '@tradecanvas/chart';

interface KlineFrame { t: number; o: string; h: string; l: string; c: string; v: string; final: boolean }

const feed = new WebSocketAdapter({
  name: 'my-exchange',
  wsUrl: () => 'wss://stream.example.com/ws',
  subscribeMessage: ({ symbol, timeframe }) => ({ op: 'subscribe', channel: `kline.${timeframe}.${symbol}` }),
  fetchHistory: async (symbol, timeframe, limit): Promise<OHLCBar[]> => {
    const res = await fetch(`https://api.example.com/klines?symbol=${symbol}&interval=${timeframe}&limit=${limit}`);
    return res.json();
  },
  parseMessage: (raw) => {
    const k = (raw as { kline?: KlineFrame }).kline;
    if (!k) return null;
    const bar = { time: k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v };
    return { bar, closed: k.final };
  },
});

const chart = new Chart(document.getElementById('chart')!, {});
await chart.connect({ adapter: feed, symbol: 'BTCUSDT', timeframe: '1m' });
```

A frame for a bar already past, with `closed: true` (the venue's final that
came after the next bar's first frame, or a revision), corrects that bar: the
chart replaces the bar with its time and computes the indicators again from
it, the view kept. An older frame still forming is left out. Neither is a
live price: the adapter makes a tick from a frame's close only for the newest
bar, the last bar of the history it served counting, so the price line, the
alerts and the orders stay with the market, also when a feed sends its last
closed bar again on subscribing. A
`DataAdapter` of your own that makes ticks from its bars should do the same.

A feed that learns the symbol's details only after connecting (its decimals,
price step or hours, say on its first message) sends a `symbolInfo` event with
the `SymbolInfo`, as it sends its other events (`emitEvent('symbolInfo', info)`
in a subclass of these adapters). The chart applies it: the price scale,
legend and tags take the symbol's decimals, and so do drawing labels, price
limits and the widget's data window, alerts list and order ticket; the scale's
ticks take its price step. Send it again when the exchange changes the price
step: the grid, the scale and every price written follow at once, a `minTick`
with no `pricePrecision` gives the decimals itself, and an order placed before
rests where it was (`chart.formatOrderPrice(price)` writes one that is off the
new grid whole, where `formatPrice` would round it to a price it is not at).

## React, Vue, Svelte

The wrapper packages give a component with reactive props:

```tsx
import { TradeCanvas } from '@tradecanvas/react';
import { BinanceAdapter } from '@tradecanvas/chart';

const adapter = new BinanceAdapter();

export function PriceChart({ symbol }: { symbol: string }) {
  return (
    <TradeCanvas
      symbol={symbol}
      timeframe="15m"
      adapter={adapter}
      indicators={['rsi', { id: 'ema', params: { period: 50 } }]}
      onReady={(chart) => chart.setIndicatorValueLabelsVisible(true)}
      style={{ height: 480 }}
    />
  );
}
```

`indicators` takes ids or `{ id, params, position }`; one whose inputs change
is put back with them. With `data` at mount the component shows your bars and
opens no stream; `stream={false}` never opens one (and closes one it had), so a
chart mounted before its bars arrive doesn't start the default Binance feed.
Bars that go on from the last given (the last bar changed, or bars added:
`setBars((bars) => [...bars, next])`) go in as live ticks, so the view isn't
reset and alerts follow the price; any other array is a new series. Vue and
Svelte take the same, and a push onto the same array too. A change to one of
the last three bars before the forming one (`CORRECTABLE_BARS`), its time the
same, goes in as `updateBar`, the view kept too: in a new array, and in Vue and
Svelte in place. A change further back is a new series. `features` follows its
changes after mount.

`@tradecanvas/vue` and `@tradecanvas/svelte` take the same data props (Vue
emits `ready` and `crosshairMove` instead of the callback props). To drive the
widget or a bare `Chart` from a framework, create it in the mount hook on a
sized element and call `destroy()` in the unmount hook.

An app that wants to credit TradeCanvas places the badge: the words, the mark
and the wordmark as one link, in the text colour around it (so it follows the
app's theme). `size` / `height` is the mark's height in px, from 12; 14–16
fits a status strip. Import it from `@tradecanvas/chart/brand`, which reaches
none of the chart, so a page with the badge and no chart stays small.

```ts
import { createPoweredBy } from '@tradecanvas/chart/brand';

document.querySelector('#status-bar')?.append(createPoweredBy({ height: 14 }));
```

In Svelte: `import { PoweredBy } from '@tradecanvas/svelte'` and
`<PoweredBy size={14} />` (`href`, `target` and `class` too).

## A feed that corrects a closed bar

A venue sends its final for a bar after the next one has started, or revises
a bar it closed. `updateBar` puts it in place, wherever the bar is: the
indicators are computed again from it, and the view, the replay and the
alerts are left as they are. It returns `false` when no loaded bar has that
time; a new bar is `appendBar`'s.

```ts
import { Chart, type OHLCBar } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, {});
const res = await fetch('/api/candles?symbol=AAPL&tf=1h');
const bars: OHLCBar[] = await res.json();
chart.setData(bars);

/** A closed bar from your own socket: a new one, the forming one's close, or the final of an older one. */
function onClosedBar(bar: OHLCBar): boolean {
  const data = chart.getData();
  const last = data[data.length - 1];
  if (!last || bar.time > last.time) chart.appendBar(bar);
  else if (bar.time === last.time) chart.updateLastBar(bar); // the live price
  else return chart.updateBar(bar); // false: no loaded bar has bar.time
  return true;
}

const corrected: number[] = [];
chart.on('dataUpdate', (e) => {
  if (e.payload.kind === 'correction') corrected.push(e.payload.time);
});

onClosedBar({ time: bars[bars.length - 2].time, open: 101, high: 104, low: 100, close: 103, volume: 1_250 });
```

Send the bar whole: a missing volume is 0, as with `setData`. The same bar
sent again computes nothing, so a feed that sends its last closed bars on
every poll costs nothing for those that didn't change. With a connected feed,
send the bar again as closed instead (see the WebSocket recipe).

## A signal from an indicator on an indicator

An SMA of RSI, drawn in RSI's pane, and a signal when RSI closes above it.
It looks at the two last *closed* bars (the forming one still moves) and fires
once per bar:

```ts
import { Chart, BinanceAdapter, indicatorSource } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
await chart.connect({ adapter: new BinanceAdapter(), symbol: 'ETHUSDT', timeframe: '15m' });

const rsi = chart.addIndicator('rsi', { period: 14 })!;
const signal = chart.addIndicator('sma', { period: 9, source: indicatorSource(rsi, 'value') })!;

let lastSignalBar = -1;
chart.on('indicatorUpdate', () => {
  const r = chart.getIndicatorOutput(rsi)?.series ?? [];
  const s = chart.getIndicatorOutput(signal)?.series ?? [];
  const i = r.length - 2; // the bar that closed last
  if (i <= lastSignalBar) return;
  const [r0, r1, s0, s1] = [r[i - 1]?.value, r[i]?.value, s[i - 1]?.value, s[i]?.value];
  if (r0 === undefined || r1 === undefined || s0 === undefined || s1 === undefined) return;
  if (r0 <= s0 && r1 > s1) {
    lastSignalBar = i;
    console.log('RSI closed above its average');
  }
});
```

## A squeeze that lets go on busy volume

`squeeze` has a dot on each bar, `on` while the Bollinger Bands lie inside the
Keltner Channel and `off` once they don't; its `value` says which way the price
leans. `rvol` is the day's volume so far against the average by the same time
on other days: 1.5 is half as much again as usual. Read on the last *closed*
bar, once per bar:

```ts
import { Chart, BinanceAdapter } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
await chart.connect({ adapter: new BinanceAdapter(), symbol: 'BTCUSDT', timeframe: '15m' });

const squeeze = chart.addIndicator('squeeze', {}, 'bottom')!;
const volume = chart.addIndicator('rvol', { days: 3 }, 'bottom')!; // needs a day more than that loaded, and today

const BUSY = 1.5;
let lastChecked = -1;
chart.on('indicatorUpdate', () => {
  const s = chart.getIndicatorOutput(squeeze)?.series ?? [];
  const v = chart.getIndicatorOutput(volume)?.series ?? [];
  const i = s.length - 2; // the bar that closed last
  if (i <= lastChecked || v.length !== s.length) return;
  lastChecked = i;
  const letGo = s[i - 1]?.on !== undefined && s[i]?.off !== undefined;
  const busy = (v[i]?.value ?? 0) >= BUSY;
  if (letGo && busy) console.log(`The squeeze let go ${(s[i]?.value ?? 0) > 0 ? 'upward' : 'downward'}`);
});
```

With fewer days loaded `rvol` compares with those there are; it has no value
until the third day. `{ mode: 0 }` weighs each bar against the bars of its own
time alone, in place of the day so far.

## A backtest replayed on the chart

```ts
import { Chart, type OHLCBar, type SignalMarker, type TradeZone } from '@tradecanvas/chart';

declare const bars: OHLCBar[];            // the whole lookback
declare const signals: SignalMarker[];    // the backtest's buys and sells
declare const trades: TradeZone[];        // and its trades

const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
chart.setData(bars);
chart.setSignalMarkers(signals);
chart.setTradeZones(trades);

// Sweep the last 30 days in about 3.5 s: only those bars on the chart, each
// mark appearing as the replay reaches it, each trade open until its exit.
const DAY = 86_400_000;
chart.replayStart({ startTime: bars[bars.length - 1].time - 30 * DAY, hideHistory: true, duration: 3500 });
chart.on('replayStep', (e) => console.log(`${e.payload.barIndex + 1} / ${e.payload.total}`));
chart.on('replayComplete', () => chart.replayStop());   // the whole series, every mark
```

`revealMarks: false` shows every mark through the replay. `duration` plays
several bars a frame when it must; a frame that comes late slows the replay
rather than skip ahead. The bars before `startTime` come back with
`replayStop()`.

## Alerts beyond a price level

A line crossing another line, a fast move, a close past a level, and an end
date. They check on every live price, with the lines they watch taken at
the same moment: a connected stream's, or your own feed's through
`updateLastBar`, `appendBar` or `setCurrentPrice`:

```ts
import { Chart, BinanceAdapter } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
await chart.connect({ adapter: new BinanceAdapter(), symbol: 'BTCUSDT', timeframe: '1h' });

const ema = chart.addIndicator('ema', { period: 50 })!;
const rsi = chart.addIndicator('rsi', { period: 14 })!;

chart.createAlert({ with: { indicator: ema }, condition: 'crossingUp', message: 'above the 50 EMA' });
chart.createAlert({ condition: 'movesDown', percent: 4, bars: 6, message: 'dump' });        // bars: 2–500
chart.createAlert({ on: { indicator: rsi }, condition: 'greaterThan', value: 70, trigger: 'oncePerBarClose' }); // 'once' unless told; 'oncePerBar', 'everyTime'
chart.createAlert({ value: 64_000, message: 'today only', expiresAt: Date.now() + 86_400_000 });
chart.on('alertTriggered', (e) => console.log(e.payload.message, e.payload.channel, e.payload.target));
chart.on('alertExpired', (e) => console.log('expired', e.payload.id));
```

## Practising on a replay with a paper account

Replay an hourly chart with each bar forming along its minutes and trade it on
paper: orders fill as the drawn price reaches them, and fills land on the
replayed bars. Alerts keep watching
the live market meanwhile.

```ts
import { Chart, BinanceAdapter, PaperExecutionAdapter } from '@tradecanvas/chart';

const adapter = new BinanceAdapter();
const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
await chart.connect({ adapter, symbol: 'BTCUSDT', timeframe: '1h' });
chart.connectExecution(new PaperExecutionAdapter()); // a confirmed bracket is an order too ({ brackets: 'event' }: only the event)

// The chart fetches the minutes of the bars it is about to play (not the newest ones).
chart.replayStart({ animate: true, step: 'auto', startIndex: 300, paused: true, speed: 2 });
chart.replayResume();
// … place orders from the chart; chart.replaySeekToBar(i) jumps, chart.replayStop() goes back to live

// A bracket (entry, stop-loss, take-profit) to drag and confirm with Enter: it needs a size to be an order.
chart.startBracket('buy', undefined, { risk: 50, quantityStep: 0.001 }); // the quantity that loses 50 at the stop
// chart.startBracket('sell', 64_800, { quantity: 2 }); chart.setBracketSize({ quantity: 3 }); chart.getBracket()

// A target and a stop for one exit: the first to fill cancels the other (their tags read OCO).
chart.placeOrderIntent({ side: 'sell', type: 'limit', price: 66_000, quantity: 1, ocoGroup: 'exit' });
chart.placeOrderIntent({ side: 'sell', type: 'stop', price: 63_000, stopPrice: 63_000, quantity: 1, ocoGroup: 'exit' });
// timeInForce: 'gtc' | 'day' | 'gtd' (with expireTime, ms) | 'ioc' | 'fok' (filled at once, or refused: executionError)
// Every order goes out with a clientOrderId (its own, else one the chart gives it); placeOrderIntent returns the order as sent.
// 'orderPlaced' says the adapter took it; 'executionError' with the same clientOrderId says it was refused.
const sent = chart.placeOrderIntent({ side: 'buy', type: 'limit', price: 63_500, quantity: 1 });
chart.on('orderPlaced', (e) => { if (e.payload.intent.clientOrderId === sent?.clientOrderId) console.info('taken', e.payload.order.id); });
chart.on('executionError', (e) => { if (e.payload.clientOrderId === sent?.clientOrderId) console.warn('refused', e.payload.cause); });
// Your own ExecutionAdapter: placeOrder must resolve with the order or reject with why (the widget's ticket waits on it),
// and answer a repeat of a clientOrderId with the order already made.
// An account of several symbols: orders, positions and fills each name their `symbol`; the chart draws those of the one it shows
// (chart.getSymbol(); chart.setSymbol('ETHUSDT') says it for bars set by hand) and keeps the rest in getOrders()/getPositions()/getFills().
// Where the market's day stands, from your feed or broker, wins over the symbol's hours:
chart.setSessionPhase({ phase: 'halted', reason: 'Volatility pause', until: Date.now() + 5 * 60_000 });
chart.setSessionPhase('regular'); // 'premarket' | 'postmarket' | 'overnight' | 'auction' | 'closed' | 'maintenance'; null: back to the hours
// ChartWidget says it in its status bar; halted or in maintenance, its ticket sends no market order and positions are not
// closed (orders at a price still go). Another symbol starts with none; 'sessionPhaseChange' tells each change.
// The band a futures exchange takes limits in, from its ticker (it moves with the mark price: give it each time):
chart.setOrderPriceBand({ maxBuy: 67_553.9, minSell: 66_216.3 }); // one side alone is fine; null takes it away
// A limit order dragged stops at its side's price; ChartWidget's ticket shows both and sends no limit past its side's.
// Another symbol starts with none; 'orderPriceBandChange' tells each change. getOrderPriceBand() gives each side on the price grid, from inside.
// ChartWidget: orderRules / widget.setOrderRules({ orderKinds: [{ code: 'ATO', type: 'market' }], timesInForce: ['day'], lot: 100 })
// give a broker's own kinds of order; the exchange's name goes with the order as exchangeType.
// The chart names it on what it asks for; name it in an adapter of your own, and on the prices a paper account is fed:
// broker.setMarkPrice(price, time, 'ETHUSDT') works and values that symbol alone (no symbol: the price of everything, as before)
// broker.setQuote({ bid, ask }, 'ETHUSDT'): market orders buy at the ask and sell at the bid (null: back to the last price);
// a chart connected to the account tells it the quote it shows
// an expireTime is to come by chart.getTradingTime(): the clock's, or a replay's while a paper account trades on it
// type: 'stopLimit' has price (its limit) and stopPrice (where it begins to work): the chart draws both lines; dragging the order
// moves both, dragging its stop moves the stop alone, and 'orderModify' then carries newStopPrice beside newPrice
// Order flow: a bar may carry buyVolume (the part of its volume the buyers took) and a trade its side ('buy' | 'sell');
// barDelta(bar) is bought less sold (null where the bar does not say), and chart.addIndicator('voldelta', { mode: 1, anchor: 'session' })
// draws the true cumulative delta from such bars (an estimate from the close where they do not say). BinanceAdapter fills both in.
// new PaperExecutionAdapter({ fillSize: 2 }) fills a limit order in parts, two at each price that reaches it:
// the order stays in chart.getOrders() with its filledQuantity, each part is an 'executionFill' with what it left in `remaining`;
// an adapter's order carries `state` ('submitted' | 'working' | 'triggered' | 'rejected') and `rejectReason`: its tag and its panel row say so;
// 'ioc' then fills what there is and drops the rest (its fill says how much in `dropped`), 'fok' larger than the size is refused;
// market and stop orders fill whole
// new PaperExecutionAdapter({ positions: 'net' }) keeps one net position, as a futures account does
// new PaperExecutionAdapter({ balance: 10_000, leverage: 10, commission: { rate: 0.0004 } }) keeps its money:
// chart.getAccount() gives { balance, equity, marginUsed, freeMargin, … }, 'accountChange' follows it,
// and an order the free margin cannot carry is refused (executionError)
// With marginCallLevel: 1 and stopOutLevel: 0.5 it warns as the equity falls under the margin held ('marginCall', once)
// and closes positions under half of it, the one losing most first (fills with reason: 'liquidation'); marginLevel is in the account
// Profit in parts: takeProfits: [{ price, quantity }, …] on an order's intent or chart.modifyPositionIntent({ positionId, takeProfits });
// a part closes at each level, and takeProfit (or the stop-loss) closes what they leave;
// a position's level is dragged on the chart like its stop: 'positionModify' then carries all its takeProfits
// chart.getActivityLog(): each order placed, moved, cancelled or filled and what was refused, oldest first
// (the widget's account panel shows it in its Log tab, and Sell and Buy buttons under the legend while an adapter is connected)
```

Switching the interval mid-replay keeps the time: the replay waits for the new
bars and goes on there, fetching the new interval's finer bars itself. Switching the symbol ends a
replay the paper account trades, since its orders are of the old symbol.

## A real broker behind ChartWidget

Your broker goes in as an `ExecutionAdapter` (`chart.connectExecution(adapter)`): its
`placeOrder` resolves with the order or rejects with why, and answers a repeat of a
`clientOrderId` with the order already made, so a press sent twice is one order. The widget
then keeps orders safe with these options:

- `confirmOrders` (on unless `false`): a trade made in one press (a position closed or
  reversed, an order from the right-click menu or the depth ladder) asks first, saying side,
  quantity, price and symbol. The ticket's Place is its own confirmation.
- `instantOrders` (off unless `true`; `widget.setInstantOrders(on)`, or the trader in the
  toolbar's Trade menu): Sell and Buy on the chart send an order at the market for the
  quantity typed between them, where they otherwise open the ticket. It is confirmed first
  unless `confirmOrders` is `false`, and held back with no live price, in a halt, or off the
  market's lot. The widget does not keep the choice: `onInstantOrdersChange` tells the app.
  `features: { instantOrders: false }` never offers it.
- `feedQuietAfter` (seconds, 60 unless set): a connected feed that tells nothing for that long
  no longer counts as live; the status bar says so and the ticket sends no market order. A
  feed that is not connected also holds back one-press orders and a confirmed bracket or draft.
- `orderRules` (and `widget.setOrderRules` as the symbol or the session changes): the broker's
  kinds of order by the exchange's names, its times in force and its lot. The exchange's name
  goes with the order as `exchangeType`.
- `ticketPlace`: the order ticket in the dock (`'dock'`, the default) or a dialog (`'dialog'`).

```ts
import { BinanceAdapter, type ExecutionAdapter } from '@tradecanvas/chart';
import { ChartWidget } from '@tradecanvas/chart/widget';

declare const broker: ExecutionAdapter; // yours, over the broker's API

const widget = new ChartWidget(document.getElementById('chart')!, {
  symbol: 'BTCUSDT',
  timeframe: '1m',
  adapter: new BinanceAdapter(),
  confirmOrders: true,
  instantOrders: localStorage.getItem('instant') === '1',
  onInstantOrdersChange: (on) => localStorage.setItem('instant', on ? '1' : '0'),
  feedQuietAfter: 30,
  ticketPlace: 'dock',
  orderRules: { orderKinds: [{ code: 'LO', label: 'Limit', type: 'limit' }, { code: 'MTL', type: 'market' }], timesInForce: ['day'], lot: 100 },
  onReady: (chart) => chart.connectExecution(broker),
});

// The closing auction takes only its own kind of order:
widget.setOrderRules({ orderKinds: [{ code: 'ATC', type: 'market' }], timesInForce: ['day'], lot: 100 });
```

The widget sets the chart's order gate and position guard itself. On a `Chart` of your own,
set them: `setOrderGate` is asked before a bracket or a draft order confirmed on the plot is
sent (false: nothing is sent), `setPositionGuard` before a button on a position's line closes
or reverses it (call `send` to go ahead), and `getFeedTime()` says when the stream last told
anything (ms, null with bars set by hand). Set on `widget.getChart()`, they replace the
widget's own.

```ts
import type { Chart, ExecutionAdapter } from '@tradecanvas/chart';

declare const chart: Chart;
declare const broker: ExecutionAdapter;
declare function confirmWithTrader(text: string): Promise<boolean>;

/** How long the stream may tell nothing before its price no longer counts as live. */
const QUIET_MS = 30_000;

chart.connectExecution(broker);
chart.setOrderGate(() => {
  const told = chart.getFeedTime();
  return told !== null && Date.now() - told < QUIET_MS;
});
chart.setPositionGuard((action, positionId, send) => {
  const what = action === 'positionClose' ? 'Close' : 'Reverse';
  void confirmWithTrader(`${what} position ${positionId}?`).then((yes) => {
    if (yes) send();
  });
});
```

Fills: give each the broker's own `id` (a trade or an execution id) and its `symbol`, and it
is kept once, so what a stream leaves out can be read from the broker's history and given to
`addFill` with no fill marked, logged or counted twice (one that comes again is left out, and
no second `executionFill` follows; an id is a fill's own within its symbol, and is remembered
until `clearFills`). A fill the exchange made to restate a position after a split is no
trade of the trader's: `reason: 'adjustment'` lists it as "Adjustment" in the widget's History
and Log and puts no mark on its bar.

```ts
import type { Chart, FillEvent } from '@tradecanvas/chart';

declare const chart: Chart;
/** Your broker's fills of the day, each with the id the broker gives it; a split's records flagged. */
declare function fetchFills(): Promise<{ tradeId: string; symbol: string; orderId: string; side: 'buy' | 'sell'; price: number; size: number; time: number; pnl?: number; rebase: boolean }[]>;

async function reconcileFills(): Promise<void> {
  for (const row of await fetchFills()) {
    // With its symbol: a fill that names none is taken for the symbol the chart shows as it comes.
    const fill: FillEvent = { id: row.tradeId, symbol: row.symbol, orderId: row.orderId, side: row.side, price: row.price, quantity: row.size, time: row.time, pnl: row.pnl };
    // Those the stream told of already are left out by their id.
    chart.addFill(row.rebase ? { ...fill, reason: 'adjustment' } : fill);
  }
}
void reconcileFills();
```

## Another symbol's change beside yours, in percent

ETH's line on BTC's chart, each reading its change since the first bar on
screen on a percent price scale (held at the bar it was on while the chart is
dragged, moved once the drag is over), and a legend of your own from
`getCompareValues` (the widget's `addCompareSymbol` does all of this itself).
Fetch as many bars as the chart has, so the line starts where the chart does.
The lines follow the price scale: rebased on `'percentage'` and
`'indexedTo100'`, at their own prices on `'regular'` (the chart's first) and
`'logarithmic'`, so a line on a price axis reads the other symbol's price;
there a line near the bars' prices shares the price scale with them, and one
far from them (ETH beside BTC) goes on the left price scale, fit to the lines
there alone (`setCompareScale('left' | 'right')` puts every line on one side;
`'auto'`, the default, places each). A drag on the left scale stretches it alone;
`resetLeftPriceScale()` or a double-click there fits it again.
`setCompareColor(id, color)` redraws a line in another colour. In ChartWidget
the side is the setting `compareScale` (`'auto' | 'left' | 'right'`, kept with
the others), and each compare's legend row has a menu to show it another way.
Hence the `setScaleMode('percentage')` below. `setCompareMode` sets the way by
hand until the scale changes again.
Renko, Kagi, line break, point & figure and range bars draw no compare lines;
there `getCompareValues` gives each one's latest close and a null change, and
the indicators that read another symbol (`compareSymbol`, `compareSymbolPane`,
`spread`, the correlations) are not drawn either, nor those that count days
(`vwap`, `svwap`, `mtfma`): `getActiveIndicators()` gives
them `shown: false` and `offChartType: true`. The other indicators are worked
out on the bricks drawn, so `getIndicatorOutput(id).series` has a point per
brick there, and `crosshairMove`'s `time` dates a brick as the axis does:

```ts
import { Chart, BinanceAdapter } from '@tradecanvas/chart';

const adapter = new BinanceAdapter();
const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
await chart.connect({ adapter, symbol: 'BTCUSDT', timeframe: '1h' });

const eth = await adapter.fetchHistory('ETHUSDT', '1h', chart.getData().length);
chart.addCompareSymbol('eth', 'ETHUSDT', eth, '#7c4dff');
chart.setScaleMode('percentage');

const legend = document.getElementById('legend')!;
chart.on('crosshairMove', (e) => {
  // Its close at the bar and its change in %, as the line reads; `stale` past its last bar.
  // Both are null before its first bar: no figures then, not a lone '%'.
  legend.textContent = chart.getCompareValues(e.payload.barIndex)
    .map((v) => {
      const change = v.change === null ? '' : `${v.change.toFixed(2)}%`;
      return `${v.label} ${v.close ?? ''} ${change}`.trim();
    })
    .join('  ');
});
```

## Another symbol on its own scale, and the ratio of the two

ETH beside BTC on a price scale of its own, ETH's price again in a pane of its
own (`compareSymbolPane`; `compareSymbol` stays on the price pane), and BTC ÷ ETH
in a pane. The
indicators ask for the bars of the symbol they read; fetch them again when the
interval changes:

```ts
import { Chart, BinanceAdapter } from '@tradecanvas/chart';

const adapter = new BinanceAdapter();
const chart = new Chart(document.getElementById('chart')!, { theme: 'dark' });
await chart.connect({ adapter, symbol: 'BTCUSDT', timeframe: '1h' });

const load = async (symbol: string) => chart.setSymbolSeries(symbol, await adapter.fetchHistory(symbol, '1h', 1000));
chart.on('symbolSeriesRequest', (e) => void load(e.payload.symbol));

chart.addIndicator('compareSymbol', { symbol: 'ETHUSDT' }, 'bottom', { scale: 'left' });
chart.addIndicator('compareSymbolPane', { symbol: 'ETHUSDT' }); // its price in a pane of its own
const ratio = chart.addIndicator('spread', { symbol: 'ETHUSDT', mode: 'ratio' })!;
chart.setPaneScale(ratio, { percent: true });
```

## Prices in 32nds

A bond future quoted in 32nds and half 32nds, on High-Low bars, regular
session only:

```ts
import { Chart } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, {
  chartType: 'hiLo',
  priceFormat: { denominator: 32, subDenominator: 2 },  // 110'165 = 110 and 16.5/32
  extendedHours: false,
});
chart.setSymbolInfo({ symbol: 'ZN', timeZone: 'America/Chicago', sessions: [{ start: '07:20', end: '14:00' }] });
```

## A footprint chart: what traded at each price of a bar

`chartType: 'footprint'` draws, by each bar, what the sellers took at the bid and what the buyers
took at the ask at every price inside it. A feed with trades (`fetchTrades` and `subscribeTrades`,
as `BinanceAdapter` has) is asked for them while the footprint shows; only the newest bars have one
at first, and it grows with the live trades.

```ts
import { Chart, BinanceAdapter, footprintOf, footprintStats, type Trade } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, {
  chartType: 'footprint',
  // rowSize: the height of a row in price ('auto' unless set); cells: 'bidAsk' | 'delta' | 'volume';
  // imbalance: how many times one side has to outdo the other, a row apart, to be marked (0: none)
  // totals (true): bought less sold, and both together, written under each bar; false for none
  chartTypeOptions: { footprint: { rowSize: 5, cells: 'bidAsk', imbalance: 3, totals: true } },
});
await chart.connect({ adapter: new BinanceAdapter(), symbol: 'BTCUSDT', timeframe: '1m' });

// Trades or rows of your own instead ({ collect: false } stops the chart asking the feed):
declare const trades: Trade[]; // { time, price, volume, side?: 'buy' | 'sell' }
chart.addTrades(trades); // each in the bar of its time and the row of its price
chart.setFootprint(footprintOf(trades, '1m', 5)); // or whole rows: [{ time, levels: [{ price, buy, sell }] }]

const last = chart.getData().at(-1)!;
const rows = chart.getFootprint(last.time); // null for a bar with no footprint
if (rows) footprintStats(rows.levels); // { buy, sell, volume, delta, poc, maxSide, maxVolume, maxDelta }
```

Zoomed out, the numbers give way to a bar for each side, then to candles. `chart.clearFootprint()`
before another series' rows; a connected chart starts again by itself on another symbol or timeframe.
`chart.getFootprint()` gives copies. With no `rowSize`, trades given before the bars are kept until the
bars say the price a row is worked out from.

## A tape (time and sales), and the trades themselves

`tape: true` adds the tape to the widget's dock: the trades of the symbol newest on top, each with its
time, price and size in the colour of who took it. The widget follows the feed's trades (a feed with
`fetchTrades` and `subscribeTrades`) only while the tape is open. Without the widget,
`chart.followTrades()` and the `trades` event give the trades themselves.

```ts
import { BinanceAdapter, type Trade } from '@tradecanvas/chart';
import { ChartWidget } from '@tradecanvas/chart/widget';

const widget = new ChartWidget(document.getElementById('chart')!, {
  symbol: 'BTCUSDT',
  timeframe: '1m',
  adapter: new BinanceAdapter(),
  tape: { minSize: 0.5 }, // or tape: true; minSize leaves out the smaller trades
  // also side: 'buy' | 'sell' (one side's trades alone) and group: true (trades made together as one row);
  // what a reader chooses in the panel is kept in the browser and used over these, the least size by symbol;
  // persist: false keeps nothing
});
widget.openPanel('tape'); // or its rail button; false when the widget has no tape

// The trades themselves: the feed's recent ones (recent: true), then its live ones, none told twice.
declare function show(trade: Trade): void;
const chart = widget.getChart();
const stop = chart.followTrades(); // the feed is asked once, however many follow
chart.on('trades', (e) => {
  for (const trade of e.payload.trades) show(trade); // { time, price, volume, side?: 'buy' | 'sell' }
});
stop(); // let go of the feed (a footprint chart keeps following by itself)
```

Trades given with `chart.addTrades(trades)` are told as `trades` events too, and listed on the tape.
`chart.getTrades()` gives the trades told lately (up to 2,000), for a listener that comes after them.

## A Vietnamese stock, and VN30 futures

HOSE's rules on the chart: steps by price band, the day's ceiling and floor,
lots of 100 in the order ticket, the price board's colours. Preset prices are
in thousands of dong, as price boards show them (bars in thousands need
nothing more), and money is counted in dong: the presets' `contractMultiplier`
is 1,000, which the ticket's value, the panel's profit and the chart's tags
use; a `PaperExecutionAdapter` given no `multiplier` takes it from the chart.
`scaleMarketPrices(MARKET_HOSE, 1000)` reads dong, with a multiplier of 1. The axis
keeps its zone until `setTimeZone('exchange')`, and numbers their locale.

```ts
import { Chart, MARKET_HOSE, MARKET_VN30F, priceStepAt, vn30fContracts } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, { extendedHours: false, numberLocale: 'vi-VN' });
chart.setMarket(MARKET_HOSE);
chart.setTimeZone('exchange');                     // the market's zone: Asia/Ho_Chi_Minh
chart.setPriceLimits(25.35);                       // the reference: yesterday's close
console.log(chart.getPriceLimits());               // { ceiling: 27.1, floor: 23.6, reference: 25.35 }
console.log(chart.roundPrice(25.37), priceStepAt(9.5, MARKET_HOSE)); // 25.35 0.01

// VN30 futures: the front contract and its last trading day
const [front] = vn30fContracts(Date.now());
chart.setMarket(MARKET_VN30F);
console.log(front.symbol, front.lastTradingDay);   // e.g. VN30F2611 2026-11-19
```

## A Korean stock, and Upbit

KRX's rules (KOSPI, KOSDAQ; `MARKET_NXT` for Nextrade): steps by price band in
won, ±30% limits rounded as KRX rounds them, red up and blue down. Upbit's
REST API allows a browser one call in ten seconds: point `restBase` at a proxy.
With `numberLocale: 'ko-KR'` the legend, the crosshair tooltip, ChartWidget's
data window and the Date and Price Range box write volumes in 만, 억 and 조 (in a
widget: `chartOptions: { numberLocale: 'ko-KR' }`).

```ts
import { Chart, MARKET_KRX, MARKET_UPBIT_KRW, UpbitAdapter, formatVolumeLoc } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, { numberLocale: 'ko-KR' });
chart.setMarket(MARKET_KRX);
chart.setTimeZone('exchange');                     // Asia/Seoul
chart.setPriceLimits(9980);
console.log(chart.getPriceLimits());               // { ceiling: 12970, floor: 6990, reference: 9980 }
console.log(formatVolumeLoc(345_000_000, 'ko'));   // 3.45억

// Upbit's KRW market, through a proxy of your own
chart.setMarket(MARKET_UPBIT_KRW);
chart.connect({ adapter: new UpbitAdapter({ restBase: '/upbit' }), symbol: 'KRW-BTC', timeframe: '1m' });
```

## Bars of a day in the exchange's time

The 4H, 1D, 1W and 1M bars the library builds start at the exchange's midnight
when it knows the zone: for Ho Chi Minh City, 1D at 00:00 there and 4H at 08:00
and 12:00. Which zone depends on where the bars come from:

- **Timeframes a feed lacks** (built from its `supportedTimeframes`): only the
  `SymbolInfo.timeZone` its `resolveSymbol` answers. `setMarket` doesn't move
  them; a feed without `resolveSymbol` (or that fails to answer) gets UTC days,
  after a failed answer until the chart loads the symbol afresh.
- **Bars given to `widget.setData`**: the symbol's zone (`setSymbolInfo`), else
  the market's (`setMarket`).

Bars your own code builds (from trades, or hours into days) should start at the
same place: `timeframeBucketStart` with the zone. 1h and shorter keep their
floor on the epoch; daily bars stamped at 00:00 UTC keep their dates.

```ts
import { resampleBars, timeframeBucketStart, type OHLCBar, type TimeFrame, type Trade } from '@tradecanvas/chart';

const timeZone = 'Asia/Ho_Chi_Minh';

/** The bars with `trade` in them: it starts a bar of `timeframe`, or joins the last one. */
function withTrade(bars: readonly OHLCBar[], trade: Trade, timeframe: TimeFrame): OHLCBar[] {
  const time = timeframeBucketStart(trade.time, timeframe, { timeZone });
  const last = bars[bars.length - 1];
  if (last?.time !== time) {
    return [...bars, { time, open: trade.price, high: trade.price, low: trade.price, close: trade.price, volume: trade.volume }];
  }
  const merged = { ...last, high: Math.max(last.high, trade.price), low: Math.min(last.low, trade.price), close: trade.price, volume: last.volume + trade.volume };
  return [...bars.slice(0, -1), merged];
}

// 09:15 on 23 October there: its 1D bar opens at 17:00 UTC on the 22nd, its 4H bar at 08:00 there.
const at = Date.UTC(2026, 9, 23, 2, 15);
console.log(new Date(timeframeBucketStart(at, '1d', { timeZone })).toISOString()); // 2026-10-22T17:00:00.000Z
console.log(withTrade([], { time: at, price: 1250.5, volume: 3 }, '4h')[0].time === Date.UTC(2026, 9, 23, 1)); // true

// Hours into days and weeks, all at once
declare const hours: OHLCBar[];
const days = resampleBars(hours, '1d', { timeZone });
const weeks = resampleBars(days, '1w', { timeZone });
```

## The order book on the price chart, display only

`features.depth` draws the book on the plot from the right edge; it needs no orders and works with `trading: false`. `mode: 'level'` shows each price's own size (a wall is one long bar), `'cumulative'` (default) adds the levels away from the market; `markBest` lines the best bid and ask. `rowSize` (in price) adds the levels up into rows that far apart, for a dense book under a coarse scale or a book with gaps; `rowOrigin` sets where those rows start (`-tick / 2` lines them up with a footprint whose cells start at multiples of the row size), else each row is centred on a multiple of `rowSize`. The newest bars rest left of the book's lane (the empty room of `rightMargin` counts toward it; `room: false` draws the book over them as before), and the volume profile ends left of it. A card under the pointer reads the level there (side, price, size, total) and, over the liquidity heatmap, the cell there with its time; `readout: false` turns it off, `readoutLabels` translates it. The heatmap has only the books it is given: live, one column per bar from now on; push the books your server recorded for older bars with their time (`chart.pushDepthSnapshot(book, bar.time)`).

```ts
import { Chart } from '@tradecanvas/chart';

declare const host: HTMLElement;
declare const orderBook: { bids: { price: number; volume: number }[]; asks: { price: number; volume: number }[] };

const chart = new Chart(host, {
  features: { trading: false, depth: true },
  depthOverlay: { mode: 'level', markBest: true, maxWidth: 140 },
  rightMargin: 14,
});
chart.setDepthData(orderBook); // on every book update; null clears it
chart.setDepthOverlay({ mode: 'cumulative', rowSize: 0.5 }); // rows of 0.5 in price
```

A feed that sends the book once, then numbered changes (an exchange's depth stream): give the book to `setBookSnapshot` and each change to `applyBookDelta`, not each to `setDepthData`. Start the stream, then fetch the snapshot: changes that come before it are held and put in after it. The chart keeps the book, draws it once a frame, drops a change it already has, and after a gap draws the book faint and tells `bookGap` until the next snapshot. Name the `symbol` on both, so a snapshot fetched before the symbol changed is refused. A size of 0 removes a level. `setDepthStale(true)` draws the book faint while your feed is down (the widget does it from its own feed's health).

```ts
import { Chart } from '@tradecanvas/chart';

declare const chart: Chart;
declare function fetchSnapshot(): Promise<{ seq: number; bids: { price: number; volume: number }[]; asks: { price: number; volume: number }[] }>;
declare const diff: { U: number; u: number; b: [string, string][]; a: [string, string][] };

const levels = (rows: [string, string][]) => rows.map(([price, volume]) => ({ price: Number(price), volume: Number(volume) }));
const symbol = 'BTCUSDT';
const resync = () => void fetchSnapshot().then((book) => chart.setBookSnapshot({ ...book, symbol }));
chart.on('bookGap', resync);
// On each message of the stream, opened before the first resync():
const step = chart.applyBookDelta({ symbol, firstSeq: diff.U, seq: diff.u, bids: levels(diff.b), asks: levels(diff.a) }); // 'applied' | 'old' | 'gap' | 'waiting' | 'refused'
resync();
chart.setDepthStale(false);
```

## Small charts around the chart: a book's depth, an equity curve, a gauge

Every finance chart takes `theme`, `font`, `locale` (a BCP 47 tag for numbers and dates) and `ariaLabel`, and has `setOptions`, `setTheme` and `destroy`. Text is in the system's sans face unless `font` names another. `entrance: true` (off by default, `PerformanceDashboard` too) brings the chart in once as it is first drawn: bars grow, a donut turns open, a line opens from left to right. `emptyText: 'No trades yet'` is written in the middle of a chart with nothing to show; without it an empty chart is blank.

```ts
import { DepthChart, EquityCurveChart, WaterfallChart, GaugeChart, SparklineChart, ScatterChart, PerformanceDashboard, findDrawdowns, type EquityPoint } from '@tradecanvas/chart';

const el = (id: string) => document.getElementById(id)!;

// An order book's depth: cumulative volume either side of the middle price.
const depth = new DepthChart(el('depth'), {
  data: { bids: [{ price: 99.5, volume: 12 }, { price: 99, volume: 30 }], asks: [{ price: 100.5, volume: 9 }, { price: 101, volume: 24 }] },
  spreadLabel: 'Spread',
});
depth.update({ bids: [{ price: 99.5, volume: 14 }], asks: [{ price: 100.5, volume: 7 }] });

// An account's value over time, its falls from a peak shaded, against a benchmark with times of its own.
new EquityCurveChart(el('equity'), {
  data: [{ time: Date.UTC(2026, 0, 1), value: 100_000 }, { time: Date.UTC(2026, 1, 1), value: 104_500 }, { time: Date.UTC(2026, 2, 1), value: 102_300 }],
  benchmark: [{ time: Date.UTC(2026, 0, 1), value: 100_000 }, { time: Date.UTC(2026, 2, 1), value: 101_000 }],
  benchmarkLabel: 'VN-Index',
  drawdown: true,
  fillArea: true,
  locale: 'vi',
});

// Fixed values on an equity curve: lines with their values at the axis, and tinted bands under the curve.
// The value scale widens to show them unless `fitLevels: false`; setOptions changes them in place.
const priced = new EquityCurveChart(el('structure'), {
  data: [{ time: Date.UTC(2026, 0, 1), value: 36_000 }, { time: Date.UTC(2026, 5, 1), value: 42_300 }],
  levels: [{ value: 41_250, label: 'BOS', color: '#e0a030', labelAt: 'start' }, { value: 38_900, label: 'Equilibrium', dash: [] }],
  bands: [{ from: 38_900, to: 44_100, label: 'Premium', color: 'rgba(232, 80, 91, 0.10)' }],
});
priced.setOptions({ levels: [{ value: 42_000, label: 'CHoCH' }] });

// A portfolio's drawdowns, clicked: marks are lines up the plot at moments, spans tint stretches of time, onPointClick gives
// the point the readout gives, findDrawdowns lists the falls ({ from, peak, lowTime, low, to: null while not made good, depthPct }).
declare const account: EquityPoint[];
declare const rebalances: number[];
const falls = findDrawdowns(account, { minDepthPct: 5 });
const portfolio = new EquityCurveChart(el('portfolio'), {
  data: account,
  drawdown: true,
  marks: rebalances.map((time) => ({ time, label: 'Rebalance' })),
  onPointClick: ({ time }) => {
    const fall = falls.find((f) => time >= f.from && time <= (f.to ?? Infinity));
    portfolio.setOptions({ spans: fall ? [{ from: fall.from, to: fall.to, label: `${fall.depthPct.toFixed(1)}%` }] : [] });
    // What each position lost in it is your own data: show it in a WaterfallChart.
  },
});

// Steps to a total. A bar with no `type` is a step up or down; `total` and `subtotal` start from zero.
new WaterfallChart(el('pnl'), {
  data: [{ label: 'Revenue', value: 120 }, { label: 'Costs', value: -45 }, { label: 'Tax', value: -15 }, { label: 'Net', value: 60, type: 'total' }],
});

// One value against bands.
const gauge = new GaugeChart(el('risk'), { value: 62, min: 0, max: 100, zones: [{ from: 0, to: 50, color: '#1fa874' }, { from: 50, to: 100, color: '#e8505b' }] });
gauge.setValue(71);

// A line with no axes, for a table's cell.
new SparklineChart(el('spark'), { data: [3, 5, 4, 8, 6, 9, 7], mode: 'area', showLastPoint: true });

// Risk against return, one bubble a holding.
new ScatterChart(el('risk-return'), {
  series: [{ name: 'Holdings', points: [{ x: 12, y: 8, size: 30, label: 'AAA' }, { x: 20, y: 15, size: 10, label: 'BBB' }] }],
  xLabel: 'Volatility %',
  yLabel: 'Return %',
});

// A backtest's result as a page: stats, equity, drawdown and monthly returns.
declare const result: ConstructorParameters<typeof PerformanceDashboard>[1]['result'];
new PerformanceDashboard(el('report'), { result, title: 'Strategy', labels: { equityCurve: 'Equity', monthlyReturns: 'By month' } });
```

## Options and portfolios: payoff, smile, box plot, radar, sunburst, stacked area

An options position's profit and loss at expiry, and where it breaks even:

```ts
import { PayoffChart, optionPrice, payoffStats, positionValue, type OptionLeg } from '@tradecanvas/chart';

const condor: OptionLeg[] = [
  { type: 'put', side: 'long', strike: 90, premium: 1 },
  { type: 'put', side: 'short', strike: 95, premium: 2.5 },
  { type: 'call', side: 'short', strike: 105, premium: 2.5 },
  { type: 'call', side: 'long', strike: 110, premium: 1 },
];
const payoff = new PayoffChart(document.getElementById('payoff')!, { legs: condor, multiplier: 100, spot: 101.4, spotLabel: 'Spot' });

const { maxProfit, maxLoss, breakevens } = payoffStats(condor, 100); // 300, -200, [92, 108]; null where there is no limit

// Before expiry: a second, dashed line by Black-Scholes (European options, one volatility; a model's answer, not a quote).
payoff.setOptions({ model: { daysToExpiry: 30, volatility: 0.25, rate: 0.03 } });
const withThirtyDays = positionValue(condor, 100, { daysToExpiry: 30, volatility: 0.25 }, 100);
const oneCall = optionPrice('call', 100, 105, { years: 30 / 365, volatility: 0.25 });
```

Values against a strike or a tenor (`CurveChart`), how groups of values spread (`BoxPlotChart`), several measures at once (`RadarChart`), parts inside parts (`SunburstChart`) and a mix over time (`StackedAreaChart`):

```ts
import { CurveChart, BoxPlotChart, RadarChart, SunburstChart, StackedAreaChart } from '@tradecanvas/chart';

new CurveChart(document.getElementById('smile')!, {
  series: [{ name: '1M', points: [{ x: 90, y: 31 }, { x: 100, y: 24 }, { x: 110, y: 27 }] }],
  markers: [{ x: 101.4, label: 'ATM' }],
  // A term structure names its tenors: ticks: [{ x: 30, label: '1M' }, { x: 365, label: '1Y' }]
});

new BoxPlotChart(document.getElementById('spread')!, {
  data: [{ label: 'Mon', values: [0.4, -1.2, 0.8, 2.1, -0.3] }, { label: 'Tue', values: [1.1, 0.2, -0.6, 0.9, 0.3] }],
  colorBySign: true,
  onBoxClick: (group, stats) => console.log(group.label, stats.median),
});

new RadarChart(document.getElementById('scorecard')!, {
  axes: [{ label: 'Sharpe', max: 3 }, { label: 'Sortino', max: 3 }, { label: 'Calmar', max: 3 }],
  series: [{ name: 'Strategy', values: [1.8, 2.4, 1.5] }, { name: 'Benchmark', values: [1, 1.3, 0.7] }],
  onAxisClick: ({ axis, values }) => console.log(axis, values), // the measure, and each series' value on it
});

new SunburstChart(document.getElementById('holdings')!, {
  data: [{ label: 'Stocks', children: [{ label: 'Banks', value: 22 }, { label: 'Technology', value: 14 }] }, { label: 'Bonds', value: 23 }],
  onNodeClick: (node, path) => console.log(node.label, path),
});

new StackedAreaChart(document.getElementById('mix')!, {
  categories: ['Jan', 'Feb', 'Mar'],
  series: [{ name: 'Stocks', values: [40, 44, 47] }, { name: 'Bonds', values: [30, 29, 27] }],
  normalized: true,
});
```

Values over two axes in a box that a drag turns (`SurfaceChart`), and columns in the same box (`Bar3DChart`):

```ts
import { SurfaceChart, Bar3DChart, depthSurface, type DepthSnapshot } from '@tradecanvas/chart';

// values[yIndex][xIndex]: numbers along an axis are placed by value, names evenly.
const surface = new SurfaceChart(document.getElementById('vol-surface')!, {
  x: [90, 100, 110],
  y: ['1M', '3M', '1Y'],
  values: [[0.31, 0.24, 0.27], [0.28, 0.23, 0.25], [0.26, 0.22, 0.23]],
  xLabel: 'Strike', yLabel: 'Expiry', valueLabel: 'IV',
  view: { yaw: -35, pitch: 28 }, // degrees; a drag turns it, a double click comes back here
  onPointClick: (point) => console.log(point.x, point.y, point.value),
});
surface.setView({ yaw: 40 });

// An order book's depth over time, each book a slice.
declare const books: DepthSnapshot[]; // { time, bids: [{ price, volume }], asks: [...] }
new SurfaceChart(document.getElementById('depth-history')!, {
  ...depthSurface(books, { levels: 48 }),
  style: 'slices',
  yFormat: (ms) => new Date(ms).toISOString().slice(11, 16),
});

new Bar3DChart(document.getElementById('returns')!, {
  categories: ['Q1', 'Q2', 'Q3', 'Q4'],
  series: [{ name: 'Stocks', values: [4.2, 6.1, -2.4, 5.3] }, { name: 'Bonds', values: [1.1, 0.8, 1.6, -0.5] }],
});
```

## A chart as a picture, on paper, and drawn with no page

Every chart gives a picture of itself: the price chart (`Chart`, and `ChartWidget` through `widget.chart`) and each finance chart have the same methods.

```ts
import { Chart, EquityCurveChart, chartsToPdf, renderFinanceChart, renderPriceChart, type OHLCBar } from '@tradecanvas/chart';

declare const chart: Chart;
declare const equity: EquityCurveChart;

chart.screenshot('btc-1h');                                  // btc-1h.png, read off the screen
chart.screenshot('btc-1h', { pixelRatio: 3, type: 'webp' }); // drawn again with three times the pixels
const url = chart.screenshotDataURL({ theme: 'light' });     // another theme; the chart on the page stays as it is
const blob = await equity.screenshotBlob({ width: 1200, height: 400, type: 'jpeg', quality: 0.9 }); // a finance chart takes a size too
const copied = await chart.copyScreenshot();                 // false where the browser has no clipboard for pictures
const slide = chart.toCanvas({ width: 1920, height: 1080 }); // laid out again at that size, the same bars on view, no crosshair; the page's chart is left as it is

chart.print({ title: 'BTCUSDT, 1h' });                       // the print dialog, for the chart alone; light and at 2x by default
const pdf = await chart.toPdf({ pageSize: 'letter', title: 'BTCUSDT' });       // a Blob, or null with no picture to make
const report = await chartsToPdf([chart, equity], { title: 'March' });        // a page each

// With no page (Node with a canvas library, a worker): a finance chart on a context of your own.
declare const ctx: OffscreenCanvasRenderingContext2D;
ctx.scale(2, 2);
renderFinanceChart(ctx, 'equityCurve', { data: [{ time: 0, value: 100 }, { time: 86_400_000, value: 104 }], theme: 'light' }, { width: 800, height: 400 });

// The price chart with no page: one frame, the same picture `Chart` draws of the same bars.
declare const bars: OHLCBar[];
declare const NodePath2D: typeof Path2D; // in Node: import { Path2D } from '@napi-rs/canvas' (a worker has its own, and needs none given)
renderPriceChart(
  ctx,
  {
    data: bars, // every bar is on view when they fit; visibleRange: { from, to } (times) names others
    symbol: 'BTCUSDT',
    timeframe: '1d',
    theme: 'light',
    timeZone: 'Asia/Ho_Chi_Minh', // the machine's own zone with none
    indicators: [
      { id: 'ema', params: { period: 21 } },
      { id: 'rsi', instanceId: 'momentum' }, // a pane of its own
      { id: 'stochastic', pane: 'momentum' }, // in that pane
    ],
    drawings: [
      ...chart.getDrawings(), // a chart set up in the browser, drawn again elsewhere
      { type: 'horizontalLine', anchors: [{ time: bars[0].time, price: 70 }], paneId: 'momentum' }, // one by hand, on that pane
    ],
    markers: [{ time: bars[40].time, price: bars[40].low, direction: 'long', confidence: 0.8, source: 'strategy', label: 'Buy' }],
    features: { volume: false },
    path2D: NodePath2D,
  },
  { width: 800, height: 400 },
);
```

`renderFinanceChart` names a chart by its class name without `Chart`, first letter small (`'bar'`, `'boxPlot'`, `'surface'`, `'bar3d'`).

`renderPriceChart` takes what `Chart` takes of how the chart looks (`chartType`, `theme`, `font`, `overrides`, `density`, `logScale`, `numberLocale`, `priceFormat`, `watermark`, `features`), and as options what a chart on a page is given by calls: `data`, `symbol`, `timeframe`, `indicators` (as `chart.getIndicatorSetup()` gives them), `drawings` (as `getDrawings()` gives them or `addDrawing()` takes one), `markers`, `visibleRange`, `pricePrecision`, `timeZone`, `symbolSeries` (other symbols' bars, for `'compareSymbol'` and the like), and `plugins`. The picture is the one a chart on a page gives after `chart.fitContent()`. In Node it needs a canvas library with `Path2D` (`@napi-rs/canvas`, `skia-canvas`), given as `path2D`. It has no crosshair, orders, positions, alerts or compare lines, and it throws, naming the option, for one that is wrong (an indicator it does not know, a time zone, a theme).

## A dashboard: net flows, allocation and returns

The finance charts take an element and their options, and size themselves to it.

```ts
import { BarChart, DonutChart, HistogramChart } from '@tradecanvas/chart';

new BarChart(document.getElementById('flows')!, {
  categories: ['6/10', '7/10', '8/10'],
  series: [{ name: 'Net', values: [-660, 860, -280] }],
  colorBySign: true,
  onBarClick: ({ category, value }) => console.log(category, value),
});

new DonutChart(document.getElementById('allocation')!, {
  data: [{ label: 'Stocks', value: 52 }, { label: 'Bonds', value: 23 }, { label: 'Cash', value: 25 }],
  centerLabel: 'Total',
  centerValue: '1.2B',
});

new HistogramChart(document.getElementById('returns')!, {
  values: [-1.2, 0.4, 0.8, -0.3, 1.5, 0.2],
  binWidth: 0.5,
  colorBySign: true,
  markers: [{ value: 0.23, label: 'Mean' }],
});
```

Days on a calendar, correlations in a matrix, and a market map by sector:

```ts
import { CalendarChart, MatrixChart, HeatmapChart, correlationMatrix } from '@tradecanvas/chart';

new CalendarChart(document.getElementById('sessions')!, {
  data: [{ date: '2025-01-02', value: 1.2 }, { date: '2025-01-03', value: -0.8 }],
  weekdays: 5,
  colorScale: { min: -2, max: 2 },
  onDayClick: (day) => console.log(day.date, day.value),
});

// Daily returns (not prices), one array per stock, the same days in each.
const returns = [[0.4, -1.1, 0.8, 0.2], [0.6, -0.9, 1.1, -0.1], [-0.2, 0.5, -0.4, 0.3]];
new MatrixChart(document.getElementById('correlation')!, {
  rows: ['VCB', 'BID', 'HPG'],
  values: correlationMatrix(returns),
  triangle: 'lower',
  colorScale: { min: -1, max: 1 },
});

// A few columns in a wide panel: 'fill' spreads them over the width (a number sets px a column).
new MatrixChart(document.getElementById('statement')!, {
  rows: ['Total assets', 'Current assets'],
  columns: ['2026Q1', '2026Q2', '2026Q3'],
  values: [[1.1, -0.4, 2.3], [4, 6.5, 10]],
  valueFormat: (v) => `${v.toFixed(1)}%`,
  cellWidth: 'fill',
});

new HeatmapChart(document.getElementById('sectors')!, {
  data: [
    // `logo`: drawn over the name where the cell has room; from another site it needs CORS headers.
    { id: 'vcb', label: 'VCB', value: 0.8, weight: 480, group: 'Banks', logo: '/logos/vcb.png' },
    { id: 'hpg', label: 'HPG', value: 1.9, weight: 160, group: 'Steel' },
  ],
  grouped: true,
});
```

Price against volume as a counter-clock cycle, and indicators from Asian price boards:

```ts
import { Chart, CounterClockChart } from '@tradecanvas/chart';
import type { OHLCBar } from '@tradecanvas/chart';

declare const bars: OHLCBar[];
declare const chart: Chart;

const clock = new CounterClockChart(document.getElementById('clock')!, { data: bars, period: 25, points: 120 });
console.log(clock.getPhase()); // 1–8, counter-clockwise from volume rising

chart.addIndicator('psy', { period: 10 }, 'bottom');
chart.addIndicator('vr', { period: 20 }, 'bottom');
chart.addIndicator('rainbow', { first: 10, step: 10, count: 10 });
```

Candlestick patterns, on the chart or as data:

```ts
import { Chart, detectCandlePatterns } from '@tradecanvas/chart';
import type { OHLCBar } from '@tradecanvas/chart';

declare const bars: OHLCBar[];
declare const chart: Chart;

chart.addIndicator('candlepatterns'); // arrows and short names on the bars that end a pattern
for (const m of detectCandlePatterns(bars, { patterns: ['bullishEngulfing', 'hammer', 'morningStar'] })) {
  console.log(new Date(m.time).toISOString(), m.pattern.name, m.pattern.direction);
}
```

On a page that draws no chart (a scanner, a screener), import the detector from
`@tradecanvas/core/patterns`: a few kB in a chunk of its own, without the chart's
engine, even when other pages of the app draw charts. Add `@tradecanvas/core` to
the app's dependencies first (`@tradecanvas/chart` brings it, but a strict
installer such as pnpm only lets the app import what it lists).

```ts
import { detectCandlePatterns, CANDLE_PATTERNS } from '@tradecanvas/core/patterns';
import type { OHLCBar } from '@tradecanvas/chart';

declare const bars: OHLCBar[];

const bullish = detectCandlePatterns(bars).filter((m) => m.pattern.direction === 'bullish');
console.log(bullish.length, 'of', CANDLE_PATTERNS.length, 'patterns known');
```

## A custom indicator

The short way is `defineIndicator`: its inputs, how its lines look, and one
function that returns the lines from the bars. `ta` has the sums indicators
are made of, each taking a value a bar and returning one: `sma`, `ema`,
`wma`, `rma`, `stdev`, `highest`, `lowest`, `change`, `rsi`, `macd`
(`{ macd, signal, histogram }`), `atr` (of the bars), `bollinger`
(`{ upper, middle, lower }`), `crossover` and `crossunder` (true on the bars
of a cross). `rsi`, `macd`, `atr` and `bollinger` run the built-in indicators,
and `ta.indicator(id, input, params)` runs any of them and returns its lines
by key, typed by the id: `ta.indicator('stochastic', bars, { kPeriod: 14 }).k`.
Its input is the bars, or a value a bar the indicator reads as its prices
(`ta.indicator('ema', rsi, { period: 5 }).value`); an indicator of volume or
of sessions (OBV, MFI, VWAP…) wants the bars.

```ts
import { Chart, defineIndicator } from '@tradecanvas/chart';

const emaCross = defineIndicator({
  id: 'emaCross',
  name: 'EMA Crossover',
  placement: 'overlay', // on the prices; 'panel' (the default) is a pane of its own
  inputs: {
    fast: { default: 9, kind: 'int', min: 1 },
    slow: { default: 21, kind: 'int', min: 2 },
  },
  plots: [
    { key: 'fast', title: 'Fast', color: 0 },
    { key: 'slow', title: 'Slow', color: 1 },
    { key: 'buy', title: 'Buy', color: 2, kind: 'markers', shape: 'arrowUp', position: 'belowBar' },
    { key: 'sell', title: 'Sell', color: 3, kind: 'markers', shape: 'arrowDown', position: 'aboveBar' },
  ],
  calculate({ bars, inputs, ta }) {
    const fast = ta.ema(bars.close, inputs.fast); // inputs.fast is a number: typed from its default
    const slow = ta.ema(bars.close, inputs.slow);
    return { fast, slow, buy: ta.crossover(fast, slow), sell: ta.crossunder(fast, slow) };
  },
});

const cross = new Chart(document.getElementById('chart')!, {});
cross.registerIndicator(emaCross);
cross.addIndicator('emaCross', { fast: 12 });
```

A line is a value a bar (`undefined`, `null` or `NaN` where there is none).
`true` marks a bar for a `'markers'` plot of an overlay: above or below the
bar by its `position`, else at the bar's close; at `position: 'top'` or
`'bottom'` it marks the pane's edge in any pane; elsewhere in a pane of its
own a mark is the number it is drawn at. A plot of `kind: 'background'`
shades the pane behind each bar that has a value. To colour bar by bar,
return a line of colour indexes and name it in the plot's `colorBy`
(`{ key: 'avg', title: 'Avg', color: 0, colorBy: 'avgColor' }`): bar `i` is
drawn in `style.colors[avgColor[i]]`, a bar without one in `color`.
`kind: 'area'` shades a line down to zero (or to the pane's edge), and a
histogram's columns grow from zero: `base: 50` on either is the value in its
place, which a histogram's pane keeps in view. `join: true` draws a line
through a plot of `kind: 'dots'`, and `trackPrice: true` a dotted line across
the pane at a plot's last value. `fills: [{ between: ['upper', 'lower'],
color: 0 }]` shades between two lines where both have a value: `where:
'recent'` only on the stretches that end on a bar with a number in the line
`recent`, and `acrossGaps: true` across the bars where one has none. `kind:
'barColor'` paints the candles or OHLC bars it has a value at, in its colour;
`kind: 'candles'` draws a candle a bar from four fields, `key` the close and
`candle: { open, high, low }` the rest (`{ key: 'haClose', title: 'HA', color:
0, kind: 'candles', candle: { open: 'haOpen', high: 'haHigh', low: 'haLow' } }`);
`candleShape: 'bar'` draws OHLC bars in the candles' place (a script's
`candles(title, { shape: 'bar' })`). Colours picked bar by bar from a list
the indicator makes as it computes (a gradient fill, a wick's or a border's
own colour) need an output `palette`, which `defineIndicator` does not return:
see "Colours known only as it computes" below.
An indicator of your own (`IndicatorBase`) can also return `drawings` with its
output: labels, lines, boxes and polylines at `{ bar, value }` points (`bar`
is the place among the chart's bars), `lineFill` between two lines, and tables
in a place of the pane (`{ kind: 'table', position: 'top-right', columns, rows,
cells: [{ column, row, text }] }`), drawn over its plots and not saved as the
viewer's drawings. A label's and a cell's text takes `font: 'monospace'`
(figures line up from line to line), `bold` and `italic`; a box's, `textFont`,
`textBold` and `textItalic`, and `textWrap: true` breaks it into lines no wider
than the box. In a script the same go to `draw.label`, `draw.box` and a table's `cell`.
To let the viewer set an alert on a moment the indicator says, name a line in
`alertConditions` (`[{ key: 'up', title: 'Cross up', message: 'Fast over slow' }]`)
and return `true` on the bars it holds: the widget's alert form lists it as
"<name>: Cross up", and the alert fires as it turns true. `calculate` gets each number input within its
`min` and `max` (whole for `kind: 'int'`). Leave `plots` out and every line
returned is drawn as a line (declare them when `calculate` returns nothing
for too few bars). `fills`, `scale`,
`levels`, `category` and `shortName` are the descriptor's, described below.
It computes over all the bars on each tick, which is quick for sums like
these; for a long history with a heavy sum, or drawing of your own, write the
class:

Extend `IndicatorBase` and declare what it draws (`plots`), its pane scale and
levels; the chart then draws it, scales its pane, labels its values and lists
it in the widget legend and settings with no rendering code of yours.

```ts
import { Chart, IndicatorBase, IndicatorValueMap } from '@tradecanvas/chart';
import type { DataSeries, IndicatorConfig, IndicatorDescriptor, IndicatorOutput, IndicatorValue } from '@tradecanvas/chart';

/** Where the close sits in the last `period` bars' range, 0–100. */
class RangePosition extends IndicatorBase {
  descriptor: IndicatorDescriptor = {
    id: 'rangePosition',
    name: 'Range Position',
    shortName: 'RP',
    placement: 'panel',
    category: 'oscillators', // its group in ChartWidget's Indicators dialog
    defaultConfig: { period: 20 },
    inputs: { period: { kind: 'int', min: 2, max: 500 } },
    plots: [{ key: 'value', title: 'RP', color: 0 }],
    scale: { min: 0, max: 100 },
    levels: [20, 80],
    // Optional: some levels drawn whole in a colour, a dash and a width of their own; the rest stay faint and dashed.
    levelLooks: [{ price: 80, color: '#ef4444', width: 2, title: 'High' }, { price: 20, color: '#22c55e', title: 'Low' }],
  };

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const period = Math.max(2, Number(config.params.period) || 20);
    const values = new IndicatorValueMap();
    const series: (IndicatorValue | null)[] = new Array(data.length).fill(null);
    for (let i = period - 1; i < data.length; i++) {
      let hi = -Infinity;
      let lo = Infinity;
      for (let j = i - period + 1; j <= i; j++) {
        hi = Math.max(hi, data[j].high);
        lo = Math.min(lo, data[j].low);
      }
      const point = { value: hi > lo ? ((data[i].close - lo) / (hi - lo)) * 100 : 50 };
      values.set(data[i].time, point);
      series[i] = point;
    }
    return { values, series };
  }
}

const chart = new Chart(document.getElementById('chart')!, {});
chart.registerIndicator(new RangePosition());
chart.addIndicator('rangePosition', { period: 30 });
```

Declare `inputs: { source: { source: true } }` and read `data[i].close` to let
users run it on another price or another indicator's line.

Give each number input a `kind` (`'int'` for a period, `'number'` for a
multiplier) and the `min`, `max` and `step` your code takes: the settings
dialog bounds and steps its field by them and rounds an `'int'` as it is typed,
so declare the lowest value your `calculate` really uses (a period your code
raises to 2 is `min: 2`). `describeInputs(descriptor)` lists the inputs as the
dialog reads them.

A choice lists its values in `options`; give each a label in your app's
language as `{ value, label }` (a plain value shows as it is), and the dialog
shows the label and hands your `calculate` the value:

```ts
import type { IndicatorInputSpec } from '@tradecanvas/chart';

const type: IndicatorInputSpec = {
  kind: 'choice',
  options: [{ value: 'ema', label: 'Exponential' }, { value: 'sma', label: 'Simple' }],
};
```

A band or channel needs no `render` of yours either: declare its shading and
each line's look, and the chart draws them, the settings dialog shows and
restores a declared dash, and zoomed far out the fill goes a pixel column at a
time like the built-ins'.

```ts
import type { IndicatorDescriptor } from '@tradecanvas/chart';

const channelLook: Pick<IndicatorDescriptor, 'plots' | 'fills'> = {
  plots: [
    { key: 'upper', title: 'Upper', color: 0 },
    // width: kept at 1 whatever the indicator's width; lineStyle: dashed until its style says otherwise
    { key: 'middle', title: 'Basis', color: 1, width: 1, lineStyle: 'dashed' },
    { key: 'lower', title: 'Lower', color: 0 },
  ],
  // Shaded under the lines, where both have a value
  fills: [{ between: ['upper', 'lower'], color: 0, opacity: 0.1 }],
};
```

A plot's `opacity` sets it back (bands around a line), and `breakOn: 'session'`
breaks its line where that output field changes, as VWAP does each session.

To mark some bars (where a line turns, a signal), give them a field and a
plot of `kind: 'markers'`; leave the field unset on the bars without a mark. `text: 'Buy'` writes
by each mark, or in it with `shape: 'labelUp'` or `'labelDown'`, and
`char: 'B'` draws that character as each mark in place of the shape (a
script's `shape(title, { char: 'B' })` too). In a script, `shape(title, { position: 'value' })` stands a mark at a
price of its own: `mark.set(true, undefined, undefined, price)`. `length: { by: 'move', min: 5, max: 60 }` on a plot of arrows (`'arrowUp'`,
`'arrowDown'`) draws each as long as its bar's `move`, read without its
sign: the largest among the bars in view is `max` px and the others in
proportion (a script's `arrows(title).set(value)` does both ways at once).
It is drawn as a shape, at the value or above or below the bar on the price
pane, and is not a value: no legend value, no axis tag, no export column.
Not `'dots'`, which is a line and gets all of those.

```ts
import type { IndicatorPlot } from '@tradecanvas/chart';

const turnPlots: IndicatorPlot[] = [
  { key: 'value', title: 'MACD', color: 0 },
  { key: 'turn', title: 'Turn', color: 1, kind: 'markers', shape: 'triangleUp', position: 'belowBar' },
];
```

A mark is as wide as the bars allow (4 to 8 px). Its style gives another
shape and a size in pixels, for a built-in such as Williams Fractals too:

```ts
import type { Chart } from '@tradecanvas/chart';

function biggerFractals(chart: Chart): void {
  const fractals = chart.addIndicator('fractals', { period: 2 });
  if (fractals) chart.updateIndicatorStyle(fractals, { plots: { up: { shape: 'arrowUp', size: 14 }, down: { size: 14 } } });
}
```

An indicator that starts again each day, week or month reads the exchange's
IANA zone as `config.exchangeTimeZone`: the chart sets it from the symbol's
`timeZone`, else the market's (`setSymbolInfo`, `setMarket`), and leaves it
unset for UTC. Count days on that clock, not the zone the chart shows, so the
values stay the same whatever `setTimeZone` displays. A new zone computes again
only the indicators that read it and those that read their lines; one of yours
that reads no zone can say `readsExchangeTimeZone: false` in its descriptor.
The chart's interval is `config.interval` (`'5m'`, unset when not known); one
whose values depend on it says `readsInterval: true`, to be computed again when
it changes.

### Live ticks: `update` and `revisesBefore`

On each tick only the newest bar changes. Without `update`, the chart runs
`calculate` over the whole history again; with it, the chart hands back your
last output (`prev`) and the first bar that changed (`from`), and you
recompute from there. Return `null` to have `calculate` run instead. The
values must be the ones `calculate` would give. `canResume` and `writePoint`
(from `IndicatorBase`) check that `prev` still fits the bars and write a bar
into both `series` and `values`.

`from` is always the first bar that changed. When a new bar can change a bar
before it (a swing high is known only once `n` bars after it are in), your
`update` rewrites back from `from - n` itself, and `revisesBefore` returns that
`n`, so the indicators that read this one's line are recomputed from there too.

```ts
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/chart';
import type { DataSeries, IndicatorConfig, IndicatorDescriptor, IndicatorOutput, IndicatorValue } from '@tradecanvas/chart';

/** A swing high: the bar `strength` bars back is higher than the `strength` bars either side of it. */
class SwingHighs extends IndicatorBase {
  descriptor: IndicatorDescriptor = {
    id: 'swingHighs',
    name: 'Swing Highs',
    placement: 'overlay',
    defaultConfig: { strength: 2 },
    inputs: { strength: { kind: 'int', min: 1, max: 20 } },
    plots: [{ key: 'high', title: 'Swing high', color: 0, kind: 'markers', shape: 'triangleDown', position: 'aboveBar' }],
  };

  private point(data: DataSeries, i: number, n: number): IndicatorValue | null {
    if (i < n || i + n >= data.length) return null;
    for (let k = 1; k <= n; k++) {
      if (data[i - k].high >= data[i].high || data[i + k].high > data[i].high) return null;
    }
    return { high: data[i].high };
  }

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const n = Number(config.params.strength) || 2;
    const out: IndicatorOutput = { values: new IndicatorValueMap(), series: new Array(data.length).fill(null) };
    for (let i = 0; i < data.length; i++) this.writePoint(out, data, i, this.point(data, i, n));
    return out;
  }

  // A new bar decides the bar `strength` back: update rewrites that far, and says so here.
  revisesBefore(config: IndicatorConfig): number {
    return Number(config.params.strength) || 2;
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    if (!this.canResume(data, prev, from)) return null;
    const n = Number(config.params.strength) || 2;
    for (let i = Math.max(0, from - n); i < data.length; i++) this.writePoint(prev, data, i, this.point(data, i, n));
    return prev;
  }
}

export const swingHighs = new SwingHighs();
```

### Outputs that come later: `connect`

An indicator computed elsewhere (a worker, a server) returns what it has
from `calculate`, sends the bars off, and calls `host.recompute(config)`
when the answer is in: the chart runs `calculate` again (which now returns
it), recomputes the indicators reading it, and draws. `connect` is called
once a chart; a config that chart does not hold is passed over. `release`
is called when an instance is removed or its chart destroyed. A picture
drawn with no page (`renderPriceChart`) does not wait for it.

```ts
import { IndicatorBase } from '@tradecanvas/chart';
import type { DataSeries, IndicatorConfig, IndicatorDescriptor, IndicatorOutput, IndicatorPluginHost } from '@tradecanvas/chart';

declare function askServer(data: DataSeries, config: IndicatorConfig): Promise<IndicatorOutput>;

class ServerSignal extends IndicatorBase {
  readonly descriptor: IndicatorDescriptor = {
    id: 'serverSignal',
    name: 'Server signal',
    placement: 'panel',
    defaultConfig: {},
    plots: [{ key: 'value', title: 'Signal', color: 0 }],
  };
  private hosts = new Set<IndicatorPluginHost>();
  private entries = new WeakMap<IndicatorConfig, { asked: string; output: IndicatorOutput }>();

  connect(host: IndicatorPluginHost): () => void {
    this.hosts.add(host);
    return () => this.hosts.delete(host);
  }

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    // The bars are the same array as ticks come: tell them apart by their length and last close.
    const asked = `${data.length}:${data.at(-1)?.close}`;
    const entry = this.entries.get(config);
    if (entry?.asked === asked) return entry.output;
    // Asked once for these bars; what was drawn stays till the answer comes.
    const next = { asked, output: entry?.output ?? { values: new Map(), series: data.map(() => null) } };
    this.entries.set(config, next);
    void askServer(data, config).then((output) => {
      if (this.entries.get(config) !== next) return;
      next.output = output;
      for (const host of this.hosts) host.recompute(config);
    });
    return next.output;
  }

  release(config: IndicatorConfig): void {
    this.entries.delete(config);
  }
}

export const serverSignal = new ServerSignal();
```

### Drawing more than its plots

`IndicatorBase.render` draws the descriptor's `plots` and `fills`. Override
it to draw more, and call it first. The fifth argument holds the theme the
chart draws with, for colours and a font the style doesn't give. A mark on
some bars needs no `render` of yours: a `markers` plot draws it.

```ts
import { IndicatorBase, barIndexToX, priceToY } from '@tradecanvas/chart';
import type { IndicatorOutput, IndicatorRenderContext, ResolvedIndicatorStyle, ViewportState } from '@tradecanvas/chart';

/** Its last value written beside it, in the theme's text colour and font. */
export abstract class LabelledLast extends IndicatorBase {
  render(ctx: CanvasRenderingContext2D, output: IndicatorOutput, viewport: ViewportState, style: ResolvedIndicatorStyle, context: IndicatorRenderContext): void {
    super.render(ctx, output, viewport, style, context);
    const series = output.series ?? [];
    const last = series.length - 1;
    const value = series[last]?.value;
    if (value === undefined || last > viewport.visibleRange.to) return;
    ctx.fillStyle = context.theme.text;
    ctx.font = `${context.theme.font.sizeSmall}px ${context.theme.font.family}`;
    ctx.fillText(value.toFixed(2), barIndexToX(last, viewport) + 6, priceToY(value, viewport));
  }
}

```

### Its colours in each theme

`defaultStyle` is the look an indicator starts with: a style, or a function of
the theme. An instance on it follows `chart.setTheme()`, a colour someone picks
stays, and the viewer's own saved default (`chart.setIndicatorDefaults`, the
widget's *Save as default*) comes first. A saved layout leaves the theme's
colours out, so it opens in the colours of the theme it is shown in.

```ts
import type { IndicatorDescriptor, Theme } from '@tradecanvas/chart';

const themedLook: Pick<IndicatorDescriptor, 'defaultStyle'> = {
  defaultStyle: (theme: Theme) => ({ colors: theme.name === 'light' ? ['#1f4e8c'] : ['#8ab4f8'], lineWidths: [2] }),
};
```

### Colours known only as it computes: `palette`

`colorBy` picks from the style's colours, which the viewer can change. An
indicator whose colours come out of its sums (a gradient, a script's colours)
returns them as `palette: string[]` beside its values, and names a field that
holds, on each bar, a place in that list. That needs a class of your own
(`IndicatorBase`): `defineIndicator` returns no palette. The field goes in:

- a plot's or a fill's `paletteBy`: the colour it is drawn in at that bar,
  over `colorBy`;
- a fill's `gradient: { top, bottom, topColor, bottomColor }`: four fields,
  and a bar with all four has its stretch shaded from the colour at
  `topColor`, at the value under `top`, to the one at `bottomColor`, at the
  value under `bottom`;
- a candles plot's `candle: { open, high, low, wickColor, borderColor }`: the
  colour of each candle's wick and of the border round its body;
- a markers plot's `textPaletteBy`: the colour its words are written in.

A bar with no place, or one past the end of the list, is drawn as if the
field were not there.

```ts
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/chart';
import type { DataSeries, IndicatorDescriptor, IndicatorOutput, IndicatorValue } from '@tradecanvas/chart';

/** Red to green: the colours its bars pick from. */
const SHADES = ['#ef4444', '#f59e0b', '#eab308', '#84cc16', '#22c55e'];
const LOOKBACK = 20;

/** The close, each bar in a shade of where it sits in the last 20 bars' range. */
class ShadedClose extends IndicatorBase {
  descriptor: IndicatorDescriptor = {
    id: 'shadedClose',
    name: 'Shaded close',
    placement: 'overlay',
    defaultConfig: {},
    plots: [{ key: 'value', title: 'Close', color: 0, paletteBy: 'shade' }],
  };

  calculate(data: DataSeries): IndicatorOutput {
    const values = new IndicatorValueMap();
    const series: (IndicatorValue | null)[] = data.map((bar, i) => {
      const window = data.slice(Math.max(0, i - LOOKBACK + 1), i + 1);
      const hi = Math.max(...window.map((b) => b.high));
      const lo = Math.min(...window.map((b) => b.low));
      const share = hi > lo ? (bar.close - lo) / (hi - lo) : 0.5;
      const point = { value: bar.close, shade: Math.round(share * (SHADES.length - 1)) };
      values.set(bar.time, point);
      return point;
    });
    return { values, series, palette: SHADES };
  }
}

export const shadedClose = new ShadedClose();
```

A script (`@tradecanvas/script`, below) makes its palette by itself: its
`fill(a, b).gradient(top, bottom, topColor, bottomColor)`, `candles(title, {
wickColor, borderColor })` and a shape's `.set(true, color, textColor)` come
out as these fields.

### Registered before a saved layout is read

A saved layout names indicators by id: one that isn't registered when the
layout is read is left out. Give a `ChartWidget` your indicators in `plugins`,
and they are registered before it restores a layout (`persistLayouts`), a
template or a shared view. On a `Chart`, pass `plugins` to the constructor, or
call `chart.registerIndicator()` before `loadState`.

```ts
import { MockAdapter } from '@tradecanvas/chart';
import type { IndicatorPlugin } from '@tradecanvas/chart';
import { ChartWidget } from '@tradecanvas/chart/widget';

declare const myIndicator: IndicatorPlugin;

new ChartWidget(document.getElementById('chart')!, {
  symbol: 'BTCUSDT',
  adapter: new MockAdapter({ basePrice: 64_000 }),
  persistLayouts: true,
  plugins: [{ kind: 'indicator', plugin: myIndicator }],
});
```

### What the chart reads off the descriptor

- **The legend** names it by `shortName` and the inputs that differ from
  `defaultConfig`, and shows the value of each plot that is not `markers`, in
  its colour.
- **The price axis** tags the latest value of those same plots.
- **The CSV export** (`chart.getExportData`) has a column for each of them,
  named by the legend's name and, when there is more than one, the plot's
  `title`.
- **The settings dialog** edits `inputs` (by `kind`, with `label`, limits and
  labelled `options`), and lists each plot in the Style tab with its colour and
  whether it shows, and a dash for a `line` or `step`. It edits `levels` too.
- **The Indicators dialog** lists it under `category`, by `name`. A `category`
  of `{ id, label }` is a group of your own: the indicators with that `id` are
  listed together under `label`, before the built-in kinds, and a search for
  the label finds them.
- **Another indicator** can read its lines, the same plots, as a source.

What else the chart hands an indicator, each only when it asks: `readsSymbol:
true` in the descriptor gives it the chart's symbol as `config.symbol` (ticker,
exchange, price step, point value) and computes it again when that changes;
`readsChartColors: true` gives `config.chartColors` (`{ background, foreground }`)
and computes again on a new theme; `readsVisibleRange: true` gives
`config.visibleRange` (`{ from, to }`, times) a moment after the view stops
moving. On the plugin, `symbolsOf(config)` names other symbols it reads (the
chart asks the app for them with `symbolSeriesRequest` and hands them to
`calculate` as `context.symbolSeries(symbol)`), and `intervalsOf(config)` names
bars at other intervals (`intervalSeriesRequest`, then
`context.intervalSeries(interval, symbol?)`). Values past the last bar (a line
drawn some bars on) go in the output's `ahead`, the first a bar after the last.
A plugin with `connect(host)` sends alerts of its own with
`host.alert?.(config, [{ time, message, title? }])`, told as the
`indicatorAlert` event; call it with `?.`, as a chart older than the plugin has
none.

```ts
import type { IndicatorDescriptor, IndicatorGroup } from '@tradecanvas/chart';

/** Every indicator of the app's in one group of the Indicators dialog, listed first. */
const MY_APP: IndicatorGroup = { id: 'my-app', label: 'My App' };

export const flow: IndicatorDescriptor = {
  id: 'my-flow', name: 'Order Flow', placement: 'panel', category: MY_APP,
  defaultConfig: {}, plots: [{ key: 'value', title: 'Flow', color: 0 }],
};
```

## An indicator written bar by bar

`@tradecanvas/script` runs an indicator a bar at a time: `ta` sums and
`state` keep their values between bars, and the live bar runs again on each
tick from where the bar before left them. Make every sum in `setup`, not on
a bar, and keep values in `state.var`: a plain `let` is not put back
when a bar runs again (a tick, or the bar closing).

```ts
import type { Chart } from '@tradecanvas/chart';
import { defineScript, scriptIndicator, ta } from '@tradecanvas/script';

declare const chart: Chart;

const emaCross = defineScript({
  id: 'emaCross',
  name: 'EMA cross',
  overlay: true,
  inputs: { fast: { default: 9, kind: 'int', min: 1 }, slow: { default: 21, kind: 'int', min: 1 } },
  setup({ inputs, plot, shape }) {
    const fast = ta.ema(inputs.fast);
    const slow = ta.ema(inputs.slow);
    const up = ta.crossover();
    const fastLine = plot('Fast', { color: '#22c55e' });
    const slowLine = plot('Slow', { color: '#ef4444' });
    const buy = shape('Buy', { shape: 'triangleUp', position: 'belowBar' });
    return (bar) => {
      const f = fastLine.set(fast(bar.close));
      const s = slowLine.set(slow(bar.close));
      buy.set(up(f, s));
    };
  },
});

chart.registerIndicator(scriptIndicator(emaCross));
chart.addIndicator('emaCross', { fast: 12 });
```

Another symbol is read with `request.security(interval, setup, { symbol })`
(`null` for its bars as they come). The chart asks for its bars with
`symbolSeriesRequest`, as for a compare line, and runs the script again when
`setSymbolSeries` gives them; it reads NaN till then:

```ts
import { BinanceAdapter, type Chart } from '@tradecanvas/chart';
import { defineScript, scriptIndicator } from '@tradecanvas/script';

declare const chart: Chart;
const adapter = new BinanceAdapter();

const ratio = defineScript({
  id: 'ratio',
  name: 'Ratio',
  inputs: { other: { default: 'ETHUSDT' } },
  setup({ inputs, plot, request }) {
    const other = request.security(null, () => (bar) => bar.close, { symbol: inputs.other, atClose: true });
    const line = plot('Ratio');
    return (bar) => { line.set(bar.close / other(bar)); };
  },
});

chart.on('symbolSeriesRequest', async (e) => chart.setSymbolSeries(e.payload.symbol, await adapter.fetchHistory(e.payload.symbol, '1h', 1000)));
chart.registerIndicator(scriptIndicator(ratio));
chart.addIndicator('ratio', { other: 'SOLUSDT' });
```

Symbols named only as the script runs (a list an input gives) are read with
`request.bySymbol(interval, setup)`, made in setup and called on a bar as
`read(bar, symbol)`. The chart asks for each once the script has named it:

```ts
import type { Chart } from '@tradecanvas/chart';
import { defineScript, scriptIndicator } from '@tradecanvas/script';

declare const chart: Chart;

const highest = defineScript({
  id: 'highest',
  name: 'Highest of a list',
  inputs: { list: { default: 'BTCUSDT,ETHUSDT' } },
  setup({ inputs, plot, request }) {
    const read = request.bySymbol(null, () => (bar) => bar.close);
    const names = String(inputs.list).split(',');
    const line = plot('Highest');
    return (bar) => {
      let best = Number.NaN;
      for (const name of names) {
        const close = read(bar, name);
        if (close > best || Number.isNaN(best)) best = close;
      }
      line.set(best);
    };
  },
});

chart.registerIndicator(scriptIndicator(highest));
chart.addIndicator('highest', { list: 'BTCUSDT,ETHUSDT,SOLUSDT' });
```

What happens inside each bar is read with `request.lower(interval, setup,
{ symbol? })`: a list of the values of the lower interval's bars that start in
the chart's bar. The chart asks for those bars with `intervalSeriesRequest`
(no `symbol`: the chart's own) and runs the script again when
`setIntervalSeries` gives them. `updateIntervalSeries` gives the live bar's
lower bars as they form (those from the first one's time on are replaced), and
the script runs only its live bar again. `ChartWidget` does both by itself:

```ts
import { BinanceAdapter, type Chart } from '@tradecanvas/chart';
import { defineScript, scriptIndicator } from '@tradecanvas/script';

declare const chart: Chart;
const adapter = new BinanceAdapter();

const busiest = defineScript({
  id: 'busiestMinute',
  name: 'Busiest minute',
  setup({ plot, request }) {
    const volumes = request.lower('1m', () => (bar) => bar.volume);
    const line = plot('Largest 1m volume');
    return (bar) => {
      const v = volumes(bar);
      line.set(v.length > 0 ? Math.max(...v) : Number.NaN);
    };
  },
});

chart.on('intervalSeriesRequest', async ({ payload }) => {
  const symbol = payload.symbol ?? chart.getSymbol();
  chart.setIntervalSeries(payload.interval, await adapter.fetchHistory(symbol, payload.interval, 5000), payload.symbol);
});
chart.registerIndicator(scriptIndicator(busiest));
chart.addIndicator('busiestMinute');
```

Edited and run again, `chart.replaceIndicator(plugin)` puts the new version in
the place of the old in every instance (same id, pane, style and inputs). A
script the page has only the source of is made in a worker, whose
`serveScripts([], { resolve })` compiles it, and nothing of it runs on the page:

```ts
import { Chart } from '@tradecanvas/chart';
import { scriptFromWorker, ScriptSourceError } from '@tradecanvas/script';

declare const chart: Chart;

async function runSource(source: string): Promise<string | null> {
  const spawn = () => new Worker(new URL('./scripts.worker.ts', import.meta.url), { type: 'module' });
  try {
    chart.replaceIndicator(await scriptFromWorker({ id: 'mine', source, spawn }));
    return null;
  } catch (error) {
    return error instanceof ScriptSourceError ? `line ${error.line ?? '?'}: ${error.message}` : String(error);
  }
}
```

A script you have as code, but did not write or that may run long, goes to a
worker through `scriptWorkerIndicator`: a bar that never returns cannot hang
the page. The worker's module calls `serveScripts([script])`; the page sends
the bars once, then a bar a tick, and draws what comes back. A request left
unanswered for `timeoutMs` (5 seconds unless set) stops the worker and the
script it hung on. `limits` hold in each run: `loopSteps` (the steps one bar
takes, each counted by a `loop()` call; a million unless set), `arraySize`
(the numbers one `state.array` holds) and `runMs` (how long one load or tick
may run). `scriptIndicator(script, { limits })` takes the same on the page's
own thread, where only a worker stops a bar that never returns.

```ts
import type { Chart } from '@tradecanvas/chart';
import { scriptWorkerIndicator, type Script, type ScriptInputs } from '@tradecanvas/script';

declare const chart: Chart;
declare const emaCross: Script<ScriptInputs>; // a defineScript, imported by the worker's module too

// scripts.worker.ts: import { serveScripts } from '@tradecanvas/script'; serveScripts([emaCross]);
chart.registerIndicator(scriptWorkerIndicator(emaCross, {
  spawn: () => new Worker(new URL('./scripts.worker.ts', import.meta.url), { type: 'module' }), // a new worker each call
  timeoutMs: 5000,
  limits: { loopSteps: 100_000, runMs: 200 },
}));
chart.addIndicator('emaCross');
```

A script sends alerts of its own with `alert()` in its setup: `.send(message)`
on a bar, once a bar unless `frequency` is `'close'` (as the bar closes) or
`'all'` (each tick that asks). The bars loaded send none. A run without a chart
tells them in `run.alerts` after each `tick`, `next` or `update`, so one script
draws on the chart and sends from a server. On a chart each comes with the
`indicatorAlert` event (`chart.on('indicatorAlert', (e) => e.payload.message)`),
which `ChartWidget` says in a toast; none comes with the `alerts` feature off or
in a replay. `alertCondition` is the other kind: a moment a viewer sets an
alert on.

```ts
import type { OHLCBar } from '@tradecanvas/commons';
import { defineScript, ScriptRun, ta, type ScriptAlert } from '@tradecanvas/script';

declare const history: OHLCBar[];
declare function onBar(listener: (bar: OHLCBar) => void): void;
declare function post(alert: ScriptAlert): Promise<void>;

const rsiAlert = defineScript({
  id: 'rsiAlert',
  name: 'RSI alert',
  inputs: { length: { default: 14, kind: 'int', min: 1 } },
  setup({ inputs, plot, alert }) {
    const rsi = ta.rsi(inputs.length);
    const line = plot('RSI');
    const over = alert({ title: 'Overbought', frequency: 'close' });
    return (bar) => {
      const value = line.set(rsi(bar.close));
      if (value > 70) over.send(`RSI closed at ${value.toFixed(1)}`);
    };
  },
});

const run = new ScriptRun(rsiAlert, { length: 14 }, { interval: '5m' });
run.load(history);
onBar((bar) => {
  run.update(bar); // a tick of the live bar, or a new bar
  for (const alert of run.alerts) void post(alert);
});
```

A script writes lines for whoever is writing it with `log` in its setup:
`log.info(message)`, `log.warning(message)`, `log.error(message)`, on a bar or
in the setup. A run keeps each bar's lines as its last run wrote them (the live
bar's are replaced on each tick, not added to), those of a bar that threw too,
and its latest 1,000 in all. Read them in `run.logs`, or on a chart in the
indicator's output, `meta.logs`, beside `meta.errors`; a line of the setup has
`bar: -1`. Nothing is drawn of them.

```ts
import { Chart } from '@tradecanvas/chart';
import { defineScript, scriptIndicator, ta, type ScriptLog } from '@tradecanvas/script';

const crosses = defineScript({
  id: 'crosses',
  name: 'Crosses',
  overlay: true,
  inputs: { fast: { default: 9, kind: 'int', min: 1 }, slow: { default: 21, kind: 'int', min: 1 } },
  setup({ inputs, plot, state, log }) {
    if (inputs.fast >= inputs.slow) log.warning('fast is not shorter than slow');
    const fast = ta.ema(inputs.fast);
    const slow = ta.ema(inputs.slow);
    const line = plot('Fast');
    const above = state.var(false);
    return (bar) => {
      const f = line.set(fast(bar.close));
      const s = slow(bar.close);
      if (f > s !== above.value) log.info(`${f > s ? 'up' : 'down'} at ${bar.close}`);
      above.value = f > s;
    };
  },
});

const chart = new Chart(document.getElementById('chart')!, {});
chart.registerIndicator(scriptIndicator(crosses));
const id = chart.addIndicator('crosses');
// Read when the chart has computed it, and again after a tick: the live bar's lines are its last run's.
const lines = ((id ? chart.getIndicatorOutput(id)?.meta?.logs : undefined) ?? []) as ScriptLog[];
for (const line of lines) console.log(line.bar, line.level, line.message);
```

## An overlay of your own, on the price grid

An overlay plugin draws on a layer each frame. `overlayScale(context)` places
bars by time or index and prices by value exactly where the chart draws them
(log and inverted scales too); `chart.getPriceStep()` is the symbol's price
step, for rows on its grid.

```ts
import { Chart, overlayScale } from '@tradecanvas/chart';
import type { OverlayPlugin } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, {});

/** A band one price step high around each bar's close. */
const closeBands: OverlayPlugin = {
  descriptor: { id: 'closeBands', name: 'Close bands', layer: 'main' },
  render(ctx, context) {
    const s = overlayScale(context);
    const step = chart.getPriceStep();
    ctx.fillStyle = 'rgba(242, 169, 59, 0.35)';
    for (let i = s.visible.from; i <= s.visible.to; i++) {
      const close = chart.roundPrice(context.data[i].close);
      const top = s.priceToY(close + step / 2);
      const bottom = s.priceToY(close - step / 2);
      ctx.fillRect(s.indexToX(i) - s.barWidth / 2, Math.min(top, bottom), s.barWidth, Math.abs(bottom - top));
    }
  },
};
chart.plugins.register({ kind: 'overlay', plugin: closeBands });

// A switch of the overlay's own: hide it without unregistering, and show the
// change at once, even with no tick coming to redraw the chart.
closeBands.enabled = false;
chart.requestRender();
```

An indicator's own `render` gets the viewport alone: `priceToY`, `barIndexToX`,
`timeToX` and their inverses are exported for it.

## A long history: indicators computed in a worker

With hundreds of thousands of bars, computing every indicator again (on
`setData`, a new indicator, new parameters) holds the main thread for a few
hundred milliseconds. `indicatorWorker: 'auto'` sends those recomputes to a
Web Worker the package ships, from 50,000 bars on; nothing to serve or
configure. Live ticks stay incremental on the main thread.

```ts
import { Chart, type OHLCBar } from '@tradecanvas/chart';
import { ChartWidget } from '@tradecanvas/chart/widget';

const history: OHLCBar[] = await fetch('/api/bars?symbol=BTCUSDT&tf=1m').then((r) => r.json());

const chart = new Chart(document.getElementById('chart')!, { indicatorWorker: 'auto' });
chart.setData(history);
const rsi = chart.addIndicator('rsi', { period: 14 })!;

// Until the worker answers, the previous values stay drawn: after a new symbol,
// the previous series' lines; none for an indicator just added.
// { drawn: true } reads those without waiting: for a legend under the pointer.
const legend = document.getElementById('legend')!;
chart.on('indicatorUpdate', () => {
  const drawn = chart.getIndicatorOutput(rsi, { drawn: true })?.series;
  legend.textContent = drawn?.at(-1)?.value?.toFixed(2) ?? '';
});

// A plain read is never out of date: what is still in the worker is computed here first,
// once the indicator's code is in (at once in 3.x; from 4.0 it loads the first time one is added).
await chart.whenIndicatorsReady();
const latest = chart.getIndicatorOutput(rsi)?.series?.at(-1)?.value;

// The widget passes it on to its chart.
new ChartWidget(document.getElementById('widget')!, { chartOptions: { indicatorWorker: 'auto' } });
```

Indicators reading another indicator's line or another symbol, and those
registered with `registerIndicator`, are computed on the main thread. Where
workers can't run (SSR, jsdom, a Content Security Policy refusing `blob:`
workers), everything is.

## Several charts in a grid

```ts
import { ChartGrid, BinanceAdapter } from '@tradecanvas/chart';

const grid = new ChartGrid(document.getElementById('grid')!, {
  layout: '2x2',
  syncCrosshair: true,
  syncTimeAxis: true,
});
// An adapter keeps one stream: each chart needs its own.
await grid.connectAll(() => new BinanceAdapter(), ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'], '5m');
grid.getChart(0)?.addIndicator('ema', { period: 50 });
```

With the full widget on each chart, `ChartWidgetGrid` adds a bar to pick the
arrangement and the sync, and saves the whole grid as a named layout.

Both grids take the same layouts. Plain ones are rows × columns: `'1x1'`,
`'1x2'` (one row of two), `'2x1'`, `'1x3'`, `'3x1'`, `'2x2'`, `'1x4'`, `'4x1'`,
`'2x3'`, `'3x2'`, `'2x4'`, `'3x3'`, `'2x5'`, `'2x6'`, `'3x4'`, `'4x4'`. The others have one large chart: `'1+2'`
and `'1+3'` (large on the left), `'2+1'` (large on the right), `'1/2'` and
`'1/3'` (large on top), `'2/1'` (wide at the bottom). The large chart is the
first, except in `'2+1'` and `'2/1'`, where it is the last. `GRID_SHAPES`
gives each layout's `cols`, `rows` and `areas`; `layoutChoices` narrows the
widget grid's picker.

```ts
import { ChartWidgetGrid } from '@tradecanvas/chart/widget';
import { BinanceAdapter } from '@tradecanvas/chart';

const workspace = new ChartWidgetGrid(document.getElementById('grid')!, {
  layout: '1+2',                         // one large on the left, two beside it
  layoutChoices: ['1x2', '1+2', '2x2', '1/3'],
  adapter: () => new BinanceAdapter(),   // one per chart
  cells: [{ symbol: 'BTCUSDT' }, { symbol: 'ETHUSDT', timeframe: '1h' }, { symbol: 'SOLUSDT' }],
  sync: { crosshair: true, interval: true },
});
workspace.getActiveWidget().getChart().addIndicator('rsi', { period: 14 });
workspace.screenshot('majors', { pixelRatio: 2 }); // the charts as one picture, each in its cell; also toCanvas, screenshotBlob, copyScreenshot, print, toPdf
// The bar's camera button does these from a menu; `picture: false` leaves it out.
```

## Named layouts on your own server

```ts
import { ChartWidget, type LayoutStorage, type SavedLayout } from '@tradecanvas/chart/widget';

const server: LayoutStorage = {
  list: async () => (await fetch('/api/layouts')).json(),
  load: async (id) => {
    const res = await fetch(`/api/layouts/${encodeURIComponent(id)}`);
    return res.ok ? ((await res.json()) as SavedLayout) : null;
  },
  save: async (layout) => {
    await fetch(`/api/layouts/${encodeURIComponent(layout.id)}`, { method: 'PUT', body: JSON.stringify(layout) });
  },
  remove: async (id) => {
    await fetch(`/api/layouts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};

const widget = new ChartWidget(document.getElementById('chart')!, {
  symbol: 'BTCUSDT',
  layouts: { storage: server, openLast: true },   // Ctrl/Cmd+S saves, the open layout auto-saves
});
await widget.getLayoutSession()?.saveAs('Swing BTC');
```

Treat what the server returns as untrusted: the widget refuses content it
cannot read, but your API should still check who owns a layout.

## The widget, saved per symbol and in Vietnamese

```ts
import { ChartWidget } from '@tradecanvas/chart/widget';
import { BinanceAdapter } from '@tradecanvas/chart';

new ChartWidget(document.getElementById('chart')!, {
  adapter: new BinanceAdapter(),
  symbol: 'BTCUSDT',
  symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
  persistLayouts: true,            // indicators, drawings and chart type per symbol, in localStorage
  persistSettings: true,           // the Chart Settings (overlays, crosshair, time zone…), in localStorage
  locale: 'vi',
  chartOptions: { numberLocale: 'vi-VN' },
});
```

## The widget's Chart Settings, kept on your server

`persistSettings` keeps them in one browser. To follow the user from device to
device, read them on each change and give them back on the next visit; the
widget checks what it is given.

```ts
import { ChartWidget, type ChartSettingsState } from '@tradecanvas/chart/widget';

const saved = (await (await fetch('/api/me/chart-settings')).json()) as Partial<ChartSettingsState>;

const widget = new ChartWidget(document.getElementById('chart')!, { symbol: 'BTCUSDT' });
widget.setSettings(saved);   // right after the constructor: before the first paint

const stop = widget.onSettingsChange((settings) => {
  void fetch('/api/me/chart-settings', { method: 'PUT', body: JSON.stringify(settings) });
});
// stop() when the page goes; widget.destroy() also ends it.
```

After a drag on the price axis, what `onSettingsChange` gives has auto-scale
off. `setSettings` leaves auto-scale on until the chart has bars (off holds
the price range on screen, and there is none before them), so given back right
after the constructor the saved settings open with the bars fitted and
following the price. Auto-scale off, by any way, still fits each new series
once (the first bars, a symbol or timeframe switch), then holds that range.

Change them in code with `widget.setSettings({ timezone: 'exchange' })`, not
`widget.getChart().setTimeZone(…)`: the widget's clock follows its own
settings, and a change made on the chart itself is told to no listener.

## The symbol search with names, kinds, exchanges and logos

Give `symbols` as `SymbolInfo` and the search opens with each symbol's
name, kind, exchange and logo, with tabs for the kinds and, from two
exchanges on, a list to keep to one. A plain ticker still works beside them.
Without a `searchSymbols` (the option, or the adapter's), typing finds them
by ticker and by name.

```ts
import { ChartWidget } from '@tradecanvas/chart/widget';
import type { SymbolInfo } from '@tradecanvas/chart';

const markets: SymbolInfo[] = [
  { symbol: 'VCB', description: 'Vietcombank', type: 'stock', exchange: 'HOSE', logo: '/logos/vcb.svg' },
  { symbol: 'SHB', description: 'SHB Bank', type: 'stock', exchange: 'HNX' },
  { symbol: 'VN30F2511', description: 'VN30 futures, Nov 2025', type: 'futures', exchange: 'HNX' },
];

const widget = new ChartWidget(document.getElementById('chart')!, {
  symbols: [...markets, 'FPT'],   // a ticker alone shows its first letter, no name
  // A watchlist of its own: without `lists`, setSymbols below would replace it with every symbol given.
  watchlist: { lists: [{ id: 'main', name: 'Main', symbols: ['VCB', 'FPT'] }] },
});

// A longer list from your server later: the search opens with it, the watchlist stays.
const more: SymbolInfo[] = await fetch('/api/markets').then((r) => r.json());
widget.setSymbols(more);
```

- A feed's search results (`searchSymbols`) win over these words field by
  field, on the list the search opens with too once a search told of a
  symbol; the logo you gave stays. A `null`, a number or a blank where a word
  goes (a JSON feed's) counts as not given: it neither shows nor erases yours.
- The chart's own info for its symbol (`resolveSymbol`, `chart.setSymbolInfo`)
  names the toolbar's symbol and the info panel first, in whatever spelling
  the feed answers with, once it is set after the symbol changed; a blank or a
  number there doesn't erase your words either. In the search it gives only a
  name or a logo the list lacks: its kind and exchange (`'stock'` where your
  list says `'Cổ phiếu'`, a broker) add no tab and no exchange to pick.
- `pricePrecision`, `minTick`, `sessions`, `delayMinutes` given here never reach the chart:
  give those through the adapter's `resolveSymbol` or `chart.setSymbolInfo`.
- `last` (a number, or text written as it is) and `changePercent` (1.5 is
  +1.50%) show as two columns at the end of a row, the change in the up or
  down colour, when any row listed has one. The widget fetches none: fill them
  from your own quotes, here or in `searchSymbols`' results. A search's
  figures are not kept for the next opening.
- `logo` takes `https:`/`http:` addresses, paths on your site, `blob:` and
  `data:image/png|jpeg|gif|webp|avif|svg+xml`; it is loaded as an image only,
  with no referrer (allow its host in your CSP's `img-src`). Anything else, or
  a logo that fails to load, shows the ticker's first letter in its kind's colour.
- The colours go by the kind's words: stock, futures, index, crypto
  (perpetuals too) and forex, in English, Vietnamese, Japanese, Chinese or
  Korean; a warrant takes the futures' colour, a fund or an ETF the index's, a
  bond the forex's; another kind gets one by its words. Set
  `--tcw-kind-1` … `--tcw-kind-5` to recolour them.
- The kind and exchange filters narrow the rows the search returned (an
  adapter's search is asked for 50; a `searchSymbols` of yours gives what it
  gives); they do not ask the feed again. The list shows the best 200 rows,
  with a line under them saying how many more typing would narrow.

## The widget in a look of your own

```ts
import { ChartWidget, WIDGET_UI_PRESETS } from '@tradecanvas/chart/widget';
import { BinanceAdapter } from '@tradecanvas/chart';

// 'print' (the default: paper and ink, kept to the golden ratio), 'studio' (rounded),
// 'terminal' (dense, square), 'capsule' (pills, floating bars) or 'desk' (Tahoma, a desktop platform's window)
const widget = new ChartWidget(document.getElementById('chart')!, {
  adapter: new BinanceAdapter(),
  symbol: 'BTCUSDT',
  ui: 'terminal',
});

// Your theme over a preset: what you leave out stays the preset's.
widget.setUI({
  preset: 'studio',
  radius: { md: 10, lg: 14 },   // buttons and fields take md, menus and panels lg
  density: 'compact',           // compact · classic (as before 2.0) · comfortable · spacious · airy
  font: { family: "'Manrope', system-ui, sans-serif", labelCase: 'uppercase' },
  toolbar: 'floating',
  active: 'solid',              // tint · solid · underline
  tagRadius: 999,               // pill price tags on the chart
  iconStroke: 1,                // icon lines, CSS px at every size (0: as drawn)
});
console.log(widget.getUI().sizes.control, WIDGET_UI_PRESETS.capsule.components.control);
```

The look changes shapes and sizes only; colours stay with `theme`, but for
Graphite's, the default: it brings a neutral dark and light, on the chart
too (`GRAPHITE_DARK_THEME`, `GRAPHITE_LIGHT_THEME`) unless `theme` is an object;
`ui: 'modern'` is the default before it, a code editor's colours.
`ui: 'print'` gives back the look and colours the widget had before. Print
keeps to the golden ratio: sizes in half steps of φ (20, 26, 33, 42, 53),
Fibonacci spacing and corners, type a third of φ apart (11, 13, 15, 18, 21);
`PHI`, `FIBONACCI` and `phiStep` from `@tradecanvas/commons` do the same for
yours. The widget loads no fonts, so load the families a look names (Print
names system faces only; Modern names Geist, then the system's). Without `ui` the
look's CSS variables (`--tcw-radius`, `--tcw-control-h`, …) stay the
stylesheet's and your CSS can set them; with it the widget writes them inline.
The widget draws its faces without OpenType features; to turn on your face's
own, set `--tcw-font-features` on `.tcw-root` from your CSS:
`.tcw-root { --tcw-font-features: 'cv11', 'ss01' }` for Inter. `ui` never
sets it, and it reaches the widget's text, buttons and fields, not the chart's.

## The chart's look by key

```ts
import { Chart, CHART_STYLE_KEYS, type ChartStyleKey } from '@tradecanvas/chart';

const chart = new Chart(document.getElementById('chart')!, {
  theme: 'dark',
  overrides: { 'grid.vertical.visible': false },   // the host's layer, from the start
});

// Any key of CHART_STYLE_KEYS; up/down colours fall back to series.candlestick.*
chart.applyOverrides({
  'series.candlestick.upColor': '#26a69a',
  'series.candlestick.downColor': '#ef5350',
  'grid.horizontal.style': 'dotted',
  'crosshair.vertical.style': 'solid',
  'lastPrice.style': 'solid',
});
chart.applyOverrides({ 'lastPrice.style': null });          // null takes a key away

// What the user picks: kept with the theme it was picked on, saved with saveState()
chart.applyOverrides({ 'background.color': '#0b0b0f' }, { layer: 'user' });

const macd = chart.addIndicator('macd', {});
if (macd) {
  chart.updateIndicatorStyle(macd, { plots: { signal: { lineStyle: 'dashed' }, histogram: { visible: false } } });
  chart.setPaneStyle(macd, { separator: '#f2a93b' });
}
chart.setIndicatorDefaults('ema', { colors: ['#f5a623'], lineWidths: [2] });

const keys = Object.keys(CHART_STYLE_KEYS) as ChartStyleKey[];
console.log(keys.length, chart.getStyleValue('series.bar.upColor'), chart.getStyle().grid.vertical.visible);
chart.on('styleChange', (e) => console.log(e.payload.layer));
```

`getTheme()` is the theme as set; the overrides go on it apart, so
`setTheme(getTheme())` never bakes them in. The host's layer stays through
theme switches and is never saved. A grid of charts takes them for every
chart with `grid.applyOverrides(patch)`. Orders and positions (`trading.*`),
signal markers (`markers.*`), trade zones (`tradeZones.*`) and a selected
drawing's handles (`drawings.handleColor`) read back `null` until set: they
keep their own colours (a handle is filled with the chart's background). In the widget, Settings → Style and Settings →
Trading edit every key on the user's layer, with Auto for those.

## The widget with only the parts you want, and parts of your own

```ts
import { ChartWidget, WIDGET_FEATURES, type WidgetFeature } from '@tradecanvas/chart/widget';

const widget = new ChartWidget(document.getElementById('chart')!, {
  symbol: 'BTCUSDT',
  features: {
    'toolbar.replay': false,          // one button
    'sidebar.patterns': false,        // a section of drawing tools
    'menu.chart.exportData': false,   // one menu entry
    hotkeys: false,                   // every key of the widget's
  },
  drawingMenuItems: ({ id, type }) => [{ label: `Copy ${type}`, icon: 'link', onSelect: () => void navigator.clipboard.writeText(id) }],
  indicatorMenuItems: ({ indicatorId }) => [{ label: 'About', icon: 'info', onSelect: () => console.log(indicatorId) }],
});

// While it runs: a clean chart, and back
widget.setFeatures({ sidebar: false, statusBar: false });
widget.setFeatures({ sidebar: true, statusBar: true });

// A menu of switches of your own on the toolbar
const parts: WidgetFeature[] = ['sidebar', 'statusBar', 'navigation', 'indicatorLegend'];
widget.addToolbarDropdown({
  id: 'parts',
  label: 'Parts',
  icon: 'layers',
  items: () => parts.map((name) => ({
    label: name,
    checked: widget.isFeatureOn(name),
    onSelect: () => widget.setFeatures({ [name]: !widget.isFeatureOn(name) }),
  })),
});

const latency = widget.addStatusBarItem({ id: 'latency', text: '— ms', label: 'Latency' });
latency?.setText('12 ms');

// A shortcut of your own, listed in the shortcut sheet (?). It replaces a widget shortcut on the
// same keys; the chart's own keys (arrows, Delete, Ctrl+Z) still run, and it warns of those.
const shortcut = widget.addHotkey({ keys: 'Alt+L', label: 'Show the latency', onPress: () => latency?.setText('12 ms') });
shortcut?.remove();
const focus = widget.addSidebarButton({
  id: 'focus',
  label: 'Focus',
  icon: 'eye',
  toggle: true,
  onClick: () => {
    const on = !widget.isFeatureOn('toolbar');
    widget.setFeatures({ toolbar: on });
    focus?.setActive(!on);
  },
});

const badge = document.createElement('div');
badge.textContent = 'Paper account';
badge.style.cssText = 'position:absolute;right:72px;top:8px;pointer-events:auto';
widget.getSlot('chart')?.append(badge);       // a layer over the chart the pointer passes through

console.log(WIDGET_FEATURES.length, widget.getFeatures().alerts);
```

A name without a dot (`alerts`, `settings`, `hotkeys`) turns a capability off
wherever it shows; a dotted one (`toolbar.alerts`) one place. A part shows while
all of its switches are on, and `isFeatureOn` answers for one switch as set:
with `alerts: false`, `isFeatureOn('toolbar.alerts')` is still `true`. The older options
(`toolbar: false`, `drawingTools: false`…) are the same switches. They hide the
widget's own UI; `chartOptions.features` is what stops drawing, trading or zoom
on the chart. A `ChartWidgetGrid` takes them for every chart with
`grid.setFeatures(patch)`.

The dialogs and the panels that open on a press (the settings, the indicators,
the alerts, the objects, the order ticket, the account panel, the tape, the
depth ladder…) load their code the first time one opens, or once the page is
idle. A page that opens one from code as it starts loads it first:

```ts
import { ChartWidget } from '@tradecanvas/chart/widget';

await ChartWidget.preload();
const widget = new ChartWidget(document.getElementById('chart')!, { symbol: 'BTCUSDT', tape: true });
widget.openPanel('tape');
```

## Watchlists with live quotes, and a tick chart

```ts
import { ChartWidget } from '@tradecanvas/chart/widget';
import { BinanceAdapter, marketStatus } from '@tradecanvas/chart';

const widget = new ChartWidget(document.getElementById('chart')!, {
  adapter: new BinanceAdapter(),      // its subscribeQuotes fills the rows
  symbol: 'BTCUSDT',
  watchlist: {
    lists: [
      { id: 'majors', name: 'Majors', symbols: ['BTCUSDT', 'ETHUSDT'] },
      { id: 'alts', name: 'Alts', symbols: ['SOLUSDT', 'ADAUSDT'] },
    ],
    persist: true,
  },
});
widget.addToWatchlist('BNBUSDT', 'alts');
widget.openPanel('symbolInfo');        // price, market status, the day, hours, news
widget.openPanel('watchlist');         // the panels share the dock beside the chart, all shut to start with

// A page of your own in the dock: its button after the built-in ones, your element under the dock's header
const figures = document.createElement('div');
const figuresPage = widget.addDockPage({ id: 'figures', label: 'Key figures', icon: 'info', element: figures });
widget.openPanel('figures');
figuresPage?.remove();
await widget.setTimeframe('100T');     // a bar per 100 trades, from Binance's trades

// Your own feed's quotes instead
widget.setQuotes([{ symbol: 'AAPL', last: 190.2, prevClose: 188.1 }]);
console.log(marketStatus({ symbol: 'AAPL', timeZone: 'America/New_York', sessions: [{ start: '09:30', end: '16:00', days: [1, 2, 3, 4, 5] }] }, Date.now()).state);
```

A watchlist row is one line: the ticker (a venue before it, `HYPERLIQUID:xyz:NVDA`,
shows on hover), last price, move and % change; `watchlist: { sparkline: true }`
puts a small chart of recent prices in place of the move.
Quotes come from a feed's `subscribeQuotes` (or `watchlist.quotes`, or
`setQuotes`); tick timeframes need a feed with `fetchTrades` and
`subscribeTrades`. The watchlist, alerts, object tree, data window, symbol
info and (with `depthLadder: true`) the depth ladder are panels of one dock
beside the chart, all shut to start with, opened from a rail at its edge or
with `widget.openPanel(...)`; `features: { dock: false }` drops the rail.
`addDockPage` puts a page of yours there too, and the `onPanelChange` option is
told which panel is open (or `null`) whenever that changes.
