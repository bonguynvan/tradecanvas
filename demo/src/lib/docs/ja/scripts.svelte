<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>スクリプト — TradeCanvas ドキュメント</title>
  <meta name="description" content="@tradecanvas/script でインジケーターをバーごとに書けます：保持する状態、過去の値、バーごとに進む ta の計算、色、描画、アラート、上位の時間足。ライブのバーはティックごとに再実行されます。" />
</svelte:head>

<h1>スクリプト</h1>
<p>
  <code>@tradecanvas/script</code> は、トレーダーがチャートを読むのと同じように、1 本ずつバーを見てインジケーターを書きます。
  スクリプトはバーからバーへ値を保持し、自分の過去の値を読み返し、1 本ずつバーを受け取る <code>ta</code> の計算を実行し、
  ティックごとにライブのバーを再実行します。スクリプトは普通のインジケーターになるので、組み込みのものと同じように描画、
  スケール調整、保存、アラートができます。
</p>
<p class="note">
  チャートと一緒にインストールします：<code>npm install @tradecanvas/script @tradecanvas/chart</code>。1.0 より前は、マイナーバージョン間で API が変わる可能性があります。
  系列全体を一度に計算するインジケーターなら、<a href={href('/docs/plugins')}>プラグイン</a>を書きます。
</p>

<h2>最初のスクリプト</h2>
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
  入力はインジケーターの設定です：ウィジェットの設定ダイアログに表示され、
  <code>addIndicator</code> は名前でそれを受け取ります。
</p>

<h2>スクリプトの実行のしかた</h2>
<ul>
  <li>
    <strong><code>setup</code> は 1 回だけ実行されます。</strong>プロット、印、塗り、レベルを宣言し、
    <code>ta</code> の計算と保持する状態を作り、各バーで実行する関数を返します。
  </li>
  <li>
    <strong>各 <code>ta</code> の計算は自分の状態を持ちます：</strong><code>ta.ema(9)</code> を 2 回呼べば
    2 つの平均です。バーの中ではなく <code>setup</code> で作り、すべてのバーでそれぞれに値を渡してください：一部のバーにしか
    渡さなかった計算は、そのバーだけの平均になります。値はチャートの組み込みインジケーターと同じです。
  </li>
  <li>
    <strong>確定したバーは 1 回だけ実行され、最新のバーはライブのままです。</strong>ティックは、1 本前のバーが残した状態から
    それを再実行するので、ティックのコストは系列全体ではなくバー 1 本分です。新しいバーが来ると、ライブのバーは確定したバーとして
    もう一度実行されるので、ライブの結果はバーを読み込んだ結果と同じになります。
  </li>
  <li>
    <strong>値は <code>state</code> に保持します。</strong><code>state.var</code>、<code>state.array</code>、
    <code>state.series</code> で保持したものと <code>ta</code> の計算は、バーが再実行される前に元に戻されます。
    <code>setup</code> の中の普通の <code>let</code> は戻されないので、再実行で二重に数えてしまいます。
  </li>
  <li>
    <strong>例外を投げたバーで、スクリプトはそこで止まります。</strong>出力の <code>meta.errors</code> が、どのバーで
    なぜ止まったかを示します。ライブのバーへのティックはそれを再実行します。そのバーが確定すると、バーが読み込み直されるまで
    スクリプトは止まったままです。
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

<h2>ta の計算</h2>
<p>それぞれ <code>setup</code> で設定を渡して作り、バーごとに値を渡します。</p>
<ul>
  <li><strong>移動平均:</strong> <code>sma</code>, <code>ema</code>, <code>rma</code>, <code>wma</code>, <code>vwma</code> (値, 出来高), <code>hma</code>, <code>alma(period, offset, sigma)</code>, <code>swma</code> (4 つの値、重み 1, 2, 2, 1), <code>linreg(period, offset)</code>.</li>
  <li><strong>ウィンドウ内:</strong> <code>sum</code>, <code>stdev</code>, <code>variance</code>, <code>dev</code> (平均からの平均距離), <code>median</code>, <code>percentileNearestRank(period, percentage)</code>, <code>percentileLinearInterpolation(period, percentage)</code>, <code>percentrank</code> (それより前のバーのうち現在の値以下のものの割合), <code>correlation</code> (2 つの値), <code>highest</code>, <code>lowest</code>, <code>highestbars</code> と <code>lowestbars</code> (極値が何本前か、0 以下).</li>
  <li><strong>累積:</strong> <code>cum</code> (これまでの合計), <code>change</code>, <code>mom</code>, <code>roc</code>, <code>barssince</code>, <code>valuewhen</code>.</li>
  <li><strong>オシレーター:</strong> <code>rsi</code>, <code>macd</code>, <code>bb</code>, <code>stoch</code> (値, high, low：生の %K), <code>mfi</code> (値, 出来高).</li>
  <li><strong>バーから:</strong> <code>tr</code>, <code>atr</code>, <code>supertrend</code>, <code>sar(start, increment, max)</code>, <code>obv</code> (close, 出来高).</li>
  <li><strong>イベント:</strong> <code>crossover</code>, <code>crossunder</code>, <code>cross</code>, <code>rising(period)</code> と <code>falling(period)</code> (それより前のすべてのバーより上（または下）), <code>pivothigh</code>, <code>pivotlow</code>.</li>
</ul>
<p>
  ALMA、<code>linreg</code>、ストキャスティクス、MFI、OBV、<code>sar</code> は組み込みインジケーター（ALMA、LSMA、Stochastic、MFI、OBV、Parabolic SAR）と同じ値を返します。<code>sar</code> は 2 本目のバーから始まり、最初のトレンドは最初の 2 つの終値から決まります。
  欠損値を含むウィンドウは値を返しません。<code>cum</code> は欠損値を飛ばします。
  <code>bar.live</code> はライブバー（最後のバーで、ティックごとに再実行されるもの）で true になり、確定すると false になります。
</p>
<p>
  <code>setup</code> の <code>chart.timeZone</code> は取引所のタイムゾーン（チャートが示さなければ <code>'UTC'</code>）、<code>chart.interval</code> は
  チャートの時間足（<code>'5m'</code>、不明なら null）です。<code>setup</code> で時間足を読むスクリプトは、それが変わると再実行されます。
  <code>chart.symbol</code> はシンボルについて分かっていること（その <code>symbol</code>、<code>minTick</code>、<code>currency</code>、<code>exchange</code>…。
  何も分からなければ null）で、これも同じように読まれます。<code>chart.dayStart</code> は、取引日が始まる時刻を 1 日の中の分で表したものです（午前 0 時なら 0）。
  <code>chart.colors</code> はチャートを描く色で、テーマから取った <code>{'{'} background, foreground {'}'}</code> です（不明なら null）：
  <code>setup</code> でこれを読むスクリプトは、テーマが変わると再実行されます。
  <code>chart.visibleRange</code> は、表示範囲にある最初と最後のバーの時刻 <code>{'{'} from, to {'}'}</code> です（不明なら null）：
  <code>setup</code> でこれを読むスクリプトは、追加されたときと、表示の移動が止まって少したったときにそれを伝えられ、そのとき再実行されます。
  そのため、パンでは、終わったときに 1 回だけ実行されます。
  <code>bar.lastIndex</code> は、存在する最後のバーの位置です：読み込んだバーでは、そのうちの最後のバーの位置で、その後に来たバーでは、
  そのバー自身の位置です。<code>bar.lastTime</code> はその時刻です。これをもとに描いたものは、バーが読み込み直されると違う形で描かれます。
</p>

<h2>チャートなしでスクリプトを実行する</h2>
<p>
  <code>ScriptRun</code> は、テスト、ワーカー、サーバーで、自分のバーに対してスクリプトを実行します。その出力には
  プロットごとに型付き配列が 1 つ入っています。
</p>
<pre><code>{`import { ScriptRun } from '@tradecanvas/script'

const run = new ScriptRun(emaCross, { fast: 12 })
run.load(bars)          // every closed bar
run.tick(liveBar)       // the live bar again, as a tick changes it
run.next(newBar)        // the live bar closed, a new one opened
run.output.plots[0].values`}</code></pre>

<h2>色、塗り、背景</h2>
<ul>
  <li><code>line.set(value, color)</code> はバーに独自の色を付けます。そのバーまでの線の区間がその色になります。</li>
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code> は 2 本のプロットの間を塗ります。<code>.set(color)</code> は 1 本のバーの区間に色を付けます。
    <code>last: 20</code> は最後の 20 本のバーだけを塗り、<code>acrossGaps: true</code> は、どちらかのプロットに値がないバーをまたいで、
    両方に値がある最後のバーから、次に両方がそろうバーまでまっすぐに、そのバーの色で塗り続けます。</li>
  <li><code>bgcolor()</code> は、ローソク足とレベルの後ろで、バーの背後のペインを塗ります。</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code> は線の下から 0 までを塗ります。</li>
  <li><code>plot(title, {'{'} kind: 'histogram', base: 50 {'}'})</code> は、柱を 0 ではなく 50 から上と下に伸ばし、ペインは 50 を表示範囲に保ちます。<code>base</code> のある area は、そこまで塗られます。</li>
  <li><code>plot(title, {'{'} kind: 'dots', join: true {'}'})</code> は、点を通る線も描きます。線は値のないバーで途切れます。</li>
  <li><code>plot(title, {'{'} trackPrice: true {'}'})</code> は、プロットの最後の値の位置に、そこでの色で、ペインを横切る点線を描きます。</li>
  <li><code>plot(title, {'{'} offset: 26 {'}'})</code> は、プロットを、値を設定したバーから 26 本先に描きます。最後のバーより先にも描かれます（<code>-26</code> なら前へ。どちらの向きも最大 500）。このとき、あるバーでのプロットの値は、そこに描かれている値です。<code>last: 20</code> は最後の 20 本のバーが設定した分だけを描きます。<code>shape</code> と <code>bgcolor</code> もこの 2 つを受け取ります。</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code> は各印のそばに文字を書きます。<code>shape: 'labelUp'</code> と <code>'labelDown'</code> は文字を中に入れる吹き出しです。<code>.set(true, color)</code> はバーの印に独自の色を付けます。<code>size: 16</code> は各印を幅 16 px（2〜40）で描き、閲覧者が独自のサイズを設定するまでこの値が使われます。指定しなければ、印はバーの間隔に収まる幅になります。<code>char: 'B'</code> は、図形の代わりにその文字を各印として、印の色で、高さ <code>size</code> px で描きます（指定がなければチャートの文字と同じ高さ）。印の文字はその外側に書かれます。閲覧者が別の図形を選ぶと、その図形が描かれます。</li>
  <li><code>barcolor()</code> は、価格の上に描くスクリプトで、ローソク足または OHLC バーのチャートのバーの色を変えます。<code>barcolor({'{'} offset: -2 {'}'})</code> は、それを設定したバーの 2 本前のバーの色を変え（最後のバーより先のバーにはローソク足がないので、色は付きません）、<code>last: 20</code> は最後の 20 本のバーが設定した分だけ色を変えます。</li>
  <li><code>candles(title)</code> はスクリプト独自のローソク足を描きます：各バーで <code>.set(open, high, low, close, color)</code> を呼びます（ペインに描く平均足、スプレッドのローソク足）。4 つのどれかが数値でないバーにはローソク足がありません。ペインは高値と安値に合わせられ、値は終値です。プロットと同じように <code>offset</code> と <code>last</code> を受け取ります。</li>
  <li><code>hline(70, {'{'} color: '#ef4444', lineStyle: 'solid', width: 2 {'}'})</code> は独自の色、線種、太さ（1〜10 px）でレベルを描きます。指定しなければ薄い破線で、太さは 1 ピクセルです。</li>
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

<h2>ラベル、ライン、ボックス、テーブル</h2>
<p>
  <code>setup</code> の中の <code>drawings()</code> は、描画するためのリストを返します。バーの中では、<code>label</code>、
  <code>line</code>、<code>box</code> がそれぞれハンドルを返し、後で <code>set()</code> や <code>remove()</code> を呼べます。
  点は <code>{'{'} bar, value {'}'}</code> で、<code>bar</code> はバーのインデックスです。種類ごとの上限（指定しなければ 50、
  最大 500）を超えると、最も古いものが消えます。バーをまたいでハンドルを保持するには <code>state.var</code> に入れ、ティックで元に戻されるようにします。
</p>
<p>
  <code>polyline({'{'} points, curved, closed, fill {'}'})</code> は多くの点を通る線です（点は最大 10,000 個。
  <code>maxPolylines</code> は最大 100）。
  <code>fill(a, b, {'{'} color {'}'})</code> は 2 本のラインの間を、ラインに沿って塗ります。
  <code>all('label')</code>（または <code>'line'</code>、<code>'box'</code>、<code>'polyline'</code>、<code>'lineFill'</code>、
  <code>'table'</code>）は、その種類の図形のうち、まだ保持されているもののハンドルを古い順に返します。
  <code>table({'{'} position: 'top-right', columns: 2, rows: 3 {'}'})</code> は、ペインの決まった場所に置くテーブルです：
  <code>cell(column, row, {'{'} text, color, textColor, size, align, columnSpan {'}'})</code> はセルを設定し（もう一度設定すると、
  指定しなかったものはそのまま残ります）、<code>clear()</code> はセルを空にします。テーブルは凡例を避け、価格ペインのラベルも
  同じです：ラベルは点の反対側か、点の横か、凡例の下に移ります。
</p>
<p>
  ラベルとセルの文字はチャートの書体で書かれます。<code>font: 'monospace'</code> を指定すると等幅になり、数字が行をまたいで
  縦にそろいます。<code>bold</code> や <code>italic</code> を指定すると太字や斜体になります。ボックスの文字も同じで、
  <code>textFont</code>、<code>textBold</code>、<code>textItalic</code> を使います。<code>textWrap: true</code> のボックスは、
  文字を自分の幅を超えない行に、空白の位置で折り返します（ボックスより幅の広い単語は文字の位置で）。ズームでボックスが
  広くなったり狭くなったりすると、折り返し直します。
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

<h2>アラート</h2>
<p>
  <code>setup</code> の中の <code>alertCondition(title, {'{'} message {'}'})</code> は瞬間に名前を付け、
  <code>.set(true)</code> はそれが成り立つバーに印を付けます。ウィジェットのアラートフォームはそれを
  <em>name: title</em> として一覧に出し、それに設定したアラートは true になった時点で発火します。
</p>
<pre><code>{`setup({ alertCondition }) {
  const cross = ta.crossover()
  const fast = ta.ema(9)
  const slow = ta.ema(21)
  const crossed = alertCondition('Fast crosses up', { message: 'EMA 9 crossed above EMA 21' })
  return (bar) => { crossed.set(cross(fast(bar.close), slow(bar.close))) }
}`}</code></pre>
<p>
  <code>setup</code> の中の <code>alert({'{'} title, frequency {'}'})</code> は、スクリプトが自分で送るアラートで、
  文面は毎回スクリプトが決めます：バーの中で <code>.send(message)</code> を呼びます。送られるのは、1 本のバーにつき 1 回、
  そのバーが最初に求めたとき（指定しなければ <code>frequency: 'bar'</code>）、バーが確定するときだけ（<code>'close'</code>）、
  または求めたティックごと（<code>'all'</code>）です。読み込んだバーは何も送りません：アラートは、その後に来たティック、
  またはその後に来たか確定したバーのものです。チャートなしの実行は <code>run.alerts</code> でそれを伝えます：最後の
  <code>tick</code>、<code>next</code>、<code>update</code> が送ったもので、それぞれにバー、時刻、メッセージ、タイトルがあります。
</p>
<p>
  チャートでは、それぞれのアラートは、送ったバーの実行が終わると <code>indicatorAlert</code> イベントで伝えられます。
  ワーカーからでも同じです。<code>ChartWidget</code> はそれをトーストで知らせます（アラートの音や通知が有効なら、それらでも）。
  <code>alerts</code> 機能がオフのとき、リプレイ中、そして練行足のようにバーが市場そのもののバーではないチャートタイプでは、
  チャートは何も伝えません。再計算されたスクリプト（新しいテーマ、別の入力）は、ライブのバーについて、1 本のバーにつき 1 回の
  アラートを 2 度送ることはありません。多くのバーが一度に来たとき（再接続やバックフィルの分）は、最後の 2 本だけが自分の
  アラートを伝えます。チャートがスクリプトを再計算するティック（スクリプトが読む他のシンボルの新しいバーと一緒に来るものなど）は
  何も送りません。一度に多くが伝えられたときは、トーストは最後のものを表示し、音や通知は最初の 3 つだけです。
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

<h2>ログ</h2>
<p>
  <code>setup</code> の中の <code>log</code> は、スクリプトを書いている人のための行を書き出します：
  <code>log.info(message)</code>、<code>log.warning(message)</code>、<code>log.error(message)</code> を、バーの中でも
  setup 自体の中でも呼べます。実行は、各バーの行を、そのバーの最後の実行が書いたとおりに保持します：ライブのバーはティックごとに
  再実行され、そのとき書いたものが前のティックで書いたものと置き換わるので、同じ行がティックごとに増えることはありません。
  読み込んだバーも自分の行を書き、例外を投げたバーはそこまでに書いたものを保持します。実行が保持するのは最新の 1,000 行で、
  各行は 4,096 文字で切られます。ログはチャートには何も描かれません。
</p>
<p>
  行は <code>run.logs</code> で読めます。それぞれ <code>{'{'} bar, time, level, message {'}'}</code> で、古い順に並びます。
  setup の行は <code>bar: -1</code>（<code>SETUP_BAR</code>）で、時刻はありません。チャートでは、インジケーターの出力の中、
  エラーの隣の <code>meta.logs</code> にあり、ワーカーからでも同じです：チャートが描画した後、またはティックの後に読み、
  スクリプトを書く場所に表示してください。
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

<h2>上位の時間足と他のシンボル</h2>
<p>
  <code>request.security(interval, setup)</code> は、同じシンボルの上位の時間足を読みます。これはチャート自身のバーから作られ、
  日の区切りは取引所の時計で切られます。各バーは、自分より前に確定した上位の時間足の最後のバーの値を読み、その値は
  後から変わりません。<code>{'{'} atClose: true {'}'}</code> を付けると、それを確定させるチャートのバーも、そのバーが確定した後にその値を読みます。
  <code>{'{'} live: true {'}'}</code> を付けると、形成中のバーのそのバー時点での値を読み、これはリペイントします。
  どちらもチャート自身のバーより後のバーは読みません。値は数値でも、タプルやオブジェクトでもかまいません。最初の 1 本より前は
  <code>NaN</code> です。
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
  時間足は数と単位です：<code>'15m'</code>、<code>'1h'</code>、<code>'4h'</code>、<code>'1d'</code>、
  <code>'1w'</code>、<code>'1M'</code>。チャートのバーより上位でなければなりません。
</p>
<p>
  <code>{'{'} symbol: 'ETHUSDT' {'}'}</code> は他のシンボルを読みます：アプリが渡したままのバーか、時間足を指定したときはその時間足に
  切り分けたバーです（<code>null</code> なら来たままのバーを使います）。それらは時刻でチャートのバーにそろえられます：
  チャートのバーは、自分が終わる時刻までに終わった相手のバーを取り込み（5 分足のチャートでの 1 時間のバーは、その 1 時間が
  終わってからなので、どのバーも自分より後に来たものは読みません）、上位の時間足を読むのと同じように読みます
  （自分より前に確定した最後のバー。<code>atClose</code> では自分と一緒に確定するバー。
  <code>live</code> では形成中のバー）。相手のバーは、始まってから自分の間隔 1 つ分の後に終わり、時間足を指定したときは
  その期間とともに確定します。相手のバーに抜けがあれば、抜けの前の最後のバーを読み、同じ時刻のバーが 2 本あれば、
  後から渡されたほうが使われます。相手のバーがない間は、値はすべてのバーで <code>NaN</code> で、
  バーが届くとスクリプトは再実行されます。
</p>
<pre><code>{`inputs: { other: { default: 'ETHUSDT' } },
setup({ inputs, plot, request }) {
  const other = request.security(null, () => (bar) => bar.close, { symbol: inputs.other, atClose: true })
  const ratio = plot('Ratio')
  return (bar) => { ratio.set(bar.close / other(bar)) }
}`}</code></pre>
<p>
  チャートは、スクリプトがどのシンボルを読むかを、その入力に対する setup から知り、<a href={href('/docs/api#comparing-symbols')}>比較ライン</a>のときと同じように
  <code>symbolSeriesRequest</code> でアプリにそのバーを求めます。アプリは
  <code>chart.setSymbolSeries(symbol, bars)</code> で渡し、バーが変わるたびにもう一度渡します。<code>ChartWidget</code> は、
  チャートの時間足でデータアダプターからそれらを取得します。スクリプトが読める他のシンボルは最大 40 個です。ワーカーで実行する場合、
  ワーカーがスクリプトを実行した後に、読むシンボルが伝えられ、バーはチャートのバーと一緒にワーカーへ送られます。シンボルの
  名前はスクリプトから来ます：リクエストに入れる前に、閲覧者がシンボル検索に入力したものと同じように
  扱ってください。
</p>
<p>
  setup の中ではなく、スクリプトの実行中に名前が決まるシンボル（入力に書いたリストを、バーごとに順にたどる場合）は、
  <code>request.bySymbol(interval, setup, options)</code> で読みます：これは <code>read(bar, symbol)</code> を返し、
  <code>{'{'} symbol {'}'}</code> を付けた <code>request.security</code> と同じようにそのシンボルを読みます。シンボルごとに、
  <code>setup</code> の計算をそれぞれ別に持って実行されます。後のバーで初めて名前が出たシンボルは、そのシンボル自身の最初のバーから
  読まれ、一部のバーで名前が出なかったシンボルは、止まっていた所から続けて読まれます。チャートは、スクリプトが名前を出した
  シンボルをそれぞれ求め（そのとき <code>run.symbols</code> と <code>plugin.symbolsOf(config)</code> が、setup のシンボルと
  合わせてそれを返します。全部で最大 40 個です）、そのバーが届くとスクリプトを再実行します。チャートがすでに持っているシンボルは
  すぐに読まれます。空の名前は <code>NaN</code> になります。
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

<h3 id="lower-intervals">下位の時間足</h3>
<p>
  <code>request.lower(interval, setup, options)</code> は各バーの中を読みます：そのバーの中で始まる下位の時間足のバー
  （15 分足のチャートでの <code>'1m'</code>）を時刻順に、1 本ずつ <code>setup</code> の計算に渡し、
  計算は独自の実行の中でそれらを順に処理します。チャートの各バーは、その値のリストを受け取ります：この例では最大
  15 個で、中に下位のバーがないバーでは空、下位のバーがまったくない間はすべてのバーで空です。日足以上の
  バーは、取引所の時計での、その日、週、月のバーを含みます。<code>{'{'} symbol {'}'}</code> は
  他のシンボルの下位のバーを読みます。チャートより上位の時間足はエラーになります。スクリプトが読める下位の時間足は
  最大 8 つです。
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
  下位のバーは、他のシンボルのバーと同じく、アプリが用意します：チャートは
  <code>intervalSeriesRequest</code>（<code>{'{'} interval, symbol? {'}'}</code>。チャート自身のシンボルなら symbol はありません）でそれを求め、
  <code>chart.setIntervalSeries(interval, bars, symbol?)</code> がそれを渡したとき、そしてもう一度渡したときに、
  スクリプトを再実行します。チャート自身のシンボルの下位のバーは、チャートが別のシンボルを表示すると破棄され、あらためて求められます。
</p>
<p>
  ライブのバーの下位のバーは <code>chart.updateIntervalSeries(interval, bars, symbol?)</code> で渡します：最新の値を持つ
  形成中のバーと、その後のバーで、これらは、渡した最初のバーの時刻以降に保持されているバーと置き換わります。
  スクリプトはチャートのライブのバーだけを再実行し、下位の実行は最後に実行した下位のバーから続きます。それより前の
  下位のバーが変わったとき、またはライブのバーより前のチャートのバーの中で下位のバーが変わったか新しく来たときは、
  最初から実行し直します。<code>ChartWidget</code> は、どちらもデータアダプターから
  行います：チャートのバーがさかのぼる所まで下位のバーを取得し（最大 100,000 本）、その後、チャートのライブのバーが
  動いている間、ライブのバーの下位のバーを、多くても 5 秒に 1 回、取得し直します。動きのない市場とリプレイでは何も取得しません。
</p>
<pre><code>{`chart.on('intervalSeriesRequest', async ({ payload }) => {
  const symbol = payload.symbol ?? chart.getSymbol()
  chart.setIntervalSeries(payload.interval, await adapter.fetchHistory(symbol, payload.interval, 5000), payload.symbol)
})
chart.getRequiredIntervals()   // what to fetch again
// the live bar's minutes, as they form: from the last one given on
chart.updateIntervalSeries('1m', await adapter.fetchHistory(chart.getSymbol(), '1m', 3))`}</code></pre>

<h2>制限</h2>
<p>
  実行は、制限のどれかを超えたバーでスクリプトを止め、そのエラーがどの制限かを示します（<code>limit: 'loop'</code>、
  <code>'array'</code>、<code>'time'</code>）。
</p>
<ul>
  <li><strong>ループのステップ数。</strong>ループを一周するたびに一度呼ぶ <code>loop()</code> が、1本のバーのステップを数えます。100万（<code>loopSteps</code>）を超えるとそのバーは止まるので、終わらないループでもチャートは固まりません。<code>loop(n)</code> は、一度にまとめて行う処理（<code>n</code> 個のリストのソート）のために、<code>n</code> ステップを数えます。値のウィンドウをバーごとに読む <code>ta</code> の計算（<code>median</code>、<code>highest</code>、<code>pivothigh</code>、<code>correlation</code>…）は、読んだ値の数を数えます。</li>
  <li><strong>ウィンドウ。</strong>値のウィンドウを保持する <code>ta</code> の計算（<code>sma</code>、<code>highest</code>、<code>median</code>、<code>valuewhen</code>…）が保持するのは、Pine と同じく最大 5,000 本のバーです。それより長いものは、メモリーを確保する前に、作られた時点で例外を投げます。ウィンドウを保持しない計算（<code>ema</code>、<code>rma</code>、<code>atr</code>）は、どんな長さでも受け取ります。</li>
  <li><strong>リスト。</strong><code>state.array</code> が持てる数は最大 100,000 個です（<code>arraySize</code>）。バーごとに数を追加して一度も削らないリストは、長いチャートではより大きな <code>arraySize</code> が必要です。または <code>shift()</code> で短く保ちます。</li>
  <li><strong>時間。</strong><code>runMs</code> を設定すると、<code>load</code>、<code>tick</code>、<code>next</code> がその ms を超えたとき、終わったばかりのバーで止まります。</li>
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
  上位の時間足の実行も同じループのステップ数とリストの大きさに従い、その時間はスクリプトの時間に含まれます。
  エラーを捕まえて続行するスクリプトも同じように止められます。戻らないバー（中に <code>loop()</code> のないループ）は、
  ページ自身のスレッドでは止められません。それにはワーカーが必要です。
</p>

<h2>ワーカーで実行する</h2>
<p>
  スクリプトはワーカーで実行できるので、戻らないバーがあってもページは固まりません。ワーカーのモジュールが
  スクリプトを提供し、ページは <code>scriptWorkerIndicator</code> でそれぞれを登録します：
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
  ページはバーを一度送り、その後はティックごとに1本ずつ送り、ワーカーが返す点を描きます。最初の答えが届くまで
  インジケーターは何も描きません。1つのリクエストに <code>timeoutMs</code>（未設定なら5秒。最初のバーの読み込みも含む）以内に
  答えないワーカーは止められます。固まる原因となったスクリプトはそれを示し（<code>limit: 'time'</code>）、別の入力のとき、
  または固まったときのバーから続かないバー（別のシンボルや時間足）のときだけ再び読み込まれ、ティックごとには
  読み込まれません。他のスクリプトは新しいワーカーで再び読み込まれます。削除されたインジケーターの実行も一緒に消え、
  何も実行しなくなったワーカーは止められます。setup もページで一度実行され、スクリプトが何を描くかを知ります。
</p>

<h2>ソースから作るスクリプト</h2>
<p>
  エディターや独自の言語のために：ページはソースだけを送り、ワーカーが、渡された <code>resolve</code> でそこからスクリプトを
  作ります。setup もワーカーで実行されるので、スクリプトのどの部分もページでは実行されず、
  ページの Content Security Policy が <code>eval</code> を許可する必要はありません。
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
    <code>scriptFromWorker</code> は、スクリプトが何を描くかをワーカーに尋ね、失敗すると
    <code>ScriptSourceError</code> で拒否されます：そのエラーには <code>line</code> があり、ワーカーが <code>timeoutMs</code> 以内に
    答えなかったときは <code>limit: 'time'</code> があります。
  </li>
  <li>
    <code>chart.replaceIndicator</code> は、それを前に描かれていたバージョンと置き換えます
    （<a href={href('/docs/plugins')}>プラグイン</a>）。前のバージョンは、新しいバージョンの値が届くまで描かれます。
  </li>
  <li>
    <code>{`scriptFromWorkerNow({ id, source, descriptor, spawn })`}</code> は、以前から保持しておいた
    <code>descriptor</code>（<code>plugin.descriptor</code>。ただのデータです）を渡すことで、待たずにすぐ得られます：保存したスクリプトを
    描くレイアウトを復元する前に、これでスクリプトを登録してください。スクリプトのものではないディスクリプターは
    <code>TypeError</code> を投げます：そのときと、コンパイラーが新しくなったときは、<code>scriptFromWorker</code> にもう一度尋ねてください。
  </li>
  <li>
    <code>errorAtLine(error, line)</code> は、<code>resolve</code> の中でもバーの中でも、エラーがソースのどの行で止まったかを
    示します。<code>errors</code> はそれを <code>line</code> として伝えます。
  </li>
  <li>
    <code>resolve</code> がテキストから作ったコードを実行するなら、ワーカーもそうします：ワーカーのファイルは、それ専用の
    ポリシー（<code>default-src 'none'; script-src 'self' 'unsafe-eval'</code>）を付けて配信してください。このポリシーは
    スクリプトをネットワークからも遠ざけます。ワーカーが <code>fetch</code> などを自分のスコープから外していても、ポリシーは必要です：
    <code>import()</code> は構文なので、ワーカーの中の何もそれを取り除けず、それを自分のファイルだけに限るのは
    ポリシーです。
  </li>
  <li>
    ワーカー 1 つにスクリプト 1 つです：<code>spawn</code> は、呼ばれるたびに新しいワーカーを起動します。1 つのワーカーを複数の
    スクリプトに使うと、あるスクリプトが、別のスクリプトのために送られたソースやバーを読めてしまいます。
  </li>
</ul>

<h3>ページがワーカーから受け取るもの</h3>
<p>
  ページは、ワーカーの答えを、自分が書いていないコードが送ったかもしれないものとして読みます。受け取るのは、その実行の、
  待っている最も古いリクエストへの答えだけです。型の違うフィールド、送っていないバーの点、実行が保持する数を超える描画や
  エラー、誰も求めていない答えがあると、ワーカーとその中のすべての実行が止められ（理由はエラーが示します）、
  それらは、固まったスクリプトと同じ場合にだけ再び読み込まれます。4,096 文字を超えるテキストは切られ、色ではない色
  （引用符、コロン、<code>url(</code> を含むもの）は除かれるので、スクリプトが描くものがページに何かを読み込ませることはありません。
</p>

<h2>まだないもの</h2>
<ul>
  <li>Pine Script のソース：これらのスクリプトへのコンパイラーを予定しています。</li>
</ul>
