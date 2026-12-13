<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>脚本 — TradeCanvas 文档</title>
  <meta name="description" content="用 @tradecanvas/script 逐根K线编写指标：保留的状态、过去的值、流式的 ta 计算、颜色、绘图、提醒和更高周期，实时K线在每个 tick 重新运行。" />
</svelte:head>

<h1>脚本</h1>
<p>
  <code>@tradecanvas/script</code> 按交易者看图的方式编写指标：一次一根K线。
  脚本在K线之间保留数值、读回自己过去的值、运行一次接收一根K线的 <code>ta</code> 计算，
  并在每个 tick 重新运行实时K线。它最终是一个普通的指标，因此绘制、定坐标、保存和提醒都与内置指标一样。
</p>
<p class="note">
  与图表一起安装：<code>npm install @tradecanvas/script @tradecanvas/chart</code>。在 1.0 之前，它的 API 在次版本之间仍可能变化。
  对于一次性在整个序列上计算的指标，请编写<a href={href('/docs/plugins')}>插件</a>。
</p>

<h2>第一个脚本</h2>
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
  输入就是指标的设置：组件的设置对话框会显示它们，
  <code>addIndicator</code> 按名称接收它们。
</p>

<h2>脚本如何运行</h2>
<ul>
  <li>
    <strong><code>setup</code> 只运行一次。</strong>它声明各条线、标记、填充和水平线，创建
    <code>ta</code> 计算和保留的状态，并返回每根K线要运行的函数。
  </li>
  <li>
    <strong>每个 <code>ta</code> 计算都有自己的状态：</strong>调用两次 <code>ta.ema(9)</code> 就是两条
    均线。请在 <code>setup</code> 中创建它们，不要在K线上创建，并且每根K线都要喂给每一个：只在部分K线上喂入的计算，
    只会对那些K线求平均。它们的数值与图表内置指标的数值一致。
  </li>
  <li>
    <strong>已收盘的K线只运行一次；最后一根K线保持实时。</strong>一个 tick 从前一根K线留下的状态重新运行它，
    所以一个 tick 的开销是一根K线，而不是整个序列。新K线到来时，实时K线会作为已收盘的K线再运行一次，
    因此实时数据流的结果与加载这些K线相同。
  </li>
  <li>
    <strong>把数值保存在 <code>state</code> 中。</strong>脚本通过 <code>state.var</code>、
    <code>state.array</code> 和 <code>state.series</code> 保留的内容，以及 <code>ta</code> 计算，会在K线重新运行之前被恢复。
    <code>setup</code> 中普通的 <code>let</code> 不会，因此重新运行的K线会把数值重复计入其中。
  </li>
  <li>
    <strong>某根K线抛出异常时，脚本就停在那里。</strong>输出的 <code>meta.errors</code> 说明是哪根
    K线以及原因。实时K线上的 tick 会重新运行它；该K线收盘后，脚本会一直停止，直到
    K线被重新加载。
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

<h2>ta 计算函数</h2>
<p>每个函数在 <code>setup</code> 中用其参数创建，然后每根 bar 传入一个值。</p>
<ul>
  <li><strong>均线:</strong> <code>sma</code>, <code>ema</code>, <code>rma</code>, <code>wma</code>, <code>vwma</code> (值, 成交量), <code>hma</code>, <code>alma(period, offset, sigma)</code>, <code>swma</code> (四个值，权重 1, 2, 2, 1), <code>linreg(period, offset)</code>.</li>
  <li><strong>窗口内:</strong> <code>sum</code>, <code>stdev</code>, <code>variance</code>, <code>dev</code> (与均值的平均距离), <code>median</code>, <code>percentileNearestRank(period, percentage)</code>, <code>percentileLinearInterpolation(period, percentage)</code>, <code>percentrank</code> (之前的 bar 中小于或等于当前值的比例), <code>correlation</code> (两个值), <code>highest</code>, <code>lowest</code>, <code>highestbars</code> 和 <code>lowestbars</code> (极值在多少根 bar 之前，0 或负数).</li>
  <li><strong>累计:</strong> <code>cum</code> (至今的总和), <code>change</code>, <code>mom</code>, <code>roc</code>, <code>barssince</code>, <code>valuewhen</code>.</li>
  <li><strong>振荡指标:</strong> <code>rsi</code>, <code>macd</code>, <code>bb</code>, <code>stoch</code> (值, high, low：原始 %K), <code>mfi</code> (值, 成交量).</li>
  <li><strong>基于 K 线:</strong> <code>tr</code>, <code>atr</code>, <code>supertrend</code>, <code>sar(start, increment, max)</code>, <code>obv</code> (close, 成交量).</li>
  <li><strong>事件:</strong> <code>crossover</code>, <code>crossunder</code>, <code>cross</code>, <code>rising(period)</code> 和 <code>falling(period)</code> (高于（或低于）之前的每一根 bar), <code>pivothigh</code>, <code>pivotlow</code>.</li>
</ul>
<p>
  ALMA、<code>linreg</code>、随机指标、MFI、OBV 和 <code>sar</code> 给出与内置指标（ALMA、LSMA、Stochastic、MFI、OBV、Parabolic SAR）相同的值；<code>sar</code> 从第二根 bar 开始，首个趋势由前两个收盘价判断。
  窗口内有缺失值时不给出结果；<code>cum</code> 会跳过缺失值。
  <code>bar.live</code> 在实时 bar（最后一根、每个 tick 都会重新运行的那根）上为 true，收盘后为 false。
</p>
<p>
  在 <code>setup</code> 中，<code>chart.timeZone</code> 是交易所时区（图表未指定时为 <code>'UTC'</code>），<code>chart.interval</code> 是图表周期
  （<code>'5m'</code>，未知时为 null）。在 <code>setup</code> 中读取周期的脚本会在周期变化时重新运行。
  <code>chart.symbol</code> 是关于品种已知的信息，一无所知时为 null（它的 <code>symbol</code>、<code>minTick</code>、<code>currency</code>、<code>exchange</code>…），
  读取它时也是如此；<code>chart.dayStart</code> 是交易日开始于一天中的第几分钟（午夜为 0）。
  <code>chart.colors</code> 是绘制图表所用的颜色，即来自其主题的 <code>{'{'} background, foreground {'}'}</code>
  （未知时为 null）：在 <code>setup</code> 中读取它的脚本会在换了主题时重新运行。
  <code>chart.visibleRange</code> 是视野中第一根和最后一根K线的时间，即 <code>{'{'} from, to {'}'}</code>
  （未知时为 null）：在 <code>setup</code> 中读取它的脚本，会在被添加时以及视图停止移动片刻之后得知它，
  并在那时重新运行，因此一次平移只在结束时运行它一次。
  <code>bar.lastIndex</code> 是现有最后一根K线的位置：对于已加载的K线，是其中最后一根的位置；对于之后到来的K线，
  是它自己的位置；<code>bar.lastTime</code> 则是它的时间。依据它绘制的内容，在K线重新加载之后会画得不一样。
</p>

<h2>不依赖图表运行脚本</h2>
<p>
  <code>ScriptRun</code> 在你自己的K线上运行脚本，可用于测试、worker 或服务器。它的输出为每条线保存一个
  类型化数组。
</p>
<pre><code>{`import { ScriptRun } from '@tradecanvas/script'

const run = new ScriptRun(emaCross, { fast: 12 })
run.load(bars)          // every closed bar
run.tick(liveBar)       // the live bar again, as a tick changes it
run.next(newBar)        // the live bar closed, a new one opened
run.output.plots[0].values`}</code></pre>

<h2>颜色、填充和背景</h2>
<ul>
  <li><code>line.set(value, color)</code> 为某根K线指定它自己的颜色；线条通向该K线的那一段采用这个颜色。</li>
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code> 为两条线之间着色；<code>.set(color)</code> 为某根K线的那一段着色。
    <code>last: 20</code> 只为最后 20 根K线着色，<code>acrossGaps: true</code> 则在其中一条线没有值的K线上继续着色，
    从两条线都有值的最后一根K线直接连到下一根，采用那一根K线的颜色。</li>
  <li><code>bgcolor()</code> 为K线背后的窗格着色，位于K线和水平线之后。</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code> 为线下方直到零的区域着色。</li>
  <li><code>plot(title, {'{'} kind: 'histogram', base: 50 {'}'})</code> 让柱子从 50 而不是从零长出，高于它的向上、低于它的向下，窗格会让 50 保持在视野中；带 <code>base</code> 的面积线则着色到该值为止。</li>
  <li><code>plot(title, {'{'} kind: 'dots', join: true {'}'})</code> 还会画一条穿过各点的线，在没有值的K线处断开。</li>
  <li><code>plot(title, {'{'} trackPrice: true {'}'})</code> 在这条线的最后一个值处画一条横贯窗格的点线，颜色取它在那里的颜色。</li>
  <li><code>plot(title, {'{'} offset: 26 {'}'})</code> 把线画在设置它的K线往后 26 根的位置，也会画到最后一根K线之后（<code>-26</code>：往回；两个方向最多 500 根）。这时它在某根K线上的值就是画在那里的值。<code>last: 20</code> 只画出最后 20 根K线所设置的内容。<code>shape</code> 和 <code>bgcolor</code> 两者都接受。</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code> 在每个标记旁写上文字；<code>shape: 'labelUp'</code> 和 <code>'labelDown'</code> 是把文字装在里面的气泡。<code>.set(true, color)</code> 为某根K线的标记指定它自己的颜色。<code>size: 16</code> 把每个标记画成 16 px 宽（2 到 40），直到查看者自行设定大小；不设置时，标记的宽度取K线所允许的最大值。<code>char: 'B'</code> 把这个字符画成每个标记，代替形状，使用标记的颜色，高 <code>size</code> px（不设置时与图表文字一样高）；它的文字写在字符之外。查看者选了别的形状时，画的就是那个形状。</li>
  <li><code>barcolor()</code> 为K线的蜡烛着色，适用于绘制在价格上的脚本，以及蜡烛图或 OHLC 柱状图。<code>barcolor({'{'} offset: -2 {'}'})</code> 为设置颜色的那根K线往回数第二根的K线着色（最后一根K线之后的位置没有蜡烛，不会被着色），<code>last: 20</code> 则只画出最后 20 根K线所设置的颜色。</li>
  <li><code>candles(title)</code> 绘制脚本自己的蜡烛：在每根K线上调用 <code>.set(open, high, low, close, color)</code>（窗格中的 Heikin-Ashi、价差的蜡烛）。四个值中任何一个不是数字的K线没有蜡烛。它的窗格按最高价和最低价来适配，它的数值是收盘价。它和线一样接受 <code>offset</code> 和 <code>last</code>。</li>
  <li><code>hline(70, {'{'} color: '#ef4444', lineStyle: 'solid', width: 2 {'}'})</code> 以自己的颜色、线型和宽度（1 到 10 px）绘制一条水平线；不指定时它是淡色的虚线，宽一个像素。</li>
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

<h2>标签、线段、方框和表格</h2>
<p>
  在 <code>setup</code> 中调用 <code>drawings()</code> 会得到一个可供绘制的列表。在K线上，<code>label</code>、
  <code>line</code> 和 <code>box</code> 各返回一个句柄，之后可以对它 <code>set()</code> 或 <code>remove()</code>。
  一个点是 <code>{'{'} bar, value {'}'}</code>，其中 <code>bar</code> 是K线的索引。超过某一种类的上限（未设置时为 50，
  最多 500）时，最旧的会被移除。跨K线保留的句柄请放在 <code>state.var</code> 中，这样 tick 会把它恢复。
</p>
<p>
  <code>polyline({'{'} points, curved, closed, fill {'}'})</code> 是一条穿过许多点的线（最多 10,000 个点；
  <code>maxPolylines</code>，最多 100），
  <code>fill(a, b, {'{'} color {'}'})</code> 则沿着两条线段填充它们之间的区域。
  <code>all('label')</code>（或 <code>'line'</code>、<code>'box'</code>、<code>'polyline'</code>、<code>'lineFill'</code>、
  <code>'table'</code>）列出某一种类中仍然保留的图形的句柄，最旧的在前。
  <code>table({'{'} position: 'top-right', columns: 2, rows: 3 {'}'})</code> 是位于窗格某个位置的表格：
  <code>cell(column, row, {'{'} text, color, textColor, size, align, columnSpan {'}'})</code> 设置一个单元格（再次设置时，
  没有提到的内容保持不变），<code>clear()</code> 清空所有单元格。表格会避开图例，价格窗格上的标签也一样：
  它会移到所在点的另一侧，或移到点的旁边，或移到图例下方。
</p>
<p>
  标签和单元格的文字使用图表的字体，除非写明 <code>font: 'monospace'</code>，这时各行的数字上下对齐；写明
  <code>bold</code> 或 <code>italic</code> 时为粗体或斜体。方框的文字也一样，使用 <code>textFont</code>、<code>textBold</code>
  和 <code>textItalic</code>。带有 <code>textWrap: true</code> 的方框会把文字折成不超过自身宽度的若干行，在空格处折行
  （比方框还宽的词在字符处折行），缩放使方框变宽或变窄时会重新折行。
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

<h2>提醒</h2>
<p>
  在 <code>setup</code> 中，<code>alertCondition(title, {'{'} message {'}'})</code> 为一个时刻命名，
  <code>.set(true)</code> 标记该时刻成立的K线。组件的提醒表单以
  <em>名称: 标题</em> 列出它，在其上设置的提醒会在它变为 true 时触发。
</p>
<pre><code>{`setup({ alertCondition }) {
  const cross = ta.crossover()
  const fast = ta.ema(9)
  const slow = ta.ema(21)
  const crossed = alertCondition('Fast crosses up', { message: 'EMA 9 crossed above EMA 21' })
  return (bar) => { crossed.set(cross(fast(bar.close), slow(bar.close))) }
}`}</code></pre>
<p>
  在 <code>setup</code> 中，<code>alert({'{'} title, frequency {'}'})</code> 是脚本自己发出的提醒，每次的文字都由脚本自己给出：
  在K线上调用 <code>.send(message)</code>。它每根K线发送一次，即该K线第一次要求发送时（<code>frequency: 'bar'</code>，未设置时如此），
  或者只在K线收盘时发送（<code>'close'</code>），或者在每个要求发送的 tick 上发送（<code>'all'</code>）。已加载的K线不发送任何提醒：
  提醒属于在它们之后到来的 tick，或在它们之后到来或收盘的K线。不依赖图表的运行在 <code>run.alerts</code> 中给出这些提醒：
  它最近一次 <code>tick</code>、<code>next</code> 或 <code>update</code> 发出的内容，每条都带有它的K线、时间、消息和标题。
</p>
<p>
  在图表上，发出提醒的K线运行完之后，每条提醒都通过 <code>indicatorAlert</code> 事件给出，来自 worker 的也一样，
  <code>ChartWidget</code> 会用一条提示显示它（提醒声音或通知开启时，还会播放声音或发送通知）。图表的 <code>alerts</code>
  功能关闭时、回放期间，以及在K线并非市场原始K线的图表类型（如 Renko）上，图表不给出任何提醒。脚本被重新计算（换了主题、改了输入）时，
  每根K线一次的提醒不会为实时K线发送两次。许多K线同时到来时（重连、回填历史数据），只有最后两根给出它们的提醒；
  图表在其上重新计算脚本的 tick（例如随脚本读取的另一个品种的新K线一起到来的 tick）不发送任何提醒。
  同时给出多条提醒时，提示显示最后一条，前三条会播放声音或发送通知。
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

<h2>日志</h2>
<p>
  <code>setup</code> 中的 <code>log</code> 为编写脚本的人写下日志行：<code>log.info(message)</code>、
  <code>log.warning(message)</code> 和 <code>log.error(message)</code>，可以在K线上调用，也可以在 setup 本身中调用。
  运行按每根K线最后一次运行所写的内容保留它的日志行：实时K线在每个 tick 重新运行，这时写下的内容会取代上一个 tick 写下的内容，
  因此同一行不会每个 tick 多出一条。已加载的K线也会写下它们的日志行，抛出异常的K线会保留它在此之前写下的内容。
  一次运行保留最新的 1,000 行，每行在 4,096 个字符处截断。日志不会被绘制出来。
</p>
<p>
  在 <code>run.logs</code> 中读取它们，每条为 <code>{'{'} bar, time, level, message {'}'}</code>，最旧的在前；
  setup 中写下的行带有 <code>bar: -1</code>（<code>SETUP_BAR</code>），没有时间。在图表上，它们位于指标的输出中，
  与它的错误放在一起，即 <code>meta.logs</code>，来自 worker 的也一样：在图表绘制完成后或某个 tick 之后读取它们，
  并在编写脚本的地方显示出来。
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

<h2>更高周期和其他品种</h2>
<p>
  <code>request.security(interval, setup)</code> 读取同一品种的更高周期，由图表自己的K线合成，
  并按交易所的时钟划分交易日。每根K线读取在它自己之前收盘的最后一根更高周期K线的值，
  该值此后不会再变化；使用
  <code>{'{'} atClose: true {'}'}</code> 时，让它收盘的那根图表K线在自己收盘之后也会读取它。使用
  <code>{'{'} live: true {'}'}</code> 时，它读取正在形成的K线在该K线时刻的值，这会重绘。
  两者都不会读取图表自身K线之后的K线。值可以是一个数字，也可以是元组或对象；在第一个值之前为
  <code>NaN</code>。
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
  周期由一个数量和一个单位组成：<code>'15m'</code>、<code>'1h'</code>、<code>'4h'</code>、<code>'1d'</code>、
  <code>'1w'</code>、<code>'1M'</code>。它必须高于图表的K线周期。
</p>
<p>
  <code>{'{'} symbol: 'ETHUSDT' {'}'}</code> 读取另一个品种：它的K线按应用给出的样子使用，指定了周期时则合成为该周期
  （<code>null</code> 表示按原样使用）。它们按时间与图表的K线对齐：
  图表的一根K线纳入到它结束时已经结束的对方K线（在五分钟图上，一小时的K线要等这一小时结束后才纳入，
  因此没有哪根K线会读到在它之后才出现的内容），并按读取更高周期的方式读取它们
  （在它自己之前收盘的最后一根；使用 <code>atClose</code> 时，是与它一同收盘的那根；使用
  <code>live</code> 时，是正在形成的那根）。对方的一根K线在开始之后经过它自己的一个间隔结束，指定了周期时则
  随它所在的周期收盘；它的K线中有缺口时，读取缺口之前的最后一根K线；时间相同的两根K线，
  以后给出的那根为准。在它的K线尚未到达时，每根K线上的值都是 <code>NaN</code>，
  K线到达后脚本会重新运行。
</p>
<pre><code>{`inputs: { other: { default: 'ETHUSDT' } },
setup({ inputs, plot, request }) {
  const other = request.security(null, () => (bar) => bar.close, { symbol: inputs.other, atClose: true })
  const ratio = plot('Ratio')
  return (bar) => { ratio.set(bar.close / other(bar)) }
}`}</code></pre>
<p>
  图表从脚本的 setup 中得知它在当前输入下读取哪些品种，并通过 <code>symbolSeriesRequest</code> 向应用请求它们的K线，
  与<a href={href('/docs/api#comparing-symbols')}>对比线</a>的做法相同；应用通过
  <code>chart.setSymbolSeries(symbol, bars)</code> 给出它们，并在它们变化时再次给出。<code>ChartWidget</code> 按图表的周期
  从它的数据适配器获取它们。一个脚本最多读取 40 个其他品种。在 worker 中运行时，
  脚本在 worker 运行过它之后才报告它读取的品种，这些K线会随图表的K线一起发给 worker。品种的
  名称来自脚本：把它放进请求之前，请像对待查看者在品种搜索中输入的内容那样对待它。
</p>
<p>
  在脚本运行过程中才指明、而不是在 setup 中指明的品种（输入里键入的一个列表，在每根K线上逐个处理），用
  <code>request.bySymbol(interval, setup, options)</code> 读取：它给出 <code>read(bar, symbol)</code>，
  后者读取该品种的方式与带 <code>{'{'} symbol {'}'}</code> 的 <code>request.security</code> 相同，每个品种都用
  <code>setup</code> 中属于它自己的计算来运行。在之后的K线上才第一次指明的品种，从它自己的第一根K线读起；
  某些K线上没有指明的品种，从它上次停下的地方接着读。脚本指明某个品种之后，图表才请求它
  （此时 <code>run.symbols</code> 和 <code>plugin.symbolsOf(config)</code> 会把它与 setup 中的品种一并列出，合计最多
  40 个），并在它的K线到达时重新运行脚本；图表已经持有的品种则立即读取。空名称
  读出 <code>NaN</code>。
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

<h3 id="lower-intervals">更低周期</h3>
<p>
  <code>request.lower(interval, setup, options)</code> 读取每根K线的内部：在这根K线内开始的更低周期K线
  （15 分钟图上的 <code>'1m'</code>），按时间顺序逐一交给 <code>setup</code> 的计算，
  这些计算在它们自己的一次运行中依次处理这些K线。图表的每根K线得到一个由它们的值组成的列表：在这个例子中最多
  十五个，内部没有更低周期K线的K线得到空列表，还没有这些K线时每根K线都是空列表。日线或更长周期的一根K线
  包含它所在的日、周或月内的那些K线，按交易所的时钟划分。<code>{'{'} symbol {'}'}</code> 读取
  另一个品种的更低周期K线。周期高于图表的周期是一个错误；一个脚本最多读取 8 个更低
  周期。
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
  更低周期的K线和另一个品种的K线一样，由应用提供：图表通过
  <code>intervalSeriesRequest</code>（<code>{'{'} interval, symbol? {'}'}</code>，图表自己的品种不带 symbol）请求它们，
  并在 <code>chart.setIntervalSeries(interval, bars, symbol?)</code> 给出它们时重新运行脚本，再次给出时
  也一样。图表改为显示另一个品种时，它自己品种的那些K线会被丢弃，并重新请求。
</p>
<p>
  实时K线的更低周期K线通过 <code>chart.updateIntervalSeries(interval, bars, symbol?)</code> 到来：仍在
  形成的那根K线及其最新的值，以及它之后的K线，它们会取代从第一根的时间起已持有的那些K线。
  脚本只重新运行图表的实时K线，它的更低周期运行从上次运行过的最后一根更低周期K线接着进行；如果在那一根之前的
  更低周期K线发生了变化，或者实时K线之前的某根图表K线内有更低周期K线发生变化或新到来，就从头
  运行。<code>ChartWidget</code> 从它的数据适配器完成这两件事：
  先获取与图表K线同样久远的K线（最多 100,000 根），然后在图表的实时K线
  变动期间，再次获取实时K线的更低周期K线，最多每 5 秒一次。市场平静时和回放期间不获取任何内容。
</p>
<pre><code>{`chart.on('intervalSeriesRequest', async ({ payload }) => {
  const symbol = payload.symbol ?? chart.getSymbol()
  chart.setIntervalSeries(payload.interval, await adapter.fetchHistory(symbol, payload.interval, 5000), payload.symbol)
})
chart.getRequiredIntervals()   // what to fetch again
// the live bar's minutes, as they form: from the last one given on
chart.updateIntervalSeries('1m', await adapter.fetchHistory(chart.getSymbol(), '1m', 3))`}</code></pre>

<h2>限制</h2>
<p>
  运行会在超出某项限制的那根K线处停止脚本，错误会说明是哪一项（<code>limit: 'loop'</code>、<code>'array'</code>
  或 <code>'time'</code>）。
</p>
<ul>
  <li><strong>循环步数。</strong><code>loop()</code> 在每次循环时调用一次，统计一根K线的步数；超过一百万（<code>loopSteps</code>）时该K线停止，因此永不结束的循环不会卡住图表。<code>loop(n)</code> 计 <code>n</code> 步，用于一次完成的工作（对一个含 <code>n</code> 项的列表排序）。每根K线都读取一个数值窗口的 <code>ta</code> 计算（<code>median</code>、<code>highest</code>、<code>pivothigh</code>、<code>correlation</code>…）按它们读取的数值个数计步。</li>
  <li><strong>窗口。</strong>保留一个数值窗口的 <code>ta</code> 计算（<code>sma</code>、<code>highest</code>、<code>median</code>、<code>valuewhen</code>…）最多保留 5,000 根K线，与 Pine 相同；更长的窗口在创建时就抛出异常，不会先占用内存。不保留窗口的计算（<code>ema</code>、<code>rma</code>、<code>atr</code>）可以取任意长度。</li>
  <li><strong>列表。</strong>一个 <code>state.array</code> 最多保存 100,000 个数（<code>arraySize</code>）。每根K线添加一个数且从不截短的列表，在更长的图表上需要更大的 <code>arraySize</code>，或用 <code>shift()</code> 保持其长度。</li>
  <li><strong>时间。</strong>设置 <code>runMs</code> 后，一次 <code>load</code>、<code>tick</code> 或 <code>next</code> 超过该毫秒数时，就在刚完成的那根K线处停止。</li>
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
  更高周期的运行遵守相同的循环步数和列表大小；它的时间计入脚本的时间。捕获错误后继续执行的脚本同样会被停止。
  永不返回的K线（循环中没有 <code>loop()</code>）无法在页面自身的线程上停止：这需要 worker。
</p>

<h2>在 worker 中运行</h2>
<p>
  脚本可以在 worker 中运行，这样永不返回的K线也不会卡住页面。worker 的模块提供这些脚本，页面通过
  <code>scriptWorkerIndicator</code> 注册每个脚本：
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
  页面先发送一次全部K线，之后每个 tick 发送一根，并绘制 worker 返回的点；在第一次回答之前，指标不绘制任何内容。
  worker 在 <code>timeoutMs</code>（未设置时为 5 秒，包括第一次加载K线）内没有回答某个请求时会被停止：卡住它的脚本会报告此事
  （<code>limit: 'time'</code>），并且只有在输入改变，或K线不是接着卡住它的那些K线延续下去（换了品种或周期）时才重新加载，
  而不是在每个 tick 上；其他脚本在新的 worker 中重新加载。被移除的指标，其运行也随之移除；
  worker 不再运行任何内容时也会被停止。setup 也会在页面上运行一次，以了解脚本绘制什么。
</p>

<h2>由源码生成的脚本</h2>
<p>
  用于编辑器，或你自己的一门语言：页面只发送源码，worker 用你提供的 <code>resolve</code> 把它
  生成脚本。setup 也在那里运行，因此脚本的任何部分都不在页面上运行，
  页面的内容安全策略（Content Security Policy）也就不必允许 <code>eval</code>。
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
    <code>scriptFromWorker</code> 向 worker 询问脚本绘制什么，失败时以
    <code>ScriptSourceError</code> 拒绝：它带有 <code>line</code>，worker 没有在 <code>timeoutMs</code> 内
    回答时还带有 <code>limit: 'time'</code>。
  </li>
  <li>
    <code>chart.replaceIndicator</code> 把它放到之前绘制的那个版本的位置上
    （<a href={href('/docs/plugins')}>插件</a>），在新版本的数值到位之前，仍绘制旧版本。
  </li>
  <li>
    <code>{`scriptFromWorkerNow({ id, source, descriptor, spawn })`}</code> 立即可用，它使用之前保留下来的
    <code>descriptor</code>（<code>plugin.descriptor</code>，纯数据）：在恢复绘制这些脚本的布局之前，
    先用它注册已保存的脚本。不属于脚本的描述符会抛出
    <code>TypeError</code>：这时请再次调用 <code>scriptFromWorker</code>，编译器换成了更新的版本时也一样。
  </li>
  <li>
    <code>errorAtLine(error, line)</code> 说明错误停在源码的哪一行，无论是在
    <code>resolve</code> 中还是在某根K线上；<code>errors</code> 以 <code>line</code> 给出它。
  </li>
  <li>
    如果你的 <code>resolve</code> 运行由文本生成的代码，worker 也就运行这样的代码：请为 worker 的文件配上它
    自己的策略（<code>default-src 'none'; script-src 'self' 'unsafe-eval'</code>），这也让脚本无法访问
    网络。即使 worker 从它的作用域中去掉了 <code>fetch</code> 之类的东西，这项策略仍然需要：
    <code>import()</code> 是语法，worker 中没有任何办法去掉它，是这项策略把它限制在
    你自己的文件之内。
  </li>
  <li>
    一个脚本一个 worker：<code>spawn</code> 每次被调用都启动一个新的 worker。交给多个脚本共用的 worker
    会让其中一个读到为另一个发送的源码和K线。
  </li>
</ul>

<h3>页面从 worker 接受什么</h3>
<p>
  页面读取 worker 的回答时，把它当作可能由并非自己编写的代码发来的内容。它只接受该运行中等待最久的
  那个请求的回答。类型不符的字段、属于没有发给它的K线的点、多于一次运行所保留数量的绘图或
  错误，或者没有人请求过的回答，都会停止这个 worker 以及其中的每个运行（错误会说明原因），
  这些运行只会像卡住的运行那样重新加载。超过 4,096 个字符的文本会被截断，不是颜色的颜色
  （带引号、冒号或 <code>url(</code> 的）会被略去，因此脚本绘制的任何东西都不会让页面加载任何内容。
</p>

<h2>尚未提供的功能</h2>
<ul>
  <li>Pine Script 源码：计划提供一个编译成这类脚本的编译器。</li>
</ul>
