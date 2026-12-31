<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Plugins — TradeCanvas docs</title>
  <meta name="description" content="Extend TradeCanvas with custom indicators, drawing tools, chart types, and overlays via the plugin SDK." />
</svelte:head>

<h1>Plugins</h1>
<p>
  Extend the chart with custom <strong>indicators</strong>, <strong>drawing tools</strong>,
  <strong>chart types</strong>, and <strong>overlays</strong> — registered globally or per chart.
</p>

<h2>Registration</h2>
<p>Three ways to register, in precedence order: global defaults, the constructor, then imperative instance calls.</p>
<pre><code>{`import { Chart, registerPlugin } from '@tradecanvas/chart'

// 1) Global — every Chart created afterward inherits it
registerPlugin({ kind: 'indicator', plugin: new MyIndicator() })

// 2) Per-chart at construction
const chart = new Chart(el, { plugins: [{ kind: 'overlay', plugin: myHeatmap }] })

// 3) Imperative on an instance
chart.plugins.register({ kind: 'chartType', plugin: myCandles })
chart.plugins.unregister('chartType:my-candles')
chart.plugins.list()`}</code></pre>
<p>
  A <code>ChartWidget</code> takes them as <code>plugins</code> (typed, and with any <code>chartOptions.plugins</code>):
  they are registered with its chart before it restores anything, so a saved layout
  (<code>persistLayouts</code>), a template or a shared view that names one of your indicators gets it back.
  For the same id, the widget's <code>plugins</code> win over <code>chartOptions.plugins</code>, and a grid cell's own
  <code>plugins</code> replace the grid's shared ones. Registered on <code>widget.getChart()</code> after a layout was
  restored, an indicator comes too late: the layout has already left it out.
</p>
<pre><code>{`new ChartWidget(host, {
  symbol: 'BTCUSDT', adapter, persistLayouts: true,
  plugins: [{ kind: 'indicator', plugin: new DoubleSMA() }],
})`}</code></pre>

<h2>Plugin kinds</h2>
<table>
  <thead><tr><th>Kind</th><th>Contract</th><th>Renders</th></tr></thead>
  <tbody>
    <tr><td><code>indicator</code></td><td><code>IndicatorPlugin</code> — <code>calculate()</code> + <code>render(ctx, output, viewport, style, &#123; theme &#125;)</code></td><td>overlay or panel</td></tr>
    <tr><td><code>drawing</code></td><td><code>DrawingPlugin</code> — <code>render()</code> + <code>hitTest()</code></td><td>overlay layer</td></tr>
    <tr><td><code>chartType</code></td><td><code>ChartTypePlugin</code> — <code>createRenderer()</code> + optional <code>transform()</code></td><td>main series</td></tr>
    <tr><td><code>overlay</code></td><td><code>OverlayPlugin</code> — <code>render(ctx, &#123; viewport, data, theme &#125;)</code></td><td><code>main</code> / <code>overlay</code> / <code>ui</code></td></tr>
  </tbody>
</table>

<h2 id="define">Custom indicator, the short way</h2>
<p>
  <code>defineIndicator</code> makes an indicator from its inputs and one function of the bars: no class and no
  drawing code. <code>calculate</code> is handed the bars as columns (<code>bars.close[i]</code>), the inputs'
  values and <code>ta</code>, the sums indicators are made of, and returns its lines by key. The chart draws them,
  scales their pane, lists them in the legend, and gives each input a field in the settings dialog.
</p>
<pre><code>{`import { defineIndicator } from '@tradecanvas/chart'

const emaCross = defineIndicator({
  id: 'emaCross',
  name: 'EMA Crossover',
  placement: 'overlay',                       // on the prices; 'panel' (the default) is a pane of its own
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
    const fast = ta.ema(bars.close, inputs.fast)
    const slow = ta.ema(bars.close, inputs.slow)
    return { fast, slow, buy: ta.crossover(fast, slow), sell: ta.crossunder(fast, slow) }
  },
})

chart.registerIndicator(emaCross)
chart.addIndicator('emaCross', { fast: 12 })`}</code></pre>
<p>
  <code>chart.replaceIndicator(plugin)</code> registers a new version and puts it in the place of the one the
  chart's indicators of its id are of, as an indicator edited and run again. Each keeps its instance id, pane, size,
  order, style, levels and visibility, and the inputs the new one still takes; alerts on its lines and indicators
  that read them follow each line by its title. One the new version draws elsewhere (<code>placement</code>) moves
  there, and one whose output comes later (<code>pending</code>) takes the place once it is in, the old one drawn
  till then. <code>indicatorChange</code> then says <code>'plugin'</code>, with the lines that are gone in
  <code>lostLines</code>. It is not an undo step.
</p>
<ul>
  <li>
    <strong>Inputs.</strong> Each has a <code>default</code>, whose type is the input's type, and what the
    settings dialog needs to show it: <code>kind</code>, <code>min</code>, <code>max</code>, <code>step</code>,
    <code>options</code> for a choice, <code>source: true</code> for a price source (the indicator then reads it
    as <code>bars.close</code>). <code>calculate</code> gets each number within its <code>min</code> and
    <code>max</code>, whole for a <code>kind: 'int'</code>, and a choice that is one of its options.
  </li>
  <li>
    <strong>Lines.</strong> A value a bar; <code>undefined</code>, <code>null</code> or <code>NaN</code> where
    there is none. <code>true</code> marks a bar, for a plot of <code>kind: 'markers'</code> on the prices:
    above or below the bar by its <code>position</code>, else at the bar's close. A mark in a pane of its own is
    a number, the value it is drawn at. With no <code>plots</code>, every line returned is drawn as a line in the
    theme's series colours; an indicator that returns no lines for too few bars declares them.
  </li>
  <li>
    <strong>How it looks.</strong> <code>plots</code> (a line, <code>'histogram'</code>, <code>'step'</code>,
    <code>'dots'</code>, <code>'markers'</code>, each with its colour, width and dash), <code>fills</code> for a
    band between two lines, <code>scale</code> and <code>levels</code> for a pane, as in
    <a href="#descriptor">the descriptor</a> below.
  </li>
  <li>
    <strong><code>ta</code></strong> has <code>sma</code>, <code>ema</code>, <code>wma</code>, <code>rma</code>,
    <code>stdev</code>, <code>highest</code>, <code>lowest</code>, <code>change</code>, <code>rsi</code>,
    <code>macd</code>, <code>atr</code>, <code>bollinger</code>, <code>crossover</code> and
    <code>crossunder</code>. Each takes a value a bar and returns one, so one feeds the next
    (<code>ta.ema(ta.rsi(bars.close, 14), 9)</code>). <code>rsi</code>, <code>macd</code>, <code>atr</code> and
    <code>bollinger</code> run the built-in indicators themselves, so their values are the chart's.
  </li>
  <li>
    <strong><code>ta.indicator(id, input, params)</code></strong> runs any built-in indicator and returns its
    lines by key: <code>{`ta.indicator('stochastic', bars, { kPeriod: 14 }).k`}</code>,
    <code>{`ta.indicator('supertrend', bars).value`}</code>. The ids, inputs and lines are the ones on the
    <a href={href('/docs/indicators')}>Indicators</a> page, and they are typed. <code>input</code> is the bars, or
    a value a bar that the indicator then reads as its prices (<code>{`ta.indicator('ema', rsi, { period: 5 })`}</code>).
    A value a bar has no volume and no clock, so an indicator of volume or of the day's sessions (OBV, MFI, VWAP…)
    wants the bars. The five that read another symbol's bars are not among them. It is
    exported on its own too: <code>{`import { ta } from '@tradecanvas/chart'`}</code>.
  </li>
</ul>
<p>
  It computes over all the bars on each tick, which is quick for sums like these. An indicator slow enough for
  that to show, or one that draws something other than a value a bar, is a class with an <code>update</code>:
  the long way, below.
</p>

<h2>Custom indicator</h2>
<p>
  An indicator is an <code>IndicatorPlugin</code>: a <code>descriptor</code> that says what it is and how it
  looks, and a <code>calculate()</code> that gives a value per bar. Extend <code>IndicatorBase</code> and the chart
  does the rest from the descriptor: it draws the plots, scales the pane, tags the values on the axis, and lists the
  indicator in the legend, the settings and the Indicators dialog. Here is a whole one, a MACD that marks where its
  line turns:
</p>
<pre><code>{`import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/chart'

const ema = (prev, value, period) => (prev === undefined ? value : prev + (2 / (period + 1)) * (value - prev))

class TurningMacd extends IndicatorBase {
  descriptor = {
    id: 'turning-macd', name: 'Turning MACD', shortName: 'TMACD',
    placement: 'panel',               // a pane of its own; 'overlay' draws on the price pane
    category: 'oscillators',          // its group in the Indicators dialog
    defaultConfig: { fast: 12, slow: 26, source: 'close' },
    inputs: {
      fast: { kind: 'int', min: 2, label: 'Fast' },
      slow: { kind: 'int', min: 3, label: 'Slow' },
      source: { kind: 'choice', label: 'Price', options: [{ value: 'close', label: 'Close' }, { value: 'hl2', label: 'Median' }] },
    },
    plots: [
      { key: 'value', title: 'MACD', color: 0 },
      { key: 'turn', title: 'Turn', color: 1, kind: 'markers', tone: { field: 'up' }, downColor: 2 },
    ],
    scale: { zero: true },
    levels: [0],
    defaultStyle: (theme) => ({ colors: theme.name === 'light' ? ['#1f4e8c', '#0a7d3b', '#b3261e'] : ['#8ab4f8', '#4cc38a', '#f28b82'] }),
  }

  calculate(data, config) {
    const { fast, slow, source } = config.params
    const values = new IndicatorValueMap()
    const series = new Array(data.length).fill(null)
    let f, s
    for (let i = 0; i < data.length; i++) {
      const bar = data[i]
      const price = source === 'hl2' ? (bar.high + bar.low) / 2 : bar.close
      f = ema(f, price, fast)
      s = ema(s, price, slow)
      if (i < slow) continue
      const point = { value: f - s }
      const a = series[i - 2]?.value, b = series[i - 1]?.value
      // The bar before this one is a turn when the line changed direction there.
      if (a !== undefined && b !== undefined && (b - a) * (point.value - b) < 0) {
        series[i - 1] = { ...series[i - 1], turn: b, up: point.value > b ? 1 : 0 }
        values.set(data[i - 1].time, series[i - 1])
      }
      series[i] = point
      values.set(bar.time, point)
    }
    return { values, series }
  }
}`}</code></pre>
<p>
  <code>calculate(data, config)</code> gets the bars and the instance's inputs (<code>config.params</code>) and
  returns its values twice: by bar index (<code>series</code>, <code>null</code> before the first value) and by bar
  time (<code>values</code>). Use <code>new IndicatorValueMap()</code> for <code>values</code>: a <code>Map</code> that
  is several times cheaper to fill in time order, which every symbol or interval switch does. A field no plot names
  (<code>up</code> above) is not drawn, scaled or shown; it is there for a plot's <code>tone</code>.
</p>
<p>
  An indicator that reads other symbols names them for an instance's inputs in <code>symbolsOf(config)</code>. The
  chart asks the app for their bars (<code>symbolSeriesRequest</code>), passes them to <code>calculate</code> as its
  third argument (<code>context.symbolSeries(symbol)</code>, <code>undefined</code> while they are not there), and
  computes the instance again when they come or change (<code>chart.setSymbolSeries</code>). <code>update</code>
  is given the same <code>context</code>.
</p>
<pre><code>{`symbolsOf(config) { return [String(config.params.symbol)] },
calculate(data, config, context) {
  const other = context?.symbolSeries(String(config.params.symbol))   // its bars, or undefined
  …
}`}</code></pre>
<p>
  One that reads bars at other intervals, of the chart's symbol or another, names them in
  <code>intervalsOf(config)</code> (<code>{'{'} interval, symbol? {'}'}</code> each). The chart asks for them
  (<code>intervalSeriesRequest</code>), passes them as <code>context.intervalSeries(interval, symbol?)</code>, and
  computes the instance again when <code>chart.setIntervalSeries</code> gives them. Bars that go on from those
  (<code>chart.updateIntervalSeries</code>, the live bar's) call <code>update</code> on the chart's last bar instead,
  with the new bars in the context: compare them with those you computed with, and return null to be computed in full.
</p>
<pre><code>{`intervalsOf() { return [{ interval: '1m' }] },
calculate(data, config, context) {
  const minutes = context?.intervalSeries?.('1m')   // the chart's symbol's minutes, or undefined
  …
}`}</code></pre>

<h3 id="descriptor">The descriptor</h3>
<ul>
  <li><strong>Plots</strong> draw a field each: <code>'line'</code> (the default), <code>'step'</code>,
    <code>'histogram'</code>, <code>'dots'</code> (a line drawn as dots), <code>'markers'</code>, a shape
    (<code>shape</code>: <code>'dot'</code>, <code>'triangleUp'</code>, <code>'arrowUp'</code>, <code>'cross'</code>,
    <code>'labelUp'</code>…) on the bars where the field
    has a value, at it, at the top or the bottom of the pane, or, on the price pane, above or below the bar
    (<code>position</code>), with its <code>text</code> by it or, in a label, in it (<code>textColor</code>), each <code>size</code> px across (2 to 40) until the viewer sets a size of their own, a character in place of the shape with <code>char: 'B'</code> (<code>size</code> is then its height), an arrow as long as its bar's measure with <code>length: {'{'} by, min, max {'}'}</code> (<code>by</code> names the output field of the measure, read without its sign: the largest among the bars in view is <code>max</code> px long, 60 unless set, and the others in proportion, none under <code>min</code>, 5 unless set; two plots that name one field are on one scale), or <code>'background'</code>, the pane's whole height behind each bar with a value, drawn
    behind the bars and the levels, at the plot's <code>opacity</code> (0.1 unless set), <code>'area'</code>, a line with
    the space down to zero shaded under it, or <code>'barColor'</code>, the price bars painted in its colour on the bars
    it has a value at, over candles and OHLC bars and under every line (another chart type, the left scale, a pane of
    its own, and a zoom below a pixel a bar show the bars as they are), or <code>'candles'</code>, a candle a bar of
    four fields: <code>candle: {'{'} open, high, low {'}'}</code> names three and <code>key</code> is the close
    (Heikin-Ashi of the prices in a pane, a spread's candles). A bar without all four has none, its pane is fitted to
    the highs and the lows, and its value in the legend is the close; <code>candleShape: 'bar'</code> draws OHLC bars in the candles' place. <code>candle.wickColor</code> and <code>candle.borderColor</code> name the output fields that hold, on each bar, the place in the output's <code>palette</code> of the colour of the candle's wick and of the border round its body; a bar without one has its wick in the body's colour and no border. <code>color</code> is an index into the style's colours; <code>tone</code> and
    <code>downColor</code> draw a plot in two colours; <code>colorBy</code> names a field that holds, bar by bar,
    the index of the colour to draw in there, and <code>paletteBy</code> one that indexes the output's own
    <code>palette</code> (colours known only as it runs); a markers plot's <code>textPaletteBy</code> names one
    for the colour of each bar's words, over its <code>textColor</code>. A line's stretch takes the colour of the bar it ends on.
    <code>width</code>, <code>lineStyle</code>, <code>opacity</code> and <code>breakOn</code> set a line's look.
    <code>base</code> is the value a histogram's columns grow from, up or down, and an area is shaded to (zero unless
    set; a histogram's pane keeps it in view), <code>join: true</code> draws a line through a plot's dots, and
    <code>trackPrice: true</code> a dotted line across the pane at the plot's last value, in the colour it has there.
    <code>fills</code> shade between two plots, coloured bar by bar the same way; a colour see-through of its own
    (<code>#rrggbbaa</code>) keeps its alpha, times the fill's <code>opacity</code>. A fill's
    <code>gradient: {'{'} top, bottom, topColor, bottomColor {'}'}</code> names four output fields, and the stretch that
    ends on a bar with all four is shaded from one colour to another, up and down: the palette's colour at
    <code>topColor</code> at the value under <code>top</code>, the one at <code>bottomColor</code> at the value under
    <code>bottom</code>. A bar without them is shaded plain.</li>
  <li><strong>Inputs</strong> say how each input in <code>defaultConfig</code> is edited: <code>kind</code>,
    <code>label</code>, <code>min</code>, <code>max</code>, <code>step</code>, and a choice's <code>options</code>, plain or
    with a label for each (<code>{'{ value, label }'}</code>). <code>{'{ source: true }'}</code> lets it run on another
    price or another indicator's line.</li>
  <li><strong>The pane</strong>: <code>scale</code> fixes its bounds or keeps zero in view, <code>levels</code> draws
    reference lines the viewer can edit.</li>
  <li><strong>Past the last bar</strong>: an output's <code>ahead</code> holds its values at the bars after the last
    one, drawn in the empty slots there (a line drawn some bars on).</li>
  <li><strong>What it is told of the chart</strong>: <code>readsInterval</code> and <code>readsSymbol</code> have it
    computed again when the chart's interval (<code>config.interval</code>) or its symbol
    (<code>config.symbol</code>: its ticker, smallest step, currency…) changes. <code>readsChartColors</code> does it
    when the theme changes the chart's colours (<code>config.chartColors</code>: its background and its text), and
    <code>readsVisibleRange</code> a moment after the view stops moving (<code>config.visibleRange</code>: the times of
    the first and the last bar in view), only for the indicators that say so.</li>
  <li><strong>Its look</strong>: <code>defaultStyle</code>, a style or one for each theme (below).</li>
  <li><strong>Shapes of its own</strong>: an output's <code>drawings</code> are labels, lines, boxes and tables it draws over
    its plots, at a bar (by its place among the chart's bars, past the last one too) and a value on its scale:
    <code>{'{'} kind: 'label', at, text, position, color {'}'}</code>, <code>{'{'} kind: 'line', from, to, extend {'}'}</code>,
    <code>{'{'} kind: 'box', from, to, fill, text {'}'}</code>,
    <code>{'{'} kind: 'polyline', points, curved, closed, fill {'}'}</code> through many points, and
    <code>{'{'} kind: 'lineFill', lines, color {'}'}</code> for the space between two lines. A table,
    <code>{'{'} kind: 'table', position: 'top-right', columns, rows, cells {'}'}</code>, stands in a place of the pane
    over the bars, clear of the legend and of other indicators' tables. On the price pane a label keeps clear of the
    legend too: behind it, the label goes to the point's other side, else beside it. With the point itself behind the
    legend, the label goes under the legend at the point's bar, with no pointer: there its height is not its value.
    A label's and a cell's text takes <code>font: 'monospace'</code>, <code>bold</code> and <code>italic</code>, a
    box's <code>textFont</code>, <code>textBold</code> and <code>textItalic</code>, and a box with
    <code>textWrap: true</code> breaks its text into lines no wider than itself. They are not the viewer's drawings: nothing picks,
    moves or saves them, and they show and hide with the indicator.</li>
  <li><strong>Moments to be told of</strong>: <code>alertConditions</code> names output fields that are 1 on the bars
    a condition holds (a cross, a signal) and 0 on the others, each with a <code>title</code> and a
    <code>message</code>. The widget's alert form lists each as <em>name: title</em>, asks nothing more of it, and the
    alert fires as the condition turns true, once. A condition that holds on the forming bar and not when it closes
    still fires: "Only on bar close" looks at closed bars alone. With <code>defineIndicator</code>, return
    <code>true</code> on those bars; an indicator of your own declares <code>plots</code> beside them.</li>
</ul>

<h3>Live ticks: update and revisesBefore</h3>
<p>
  On each tick only the newest bar changes. Without <code>update()</code> the chart runs <code>calculate()</code> over
  the whole history again; with it, the chart hands back your last output (<code>prev</code>) and the first bar that
  changed (<code>from</code>), and you recompute from there. Return <code>null</code> to have <code>calculate()</code> run
  instead; the values must be the ones it would give. <code>canResume</code> and <code>writePoint</code> come with
  <code>IndicatorBase</code>.
</p>
<p>
  Each bar of an indicator like this one is worked out from the bars around it, not from a running state like
  TurningMacd's averages (which would keep its own state, or leave <code>update</code> out):
</p>
<pre><code>{`// A swing high: the bar is higher than the n bars either side of it.
pointAt(data, i, n) {
  if (i < n || i + n >= data.length) return null
  for (let k = 1; k <= n; k++) if (data[i - k].high >= data[i].high || data[i + k].high > data[i].high) return null
  return { high: data[i].high }
}

update(data, config, prev, from) {
  if (!this.canResume(data, prev, from)) return null
  const n = config.params.strength
  // A new bar decides the bar n back: rewrite from there.
  for (let i = Math.max(0, from - n); i < data.length; i++) this.writePoint(prev, data, i, this.pointAt(data, i, n))
  return prev
}

revisesBefore(config) { return config.params.strength }`}</code></pre>
<p>
  <code>from</code> is always the first bar that changed. When a new bar can change bars before it (a swing point,
  a turn, a fractal is decided by the bars after it), <code>update</code> rewrites them itself, and
  <code>revisesBefore(config)</code> says how many, so the indicators that read this one's line are recomputed from
  there too. Leave it out when only bars from <code>from</code> on change.
</p>

<h3>Outputs that come later: connect</h3>
<p>
  An indicator computed somewhere else (in a worker, on a server) cannot answer <code>calculate()</code> at once.
  <code>connect(host)</code> is called once for each chart the plugin is registered with: return what it has from
  <code>calculate()</code> (an empty output at first), send the bars off, and when the answer is in, call
  <code>host.recompute(config)</code> with the instance's config. The chart then runs <code>calculate()</code> again,
  which now returns the answer, recomputes the indicators that read it, and draws. A config that chart does not hold is
  passed over, so calling every host is safe. A function <code>connect</code> returns is called when the chart lets the
  plugin go, and <code>release(config)</code>, when there is one, when an instance is removed or its chart destroyed.
</p>
<pre><code>{`connect(host) {
  this.hosts.add(host)
  return () => this.hosts.delete(host)
}

calculate(data, config) {
  // The bars are the same array as ticks come: tell them apart by their length and last close.
  const asked = data.length + ':' + data.at(-1)?.close
  const entry = this.entries.get(config)
  if (entry?.asked === asked) return entry.output
  // Asked once for these bars; what was drawn stays till the answer comes.
  const next = { asked, output: entry?.output ?? { values: new Map(), series: data.map(() => null) } }
  this.entries.set(config, next)
  this.ask(data, config).then((output) => {
    if (this.entries.get(config) !== next) return
    next.output = output
    for (const host of this.hosts) host.recompute(config)
  })
  return next.output
}

release(config) {
  this.entries.delete(config)
}`}</code></pre>
<p>
  A picture drawn with no page (<code>renderPriceChart</code>) draws what <code>calculate()</code> returns at once; it
  does not wait for an output that comes later.
</p>
<p>
  <code>@tradecanvas/script</code> runs a script this way in a worker (<code>scriptWorkerIndicator</code>).
</p>

<h3>Drawing it</h3>
<p>
  <code>IndicatorBase</code>'s <code>render()</code> draws the <code>plots</code> and <code>fills</code> on the pane's
  scale, so most indicators have no drawing code. To draw more, override it and call it first. The fifth argument
  holds the theme the chart draws with, for colours and a font the style doesn't give: <code>theme.candleUp</code>,
  <code>theme.candleDown</code>, <code>theme.text</code>, <code>theme.font</code>.
</p>
<pre><code>{`render(ctx, output, viewport, style, context) {
  super.render(ctx, output, viewport, style, context)
  ctx.fillStyle = context.theme.text
  // barIndexToX(i, viewport) and priceToY(value, viewport) place it where the chart draws
}`}</code></pre>

<h3>Colours that follow the theme</h3>
<p>
  <code>defaultStyle</code> on the descriptor is the look an indicator starts with: a style, or a function of the
  theme that gives one for each. An instance on it follows <code>chart.setTheme()</code>; a colour someone picks for
  it stays. It sits under the viewer's saved default (<code>chart.setIndicatorDefaults()</code>, the widget's
  <em>Save as default</em>), so your app's colours never take the viewer's place. A saved layout leaves out what
  the theme gives, and opened in another theme it takes that theme's colours.
</p>

<h3>Registering it before a layout is read</h3>
<p>
  A saved layout names indicators by id, and one that isn't registered when the layout is read is left out. Give a
  <code>ChartWidget</code> your indicators in <code>plugins</code>: they are registered before it restores a layout
  (<code>persistLayouts</code>), a template or a shared view. On a <code>Chart</code>, pass <code>plugins</code> to the
  constructor, or register before <code>loadState()</code>.
</p>
<pre><code>{`new ChartWidget(host, { symbol, adapter, persistLayouts: true, plugins: [{ kind: 'indicator', plugin: new TurningMacd() }] })

const chart = new Chart(host, { plugins: [{ kind: 'indicator', plugin: new TurningMacd() }] })
chart.addIndicator('turning-macd', { fast: 8 })`}</code></pre>

<h3>What the chart reads off it</h3>
<ul>
  <li><strong>The legend</strong> names it by <code>shortName</code> and the inputs that differ from
    <code>defaultConfig</code> (a choice by its label), and shows the value of each plot but markers, in its colour.</li>
  <li><strong>The price axis</strong> tags the latest value of those plots.</li>
  <li><strong>The CSV export</strong> has a column for each of them, named by the legend's name and, when there is
    more than one, the plot's <code>title</code>.</li>
  <li><strong>The settings dialog</strong> edits the inputs, lists each plot with its colour, whether it shows, and a
    dash for a line or a step, and edits the levels.</li>
  <li><strong>The Indicators dialog</strong> lists it by <code>name</code> under its <code>category</code>: a kind
    (<code>'oscillators'</code>, <code>'volume'</code>…) or a group of your own, <code>{`{ id: 'my-app', label: 'My App' }`}</code>,
    which puts your app's indicators together under its name, before the built-in kinds (several groups in the
    order their first indicators are registered). Search finds them by that name too.</li>
  <li><strong>Another indicator</strong> can read its lines (the same plots) as its source.</li>
</ul>
<p>
  Coding agents get the same guide, with code type-checked against the published packages, from the MCP server's
  <code>custom_indicator</code> tool and the skill's
  <a href="https://github.com/bonguynvan/tradecanvas/blob/main/skills/tradecanvas/references/recipes.md#a-custom-indicator">custom indicator recipe</a>.
</p>

<h2>Custom drawing tool</h2>
<p>
  Extend <code>DrawingBase</code> for its helpers (anchors to pixels, line
  styles, handles), describe the tool, and register it. Settings listed in
  <code>descriptor.options</code> show up in the widget's settings dialog and
  are saved with the drawing.
</p>
<pre><code>{`import { DrawingBase, registerPlugin } from '@tradecanvas/chart'

class TargetLine extends DrawingBase {
  descriptor = {
    type: 'targetLine', name: 'Target Line', requiredAnchors: 1,
    options: { label: { kind: 'text', label: 'Label', default: 'Target' } },
  }
  render(ctx, state, viewport, selected) { /* at this.anchorToPixel(state.anchors[0], viewport) */ }
  hitTest(point, state, viewport, tolerance) { /* is the pointer on it? */ return false }
  // optional: the prices of its lines, so an alert can follow them
  priceAt(state) { return [state.anchors[0].price] }
}

registerPlugin({ kind: 'drawing', plugin: new TargetLine() })
chart.setDrawingTool('targetLine')`}</code></pre>
<p>
  The tool's name works wherever the chart takes one (<code>setDrawingTool</code>, <code>addDrawing</code>…) in TypeScript too:
  <code>DrawingToolType</code> takes any name and still completes the built-in ones, which <code>BuiltInDrawingToolType</code> lists.
</p>
<p>
  The descriptor can also say how the tool is drawn (<code>creation</code>:
  <code>'clicks'</code>, <code>'freehand'</code> or <code>'path'</code>, with
  <code>maxAnchors</code>) and whether the dialog offers a fill
  (<code>fill</code>) or text (<code>text</code>). A tool can move handles that
  are not anchors with <code>moveHandle()</code>. One that fills an area tells its
  lines from its fill with <code>hitTestOutline()</code>, asked as
  <code>hitTest()</code> is and true on the lines alone: a mouse's press inside the
  fill then goes on to the chart. One that draws its handles its own way draws them in
  <code>renderHandles()</code> too, for the drawing under the pointer. One that keeps by its points
  says how far it draws with <code>area()</code> (<code>return this.areaBy(this.anchorPixels(state, viewport), state)</code>,
  with <code>true</code> as a third argument when it writes labels beside them): off the plot it is then skipped, not
  drawn and not looked for under the pointer. Without it a tool is always drawn. A tool that extends a built-in
  one and draws further than it gives an <code>area()</code> of its own. It receives the chart's bars
  through <code>setDataGetter(getter, revision)</code> when it draws from them.
  <code>revision()</code> moves when a bar was corrected in the same array
  (<code>updateBar</code>): a tool that keeps what it computed from the bars
  computes it again then.
</p>

<h2>Custom chart type</h2>
<p>A <code>ChartTypePlugin</code> supplies a renderer and an optional data transform; switch to it like a built-in:</p>
<pre><code>{`registerPlugin({
  kind: 'chartType',
  plugin: {
    descriptor: { type: 'my-bricks', name: 'My Bricks' },
    createRenderer: () => new MyBrickRenderer(),
    transform: (raw) => toBricks(raw),   // optional
  },
})

chart.setChartType('my-bricks')`}</code></pre>

<h2>Custom overlay</h2>
<p>An <code>OverlayPlugin</code> draws each frame on the layer you choose, receiving the live viewport, data, and theme:</p>
<pre><code>{`import { overlayScale, registerPlugin } from '@tradecanvas/chart'

registerPlugin({
  kind: 'overlay',
  plugin: {
    descriptor: { id: 'high-marks', name: 'High marks', layer: 'main' },
    render(ctx, context) {
      const s = overlayScale(context)
      ctx.fillStyle = '#f2a93b'
      for (let i = s.visible.from; i <= s.visible.to; i++) {
        const bar = context.data[i]
        ctx.fillRect(s.indexToX(i) - s.barWidth / 2, s.priceToY(bar.high) - 1, s.barWidth, 2)
      }
    },
  },
})`}</code></pre>
<p>
  <code>overlayScale(context)</code> places things where the chart draws them: <code>timeToX</code> / <code>xToTime</code>
  by bar time (between bars and past the newest, in proportion), <code>indexToX</code> / <code>xToIndex</code>,
  <code>priceToY</code> / <code>yToPrice</code> (on a log or inverted scale too), <code>barWidth</code>, and
  <code>visible</code>, the bars on screen. For rows on the price grid, <code>chart.getPriceStep()</code> is the
  symbol's smallest step (<code>minTick</code>), a fraction's unit, or one unit of the decimals prices show.
  Chart-type renderers get the viewport alone, and indicators the viewport and the theme: <code>priceToY</code>, <code>barIndexToX</code>,
  <code>timeToX</code> and their inverses are exported for them. The bars are those on screen: on a Renko or
  Kagi chart, its bricks (<code>chart.isTimeAligned()</code> says when they are the feed's bars).
  To write a price as the axis does, the viewport carries the chart's own price format when it has one
  (<code>formatPrice</code>), its <code>numberLocale</code>, and the market's or the symbol's decimals when one sets
  them (<code>pricePrecision</code>); indicator panes leave the format and the decimals unset.
</p>
<p>
  An overlay with settings of its own (a display mode, a switch) can show a change at once, even when no
  tick is coming to redraw the chart: set <code>enabled: false</code> on the plugin to hide it while it stays
  registered, and call <code>chart.requestRender()</code> after changing either. Requests before the next
  frame make one frame.
</p>

<p>See the <a href={href('/docs/api')}>API reference</a> for the full plugin type signatures.</p>
