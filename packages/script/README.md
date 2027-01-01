# @tradecanvas/script

Indicators written bar by bar for [TradeCanvas](https://tradecanvas.dev/): state kept from bar to bar, past values read back, `ta` sums that run one bar at a time, and a live bar run again on each tick.

```bash
npm install @tradecanvas/script @tradecanvas/chart
```

Before 1.0, its API can still change between minor versions.

```ts
import { defineScript, scriptIndicator, ta } from '@tradecanvas/script';

const emaCross = defineScript({
  id: 'emaCross',
  name: 'EMA Cross',
  overlay: true,
  inputs: { fast: { default: 9, kind: 'int', min: 1 }, slow: { default: 21, kind: 'int', min: 1 } },
  setup({ inputs, plot, shape }) {
    const fast = ta.ema(inputs.fast);
    const slow = ta.ema(inputs.slow);
    const up = ta.crossover();
    const fastLine = plot('Fast', { color: '#f5c542' });
    const slowLine = plot('Slow', { color: '#3b82f6' });
    const mark = shape('Cross up', { shape: 'triangleUp', position: 'belowBar', color: '#22c55e' });
    return (bar) => {
      const f = fastLine.set(fast(bar.close));
      const s = slowLine.set(slow(bar.close));
      mark.set(up(f, s));
    };
  },
});

chart.registerIndicator(scriptIndicator(emaCross));
chart.addIndicator('emaCross');
```

## How it runs

- `setup` runs once: it declares the plots, marks and levels, makes the `ta` sums and the kept state (`state.var`, `state.array`, `state.series`), and returns what each bar runs.
- Each `ta` sum keeps its own state: two calls of `ta.ema(9)` are two averages. Make them in `setup`, never on a bar. Their values are the chart's built-in indicators' (the MACD's averages start as simple ones).
- The closed bars run once. The last bar stays live: a tick runs it again from the state the bar before left, so a tick costs one bar. When a new bar comes, the live one runs once more as a closed bar (`bar.live` false), so a feed ends where loading its bars does.
- `ScriptRun` runs a script without a chart (`load`, `tick`, `next`, `update`); its output is a typed array a plot. `new ScriptRun(script, params, { exchangeTimeZone, sessionStart })` counts days on the exchange's clock.
- Only what the script keeps through `state` and the `ta` sums is put back before a bar runs again (a tick, or the bar closing). A plain `let` in `setup` is not: keep values in `state.var`.
- Feed each `ta` sum on every bar for the values the chart's indicators have: a sum fed on some bars only averages those bars.
- A missing value (NaN) is handled as `@tradecanvas/core`'s `ta` handles it: a simple or weighted average needs its period of numbers in a row, a smoothing skips it, and RSI, MACD, the bands, HMA, ROC and momentum compute over it as the last value and give none there.
- `ta.macd`'s averages start as simple ones, like every EMA here; the chart's built-in MACD starts its own at the first close, so their first hundred bars or so differ by a hair.
- A bar that throws stops the script there; `output.errors` (`meta.errors` of the indicator's output) says which bar and why. A tick on the live bar runs it again; once that bar closes, the script stays stopped until the bars are loaded again.

## The ta sums

Each is made in `setup` with its settings, then given a value each bar.

- Averages: `sma`, `ema`, `rma`, `wma`, `vwma` (value, volume), `hma`, `alma(period, offset, sigma)`, `swma` (four values, weighted 1, 2, 2, 1), `linreg(period, offset)`.
- Over a window: `sum`, `stdev`, `variance`, `dev` (mean distance from the mean), `median`, `percentileNearestRank(period, percentage)`, `percentileLinearInterpolation(period, percentage)`, `percentrank` (the share of the bars before at or under this one), `correlation` (two values), `highest`, `lowest`, `highestbars` and `lowestbars` (how many bars back the extreme is, 0 or less).
- Running: `cum` (the total so far), `change`, `mom`, `roc`, `barssince`, `valuewhen`.
- Oscillators: `rsi`, `macd`, `bb`, `stoch` (value, high, low: the raw %K), `mfi` (value, volume).
- Of the bars: `tr`, `atr`, `supertrend`, `sar(start, increment, max)`, `obv` (close, volume).
- Events: `crossover`, `crossunder`, `cross`, `rising(period)` and `falling(period)` (over, or under, every one of the bars before), `pivothigh`, `pivotlow`.

ALMA, `linreg`, the stochastic, MFI, OBV and `sar` give the values of the built-in indicators (ALMA, LSMA, Stochastic, MFI, OBV, Parabolic SAR); `sar` starts on the second bar, its first trend read from the first two closes. A window with a missing value in it gives none; `cum` passes over one.

`bar.live` is true on the live bar, the last one, which a tick runs again, and false once it closes.

`chart.timeZone` in `setup` is the exchange's zone (`'UTC'` when the chart names none) and `chart.interval` its interval (`'5m'`, null when not known): a script that reads the interval in `setup` is run again when it changes (what it declares, its plots and levels, may not depend on it), and any script is when the zone does. `chart.dayStart` is when the trading day starts, in minutes after midnight in that zone (1020 for a 17:00 open; 0 for midnight). `chart.symbol` is what is known of the symbol, null when nothing is: its `symbol`, `description`, `exchange`, `type`, `currency`, `pricePrecision`, `minTick` and `pointValue`; a script that reads it in `setup` is run again when it changes. `chart.colors` is the colours the chart is drawn in, `{ background, foreground }` from its theme (null when not known), and a script that reads it in `setup` is run again in a new theme. `chart.visibleRange` is the times of the first and the last bar in view, `{ from, to }` (null when not known): a script that reads it in `setup` is told of it when it is added and a moment after the view stops moving, and run again then. A run without a chart is told by its options, `new ScriptRun(script, params, { exchangeTimeZone, interval, sessionStart, symbol, colors, visibleRange })`.

`bar.lastIndex` is the place of the last bar there is: of the bars loaded, the last of them; of a bar that came after, its own, and `bar.lastTime` its time. A script that draws by it (`bar.index > bar.lastIndex - 100`) draws otherwise once its bars are loaded again.

## Colours, fills, backgrounds

- `plot.set(value, color)` gives a bar its own colour; the line's stretch to that bar takes it.
- `fill(plotA, plotB, { color })` shades between two plots; `.set(color)` gives a bar its own colour. A colour with an alpha of its own (`'#22c55e33'`) keeps it. `last: 20` shades the last twenty bars only; `acrossGaps: true` shades across the bars where one of the plots has no value, from the last bar that has both to the next. `.gradient(top, bottom, topColor, bottomColor)` shades a bar's stretch from one colour to another, up and down: `topColor` at the value `top`, `bottomColor` at `bottom`, and each beyond its value (`band.gradient(100, 70, '#ef535080', '#ef535000')` fades an RSI's shade out from 100 down to 70). The two values need not be the plots'.
- `bgcolor()` returns a background: `.set(color)` shades the pane behind that bar, behind the candles and the levels.
- `plot(title, { kind: 'area' })` shades the space down to zero under the line.
- `plot(title, { kind: 'histogram', base: 50 })` grows the columns from 50, up from it and down from it, in place of zero, and the pane keeps 50 in view; an area with a `base` is shaded to it.
- `plot(title, { kind: 'dots', join: true })` draws a line through the dots too, broken where a bar has no value.
- `plot(title, { trackPrice: true })` draws a dotted line across the pane at the plot's last value, in the colour it has there.
- `barcolor()` returns a handle: `.set(color)` paints that bar's candle, in a script drawn over the prices (`overlay: true`), on a chart of candles or OHLC bars. `barcolor({ offset: -2 })` paints the bar two bars back of the one that says so (a bar past the last has no candle, and is not painted), and `last: 20` only what the last 20 bars say.
- `candles(title, { color })` draws candles of the script's own, in a pane or over the prices: `.set(open, high, low, close, color)` on each bar (Heikin-Ashi in a pane, a spread's candles). `shape: 'bar'` draws OHLC bars in their place: a line from the low to the high, a tick to its left at the open and one to its right at the close. A candle's wick and the border of its body take colours of their own: `wickColor` and `borderColor` for every candle, or the sixth and seventh of `.set(open, high, low, close, color, wickColor, borderColor)` for one bar, so a clear body (`'#00000000'`) with a border is a hollow candle. A bar where any of the four is not a number has none; the pane is fitted to the highs and the lows, and its value, in the legend and read by alerts, is the close. It takes `offset` and `last` as a plot does.
- `plot(title, { offset: 26 })` draws a plot 26 bars on of the bars it is set on, past the last bar too (`-26`: 26 bars back; at most 500 either way). Its value at a bar, in the legend and read by alerts and other indicators, is then the one drawn there, and a fill between two plots goes with the first. `{ last: 20 }` draws only what the last 20 bars set. `shape` and `bgcolor` take both.
- `shape(title, { text: 'Buy', textColor: '#fff' })` writes words by each mark; `shape: 'labelUp'` and `'labelDown'` are bubbles that hold them. `.set(true, color)` gives a bar's mark its own colour, and `.set(true, color, textColor)` its words theirs (words given a colour are written by a `'transparent'` mark too). `size: 16` draws each mark 16 px across (2 to 40), until the viewer sets a size of their own; without it a mark is as wide as the bars allow. `char: 'B'` draws that character as each mark in place of the shape, in the mark's colour and `size` px high (as high as the chart's words without one).
- `shape(title, { position: 'top' })` marks the top or the bottom of the pane; in a pane of its own, `'aboveBar'` and `'belowBar'` are the top and the bottom. `position: 'value'` stands each mark at a price of its own, the last argument of `.set(true, color, textColor, price)` (`undefined` for a colour it has none of); a bar given no price has no mark.
- `arrows(title, { upColor, downColor, minLength: 5, maxLength: 60 })` draws an arrow a bar as long as a value: `.set(value, color)` on each bar, up under the bar where the value is over 0 and down over it where it is under, none at 0 (a move, a change in volume, a signal's strength). The longest among the bars in view is `maxLength` px and the others in proportion, none under `minLength`, so the lengths change as the view moves. In a pane of its own the arrows up are at its bottom and those down at its top. It takes `offset` and `last` as a plot does, and the chart lists it as two sets of marks, "<title> up" and "<title> down".

## Labels, lines, boxes and tables

`drawings({ maxLabels, maxLines, maxBoxes })` in `setup` gives a list to draw on: on a bar, `label({ at, text })`, `line({ from, to, extend })` and `box({ from, to, fill })` each return a handle to `set()` or `remove()` later. A point is `{ bar, value }`, `bar` being a bar's index (`bar.index - 5`). Past a kind's limit (50 unless set, 500 at most) the oldest goes. Keep a handle across bars in `state.var`, so a tick puts it back with the shapes.

- `polyline({ points, curved, closed, fill })` is a line through many points (10,000 at most; `maxPolylines`, 100 at most).
- `fill(a, b, { color })` fills the space between two lines, following them.
- `all('label')` (`'line'`, `'box'`, `'polyline'`, `'lineFill'`, `'table'`) lists the handles of the shapes of a kind still kept, oldest first: those not taken away and not let go past the limit.
- `table({ position: 'top-right', columns: 2, rows: 3 })` is a table in a place of the pane: `cell(column, row, { text, color, textColor, size, align, width, columnSpan })` sets a cell, `clear()` empties them. It keeps clear of the legend, and of one indicator's tables in one place the last made is shown.
- A label's and a cell's text is in the chart's face unless it says `font: 'monospace'` (figures line up from line to line), and in `bold` or `italic` when it says so; a box's the same with `textFont`, `textBold` and `textItalic`. `box({ from, to, text, textWrap: true })` breaks its text into lines no wider than the box, at the spaces, and again as a zoom changes its width.

## Alerts

`alertCondition(title, { message })` in `setup` says a moment (`.set(true)` on the bars it holds). The widget's alert form lists it as "<name>: <title>", and an alert set on it fires as it turns true.

`alert({ title, frequency })` in `setup` is an alert the script sends itself, in words of its own each time: `.send('RSI at ' + value.toFixed(1))` on a bar. It is sent once a bar, the first time the bar asks (`frequency: 'bar'`, unless set), only as the bar closes (`'close'`), or on each tick that asks (`'all'`). The bars loaded send none: an alert is of a tick, or of a bar that came or closed, after them, so bars loaded again say nothing twice. A run tells them: `run.alerts` is what the last `tick`, `next` or `update` sent, each `{ bar, time, message, title? }`, to read after each one and send on (a webhook, a chat, a push). A bar the script stops on sends nothing, words past 4,096 characters are cut, and a bar that sends more than 100 stops the script.

On a chart, each is told with the chart's `indicatorAlert` event, `{ instanceId, id, name, time, message, title?, symbol?, timeframe? }`, once the bars that sent it have run, from a worker too; a `ChartWidget` says it in a toast, and with its alert sound or notification when those are on. The chart tells none with its `alerts` feature off, nor in a replay, nor on a chart type whose bars are not the market's own (Renko and the like run every bar again on each tick, as bars loaded). When many bars come at once (a reconnect's, a backfill's), only the last two tell theirs: the others were never live on this chart. A tick the chart calculates the script again on, such as one that comes with new bars of another symbol the script reads, runs as bars loaded and sends none. Of many told at once, the widget's toast shows the last, and the first three sound or notify. Calculated again for a new theme, other inputs or bars that came late, a script does not send once a bar twice for the live bar, while its symbol and interval stay the same: `new ScriptRun(script, params, { alertsSentAt: before.alertsSentAt })` does that for a run of your own made in another's place.

```ts
chart.on('indicatorAlert', ({ payload }) => notify(`${payload.name}: ${payload.message}`))
```

```ts
// On a server: the script that draws on the chart, following a feed.
const run = new ScriptRun(rsiAlert, { length: 14 }, { interval: '5m' })
run.load(await history())
feed.on('bar', async (bar) => {
  run.update(bar)   // a tick of the live bar, or a new bar
  for (const alert of run.alerts) await post(webhook, alert)
})
```

## Logs

`log` in `setup` writes lines for whoever is writing the script: `log.info(message)`, `log.warning(message)` and `log.error(message)`, on a bar or in the setup itself. A run keeps each bar's lines as its last run wrote them: the live bar runs again on each tick, and what it writes then takes the place of what it wrote the tick before. The bars loaded write theirs too, and a bar that threw keeps what it wrote on the way. A run holds its latest 1,000 lines, each cut at 4,096 characters. Nothing is drawn of them.

Read them in `run.logs`, each `{ bar, time, level, message }`, oldest first (a line of the setup has `bar: -1`, `SETUP_BAR`, and no time), or on a chart beside the errors, in the indicator's output, from a worker too:

```ts
const lines = chart.getIndicatorOutput(instanceId)?.meta?.logs ?? []
```

## Higher intervals

`request.security('1h', () => { const avg = ta.sma(20); return (bar) => avg(bar.close); })` in `setup` gives a function to call on every bar: the value of that interval's bars, made of the chart's own (a resample of them, days cut on the exchange's clock). A bar reads the value of the last bar of the higher interval that closed before its own, which never changes after (`{ atClose: true }`: also on the chart's bar that closes it, once that bar has closed); with `{ live: true }`, the forming bar's as it was then, which repaints. Neither reads a bar after the chart's own. The value may be a number, or anything else a bar returns (a tuple, an object); it is NaN before the first.

`request.security(null, setup, { symbol: 'ETHUSDT' })` reads another symbol, its bars as the app gives them (`chart.setSymbolSeries`), or cut into an interval when one is named. A chart bar takes in the other's bars that ended by the time it ends (an hour's bar on a 5-minute chart once the hour is over) and reads them as a higher interval is read; NaN on every bar while they are not there. The chart asks for them (`symbolSeriesRequest`) from the symbols the script's setup names (`run.symbols`, `plugin.symbolsOf(config)`), at most 40.

`request.bySymbol(null, setup, options?)` reads symbols named as the script runs, not in setup (a list an input gives, gone through on each bar): `read(bar, 'ETHUSDT')` reads that symbol as `request.security` with `{ symbol }` does, each symbol with `setup`'s sums of its own. A symbol first named on a later bar is read from its own first bar; one not named on some bars reads on from where it was. `run.symbols` lists each once it is named, counted with those of setup in the 40; the chart asks for it then and runs the script again when its bars come.

`request.lower('1m', setup, { symbol? })` reads inside each bar: a list of the values of the lower interval's bars that start in the chart's bar, in time order (none while there are none), `setup`'s sums run over them one after another. A bar of days or longer holds those of its period, on the exchange's clock. The bars are the app's (`chart.setIntervalSeries(interval, bars, symbol?)`, and the live bar's as they form with `chart.updateIntervalSeries`, which runs only the live bar again; `run.followIntervals` does it for a run of your own); the chart asks for them (`intervalSeriesRequest`) from what the setup names (`run.intervals`, `plugin.intervalsOf(config)`), at most 8. An interval higher than the chart's is an error.

## Levels

`hline(70, { color: '#ef4444', lineStyle: 'solid', width: 2, title: 'Overbought' })` in `setup` draws a level across the pane in a colour, a dash and a width of its own (1 to 10 px); without a colour it is faint and dashed, as the chart's levels are. The title is not drawn.

## Limits

A run stops a script at the bar that goes past one of its limits, and says which in `errors` (`limit: 'loop' | 'array' | 'time'`):

- **Loop steps**: `loop()`, called once each time round a loop, counts the bar's steps; past a million (`loopSteps`) the bar stops, so a loop that never ends does not hang the chart. `loop(n)` counts `n` steps, for work done at once (a list of `n` sorted). The `ta` sums that read a window of values each bar (`median`, `highest`, `pivothigh`, `correlation`…) count the values they read.
- **Windows**: a `ta` sum that keeps a window of values (`sma`, `highest`, `median`, `valuewhen`…) keeps at most 5,000 bars (`MAX_PERIOD`), as Pine's; a longer one throws when it is made, before it takes its memory. One that keeps none (`ema`, `rma`, `atr`) takes any length.
- **Lists**: a `state.array` holds at most 100,000 numbers (`arraySize`). A list that takes a number every bar and is never cut needs a larger `arraySize` on a longer chart, or a `shift()` to keep it short.
- **Time**: with `runMs` set, a `load`, `tick` or `next` that is past that many ms after a bar stops there.

Set them with `new ScriptRun(script, params, { limits: { loopSteps: 10_000, runMs: 200 } })`, or `scriptIndicator(script, { limits })`. A higher interval's run keeps to the same loop steps and list sizes; its time counts in the script's. A script that catches the error and goes on is stopped all the same. A bar that never returns, a loop without `loop()`, is not stopped on the page's thread: that needs a worker.

## In a worker

A script can run in a worker, so a bar that never returns cannot hang the page. The worker's module serves the scripts, and the page registers each through `scriptWorkerIndicator`:

```ts
// scripts.worker.ts
import { serveScripts } from '@tradecanvas/script'
import { emaCross } from './emaCross'
serveScripts([emaCross])

// the page
chart.registerIndicator(scriptWorkerIndicator(emaCross, {
  spawn: () => new Worker(new URL('./scripts.worker.ts', import.meta.url), { type: 'module' }),
  timeoutMs: 5000,
}))
```

The page sends the bars once, then one bar a tick, and draws the points the worker sends back from that bar on; until the first answer the indicator draws nothing. A worker that does not answer one request within `timeoutMs` (5 seconds unless set, the first load of the bars included) is stopped: the script it hung on says so (`limit: 'time'`) and loads again only for other inputs, or bars that do not go on from the ones it hung on (another symbol or interval), not on each tick; the others load again in a new worker. A removed indicator's run goes with it, and the worker once it runs nothing. The setup also runs once on the page, to know what the script draws. `limits` are passed on to the worker's runs.

## Scripts made of a source

For an editor, or a language of your own: the page sends only the source, and the worker makes the script of it with the `resolve` you give. The setup runs there too, so nothing of the script runs on the page, whose Content Security Policy need not allow `eval`.

```ts
// scripts.worker.ts
import { errorAtLine, serveScripts } from '@tradecanvas/script'
serveScripts([], { resolve: (source, id) => compile(source, id) })   // a defineScript of yours; throws errorAtLine(error, 12)

// the page
const spawn = () => new Worker(new URL('./scripts.worker.ts', import.meta.url), { type: 'module' })
try {
  chart.replaceIndicator(await scriptFromWorker({ id: 'mine', source, spawn }))
} catch (error) {
  if (error instanceof ScriptSourceError) show(error.message, error.line)
}
```

- `scriptFromWorker` asks the worker what the script draws, and rejects with a `ScriptSourceError` (`line`, and `limit: 'time'` when the worker did not answer within `timeoutMs`).
- `chart.replaceIndicator` registers it and puts it in the place of the version drawn before, which is drawn till the new one's values are in. The instance keeps its id, pane, style and the inputs it still has.
- `scriptFromWorkerNow({ id, source, descriptor, spawn })` is there at once, with the `descriptor` kept from before (`plugin.descriptor`, plain data): register saved scripts with it before a layout that draws them is restored. A descriptor that is not a script's throws a `TypeError`: ask `scriptFromWorker` again then, and when the compiler is a newer one.
- `errorAtLine(error, line)` says which line of the source an error stopped on, in `resolve` or on a bar; `errors` tells it as `line`.
- A worker runs code made of text if your `resolve` does: serve the worker's file with a policy of its own (`default-src 'none'; script-src 'self' 'unsafe-eval'`), which also keeps the script off the network. The policy is needed even when the worker takes `fetch` and the like off its scope: `import()` is syntax, which nothing in the worker can take away, and the policy is what keeps it to your own files.
- One script to a worker: `spawn` starts a new worker each time it is called. A worker given to several scripts would let one read the sources and bars sent for another.

### What the page takes from a worker

The page reads a worker's answers as code it did not write may have sent them. It takes only the answer to the oldest request waiting, of that run; a field of another type, a point of a bar it was not sent, more drawings or errors than a run keeps, or an answer nobody asked for stops the worker and every run in it (the error says why), and those load again only as one that hung does. Text past 4,096 characters is cut, and a colour that is no colour (one with a quote, a colon or `url(`) is left out, so nothing a script draws makes the page load anything.

## Not there yet

- Pine Script source: a compiler to these scripts is planned.

The guide: [tradecanvas.dev/docs/scripts](https://tradecanvas.dev/docs/scripts).
