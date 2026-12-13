<script lang="ts">
  // Generated from the indicator registry by `pnpm docs:gen`: always the real ids.
  import catalog from '$lib/generated/indicators.json';

  type Entry = (typeof catalog)[number];
  const overlays = catalog.filter((i) => i.placement === 'overlay');
  const panes = catalog.filter((i) => i.placement === 'panel');
  const params = (i: Entry) =>
    Object.entries(i.params).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ');
  const lines = (i: Entry) => i.plots.map((p) => p.title).join(', ');
  const hasSource = (i: Entry) => Object.values(i.inputs).some((x) => x.kind === 'source');
</script>

<svelte:head>
  <title>指标 — TradeCanvas 文档</title>
  <meta name="description" content="{catalog.length} 个内置技术指标：均线、通道带、振荡指标、成交量与波动率指标，支持选择数据源、指标叠加指标以及可编辑的水平线。" />
</svelte:head>

<h1>指标</h1>
<p>
  共 {catalog.length} 个内置指标。通过 id 添加指标；未传入的参数使用默认值，
  无效的参数也会回退到默认值。
</p>

<h2>添加指标</h2>
<pre><code>{`const ema = chart.addIndicator('ema', { period: 50 })          // on the price pane
const rsi = chart.addIndicator('rsi', { period: 14 }, 'bottom') // in a pane of its own
chart.updateIndicator(rsi, { period: 21 })
chart.removeIndicator(rsi)`}</code></pre>
<p>
  <code>addIndicator</code> 返回一个实例 id：同一个指标可以添加多次，
  每个实例都有各自的参数、颜色和水平线。
</p>

<p>
  在 TypeScript 中，内置指标的 id 和参数都有类型：<code>BuiltInIndicators</code> 列出每个指标的参数、默认值以及各条线的键，
  编辑器会在输入时给出提示，拼错名字的参数无法通过类型检查。插件注册的指标可以使用任意 id 和参数。
</p>

<h2>数据源与指标叠加指标</h2>
<p>
  下表中标记为<em>数据源</em>的指标，除收盘价外还可以基于其他价格计算
  （<code>open</code>、<code>high</code>、<code>low</code>、<code>hl2</code>、<code>hlc3</code>、
  <code>ohlc4</code>、<code>hlcc4</code>），也可以基于另一个指标的线计算。
  例如 RSI 的移动平均会画在 RSI 所在的窗格中、使用 RSI 的坐标，并在 RSI 被删除时一同删除。
</p>
<pre><code>{`import { indicatorSource } from '@tradecanvas/chart'

chart.updateIndicator(ema, { source: 'hlc3' })
const smoothed = chart.addIndicator('sma', { period: 9, source: indicatorSource(rsi, 'value') })`}</code></pre>
<p>
  副图指标也可以共用同一个窗格：
  <code>chart.addIndicator('stochastic', &#123;&#125;, 'bottom', &#123; pane: rsi &#125;)</code>。
</p>

<h2>水平线、颜色与数值</h2>
<pre><code>{`chart.setIndicatorLevels(rsi, [20, 50, 80])   // null restores 30 / 70
chart.updateIndicatorStyle(rsi, { colors: ['#f2a93b'], lineWidths: [2] })
chart.setIndicatorVisible(rsi, false)

await chart.whenIndicatorsReady()   // at once in 3.x; from 4.0, its code the first time one is added
const series = chart.getIndicatorOutput(rsi)?.series ?? []
const latest = series[series.length - 1]?.value   // keyed by the line keys below`}</code></pre>
<p>
  指标一添加，数值就已经在那里。从 4.0 起，内置指标的代码在第一次添加它时，或加载带有它的布局时才加载，
  这样显示两个指标的页面只下载这两个：在此之前它的输出为 <code>pending</code>。读取之前先
  <code>await chart.whenIndicatorsReady()</code>（在 3.x 中立即完成），可以让读取到 4.0 仍然正确；数值到达时会触发 <code>indicatorUpdate</code>。
</p>
<p>
  图例显示每条线的最新值。若还要以该线的颜色把它标注在坐标轴上，可通过
  <code>features.indicatorValueLabels: true</code> 或 <code>setIndicatorValueLabelsVisible(true)</code> 开启这些标签（默认关闭）。
  同一窗格中的线、水平线、坐标轴和十字光标共用一套坐标。
</p>

<h2>只在部分周期显示</h2>
<p>
  指标可以只在部分周期上显示：例如 200 日均线只在日线及更高周期上显示，快速震荡指标只在分钟图上显示。
  每一类周期（tick、秒、分钟、小时、日、周、月）可以保持开启、关闭，或限定一个数值范围；
  未列出的类别在其所有周期上都显示。图表会随周期变化，用所连接数据流的周期来套用这些规则；
  对于用 <code>setData</code> 设置的K线，
  <code>chart.setDataTimeframe('1h')</code> 告诉图表它们的周期（ChartWidget 会自动完成）；两者都没有时则显示该指标。这些规则随布局一起保存，也和其他编辑一样可以撤销。
</p>
<pre><code>{`chart.setIndicatorIntervals(ema, { seconds: false, minutes: false, hours: [1, 4] })
chart.getIndicatorIntervals(ema)    // { seconds: false, minutes: false, hours: [1, 4] }
chart.setIndicatorIntervals(ema, null)  // 恢复为全部周期`}</code></pre>
<p>
  <code>getActiveIndicators()</code> 会说明每个指标是否 <code>visible</code>（已开启）以及是否
  <code>shown</code>（在当前周期上绘制）。在 ChartWidget 中，指标未绘制时，它的图例行会变灰。
</p>

<h2>在 ChartWidget 中</h2>
<p>
  工具栏上的 <strong>指标</strong> 会打开一个对话框。输入文字即可按名称或简称搜索所有指标
  （<kbd>Enter</kbd> 添加最匹配的一项）；也可以在侧边选择分组：<strong>收藏</strong>、
  <strong>模板</strong>、<strong>全部</strong>，然后是各个类别（移动平均线、趋势、震荡指标、波动率、
  成交量、轨道与通道、价格与形态）。点击一行即添加该指标，对话框保持打开，便于继续添加；
  计数显示图表上已有几个该指标，旁边的星标可将它加入收藏。在手机上，分组显示为列表上方的一排标签。
</p>
<p>
  指标的设置（点击其图例行上的名称或齿轮图标打开）有三个标签页：<strong>参数</strong>；
  <strong>样式</strong>，每条线一行（是否显示、颜色、线型），以及线宽、叠加指标的价格坐标和水平线；
  以及 <strong>可见性</strong>，即它在哪些周期上显示。每次编辑都会立即生效。<strong>取消</strong>或
  <kbd>Esc</kbd> 会全部恢复原样，<strong>确定</strong>则保留修改。<strong>默认</strong>可重置设置，
  或将其保存为默认：之后在此浏览器中，新添加的同类指标都会以这些参数和外观开始。
</p>

<h2>主图指标（{overlays.length}）</h2>
<table>
  <thead><tr><th>id</th><th>名称</th><th>默认参数</th><th>线</th></tr></thead>
  <tbody>
    {#each overlays as ind (ind.id)}
      <tr>
        <td><code>{ind.id}</code></td>
        <td>{ind.name}{#if hasSource(ind)} <small>· 数据源</small>{/if}</td>
        <td><code>{params(ind) || '—'}</code></td>
        <td>{lines(ind) || '—'}</td>
      </tr>
    {/each}
  </tbody>
</table>

<p>
  <code>mtfma</code> 在当前图表上绘制更高周期的移动平均——例如在 1h K线上显示日线的 50 均线。
  它只对更高周期<em>已完成</em>的收盘价求平均，因此会在每个周期边界处呈阶梯状变化，且永不重绘。
</p>

<p>
  <code>vwap</code> 在 <code>anchor</code> 处重新累计：<code>'session'</code>（默认）每个交易日，从交易所时区的午夜起
  （品种的 <code>timeZone</code>，否则市场的，否则 UTC）；<code>'week'</code> 每周一；<code>'month'</code> 每月 1 日；
  <code>'all'</code> 从不重置，对已加载的全部K线求均值，加载更早的历史时数值会变。在日线上，按交易日计算的 VWAP
  就是每根K线的典型价格，因此日线图请选 <code>'week'</code> 或 <code>'month'</code>。<code>svwap</code> 是带 σ 通道的
  交易日 VWAP，<code>avwap</code> 从你锚定的K线开始。<code>svwap</code>、<code>mtfma</code>、前一日价位线和市场轮廓的
  交易日也按同一时区划分。<code>mtfma</code> 的 2h 至 12h 周期同样从交易所的午夜开始，而数据源自身的 4h K线仍按
  UTC 的整点网格划分；在日线上，<code>svwap</code> 只给出主线，不带通道。在 ChartWidget 中，其他起点的 VWAP 会在图例、标签和对象面板中带上起点名称（'VWAP 周'），起点及其选项按组件的语言显示；CSV 列仍为 <code>VWAP</code>。
</p>
<pre><code>{`chart.addIndicator('vwap')                      // 每个交易日重新累计
chart.addIndicator('vwap', { anchor: 'week' })  // 每周一：用于日线
chart.addIndicator('vwap', { anchor: 'all' })   // 已加载的全部K线，与以前相同`}</code></pre>

<p>
  <code>volumeProfile</code> 从绘图区左边缘为每个价格区间画一行，每行的长度随该区间的成交量而定。
  这些行是半透明的，叠在其上的图例和位于其下的K线都清晰可读；用 <code>updateIndicatorStyle</code> 设置更低的
  <code>opacity</code> 可让它更淡。
</p>

<h2>副图指标（{panes.length}）</h2>
<table>
  <thead><tr><th>id</th><th>名称</th><th>默认参数</th><th>线</th><th>水平线</th></tr></thead>
  <tbody>
    {#each panes as ind (ind.id)}
      <tr>
        <td><code>{ind.id}</code></td>
        <td>{ind.name}{#if hasSource(ind)} <small>· 数据源</small>{/if}</td>
        <td><code>{params(ind) || '—'}</code></td>
        <td>{lines(ind) || '—'}</td>
        <td>{'levels' in ind ? ind.levels?.join(', ') : '—'}</td>
      </tr>
    {/each}
  </tbody>
</table>

<p>
  <code>voldelta</code>（Volume Delta）是每根K线中主动买入的成交量减去主动卖出的成交量。
  说明了谁是主动方的K线（它的 <code>buyVolume</code>）给出真实的 delta。没有说明的K线则按收盘方式估算：
  收盘价不低于开盘价时全部成交量计为正，否则计为负，这是 OHLCV K线所能做到的最接近的结果。
  <code>mode: 0</code> 为逐根K线的柱状图，<code>mode: 1</code> 为累计 delta，在每个
  <code>anchor</code> 周期重新开始（<code>'session'</code>、<code>'week'</code> 或 <code>'month'</code>；
  默认的 <code>'all'</code> 则从不重新开始）。
</p>

<h2>亚洲行情软件常见的指标</h2>
<p>
  韩国、日本和越南的交易者在行情软件上常用的指标：心理线（<code>psy</code>）与新心理线（<code>newpsy</code>）、成交量比率（<code>vr</code>）、AB 比率（<code>abratio</code>）、<code>sonar</code>、<code>sigma</code>、二元波（<code>binarywave</code>）、成交额（<code>tradevalue</code>）与成交量变化（<code>volchange</code>）、DeMark 预测区间（<code>demark</code>），以及最多 20 条线的均线彩虹（<code>rainbow</code>）。成交额是估算值，即每根 K 线的收盘价 × 成交量；交易所的官方数字来自其行情源。
</p>
<pre><code>{`chart.addIndicator('psy', { period: 10 }, 'bottom')              // 上涨收盘的占比；标出 25 和 75
chart.addIndicator('vr', { period: 20 }, 'bottom')                // 上涨日与下跌日的成交量之比
chart.addIndicator('tradevalue', {}, 'bottom')                    // 每根 K 线的收盘价 × 成交量
chart.addIndicator('rainbow', { first: 10, step: 10, count: 10 }) // 十条均线，10 到 100 根`}</code></pre>

<h2>K 线形态</h2>
<p>
  64 种 1 到 5 根 K 线的形态：十字星、锤子线与流星线、光头光脚线与捉腰带线；吞没、孕线、刺透与乌云盖顶、平头、反冲；早晨之星与黄昏之星、弃婴、三白兵与三只乌鸦、三内与三外、跳空并列；三线打击、上升与下降三法、铺垫、脱离和梯底。反转形态只在其要反转的趋势之后才计入（形态之前的收盘价同时越过其 10 根均值和 10 根之前的收盘价，<code>trendPeriod</code>），实体长短与之前 K 线的平均实体比较。指标在看涨形态下方、看跌形态上方画箭头，K 线够宽时附上简称；一根 K 线结束多个形态时显示最长的那个。<code>reversal</code>、<code>continuation</code> 和 <code>indecision</code>（1 或 0）选择类型。
</p>
<pre><code>{`chart.addIndicator('candlepatterns')                  // 在每个形态结束的 K 线上画箭头和名称
chart.addIndicator('candlepatterns', { indecision: 1 }) // 也显示十字星和纺锤线

import { detectCandlePatterns, CANDLE_PATTERNS } from '@tradecanvas/chart'

const found = detectCandlePatterns(bars, { patterns: ['bullishEngulfing', 'hammer'] })
// [{ index, time, pattern: { id, name, short, direction, kind, bars } }]
CANDLE_PATTERNS.length                                 // 64`}</code></pre>
<p>
  只查找形态、不绘制图表的页面（扫描器、筛选器）可从 <code>@tradecanvas/core/patterns</code> 导入这两个：
  只有检测器，gzip 后约 4 kB，单独成块，因此即使应用的其他页面用到图表，这个页面也不会加载图表引擎。
  要导入它，请把 <code>@tradecanvas/core</code> 列入应用的依赖。
</p>
<pre><code>{`import { detectCandlePatterns, CANDLE_PATTERNS } from '@tradecanvas/core/patterns'`}</code></pre>

<h2 id="fair-value-gaps">公允价值缺口</h2>
<p>
  三根K线中，第三根的最低价高于第一根的最高价（向下时，第三根的最高价低于第一根的最低价），就留下一个公允价值缺口：两者之间只有中间那根K线成交过。图表在这段价格上画一个方框，缺口未回补时从中间那根K线画到右边缘，向上的缺口用青色，向下的用粉色（与K线形态标记同色，以区别于K线的红绿；可在指标样式中更改）。之后第一根完全穿过它的K线即回补该缺口，此后不再绘制，除非 <code>showFilled</code> 为 1。<code>detectFairValueGaps</code> 不需要图表就能给出全部缺口，以及回补每个缺口的K线。
</p>
<pre><code>{`chart.addIndicator('fvg')                              // 每个未回补的缺口一个方框
chart.addIndicator('fvg', { minPercent: 0.1 })         // 略去小于价格 0.1% 的缺口
chart.addIndicator('fvg', { showFilled: 1 })           // 保留已回补的缺口，颜色更淡，画到回补它的K线

import { detectFairValueGaps } from '@tradecanvas/chart'

detectFairValueGaps(bars, { minPercent: 0.1 })
// [{ index, formed, direction: 'up' | 'down', top, bottom, filledAt }]`}</code></pre>

<h2 id="divergences">背离</h2>
<p>
  背离是指价格与振荡指标各转向两次，但方向不一致。看涨背离出现在两个低点：价格创出更低的低点，而指标的低点更高。看跌背离出现在两个高点：价格创出更高的高点，而指标的高点更低。<code>rsidiv</code> 是带背离标记的 RSI：每处背离在两个转折点之间画一条线，并在第二个转折点做标记；<code>hidden: 1</code> 还会加上隐藏背离（价格守住，RSI 没有），用虚线表示。转折点需要比它之前的 <code>left</code> 根K线和之后的 <code>right</code> 根K线都突出，因此背离会晚 <code>right</code> 根K线才确认，确认它的那根K线收盘后不再改变（那根K线仍在形成时，它可能出现又消失）；两个转折点相距 <code>minBars</code> 到 <code>maxBars</code> 根。<code>detectDivergences(bars, line, options)</code> 可读取任何每根K线一个值的序列（没有值处为 null），不需要图表。
</p>
<pre><code>{`chart.addIndicator('rsidiv', {}, 'bottom')                    // RSI，并标出背离
chart.addIndicator('rsidiv', { hidden: 1 }, 'bottom')         // 加上隐藏背离，虚线
chart.addIndicator('rsidiv', { left: 3, right: 3 }, 'bottom') // 更近的转折点：晚 3 根确认，数量更多

import { detectDivergences } from '@tradecanvas/chart'

detectDivergences(bars, macdHistogram, { left: 5, right: 5, minBars: 5, maxBars: 60, hidden: true })
// [{ kind: 'bullish' | 'bearish', hidden, from, to, confirmed, valueFrom, valueTo, priceFrom, priceTo }]`}</code></pre>

<h2 id="session-volume-profile">分时段成交量分布</h2>
<p>
  <code>svp</code> 绘制每个交易日按价格的成交量：当天的价格区间分成 <code>rows</code> 行，每根K线的成交量平均分给其区间覆盖的各行，从当天第一根K线向右画出。其上，当天的控制点（成交量最大的一行）和价值区（围绕它、占当天成交量 <code>valueArea</code> 百分比的各行，默认 70，按 Market Profile 的算法每次从较重一侧加入两行）以横贯当天的线表示。一天从交易所时钟的午夜开始（<code>setExchangeTimeZone</code>），与 Session VWAP 相同。每根K线的 <code>poc</code>、<code>vah</code> 和 <code>val</code> 是它所在整天的值，包括它之后的K线：在过去的某天，早盘的K线带有当天收盘时的分布；在仍在交易的当天，它们会随交易移动。它们用于解读一天，不适合在该K线上作信号或回测。<code>volumeProfile</code> 是所有已加载K线的一个分布；<code>sessionVolumeProfiles</code> 无需图表即可给出每天的各行。
</p>
<pre><code>{`chart.addIndicator('svp')                           // 每天一个分布，带控制点和价值区
chart.addIndicator('svp', { rows: 40, valueArea: 68 }) // 更细的行，更窄的价值区

import { sessionVolumeProfiles } from '@tradecanvas/chart'

sessionVolumeProfiles(bars, { rows: 24, valueArea: 70, timeZone: 'America/New_York' })
// [{ start, end, time, low, high, rowHeight, volumes, total, poc, valueAreaLow, valueAreaHigh, valueAreaRows }]`}</code></pre>

<h2 id="order-blocks">订单块</h2>
<p>
  摆动高点是指比之前 <code>length</code> 根K线都高、且不低于之后 <code>length</code> 根K线的K线（默认 5），因此要晚 <code>length</code> 根K线才能确认；摆动低点同理向下。当收盘价突破最近一个尚未被突破的摆动高点时，摆动点与该收盘之间最低的K线即为看涨订单块，范围为其最高价到最低价；收盘跌破最近的摆动低点时，其间最高的K线即为看跌订单块。每个摆动点只生成一个订单块。<code>orderblocks</code> 以与公允价值缺口相同的颜色把每个订单块画成方框，订单块有效时延伸到右边缘；收盘价穿过它（看涨块下方、看跌块上方）即为突破并移除，除非 <code>showBroken</code> 为 1。每一侧只绘制最近的 <code>count</code> 个仍有效的订单块（默认 5；0 为全部），较早较远的只会让图表杂乱。<code>detectOrderBlocks</code> 无需图表即可给出全部订单块以及突破每个订单块的K线。
</p>
<pre><code>{`chart.addIndicator('orderblocks')                    // 仍有效的订单块
chart.addIndicator('orderblocks', { count: 3 })        // 每侧最近的三个
chart.addIndicator('orderblocks', { length: 3 })       // 更短的摆动：更多订单块，更早确认
chart.addIndicator('orderblocks', { showBroken: 1 })   // 已突破的也显示，更淡，画到突破它的K线

import { detectOrderBlocks } from '@tradecanvas/chart'

detectOrderBlocks(bars, { length: 5 })
// [{ kind: 'bullish' | 'bearish', index, formed, top, bottom, swing, brokenAt }]`}</code></pre>

<h2>自定义指标</h2>
<p>
  简便的方式是 <code>defineIndicator</code>：给出它的输入，以及一个根据K线返回其线条的函数，
  计算由 <code>ta</code> 提供（<code>ta.ema</code>、<code>ta.rsi</code>、<code>ta.crossover</code>…）。
</p>
<pre><code>{`import { defineIndicator } from '@tradecanvas/chart'

chart.registerIndicator(defineIndicator({
  id: 'smoothRsi',
  name: 'Smoothed RSI',
  inputs: { period: { default: 14, kind: 'int', min: 2 }, smooth: { default: 5, kind: 'int', min: 1 } },
  scale: { min: 0, max: 100 },
  levels: [30, 70],
  calculate: ({ bars, inputs, ta }) => ({ value: ta.ema(ta.rsi(bars.close, inputs.period), inputs.smooth) }),
}))
chart.addIndicator('smoothRsi')`}</code></pre>
<p>
  对于要在很长的历史数据上跟上 tick 的指标，或要自己绘制某些内容的指标，请继承
  <code>IndicatorBase</code>，声明它要绘制的内容（<code>plots</code>）、窗格坐标、
  水平线和参数；图表会负责绘制、缩放窗格、标注数值，并把它列入组件的图例和设置中，
  你无需编写任何渲染代码。它的 <code>category</code>（<code>'oscillators'</code>、<code>'volume'</code>…）
  会把它放进“指标”对话框中的对应分组；未设置时归入“其他”。你自己的分组 <code>{`{ id: 'my-app', label: 'My App' }`}</code>
  会把你的应用的指标一起列在它的名称下，排在内置类别之前。参见
  <a href="https://github.com/bonguynvan/tradecanvas/blob/main/skills/tradecanvas/references/recipes.md#a-custom-indicator">自定义指标示例</a>。
  按日、周或月分组K线的指标可从 <code>config.exchangeTimeZone</code> 读取交易所时区（由图表设置；未设置时为 UTC）。时区改变时，只有读取它的指标以及读取这些指标线条的指标会重新计算：
  你自己的指标若不读取时区，可在 descriptor 中写 <code>readsExchangeTimeZone: false</code>，从而保持不变。
  图表的周期是 <code>config.interval</code>（未设置时表示未知）；数值依赖周期的指标要写
  <code>readsInterval: true</code>，周期变化时它会重新计算。
</p>
<p>
  每个输入的 <code>kind</code>（<code>'int'</code>、<code>'number'</code>、<code>'boolean'</code>、
  <code>'choice'</code>、<code>'source'</code>、<code>'color'</code>、<code>'text'</code>）以及它的
  <code>min</code>、<code>max</code> 和 <code>step</code> 决定它在设置中的输入框：<code>'int'</code>
  在输入时即取整，与周期的读取方式一致。未写 <code>kind</code> 时由默认值推断（数字为 <code>'number'</code>：只有声明为
  <code>'int'</code> 的才会取整）。<code>describeInputs(descriptor)</code> 按设置对话框、本文档和 MCP 服务器读取的方式列出这些输入。
</p>
<pre><code>{`inputs: {
  period: { kind: 'int', min: 2, max: 500 },
  mult: { kind: 'number', min: 0.1, step: 0.1 },
  source: { source: true },
  type: { kind: 'choice', options: [{ value: 'ema', label: 'Exponential' }, { value: 'sma', label: 'Simple' }] },
}`}</code></pre>
<p>
  选项的 <code>options</code> 可以是纯值，也可以是带有设置中所显示标签的值
  （<code>{'{ value, label }'}</code>），标签使用你的应用的语言；指标接收到的是值。
</p>
<p>
  描述符也说明各条线的外观，图表照此绘制：<code>fills</code> 在两条线都有值的地方为其间着色，位于线条之下
  （填充的 <code>where</code> 指明一个字段，只有在终点那根K线的该字段为数字的那些段上才着色：
  例如仅最后几根K线、某个交易时段；<code>acrossGaps: true</code> 则在其中一条线没有值的K线上继续着色，
  从两条线都有值的最后一根K线直接连到下一根）；
  线条的 <code>width</code> 使其保持该粗细，不随指标的粗细变化（例如较细的中线）；<code>lineStyle</code>
  让它显示为虚线，直到其样式另有设定，设置对话框也会显示并恢复这一线型；<code>opacity</code> 让它淡一些；
  <code>breakOn</code> 指定一个为周期编号的字段，线条在该字段变化处断开。内置的通道、带、Supertrend 和
  Parabolic SAR 都以这种方式绘制。
</p>
<pre><code>{`plots: [
  { key: 'upper', title: 'Upper', color: 0 },
  { key: 'middle', title: 'Basis', color: 1, width: 1, lineStyle: 'dashed' },
  { key: 'lower', title: 'Lower', color: 0 },
],
fills: [{ between: ['upper', 'lower'], color: 0, opacity: 0.1 }],`}</code></pre>
<p>
  <code>kind: 'markers'</code> 的线条会在其字段有值的K线上（转向、信号）用一个
  <code>shape</code> 做标记（<code>'triangleUp'</code>、<code>'triangleDown'</code>、<code>'arrowUp'</code>、<code>'arrowDown'</code>、
  <code>'dot'</code>、<code>'square'</code> 或 <code>'diamond'</code>），位于该值处，或在主图上位于K线最高价之上或最低价之下
  （<code>position: 'aboveBar'</code>、<code>'belowBar'</code>）。它不是供读取的数值：在图例中没有数值，在坐标轴上没有标签，
  导出中也没有对应的列，并且不会作为其他指标可读取的线提供。在副图窗格中，标记位于其数值处。没有标记的K线，不要设置该字段。
</p>
<p>
  它的标记宽度随K线的宽度而定，4 到 8 px。查看者可在指标的“样式”标签页中选择另一种形状和大小，
  代码则在线条的样式中设置它们：<code>shape</code>，以及以像素计的宽度 <code>size</code>（2 到
  40）或 <code>'auto'</code>。Williams Fractals 就是这样绘制的：高点上方一个三角形，低点下方一个三角形。
</p>
<pre><code>{`chart.updateIndicatorStyle(fractals, { plots: { up: { shape: 'arrowUp', size: 14 }, down: { size: 'auto' } } });`}</code></pre>
<pre><code>{`plots: [
  { key: 'value', title: 'MACD', color: 0 },
  { key: 'turn', title: 'Turn', color: 1, kind: 'markers', shape: 'triangleUp', position: 'belowBar' },
],`}</code></pre>

<h2>窗格：调整大小、收起、最大化、重新排序</h2>
<p>
  <strong>拖动窗格上方的分隔线</strong>即可调整其大小。在 ChartWidget 中，每个窗格右上角都有按钮：
  上移或下移、收起到只剩标题栏、最大化（其他窗格随之收起，主图保留一条窄条）。
  保存的布局会记住每个窗格的大小、顺序、收起与最大化状态。用代码也可以做到：
</p>
<pre><code>{`chart.setPanelSize(rsi, 180)        // px, clamped to a minimum
chart.setPaneCollapsed(macd, true)  // fold to its header
chart.setMaximizedPane(rsi)         // null puts the panes back
chart.movePane(rsi, -1)             // one place up; 1 = down
chart.on('paneChange', (e) => e.payload.change)  // 'collapsed' | 'maximized' | 'order' | 'scale'
chart.setPaneScale(atr, { log: true, invert: false })  // log while its values are above 0
chart.setPaneScale(atr, { percent: true })             // labels in percent of its first value on screen`}</code></pre>
<p>
  在 ChartWidget 中右键点击窗格，即可为它单独设置对数坐标、反转坐标或百分比坐标。
</p>

<h2>把指标移到另一个窗格</h2>
<p>
  指标可以加入另一个指标的窗格（随后与该窗格共用坐标），也可以独占一个窗格，或者回到主图。
  当它离开原本归它所有的窗格时，窗格中的其他指标会留下（由下一个副图指标接管该窗格），
  而基于它的线计算的指标会随它一起移动。在 ChartWidget 中，图例行上的 <strong>⋯</strong> 按钮
  提供上方窗格、下方窗格、新窗格和主图几个去处。
</p>
<pre><code>{`chart.moveIndicatorToPane(cci, rsi)      // into RSI's pane
chart.moveIndicatorToPane(cci, 'new')    // a pane of its own
chart.moveIndicatorToPane(ema, 'price')  // an overlay back to the price pane
chart.canMoveIndicatorToPane(cci, rsi)   // whether it would move`}</code></pre>

<h2>撤销与模板</h2>
<p>
  添加、删除、编辑和移动指标都是撤销步骤，与画线共用同一份历史记录
  （<kbd>Ctrl/⌘ Z</kbd>、<kbd>Ctrl/⌘ Shift Z</kbd>）；通过撤销恢复的指标会沿用原来的 id，
  因此其线上的提醒仍然对应得上。对同一个指标的一连串编辑（拖动颜色、输入周期）只算一步。
  加载布局后，历史记录会重新开始。
</p>
<p>
  所有指标可以作为一个整体取出再放回，ChartWidget 的指标模板正是这样做的：
  “指标”对话框“模板”标签页上的 <strong>将指标保存为模板…</strong> 会把它们（参数、样式、水平线、窗格）
  以一个名称保存下来；选择模板后，它们会替换图表当前的指标，这也只算一次撤销步骤。
</p>
<pre><code>{`const setup = chart.getIndicatorSetup()   // what a layout keeps of them
chart.applyIndicatorSetup(setup)          // in place of the chart's indicators

new ChartWidget(host, { indicatorTemplates: true })  // the default`}</code></pre>

<h2>在图表之外计算</h2>
<p>
  <code>IndicatorWorkerHost</code> 在包内自带的 worker（<code>createIndicatorWorker()</code>）中根据K线计算指标，
  也就是图表在 <code>indicatorWorker: 'auto'</code> 时使用的那个 worker。
  也可以传入 <code>null</code> 并注册插件，在当前线程中计算（SSR、测试、脚本）：
</p>
<pre><code>{`import { IndicatorWorkerHost, RSIIndicator, createIndicatorWorker } from '@tradecanvas/core'

const config = { id: 'rsi', instanceId: 'rsi-1', params: { period: 14 } }

const inWorker = new IndicatorWorkerHost(await createIndicatorWorker())
const output = await inWorker.calculate('rsi', config, bars)

const inPlace = new IndicatorWorkerHost(null)
inPlace.registerFallbackPlugin(new RSIIndicator())
const same = await inPlace.calculate('rsi', config, bars)`}</code></pre>
