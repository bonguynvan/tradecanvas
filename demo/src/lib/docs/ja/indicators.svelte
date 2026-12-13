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
  <title>インジケーター — TradeCanvas ドキュメント</title>
  <meta name="description" content="{catalog.length} 種類の組み込みテクニカルインジケーター：移動平均、バンド、オシレーター、出来高、ボラティリティ。ソースの指定、インジケーターへの適用、編集できるレベルに対応しています。" />
</svelte:head>

<h1>インジケーター</h1>
<p>
  {catalog.length} 種類の組み込みインジケーターがあります。id を指定して追加します。省略したパラメーターは
  既定値になり、無効な値も既定値に戻ります。
</p>

<h2>インジケーターの追加</h2>
<pre><code>{`const ema = chart.addIndicator('ema', { period: 50 })          // on the price pane
const rsi = chart.addIndicator('rsi', { period: 14 }, 'bottom') // in a pane of its own
chart.updateIndicator(rsi, { period: 21 })
chart.removeIndicator(rsi)`}</code></pre>
<p>
  <code>addIndicator</code> はインスタンス id を返します。同じインジケーターを何度でも追加でき、
  インスタンスごとに独自の入力、色、レベルを持てます。
</p>

<p>
  TypeScript では、組み込みインジケーターの id と入力に型があります。<code>BuiltInIndicators</code> は各インジケーターの入力と
  その既定値、ラインのキーを並べているので、エディターが入力中に候補を出し、名前を打ち間違えた入力は型チェックで失敗します。
  プラグインが登録したインジケーターは任意の id と入力を受け付けます。
</p>

<h2>ソースとインジケーターへの適用</h2>
<p>
  下の表で <em>ソース</em> と記されたインジケーターは、終値以外の価格
  （<code>open</code>、<code>high</code>、<code>low</code>、<code>hl2</code>、<code>hlc3</code>、
  <code>ohlc4</code>、<code>hlcc4</code>）や、別のインジケーターのラインに対して計算できます。
  RSI の移動平均は RSI のペインに RSI のスケールで描かれ、RSI を削除すると一緒に消えます。
</p>
<pre><code>{`import { indicatorSource } from '@tradecanvas/chart'

chart.updateIndicator(ema, { source: 'hlc3' })
const smoothed = chart.addIndicator('sma', { period: 9, source: indicatorSource(rsi, 'value') })`}</code></pre>
<p>
  ペインのインジケーター同士で 1 つのペインを共有することもできます：
  <code>chart.addIndicator('stochastic', &#123;&#125;, 'bottom', &#123; pane: rsi &#125;)</code>。
</p>

<h2>レベル、色、値</h2>
<pre><code>{`chart.setIndicatorLevels(rsi, [20, 50, 80])   // null restores 30 / 70
chart.updateIndicatorStyle(rsi, { colors: ['#f2a93b'], lineWidths: [2] })
chart.setIndicatorVisible(rsi, false)

await chart.whenIndicatorsReady()   // at once in 3.x; from 4.0, its code the first time one is added
const series = chart.getIndicatorOutput(rsi)?.series ?? []
const latest = series[series.length - 1]?.value   // keyed by the line keys below`}</code></pre>
<p>
  値は、インジケーターを追加した時点でそろっています。4.0 からは、組み込みインジケーターのコードは、それを初めて追加したとき、
  またはそれを含むレイアウトを読み込んだときに読み込まれるので、インジケーターを 2 つ表示するページがダウンロードするのはその 2 つだけです。
  それまで出力は <code>pending</code> です。読み取りの前に <code>await chart.whenIndicatorsReady()</code> を置けば（3.x ではすぐに解決します）、
  4.0 でも読み取りは正しいままです。値が届くと <code>indicatorUpdate</code> が発火します。
</p>
<p>
  各ラインの最新値は凡例に表示されます。ラインの色で軸上にもタグ表示するには、
  <code>features.indicatorValueLabels: true</code> または <code>setIndicatorValueLabelsVisible(true)</code> で
  オンにします（既定ではオフ）。ペインのライン、レベル、軸、クロスヘアは 1 つのスケールを共有します。
</p>

<h2>一部の時間足だけに表示</h2>
<p>
  インジケーターを一部の時間足だけに表示できます。たとえば 200 日移動平均は日足以上だけ、速いオシレーターは分足だけ、
  といった使い方です。時間足の種類（ティック、秒、分、時間、日、週、月）ごとに、そのまま表示する、オフにする、
  値の範囲を指定する、のいずれかにでき、指定しなかった種類ではすべての時間足に表示されます。チャートは、
  接続しているストリームの時間足にルールを照らし合わせ、時間足が変わるたびに判定し直します。<code>setData</code> で渡したバーには
  <code>chart.setDataTimeframe('1h')</code> で時間足を伝えます（ChartWidget は自動で行います）。どちらもなければインジケーターを表示します。ルールはレイアウトとともに保存され、ほかの編集と同じように元に戻せます。
</p>
<pre><code>{`chart.setIndicatorIntervals(ema, { seconds: false, minutes: false, hours: [1, 4] })
chart.getIndicatorIntervals(ema)    // { seconds: false, minutes: false, hours: [1, 4] }
chart.setIndicatorIntervals(ema, null)  // ふたたびすべての時間足に表示`}</code></pre>
<p>
  <code>getActiveIndicators()</code> は、それぞれが <code>visible</code>（オン）かどうかと、
  <code>shown</code>（この時間足で描画されている）かどうかを返します。ChartWidget では、描画されていない間は
  凡例の行がグレー表示になります。
</p>

<h2>ChartWidget では</h2>
<p>
  ツールバーの <strong>インジケーター</strong> でダイアログが開きます。入力すると、名前または略称ですべてのインジケーターを
  検索できます（<kbd>Enter</kbd> で最も一致するものを追加）。脇のグループ一覧から選ぶこともできます：
  <strong>お気に入り</strong>、<strong>テンプレート</strong>、<strong>すべて</strong>、続いて種類ごとのグループ
  （移動平均、トレンド、オシレーター、ボラティリティ、出来高、バンドとチャネル、価格とパターン）です。
  行を選ぶとそのインジケーターが追加され、ダイアログは次の追加のために開いたままです。数字はチャート上にいくつあるかを示し、
  横の星でお気に入りに入れられます。スマートフォンでは、グループはリストの上に一列に並ぶチップになります。
</p>
<p>
  インジケーターの設定（凡例の行の名前か歯車から開きます）には 3 つのタブがあります：<strong>パラメーター</strong>、
  <strong>スタイル</strong>（ラインごとの行で表示の有無、色、線種を設定し、ほかに線の太さ、オーバーレイの価格スケール、レベル）、
  <strong>表示</strong>（表示する時間足）です。編集はすぐに反映されます。<strong>キャンセル</strong>または
  <kbd>Esc</kbd> ですべて元に戻り、<strong>OK</strong> で確定します。<strong>初期設定</strong> では設定をリセットするか、
  初期設定として保存できます。保存すると、このブラウザーでは同じ種類の新しいインジケーターが
  このパラメーターと見た目で始まります。
</p>

<h2>価格ペインに表示 ({overlays.length})</h2>
<table>
  <thead><tr><th>id</th><th>名前</th><th>既定のパラメーター</th><th>ライン</th></tr></thead>
  <tbody>
    {#each overlays as ind (ind.id)}
      <tr>
        <td><code>{ind.id}</code></td>
        <td>{ind.name}{#if hasSource(ind)} <small>· ソース</small>{/if}</td>
        <td><code>{params(ind) || '—'}</code></td>
        <td>{lines(ind) || '—'}</td>
      </tr>
    {/each}
  </tbody>
</table>

<p>
  <code>mtfma</code> は、上位時間足の移動平均を現在のチャートに描きます。たとえば 1 時間足のバーに
  日足の 50 MA を表示できます。上位時間足の<em>確定した</em>終値だけを平均するため、境界ごとに
  階段状に変化し、リペイントすることはありません。
</p>

<p>
  <code>vwap</code> は <code>anchor</code> で計算をやり直します。<code>'session'</code>（既定）は取引日ごと、取引所の
  タイムゾーンの午前 0 時から（銘柄の <code>timeZone</code>、なければ市場の、なければ UTC）。<code>'week'</code> は
  毎週月曜、<code>'month'</code> は毎月 1 日、<code>'all'</code> はリセットせず、読み込んだ全バーの平均なので、古い履歴を
  読み込むと値が変わります。日足ではセッション VWAP は各バーの典型価格そのものなので、日足チャートでは
  <code>'week'</code> か <code>'month'</code> を選んでください。<code>svwap</code> は σ バンド付きのセッション VWAP、
  <code>avwap</code> はアンカーしたバーから始まります。<code>svwap</code>、<code>mtfma</code>、前日の価格ライン、
  マーケットプロファイルのセッションも同じタイムゾーンで日を区切ります。<code>mtfma</code> の 2h から 12h までの足も
  取引所の午前 0 時から始まり（フィード自身の 4h 足は UTC の区切りのまま）、日足では <code>svwap</code> はバンドなしで
  ラインだけを出します。ChartWidget では、ほかの起点の VWAP は凡例・チップ・オブジェクトパネルで起点の名前付き（'VWAP 週'）になり、起点とその選択肢はウィジェットの言語で表示されます。CSV の列は <code>VWAP</code> のままです。
</p>
<pre><code>{`chart.addIndicator('vwap')                      // 取引日ごとにやり直す
chart.addIndicator('vwap', { anchor: 'week' })  // 毎週月曜：日足向け
chart.addIndicator('vwap', { anchor: 'all' })   // 読み込んだ全バー、以前と同じ`}</code></pre>

<p>
  <code>volumeProfile</code> は価格帯ごとに 1 行を描画領域の左端から描き、各行の長さはその価格帯で取引された出来高に従います。
  行は半透明なので、上に重なる凡例も下にあるローソク足も読み取れます。<code>updateIndicatorStyle</code> で
  <code>opacity</code> を下げると、さらに薄くできます。
</p>

<h2>独自のペインに表示 ({panes.length})</h2>
<table>
  <thead><tr><th>id</th><th>名前</th><th>既定のパラメーター</th><th>ライン</th><th>レベル</th></tr></thead>
  <tbody>
    {#each panes as ind (ind.id)}
      <tr>
        <td><code>{ind.id}</code></td>
        <td>{ind.name}{#if hasSource(ind)} <small>· ソース</small>{/if}</td>
        <td><code>{params(ind) || '—'}</code></td>
        <td>{lines(ind) || '—'}</td>
        <td>{'levels' in ind ? ind.levels?.join(', ') : '—'}</td>
      </tr>
    {/each}
  </tbody>
</table>

<p>
  <code>voldelta</code>（Volume Delta）は、各バーで買い手が取った出来高から売り手が取った出来高を引いたものです。
  誰が約定を取ったかを示すバー（その <code>buyVolume</code>）は本当のデルタを返します。示さないバーは引け方から読みます：
  始値以上で引ければ出来高すべてをプラス、そうでなければマイナスとし、これが OHLCV のバーでできる最も近い値です。
  <code>mode: 0</code> はバーごとのヒストグラム、<code>mode: 1</code> は累積デルタで、
  <code>anchor</code> の期間ごとに数え直します（<code>'session'</code>、<code>'week'</code>、<code>'month'</code>。
  既定の <code>'all'</code> では数え直しません）。
</p>

<h2>アジアの相場ソフトでおなじみの指標</h2>
<p>
  韓国、日本、ベトナムのトレーダーが相場ソフトで使い慣れた指標：サイコロジカルライン（<code>psy</code>）と新サイコロジカルライン（<code>newpsy</code>）、ボリュームレシオ（<code>vr</code>）、AB レシオ（<code>abratio</code>）、<code>sonar</code>、<code>sigma</code>、バイナリーウェーブ（<code>binarywave</code>）、売買代金（<code>tradevalue</code>）と出来高増減（<code>volchange</code>）、DeMark の予測レンジ（<code>demark</code>）、最大 20 本の移動平均レインボー（<code>rainbow</code>）。売買代金は各足の終値 × 出来高による推定値で、取引所の公式値はそのデータフィードにあります。
</p>
<pre><code>{`chart.addIndicator('psy', { period: 10 }, 'bottom')              // 上昇引けの割合。25 と 75 を表示
chart.addIndicator('vr', { period: 20 }, 'bottom')                // 上昇日と下落日の出来高の比
chart.addIndicator('tradevalue', {}, 'bottom')                    // 各足の終値 × 出来高
chart.addIndicator('rainbow', { first: 10, step: 10, count: 10 }) // 10〜100 本の 10 本の平均線`}</code></pre>

<h2>ローソク足パターン</h2>
<p>
  1〜5 本の足からなる 64 パターン：十字線、カラカサと流れ星、丸坊主と寄り付き坊主；包み足、はらみ線、切り込み線とかぶせ線、毛抜き、キッキング；明けの明星と宵の明星、捨て子線、赤三兵と三羽烏、スリーインサイドとスリーアウトサイド、タスキ；スリーラインストライク、三法、マットホールド、ブレイクアウェイ、ラダーボトム。反転パターンは反転する対象のトレンドの後でのみ数え（パターン前の終値が 10 本平均と 10 本前の終値の両方を超えていること、<code>trendPeriod</code>）、実体の長短はそれ以前の足の平均実体と比べます。指標は強気パターンの下、弱気パターンの上に矢印を描き、足の幅が十分なら略称を添えます。複数のパターンが終わる足では最も長いものを表示します。<code>reversal</code>、<code>continuation</code>、<code>indecision</code>（1 か 0）で種類を選びます。
</p>
<pre><code>{`chart.addIndicator('candlepatterns')                  // パターンが終わる足ごとに矢印と名前
chart.addIndicator('candlepatterns', { indecision: 1 }) // 十字線やコマも表示

import { detectCandlePatterns, CANDLE_PATTERNS } from '@tradecanvas/chart'

const found = detectCandlePatterns(bars, { patterns: ['bullishEngulfing', 'hammer'] })
// [{ index, time, pattern: { id, name, short, direction, kind, bars } }]
CANDLE_PATTERNS.length                                 // 64`}</code></pre>
<p>
  パターンを探すだけでチャートを描かないページ（スキャナー、スクリーナー）は、この 2 つを
  <code>@tradecanvas/core/patterns</code> から import します。検出器だけで gzip 約 4 kB、独立したチャンクになるので、
  アプリの他のページがチャートを使っていても、このページはチャートのエンジンを読み込みません。
  import するにはアプリの依存関係に <code>@tradecanvas/core</code> を加えます。
</p>
<pre><code>{`import { detectCandlePatterns, CANDLE_PATTERNS } from '@tradecanvas/core/patterns'`}</code></pre>

<h2 id="fair-value-gaps">フェアバリューギャップ</h2>
<p>
  3 本のバーのうち、3 本目の安値が 1 本目の高値より上にある（下落では 3 本目の高値が 1 本目の安値より下にある）とき、フェアバリューギャップが残ります。その間の価格では中央のバーだけが取引されています。チャートはその価格帯にボックスを描きます。ギャップが開いている間は中央のバーから右端まで、上昇のギャップはティール、下落のギャップはピンクです（ローソク足パターンのマークと同じ色で、ローソク足の緑と赤とは分けています。インジケーターのスタイルで変更できます）。その後、最初に全体を通過したバーがギャップを埋め、<code>showFilled</code> が 1 でない限りチャートから消えます。<code>detectFairValueGaps</code> はチャートなしですべてを返し、それぞれを埋めたバーも分かります。
</p>
<pre><code>{`chart.addIndicator('fvg')                              // 開いているギャップごとにボックス
chart.addIndicator('fvg', { minPercent: 0.1 })         // 価格の 0.1% 未満のギャップを除く
chart.addIndicator('fvg', { showFilled: 1 })           // 埋まったギャップも薄く残し、埋めたバーまで描く

import { detectFairValueGaps } from '@tradecanvas/chart'

detectFairValueGaps(bars, { minPercent: 0.1 })
// [{ index, formed, direction: 'up' | 'down', top, bottom, filledAt }]`}</code></pre>

<h2 id="divergences">ダイバージェンス</h2>
<p>
  ダイバージェンスとは、価格とオシレーターが 2 回ずつ転換しながら、同じ方向には動かないことです。強気は 2 つの安値で起こります。価格は安値を切り下げ、オシレーターは安値を切り上げます。弱気は 2 つの高値で起こります。価格は高値を切り上げ、オシレーターは高値を切り下げます。<code>rsidiv</code> は RSI に、各ダイバージェンスの 2 つの転換点を結ぶ線と 2 つ目の点のマークを加えたものです。<code>hidden: 1</code> で隠れたダイバージェンス（価格は保ち、RSI は保たない）も破線で加わります。転換点は前の <code>left</code> 本と後の <code>right</code> 本より突出している必要があるため、ダイバージェンスは <code>right</code> 本遅れて確定し、確定させるバーが確定した後は変わりません（そのバーが形成中のうちは、現れたり消えたりすることがあります）。2 つの転換点の間隔は <code>minBars</code> から <code>maxBars</code> 本です。<code>detectDivergences(bars, line, options)</code> はバーごとに 1 つの値を持つ任意の系列（値がない所は null）を読み、チャートは不要です。
</p>
<pre><code>{`chart.addIndicator('rsidiv', {}, 'bottom')                    // RSI とそのダイバージェンス
chart.addIndicator('rsidiv', { hidden: 1 }, 'bottom')         // 隠れたダイバージェンスも、破線で
chart.addIndicator('rsidiv', { left: 3, right: 3 }, 'bottom') // 近い転換点: 3 本遅れで確定し、数も増える

import { detectDivergences } from '@tradecanvas/chart'

detectDivergences(bars, macdHistogram, { left: 5, right: 5, minBars: 5, maxBars: 60, hidden: true })
// [{ kind: 'bullish' | 'bearish', hidden, from, to, confirmed, valueFrom, valueTo, priceFrom, priceTo }]`}</code></pre>

<h2 id="session-volume-profile">セッション出来高プロファイル</h2>
<p>
  <code>svp</code> は取引日ごとの価格別出来高を描きます。その日の値幅を <code>rows</code> 行に分け、各バーの出来高をその値幅がかかる行に均等に配り、その日の最初のバーから右へ伸びる行として描きます。その上に、その日のポイント・オブ・コントロール（出来高が最も多い行）とバリューエリア（その周りで、その日の出来高の <code>valueArea</code> パーセント、既定 70 を占める行。Market Profile と同じく、重い側から 2 行ずつ加えます）を、その日を横切る線で示します。1 日は取引所の時計の午前 0 時に始まります（<code>setExchangeTimeZone</code>）。Session VWAP と同じです。各バーの <code>poc</code>、<code>vah</code>、<code>val</code> はそのバーの 1 日全体の値なので、そのバーより後のバーも含みます。過去の日では朝のバーがその日の引け時点のプロファイルを持ち、取引中の日では取引とともに動きます。1 日を読むためのもので、そのバーでのシグナルやバックテストには向きません。<code>volumeProfile</code> は読み込んだ全バーで 1 つのプロファイルです。<code>sessionVolumeProfiles</code> はチャートなしで各日の行を返します。
</p>
<pre><code>{`chart.addIndicator('svp')                           // 1 日に 1 つのプロファイル、POC とバリューエリア付き
chart.addIndicator('svp', { rows: 40, valueArea: 68 }) // 細かい行、狭いバリューエリア

import { sessionVolumeProfiles } from '@tradecanvas/chart'

sessionVolumeProfiles(bars, { rows: 24, valueArea: 70, timeZone: 'America/New_York' })
// [{ start, end, time, low, high, rowHeight, volumes, total, poc, valueAreaLow, valueAreaHigh, valueAreaRows }]`}</code></pre>

<h2 id="order-blocks">オーダーブロック</h2>
<p>
  スイングハイは、前の <code>length</code> 本より高く、後の <code>length</code> 本より低くないバーです（既定 5）。そのため <code>length</code> 本遅れて確定します。スイングローは下向きに同様です。まだ抜かれていない直近のスイングハイを終値が上抜けると、スイングとその終値の間で最も安いバーが強気のオーダーブロックになり、範囲はその高値から安値です。直近のスイングローを終値が下抜けると、その間で最も高いバーが弱気のオーダーブロックになります。1 つのスイングから作られるブロックは 1 つです。<code>orderblocks</code> は各ブロックをフェアバリューギャップと同じ色のボックスで描き、有効な間は右端まで伸ばします。終値がブロックを抜けると（強気は下へ、弱気は上へ）ブレイクとなり、<code>showBroken</code> が 1 でない限り消えます。有効なブロックは各側の直近 <code>count</code> 個だけを描きます（既定 5、0 ですべて）。古く遠いものは画面を散らかすだけです。<code>detectOrderBlocks</code> はチャートなしですべてを返し、それぞれを抜いたバーも分かります。
</p>
<pre><code>{`chart.addIndicator('orderblocks')                    // 有効なブロック
chart.addIndicator('orderblocks', { count: 3 })        // 各側の直近 3 個
chart.addIndicator('orderblocks', { length: 3 })       // 短いスイング: ブロックが増え、早く確定
chart.addIndicator('orderblocks', { showBroken: 1 })   // ブレイクされたものも薄く、ブレイクしたバーまで

import { detectOrderBlocks } from '@tradecanvas/chart'

detectOrderBlocks(bars, { length: 5 })
// [{ kind: 'bullish' | 'bearish', index, formed, top, bottom, swing, brokenAt }]`}</code></pre>

<h2>独自のインジケーター</h2>
<p>
  手短な方法は <code>defineIndicator</code> です：入力と、バーから線を返す 1 つの関数を渡し、
  計算には <code>ta</code> を使います（<code>ta.ema</code>、<code>ta.rsi</code>、<code>ta.crossover</code>…）。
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
  長い履歴の上でティックに追従するインジケーターや、独自のものを描くインジケーターでは、
  <code>IndicatorBase</code> を継承し、描画する内容（<code>plots</code>）、ペインのスケール、レベル、
  入力を宣言します。描画のコードを書かなくても、チャートが描画し、ペインのスケールを調整し、値をタグ表示し、
  ウィジェットの凡例と設定に表示します。<code>category</code>（<code>'oscillators'</code>、<code>'volume'</code>…）を
  指定するとインジケーターダイアログのそのグループに入り、指定しなければ「その他」に入ります。
  独自のグループ <code>{`{ id: 'my-app', label: 'My App' }`}</code> を指定すると、アプリのインジケーターがその名前の下に、
  組み込みの種類より前にまとめて並びます。詳しくは
  <a href="https://github.com/bonguynvan/tradecanvas/blob/main/skills/tradecanvas/references/recipes.md#a-custom-indicator">カスタムインジケーターのレシピ</a>を参照してください。
  日・週・月でバーをまとめるインジケーターは、取引所のタイムゾーンを <code>config.exchangeTimeZone</code>
  で読めます（チャートが設定します。未設定なら UTC）。タイムゾーンが変わると、それを読むインジケーターと
  その線を読むものだけを計算し直します。タイムゾーンを読まない自作のインジケーターは、descriptor に
  <code>readsExchangeTimeZone: false</code> と書けばそのまま残ります。
  チャートの時間足は <code>config.interval</code> です（未設定なら不明）。値が時間足によって変わるインジケーターは
  <code>readsInterval: true</code> と書き、時間足が変わると計算し直されます。
</p>
<p>
  各入力の <code>kind</code>（<code>'int'</code>、<code>'number'</code>、<code>'boolean'</code>、
  <code>'choice'</code>、<code>'source'</code>、<code>'color'</code>、<code>'text'</code>）と
  <code>min</code>・<code>max</code>・<code>step</code> が、設定画面での入力欄を決めます。
  <code>'int'</code> は期間の読み方と同じく、入力した時点で整数に丸められます。<code>kind</code>
  がなければ既定値から判断します（数値は <code>'number'</code>。丸められるのは <code>'int'</code> と宣言したものだけです）。<code>describeInputs(descriptor)</code>
  は、設定ダイアログ、このドキュメント、MCP サーバーが読むとおりに入力を一覧にします。
</p>
<pre><code>{`inputs: {
  period: { kind: 'int', min: 2, max: 500 },
  mult: { kind: 'number', min: 0.1, step: 0.1 },
  source: { source: true },
  type: { kind: 'choice', options: [{ value: 'ema', label: 'Exponential' }, { value: 'sma', label: 'Simple' }] },
}`}</code></pre>
<p>
  選択肢の <code>options</code> は値だけか、設定画面に表示するラベルを付けた値（<code>{'{ value, label }'}</code>）で、
  ラベルはアプリの言語で書きます。インジケーターに渡されるのは値です。
</p>
<p>
  ディスクリプターはプロットの見た目も宣言し、チャートはそのとおりに描きます。<code>fills</code> は両方に値がある
  バーで 2 本のプロットの間を線の下に塗ります（塗りの <code>where</code> はフィールドを指し、そのフィールドに数値がある
  バーで終わる区間だけが塗られます：最後の数本だけ、あるセッションだけ、など。<code>acrossGaps: true</code> は、
  どちらかのプロットに値がないバーをまたいで、両方に値がある最後のバーから次に両方がそろうバーまでまっすぐに
  塗ります）。プロットの <code>width</code> はインジケーターの太さにかかわらず
  その太さに保ちます（細い中心線など）。<code>lineStyle</code> はスタイルが別の指定をするまで破線にし、設定
  ダイアログもその線種を表示して元に戻します。<code>opacity</code> は線を控えめにします。<code>breakOn</code>
  は期間に番号を振るフィールドを指し、その値が変わる所で線が途切れます。組み込みのチャネル、バンド、
  Supertrend、パラボリック SAR はこの方法で描かれます。
</p>
<pre><code>{`plots: [
  { key: 'upper', title: 'Upper', color: 0 },
  { key: 'middle', title: 'Basis', color: 1, width: 1, lineStyle: 'dashed' },
  { key: 'lower', title: 'Lower', color: 0 },
],
fills: [{ between: ['upper', 'lower'], color: 0, opacity: 0.1 }],`}</code></pre>
<p>
  <code>kind: 'markers'</code> のプロットは、フィールドに値があるバー（転換点、シグナル）に <code>shape</code>
  （<code>'triangleUp'</code>、<code>'triangleDown'</code>、<code>'arrowUp'</code>、<code>'arrowDown'</code>、
  <code>'dot'</code>、<code>'square'</code>、<code>'diamond'</code>）で印を付けます。位置はその値か、価格ペインでは
  バーの高値の上または安値の下です（<code>position: 'aboveBar'</code>、<code>'belowBar'</code>）。読み取る値ではないので、
  凡例に値は出ず、軸にタグは付かず、エクスポートに列もなく、別のインジケーターが読める線としても提示されません。
  ペインでは、印はその値の位置に置かれます。印のないバーではフィールドを未設定のままにします。
</p>
<p>
  印の幅はバーが許すかぎりで、4〜8 px です。閲覧者はインジケーターの「スタイル」タブで別の形とサイズを選び、
  コードではプロットのスタイルで設定します：<code>shape</code> と、幅をピクセルで表す <code>size</code>（2〜40）または
  <code>'auto'</code> です。Williams Fractals はこの方法で描かれます：高値の上に三角、安値の下に三角です。
</p>
<pre><code>{`chart.updateIndicatorStyle(fractals, { plots: { up: { shape: 'arrowUp', size: 14 }, down: { size: 'auto' } } });`}</code></pre>
<pre><code>{`plots: [
  { key: 'value', title: 'MACD', color: 0 },
  { key: 'turn', title: 'Turn', color: 1, kind: 'markers', shape: 'triangleUp', position: 'belowBar' },
],`}</code></pre>

<h2>ペイン：サイズ変更、折りたたみ、最大化、並べ替え</h2>
<p>
  ペインの上の<strong>区切り線をドラッグ</strong>してサイズを変えます。
  ChartWidget では各ペインの右上にボタンがあり、上下への移動、ヘッダーだけへの折りたたみ、
  最大化（ほかのペインは折りたたまれ、価格ペインは細い帯として残ります）ができます。
  保存したレイアウトには、各ペインのサイズ、順序、折りたたみ、最大化の状態が残ります。コードからも同じことができます：
</p>
<pre><code>{`chart.setPanelSize(rsi, 180)        // px, clamped to a minimum
chart.setPaneCollapsed(macd, true)  // fold to its header
chart.setMaximizedPane(rsi)         // null puts the panes back
chart.movePane(rsi, -1)             // one place up; 1 = down
chart.on('paneChange', (e) => e.payload.change)  // 'collapsed' | 'maximized' | 'order' | 'scale'
chart.setPaneScale(atr, { log: true, invert: false })  // log while its values are above 0
chart.setPaneScale(atr, { percent: true })             // labels in percent of its first value on screen`}</code></pre>
<p>
  ChartWidget でペインを右クリックすると、そのペイン独自の対数スケール、反転スケール、パーセントスケールを設定できます。
</p>

<h2>インジケーターを別のペインへ移動する</h2>
<p>
  インジケーターは、別のインジケーターのペインに加わる（そのペインのスケールを共有します）、独自のペインを持つ、
  価格ペインに戻る、のいずれもできます。自分が持ち主だったペインを離れても、そのペインのほかのインジケーターは残り
  （次のペインインジケーターがペインを引き継ぎます）、そのラインを使っているインジケーターは一緒に移動します。
  ChartWidget では、凡例の行にある <strong>⋯</strong> ボタンから、上のペイン、下のペイン、新しいペイン、価格ペインを選べます。
</p>
<pre><code>{`chart.moveIndicatorToPane(cci, rsi)      // into RSI's pane
chart.moveIndicatorToPane(cci, 'new')    // a pane of its own
chart.moveIndicatorToPane(ema, 'price')  // an overlay back to the price pane
chart.canMoveIndicatorToPane(cci, rsi)   // whether it would move`}</code></pre>

<h2>元に戻す操作とテンプレート</h2>
<p>
  インジケーターの追加、削除、編集、移動は、描画と同じ履歴に入る元に戻す操作の 1 ステップです
  （<kbd>Ctrl/⌘ Z</kbd>、<kbd>Ctrl/⌘ Shift Z</kbd>）。元に戻す操作で復活したインジケーターは元の id のまま戻るので、
  そのラインに設定したアラートも引き続き対応します。1 つのインジケーターへの連続した編集（色のドラッグ、期間の入力）は
  1 ステップにまとまります。レイアウトを読み込むと、履歴は新しく始まります。
</p>
<p>
  インジケーターは丸ごと取り出して戻すことができ、ChartWidget のインジケーターテンプレートはこの仕組みを使っています。
  インジケーターダイアログの「テンプレート」タブにある <strong>インジケーターをテンプレートとして保存…</strong> で、それら（入力、スタイル、レベル、ペイン）を
  名前を付けて保存し、テンプレートを選ぶとチャートのインジケーターがそれに置き換わります。これは 1 回の元に戻す操作にまとまります。
</p>
<pre><code>{`const setup = chart.getIndicatorSetup()   // what a layout keeps of them
chart.applyIndicatorSetup(setup)          // in place of the chart's indicators

new ChartWidget(host, { indicatorTemplates: true })  // the default`}</code></pre>

<h2>チャートの外での計算</h2>
<p>
  <code>IndicatorWorkerHost</code> は、パッケージに含まれるワーカー（<code>createIndicatorWorker()</code>）でバーからインジケーターを計算します。
  チャートが <code>indicatorWorker: 'auto'</code> で使うのと同じワーカーです。
  代わりに <code>null</code> を渡してプラグインを登録すれば、その場で計算します（SSR、テスト、スクリプト向け）：
</p>
<pre><code>{`import { IndicatorWorkerHost, RSIIndicator, createIndicatorWorker } from '@tradecanvas/core'

const config = { id: 'rsi', instanceId: 'rsi-1', params: { period: 14 } }

const inWorker = new IndicatorWorkerHost(await createIndicatorWorker())
const output = await inWorker.calculate('rsi', config, bars)

const inPlace = new IndicatorWorkerHost(null)
inPlace.registerFallbackPlugin(new RSIIndicator())
const same = await inPlace.calculate('rsi', config, bars)`}</code></pre>
