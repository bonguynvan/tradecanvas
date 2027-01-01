# @tradecanvas/script

## 0.13.7

### Patch Changes

- Updated dependencies [8066256]
- Updated dependencies [c232e11]
- Updated dependencies [4cc54e0]
- Updated dependencies [a9dd138]
- Updated dependencies [7137261]
- Updated dependencies [d28c90a]
- Updated dependencies [fcb5361]
- Updated dependencies [e9b6aa2]
- Updated dependencies [2e25b2b]
- Updated dependencies [e5355c9]
- Updated dependencies [ab250ab]
- Updated dependencies [e64dcb7]
- Updated dependencies [a3c6d55]
- Updated dependencies [7a10488]
- Updated dependencies [1dc8a46]
- Updated dependencies [7dc5f5b]
- Updated dependencies [4cc54e0]
- Updated dependencies [617371c]
- Updated dependencies [c232e11]
- Updated dependencies [b417f9b]
- Updated dependencies [652daa8]
- Updated dependencies [195343f]
- Updated dependencies [4bc00ca]
- Updated dependencies [f805443]
  - @tradecanvas/commons@3.19.0
  - @tradecanvas/core@3.19.0

## 0.13.6

### Patch Changes

- Updated dependencies [148fecb]
  - @tradecanvas/core@3.18.0
  - @tradecanvas/commons@3.18.0

## 0.13.5

### Patch Changes

- Updated dependencies [297fd5d]
  - @tradecanvas/core@3.17.1
  - @tradecanvas/commons@3.17.1

## 0.13.4

### Patch Changes

- Updated dependencies [97e3e93]
- Updated dependencies [67d1e25]
- Updated dependencies [91f0e58]
  - @tradecanvas/core@3.17.0
  - @tradecanvas/commons@3.17.0

## 0.13.3

### Patch Changes

- Updated dependencies [84d7b8c]
  - @tradecanvas/core@3.16.0
  - @tradecanvas/commons@3.16.0

## 0.13.2

### Patch Changes

- Updated dependencies [4336908]
  - @tradecanvas/core@3.15.0
  - @tradecanvas/commons@3.15.0

## 0.13.1

### Patch Changes

- Updated dependencies [7dd49fd]
  - @tradecanvas/core@3.14.1
  - @tradecanvas/commons@3.14.1

## 0.13.0

### Minor Changes

- e0e98d6: Arrows as long as a value. A script's `arrows(title, { upColor, downColor, minLength, maxLength })` draws an arrow on each bar it is set on, `.set(value, color)`: up under the bar where the value is over 0, down over it where it is under, none at 0. The longest among the bars in view is `maxLength` px long (60 unless set) and the others in proportion, none under `minLength` (5 unless set), so the lengths change as the view moves. An indicator of one's own says the same on a markers plot of arrows in its descriptor: `length: { by, min, max }`, where `by` names the output field that holds each bar's measure; two plots that name one field are on one scale.

  `ScriptOutput` and `ScriptDeclarations` gain `arrows`.

- 7fe7399: `barcolor()` takes `offset` and `last`, as a plot, a shape and a background do: `barcolor({ offset: -2 })` paints the bar two bars back of the one that says so, and `barcolor({ last: 20 })` only what the last 20 bars say. A bar past the last has no candle, and is not painted.

  `ScriptDeclarations` and `ScriptOutput` gain `barColorShifts`, which says which bars each `barcolor()` paints.

- fbbdefe: A candle's wick and border in colours of their own. A script's candles take `wickColor` and `borderColor`, for every candle (`candles(title, { wickColor, borderColor })`) or for one bar (`.set(open, high, low, close, color, wickColor, borderColor)`): the wick is drawn over and under the body in its colour, and the border a pixel wide round the body, so a clear body with a border is a hollow candle. An indicator of one's own says the same in its plot's `candle` fields: `wickColor` and `borderColor` name the output fields that hold, on each bar, the place in the output's `palette` of each colour. A bar with neither is drawn as before.

  `CandleOutput` gains `wickColors` and `borderColors`, once a bar has one.

- 701fcc1: Candles of an indicator's own drawn as OHLC bars. A script's `candles(title, { shape: 'bar' })` draws a bar on each bar in place of a candle: a line from the low to the high, a tick to its left at the open and one to its right at the close, as the chart draws its own bars. An indicator of one's own says the same on a candles plot of its descriptor (`candleShape: 'bar'`). Colours, a bar's own colour, `offset` and `last` are as a candle's.
- a112318: The text an indicator draws can be monospaced, bold or italic, and a box's text can wrap. A label and a table's cell take `font: 'monospace'` (figures line up from one line to the next), `bold` and `italic`; a box takes `textFont`, `textBold` and `textItalic`, and with `textWrap: true` breaks its text into lines no wider than itself, at the spaces, and again as a zoom changes its width. In a script they go to `draw.label`, `draw.box` and a table's `cell`, and come from a worker as they do on the page.
- c56117f: A fill shaded from one colour to another. A script's fill takes a gradient on a bar, `fill(a, b).gradient(top, bottom, topColor, bottomColor)`: that bar's stretch is shaded up and down from `topColor` at the value `top` to `bottomColor` at the value `bottom`, and in each colour beyond its value. The two values need not be the plots', so a band can take the part of a wider gradient it stands in (an RSI's shade that fades out from 100 down to 70). A bar that asks for none is shaded plain, as before. An indicator of one's own says the same on a fill of its descriptor: `gradient: { top, bottom, topColor, bottomColor }` names the output fields that hold, on each bar, the two values and the places in the output's `palette` of the two colours.

  `FillOutput` gains `gradient`, once a bar asks for one.

- 8d7292e: A fill on the last bars only, and across the bars without a value. A script's `fill(a, b, { last: 20 })` shades the last twenty bars only and moves on as bars come; `fill(a, b, { acrossGaps: true })` goes on across the bars where one of its plots has no value, straight from the last bar that has both to the next one that does, in that bar's colour. An indicator of one's own says the same on a fill of its descriptor: `where` names an output field, and the fill is shaded only on the stretches that end on a bar with a number under it; `acrossGaps: true` shades across the gaps.
- a8bad54: A chart tells the alerts its indicators send themselves. The `indicatorAlert` event comes for each alert a script on the chart sends with `alert()`: `{ instanceId, id, name, time, message, title?, symbol?, timeframe? }`, once the bars that sent it have run, from a script run in a worker too. `ChartWidget` says each in a toast, and with its alert sound or notification when those are on.

  - None comes with the `alerts` feature off, in a replay, or on a chart type whose bars are not the market's own (Renko and the like). When many bars come at once (a reconnect's, a backfill's), only the last two tell theirs, and of many told at once the widget's first three sound or notify.
  - A script calculated again (a new theme, other inputs, bars that came late) does not send once a bar twice for the live bar. A run of your own made in another's place is told when that one sent: `new ScriptRun(script, params, { alertsSentAt: before.alertsSentAt })`.
  - An indicator of your own sends them through its host: keep the host `connect(host)` gives, and call `host.alert?.(config, [{ time, message, title? }])`.

- 5cf688c: An indicator sets how wide a level is drawn and how large a markers plot's marks are. In a script, `hline(70, { width: 2 })` draws the level 2 px wide (1 to 10) and `shape(title, { size: 16 })` draws each mark 16 px across (2 to 40). An indicator of your own says the same in its descriptor: `levelLooks: [{ price: 70, width: 2 }]`, and `size` on a plot of `kind: 'markers'`. A size the viewer sets in the indicator's settings is over the one declared; `'auto'` there is the declared one, or as wide as the bars allow with none.
- 3d30b36: A mark that is a character. A script's `shape(title, { char: 'B' })` draws that character on each marked bar in place of the shape, in the mark's colour; `size` is its height in px, and without one it is as high as the chart's words. The mark's `text` goes beyond it as before. An indicator of one's own says the same on a markers plot of its descriptor (`char`). In the indicator's settings the plot's own shape is named by the character; a viewer who picks another shape gets that shape.
- 9915de9: A mark's words in a colour of their own on each bar. A script's shape takes a third value on a bar, `.set(true, color, textColor)`: the words by that bar's mark, or in its label, are written in it, over the shape's `textColor`; a bar given none keeps that one. Words given a colour are written by a mark that is not seen too, so a `'transparent'` mark leaves its words alone on the bar. An indicator of one's own says the same on a markers plot of its descriptor: `textPaletteBy` names the output field that holds, on each bar, the place in the output's `palette` of its words' colour.

  `ShapeOutput` gains `textColors`, each bar's words' colour.

- 8222fc2: A plot's base, its joined dots and a line at its last value. A script's `plot(title, { kind: 'histogram', base: 50 })` grows its columns from 50, up from it and down from it, in place of zero, and its pane keeps 50 in view where it kept zero; an `'area'` with a `base` is shaded to it. `plot(title, { kind: 'dots', join: true })` draws a line through the dots too, broken where a bar has no value; the widget's indicator settings give that line a dash, as any line. `plot(title, { trackPrice: true })` draws a dotted line across the pane at the plot's last value, in the colour it has there: the last that has one among the last 500 places it draws, those past the last bar counted, and none when that value is off the pane.

  An indicator of your own declares them on a plot the same way: `IndicatorPlot` gains `base`, `join` and `trackPrice`. `paneValueRange` and `paneLogRange` take `keep`, values kept in view as zero is, and `plotBases(plots)` names what a list's histograms grow from.

- 33591ce: Alerts a script sends itself: `alert({ title, frequency })` in `setup` gives a handle whose `.send(message)` on a bar sends an alert in the script's own words, once a bar (`'bar'`, unless set), only as the bar closes (`'close'`), or on each tick that asks (`'all'`). The bars loaded send none. `run.alerts` of a `ScriptRun` is what its last `tick`, `next` or `update` sent, each `{ bar, time, message, title? }`, so a script that draws on a chart sends from a server too. A chart does not send them on yet: there, `alertCondition` names a moment a viewer sets an alert on.
- 1a9f831: `log` in a script's `setup` writes lines for whoever is writing it: `log.info(message)`, `log.warning(message)` and `log.error(message)`, on a bar or in the setup itself. A run keeps each bar's lines as its last run wrote them, so the live bar's are replaced on each tick, not added to; the bars loaded write theirs too, and a bar that threw keeps what it wrote on the way. A run holds its latest 1,000 lines, each cut at 4,096 characters.

  Read them in `run.logs` (`ScriptRun`), each `{ bar, time, level, message }`, oldest first; a line of the setup has `bar: -1` (`SETUP_BAR`). On a chart they are in the indicator's output, `meta.logs`, beside `meta.errors`, from `scriptWorkerIndicator` too, where a tick is sent its bar's lines and not every line again. Nothing is drawn of them.

### Patch Changes

- 87ba94b: A script's candles are drawn from a worker: a script that draws `candles()` and is run in a worker (`scriptWorkerIndicator`) drew nothing, because the page took the worker's first answer for one that broke the protocol (it did not know a candle's keys among a bar's values) and stopped the script. It reads them now and draws the candles as the same script does on the page.
- Updated dependencies [e0e98d6]
- Updated dependencies [1fb8c55]
- Updated dependencies [7d9dcfd]
- Updated dependencies [fbbdefe]
- Updated dependencies [701fcc1]
- Updated dependencies [a112318]
- Updated dependencies [c56117f]
- Updated dependencies [8d7292e]
- Updated dependencies [f663a89]
- Updated dependencies [a8bad54]
- Updated dependencies [15b3293]
- Updated dependencies [5cf688c]
- Updated dependencies [3d30b36]
- Updated dependencies [9915de9]
- Updated dependencies [489665b]
- Updated dependencies [8222fc2]
- Updated dependencies [89227f1]
- Updated dependencies [5e717d6]
- Updated dependencies [e45feb0]
  - @tradecanvas/core@3.14.0
  - @tradecanvas/commons@3.14.0

## 0.12.0

### Minor Changes

- 9726108: Symbols named as a script runs: `request.bySymbol(interval, setup, options)` gives `read(bar, symbol)`, which reads a symbol named on the bar (a list an input gives, gone through on each bar) as `request.security` with `{ symbol }` does. The chart asks for each symbol once the script has named it, on any bar, and runs the script again when its bars come; bars it already holds are read at once.

### Patch Changes

- @tradecanvas/commons@3.13.0
- @tradecanvas/core@3.13.0

## 0.11.0

### Minor Changes

- 35af249: A script reads the chart's colours (`chart.colors`: its theme's background and text) and the bars in view (`chart.visibleRange`: the times of the first and the last), and `bar.lastTime`. A script that reads the colours is run again in a new theme; one that reads the bars in view is told of them when it is added and a moment after the view stops moving, and run again then. An indicator of your own says `readsChartColors` or `readsVisibleRange` and reads `config.chartColors` or `config.visibleRange`.
- f184eae: The live bar's lower bars as they form: `chart.updateIntervalSeries(interval, bars, symbol?)` gives the bar at a lower interval still forming with its latest values and those after it, which take the place of the bars held from the first one's time on, and a script's `request.lower` runs only the chart's live bar again, its lower run going on from the last lower bar it ran (from the start when a bar before it changed, or bars of a chart bar before the live one changed or came). A script run in a worker is sent only those bars, with its tick. `ChartWidget` fetches the live bar's lower bars again while it moves, at most every 5 seconds, and not in a quiet market or a replay. `run.followIntervals(series)` does it for a run of your own.

### Patch Changes

- Updated dependencies [35af249]
- Updated dependencies [35af249]
  - @tradecanvas/commons@3.12.0
  - @tradecanvas/core@3.12.0

## 0.10.0

### Minor Changes

- f9013ab: A script reads inside each bar: `request.lower('1m', setup, { symbol? })` gives each chart bar a list of the values of the lower interval's bars that start in it, in time order, `setup`'s sums run over them one after another; a bar of days or longer holds those of its period. The chart asks the app for those bars with `intervalSeriesRequest` (`{ interval, symbol? }`) and computes the script again when `chart.setIntervalSeries(interval, bars, symbol?)` gives them; `ChartWidget` fetches them from its adapter. An indicator of your own names what it reads with `intervalsOf(config)` and is given it as `context.intervalSeries(interval, symbol?)`; `renderPriceChart` takes them as `intervalSeries`.

### Patch Changes

- Updated dependencies [f9013ab]
  - @tradecanvas/commons@3.11.0
  - @tradecanvas/core@3.11.0

## 0.9.0

### Minor Changes

- e9131d1: Candles an indicator draws of its own: a plot of `kind: 'candles'` draws a candle a bar from four fields, `key` the close and `candle: { open, high, low }` the rest (Heikin-Ashi of the prices in a pane, a spread's candles), coloured as any plot is; its pane is fitted to the highs and lows and its value is the close. A script draws them with `candles(title)` and `.set(open, high, low, close, color)`, with `offset` and `last` as a plot takes them.

### Patch Changes

- Updated dependencies [e9131d1]
  - @tradecanvas/commons@3.10.0
  - @tradecanvas/core@3.10.0

## 0.8.0

### Minor Changes

- 2b686e3: A script reads another symbol: `request.security(interval, setup, { symbol: 'ETHUSDT' })`, its bars cut into `interval`, or as they come with `null`, lined up with the chart's bars by time and read as a higher interval is (`atClose`, `live`); NaN while its bars are not there. The chart asks the app for them (`symbolSeriesRequest`) from the symbols the script's setup names, at most 40, and runs it again when `setSymbolSeries` gives them, also in a worker. An indicator of your own does the same with `symbolsOf(config)` and reads the bars in `calculate(data, config, context)` (`context.symbolSeries(symbol)`).

### Patch Changes

- Updated dependencies [2b686e3]
  - @tradecanvas/commons@3.9.0
  - @tradecanvas/core@3.9.0

## 0.7.0

### Minor Changes

- 74c5f92: `drawings().all(kind)` lists the handles of the shapes of a kind (`'label'`, `'line'`, `'box'`, `'polyline'`, `'lineFill'`, `'table'`) a script still keeps, oldest first: those it has not taken away and the limit has not let go. On a tick, the live bar's shapes are those of that run only.

### Patch Changes

- Updated dependencies [d94e029]
  - @tradecanvas/commons@3.8.0
  - @tradecanvas/core@3.8.0

## 0.6.0

### Minor Changes

- 09e5bd9: The page reads what a script worker answers before it takes it: only the answer to the oldest request waiting, each field of its type and within what a run keeps, text cut at 4,096 characters and a colour that is no colour left out; anything else stops the worker and its runs. A script whose worker hung or broke the protocol is loaded again only for other inputs or another series, not on every tick.

  `loop(n)` counts `n` loop steps at once, for work a script asks of the runtime in one call (a list sorted, a text repeated). The `ta` sums that read a window of values each bar count the values they read, and a window is at most 5,000 bars, as Pine's: `ta.sma(close, 1e9)` throws when it is made instead of taking gigabytes. A sum that keeps no window (`ema`, `rma`) still takes any length.

### Patch Changes

- Updated dependencies [2d38490]
- Updated dependencies [abe1ad8]
- Updated dependencies [320664b]
- Updated dependencies [1c85480]
- Updated dependencies [298110a]
- Updated dependencies [7e36aba]
- Updated dependencies [52cbc1e]
  - @tradecanvas/commons@3.7.0
  - @tradecanvas/core@3.7.0

## 0.5.1

### Patch Changes

- Updated dependencies [f765a3c]
  - @tradecanvas/core@3.6.0
  - @tradecanvas/commons@3.6.0

## 0.5.0

### Minor Changes

- 6789360: `drawings()` has tables (`table({ position, columns, rows })`, filled with `cell(column, row, { text, color })`), lines through many points (`polyline({ points })`) and the space between two lines (`fill(a, b, { color })`), put back on a tick as its other shapes are.

### Patch Changes

- Updated dependencies [6789360]
  - @tradecanvas/commons@3.5.0
  - @tradecanvas/core@3.5.0

## 0.4.0

### Minor Changes

- 8cfb54c: `plot`, `shape` and `bgcolor` take `offset` (drawn so many bars on or back, past the last bar too) and `last` (only what the last so many bars set is drawn). Marks take `text`, `textColor` and a colour a bar (`mark.set(true, color)`), and the shapes `'cross'`, `'xCross'`, `'labelUp'` and `'labelDown'`. A script reads what is known of the symbol (`chart.symbol`), when the trading day starts (`chart.dayStart`) and the place of the last bar (`bar.lastIndex`). `request.security(interval, setup, { atClose: true })` gives a higher interval's value on the chart's bar that closes it, once that bar has closed, and its value may be more than a number.

### Patch Changes

- Updated dependencies [b7a6b5f]
- Updated dependencies [8cfb54c]
  - @tradecanvas/commons@3.4.0
  - @tradecanvas/core@3.4.0

## 0.3.0

### Minor Changes

- 7505f51: Scripts made of a source in a worker: `serveScripts([], { resolve })`, `scriptFromWorker({ id, source, spawn })`, and `scriptFromWorkerNow` with a descriptor kept from before. Nothing of such a script runs on the page. `errorAtLine` says which line of the source an error stopped on (`ScriptError.line`, `ScriptSourceError.line`). The second argument of `serveScripts` is options now: a scope given there goes in `options.scope`. A script in a worker read from a price other than the close, or from another indicator's line, no longer loads its bars again after each answer, and one on Renko and the like is drawn on a busy feed: a load on its way is answered before the bars are sent again.

### Patch Changes

- Updated dependencies [d3112fc]
- Updated dependencies [7505f51]
  - @tradecanvas/core@3.3.0
  - @tradecanvas/commons@3.3.0

## 0.2.0

### Minor Changes

- 8ec6426: Indicators are told the chart's interval (`config.interval`), and one whose descriptor says `readsInterval: true` is computed again when it changes. Scripts read it, and the exchange's zone, from `chart` in `setup` (`chart.interval`, `chart.timeZone`).

### Patch Changes

- Updated dependencies [8ec6426]
  - @tradecanvas/commons@3.2.0
  - @tradecanvas/core@3.2.0

## 0.1.1

### Patch Changes

- 91685e3: The live bar runs once more as a closed bar (`bar.live` false) when a new bar comes, so a script that reads `bar.live` ends the same on a live feed as on loading the bars. Before, a bar that closed on a feed had never run as a closed one.
- 1ce0716: The README says how to install the package; it no longer says it is not published.

## 0.1.0

The first release on npm: indicators written bar by bar (`defineScript`, `scriptIndicator`, `ScriptRun`, `ta`), and scripts run in a worker.
