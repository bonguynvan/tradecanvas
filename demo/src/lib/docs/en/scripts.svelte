<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Scripts — TradeCanvas docs</title>
  <meta name="description" content="Write indicators bar by bar with @tradecanvas/script: kept state, past values, streaming ta sums, colours, drawings, alerts and higher intervals, with the live bar run again on each tick." />
</svelte:head>

<h1>Scripts</h1>
<p>
  <code>@tradecanvas/script</code> writes an indicator the way a trader reads a chart: one bar at a time.
  A script keeps values from bar to bar, reads its past values back, runs <code>ta</code> sums that take one
  bar at a time, and runs the live bar again on each tick. It becomes an ordinary indicator, so it draws,
  scales, saves and alerts like the built-in ones.
</p>
<p class="note">
  Install it beside the chart: <code>npm install @tradecanvas/script @tradecanvas/chart</code>. Before 1.0, its API
  can still change between minor versions. For an indicator computed over the whole series at once, write
  <a href={href('/docs/plugins')}>a plugin</a>.
</p>

<h2>A first script</h2>
<pre><code>{`import { defineScript, scriptIndicator, ta } from '@tradecanvas/script'

const emaCross = defineScript({
  id: 'emaCross',
  name: 'EMA Cross',
  overlay: true,
  inputs: {
    fast: { default: 9, kind: 'int', min: 1 },
    slow: { default: 21, kind: 'int', min: 1 },
  },
  setup({ inputs, plot, shape }) {
    const fast = ta.ema(inputs.fast)
    const slow = ta.ema(inputs.slow)
    const up = ta.crossover()
    const fastLine = plot('Fast', { color: '#f5c542' })
    const slowLine = plot('Slow', { color: '#3b82f6' })
    const mark = shape('Cross up', { shape: 'triangleUp', position: 'belowBar', color: '#22c55e' })
    return (bar) => {
      const f = fastLine.set(fast(bar.close))
      const s = slowLine.set(slow(bar.close))
      mark.set(up(f, s))
    }
  },
})

chart.registerIndicator(scriptIndicator(emaCross))
chart.addIndicator('emaCross', { fast: 12 })`}</code></pre>
<p>
  The inputs are the indicator's settings: the widget's settings dialog shows them, and
  <code>addIndicator</code> takes them by name.
</p>

<h2>How a script runs</h2>
<ul>
  <li>
    <strong><code>setup</code> runs once.</strong> It declares the plots, marks, fills and levels, makes the
    <code>ta</code> sums and the kept state, and returns the function each bar runs.
  </li>
  <li>
    <strong>Each <code>ta</code> sum keeps its own state:</strong> two calls of <code>ta.ema(9)</code> are two
    averages. Make them in <code>setup</code>, never on a bar, and feed each one on every bar: a sum fed on some
    bars only averages those bars. Their values are the chart's built-in indicators' values.
  </li>
  <li>
    <strong>The closed bars run once; the last bar stays live.</strong> A tick runs it again from the state the
    bar before left, so a tick costs one bar, not the whole series. When a new bar comes, the live one runs once
    more as a closed bar, so a feed ends where loading its bars does.
  </li>
  <li>
    <strong>Keep values in <code>state</code>.</strong> What a script keeps through <code>state.var</code>,
    <code>state.array</code> and <code>state.series</code>, and the <code>ta</code> sums, is put back before a
    bar runs again. A plain <code>let</code> in <code>setup</code> is not, so a bar run again would count twice into it.
  </li>
  <li>
    <strong>A bar that throws stops the script there.</strong> The output's <code>meta.errors</code> says which
    bar and why. A tick on the live bar runs it again; once that bar closes, the script stays stopped until the
    bars are loaded again.
  </li>
</ul>
<pre><code>{`setup({ plot, state, prices }) {
  const highest = state.var(Number.NaN)   // kept from bar to bar, put back before a tick
  const line = plot('Highest close')
  return (bar) => {
    highest.value = Number.isNaN(highest.value) ? bar.close : Math.max(highest.value, bar.close)
    line.set(highest.value)
    const before = prices.close.at(1)     // the close one bar back
  }
}`}</code></pre>

<h2>The ta sums</h2>
<p>Each is made in <code>setup</code> with its settings, then given a value each bar.</p>
<ul>
  <li><strong>Averages:</strong> <code>sma</code>, <code>ema</code>, <code>rma</code>, <code>wma</code>, <code>vwma</code> (value, volume), <code>hma</code>, <code>alma(period, offset, sigma)</code>, <code>swma</code> (four values, weighted 1, 2, 2, 1), <code>linreg(period, offset)</code>.</li>
  <li><strong>Over a window:</strong> <code>sum</code>, <code>stdev</code>, <code>variance</code>, <code>dev</code> (mean distance from the mean), <code>median</code>, <code>percentileNearestRank(period, percentage)</code>, <code>percentileLinearInterpolation(period, percentage)</code>, <code>percentrank</code> (the share of the bars before at or under this one), <code>correlation</code> (two values), <code>highest</code>, <code>lowest</code>, <code>highestbars</code> and <code>lowestbars</code> (how many bars back the extreme is, 0 or less).</li>
  <li><strong>Running:</strong> <code>cum</code> (the total so far), <code>change</code>, <code>mom</code>, <code>roc</code>, <code>barssince</code>, <code>valuewhen</code>.</li>
  <li><strong>Oscillators:</strong> <code>rsi</code>, <code>macd</code>, <code>bb</code>, <code>stoch</code> (value, high, low: the raw %K), <code>mfi</code> (value, volume).</li>
  <li><strong>Of the bars:</strong> <code>tr</code>, <code>atr</code>, <code>supertrend</code>, <code>sar(start, increment, max)</code>, <code>obv</code> (close, volume).</li>
  <li><strong>Events:</strong> <code>crossover</code>, <code>crossunder</code>, <code>cross</code>, <code>rising(period)</code> and <code>falling(period)</code> (over, or under, every one of the bars before), <code>pivothigh</code>, <code>pivotlow</code>.</li>
</ul>
<p>
  ALMA, <code>linreg</code>, the stochastic, MFI, OBV and <code>sar</code> give the values of the built-in indicators
  (ALMA, LSMA, Stochastic, MFI, OBV, Parabolic SAR); <code>sar</code> starts on the second bar, its first trend read
  from the first two closes. A window with a missing value in it gives none; <code>cum</code> passes over one.
  <code>bar.live</code> is true on the live bar, the last one, which a tick runs again, and false once it closes.
</p>
<p>
  <code>chart.timeZone</code> in <code>setup</code> is the exchange's zone (<code>'UTC'</code> when the chart names none) and
  <code>chart.interval</code> its interval (<code>'5m'</code>, null when not known). A script that reads the interval in
  <code>setup</code> is run again when it changes. <code>chart.symbol</code> is what is known of the symbol, null when
  nothing is (its <code>symbol</code>, <code>minTick</code>, <code>currency</code>, <code>exchange</code>…), read the same
  way, and <code>chart.dayStart</code> the minute of the day the trading day starts at (0 for midnight).
  <code>chart.colors</code> is the colours the chart is drawn in, <code>{'{'} background, foreground {'}'}</code> from its
  theme (null when not known): a script that reads it in <code>setup</code> is run again in a new theme.
  <code>chart.visibleRange</code> is the times of the first and the last bar in view, <code>{'{'} from, to {'}'}</code>
  (null when not known): a script that reads it in <code>setup</code> is told of it when it is added and a moment
  after the view stops moving, and run again then, so a pan runs it once, when it ends.
  <code>bar.lastIndex</code> is the place of the last bar there is: of the bars loaded, the last of them; of one that
  came after, its own, and <code>bar.lastTime</code> its time. What is drawn by it is drawn otherwise once the bars are
  loaded again.
</p>

<h2>Running a script without a chart</h2>
<p>
  <code>ScriptRun</code> runs a script on bars of your own, in a test, a worker or a server. Its output holds a
  typed array per plot.
</p>
<pre><code>{`import { ScriptRun } from '@tradecanvas/script'

const run = new ScriptRun(emaCross, { fast: 12 })
run.load(bars)          // every closed bar
run.tick(liveBar)       // the live bar again, as a tick changes it
run.next(newBar)        // the live bar closed, a new one opened
run.output.plots[0].values`}</code></pre>

<h2>Colours, fills and backgrounds</h2>
<ul>
  <li><code>line.set(value, color)</code> gives a bar its own colour; the line's stretch to that bar takes it.</li>
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code> shades between two plots; <code>.set(color)</code> colours one bar's stretch.
    <code>last: 20</code> shades the last twenty bars only, and <code>acrossGaps: true</code> goes on across the bars
    where one of the plots has no value, straight from the last bar that has both to the next, in that bar's colour.
    <code>.gradient(top, bottom, topColor, bottomColor)</code> shades a bar's stretch from one colour to another, up
    and down: <code>topColor</code> at the value <code>top</code>, <code>bottomColor</code> at <code>bottom</code>, and
    each beyond its value. The two values need not be the plots': <code>band.gradient(100, 70, '#ef535080', '#ef535000')</code>
    fades the shade over an RSI out from 100 down to 70.</li>
  <li><code>bgcolor()</code> shades the pane behind a bar, behind the candles and the levels.</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code> shades the space down to zero under the line.</li>
  <li><code>plot(title, {'{'} kind: 'histogram', base: 50 {'}'})</code> grows the columns from 50, up from it and down from it, in place of zero, and the pane keeps 50 in view; an area with a <code>base</code> is shaded to it.</li>
  <li><code>plot(title, {'{'} kind: 'dots', join: true {'}'})</code> draws a line through the dots too, broken where a bar has no value.</li>
  <li><code>plot(title, {'{'} trackPrice: true {'}'})</code> draws a dotted line across the pane at the plot's last value, in the colour it has there.</li>
  <li><code>plot(title, {'{'} offset: 26 {'}'})</code> draws a plot 26 bars on of the bars it is set on, past the last bar too (<code>-26</code>: back; at most 500 either way). Its value at a bar is then the one drawn there. <code>last: 20</code> draws only what the last 20 bars set. <code>shape</code> and <code>bgcolor</code> take both.</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code> writes words by each mark; <code>shape: 'labelUp'</code> and <code>'labelDown'</code> are bubbles that hold them. <code>.set(true, color)</code> gives a bar's mark its own colour, and <code>.set(true, color, textColor)</code> its words theirs: words given a colour are written by a <code>'transparent'</code> mark too. <code>size: 16</code> draws each mark 16 px across (2 to 40), until the viewer sets a size of their own; without it a mark is as wide as the bars allow. <code>char: 'B'</code> draws that character as each mark in place of the shape, in the mark's colour, <code>size</code> px high (as high as the chart's words without one); its words go beyond it. A viewer who picks another shape gets the shape.</li>
  <li><code>shape(title, {'{'} position: 'value' {'}'})</code> stands each mark at a price of its own, the last argument of <code>.set(true, color, textColor, price)</code>: a pivot, a stop, the middle of a gap. Pass <code>undefined</code> for a colour the bar does not change. A bar given no price, or <code>NaN</code>, has no mark. The price scale makes room for the marks, and in a pane of its own the price is one on the pane's scale.</li>
  <li><code>arrows(title, {'{'} upColor, downColor, minLength: 5, maxLength: 60 {'}'})</code> draws an arrow a bar as long as a value: <code>.set(value, color)</code> on each bar, up under the bar where the value is over 0 and down over it where it is under, none at 0 (a move, a change in volume, a signal's strength). The longest among the bars in view is <code>maxLength</code> px and the others in proportion, none under <code>minLength</code>, so the lengths change as the view moves. In a pane of its own the arrows up are at its bottom and those down at its top. It takes <code>offset</code> and <code>last</code> as a plot does.</li>
  <li><code>barcolor()</code> paints a bar's candle, in a script drawn over the prices, on a chart of candles or OHLC bars. <code>barcolor({'{'} offset: -2 {'}'})</code> paints the bar two bars back of the one that says so (a bar past the last has no candle, and is not painted), and <code>last: 20</code> only what the last 20 bars say.</li>
  <li><code>candles(title)</code> draws candles of the script's own: <code>.set(open, high, low, close, color)</code> on each bar (Heikin-Ashi in a pane, a spread's candles). <code>candles(title, {'{'} shape: 'bar' {'}'})</code> draws OHLC bars in their place: a line from the low to the high, a tick to its left at the open and one to its right at the close. A candle's wick and the border of its body take colours of their own: <code>wickColor</code> and <code>borderColor</code> for every candle, or <code>.set(open, high, low, close, color, wickColor, borderColor)</code> for one bar, so a clear body (<code>'#00000000'</code>) with a border is a hollow candle. A bar where any of the four is not a number has none. Its pane is fitted to the highs and the lows, and its value is the close. It takes <code>offset</code> and <code>last</code> as a plot does.</li>
  <li><code>hline(70, {'{'} color: '#ef4444', lineStyle: 'solid', width: 2 {'}'})</code> draws a level in a colour, a dash and a width of its own (1 to 10 px); without them it is faint, dashed and a pixel wide.</li>
</ul>
<pre><code>{`setup({ plot, fill, bgcolor, hline }) {
  const rsi = ta.rsi(14)
  const line = plot('RSI', { color: '#a78bfa' })
  const zone = bgcolor()
  hline(70, { color: '#ef4444', title: 'Overbought' })
  hline(30, { color: '#22c55e', title: 'Oversold' })
  return (bar) => {
    const value = line.set(rsi(bar.close))
    zone.set(value > 70 ? '#ef444422' : value < 30 ? '#22c55e22' : undefined)
  }
}`}</code></pre>

<h2>Labels, lines, boxes and tables</h2>
<p>
  <code>drawings()</code> in <code>setup</code> gives a list to draw on. On a bar, <code>label</code>,
  <code>line</code> and <code>box</code> each return a handle to <code>set()</code> or <code>remove()</code> later.
  A point is <code>{'{'} bar, value {'}'}</code>, <code>bar</code> being a bar's index. Past a kind's limit (50 unless
  set, 500 at most) the oldest goes. Keep a handle across bars in <code>state.var</code>, so a tick puts it back.
</p>
<p>
  <code>polyline({'{'} points, curved, closed, fill {'}'})</code> is a line through many points (10,000 at most;
  <code>maxPolylines</code>, 100 at most), and
  <code>fill(a, b, {'{'} color {'}'})</code> fills the space between two lines, following them.
  <code>all('label')</code> (or <code>'line'</code>, <code>'box'</code>, <code>'polyline'</code>, <code>'lineFill'</code>,
  <code>'table'</code>) lists the handles of the shapes of a kind still kept, oldest first.
  <code>table({'{'} position: 'top-right', columns: 2, rows: 3 {'}'})</code> is a table in a place of the pane:
  <code>cell(column, row, {'{'} text, color, textColor, size, align, columnSpan {'}'})</code> sets a cell (set again, it
  keeps what is not said) and <code>clear()</code> empties them. A table keeps clear of the legend, and so does a label
  on the price pane: it goes to the other side of its point, or beside it, or under the legend.
</p>
<p>
  A label's and a cell's text is written in the chart's face unless it says <code>font: 'monospace'</code>, in which
  figures line up from one line to the next, and in <code>bold</code> or <code>italic</code> when it says so; a
  box's the same with <code>textFont</code>, <code>textBold</code> and <code>textItalic</code>. A box with
  <code>textWrap: true</code> breaks its text into lines no wider than itself, at the spaces (a word wider than the
  box, at its glyphs), and breaks it again as a zoom makes the box wider or narrower.
</p>
<pre><code>{`setup({ drawings }) {
  const draw = drawings({ maxLabels: 20 })
  return (bar) => {
    if (bar.close > bar.open * 1.02) {
      draw.label({ at: { bar: bar.index, value: bar.high }, text: '+2%', bold: true })
      draw.box({
        from: { bar: bar.index - 5, value: bar.high }, to: { bar: bar.index, value: bar.low },
        text: 'Up 2% on the bar', textWrap: true, textFont: 'monospace',
      })
    }
  }
}`}</code></pre>

<h2>Alerts</h2>
<p>
  <code>alertCondition(title, {'{'} message {'}'})</code> in <code>setup</code> names a moment, and
  <code>.set(true)</code> marks the bars it holds. The widget's alert form lists it as
  <em>name: title</em>, and an alert set on it fires as it turns true.
</p>
<pre><code>{`setup({ alertCondition }) {
  const cross = ta.crossover()
  const fast = ta.ema(9)
  const slow = ta.ema(21)
  const crossed = alertCondition('Fast crosses up', { message: 'EMA 9 crossed above EMA 21' })
  return (bar) => { crossed.set(cross(fast(bar.close), slow(bar.close))) }
}`}</code></pre>
<p>
  <code>alert({'{'} title, frequency {'}'})</code> in <code>setup</code> is an alert the script sends itself, in
  words of its own each time: <code>.send(message)</code> on a bar. It is sent once a bar, the first time the bar
  asks (<code>frequency: 'bar'</code>, unless set), only as the bar closes (<code>'close'</code>), or on each tick
  that asks (<code>'all'</code>). The bars loaded send none: an alert is of a tick, or of a bar that came or closed,
  after them. A run without a chart tells them in <code>run.alerts</code>: what its last <code>tick</code>,
  <code>next</code> or <code>update</code> sent, each with its bar, its time, its message and its title.
</p>
<p>
  On a chart, each is told with the <code>indicatorAlert</code> event once the bars that sent it have run, from a
  worker too, and <code>ChartWidget</code> says it in a toast (and with its alert sound or notification, when those
  are on). The chart tells none with its <code>alerts</code> feature off, nor in a replay, nor on a chart type
  whose bars are not the market's own, such as Renko. A script calculated again (a new theme, other inputs) does not
  send once a bar twice for the live bar. When many bars come at once (a reconnect's, a backfill's), only the last
  two tell theirs; a tick the chart calculates the script again on, such as one that comes with new bars of another
  symbol the script reads, sends none. Of many told at once, the toast shows the last and the first three sound or
  notify.
</p>
<pre><code>{`chart.on('indicatorAlert', ({ payload }) => {
  // { instanceId, id, name, time, message, title?, symbol?, timeframe? }
  notify(payload.name + ': ' + payload.message)
})`}</code></pre>
<pre><code>{`// On a server: the script that draws on the chart, following a feed.
const rsiAlert = defineScript({
  id: 'rsiAlert',
  name: 'RSI alert',
  inputs: { length: { default: 14, kind: 'int', min: 1 } },
  setup({ inputs, plot, alert }) {
    const rsi = ta.rsi(inputs.length)
    const line = plot('RSI')
    const over = alert({ title: 'Overbought', frequency: 'close' })
    return (bar) => {
      const value = line.set(rsi(bar.close))
      if (value > 70) over.send('RSI closed at ' + value.toFixed(1))
    }
  },
})

const run = new ScriptRun(rsiAlert, { length: 14 }, { interval: '5m' })
run.load(history)
feed.on('bar', async (bar) => {
  run.update(bar)   // a tick of the live bar, or a new bar
  for (const alert of run.alerts) await post(webhook, alert)
})`}</code></pre>

<h2>Logs</h2>
<p>
  <code>log</code> in <code>setup</code> writes lines for whoever is writing the script:
  <code>log.info(message)</code>, <code>log.warning(message)</code> and <code>log.error(message)</code>, on a bar
  or in the setup itself. A run keeps each bar's lines as its last run wrote them: the live bar runs again on each
  tick, and what it writes then takes the place of what it wrote the tick before, so a line is not there once a
  tick. The bars loaded write theirs too, and a bar that threw keeps what it wrote on the way. A run holds its
  latest 1,000 lines, each cut at 4,096 characters. Nothing is drawn of them.
</p>
<p>
  Read them in <code>run.logs</code>, each <code>{'{'} bar, time, level, message {'}'}</code>, oldest first; a line
  of the setup has <code>bar: -1</code> (<code>SETUP_BAR</code>) and no time. On a chart they are in the
  indicator's output beside its errors, <code>meta.logs</code>, from a worker too: read them when the chart has
  drawn, or after a tick, and show them where the script is written.
</p>
<pre><code>{`const crosses = defineScript({
  id: 'crosses',
  name: 'Crosses',
  overlay: true,
  inputs: { fast: { default: 9, kind: 'int', min: 1 }, slow: { default: 21, kind: 'int', min: 1 } },
  setup({ inputs, plot, state, log }) {
    if (inputs.fast >= inputs.slow) log.warning('fast is not shorter than slow')
    const fast = ta.ema(inputs.fast)
    const slow = ta.ema(inputs.slow)
    const line = plot('Fast')
    const above = state.var(false)
    return (bar) => {
      const f = line.set(fast(bar.close))
      const s = slow(bar.close)
      if (f > s !== above.value) log.info((f > s ? 'up' : 'down') + ' at ' + bar.close)
      above.value = f > s
    }
  },
})

const id = chart.addIndicator('crosses')
const lines = chart.getIndicatorOutput(id)?.meta?.logs ?? []
// [{ bar: 212, time: 1767262800000, level: 'info', message: 'up at 101.4' }, …]`}</code></pre>

<h2>Higher intervals and other symbols</h2>
<p>
  <code>request.security(interval, setup)</code> reads a higher interval of the same symbol, made of the
  chart's own bars, with days cut on the exchange's clock. Each bar reads the value of the last bar of the
  higher interval that closed before its own, which never changes afterwards; with
  <code>{'{'} atClose: true {'}'}</code> the chart's bar that closes it reads it too, once that bar has closed. With
  <code>{'{'} live: true {'}'}</code> it reads the forming bar's value as it was at that bar, which repaints.
  Neither reads a bar after the chart's own. The value may be a number, or a tuple or an object; it is
  <code>NaN</code> before the first.
</p>
<pre><code>{`setup({ plot, request }) {
  const hourly = request.security('1h', () => {
    const avg = ta.sma(20)
    return (bar) => avg(bar.close)
  })
  const line = plot('SMA 20, 1h')
  return (bar) => { line.set(hourly(bar)) }
}`}</code></pre>
<p>
  An interval is a count and a unit: <code>'15m'</code>, <code>'1h'</code>, <code>'4h'</code>, <code>'1d'</code>,
  <code>'1w'</code>, <code>'1M'</code>. It must be higher than the chart's bars.
</p>
<p>
  <code>{'{'} symbol: 'ETHUSDT' {'}'}</code> reads another symbol: its bars as the app gives them, or cut into the
  interval when one is named (<code>null</code> takes them as they come). They line up with the chart's bars by time:
  a chart bar takes in the other's bars that ended by the time it ends (an hour's bar on a five-minute chart only once
  the hour is over, so no bar reads what came after it), and reads them as it reads a higher interval
  (the last one closed before its own; with <code>atClose</code>, the one that closes with it; with
  <code>live</code>, the one forming). A bar of the other's ends one of its own spacings after it starts, and closes
  with its period when an interval is named; a gap in its bars reads its last bar before the gap, and of two bars
  with one time the later given counts. The value is <code>NaN</code> on every bar
  while its bars are not there, and the script runs again when they come.
</p>
<pre><code>{`inputs: { other: { default: 'ETHUSDT' } },
setup({ inputs, plot, request }) {
  const other = request.security(null, () => (bar) => bar.close, { symbol: inputs.other, atClose: true })
  const ratio = plot('Ratio')
  return (bar) => { ratio.set(bar.close / other(bar)) }
}`}</code></pre>
<p>
  The chart learns which symbols a script reads from its setup, for its inputs, and asks the app for their bars
  with <code>symbolSeriesRequest</code>, as it does for <a href={href('/docs/api#comparing-symbols')}>compare lines</a>; the app gives them
  with <code>chart.setSymbolSeries(symbol, bars)</code>, and again as they change. <code>ChartWidget</code> fetches
  them from its data adapter at the chart's interval. A script reads at most 40 other symbols. Run in a worker, it
  says the symbols it reads once the worker has run it, and the bars go to the worker with the chart's. A symbol's
  name comes from the script: treat it as you treat what a viewer types in a symbol search before it goes into a
  request.
</p>
<p>
  Symbols named as the script runs, not in its setup (a list typed into an input, gone through on each bar), are
  read with <code>request.bySymbol(interval, setup, options)</code>: it gives <code>read(bar, symbol)</code>, which
  reads that symbol as <code>request.security</code> with <code>{'{'} symbol {'}'}</code> does, each symbol run with
  <code>setup</code>'s sums of its own. A symbol first named on a later bar is read from its own first bar, and one
  not named on some bars reads on from where it was. The chart asks for each symbol once the script has named it
  (<code>run.symbols</code> and <code>plugin.symbolsOf(config)</code> list it then, with those of the setup, at most
  40 in all), and runs the script again when its bars come; one it already holds is read at once. An empty name
  reads <code>NaN</code>.
</p>
<pre><code>{`inputs: { list: { default: 'BTC,ETH,SOL' } },
setup({ inputs, plot, request }) {
  const read = request.bySymbol(null, () => (bar) => bar.close)
  const names = String(inputs.list).split(',')
  const top = plot('Highest close')
  return (bar) => {
    let best = NaN
    for (const name of names) {
      const close = read(bar, name + 'USDT')
      if (close > best || Number.isNaN(best)) best = close
    }
    top.set(best)
  }
}`}</code></pre>

<h3 id="lower-intervals">Lower intervals</h3>
<p>
  <code>request.lower(interval, setup, options)</code> reads inside each bar: the bars of a lower interval
  (<code>'1m'</code> on a 15-minute chart) that start in it, in time order, each given to <code>setup</code>'s sums,
  which run over them one after another in a run of their own. Each chart bar gets a list of their values: up to
  fifteen there, none for a bar with no lower bars inside it, none on every bar while there are none. A bar of
  days or longer holds those of its day, week or month, on the exchange's clock. <code>{'{'} symbol {'}'}</code> reads
  another symbol's lower bars. An interval higher than the chart's is an error; a script reads at most 8 lower
  intervals.
</p>
<pre><code>{`setup({ plot, request }) {
  const volumes = request.lower('1m', () => (bar) => bar.volume)
  const most = plot('Largest minute volume')
  return (bar) => {
    const v = volumes(bar)               // one number for each minute inside the bar
    most.set(v.length > 0 ? Math.max(...v) : NaN)
  }
}`}</code></pre>
<p>
  The lower bars are the app's, as another symbol's are: the chart asks for them with
  <code>intervalSeriesRequest</code> (<code>{'{'} interval, symbol? {'}'}</code>, no symbol for the chart's own) and runs
  the script again when <code>chart.setIntervalSeries(interval, bars, symbol?)</code> gives them, and when it gives
  them again. The chart's own symbol's go when it shows another, and are asked for again.
</p>
<p>
  The live bar's lower bars come with <code>chart.updateIntervalSeries(interval, bars, symbol?)</code>: the bar still
  forming with its latest values, and those after it, which take the place of the bars held from the first one's
  time on. The script runs only the chart's live bar again, its lower run going on from the last lower bar it ran; a
  lower bar before that one that changed, or one that changed or came in a chart bar before the live one, runs it
  from the start. <code>ChartWidget</code> does both from its data
  adapter: it fetches the bars as far back as the chart's bars go (at most 100,000), then, while the chart's live bar
  moves, the live bar's lower bars again, at most every 5 seconds. A quiet market and a replay fetch nothing.
</p>
<pre><code>{`chart.on('intervalSeriesRequest', async ({ payload }) => {
  const symbol = payload.symbol ?? chart.getSymbol()
  chart.setIntervalSeries(payload.interval, await adapter.fetchHistory(symbol, payload.interval, 5000), payload.symbol)
})
chart.getRequiredIntervals()   // what to fetch again
// the live bar's minutes, as they form: from the last one given on
chart.updateIntervalSeries('1m', await adapter.fetchHistory(chart.getSymbol(), '1m', 3))`}</code></pre>

<h2>Limits</h2>
<p>
  A run stops a script at the bar that goes past one of its limits, and its error says which
  (<code>limit: 'loop'</code>, <code>'array'</code> or <code>'time'</code>).
</p>
<ul>
  <li><strong>Loop steps.</strong> <code>loop()</code>, called once each time round a loop, counts a bar's steps; past a million (<code>loopSteps</code>) the bar stops, so a loop that never ends does not hang the chart. <code>loop(n)</code> counts <code>n</code> steps, for work done at once (a list of <code>n</code> sorted). The <code>ta</code> sums that read a window of values each bar (<code>median</code>, <code>highest</code>, <code>pivothigh</code>, <code>correlation</code>…) count the values they read.</li>
  <li><strong>Windows.</strong> A <code>ta</code> sum that keeps a window of values (<code>sma</code>, <code>highest</code>, <code>median</code>, <code>valuewhen</code>…) keeps at most 5,000 bars, as Pine's; a longer one throws when it is made, before it takes its memory. One that keeps none (<code>ema</code>, <code>rma</code>, <code>atr</code>) takes any length.</li>
  <li><strong>Lists.</strong> A <code>state.array</code> holds at most 100,000 numbers (<code>arraySize</code>). A list that takes a number every bar and is never cut needs a larger <code>arraySize</code> on a longer chart, or a <code>shift()</code> to keep it short.</li>
  <li><strong>Time.</strong> With <code>runMs</code> set, a <code>load</code>, <code>tick</code> or <code>next</code> past that many ms after a bar stops there.</li>
</ul>
<pre><code>{`setup({ plot, prices, loop }) {
  const line = plot('Bars since a higher close')
  return () => {
    let n = 0
    while (n < 500 && prices.close.at(n + 1) <= prices.close.at(0)) {
      loop()
      n++
    }
    line.set(n)
  }
}

chart.registerIndicator(scriptIndicator(script, { limits: { loopSteps: 10_000, runMs: 200 } }))`}</code></pre>
<p>
  A higher interval's run keeps to the same loop steps and list sizes; its time counts in the script's. A script
  that catches the error and goes on is stopped all the same. A bar that never returns (a loop with no
  <code>loop()</code> in it) cannot be stopped on the page's own thread: that takes a worker.
</p>

<h2>In a worker</h2>
<p>
  A script can run in a worker, so a bar that never returns cannot hang the page. The worker's module serves the
  scripts, and the page registers each through <code>scriptWorkerIndicator</code>:
</p>
<pre><code>{`// scripts.worker.ts
import { serveScripts } from '@tradecanvas/script'
import { emaCross } from './emaCross'
serveScripts([emaCross])

// the page
chart.registerIndicator(scriptWorkerIndicator(emaCross, {
  spawn: () => new Worker(new URL('./scripts.worker.ts', import.meta.url), { type: 'module' }),
  timeoutMs: 5000,
}))`}</code></pre>
<p>
  The page sends the bars once, then one bar a tick, and draws the points the worker sends back; until the first
  answer the indicator draws nothing. A worker that does not answer one request within <code>timeoutMs</code> (5 seconds
  unless set, the first load of the bars included) is stopped: the script it hung on says so (<code>limit: 'time'</code>)
  and loads again only for other inputs, or bars that do not go on from the ones it hung on (another symbol or
  interval), not on each tick; the others load again in a new worker. A removed indicator's
  run goes with it, and the worker once it runs nothing. The setup also runs once on the page, to know what the script draws.
</p>

<h2>Scripts made of a source</h2>
<p>
  For an editor, or a language of your own: the page sends only the source, and the worker makes the script of it
  with the <code>resolve</code> you give. The setup runs there too, so nothing of the script runs on the page,
  whose Content Security Policy need not allow <code>eval</code>.
</p>
<pre><code>{`// scripts.worker.ts
import { errorAtLine, serveScripts } from '@tradecanvas/script'
serveScripts([], { resolve: (source, id) => compile(source, id) }) // a defineScript of yours; throws errorAtLine(error, 12)

// the page
const spawn = () => new Worker(new URL('./scripts.worker.ts', import.meta.url), { type: 'module' })
try {
  chart.replaceIndicator(await scriptFromWorker({ id: 'mine', source, spawn }))
} catch (error) {
  if (error instanceof ScriptSourceError) show(error.message, error.line)
}`}</code></pre>
<ul>
  <li>
    <code>scriptFromWorker</code> asks the worker what the script draws, and rejects with a
    <code>ScriptSourceError</code>: its <code>line</code>, and <code>limit: 'time'</code> when the worker did not
    answer within <code>timeoutMs</code>.
  </li>
  <li>
    <code>chart.replaceIndicator</code> puts it in the place of the version drawn before
    (<a href={href('/docs/plugins')}>Plugins</a>), which is drawn till the new one's values are in.
  </li>
  <li>
    <code>{`scriptFromWorkerNow({ id, source, descriptor, spawn })`}</code> is there at once, with the
    <code>descriptor</code> kept from before (<code>plugin.descriptor</code>, plain data): register saved scripts
    with it before a layout that draws them is restored. A descriptor that is not a script's throws a
    <code>TypeError</code>: ask <code>scriptFromWorker</code> again then, and when the compiler is a newer one.
  </li>
  <li>
    <code>errorAtLine(error, line)</code> says which line of the source an error stopped on, in
    <code>resolve</code> or on a bar; <code>errors</code> tells it as <code>line</code>.
  </li>
  <li>
    A worker runs code made of text if your <code>resolve</code> does: serve the worker's file with a policy of its
    own (<code>default-src 'none'; script-src 'self' 'unsafe-eval'</code>), which also keeps the script off the
    network. The policy is needed even when the worker takes <code>fetch</code> and the like off its scope:
    <code>import()</code> is syntax, which nothing in the worker can take away, and the policy is what keeps it to
    your own files.
  </li>
  <li>
    One script to a worker: <code>spawn</code> starts a new worker each time it is called. A worker given to several
    scripts would let one read the sources and bars sent for another.
  </li>
</ul>

<h3>What the page takes from a worker</h3>
<p>
  The page reads a worker's answers as code it did not write may have sent them. It takes only the answer to the
  oldest request waiting, of that run. A field of another type, a point of a bar it was not sent, more drawings or
  errors than a run keeps, or an answer nobody asked for stops the worker and every run in it (the error says why),
  and those load again only as one that hung does. Text past 4,096 characters is cut, and a colour that is no colour
  (one with a quote, a colon or <code>url(</code>) is left out, so nothing a script draws makes the page load anything.
</p>

<h2>What is not there yet</h2>
<ul>
  <li>Pine Script source: a compiler to these scripts is planned.</li>
</ul>
