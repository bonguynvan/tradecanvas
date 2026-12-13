<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>性能 — TradeCanvas 文档</title>
  <meta name="description" content="TradeCanvas 如何保持高速：双画布渲染、只处理可见范围、增量计算指标、低开销的完整加载、LTTB 降采样——附基准测试数据。" />
</svelte:head>

<h1>性能</h1>
<p>
  双画布的 Canvas2D 渲染管线只重绘发生变化的部分，每一帧的每个步骤的开销都取决于屏幕上显示的内容，
  而不是已加载的历史数据量。下面的数据来自 <code>pnpm bench</code>（单核）以及对实际组件的性能分析；
  <a href={href('/') + '#lab-title'}>功能实验室</a>会在你点击时为真实的切换计时。
</p>

<h2>帧耗时：从 500 到 100,000 根K线始终持平</h2>
<ul>
  <li><strong>双画布</strong>——一个场景画布（网格、序列、指标、图表对象、坐标轴），以及一个较薄的顶层画布，用于十字光标、图例和其他跟随指针的元素。鼠标悬停只重绘顶层画布（约 0.2 ms），浏览器合成的是两个图层，而不是四个。</li>
  <li><strong>只渲染可见范围</strong>——每个渲染器、自动缩放以及指标的价格范围计算，都只遍历视野内的K线。</li>
  <li><strong>每帧不产生垃圾对象</strong>——视口快照在两次变化之间会被缓存；数字和日期格式化器会被复用，而不是为每个标签重新创建。</li>
  <li><strong>自动调整宽度的价格轴</strong>——让坐标轴适应最长标签的开销约为 0.05 ms，并且只有在宽度确实变化时才重新布局。</li>
</ul>

<h2>实时 tick：增量计算指标</h2>
<p>
  一次 tick 只会改变正在形成的K线，因此自带 <code>update()</code> 的指标只需重新计算这一根K线：ATR, Bollinger Bands, Chande Kroll Stop, DEMA, EMA, Envelope, KAMA, MACD, MA Cross, McGinley Dynamic, OBV, RSI, SMA, SMMA, Stochastic, Ulcer Index, Volume Oscillator, VWMA, WMA。另有 31 个指标基于 <code>PointwiseIndicator</code>，同样从最后一根K线继续计算。另有 33 个指标由某根K线之前固定数量的K线算出（最高价、总和、简单或加权平均：Donchian Channel、CCI、Williams %R、Aroon、Hull MA、Know Sure Thing、各组移动平均线和均线带等），tick 到来时只计算序列的末尾：在 100,000 根K线上为 0.002 到 0.025 ms，而把每根K线都重算一遍需要 2 到 35 ms。另有 20 个指标把一个总和或平均值从一根K线带到下一根（Accumulation/Distribution、Anchored VWAP 和 Session VWAP、Keltner Channel、Parabolic SAR、Supertrend、Triple EMA、TRIX、True Strength Index、Volume Delta 等）：它们各自保留最后一根K线之前的状态，tick 到来时重新处理这根K线，结果连最后一位数字都相同。另有 21 个带着平滑平均值或某条线最近若干个值的指标也是如此（ADX、Alligator、Connors RSI、Fisher Transform、Guppy、Klinger、Schaff Trend Cycle、Stochastic RSI 等），Ichimoku Cloud 则只计算序列的末尾：在 100,000 根K线上每个 tick 为 0.001 到 0.005 ms，而把每根K线都重算一遍需要 1 到 40 ms。ZigZag 从最后一根K线之前的波段状态出发重新处理这根K线，Volume Profile 把它加到之前K线的各行上，除非这个 tick 改变了划分各行所依据的最高价或最低价。读取其他指标线的指标也会继续计算。当指标记住的K线不再一致时，会回退为完整重算。BB + EMA + RSI + MACD 的数据如下：
</p>
<table>
  <thead><tr><th>历史数据</th><th>完整重算</th><th>增量 <code>update()</code></th></tr></thead>
  <tbody>
    <tr><td>20,000 根K线</td><td>约 5 ms</td><td>约 0.0005 ms</td></tr>
    <tr><td>100,000 根K线</td><td>约 27 ms</td><td>约 0.001 ms</td></tr>
  </tbody>
</table>
<p>
  自定义指标也可以选择支持——参见 <a href={href('/docs/plugins')}>插件 → 快速实时更新</a>。
</p>

<h2>切换品种或周期</h2>
<ul>
  <li><strong>低开销的完整加载</strong>——指标值存放在 <code>IndicatorValueMap</code> 中（基于数组，构建开销约为以时间戳为键的 <code>Map</code> 的三分之一），并且 <code>setData</code> 会复用仍然有效的K线，而不是复制它们。</li>
  <li><strong>只在慢的时候显示加载</strong>——上一个图表会保留在屏幕上；只有切换超过 200 ms 才会显示遮罩，因此正常约 130 ms 的网络切换永远不会闪烁。</li>
  <li><strong>不会出现过期数据</strong>——已被取代的历史数据请求会被丢弃，旧的 socket 会被断开，因此始终以最后一次点击为准。</li>
  <li><strong>本地重采样</strong>——静态数据切换周期时无需重新请求；较慢的重采样会在主线程忙碌之前先绘制遮罩。</li>
</ul>

<h2>LTTB 降采样</h2>
<p>
  当K线数量远多于像素时，折线图和面积图会使用
  <strong>Largest-Triangle-Three-Buckets</strong> 算法把可见范围降采样到每像素约 2 个点——
  线条在视觉上完全一致，而绘制的点数少了几十倍。在正常缩放级别下不做任何处理。
  该算法也已导出，可供你自己使用：
</p>
<pre><code>{`import { lttbDownsample } from '@tradecanvas/chart'

// indices preserving the shape of a 100k series, reduced to 1600 points
const idx = lttbDownsample(series.length, 1600, (i) => series[i].close)`}</code></pre>
<table>
  <thead><tr><th>可见点数 → 1600</th><th>每帧耗时</th><th>吞吐量</th></tr></thead>
  <tbody>
    <tr><td>10,000</td><td>约 0.025 ms</td><td>39,600 次 / 秒</td></tr>
    <tr><td>100,000</td><td>约 0.32 ms</td><td>3,100 次 / 秒</td></tr>
    <tr><td>1,000,000</td><td>约 2.6 ms</td><td>380 次 / 秒</td></tr>
  </tbody>
</table>

<h2>缩小时的指标</h2>
<p>
  当每根K线窄于一个像素时，指标的线、带和柱状图按像素列绘制：每列一段，从该列最低点到最高点，与前一列相连，宽度等于线宽。它看起来与穿过数千个点的描边几乎一样，光栅化的工作量却少得多。在 200,000 根K线上缩小并叠加布林带、EMA、RSI 和 MACD 时，集成显卡上每帧从约 54 ms 降到约 21 ms。<code>node scripts/bench-render.mjs</code> 可在你自己的机器上跑出这些数字。
</p>

<h2>WebGL 渲染器（预览）</h2>
<p>
  <code>renderer: 'webgl'</code> 用 WebGL 2 绘制图表区和指标窗格，画在 2D 场景下方的一个画布上：网格、交易时段、K线和成交量直接绘制；指标、对比线和大多数图表类型的 Canvas 2D 绘制会被记录成 GPU 上的线条、填充和矩形，边缘像 Canvas 2D 一样抗锯齿。深度热力图、成交量分布和市场轮廓也以同样方式记录，画在K线下方；显示统计框或 TPO 字母的市场轮廓仍用 Canvas 2D 绘制。文字、绘图、订单、坐标轴和十字线仍用 Canvas 2D，GPU 无法画得一致的内容也交给 Canvas 2D（按原顺序绘制，层叠顺序不变）；自定义指标插件无需修改即可使用。K线与 Canvas 2D 落在完全相同的设备像素上；线条和填充只在少数抗锯齿边缘像素上有差别。WebGL 代码是一个独立的 chunk（gzip 后约 17 KB），首次使用时才加载；没有 WebGL 2 或上下文丢失时，图表会继续用 Canvas 2D 绘制。上下文恢复后，图表也会回到 WebGL。一个页面最多同时有 8 个图表用 WebGL 绘制（<code>setMaxWebGLCharts</code>），因为 Chrome 和 Safari 每个页面只保留约 16 个 WebGL 上下文，超过后会丢弃最旧的；超出限制的图表先用 Canvas 2D 绘制，直到有上下文被释放。已在 Chrome、Firefox 和 WebKit 中验证。
</p>
<pre><code>{`const chart = new Chart(el, { renderer: 'webgl' })

chart.on('rendererChange', (e) => console.log(e.payload))
// { renderer: 'webgl', reason?: 'contextRestored' }, or { renderer: 'canvas', reason: 'unsupported' | 'contextLost' | 'limit' }

await chart.setRenderer('canvas')   // resolves to what draws now

setMaxWebGLCharts(4)   // from '@tradecanvas/chart': at most 4 charts on the page draw with WebGL (8 by default)`}</code></pre>
<p>平移时的每帧耗时，集成显卡（Intel UHD；16.7 ms 即 60 fps）：</p>
<table>
  <thead><tr><th>图表</th><th>像素比</th><th>Canvas 2D</th><th>WebGL</th></tr></thead>
  <tbody>
    <tr><td>1600×900，500 根K线 + 4 个指标</td><td>2</td><td>27.4 ms</td><td>19.6 ms</td></tr>
    <tr><td>1600×900，在 200,000 根K线上缩小 + 4 个指标</td><td>2</td><td>34.5 ms</td><td>20.2 ms</td></tr>
    <tr><td>1600×900，在 1,000,000 根K线上缩小 + 4 个指标</td><td>2</td><td>34.5 ms</td><td>16.7 ms</td></tr>
    <tr><td>1600×900，深度热力图，240 个快照 × 80 档</td><td>2</td><td>25.5 ms</td><td>16.8 ms</td></tr>
    <tr><td>六个图表，每个 500 根K线加两个指标</td><td>2</td><td>23.5 ms</td><td>17.2 ms</td></tr>
    <tr><td>2560×1400，2,000 根K线 + 4 个指标</td><td>1</td><td>41.6 ms</td><td>17.7 ms</td></tr>
    <tr><td>2560×1400，2,000 根K线 + 4 个指标</td><td>1.5</td><td>70.8 ms</td><td>17.6 ms</td></tr>
    <tr><td>2560×1400，2,000 根K线 + 4 个指标</td><td>2</td><td>114.5 ms</td><td>29.1 ms</td></tr>
    <tr><td>2560×1400，2,000 根K线</td><td>2</td><td>33.1 ms</td><td>20.9 ms</td></tr>
  </tbody>
</table>
<p>
  上表中 WebGL 的大多数帧都在 16.7 ms；平均值包含了少数较长的帧。像素比 2、2560×1400 的图表上，仅浏览器合成全尺寸图层就要在这块 GPU 上花约 23 ms。<code>node scripts/bench-render.mjs --renderer=webgl</code> 可在你的机器上测出这些数字。
</p>
<p>
  一根K线的宽度不会小于四分之一个 CSS 像素，因此“在 1,000,000 根K线上缩小”时每个像素约显示四根K线（1600 px 宽的图表约 6,400 根）；测试场景会平移浏览其余的K线。
</p>

<h2 id="mobile">手机与应用</h2>
<p>
  手机屏幕为 3 倍，CPU 更慢，还靠电池运行。图表最多以 2 的像素比绘制（<code>maxPixelRatio</code>）：像素比 3 倍少 56%，线条几乎不变软。图表移出屏幕或页面隐藏时停止绘制（<code>pauseWhenHidden</code>），在 WebView 中嵌入它的应用可以用 <code>suspend()</code> 暂停。实时数据的 tick 比帧更快时，指标每帧只在被读取前重算一次。页面回到前台或网络恢复时，沉默太久的数据流会立即重连，而不是等待心跳；销毁的图表会立即归还画布内存。
</p>
<pre><code>{`new Chart(host, {
  maxPixelRatio: 2,       // the default; Infinity draws at the screen's own
  pauseWhenHidden: true,  // the default: no frames off screen or on a hidden page
})
chart.suspend()   // your app went to the background (a WebView): stop drawing
chart.resume()    // back: one frame draws what changed`}</code></pre>
<p>在手机屏幕上测量（390 × 844、3 倍、CPU 减慢 4 倍、集成显卡），一个带四个指标的图表：</p>
<table>
  <thead><tr><th></th><th>之前</th><th>现在</th></tr></thead>
  <tbody>
    <tr><td>绘制画面，300 根 K 线</td><td>34 ms</td><td>25 ms</td></tr>
    <tr><td>实时，每帧 2 个 tick</td><td>18.5 ms</td><td>11–13 ms</td></tr>
    <tr><td>画布内存</td><td>17.1 MB</td><td>7.6 MB</td></tr>
  </tbody>
</table>
<p>
  触摸屏上的组件：输入框为 16 px，获得焦点时页面不会缩放；面板位于屏幕键盘之上；高度使用动态视口单位。在自己的机器上测量：<code>node scripts/bench-render.mjs --mobile</code>。
</p>

<h2 id="soak">繁忙行情下的十分钟</h2>
<p>
  一个持续运行的实时交易台：完整的 widget，1,000,000 根一秒 K 线，用 WebGL 绘制，四个指标，一个带止损和止盈的持仓，会成交、重新下单和移动的挂单，买价和卖价，深度热力图，以及由一个充当 socket 的 worker 发出的每秒 30,000 笔成交。每笔成交都以 tick 的形式到达图表。每隔 30 秒，测试先回收垃圾，再读取仍被占用的内存。
</p>
<table>
  <thead><tr><th>读数</th><th>第 1 分钟</th><th>第 10 分钟</th></tr></thead>
  <tbody>
    <tr><td>回收后的 JS 堆</td><td>418.0 MB</td><td>418.3 MB</td></tr>
    <tr><td>DOM 节点</td><td>1,220</td><td>1,220</td></tr>
    <tr><td>事件监听器</td><td>364</td><td>364</td></tr>
    <tr><td>每秒接收的成交</td><td>30,027</td><td>29,998</td></tr>
    <tr><td>每秒帧数</td><td>56.7</td><td>56.4</td></tr>
    <tr><td>p95 帧时间</td><td>18.2 ms</td><td>18.2 ms</td></tr>
    <tr><td>主线程上超过 50 ms 的任务</td><td>0</td><td>0</td></tr>
  </tbody>
</table>
<p>
  九分钟内堆增长了 0.3 MB：即 600 根新 K 线及其指标值。接收成交约占主线程的 1%，一帧的大部分时间用于绘制。在 1.68.0 中，同一个交易台每秒约绘制 29 帧，并且每秒有一个 50 ms 的任务：时间轴每帧都查看每根 K 线的时间，日分隔线在每根新 K 线到来时遍历全部历史，热力图每帧都对每个快照的价格排序。测试环境为 Intel UHD 770 上的无头 Chrome。在你的机器上运行：
</p>
<pre><code>{`pnpm build
pnpm soak                          # 10 minutes, 30,000 trades/s, 1,000,000 bars, WebGL
pnpm soak --minutes=30 --rate=50000 --renderer=canvas`}</code></pre>

<h2 id="download">页面要下载什么</h2>
<p>
  <code>new ChartWidget()</code> 加载 386 kB gzip 后的 JavaScript（压缩前 1.46 MB），其中包括英文字符串。页面加载时用不到的对话框（指标对话框、命令面板、品种搜索、图表设置、指标设置和绘图设置、跳转和快捷键表）另有 34 kB。它们在其中一个第一次打开时加载，或者在组件显示后页面空闲时加载，以先到者为准。打包工具会把它们放进单独的文件；直接从包里提供时，它们在包的 <code>dist</code> 文件夹里，和各个入口放在一起，所以要复制整个文件夹。在 <code>pnpm build</code> 之后运行 <code>pnpm size</code>，会列出每个入口的这些数字。指标 worker（<code>indicatorWorker: 'auto'</code>）另需 36 kB，在图表首次向它发送任务时加载，设为 <code>'off'</code> 时从不加载。
</p>

<h2 id="worker">主线程</h2>
<p>
  默认情况下，指标在主线程上计算。设置 <code>indicatorWorker: 'auto'</code> 后，对 50,000 根及以上K线的完整重算（<code>setData</code>、切换品种或周期、添加指标或修改参数时）会交给包内自带的 Web Worker。它的代码内联在一个首次需要时才加载的 chunk 中，并通过 Blob URL 启动，因此无需额外部署文件，页面上的所有图表共用一个 worker。K线以数字列的形式发送给它，结果也以同样方式返回，并按K线分段还原为数据点，因此页面在此期间仍能绘制并响应操作。实时 tick 仍在主线程上增量计算。
</p>
<pre><code>{`new Chart(el, { indicatorWorker: 'auto' })
new ChartWidget(el, { chartOptions: { indicatorWorker: 'auto' } })`}</code></pre>
<p>
  在结果到达之前，图表继续绘制上一次的结果：切换品种或周期后显示的是之前序列的线条，刚添加的指标则什么也不显示。通过 <code>getIndicatorOutput</code> 或导出读取数值时，会先在主线程上算完仍在 worker 中的部分，因此读到的值永远不会过时；针对仍在 worker 中计算的线条的提醒，会在结果返回时再检查；<code>getIndicatorOutput(id, {'{'} drawn: true {'}'})</code> 则不等待，直接返回当前绘制的内容。读取其他指标线或其他品种的指标，以及你自己的指标（<code>registerIndicator</code>），都在主线程上计算；在无法运行 worker 的环境中（服务器、jsdom，或拒绝 <code>blob:</code> worker 的内容安全策略）也是如此。
</p>
<table>
  <thead><tr><th>先 setData，再添加 EMA、RSI、MACD 和布林带</th><th>200,000 根，off</th><th>auto</th><th>1,000,000 根，off</th><th>auto</th></tr></thead>
  <tbody>
    <tr><td>这些调用占用主线程的时间</td><td>74 ms</td><td>21 ms</td><td>269 ms</td><td>43 ms</td></tr>
    <tr><td>超过 50 ms 的任务</td><td>1</td><td>0</td><td>1</td><td>0</td></tr>
    <tr><td>两帧之间的最长间隔</td><td>50 ms</td><td>33 ms</td><td>250 ms</td><td>33 ms</td></tr>
    <tr><td>所有线条绘制完成于</td><td>74 ms</td><td>243 ms</td><td>269 ms</td><td>1,025 ms</td></tr>
  </tbody>
</table>
<p>
  worker 并不减少工作量：把结果还原为数据点在主线程上的开销与计算它们大致相当。它把这些工作拆成一帧能承受的小段，代价是线条出现得更晚，因此只从 50,000 根K线开始启用。桌面电脑上的无头 Chrome，三次运行的中位数；<code>pnpm bench</code> 在 Node 中测量这两部分（<code>recompute.bench.ts</code>）。
</p>
