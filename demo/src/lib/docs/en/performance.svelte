<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Performance — TradeCanvas docs</title>
  <meta name="description" content="How TradeCanvas stays fast: two-canvas rendering, visible-range work, incremental indicators, cheap full loads, LTTB downsampling — with benchmark numbers." />
</svelte:head>

<h1>Performance</h1>
<p>
  A two-canvas Canvas2D pipeline repaints only what changed, and every per-frame step
  is bounded by what is on screen, not by how much history is loaded. The numbers below come from
  <code>pnpm bench</code> (single core) and from profiling the live widget; the
  <a href={href('/') + '#lab-title'}>Feature Lab</a> times real switches as you click.
</p>

<h2>Frames: flat from 500 to 100,000 bars</h2>
<ul>
  <li><strong>Two canvases</strong> — a scene canvas (grid, series, indicators, chart objects, axes) and a thin top canvas for the crosshair, legend and other pointer-tied visuals. A hover repaints only the top canvas (~0.2 ms), and the browser composites two surfaces, not four.</li>
  <li><strong>Visible-range rendering</strong> — every renderer, the auto-scale and the indicator price range walk only the bars in view.</li>
  <li><strong>No per-frame garbage</strong> — viewport snapshots are cached between changes; number and date formatters are reused instead of rebuilt per label.</li>
  <li><strong>Auto-sized price axis</strong> — fitting the axis to its longest label costs ~0.05 ms and only relayouts when the width really changes.</li>
</ul>

<h2>Live ticks: incremental indicators</h2>
<p>
  A tick only moves the forming bar, so an indicator with its own <code>update()</code> recomputes just that bar: ATR, Bollinger Bands, Chande Kroll Stop, DEMA, EMA, Envelope, KAMA, MACD, MA Cross, McGinley Dynamic, OBV, RSI, SMA, SMMA, Stochastic, Ulcer Index, Volume Oscillator, VWMA, WMA. Another 31 are built on <code>PointwiseIndicator</code> and resume from the last bar the same way. Another 33 are made of a fixed number of bars before a bar (a highest high, a sum, a simple or weighted average: Donchian Channel, CCI, Williams %R, Aroon, Hull MA, Know Sure Thing, the moving-average sets and ribbons, and others) and compute only the end of the series on a tick: on 100,000 bars, 0.002 to 0.025 ms where every bar again took 2 to 35 ms. Another 20 carry a total or an average from each bar to the next (Accumulation/Distribution, Anchored and Session VWAP, Keltner Channel, Parabolic SAR, Supertrend, Triple EMA, TRIX, True Strength Index, Volume Delta and others): each keeps its state as it was before the last bar and takes that bar again on a tick, to the same last digit. So do another 21 that carry a smoothed average or the last values of a line (ADX, Alligator, Connors RSI, Fisher Transform, Guppy, Klinger, Schaff Trend Cycle, Stochastic RSI and others), and Ichimoku Cloud computes the end of the series alone: 0.001 to 0.005 ms a tick on 100,000 bars where every bar again took 1 to 40 ms. ZigZag takes the last bar again from the swing as it was before it, and Volume Profile adds it to the rows of the bars before, unless the tick moves the highest or the lowest price, which the rows are cut between. An indicator that reads another indicator’s line resumes too. When the bars an indicator remembers no longer match, it recalculates in full. BB + EMA + RSI + MACD:
</p>
<table>
  <thead><tr><th>History</th><th>Full recalculation</th><th>Incremental <code>update()</code></th></tr></thead>
  <tbody>
    <tr><td>20,000 bars</td><td>~5 ms</td><td>~0.0005 ms</td></tr>
    <tr><td>100,000 bars</td><td>~27 ms</td><td>~0.001 ms</td></tr>
  </tbody>
</table>
<p>
  Custom indicators can opt in too — see <a href={href('/docs/plugins')}>Plugins → fast live updates</a>.
</p>

<h2>Switching symbol or timeframe</h2>
<ul>
  <li><strong>Cheap full loads</strong> — indicator values live in an <code>IndicatorValueMap</code> (array-backed, ~3× cheaper to build than a timestamp-keyed <code>Map</code>), and <code>setData</code> reuses already-valid bars instead of copying them.</li>
  <li><strong>Loading only when it is slow</strong> — the previous chart stays up; a veil appears only if a switch outlasts 200 ms, so a normal ~130 ms network switch never flashes.</li>
  <li><strong>No stale data</strong> — superseded history requests are dropped and old sockets detached, so the last click always wins.</li>
  <li><strong>Local resampling</strong> — static data switches timeframe without refetching; slow resamples paint the veil before the main thread gets busy.</li>
</ul>

<h2>LTTB downsampling</h2>
<p>
  Line and area charts downsample the visible range to ~2 points per pixel with
  <strong>Largest-Triangle-Three-Buckets</strong> when there are far more bars than pixels — the line
  stays visually identical while drawing dozens of times fewer points. A no-op at normal zoom. The
  algorithm is exported for your own use:
</p>
<pre><code>{`import { lttbDownsample } from '@tradecanvas/chart'

// indices preserving the shape of a 100k series, reduced to 1600 points
const idx = lttbDownsample(series.length, 1600, (i) => series[i].close)`}</code></pre>
<table>
  <thead><tr><th>Visible points → 1600</th><th>Time / frame</th><th>Throughput</th></tr></thead>
  <tbody>
    <tr><td>10,000</td><td>~0.025 ms</td><td>39,600 / s</td></tr>
    <tr><td>100,000</td><td>~0.32 ms</td><td>3,100 / s</td></tr>
    <tr><td>1,000,000</td><td>~2.6 ms</td><td>380 / s</td></tr>
  </tbody>
</table>

<h2>Indicators zoomed out</h2>
<p>
  Below a pixel per bar, indicator lines, bands and histograms draw one span per pixel column: the column's lowest to highest point, joined to the column before, as wide as the line. It looks much the same as a stroke through thousands of points for a fraction of the raster work. Zoomed out on 200,000 bars with Bollinger Bands, EMA, RSI and MACD, a frame went from about 54 ms to about 21 ms on integrated graphics. <code>node scripts/bench-render.mjs</code> runs these numbers on your own machine.
</p>

<h2>WebGL renderer (preview)</h2>
<p>
  <code>renderer: 'webgl'</code> draws the plot and indicator panes with WebGL 2, on a canvas under the 2D scene: the grid, sessions, candles and volume directly, and the Canvas 2D drawing of indicators, compare lines and most chart types recorded as GPU strokes, fills and rectangles, antialiased at their edges as Canvas 2D is. The depth heatmap and the volume and market profiles are recorded the same way, under the bars; a market profile showing its stats readout or letters stays with Canvas 2D. Text, drawings, orders, axes and the crosshair stay on Canvas 2D, as does anything the GPU wouldn't draw the same (left to Canvas 2D in order, so the stacking doesn't change); custom indicator plugins come along without changes. Candles land on the same device pixels as with Canvas 2D; lines and fills differ only on a few antialiased edge pixels. The WebGL code is a chunk of its own (about 17 KB gzipped), loaded on first use; where WebGL 2 is missing, or its context is lost, the chart carries on with Canvas 2D. If the context comes back, WebGL does too. At most 8 charts on a page draw with WebGL at once (<code>setMaxWebGLCharts</code>), as Chrome and Safari keep only about 16 WebGL contexts a page and drop the oldest past that; a chart past the limit draws with Canvas 2D until one is let go. Checked in Chrome, Firefox and WebKit.
</p>
<pre><code>{`const chart = new Chart(el, { renderer: 'webgl' })

chart.on('rendererChange', (e) => console.log(e.payload))
// { renderer: 'webgl', reason?: 'contextRestored' }, or { renderer: 'canvas', reason: 'unsupported' | 'contextLost' | 'limit' }

await chart.setRenderer('canvas')   // resolves to what draws now

setMaxWebGLCharts(4)   // from '@tradecanvas/chart': at most 4 charts on the page draw with WebGL (8 by default)`}</code></pre>
<p>Frame time while panning, on integrated graphics (Intel UHD; 16.7 ms is 60 fps):</p>
<table>
  <thead><tr><th>Chart</th><th>Pixel ratio</th><th>Canvas 2D</th><th>WebGL</th></tr></thead>
  <tbody>
    <tr><td>1600×900, 500 candles + 4 indicators</td><td>2</td><td>27.4 ms</td><td>19.6 ms</td></tr>
    <tr><td>1600×900, zoomed out on 200,000 bars + 4 indicators</td><td>2</td><td>34.5 ms</td><td>20.2 ms</td></tr>
    <tr><td>1600×900, zoomed out on 1,000,000 bars + 4 indicators</td><td>2</td><td>34.5 ms</td><td>16.7 ms</td></tr>
    <tr><td>1600×900, depth heatmap, 240 snapshots × 80 levels</td><td>2</td><td>25.5 ms</td><td>16.8 ms</td></tr>
    <tr><td>Six charts, 500 candles and two indicators each</td><td>2</td><td>23.5 ms</td><td>17.2 ms</td></tr>
    <tr><td>2560×1400, 2,000 candles + 4 indicators</td><td>1</td><td>41.6 ms</td><td>17.7 ms</td></tr>
    <tr><td>2560×1400, 2,000 candles + 4 indicators</td><td>1.5</td><td>70.8 ms</td><td>17.6 ms</td></tr>
    <tr><td>2560×1400, 2,000 candles + 4 indicators</td><td>2</td><td>114.5 ms</td><td>29.1 ms</td></tr>
    <tr><td>2560×1400, 2,000 candles</td><td>2</td><td>33.1 ms</td><td>20.9 ms</td></tr>
  </tbody>
</table>
<p>
  Most WebGL frames above land on 16.7 ms; the averages carry a few longer ones. At a pixel ratio of 2 on a 2560×1400 chart, the browser's compositing of the full-size layers alone takes about 23 ms on this GPU. <code>node scripts/bench-render.mjs --renderer=webgl</code> runs these numbers on your own machine.
</p>
<p>
  A bar never gets narrower than a quarter of a CSS pixel, so “zoomed out on 1,000,000 bars” shows about four bars per pixel (about 6,400 bars on a 1600 px chart); the scene pans through the rest of the million.
</p>

<h2 id="mobile">Phones and apps</h2>
<p>
  A phone has a 3x screen, a slower CPU and a battery. The chart draws at a pixel ratio of 2 at most (<code>maxPixelRatio</code>): 56% fewer pixels than 3x, for lines barely softer. It stops drawing while it is off screen or the page is hidden (<code>pauseWhenHidden</code>), and an app embedding it in a WebView pauses it with <code>suspend()</code>. A live feed sending ticks faster than frames recalculates indicators once a frame, before anything reads them. When the page comes back or the network does, a stream silent too long reconnects at once instead of waiting for its heartbeat; a destroyed chart gives its canvas memory back at once.
</p>
<pre><code>{`new Chart(host, {
  maxPixelRatio: 2,       // the default; Infinity draws at the screen's own
  pauseWhenHidden: true,  // the default: no frames off screen or on a hidden page
})
chart.suspend()   // your app went to the background (a WebView): stop drawing
chart.resume()    // back: one frame draws what changed`}</code></pre>
<p>Measured on a phone screen (390 × 844 at 3x, the CPU slowed 4x, an integrated GPU), one chart with four indicators:</p>
<table>
  <thead><tr><th></th><th>Before</th><th>Now</th></tr></thead>
  <tbody>
    <tr><td>Draw the scene, 300 bars</td><td>34 ms</td><td>25 ms</td></tr>
    <tr><td>Live, 2 ticks a frame</td><td>18.5 ms</td><td>11–13 ms</td></tr>
    <tr><td>Canvas memory</td><td>17.1 MB</td><td>7.6 MB</td></tr>
  </tbody>
</table>
<p>
  The widget on a touch screen: inputs at 16 px so the page doesn’t zoom when one takes focus, sheets above the on-screen keyboard, heights in dynamic viewport units. To measure on your machine: <code>node scripts/bench-render.mjs --mobile</code>.
</p>

<h2 id="soak">Ten minutes on a busy feed</h2>
<p>
  A live desk left running: the full widget on 1,000,000 one-second bars, drawn with WebGL, four indicators, a position with its stop and target, working orders that are filled, placed again and moved, the bid and ask, a depth heatmap, and a feed of 30,000 trades a second from a worker standing in for the socket. Every trade reaches the chart as a tick. Every 30 seconds the soak collects garbage and reads what is still held.
</p>
<table>
  <thead><tr><th>What was read</th><th>At 1 minute</th><th>At 10 minutes</th></tr></thead>
  <tbody>
    <tr><td>JS heap after a collection</td><td>418.0 MB</td><td>418.3 MB</td></tr>
    <tr><td>DOM nodes</td><td>1,220</td><td>1,220</td></tr>
    <tr><td>Event listeners</td><td>364</td><td>364</td></tr>
    <tr><td>Trades taken in, a second</td><td>30,027</td><td>29,998</td></tr>
    <tr><td>Frames a second</td><td>56.7</td><td>56.4</td></tr>
    <tr><td>p95 frame</td><td>18.2 ms</td><td>18.2 ms</td></tr>
    <tr><td>Main-thread tasks over 50 ms</td><td>0</td><td>0</td></tr>
  </tbody>
</table>
<p>
  The heap grew 0.3 MB in nine minutes: the 600 new bars and their indicator values. Taking the trades in costs about 1% of the main thread; most of a frame is drawing. In 1.68.0 the same desk drew about 29 frames a second with a 50 ms task every second: the time axis looked at every bar's time on each frame, the day lines went over the whole history for each new bar, and the heatmap sorted each snapshot's prices on every frame. Headless Chrome on an Intel UHD 770. To run it on your machine:
</p>
<pre><code>{`pnpm build
pnpm soak                          # 10 minutes, 30,000 trades/s, 1,000,000 bars, WebGL
pnpm soak --minutes=30 --rate=50000 --renderer=canvas`}</code></pre>

<h2 id="download">What a page downloads</h2>
<p>
  <code>new ChartWidget()</code> brings in 457 kB of JavaScript gzipped (1.69 MB before compression), its English and Vietnamese strings and its stylesheet included. The dialogs and panels a page has no need of as it loads (the indicators dialog, the command palette, the symbol search, the chart settings, an indicator's and a drawing's settings, Go to, the shortcut sheet, the dock's alerts, objects, symbol info, tape and depth ladder, the order ticket and the account panel) are 59 kB more. They load the first time one opens, or once the page is idle after the widget is up, whichever comes first; <code>ChartWidget.preload()</code> loads them at once, for a page that opens one from code as it starts. The indicator worker (<code>indicatorWorker: 'auto'</code>) is 36 kB more, loaded the first time a chart sends it work, never with <code>'off'</code>. A bundler puts them in files of their own; served straight from the package, they sit in its <code>dist</code> folder beside the entries, so copy the whole folder. <code>@tradecanvas/core</code> keeps a file for each of its modules there, so that a bundler can leave out what a page never uses: without one, a page asks for all of them. <code>pnpm size</code>, after <code>pnpm build</code>, prints these numbers for each entry.
</p>

<h2 id="worker">The main thread</h2>
<p>
  Indicators are computed on the main thread by default. With <code>indicatorWorker: 'auto'</code>, computing them in full (on <code>setData</code>, a new symbol or interval, a new indicator or new parameters) over 50,000 bars or more goes to a Web Worker the package ships. Its code is inlined in a chunk that loads the first time it is needed and starts from a Blob URL, so there is nothing to serve, and one worker serves every chart on the page. The bars go to it as columns of numbers and the results come back the same way, made into points again a slice of bars at a time, so the page keeps drawing and answering input. Live ticks stay incremental on the main thread.
</p>
<pre><code>{`new Chart(el, { indicatorWorker: 'auto' })
new ChartWidget(el, { chartOptions: { indicatorWorker: 'auto' } })`}</code></pre>
<p>
  Until a result arrives the chart keeps drawing the previous output: after a new symbol or interval, the previous series' lines; for an indicator just added, nothing. Reading values, with <code>getIndicatorOutput</code> or an export, first computes on the main thread whatever is still in the worker, so a read is never out of date, and an alert on a line still in the worker is checked when it lands; <code>getIndicatorOutput(id, {'{'} drawn: true {'}'})</code> returns what is drawn without waiting. Indicators that read another indicator's line or another symbol, and your own (<code>registerIndicator</code>), are computed on the main thread, as is everything where workers can't run: a server, jsdom, or a Content Security Policy that refuses <code>blob:</code> workers.
</p>
<table>
  <thead><tr><th>setData, then EMA, RSI, MACD and Bollinger Bands</th><th>200,000 bars, off</th><th>auto</th><th>1,000,000 bars, off</th><th>auto</th></tr></thead>
  <tbody>
    <tr><td>Main thread held by the calls</td><td>74 ms</td><td>21 ms</td><td>269 ms</td><td>43 ms</td></tr>
    <tr><td>Tasks over 50 ms</td><td>1</td><td>0</td><td>1</td><td>0</td></tr>
    <tr><td>Longest time between frames</td><td>50 ms</td><td>33 ms</td><td>250 ms</td><td>33 ms</td></tr>
    <tr><td>Every line drawn after</td><td>74 ms</td><td>243 ms</td><td>269 ms</td><td>1,025 ms</td></tr>
  </tbody>
</table>
<p>
  The worker saves no work: making its results into points again costs the main thread about what computing them does. It splits that work into slices a frame can afford, at the price of the lines coming later, which is why it starts at 50,000 bars. Headless Chrome on a desktop, the median of three runs; <code>pnpm bench</code> times both halves in Node (<code>recompute.bench.ts</code>).
</p>
