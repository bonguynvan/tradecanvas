<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>API 参考 — TradeCanvas 文档</title>
  <meta name="description" content="Chart、ChartWidget、ChartGrid 以及 TradeCanvas 核心接口的 API 参考。" />
</svelte:head>

<h1>API 参考</h1>
<p>顶层类的公开接口：<code>Chart</code>、<code>ChartWidget</code>、<code>ChartWidgetGrid</code> 和 <code>ChartGrid</code>。</p>

<h2>Chart</h2>
<p>无界面渲染器。界面由你自己实现；订阅事件；以命令式方式修改状态。</p>

<h3>构造</h3>
<pre><code>{`new Chart(host: HTMLElement, options?: ChartOptions)`}</code></pre>

<h3>数据</h3>
<table>
  <thead><tr><th>方法</th><th>用途</th></tr></thead>
  <tbody>
    <tr><td><code>setData(data)</code></td><td>替换整个序列。</td></tr>
    <tr><td><code>appendBar(bar)</code></td><td>追加一根新K线；如已启用则自动滚动。</td></tr>
    <tr><td><code>appendBars(bars)</code></td><td>批量追加；指标只重新计算一次。</td></tr>
    <tr><td><code>updateLastBar(bar)</code></td><td>修改当前正在形成的K线。</td></tr>
    <tr><td><code>updateLastBarFromTick(tick)</code></td><td>把一笔 tick 合并进最后一根K线。</td></tr>
    <tr><td><code>addTrades(trades)</code></td><td>向<a href={href('/docs/realtime#footprint')}>足迹图</a>传入成交：每笔按时间计入对应的K线、按价格计入对应的行，记在主动成交的一方。</td></tr>
    <tr><td><code>followTrades()</code></td><td>跟随数据源的成交，先是最近的成交，然后是实时成交，以 <code>trades</code> 事件发出，直到调用它返回的函数。参见<a href={href('/docs/realtime#tape')}>逐笔成交</a>。</td></tr>
    <tr><td><code>getTrades()</code></td><td>最近发出的成交，最早的在前：数据源的成交和手动传入的成交。供在成交发出之后才来的监听者使用。</td></tr>
    <tr><td><code>setFootprint(bars)</code> / <code>getFootprint(time?)</code> / <code>clearFootprint()</code></td><td>足迹图的各行，逐根K线：手动传入、读回（某一根K线的，或所有K线的）、清除。</td></tr>
    <tr><td><code>updateBar(bar)</code></td><td>修正一根已加载的K线：时间相同的那根，无论它在序列中的哪个位置。视图保持不变；没有已加载的K线是这个时间时返回 false。</td></tr>
    <tr><td><code>getData()</code></td><td>读取原始 OHLC 序列。</td></tr>
  </tbody>
</table>

<p id="live-price">
  <code>appendBar</code>、<code>appendBars</code> 或 <code>updateLastBar</code> 送来的K线，以及一笔 tick，就是实时价格：价格线、警报和订单的盈亏都跟随它，就像跟随已连接的数据流和 <code>setCurrentPrice</code> 一样。新K线会发出 <code>dataUpdate</code>；正在形成的K线上的 tick 不会。
</p>

<p id="corrections">
  数据源修正的K线用 <code>updateBar(bar)</code> 传入：它替换 <code>time</code> 相同的已加载K线，无论其在序列中的位置，并返回 <code>true</code>。指标从这根K线起重新计算，Heikin-Ashi、Renko 等由K线构建的图表类型随之更新，视图停在原处；下一帧之前的多次修正只计算一次，从最早的那根开始。没有已加载的K线是这个时间（新K线用 <code>appendBar</code>，更早的K线用 <code>prependBars</code>），或图表不接受这根K线时，它返回 <code>false</code>，什么也不改变。它不是实时价格：订单和警报不跟随它，不会因它触发警报，指标线上的警报也不会按修正后的值重新检查。修正的是最后一根K线时，价格线随之移动，与 <code>setData</code> 之后相同。回放期间它修正的是实时序列：回放已经走过的K线立即显示修正后的样子，之后的K线在回放走到时显示；延长交易时段隐藏时，时段外的K线在时段重新显示后出现。再次发送与已加载相同的K线不会改变任何东西；缺少成交量按 0 处理，与 <code>setData</code> 相同，所以请发送完整的K线。它会发送 <code>dataUpdate</code>，内容为 <code>{'{'} kind: 'correction', time, index {'}'}</code>。在 ChartWidget 中，<code>widget.getChart().updateBar(bar)</code> 修正已连接数据源的K线；用 <code>setData</code> 交给组件的K线是它重新构建各周期所用的副本，所以对它们的修正只保留到下一次切换周期（针对这种情况的组件方法稍后提供）。
</p>

<p id="bar-times">
  K 线时间为纪元毫秒或秒，整个序列使用同一单位。图表从最新一根 K 线读取一次单位：<code>barTimeUnit(data)</code> 返回 1（毫秒，1e11 及以上）或 1000（秒）。因此毫秒序列中 2001 年以前的日期也保持正确，即使这些值小于 1e12。请让一个序列只用一种单位；图表返回的时间（事件、<code>getData()</code>）使用该单位。
</p>

<h3>图表类型与主题</h3>
<table>
  <thead><tr><th>方法</th><th>用途</th></tr></thead>
  <tbody>
    <tr><td><code>setChartType(type)</code></td><td>25 种类型之一——参见 <a href={href('/docs/chart-types')}>图表类型</a>。</td></tr>
    <tr><td><code>getChartType()</code></td><td>图表当前绘制的类型（默认 <code>'candlestick'</code>）。</td></tr>
    <tr><td><code>setTheme(name | theme)</code></td><td>在内置主题之间切换，或设置自己的主题。<code>getTheme()</code> 按设置时的样子返回。</td></tr>
    <tr><td><code>applyOverrides(patch, {'{ layer }'})</code></td><td>按键设置图表任意部分的样式（<code>'grid.vertical.visible'</code>、<code>'series.candlestick.upColor'</code>…）；<code>null</code> 移除一个键。见<a href={href('/docs/styling#overrides')}>样式</a>。</td></tr>
    <tr><td><code>setOverrides(overrides, {'{ layer }'})</code> · <code>resetOverrides(keys?, {'{ layer }'})</code></td><td>一次替换整个层；移除指定的键（或全部）。</td></tr>
    <tr><td><code>getOverrides({'{ layer }'})</code> · <code>getStyle()</code> · <code>getStyleValue(key)</code></td><td>某一层的覆盖；解析后的外观；某个键最终的值。</td></tr>
    <tr><td><code>setTimeframe(tf)</code></td><td>切换当前周期；重新连接实时数据流。</td></tr>
  </tbody>
</table>

<h3>渲染器</h3>
<table>
  <thead><tr><th>方法</th><th>用途</th></tr></thead>
  <tbody>
    <tr><td><code>renderer</code> 选项</td><td><code>'canvas'</code>（默认）、<code>'webgl'</code> 或 <code>'auto'</code>（仅在硬件 GPU 上用 WebGL）。</td></tr>
    <tr><td><code>setRenderer(mode)</code></td><td>运行时切换。返回当前实际使用的渲染器：没有 WebGL 2 时为 <code>'canvas'</code>。</td></tr>
    <tr><td><code>getRenderer()</code></td><td><code>'canvas'</code> 或 <code>'webgl'</code>。</td></tr>
  </tbody>
</table>
<p>GPU 绘制哪些内容以及测量数字：<a href={href('/docs/performance')}>性能 → WebGL 渲染器</a>。</p>

<h3>指标</h3>
<table>
  <thead><tr><th>方法</th><th>用途</th></tr></thead>
  <tbody>
    <tr><td><code>addIndicator(id, params?, position?)</code></td><td>添加叠加指标或副图指标。返回实例 id。</td></tr>
    <tr><td><code>updateIndicator(instanceId, params)</code></td><td>修改一个运行中的指标。</td></tr>
    <tr><td><code>removeIndicator(instanceId)</code></td><td>删除并销毁。</td></tr>
    <tr><td><code>removeIndicators(instanceIds)</code></td><td>删除多个指标，作为一步撤销。</td></tr>
    <tr><td><code>removeAll(what?)</code></td><td>删除所有绘图（<code>'drawings'</code>）、所有指标（<code>'indicators'</code>）或两者（<code>'all'</code>），作为一步撤销；锁定的绘图保留。返回各删除了多少。</td></tr>
    <tr><td><code>takeBackDrawing(id)</code></td><td>撤回刚画好的绘图，相当于画完后立即按“取消”：若创建它的那一步是最后一步，则连同这一步一起撤回，不留下可撤销或重做的步骤。对于刚用指针画出的绘图，<code>drawingCreate</code> 事件带有 <code>drawn: true</code>。</td></tr>
    <tr><td><code>updateIndicatorStyle(instanceId, style)</code></td><td>颜色、线宽、不透明度，以及每条线的线型和显示与否（<code>plots: {`{ signal: { lineStyle: 'dashed' } }`}</code>），还有标记线条的 <code>shape</code> 和 <code>size</code>。</td></tr>
    <tr><td><code>setIndicatorDefaults(id, style | null)</code></td><td>从现在起同类指标的初始样式。</td></tr>
    <tr><td><code>setIndicatorIntervals(instanceId, intervals | null)</code> · <code>getIndicatorIntervals(instanceId)</code></td><td>它显示在哪些周期上（<code>{`{ minutes: false, hours: [1, 4] }`}</code>）；<code>null</code> 表示全部周期。随布局一起保存。</td></tr>
    <tr><td><code>setDataTimeframe(timeframe | null)</code></td><td>用 <code>setData</code> 设置的K线的周期：图例标题行显示它，只在部分周期显示的指标随之变化。</td></tr>
    <tr><td><code>setPaneStyle(instanceId, {'{ background, separator }'} | null)</code> · <code>getPaneStyle(instanceId)</code></td><td>面板自己的外观，随其指标一起保存。</td></tr>
  </tbody>
</table>

<h3>坐标轴与缩放</h3>
<p>
  价格轴（右侧区域）和时间轴（底部区域）可直接用指针操作，
  手势与交易员熟悉的一致：
</p>
<table>
  <thead><tr><th>手势</th><th>效果</th></tr></thead>
  <tbody>
    <tr><td>上下拖动价格轴</td><td>压缩 / 拉伸纵向价格范围（会关闭自动缩放）。</td></tr>
    <tr><td>左右拖动时间轴</td><td>放大 / 缩小时间轴。</td></tr>
    <tr><td>双击价格轴</td><td>重新启用自动缩放。</td></tr>
    <tr><td>双击时间轴</td><td>让全部数据适应视口。</td></tr>
  </tbody>
</table>
<p>
  <strong>时区。</strong>时间轴、十字光标的时间、提示框、日分隔线和时间范围预设默认使用浏览器的时区。
  可以设为 IANA 时区（含夏令时）、以分钟计的 UTC 以东固定偏移，或 <code>'exchange'</code>：
  使用品种的时区（<code>SymbolInfo.timeZone</code>），没有时使用其市场的时区。可通过
  <code>timeZone</code> 选项、组件的设置面板或直接调用来设置：
</p>
<pre><code>{`new Chart(host, { timeZone: 'America/New_York' }) // 从一开始

chart.setTimeZone('America/New_York')  // 纽约时间，含夏令时
chart.setTimeZone(330)                 // UTC+5:30，以分钟计
chart.setTimeZone(null)                // 浏览器的时区
chart.setTimeZone('exchange')          // 品种的时区，没有时用市场的
chart.getTimeZone()                    // 'exchange'，即所设的值
chart.getEffectiveTimeZone()           // 它代表的时区：在 HOSE 上为 'Asia/Ho_Chi_Minh'`}</code></pre>
<p>
  图表的方法和类型都写作 <code>timeZone</code>，与 <code>Intl.DateTimeFormat</code> 一致。1.x 的写法
  （<code>setTimezone</code> 等，以及 <code>SymbolInfo.timezone</code>）已在 2.0 中移除，参见 <a href={href('/docs/migration#removed')}>迁移到 2.0</a>。
</p>

<p>同样的效果也可以通过代码实现：</p>
<pre><code>{`chart.setAutoScale(false)  // hold the price range on screen (a new series is fitted once)
chart.setLogScale(true)    // switch to logarithmic price scale
chart.setInvertScale(true) // upside down (Alt+I in the widget)
chart.fitContent()         // zoom out to all data (Alt+R in the widget, with auto scale)
chart.scrollToEnd()
chart.setVisibleRangePreset('3M')       // 1D 5D 1M 3M 6M YTD 1Y 5Y All
chart.setMinBarUnit(0.05)               // narrower bars, so 'All' fits a long series (0.25 by default)
chart.goToTime(Date.UTC(2025, 0, 1))    // centre that bar (Alt+G in the widget)
chart.setVisibleRange(from, to)         // the bars between two times, edge to edge (Go to's Custom range)
chart.getVisibleTimeRange()             // { from, to }: the first and last bars on screen, or null`}</code></pre>
<p id="long-ranges">
  <strong>长区间。</strong>每根 K 线的位置不窄于 0.25 px，因此超过这一限度的区间（笔记本上 26 年的日线）只显示最新的部分。在组件中，区间栏上的长区间会切换到 K 线能够放下的周期，每根至少 2 px：5Y 日线切换为周线，All 切换为月线；短区间则回到你选择的周期，绝不更细。它只会切换到你的数据源提供的周期（或现有 K 线能聚合到的周期）。<code>{`features: { 'statusBar.rangeTimeframe': false }`}</code> 保持周期不变。直接使用 <code>Chart</code> 时，<code>minBarUnit</code>（选项，或 <code>setMinBarUnit</code>）允许最窄 0.02 px，按像素列绘制。
</p>

<p>
  <strong>价格坐标模式。</strong>除常规和对数外，坐标轴还可以以第一根可见K线为基准
  重新计算标签——<code>percentage</code> 显示百分比涨跌，<code>indexedTo100</code>
  把基准设为 100。常规、百分比和以 100 为基准三种模式共用同一套线性几何，只有标签不同。
  可在图表设置面板中设置，也可以直接调用：
</p>
<pre><code>{`chart.setScaleMode('percentage')   // axis labels: +12.34% from first visible bar
chart.setScaleMode('indexedTo100') // first visible bar reads as 100
chart.setScaleMode('logarithmic')
chart.getScaleMode()`}</code></pre>

<h3>价格与时间格式</h3>
<p>
  价格可以按你自己的方式显示，也可以像债券及其期货报价那样以一个点的分数显示
  （<code>101'16</code> 表示 101 又 16/32）。该格式作用于价格坐标上所有显示价格的地方：坐标轴、十字光标、
  最新价标签、图例、提示框、委托、提醒和画线标签；坐标轴刻度落在整分数上，<code>roundPrice</code>
  也按整分数取整。指标窗格保留各自的数字格式。没有自定义格式时，价格按数字区域设置分组；
  坐标轴的刻度标签只显示其步长所需的小数位（73,500），而最新价、十字光标和坐标轴旁的标签显示全部小数位。品种和市场都没有设定小数位时，这些位置比坐标步长所需多显示一位；价格小于 1 时至少显示价格的四位有效数字（0.000004349，而仅按步长只会显示 0.00000435）。时间同样可以按你的方式显示；格式化函数会得知当前标签的类型。
</p>
<pre><code>{`new Chart(host, { priceFormat: { denominator: 32 } })                    // 101'16
chart.setPriceFormat({ denominator: 32, subDenominator: 2 })            // 101'165: 16½ 32nds
chart.setPriceFormat((p) => '$' + p.toFixed(2))
chart.setPriceFormat(null)                                              // decimals again

chart.setTimeFormatter((time, { kind, timeZone }) =>
  // kind: 'year', 'month', 'day' (the step a label starts), 'time' (within a day), 'crosshair'
  new Intl.DateTimeFormat('en-GB', { timeZone: typeof timeZone === 'string' ? timeZone : undefined, hour: '2-digit', minute: '2-digit' }).format(time))`}</code></pre>

<h3 id="axis-labels">坐标轴如何选择标签</h3>
<p>
  时间轴为开启最大日历步长的 K 线标注：一年（粗体）、一个月、一天、一个整点，彼此至少相隔 80 px。因此在 5Y 时显示 <code>2022 · Jul · 2023</code>，一个月时 <code>Oct · 8 · 15</code>，一天之内 <code>12:00 · 18:00</code>。标签属于 K 线而非屏幕：平移时随 K 线移动，前面加载更多历史时保持原位。最早一根 K 线左侧没有标签。当没有标出新的一年时，左端会有一个标签（样式与右端的时区标签相同），以视图中第一根 K 线为准，写出各标签省略的部分：月份之间写年份，日期之间写 <code>Mar 2023</code>，同一天的各个时间之间写完整日期。若它压在左端的某个标签上，就代替那个标签，并写出原来的内容（压在 <code>Mar</code> 上时写 <code>Mar 2023</code>）。平移回历史中时，年份总会出现在坐标轴上。月份名称遵循 <code>setNumberLocale</code>，网格线与标签位置一致。
</p>
<p>
  价格轴按其高度放置尽可能多的标签，彼此至少相隔 30 px，并落在市场的最小变动价位上。对数坐标下步长随价格增大，因此底部与顶部一样有标签；百分比或指数坐标下，标签是从基准起算的整百分比或整指数点。指标窗格也按自身高度确定标签数量。
</p>

<h3>市场：最小变动价位、涨跌停与交易时段</h3>
<p>
  <code>setMarket</code> 把交易所的规则交给图表：K线颜色、小数位数、最小变动价位（可随价格变化）、
  当日涨停价和跌停价，以及每手股数。<code>roundPrice</code> 和
  <code>getPriceStep</code> 遵循价格所在区间的最小变动价位，因此从图表菜单得到的价格都是有效价格；组件的下单窗口
  也会按最小变动价位、当日涨跌停价和整手检查订单。预设还带有交易所的交易时段和时区，供
  <code>getCurrentSession</code> 和你自己的代码使用；图表的交易时段着色和延长交易时段则来自
  <code>setSymbolInfo</code>。内置预设覆盖截至 2025 年 5 月的越南交易所规则：HOSE（按价格每档
  10、50 或 100 越南盾，±7%）、其 ETF 和备兑权证（10 越南盾）、HNX（±10%，设有收盘后交易时段）、UPCoM（±15%）
  以及 VN30 指数期货（每档 0.1 点，±7%，8:45 开盘）；股票每手 100 股，绿涨红跌，紫色为涨停价、青色为跌停价、
  黄色为参考价。预设中的价格以千越南盾为单位，与行情报价板一致；<code>scaleMarketPrices(preset, 1000)</code>
  则按越南盾读取价格。
</p>
<pre><code>{`import {
  MARKET_HOSE, scaleMarketPrices, priceStepAt, roundToPriceStep, getCurrentSession,
  vn30fContracts, vn30fLastTradingDay,
} from '@tradecanvas/chart'

chart.setMarket(MARKET_HOSE)                 // 或用 scaleMarketPrices(MARKET_HOSE, 1000) 处理 25350 这样的价格
chart.setTimeZone('exchange')                // 时间轴使用市场的时区：Asia/Ho_Chi_Minh
chart.setPriceLimits(25.35)                  // 参考价：前一交易日的收盘价
chart.getPriceLimits()                       // { ceiling: 27.1, floor: 23.6, reference: 25.35 }
chart.roundPrice(25.37)                      // 25.35，最小变动 50 越南盾
chart.getPriceStep(9.5)                      // 低于 10,000 越南盾时为 0.01

// 单独使用这些规则
priceStepAt(25.35, MARKET_HOSE)              // 0.05
roundToPriceStep(10.486, MARKET_HOSE, 'down') // 10.45
getCurrentSession(MARKET_HOSE.sessions, Date.now(), MARKET_HOSE.timeZone) // { name: 'ATC', type: 'preClose', … }，仅按时钟判断

// VN30 期货：四个挂牌合约及其最后交易日
vn30fContracts(Date.now())                   // [{ symbol: 'VN30F2611', lastTradingDay: '2026-11-19', … }, …]
vn30fLastTradingDay(2026, 12, (day) => holidays.has(day)) // 第三个星期四，遇节假日则提前`}</code></pre>
<p>
  韩国（截至 2026 年 9 月的规则）：<code>MARKET_KRX</code> 用于以韩元计价的 KOSPI 和 KOSDAQ
  股票（按价格区间每档 1 至 1,000 韩元；±30%，涨跌幅度先按参考价的档位向下取整，与 KRX
  的算法一致；开盘与收盘集合竞价、常规交易时段和延长至 20:00 的 After-Market），
  <code>MARKET_NXT</code> 用于 Nextrade（价格档位和涨跌幅与 KRX 相同，自有交易时段 8:00 至
  20:00），<code>MARKET_UPBIT_KRW</code> 用于 Upbit 的 KRW 市场（档位从 1,000 韩元到一亿分之一
  韩元，无涨跌幅限制）。上涨为红色，下跌为蓝色（<code>KR_COLORS</code>）；
  <code>createMarketTheme(theme, KR_COLORS)</code> 让任意主题使用这种 K 线配色，
  <code>formatVolumeLoc(value, 'ko')</code> 以 만、억、조 缩写成交量。
  设置 <code>numberLocale: 'ko-KR'</code> 后，图表也这样显示成交量：图例、十字光标提示框、ChartWidget 的数据窗口和 Date and Price Range 框。
</p>
<pre><code>{`import { MARKET_KRX, KR_COLORS, createMarketTheme, LIGHT_THEME, formatVolumeLoc } from '@tradecanvas/chart'

chart.setMarket(MARKET_KRX)                  // red up, blue down
chart.setPriceLimits(9980)                   // the reference: yesterday's close
chart.getPriceLimits()                       // { ceiling: 12970, floor: 6990, reference: 9980 }
chart.roundPrice(72340)                      // 72300, a 100-won step
createMarketTheme(LIGHT_THEME, KR_COLORS)    // a theme with Korea's candles
formatVolumeLoc(345_000_000, 'ko')           // '3.45억'`}</code></pre>
<p>
  自定义市场是一个 <code>MarketConfig</code>：<code>priceStep</code>（按价格区间分档时用
  <code>priceSteps: [{'{'} from, step {'}'}]</code>）、<code>priceLimits</code>、
  <code>volumeUnit</code>（每手数量）、<code>sessions</code>、<code>timeZone</code> 和
  <code>colorScheme</code>。品种自身的 <code>minTick</code> 优先于市场的最小变动价位。交易所会不时调整规则；
  在依赖某个预设之前，请先对照你所在交易所的现行规则进行核实。
</p>

<p>
  涨跌停价和参考价画成虚线，标为 CE、FL 和 REF，并在价格轴上带标签，颜色取市场的
  <code>colorScheme</code>，没有则取主题的 <code>priceLimits</code>。在主题背景上对比度不足 4.5:1 的颜色会被加深到足够为止，
  因此报价板上明亮的品红、青色和黄色在浅色主题上仍保持原有色相。
  没有 <code>priceLimits</code> 的自定义主题在浅色背景上使用浅色主题的颜色，在深色背景上使用深色主题的颜色。
</p>

<h3 id="broker-limits">由经纪商提供的当日涨跌停价</h3>
<p>
  <code>setPriceLimits</code> 可以直接接收该品种当日的涨停价、跌停价和参考价，而不只是参考价。只要经纪商或交易所提供，
  就请直接传入：特殊涨跌幅，或股票转板后的首个交易日，都不是参考价的某个百分比，这时市场的百分比只是没有更好数据时的
  备用方案。图表上的线、订单可以拖到的价格以及下单窗口的检查都以传入的值为准。组件的下单窗口在价格栏上方显示这三个价格，
  点击其中一个即设为订单价格；<code>priceLimitOrder</code> 按你的行情板顺序排列它们，未列出的不显示。
</p>
<pre><code>{`chart.setMarket(MARKET_HOSE)
chart.setPriceLimits({ ceiling: 27.1, floor: 23.6, reference: 25.35 })   // as the broker gives them for the symbol
chart.setPriceLimits(25.35)                                              // or the reference alone: the market's percentages of it

new ChartWidget(host, { trading: true, priceLimitOrder: ['reference', 'ceiling', 'floor'] })   // the ticket's row, in your board's order`}</code></pre>

<h3 id="comparing-symbols">品种对比</h3>
<p>
  可以在价格坐标上显示另一个品种的涨跌幅（<code>addCompareSymbol</code>），也可以把它的价格放在独立坐标或独立窗格中，
  或者显示图表收盘价与它的价差或比值——后几种都是指标（<code>compareSymbol</code>、<code>compareSymbolPane</code>、<code>spread</code>），
  和其他指标一样有图例、数值标签和提醒，并会保存在布局中。另一个品种的K线按时间与图表的K线对齐。
  图表会请求它需要的K线；切换周期后请重新提供。<code>correlation</code>（按收盘价）和 <code>correlationlog</code>
  （按逐根K线收益率）以同样方式读取另一个品种，取值在 −1 到 1 之间。
</p>
<pre><code>{`chart.addCompareSymbol('eth', 'ETHUSDT', ethBars, '#7c4dff')   // on this scale: its price, or its change on a % scale
chart.addIndicator('compareSymbol', { symbol: 'ETHUSDT' }, 'bottom', { scale: 'left' })  // own scale
chart.addIndicator('compareSymbolPane', { symbol: 'ETHUSDT' })                         // own pane, own scale
chart.addIndicator('spread', { symbol: 'ETHUSDT', mode: 'ratio' })                      // own pane
chart.addIndicator('correlation', { symbol: 'ETHUSDT', length: 20 })                    // −1 to 1, own pane

chart.on('symbolSeriesRequest', async ({ payload }) =>
  chart.setSymbolSeries(payload.symbol, await adapter.fetchHistory(payload.symbol, '1h', 1000)))
chart.getRequiredSymbols()                           // what to fetch again on a new interval
chart.setPaneScale(spreadId, { percent: true })     // a pane in percent of its first value`}</code></pre>
<p>
  百分比对比线从屏幕上第一根K线的主品种收盘价开始，也就是百分比坐标读作 0% 的价格，并从另一个品种自己在屏幕上的第一根K线算起；
  K线开始得较晚的品种也从 0% 开始。价格坐标设为百分比时（<code>chart.setScaleMode('percentage')</code>），
  每条线读出的就是它自屏幕上第一根K线以来的涨跌幅，平移图表时随之变化。线的标签在线的末端。
  <code>chart.getCompareValues(barIndex?)</code> 给出每条线在某根K线（默认最后一根）上的数值，便于自制图例：<code>{'{'} id, label, color, visible, close, change, stale {'}'}</code>，
  其中 <code>close</code> 是另一个品种在该K线或之前的收盘价，<code>change</code> 是其百分比涨跌幅，与线上读到的一致。
  超过另一个品种最后一根K线时（K线只获取了一次，而图表仍在继续更新），返回其最后的收盘价，并带 <code>stale: true</code>。
  <code>chart.setCompareVisible(id, false)</code> 隐藏一条线，并把它排除在自动坐标之外。
</p>
<p>
  Renko、Kagi、Line Break、P&amp;F 和 Range Bars 不绘制对比线：它们的K线只是从第一根往后计数，没有自己的时间，
  在这些图上画线会在错误的K线上读取另一个品种。在这些图表类型上，对比线不计入自动坐标，
  <code>getCompareValues()</code> 无论问哪根K线，都给出每个品种在最新一根数据K线上的收盘价，并带 <code>change: null</code>。
  按时间读取另一个品种的指标（独立坐标或独立窗格中的品种、价差、比率、相关系数）在这些图上同样不绘制，也不计入任何坐标：
  <code>getActiveIndicators()</code> 给它们 <code>shown: false</code> 和 <code>offChartType: true</code>，ChartWidget
  会像对比行那样把它们的行调暗。切回普通K线后它们会重新显示。
  其中没有其他内容的窗格在这些类型上会被移除，空间让给图表区，并随它们一起恢复。
</p>
<pre><code>{`chart.setScaleMode('percentage')       // each line reads its change on the axis
chart.getCompareValues()               // [{ id: 'eth', label: 'ETHUSDT', color, visible, close: 2650.4, change: -1.82, stale: false }]
chart.getCompareValues(barIndex)       // at a bar: the one under the cursor
chart.setCompareVisible('eth', false)  // hidden, and out of the auto scale`}</code></pre>
<p>
  在 ChartWidget 中，工具栏上的对比（以及对象树中的 +）会打开对比对话框：搜索品种，在<strong>添加方式</strong>下选择对比方式
  （涨跌幅、独立坐标、独立副图、价差、比值，或按价格或收益率计算的相关性），想添加多少个都可以。已在对比的品种列在最前面，
  每个都标出其对比方式，并带一个移除按钮。下次打开时，对话框默认使用上次用过的方式。
</p>
<p>
  在 ChartWidget 中，只要有品种以百分比方式对比，价格坐标就会切换为百分比；最后一个对比移除后，恢复为你原来的坐标。
  对数、百分比或指数化到 100 的坐标保持不变；对比期间你自己选择的坐标（状态栏的 % 或 log、图表菜单、设置）会被保留，
  最后一个对比移除后也不例外。这个百分比坐标从不保存：布局和分享链接保留的是你自己的坐标。图例在指标上方列出每个以百分比对比的品种，
  以其线条颜色标记，显示其价格以及在光标所在K线（否则为最后一根）上的涨跌幅，并带一个隐藏用的眼睛按钮和一个移除按钮。
  它的K线按图表的深度获取；图表加载更早的K线时，只补取新增的那一段（数据源没有 <code>fetchHistoryBefore</code> 时，只要还有更早的K线，就按图表的深度逐个重新获取），
  因此它的线与图表从同一处开始。
  在不绘制对比线的图表类型上，ChartWidget 保持你的坐标不变，并把每个对比品种的图例行变暗，并在提示和屏幕阅读器中说明原因；
  回到会绘制对比线的类型时，百分比坐标随之恢复。
</p>

<h3>导出数据</h3>
<p>
  以 CSV 或 JSON 导出K线，每条指标线各占一列，列名与图例中的名称一致。ChartWidget 的图表右键菜单中有
  <strong>导出数据 (CSV)</strong>。带小数的数字写到 15 位有效数字，因此由更小K线累加的成交量写作
  40.37，而不是 40.370000000000005。
</p>
<pre><code>{`chart.exportAllData('csv', 'btc-1h.csv')                 // every bar loaded
chart.exportVisibleData('json', undefined, { indicators: false })
const text = chart.getExportText('csv', { range: 'visible' })
const { bars, columns } = chart.getExportData()          // columns: { name, values }[]`}</code></pre>

<h3 id="pictures">图片、打印与 PDF</h3>
<p>
  把图表作为图片：保存为文件、复制，或读取为 data URL、字节或画布。不另作要求时，图片直接取自图表在屏幕上的画布。
  要求更多像素（<code>pixelRatio</code>）或另一个主题（<code>theme</code>）时，会为图片重新绘制这一帧，
  无论图表本身用什么绘制，都用 Canvas 2D：页面上的图表既不改变尺寸，也不会收到通知。
  给出 <code>width</code> 或 <code>height</code> 时，图表按该尺寸重新布局，它当前显示的K线在那里同样显示，
  然后恢复页面的布局：侧栏里的图表也能得到一张用于幻灯片或纸张的图片。K线的宽度由尺寸决定，
  但不超出一根K线可取的宽度范围：超出时，显示的K线会多一些或少一些，中点大致不变。
  使用自己的尺寸时，图片上没有跟随指针的东西（十字光标、测量），也没有宿主叠在图表上方的画布；
  尺寸容不下绘图区时，不产生图片。<code>type</code> 为 <code>'png'</code>（默认）、<code>'jpeg'</code> 或
  <code>'webp'</code>，后两者可带 <code>quality</code>。
</p>
<pre><code>{`chart.screenshot('btc-1h')                                   // btc-1h.png, as on the screen
chart.screenshot('btc-1h', { pixelRatio: 3, type: 'webp' })  // drawn again at three times the pixels
await chart.copyScreenshot()                                 // a PNG on the clipboard; false where the browser refuses
const url = chart.screenshotDataURL({ theme: 'light' })      // in the light theme; the chart stays as it is
const blob = await chart.screenshotBlob({ type: 'jpeg', quality: 0.9 })
const canvas = chart.toCanvas({ pixelRatio: 2 })             // to draw on, or to read yourself
const slide = await chart.screenshotBlob({ width: 1920, height: 1080 })   // laid out again at that size`}</code></pre>
<p>
  <code>print()</code> 只为图表打开浏览器的打印对话框：打印的页面只有图表的图片，不含它所在页面的任何内容；
  没有可打印的图片时返回 <code>false</code>。<code>toPdf()</code> 给出一页的 PDF，图片无损保存，
  并在页边距内尽量放大。两者都会为纸张重新绘制图表，除非另行指定，否则使用浅色主题和两倍像素。
  <code>chartsToPdf</code> 把多个图表做成一个 PDF，每个一页：价格图表、<a href={href('/docs/finance')}>金融图表</a>，或你自己的画布。
</p>
<pre><code>{`import { chartsToPdf } from '@tradecanvas/chart'

chart.print({ title: 'BTCUSDT, 1h' })
const pdf = await chart.toPdf({ pageSize: 'letter', margin: 12, title: 'BTCUSDT' })   // a Blob
const full = await chart.toPdf({ width: 1123, height: 794 })   // laid out in the page's own shape: as large as its margins allow
const report = await chartsToPdf([chart, equityChart, allocationChart], { title: 'March', theme: 'dark' })`}</code></pre>
<p>
  <code>pageSize</code> 为 <code>'a4'</code>（默认）、<code>'a3'</code>、<code>'letter'</code>、
  <code>'legal'</code>，或以毫米给出的纸张两边长度；<code>orientation</code> 为
  <code>'landscape'</code>（默认）或 <code>'portrait'</code>；<code>margin</code> 以毫米为单位。
  PDF 本身不含文字，因此不需要字体：图表上的文字都在图片里，任何语言都一样。
  图片限制在浏览器能绘制的范围内（任何一边不超过 16,384 像素，总共约 1600 万像素），所以很大的图表得到的像素比要求的少。
  像素由浏览器的 <code>CompressionStream</code> 无损压缩，目前的浏览器都有它；
  没有它的浏览器得到一张几乎保留全部画面的 JPEG。打印时图片以 <code>data:</code> URL 的形式放进一个框架，
  所以设有内容安全策略的页面必须允许图片使用这类 URL。
</p>
<p>
  图片上有的，就是图表画在自己画布上的内容：绘图区、坐标轴、图例、正在显示的十字光标，
  以及宿主叠在图表上方的画布（除非它被隐藏，或含有来自其他站点的图片，这种图片任何页面都无法读回）。由页面元素构成的部分不在图片上：提示框，以及组件的各个栏和它的指标名称行。
  <code>features.screenshot</code> 关闭时，没有图片、打印和 PDF。ChartWidget 的命令面板中有
  <strong>打印图表</strong>和<strong>将图表保存为 PDF</strong>，还有
  <code>widget.printChart()</code> 和 <code>widget.saveChartPdf()</code>，两者都以图表的品种和周期命名，
  没有可打印或可保存的内容时显示一条提示；它们随 <code>screenshot</code> 开关一起开关。
</p>

<h3 id="no-page">不依赖页面绘制图表</h3>
<p>
  <code>renderPriceChart</code> 在没有页面的地方，把价格图表画到你自己的 2D 上下文上：
  在 Node 中创建的画布，用于邮件、报告或机器人消息里的图片，或 worker 中的
  <code>OffscreenCanvas</code>。它是一帧，组成方式与 <code>Chart</code> 组成自己的帧相同：
  尺寸相同时，它就是页面上的图表在 <code>chart.fitContent()</code> 让所有K线都显示之后（或配合
  <code>visibleRange</code> 时，在 <code>chart.setVisibleRange()</code> 之后），对同样的K线给出的图片。
</p>
<pre><code>{`import { createCanvas, Path2D } from '@napi-rs/canvas'   // or another canvas for Node that has Path2D
import { renderPriceChart } from '@tradecanvas/chart'

const canvas = createCanvas(1920, 1080)
const ctx = canvas.getContext('2d')
ctx.scale(2, 2)                                            // a 960 × 540 chart at twice the pixels
renderPriceChart(ctx, {
  data: bars,                                              // every bar is on view when they fit
  symbol: 'BTCUSDT',
  timeframe: '1d',
  theme: 'light',
  timeZone: 'Asia/Ho_Chi_Minh',
  indicators: [
    { id: 'ema', params: { period: 21 } },
    { id: 'rsi', instanceId: 'momentum' },                 // a pane of its own under the prices
    { id: 'stochastic', pane: 'momentum' },                // in that pane, on its scale
  ],
  drawings: [
    { type: 'horizontalLine', anchors: [{ time: bars[0].time, price: 64000 }], style: { color: '#2266ff' } },
    { type: 'horizontalLine', anchors: [{ time: bars[0].time, price: 70 }], paneId: 'momentum' },  // on that pane
  ],
  markers: [{ time: bars[40].time, price: bars[40].low, direction: 'long', confidence: 0.8, source: 'strategy', label: 'Buy' }],
  path2D: Path2D,                                          // Node has no Path2D of its own
}, { width: 960, height: 540 })
const png = canvas.toBuffer('image/png')`}</code></pre>
<p>
  决定图表外观的选项与 <code>Chart</code> 的相同：<code>chartType</code> 和
  <code>chartTypeOptions</code>、<code>theme</code>、<code>font</code>、<code>overrides</code>、
  <code>density</code>、<code>logScale</code>、<code>numberLocale</code>、<code>priceFormat</code>、
  <code>watermark</code>，以及用来去掉成交量、网格、某条坐标轴或图例的 <code>features</code>。
  页面上的图表通过调用得到的东西，这里作为选项传入：<code>data</code>、
  用于图例的 <code>symbol</code> 和 <code>timeframe</code>、<code>indicators</code>、
  <code>drawings</code>（形式与 <code>addDrawing</code> 接收的相同）、<code>markers</code>（形式与
  <code>addSignalMarker</code> 接收的相同）、<code>visibleRange</code>（显示的第一根和最后一根K线的时间）、
  <code>pricePrecision</code>、<code>timeZone</code>（不设时为机器自己的时区：请指定读者所在的时区）和
  <code>symbolSeries</code>（其他品种的K线，供
  <code>'compareSymbol'</code>、<code>'spread'</code> 和各相关性指标使用）。
  指标的写法与保存的布局中的相同，所以 <code>chart.getIndicatorSetup()</code> 和
  <code>chart.getDrawings()</code> 可以原样传入，指标窗格上的画线也随之传入：有人在浏览器里设置好的图表，可以在服务器上重新画出来。
  <code>plugins</code> 接收你自己的指标、图表类型、画线工具或叠加层。
</p>
<p>
  它按上下文自己的单位绘制你给出的尺寸，画在主题的底色上：需要更多像素时，先缩放上下文。
  K线用 <code>Path2D</code> 绘制，而 Node 没有它：
  <code>@napi-rs/canvas</code> 和 <code>skia-canvas</code> 各自导出了自己的，作为
  <code>path2D</code> 传入；worker 有自己的。文字使用主题的字体，所以请用 <code>font</code>
  指定一种你的画布有的字体。没有东西跟随指针：没有十字光标、倒计时和提示框。订单和持仓、提醒、对比线、
  成交量分布和市场轮廓、交易时段着色以及市场的涨跌停价，目前还不能这样绘制。金融图表由
  <code>renderFinanceChart</code> 以同样的方式绘制，<code>imagesToPdf</code> 把这样生成的图片放进 PDF。
</p>
<p>
  选项有问题时，会在绘制任何内容之前按选项名指出：不认识的指标、主题或时区，两个指标使用同一个
  <code>instanceId</code>，以及超出允许范围的数字，抛出 <code>RangeError</code>；类型不对的选项抛出
  <code>TypeError</code>。不成其为K线的K线会被略去，与图表的做法相同。
  上下文保持原来的状态；如果你的插件在绘制时抛出错误，请在另一个上下文上绘制下一个图表。
</p>

<h3>成交量分布（Volume Profile）</h3>
<p>
  在可见范围内按价格分组统计成交量的水平直方图。默认关闭——
  可通过代码或组件的设置面板开启：
</p>
<pre><code>{`chart.setVolumeProfileVisible(true)
chart.setVolumeProfileConfig({
  buckets: 48,        // resolution of the histogram
  widthRatio: 0.18,   // % of chart width
  opacity: 0.32,
  highlightPoC: true, // mark the highest-volume bucket
})`}</code></pre>

<h3>波段标记（枢轴点）</h3>
<p>
  用小三角形标出分形波段高点 / 低点（▼ 位于已确认的枢轴高点上方，▲ 位于枢轴低点下方）。
  强度参数决定两侧各需要有多少根更低的K线。可在设置面板中切换，或者：
</p>
<pre><code>{`chart.setPivotMarkersVisible(true)
chart.setPivotMarkersConfig({ left: 5, right: 5, showLabels: true })

// market-structure labels (HH / HL / LH / LL) instead of price
chart.setPivotMarkersConfig({ structureLabels: true })

// pure detection + classification are exported
import { findPivots, classifyPivots } from '@tradecanvas/core'
const pivots = findPivots(bars, 5, 5)        // [{ index, price, type }]
const structure = classifyPivots(pivots)     // adds label: 'HH'|'LH'|'HL'|'LL'`}</code></pre>

<h3>交易时段着色（常规交易时段）</h3>
<p>
  把常规交易时段以外的K线（盘前 / 盘后或隔夜休市）调暗，让常规交易时段更加醒目。
  默认使用美股常规交易时段（纽约时间 09:30–16:00，已考虑夏令时）；
  可以用“一天中的分钟数”加上市场时区来配置时间窗口。
  如果某个品种的数据源提供了交易时段信息，会自动设置。
</p>
<pre><code>{`chart.setSessionShadingVisible(true)
chart.setSessionShadingConfig({
  startMinute: 9 * 60 + 30,     // 09:30
  endMinute: 16 * 60,           // 16:00 (end-exclusive; end < start wraps midnight)
  timeZone: 'America/New_York', // or tzOffsetMinutes: -300 for a fixed offset
})`}</code></pre>
<p>
  <strong>延长交易时段。</strong>关闭后，品种常规交易时段（按其 <code>timeZone</code> 计算的
  <code>SymbolInfo.sessions</code>）以外的K线会离开图表；它们会被暂存起来，实时K线和历史分页也是如此，
  重新开启后即恢复。日线及更长周期的K线保持不变。
</p>
<pre><code>{`chart.setSymbolInfo({ symbol: 'AAPL', timeZone: 'America/New_York', sessions: [{ start: '09:30', end: '16:00' }] })
chart.setExtendedHours(false)     // or new Chart(host, { extendedHours: false })
chart.isExtendedHoursVisible()`}</code></pre>
<p>
  <strong>交易日。</strong>跨越午夜的交易时段（CME 芝加哥时间 17:00 至 16:00）从开盘时刻开始交易日。此时，每天、每周或每月重新开始的指标（Session VWAP、VWAP 和累计成交量差的 anchor、分时段成交量分布、MTF 均线的日）、前一日价位线以及 market profile 的日都从 17:00 到 17:00，并以结束那天的日期命名。处于一天之内的交易时段仍从午夜开始。日K线和由成交构建的日仍按时区的午夜计算。图表显示交易所时间时（<code>setTimeZone('exchange')</code>，或直接写交易所的时区），图表的日分隔线也从那里开始；在其他时区下，一天从午夜到午夜。
</p>
<pre><code>{`chart.setSymbolInfo({ symbol: 'ES', timeZone: 'America/Chicago', sessions: [{ start: '17:00', end: '16:00' }] })
// Session VWAP、svp、前一日价位线：从 17:00 到 17:00

import { tradingDayStart } from '@tradecanvas/chart'
tradingDayStart([{ start: '17:00', end: '16:00' }])   // 1020: minutes after midnight
tradingDayStart([{ start: '09:30', end: '16:00' }])   // null: midnight`}</code></pre>

<h3>前一周期高低点（PDH / PDL / PDC）</h3>
<p>
  将前一日（或前一周）的最高价、最低价、收盘价以及当前周期的开盘价绘制为带标签的水平线——
  这正是日内交易者关注的支撑 / 阻力位。可在设置面板中切换，也可以直接调用：
</p>
<pre><code>{`chart.setPeriodLevelsVisible(true)
chart.setPeriodLevelsPeriod('week')   // 'day' (PDH/PDL/PDC) | 'week' (PWH/PWL/PWC)

// pure computation is exported; the chart passes the exchange's zone (left out, the days are UTC's)
import { computePeriodLevels } from '@tradecanvas/core'
const levels = computePeriodLevels(bars, 'day', 'Australia/Sydney')  // [{ id, label, price }]`}</code></pre>

<h3>市场轮廓（TPO）</h3>
<p>
  一种“价格停留时间”直方图：每根K线会为其价格范围触及的每个价格档位贡献一个 TPO，
  由此显示控制点（Point of Control，成交最密集的价格）和价值区（约 70% 的 TPO，按 Market Profile 的算法从控制点起每次向较重一侧加入两格）。
  它与成交量分布不同——按时间而非成交量加权——并固定在左侧，因此两者可以同时显示。
  默认关闭；可在设置面板中切换，也可以直接调用：
</p>
<pre><code>{`chart.setMarketProfileVisible(true)
chart.setMarketProfileConfig({
  buckets: 48,
  widthRatio: 0.18,
  opacity: 0.32,
  valueAreaPct: 0.7,  // fraction of TPOs in the value area
  highlightPoC: true, // dashed line at the point of control
  valueAreaColor: '#7e57c2', color: '#90a4ae', // 自己的颜色；null：主题的颜色（上涨K线、次要文字）
})

// split into one mini-profile per trading day, in the exchange's zone
chart.setMarketProfileConfig({ splitBySession: true })

// classic TPO letters per session (when zoomed in enough to be legible)
chart.setMarketProfileConfig({ splitBySession: true, letters: true })

// pure computation is exported too; give the sessions the exchange's zone, as the chart does (left out, UTC's days)
import { computeMarketProfile, computeSessionProfiles } from '@tradecanvas/core'
const profile = computeMarketProfile(bars, priceMin, priceMax, { buckets: 48 })
const sessions = computeSessionProfiles(bars, priceMin, priceMax, {}, 'Australia/Sydney')  // per-day TPO`}</code></pre>

<h3>触控与移动端</h3>
<table>
  <thead><tr><th>手势</th><th>操作</th></tr></thead>
  <tbody>
    <tr><td>单指拖动（图表区域）</td><td>平移并移动十字光标</td></tr>
    <tr><td>双指捏合</td><td>以中点为中心缩放</td></tr>
    <tr><td>长按（约 500 ms）</td><td>在K线上固定 OHLC 提示（相当于移动端的 Alt+点击）</td></tr>
    <tr><td>在价格轴 / 时间轴区域内单指拖动</td><td>缩放对应的坐标轴</td></tr>
    <tr><td>轻点</td><td>点击：<code>click</code>、<code>barClick</code>、信号标记；点在绘图上则选中它</td></tr>
    <tr><td>双击轻点</td><td>双击：在坐标轴上则重置该轴；在绘图上则打开其设置</td></tr>
    <tr><td>在绘图上单指拖动</td><td>移动它，或拖动所选绘图的控制点改变形状</td></tr>
    <tr><td>选中绘图工具时：点、点——或按下、拖动、抬起</td><td>放置各点；按下、拖动再抬起，一次画出两点线</td></tr>
    <tr><td>在绘图上长按</td><td>打开它的菜单（相当于右键）</td></tr>
    <tr><td>在提醒线、订单线、括号单线或窗格分隔线上单指拖动</td><td>拖动它</td></tr>
  </tbody>
</table>
<p>
  手指的触及范围比鼠标大：到线约 16 px，到控制点约 22 px，鼠标为 8 px。在可滚动的页面上，<code>pageScroll: true</code> 会把竖直滑动和普通鼠标滚轮留给页面：图表随横向滑动平移，用双指或 Ctrl + 滚轮（触控板捏合）缩放，而按在绘图、线和坐标轴上的操作仍归图表。<code>chart.setPageScroll(on)</code> 可在运行时切换。
</p>
<p>
  当视口宽度小于 640 px 时，弹窗（设置、快捷键列表、命令面板、代码搜索）
  会自动切换为底部抽屉样式，带拖动手柄，并适配安全区域的内边距。
</p>

<h3>测量工具</h3>
<p>
  按住 <kbd>Shift</kbd> 在图表上拖动，即可测量两点之间的K线数 × 价差——
  浮层会显示价格 Δ（绝对值 + 百分比）、K线数量和时间跨度。
  松开鼠标后浮层立即消失，不会保存到状态中。
</p>

<h3>事件</h3>
<p>所有事件都通过 <code>ChartEventMap</code> 提供类型：</p>
<pre><code>{`chart.on('orderPlace', e => /* OrderPlacePayload */)
chart.on('orderModify', e => /* OrderModifyPayload */)
chart.on('signalMarkerAdd', e => /* { marker } */)
chart.on('tradeZoneAdd', e => /* { zone } */)
chart.on('dataUpdate', e => /* setData 和新K线时为 { kind: 'bars', length }；修正K线时为 { kind: 'correction', time, index }；其他情况 kind 为 'alert' | 'bracket' | 'connection' | 'error' */)
chart.on('ordersChange', e => /* { orders } */)
chart.on('positionsChange', e => /* { positions } */)
chart.on('executionFill', e => /* { side, price, quantity, reason, pnl } */)
chart.on('marginCall', e => /* { marginLevel, level, equity, marginUsed }：账户收到了追加保证金通知 */)
chart.on('trades', e => /* { trades, recent }：品种的成交，在被跟随（followTrades、足迹图）或被传入（addTrades）时 */)
chart.on('chartContextMenu', e => /* { area, x, y, price, time } */)
chart.on('stateChange', () => /* 画线、指标、提醒、图表类型或主题可能已变化 */)
chart.on('paneChange', e => /* { instanceId, change: 'collapsed' | 'maximized' | 'order' } */)
chart.on('crosshairMove', e => /* { point, bar, barIndex, time, prevClose }：time 是坐标轴给该柱的时间（在 Renko 上是砖块完成时所在的柱）；prevClose 是前一根绘制柱的收盘价 */)
chart.on('crosshairSync', e => /* { barIndex, bar, time, prevClose }：联动图表的十字线（setCrosshairTime、网格）指向本图的这根柱；离开时 barIndex 为 null。不会作为 crosshairMove 触发 */)
chart.on('legendResize', e => /* { bottom }：图例绘制得更高或更矮，或被隐藏、重新显示；叠在其下方的内容移到 getLegendBottom() */)
chart.on('chartTypeChange', e => /* { type, previous } */)
chart.on('symbolChange', e => /* { symbol, previous } */)
chart.on('marketChange', e => /* { market }: setMarket */)
chart.on('compareChange', e => /* { id, change: 'add' | 'remove' | 'data' | 'visible' }: addCompareSymbol and the rest */)
chart.on('timeframeChange', e => /* { timeframe, previous } */)
chart.on('historyChange', e => /* { canUndo, canRedo } */)
chart.on('drawingSelect', e => /* { ids, primary } */)
chart.on('rendererChange', e => /* { renderer: 'canvas' | 'webgl', reason?: 'unsupported' | 'contextLost' | 'contextRestored' | 'limit' } */)`}</code></pre>
<p>
  放在图例下方的自定义标签从 <code>getLegendBottom()</code> 开始，并随 <code>legendResize</code>
  移动。用 <code>setLegendStack({'{'} width, height {'}'})</code> 告诉图表它们的大小，从绘图区左边缘和该底部量起
  （没有时为 <code>null</code>）：画线的标签，如水平线的价格或持仓的目标，会像避开图例一样避开它们。
  ChartWidget 为其指标行这样做。
  被它们遮住的标签会在自己那一行移到它们旁边；若下方离其线条较近则移到它们下方，否则在空出的情况下放在线条上、靠近价格轴；
  被移动的标签互不重叠，持仓的标签保持价格顺序。
</p>

<h3>为你自己的改动提供撤销</h3>
<p>
  <code>recordUndo</code> 把你的一次改动放进图表的撤销历史，和画线、指标放在一起：Ctrl/Cmd+Z 调用 <code>undo</code>，
  重做调用 <code>redo</code>。针对同一 <code>subject</code>、时间上相近的改动算作一步。ChartWidget 就是这样记录它的设置和图表类型的。
</p>
<pre><code>{`const before = panel.color
panel.color = 'red'
chart.recordUndo({ subject: 'panel-color', undo: () => (panel.color = before), redo: () => (panel.color = 'red') })`}</code></pre>

<h3>键盘与屏幕阅读器</h3>
<p>
  获得焦点的图表可以用方向键滚动（按住 Shift 一次十根K线），用 ↑/↓ 或 +/− 缩放，用 Home 和 End 跳到开头和末尾。
  对屏幕阅读器而言，它是一个带摘要（品种、类型、周期、最新价）的应用程序；按键移动视图后，它会说出屏幕上显示的内容，
  逗号和句号键则逐根朗读K线。<code>a11y.labels</code> 把这些文字换成你的语言；<code>a11y: false</code> 则不加这部分。
  <code>scrollBars(n)</code> 和 <code>selectDrawing(id)</code> 用代码完成按键和点击所做的事。
</p>
<pre><code>{`new Chart(host, { a11y: { labels: { role: 'gráfico', summary: '{what}. Último precio {close}.' } } })`}</code></pre>
<p>
  来自指针的价格可以用 <code>chart.roundPrice(price)</code> 对齐到市场的价格刻度：
  取品种 <code>minTick</code> 的整数倍，未设置时按品种的价格精度取整。ChartWidget 的菜单、下单窗口和画线设置的 Coordinates 标签页都会这样做。
  <code>chart.getPriceStep()</code> 返回这个步长本身。
</p>

<h2>ChartWidget</h2>
<p>为 <code>Chart</code> 包上一套完整界面。<code>widget.getChart()</code> 返回同一个实例。</p>

<pre><code>{`import { ChartWidget } from '@tradecanvas/chart/widget'

const widget = new ChartWidget(host, {
  symbol: 'BTCUSDT',
  timeframe: '5m',
  theme: 'dark',
  adapter: new BinanceAdapter(),   // 或 feed：图表从中拉取数据的 DataFeed（见“实时数据”）
  historyLimit: 500,
  trading: true,
  features: { 'toolbar.replay': false },   // 组件的开关：见“定制”
  onReady: (chart, widget) => { /* once built, just after new ChartWidget() returns */ },
})

widget.getChart().setData(...)
widget.destroy()`}</code></pre>

<h3 id="bars">各个栏</h3>
<table>
  <thead><tr><th>栏</th><th>包含的内容</th></tr></thead>
  <tbody>
    <tr><td>工具栏</td><td>
      品种及其信息；周期（固定的周期显示为按钮，另有一个按单位列出全部周期的菜单，从分钟到月，每项带一个星标，点它即可固定）；
      以图标显示的图表类型；指标（一个对话框，见<a href={href('/docs/indicators')}>指标</a>），以及配置了数据适配器时的对比；撤销和重做。右侧依次是：布局、K线回放、一个交易菜单（新建委托、做多和做空括号单、
      盘口深度和账户面板），然后是截图、设置、主题和全屏；没有按钮栏时（在手机上，或设置
      <code>{`features: { dock: false }`}</code> 时）还有提醒和对象树。放不下的部分收进“更多”。
    </td></tr>
    <tr><td>画线工具</td><td>
      每个分组的菜单都标出其中工具的快捷键（Alt+T 为趋势线），每一行都有一个星标，可把该工具固定到顶部。底部依次是：
      画线样式、磁吸、橡皮擦、区域缩放、保持画线模式、锁定、隐藏，以及垃圾桶按钮：它的菜单可删除绘图、指标或两者，并显示各自的数量，作为一步撤销。
      磁吸、锁定和隐藏按钮的角上各有一个菜单（也可右键或按方向键打开）：磁吸的菜单选择弱或强，按钮则以所选强度开启或关闭磁吸；
      锁定的菜单锁定绘图、持仓和订单，或全部；隐藏的菜单隐藏绘图、指标、持仓和订单，或全部，并勾选已隐藏的项。
      菜单选中什么，按钮此后就做什么。隐藏指标只隐藏当时显示的那些，再次显示时也只恢复它们。
    </td></tr>
    <tr><td>状态栏</td><td>
      区间预设和跳转到日期；市场状态、连接状态、一个按显示时区走的时钟（点击它会打开可选的时区列表），以及价格轴的
      <code>%</code> · <code>log</code> · <code>auto</code> 切换按钮。
    </td></tr>
    <tr><td>选中画线上方</td><td>
      颜色、线宽和线型、设置、提醒、锁定、更多和删除。按住工具栏的拖动柄把它拖开，它就留在那里，下一个画线也是如此；
      无论画线在哪个窗格，它都停在价格窗格的顶部附近，不会挡住刚画的内容（图表较窄时停在底部）；双击拖动柄可让它回到原位。
    </td></tr>
    <tr><td>停靠区</td><td>
      外侧边缘的一条按钮栏，每个面板一个按钮：自选列表、提醒、对象树、数据窗口和品种信息。见<a href="#dock">停靠区</a>。
    </td></tr>
  </tbody>
</table>

<h3 id="dock">停靠区</h3>
<p>
  组件的面板位于图表旁边，一次显示一个，从外侧边缘的按钮栏打开（组件左右镜像时位于左侧）。按下按钮栏上的按钮会打开对应的面板，
  如果它正是打开着的那个，则将其关闭；每个面板的关闭按钮也能关闭它。面板不会自动打开：在打开某个面板之前，空间都留给图表
  （在代码中用 <code>widget.openPanel('watchlist')</code> 打开）。拖动面板的边缘，或在边缘上按方向键，可把宽度设为 233 到 377 px（初始为 262），
  宽度保存在当前浏览器中；面板最多占这一行的 38.2%，其余留给图表。
</p>
<p>
  在手机上，或组件宽度小于 641 px 时，没有按钮栏：面板从底部升起，覆盖在图表上，一开始是关闭的，按 Escape 即可关闭；
  组件变窄时（例如旋转平板）已打开的面板会关闭。此时提醒和对象树从工具栏打开，
  品种信息从品种旁的 <strong>ⓘ</strong> 打开，任何面板也都可以由你自己的代码打开。<code>ChartWidgetGrid</code> 中的图表各自没有按钮栏，
  除非它的 <code>widget.features</code> 打开了 <code>dock</code>。
</p>
<p>
  用 <code>addDockPage</code> 可以把你自己的页面放进同一个停靠区：它的按钮排在按钮栏上内置按钮之后，你的元素位于停靠区的标题
  （页面名称和关闭按钮）下方，使用组件的 <code>--tcw-*</code> 令牌。<code>openPanel(id)</code> 打开它，<code>getOpenPanel()</code>
  报告它，每次打开、获得尺寸之后都会调用 <code>onShow</code>。<code>remove()</code> 移除它，如果它正打开着则先关闭。
  与内置面板一样，手机上没有按钮栏：请从你自己的控件打开它。若 id 已被内置面板或另一个页面占用，则返回 <code>null</code>。
  无论打开的面板如何变化（按钮栏、关闭按钮、你的代码、组件变窄），<code>onPanelChange</code> 选项都会收到打开的面板的 id，
  或 <code>null</code>。
</p>
<pre><code>{`widget.openPanel('watchlist')   // 'watchlist' | 'alerts' | 'objectTree' | 'dataWindow' | 'symbolInfo' | 'depthLadder' | 'tape', or a page's id; false if not there
widget.getOpenPanel()           // the panel open, or null
widget.closePanel()

const figures = document.createElement('div')
const page = widget.addDockPage({
  id: 'figures', label: 'Key figures', icon: 'info', element: figures,   // icon: a built-in name or an <svg> of yours
  onShow: () => drawFigures(figures, widget.getSymbol()),
  onHide: () => {},
})
widget.openPanel('figures')
page.remove()

new ChartWidget(host, { onPanelChange: (panel) => keepOpenPanel(panel) })   // 'figures', 'watchlist'… or null

new ChartWidget(host, { features: { dock: false } })              // no rail: the toolbar opens the panels
new ChartWidget(host, { features: { 'dock.dataWindow': false } })  // no button for the data window`}</code></pre>

<h3 id="search-dialogs">搜索代码、对比和跳转到</h3>
<p>
  <strong>搜索代码</strong>可以从工具栏上的品种或 <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>P</kbd> 打开，
  也可以直接在图表上输入一个字母打开，并以该字母开始搜索。还没有输入时，它列出你的 <code>symbols</code>；
  输入后，每当停顿下来，它就调用数据源的搜索（<code>searchSymbols</code>，或适配器的搜索）。每一行开头是一个标记
  （品种的 logo，没有时是代码的首字母，用该类别的颜色），然后品种、名称、类别和交易所分列显示，图表当前的品种会被标出。
  在手机上，交易所显示在代码下方，因此较长的名称（SIMULATED、ALL VENUES）能完整显示，也能区分两个交易所的行。标签可以只看一种类别（股票、加密货币），输入时它们保持不动；结果来自两个或更多交易所时，旁边的列表可以只看其中一个。
  两者都只筛选手头已有的结果，不会重新搜索：一次搜索返回一页结果（适配器的搜索会请求 50 个），所以输入 <code>V</code>
  后选 HNX，显示的是其中的 HNX 品种，而不是所有带 V 的 HNX 品种。列表最多显示最匹配的 200 行，下方一行会说明还有多少个可以继续输入来缩小。没有搜索时，输入会按代码和名称查找你的品种，带不带越南语声调都可以
  （<code>ngan hang</code> 能找到“Ngân hàng”）。<code>{`features: { symbolTyping: false }`}</code> 让在图表上输入的字母不再打开搜索。
</p>
<p>
  把 <code>symbols</code> 写成 <code>SymbolInfo</code>，列表一打开就有名称、类别、交易所和 logo；图表还不知道时，
  工具栏上的品种和品种信息面板也从这里取名称和交易所。数据源的搜索结果优先于这些信息，但保留你的 logo；
  图表对自身品种的了解只为搜索补上缺少的名称或 logo，因为它对类别和交易所的叫法可能和你的列表不同（用 stock 而不是 Cổ phiếu，用券商名代替交易所）。这里给出的价格步长和交易时间不会用到图表上：它们来自适配器的
  <code>resolveSymbol</code> 或 <code>chart.setSymbolInfo</code>。
</p>
<pre><code>{`new ChartWidget(el, {
  symbols: [
    { symbol: 'VNM', description: 'Vinamilk', type: 'stock', exchange: 'HOSE', logo: '/logos/vnm.svg' },
    'FPT',   // 只给代码，和以前一样
  ],
})`}</code></pre>
<p>
  品种上的 <code>last</code> 价格和当日 <code>changePercent</code>，无论随 <code>symbols</code> 提供还是在搜索结果中给出，
  都显示在该行末尾各自的两列中（在手机上，涨跌幅位于价格下方），涨跌幅使用上涨或下跌的颜色；列出的行都没有这两项时，
  这两列不显示。数字按品种的 <code>pricePrecision</code> 位小数书写，没有时按数值大小，并使用组件的数字区域设置；文本按原样书写。
  组件不会获取其中任何一项：由你的应用提供它已有的数据。搜索给出的数值随其结果一起显示，不会保留到下次打开搜索。
</p>
<pre><code>{`widget.setSymbols([
  { symbol: 'BTCUSDT', exchange: 'Binance', last: 61668.46, changePercent: 0.37 },
  { symbol: 'VCB', exchange: 'HOSE', last: 61.2, pricePrecision: 2, changePercent: -0.65 },
])`}</code></pre>
<p>
  <code>logo</code> 可以是 <code>https:</code> 或 <code>http:</code> 地址、你网站上的路径、<code>blob:</code> URL，
  或写在 <code>data:</code> 里的图片（PNG、JPEG、GIF、WebP、AVIF 或 SVG）；其他一律忽略。它只会作为图片加载，
  不带 referrer，所以页面的 <code>img-src</code> 策略必须允许它的主机；加载失败时显示首字母。首字母的颜色来自 <code>--tcw-kind-1</code> … <code>--tcw-kind-5</code>（股票、期货、指数、加密货币和永续合约、外汇，用英语、越南语、日语、中文或韩语写都可以；权证用期货的颜色，基金和 ETF 用指数的颜色，债券用外汇的颜色；其他类别按名称分到一种），深色和浅色主题各有一套。
</p>
<p>
  一旦搜索告知过某个品种，数据源给的名称不只用在搜索结果里，也用在搜索打开时的列表上。不是文本的名称、类别、交易所或
  logo（JSON 数据源的 <code>null</code>、数字形式的交易所代码），无论出现在数据源的结果里还是图表的信息里，都视为没有给出：既不显示，也不会抹掉你给的信息。品种只显示代码，
  不带冒号前的交易所名（<code>BINANCE:BTCUSDT</code> 显示为 BTCUSDT，<code>HYPERLIQUID:xyz:NVDA</code> 显示为 NVDA），在工具栏、图例、各行和信息面板中都是如此：数据源没有给出交易所时，交易所名放进交易所一列，悬停时显示完整的品种；在手机上，类别标签排成一行滚动，后面还有标签的
  那一端会渐隐。图表对自身品种的了解，在属于同一个品种时（不分大小写，冒号前有没有交易所名都可以），或在切换品种之后
  才设置时，会作为工具栏和信息面板上品种的名称，所以数据源自己的写法（<code>BTCUSD</code> 写作 <code>BTC-USD</code>）也算数。
</p>
<p>
  <strong>对比</strong>是同一个对话框，只是在搜索框下方多了<strong>添加方式</strong>，并把已在对比的品种列在最前面
  （见<a href="#comparing-symbols">品种对比</a>）。
</p>
<p>
  <strong>跳转到</strong>（状态栏上的日历、<kbd>Alt</kbd>+<kbd>G</kbd> 或图表菜单）有两个标签页。<strong>日期</strong>把某一天某一时刻的K线移到中间；
  <strong>自定义范围</strong>把两个这样的时刻之间的K线铺满整个宽度，初始值为屏幕上当前显示的K线。输入框下方的月历会填入正在编辑的日期框，
  选好范围的起点后会转到终点。日线及更长周期无需填写时间，今天之后的日期不能选。日期和时间按显示时区解读。
</p>

<h3>组件快捷键</h3>
<table>
  <thead><tr><th>快捷键</th><th>操作</th></tr></thead>
  <tbody>
    <tr><td><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd></td><td>命令面板：组件自身的命令及其快捷键（跳转、重置视图、保存布局、各个面板……）、画线工具、图表类型、周期和指标；最近用过的排在最前</td></tr>
    <tr><td><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>P</kbd></td><td>代码搜索：你的品种列表，输入时则调用数据源的搜索</td></tr>
    <tr><td><kbd>A</kbd>–<kbd>Z</kbd></td><td>搜索品种，从输入的字母开始（设置 <code>{`features: { symbolTyping: false }`}</code> 可关闭）</td></tr>
    <tr><td><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>S</kbd></td><td>保存布局（首次保存时会询问名称）</td></tr>
    <tr><td><kbd>0</kbd>–<kbd>9</kbd></td><td>输入周期（<code>5</code>、<code>15m</code>、<code>1h</code>、<code>1D</code>）后按 Enter（设置 <code>intervalTyping: false</code> 可关闭）</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>T</kbd> / <kbd>H</kbd> / <kbd>J</kbd> / <kbd>V</kbd> / <kbd>C</kbd> / <kbd>F</kbd></td><td>趋势线、水平线、水平射线、垂直线、十字线、斐波那契回撤</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>R</kbd></td><td>重置视图：显示全部K线，价格坐标随之适配</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>I</kbd></td><td>反转价格坐标</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>G</kbd></td><td>跳转到日期</td></tr>
    <tr><td><kbd>?</kbd></td><td>快捷键列表，可按功能或按键搜索</td></tr>
    <tr><td><kbd>Alt</kbd> + 点击图表</td><td>在鼠标所在K线上固定 OHLC 提示（同时显示与实时十字光标的差值）</td></tr>
    <tr><td>在图表上按住鼠标</td><td>按住期间显示鼠标所在K线的浮动 OHLCV 提示：它跟随鼠标，图表不平移（<code>{`chartOptions: { features: { crosshairTooltip: true } }`}</code> 让它在鼠标仅悬停时也跟随，<code>false</code> 则从不显示）</td></tr>
    <tr><td><kbd>Esc</kbd></td><td>取消固定提示 / 取消当前画线</td></tr>
    <tr><td><kbd>Shift</kbd> + <kbd>←</kbd> / <kbd>→</kbd></td><td>回放后退 / 前进一步</td></tr>
    <tr><td><kbd>Space</kbd></td><td>播放或暂停回放（在图表或进度条上；回放之外适配图表）</td></tr>
    <tr><td><kbd>Esc</kbd></td><td>停止选择回放起点K线</td></tr>
    <tr><td>点击工具栏中的品种</td><td>打开代码搜索弹窗</td></tr>
    <tr><td>点击工具栏中的播放按钮</td><td>打开K线回放进度条（播放 / 单步 / 跳转 / 速度）</td></tr>
  </tbody>
</table>
<p>
  运行时可用 <code>widget.setSymbols(['BTCUSDT', 'ETHUSDT', …])</code> 更换可搜索的品种，和 <code>symbols</code> 一样，
  可以是代码或 <code>SymbolInfo</code>。由 <code>symbols</code> 生成的自选列表（没有 <code>lists</code>，也不保存）
  会被换成这些品种，并为每一个请求行情：如果是来自服务器的长列表，请给自选列表单独的列表。
</p>
<pre><code>{`const widget = new ChartWidget(el, {
  adapter: feed,
  watchlist: { lists: [{ id: 'main', name: '主列表', symbols: ['VNM', 'FPT'] }] },
})
widget.setSymbols(await loadMarkets())   // 来自你服务器的 SymbolInfo[]：搜索打开时列出它们，自选列表不变`}</code></pre>

<h3>数据窗口</h3>
<p>
  一个浮动的读数面板，显示鼠标所在K线的精确 O/H/L/C/V、K线涨跌，以及每个已添加指标的数值——
  移动十字光标时实时更新。可从命令面板中切换（<kbd>Ctrl/⌘ K</kbd> →
  “显示/隐藏数据窗口”）。在触摸屏上，轻触图表即可把十字光标放到一根K线上。
  价格、涨跌和价格窗格上指标的数值按图表书写价格的方式显示；独立窗格中指标的数值
  与其图例行一致；全部使用图表的数字格式。
  对比、价差或比率，以及位于独立刻度上的线，按其数值大小所需的小数位显示，而不是图表价格的小数位。
  在 Renko、Kagi 等类型上，数据窗口显示指针下的砖块及其相对前一块砖的变化。
</p>

<h3>可分享视图（深层链接）</h3>
<p>
  把整个视图——品种、周期、图表类型、价格坐标、指标（含参数）、画线，以及相对默认值改过的
  图表设置（时区和数字格式除外）——编码为一个紧凑的、可安全放入 URL 的字符串，用于深层链接。设置 <code>shareUrl: true</code> 后，
  组件会在加载时恢复 <code>#tcw=…</code> 哈希，命令面板中的“分享视图”操作
  会把链接复制到剪贴板。
</p>
<pre><code>{`const widget = new ChartWidget(host, { shareUrl: true })

const token = widget.exportState()      // portable string
await widget.importState(token)         // restore a view
await widget.copyShareLink()            // copy "<url>#tcw=<token>"`}</code></pre>

<h3>命名布局</h3>
<p>
  工具栏上的布局按钮会以一个名称保存图表：品种、周期、价格坐标、图表类型、指标、画线、提醒和
  <a href="#chart-settings">图表设置</a>（不包括主题、时区和数字格式，这些由查看者自己决定）。可从该按钮的菜单中打开、重命名和删除布局；
  当前打开的布局会在变化时自动保存，按 <kbd>Ctrl/⌘ S</kbd> 也可以保存。
  除非你提供一个 <code>storage</code>，布局都保存在当前浏览器的 <code>localStorage</code> 中。
  <code>storage</code> 由四个方法组成，每个方法都可以返回 promise。
</p>
<pre><code>{`import { ChartWidget, type LayoutStorage } from '@tradecanvas/chart/widget'

const server: LayoutStorage = {
  list: () => api.get('/layouts'),              // [{ id, name, symbol, timeframe, updatedAt }]
  load: (id) => api.get(\`/layouts/\${id}\`),     // { ...summary, content } 或 null
  save: (layout) => api.put(\`/layouts/\${layout.id}\`, layout),
  remove: (id) => api.delete(\`/layouts/\${id}\`),
}

const widget = new ChartWidget(host, {
  layouts: { storage: server, autoSave: true, openLast: true },  // 设为 false 则不启用
})

const layouts = widget.getLayoutSession()!
await layouts.saveAs('Swing BTC')
await layouts.open(id)
layouts.current()          // { id, name, … } 或 null
layouts.setAutoSave(false)

// 只取内容本身，可以存放在任何地方
const json = widget.getLayoutContent()
await widget.applyLayoutContent(json)`}</code></pre>
<p>
  内置两种存储：<code>localStorageLayouts(prefix)</code> 和 <code>memoryLayouts()</code>。
  读取已保存的内容时会做防御性校验：无法解析的布局会被拒绝，而不会只应用一半。
  每个布局都会记录自己的 <code>kind</code>（<code>'chart'</code> 或 <code>'grid'</code>），
  因此图表组件和网格可以共用一个存储，各自只列出自己的布局。保存、打开和自动保存会逐个依次执行，
  因此保存绝不会写入在它之后打开的布局。
</p>

<h3 id="chart-settings">图表设置</h3>
<p>
  设置对话框中的开关和选项（成交量分布和市场轮廓、摆动点标记、交易时段阴影、前一周期价位、网格、
  图例、十字光标、价格坐标、时区、数字格式）就是组件的图表设置。用 <code>getSettings()</code>
  读取（返回一份副本）；用 <code>setSettings(patch)</code> 修改其中一部分，它会丢弃无法识别的内容，
  把数值限制在对话框的范围内，并且不记录撤销步骤；用 <code>onSettingsChange(listener)</code>
  监听每次变化，它返回一个用于停止监听的函数。对话框点“确定”关闭时调用一次，点“取消”或没有任何
  改变时不会调用。图表还没有K线时，<code>setSettings</code> 会保持自动缩放开启：关闭它是固定屏幕上的
  价格范围，而此时还没有范围。因此 <code>onSettingsChange</code> 给出的设置（拖动价格轴后自动缩放为关闭）
  可以在构造函数之后立即安全地传回。设置 <code>persistSettings: true</code> 后，组件会把它们保存在当前浏览器中，
  下次访问时恢复。
</p>
<pre><code>{`const widget = new ChartWidget(host, {
  chartOptions: { timeZone: 'UTC' },
  persistSettings: true,            // 或 { key: 'myapp:settings' }
})

widget.setSettings({ volumeProfileVisible: true, timezone: 'exchange' })
widget.getSettings().timezone       // 'exchange'

const stop = widget.onSettingsChange((settings) => {
  api.put('/me/chart-settings', settings)   // 比如存到你的服务器
})
stop()`}</code></pre>
<p>
  <code>getSettings()</code> 也会读回直接在 <code>getChart()</code> 上设置的内容，
  因此布局或链接会按实际情况保存。图表通过
  <code>isVolumeVisible()</code>、<code>isLegendVisible()</code>、
  <code>isBarCountdownVisible()</code>、<code>isIndicatorValueLabelsVisible()</code>、
  <code>isLeftPriceScaleVisible()</code>、<code>getMarketProfileConfig()</code>、
  <code>getDepthHeatmapConfig()</code>、<code>getPivotMarkersConfig()</code> 和
  <code>getPeriodLevelsPeriod()</code> 给出这些设置，各叠加层另有自己的 <code>is…Visible()</code>。
</p>
<ul>
  <li><strong>persistSettings</strong> 按浏览器保存用户相对你的值所做的改动。保存的值优先于
    <code>chartOptions</code>，“重置”则回到你的值。它不保存对数和自动缩放这两个标志，也不保存
    各图表类型自己的设置（如 Renko 砖块大小），这些属于图表本身的状态。页面上的每个组件请各用
    一个 <code>key</code>；网格会自动为它的每个图表分配一个。它分不清改动来自谁：你用
    <code>setSettings</code> 设置的值（比如在 <code>onReady</code> 里），以及打开的布局带来的设置，
    也会被当作用户的选择保存下来，并在下次访问时优先于 <code>chartOptions</code>，即使你的代码已不再设置它们。
    把某项设回你在 <code>chartOptions</code> 中的值，它就不再被保存。打开的分享链接带来的设置是别人的选择：
    只在那次访问中生效，不会被保存，也不会调用 <code>onSettingsChange</code> 的监听器（下一次改动会一并告知）。</li>
  <li><strong>命名布局</strong> 保存全部设置，但时区和数字格式除外，它们由查看者自己决定；自动缩放也除外，
    在价格轴上拖动一下就会关闭它。在布局的 JSON 中，它们位于 <code>settings</code> 下，只有价格刻度及其翻转
    各有自己的字段，图表类型自己的设置则在图表状态中。
    在此之前保存的布局不含这些设置，打开时设置保持不变。旧版本的库打开新布局时会忽略它们，
    其自动保存会把布局写回且不再包含它们。</li>
  <li><strong>分享链接</strong> 携带发送者相对默认值改过的设置，但不含时区、数字格式和自动缩放。
    链接中图表类型自己的设置只作用于发送者设置过的类型和正在显示的类型（发送者未改动时即为默认值）；查看者对其他类型的设置保持不变。
    对于由你的 <code>features</code> 决定初始状态的开关（图例、成交量、K 线剩余时间、指标数值标签），
    默认值就是 <code>features</code> 设定的状态，因此发送者的应用关闭的开关不会作为改动发出。</li>
  <li><strong>已关闭的功能</strong>：当你的 <code>features</code> 关闭了图例、成交量、K 线剩余时间或对数刻度时，
    无论是保存的、分享的、打开的、设置的值，还是应用的图表模板，都无法把它们打开；设置对话框中也不再提供图例或成交量的开关和颜色。</li>
  <li><strong>按品种保存的布局</strong>（<code>persistLayouts</code>）和
    <code>chart.saveState()</code> 包含图表类型自己的设置（这是图表状态的一部分），不包含其他任何设置。</li>
</ul>

<h3>按品种保存的布局</h3>
<p>
  另外，还可以自动把每个品种的指标组合、画线、提醒和图表类型
  持久化到 <code>localStorage</code>：
</p>
<pre><code>{`new ChartWidget(host, {
  symbol: 'BTCUSDT',
  symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
  adapter: new BinanceAdapter(),
  persistLayouts: true,  // or { keyPrefix: 'myapp:', debounceMs: 2000 }
})

// Reset a single symbol's layout
widget.clearSavedLayout('BTCUSDT')`}</code></pre>
<p>
  切换品种和销毁组件时都会立即写入布局，因此用户离开页面时不会丢失任何内容。
  图表设置中，它们只保存图表类型自己的设置；其余的由 <code>persistSettings</code> 保存。
</p>

<h3>拖放导入数据</h3>
<p>
  把 CSV 或 JSON 文件拖到图表上即可立即载入。默认启用——
  设置 <code>dragDropImport: false</code> 可关闭。解析器支持常见的列布局
  （<code>time, open, high, low, close, volume</code>）、
  ISO 8601 时间戳以及 Unix 秒 / 毫秒。
</p>
<pre><code>{`// Programmatic use
import { parseOHLCV } from '@tradecanvas/chart'

const { data, rowCount, skipped } = parseOHLCV(csvText)
chart.setData(data)`}</code></pre>

<h3>周期重采样</h3>
<p>
  用 <code>widget.setData()</code> 传入你最细粒度的序列，工具栏的周期按钮会在客户端
  进行聚合——一份数据驱动所有周期，无需重新请求。只要没有连接实时适配器就会生效；
  设置 <code>resampleTimeframes: false</code> 可关闭。周线默认以周一为起点
  （<code>weekStartsOn: 0</code> 表示周日）。
</p>
<pre><code>{`const widget = new ChartWidget(host, {
  symbol: 'BTCUSDT',
  timeframe: '1h',
  timeframes: ['5m', '15m', '1h', '4h', '1d', '1w'],
})
widget.setData(oneMinuteBars)   // base series; clicking 4h/1d/1w resamples it

// Or build bars yourself
import { resampleBars, timeframeBucketStart } from '@tradecanvas/chart'

const hourly = resampleBars(oneMinuteBars, '1h')   // OHLC merged, volume summed
const days = resampleBars(oneMinuteBars, '1d', { timeZone: 'Asia/Ho_Chi_Minh' })   // from 00:00 there
const dayStart = timeframeBucketStart(trade.time, '1d', { timeZone: 'Asia/Ho_Chi_Minh' })`}</code></pre>
<p>
  分组遵循日历规则：分钟和小时（1h 及更短）从 Unix 纪元起按周期的整数倍向下取整。日、周（从所配置的一周起始日开始）、
  月、季度和年从交易所的午夜开始，能整除一天的小时周期（2h、3h、4h、6h、8h、12h）也一样。对于传给 <code>widget.setData</code> 的K线，
  依据品种的 <code>timeZone</code>（<code>setSymbolInfo</code>），其次是市场的（<code>setMarket</code>），再次是 UTC。
  数据源缺少的周期从其 <code>resolveSymbol</code> 给出的时区的午夜开始，没有则从 UTC 的午夜开始：市场的时区不会移动它们。调整时钟的那一天长 23 或 25 小时。时间戳为 00:00 UTC 的日线被视为其标明的日期，
  因此在 UTC 以西，周一仍留在自己的那一周，周线保持 00:00 UTC 的时间戳。输入的K线永远不会被修改。
</p>
<p>
  无论图表显示哪个时区，日线都显示它所代表的日期：时间戳为 00:00 UTC 的K线显示其 UTC 日期，从交易所午夜构建的K线显示交易所的日期
  （时间轴、十字光标及其卡片、Alt 点击固定的提示框，以及屏幕阅读器读出的K线时间都是如此）。自己构建K线时，<code>timeframeBucketStart(time, timeframe, {'{'} timeZone {'}'})</code> 给出某个时刻所在K线的开始时间。
</p>

<h3>自选列表</h3>
<p>
  停靠区中的一个面板，含多个品种列表，每个品种一行，在列名下显示最新价、涨跌和涨跌幅 %（设 <code>sparkline: true</code> 则以走势图代替涨跌；代码前的交易场所，如 <code>HYPERLIQUID:xyz:</code>，悬停时显示）。列表可在面板菜单中切换、新建、重命名和删除；
  品种可从代码搜索（+）添加，可移除，也可通过拖动或 Alt+↑/↓ 重新排序。各行的报价来自适配器的
  <code>subscribeQuotes</code>、你自己的报价源，或你推送的数据。
</p>
<pre><code>{`const widget = new ChartWidget(host, {
  symbol: 'BTCUSDT',
  adapter: new BinanceAdapter(),               // its quotes fill the rows
  watchlist: {
    lists: [
      { id: 'majors', name: 'Majors', symbols: ['BTCUSDT', 'ETHUSDT'] },
      { id: 'alts', name: 'Alts', symbols: ['SOLUSDT', 'ADAUSDT'] },
    ],
    persist: true,                             // kept in this browser
    onChange: (lists, active) => save(lists),  // or keep them yourself
  },
})

widget.addToWatchlist('BNBUSDT', 'alts')
widget.setActiveWatchlist('alts')
widget.setQuotes([{ symbol: 'AAPL', last: 190.2, prevClose: 188.1 }])   // from your own feed
widget.getQuote('AAPL')`}</code></pre>
<p>
  <code>watchlist: true</code> 仍和以前一样显示一个由 <code>symbols</code> 组成的列表；<code>setWatchlistEntry</code>
  仍可推送某一行的价格、涨跌和走势图。
</p>

<h3>品种信息</h3>
<p>
  停靠区中的一个面板，可从品种旁的 ⓘ、按钮栏或命令面板打开：品种的名称、最新价和涨跌、市场状态及距下次开盘或收盘的倒计时、
  当日开盘价、波动区间、成交量、昨收、买价和卖价、最小变动价位、货币、时区和交易时段，以及新闻。市场休市时，状态栏会显示出来。
</p>
<pre><code>{`new ChartWidget(host, {
  symbol: 'AAPL',
  news: (symbol, limit) => api.headlines(symbol, limit),   // or the adapter's fetchNews
})
widget.toggleSymbolInfo(true)`}</code></pre>
<p>
  新闻标题也会作为标记显示在图表上发布时所在的 K 线处（<code>newsMarks: false</code> 可关闭）；参见交易页的<em>标记</em>。
</p>

<h3>导航、撤销与文字方向</h3>
<p>
  图表上的按钮——缩小和放大、向前和向后滚动（按住会持续滚动）、重置——在鼠标靠近绘图区底边时显示，以免挡住数据，或在其中一个按钮获得焦点时显示
  （<code>navigation: false</code> 可去掉它们）。设置的改动和图表类型的切换可以用 Ctrl/Cmd+Z 撤销，与画线和指标一样。
  在阿拉伯语、希伯来语、波斯语或乌尔都语下，组件会左右镜像（<code>dir: 'auto'</code>；或 <code>'rtl'</code> / <code>'ltr'</code>）；
  图表中的时间仍从左向右推进。
</p>

<h3>收藏的画线工具</h3>
<p>
  把常用的画线工具固定到侧边栏顶部的收藏栏。
  右键点击任意工具（在分组弹出菜单或收藏栏中）即可固定或取消固定；
  该设置会持久化到 localStorage。可用 <code>drawingFavorites</code>
  预设初始收藏：
</p>
<pre><code>{`new ChartWidget(host, {
  drawingFavorites: ['trendLine', 'horizontalLine', 'fibRetracement', 'rectangle'],
})`}</code></pre>
<p>
  侧边栏上的星标按钮会把固定的工具显示为一条浮在图表上的<strong>收藏工具栏</strong>：拖动它的把手可放到图表上任意位置，
  点按工具即可选用，右键单击可取消固定。它是否显示以及停放的位置保存在当前浏览器中，同一页面的所有组件共用这一设置；
  它显示时，侧边栏顶部的固定工具条会让开；其开关关闭时，固定的工具仍留在工具条上。它首次出现在图表顶部居中。
  <code>{`features: { favoritesBar: false }`}</code> 会去掉这条工具栏及其按钮。
</p>

<h3>画线样式与模板</h3>
<p>
  画线侧边栏上的调色板按钮会打开样式浮层——为下一条画线（以及当前选中的画线）选择颜色、
  线宽和线型，还可以保存带名称的<strong>模板</strong>到 localStorage，一键复用。
  对应的代码调用：
</p>
<pre><code>{`chart.setDrawingStyle({ color: '#e8505b', lineWidth: 2, lineStyle: 'dashed' })
chart.getDrawingStyle()
chart.setSelectedDrawingStyle({ color: '#1fa874' })  // restyle the selected drawing`}</code></pre>

<h3>对象树</h3>
<p>
  按钮栏上的图层按钮（没有按钮栏时是工具栏上的）会在停靠区中打开对象树，列出所有已添加的指标（名称与指标标签一致，如 EMA 20、Compare ETHUSDT）和画线。
  指标可以删除；每条画线都可以单独显示 / 隐藏、锁定 / 解锁、设置和删除，
  分组则连同其中的画线一起列出。
  默认启用——设置 <code>objectTree: false</code> 可关闭。画线控制对应以下调用：
</p>
<pre><code>{`chart.getDrawings()                 // DrawingState[] (id, type, visible, locked, intervals)
chart.setDrawingVisible(id, false)  // hide a single drawing
chart.isDrawingShown(id)            // 未隐藏，且在当前周期上显示
chart.setDrawingLocked(id, true)    // lock it from edits
chart.removeDrawing(id)
chart.groupDrawings(ids, 'Weekly levels')  // 一起隐藏、锁定和选中
chart.renameDrawingGroup(groupId, 'Old highs')
chart.getActiveIndicators()         // active indicator instances
chart.updateIndicator(instanceId, { period: 50 })  // re-tune params live
chart.removeIndicator(instanceId)`}</code></pre>
<h3>画线设置与菜单</h3>
<p>
  双击一条画线，或在对象树中点击它的齿轮按钮，即可打开它的设置，分为几个标签页：样式（线条、线端、填充，
  以及工具自身的设置，如斐波那契级别、延伸和标签）、用于可写文字的工具的文本、坐标（按图表时区显示的各个点）
  和可见性（它在哪些周期上显示），底部有模板菜单、取消和确定。
  右键点击画线可打开它的菜单：
  设置、基于其线条的提醒、顺序、分组、锁定、隐藏、创建副本和删除。侧边栏里还有橡皮擦、
  缩放工具，以及可在菜单中选择弱或强的磁吸。底层 API 参见
  <a href={href('/docs/drawing-tools')}>画线工具</a>。
</p>

<p>
  每行指标上的齿轮按钮会打开<strong>设置对话框</strong>，它会读取指标的参数
  （数值、开关、颜色），并通过 <code>updateIndicator</code> 实时应用修改——
  修改周期或颜色时无需先删除再重新添加。
</p>
<p>
  对象树中的<strong>对比</strong>区域与对比对话框一样列出所有对比：每个品种附带其对比方式
  （涨跌幅、独立坐标、独立副图、价差、比值或相关性）和一个移除按钮。
  连接实时适配器时，点击其中的 + 按钮会打开对比对话框。无论哪种方式，组件都会先通过
  <code>adapter.fetchHistory</code> 获取另一品种的 K 线再添加对比；K 线没有取到（请求失败，或此周期没有 K 线）时不会添加任何内容，并以提示说明原因。
  由保存的状态恢复的对比在 K 线加载失败时仍保留在图表上，切换到有 K 线的周期后即会显示。
  切换周期时，对比数据会自动重新获取。对应的代码调用：
</p>
<pre><code>{`widget.addCompareSymbol('ETHUSDT')   // fetches + overlays (needs an adapter)
await widget.addCompareSymbol('ETHUSDT', 'scale')  // its bars first; nothing added if they don't come

// or drive the chart directly with your own data
chart.addCompareSymbol('ETHUSDT', 'ETH', ethBars, '#627eea')
chart.setCompareMode('percent')      // 'percent' | 'absolute'
chart.setScaleMode('percentage')     // each line's change, read on the axis
chart.removeCompareSymbol('ETHUSDT')`}</code></pre>

<h3>价格提醒</h3>
<p>
  除了价格水平，提醒还可以把一条线与另一条线比较（价格穿越移动平均线、MACD 穿越其信号线），
  在若干根K线内（2 到 500 根）涨跌达到一定百分比时触发，只看已收盘的K线（影线刺破后又收回不会触发），
  以及到期失效。组件的提醒面板支持以上全部功能；在代码中，它们是 <code>addAlert</code> 的最后一个参数。
  每次有新价格（来自 <code>setCurrentPrice</code> 或已连接的数据源）时，提醒都会与其监控的线一起检查：
</p>
<pre><code>{`const ema = chart.addIndicator('ema', { period: 50 })
const rsi = chart.addIndicator('rsi')
chart.addAlert(NaN, 'crossingUp', 'above the 50 EMA', 'price', undefined, { target: \`\${ema}:value\` })
chart.addAlert(NaN, 'movesUp', 'pump', 'price', undefined, { percent: 5, bars: 12 })
chart.addAlert(70, 'greaterThan', 'RSI closed above 70', \`\${rsi}:value\`, 'RSI', { onBarClose: true })
chart.addAlert(64_000, 'crossing', 'today only', 'price', undefined, { expiresAt: Date.now() + 86_400_000 })

chart.on('alertExpired', (e) => e.payload)   // it reached its time without firing
chart.on('alertTriggered', (e) => e.payload)  // { id, condition, channel, target?, percent?, bars?, … }`}</code></pre>
<p>
  工具栏中的铃铛按钮会打开浮动面板，用于添加、查看和删除价格提醒；
  提醒触发时会弹出通知。提醒线也可以<strong>拖动</strong>——
  在图表上抓住它并滑动即可修改价格（移动提醒会重新激活它）。默认启用——
  设置 <code>alerts: false</code> 可关闭。也可以通过 <code>Chart</code> API
  和带类型的提醒事件以代码方式控制：
</p>
<pre><code>{`// Add from code (condition: 'crossing' | 'crossingUp' | 'crossingDown'
//                          | 'greaterThan' | 'lessThan')
const id = chart.addAlert(64200, 'crossingUp', 'breakout')
chart.removeAlert(id)
chart.getAlerts()      // PriceAlert[]
chart.saveAlerts('tcw:alerts:BTCUSDT')   // localStorage persistence
chart.loadAlerts('tcw:alerts:BTCUSDT')

// React to triggers
chart.on('alertTriggered', (e) => {
  console.log('hit', e.payload.price, e.payload.message)
})
// also: 'alertAdd' / 'alertRemove' / 'alertUpdate' (fired on drag)

// An alert an indicator sends itself, in its own words (a script's alert()):
// no alert is set for it, and none comes with the alerts feature off or in a replay.
chart.on('indicatorAlert', (e) => {
  console.log(e.payload.name, e.payload.title, e.payload.message)
})

// Indicator alerts: bind to an indicator line via channel '<instanceId>:<key>'.
// In the widget, the alerts panel's source dropdown lists every active line.
const ema = chart.addIndicator('rsi')
chart.addAlert(70, 'crossingUp', 'RSI overbought', \`\${ema}:rsi\`, 'RSI')`}</code></pre>
<p>
  提醒触发时可选择播放声音和 / 或发送桌面通知（两者默认都关闭）。
  <code>sound: true</code> 播放内置提示音；也可以传入 URL 使用自定义声音。
  <code>desktop: true</code> 使用 Notification API，首次使用时会请求权限。
</p>
<pre><code>{`new ChartWidget(host, {
  alertNotifications: { sound: true, desktop: true },
})`}</code></pre>

<h3>功能开关</h3>
<p>139 个开关，全部默认开启，直到被关闭：不带点的名称是一整项功能，在它出现的每个地方关闭；带点的名称是一个位置。开关可在组件运行时切换。完整列表及对应的旧选项见<a href={href('/docs/customization')}>定制</a>。</p>
<pre><code>{`new ChartWidget(host, { features: { 'toolbar.replay': false, 'sidebar.patterns': false, hotkeys: false } })   // 一个按钮、一组绘图工具、所有快捷键

widget.setFeatures({ sidebar: false, statusBar: false })
widget.isFeatureOn('sidebar')    // false
widget.getFeatures()             // 所有开关，开或关`}</code></pre>

<h3>自定义按钮和菜单项</h3>
<p>
  向工具栏添加按钮（内置图标或你自己的元素、文字、开关），并向图表的右键菜单添加菜单项，
  它们会排在组件自带的项目之后。
</p>
<pre><code>{`const news = widget.addToolbarButton({
  id: 'news',
  label: 'News',
  icon: 'bell',            // 或一个 <svg> 元素；或 text: 'News'
  side: 'right',           // 'left' 会与图表控件放在一起
  toggle: true,
  onClick: () => news?.setActive(togglePanel()),
})
news?.setText('3')
news?.remove()

new ChartWidget(host, {
  chartMenuItems: ({ area, price, time }) => area === 'plot' && price !== undefined
    ? [{ label: \`Copy \${price.toFixed(2)}\`, icon: 'check', onSelect: () => copy(price) }]
    : [],
})`}</code></pre>
<p>另外还有工具栏上的菜单按钮、绘图侧栏上的按钮、状态栏上的项目、各个栏和图表上方属于你的位置，以及绘图或指标菜单末尾的菜单项（见<a href={href('/docs/customization#parts')}>定制</a>）：</p>
<pre><code>{`widget.addToolbarDropdown({ id: 'scans', label: 'Scans', icon: 'layers', items: () => [...] })   // 每次打开时重新获取
widget.addSidebarButton({ id: 'ruler', label: 'Ruler', icon: 'ruler', toggle: true, onClick })
widget.addStatusBarItem({ id: 'latency', text: '12 ms', label: 'Latency' })
widget.getSlot('chart')          // 图表上方的一层
widget.addHotkey({ keys: 'Alt+N', label: 'New note', onPress })   // 你自己的快捷键，按键相同时取代组件自带的

new ChartWidget(host, {
  drawingMenuItems: ({ id, type }) => [{ label: 'Share', onSelect: () => share(id) }],
  indicatorMenuItems: ({ instanceId, indicatorId }) => [{ label: 'Explain', onSelect: () => explain(indicatorId) }],
})`}</code></pre>

<h2>ChartWidgetGrid</h2>
<p>
  多个图表组件并排显示，每个都有自己的品种、周期、指标和画线。上方的工具条用于选择排列方式、
  联动各个图表，并把整个网格保存为一个命名布局。最后点击的图表就是当前图表（带边框）。
</p>
<pre><code>{`import { ChartWidgetGrid } from '@tradecanvas/chart/widget'

const grid = new ChartWidgetGrid(host, {
  layout: '2x2',                                   // '1x2'、'2x2'、'3x3'、'1+2'、'1/3'…（完整列表见 ChartGrid）
  widget: { timeframe: '1h' },                    // 作用于每个图表
  adapter: () => new BinanceAdapter(),            // 每个图表一个：一个适配器只维持一条数据流
  // 或 widget: { timeframe: '1h', feed }：一个 DataFeed 服务所有图表
  cells: [{ symbol: 'BTCUSDT' }, { symbol: 'ETHUSDT' }, { symbol: 'SOLUSDT' }, { symbol: 'BNBUSDT' }],
  sync: { crosshair: true, time: false, symbol: false, interval: false, drawings: false, replay: false },
})

grid.setLayout('1x2')
grid.setSync({ interval: true })   // 让其他图表与当前图表保持一致
grid.applyOverrides({ 'grid.vertical.visible': false })   // 所有图表的外观，以及之后添加的图表
grid.setFeatures({ 'toolbar.replay': false })               // 所有图表的开关，以及之后添加的图表
grid.getActiveWidget().getChart()
grid.getLayoutSession()?.saveAs('Majors')

// 所有图表合成一张图片，各在自己的格子里：文件、打印对话框、PDF
grid.screenshot('majors', { pixelRatio: 2 })
await grid.copyScreenshot()                             // 以 PNG 复制到剪贴板
const sheet = await grid.toPdf({ title: 'Majors' })   // 浅色主题、两倍像素，与单个图表的一样

// 每个图表创建时（初始时，以及网格变大时）
new ChartWidgetGrid(host, {
  onChartAdd: (widget, index) => widget.getChart().addIndicator('ema', { period: 21 }),
})`}</code></pre>
<p>
  工具条上的相机按钮通过菜单完成同样的事：把各图表合成的图片保存为文件、复制、打印或保存为 PDF，
  文件以所显示的品种命名（超过三个时为 <code>charts</code>）。<code>picture: false</code> 去掉该按钮；
  图表的 <code>screenshot</code> 开关关闭时它也会隐藏，<code>copyImage</code> 关闭时菜单里没有复制一项。
</p>
<p>
  十字光标同步会在每个图表上显示指针所在的时间；时间同步会让其他图表随正在操作的图表一起滚动和缩放；
  画线会复制到显示同一品种的图表上（开启时会把这些图表的画线合并到一起，不会丢失任何画线）；
  回放同步会把其他图表回放到与正在回放的图表相同的时间（K线比回放步长更长的图表会显示包含该时间的整根K线）。
  网格缩小时被移除的图表会被收起并保留在已保存的布局中，网格再次变大时会原样恢复；
  全新的图表在品种和周期处于同步状态时，会使用当前图表的品种和周期打开。
</p>

<h2>ChartGrid</h2>
<p>由无界面图表（不带工具栏）组成的同步联动多图表布局；如需完整界面，请参见 <code>ChartWidgetGrid</code>。</p>
<pre><code>{`import { ChartGrid } from '@tradecanvas/chart'

const grid = new ChartGrid(host, { layout: '2x2', theme: 'dark' })
// 每个图表一个适配器：一个适配器只维持一条数据流
await grid.connectAll(() => new BinanceAdapter(), ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT'], '5m')
grid.setLayout('1x2')`}</code></pre>

<p>
  布局，<code>ChartGrid</code> 与 <code>ChartWidgetGrid</code> 通用。
  普通网格按“行 × 列”命名（<code>'1x2'</code> 是一行两个图表）：<code>'1x1'</code>、<code>'1x2'</code>、<code>'2x1'</code>、<code>'1x3'</code>、<code>'3x1'</code>、<code>'2x2'</code>、<code>'1x4'</code>、<code>'4x1'</code>、<code>'2x3'</code>、<code>'3x2'</code>、<code>'2x4'</code>、<code>'3x3'</code>。
  其余布局有一个大图：<code>'1+2'</code> 和 <code>'1+3'</code>（大图在左，右侧上下排列两个或三个），
  <code>'2+1'</code>（左侧上下排列两个，大图在右），<code>'1/2'</code> 和 <code>'1/3'</code>（大图在上，下方两个或三个），
  <code>'2/1'</code>（上方两个，下方一个宽图）。大图是第一个图表，<code>'2+1'</code> 和 <code>'2/1'</code> 中则是最后一个。
  <code>GRID_SHAPES</code> 给出每种布局的 <code>cols</code>、<code>rows</code>，以及带大图布局中各图表所占的
  <code>areas</code>（<code>[col, row, colSpan, rowSpan]</code>，按图表顺序）。
  <code>ChartWidgetGrid</code> 的工具栏用一个按钮显示当前布局，点击后打开布局选择面板，按图表数量分行；
  <code>layoutChoices</code> 可限制可选的布局。
</p>
