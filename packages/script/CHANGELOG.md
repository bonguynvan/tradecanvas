# @tradecanvas/script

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
