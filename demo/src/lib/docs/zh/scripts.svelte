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
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code> 为两条线之间着色；<code>.set(color)</code> 为某根K线的那一段着色。</li>
  <li><code>bgcolor()</code> 为K线背后的窗格着色，位于K线和水平线之后。</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code> 为线下方直到零的区域着色。</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code> 在每个标记旁写上文字；<code>shape: 'labelUp'</code> 和 <code>'labelDown'</code> 是把文字装在里面的气泡。<code>.set(true, color)</code> 为某根K线的标记指定它自己的颜色。<code>size: 16</code> 把每个标记画成 16 px 宽（2 到 40），直到查看者自行设定大小；不设置时，标记的宽度取K线所允许的最大值。</li>
  <li><code>barcolor()</code> 为K线的蜡烛着色，适用于绘制在价格上的脚本，以及蜡烛图或 OHLC 柱状图。<code>barcolor({'{'} offset: -2 {'}'})</code> 为设置颜色的那根K线往回数第二根的K线着色（最后一根K线之后的位置没有蜡烛，不会被着色），<code>last: 20</code> 则只画出最后 20 根K线所设置的颜色。</li>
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

<h2>标签、线段和方框</h2>
<p>
  在 <code>setup</code> 中调用 <code>drawings()</code> 会得到一个可供绘制的列表。在K线上，<code>label</code>、
  <code>line</code> 和 <code>box</code> 各返回一个句柄，之后可以对它 <code>set()</code> 或 <code>remove()</code>。
  一个点是 <code>{'{'} bar, value {'}'}</code>，其中 <code>bar</code> 是K线的索引。超过某一种类的上限（未设置时为 50，
  最多 500）时，最旧的会被移除。跨K线保留的句柄请放在 <code>state.var</code> 中，这样 tick 会把它恢复。
</p>
<pre><code>{`setup({ drawings }) {
  const draw = drawings({ maxLabels: 20 })
  return (bar) => {
    if (bar.close > bar.open * 1.02) {
      draw.label({ at: { bar: bar.index, value: bar.high }, text: '+2%' })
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

<h2>更高周期</h2>
<p>
  <code>request.security(interval, setup)</code> 读取同一品种的更高周期，由图表自己的K线合成，
  并按交易所的时钟划分交易日。每根K线读取在它自己之前收盘的最后一根更高周期K线的值，
  该值此后不会再变化。使用
  <code>{'{'} live: true {'}'}</code> 时，它读取正在形成的K线在该K线时刻的值，这会重绘。
  两者都不会读取图表自身K线之后的K线。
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
  <code>'1w'</code>、<code>'1M'</code>。它必须高于图表的K线周期。目前还不能读取其他品种。
</p>

<h2>限制</h2>
<p>
  运行会在超出某项限制的那根K线处停止脚本，错误会说明是哪一项（<code>limit: 'loop'</code>、<code>'array'</code>
  或 <code>'time'</code>）。
</p>
<ul>
  <li><strong>循环步数。</strong><code>loop()</code> 在每次循环时调用一次，统计一根K线的步数；超过一百万（<code>loopSteps</code>）时该K线停止，因此永不结束的循环不会卡住图表。</li>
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
  （<code>limit: 'time'</code>），并且只有在输入或K线改变时才重新加载；其他脚本在新的 worker 中重新加载。被移除的指标，其运行也随之移除；
  worker 不再运行任何内容时也会被停止。setup 也会在页面上运行一次，以了解脚本绘制什么。
</p>

<h2>尚未提供的功能</h2>
<ul>
  <li><code>request.security</code> 中的其他品种。</li>
  <li>Pine Script 源码：计划提供一个编译成这类脚本的编译器。</li>
</ul>
