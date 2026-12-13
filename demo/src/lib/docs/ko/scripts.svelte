<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>스크립트 — TradeCanvas 문서</title>
  <meta name="description" content="@tradecanvas/script로 지표를 봉 단위로 작성합니다: 유지되는 상태, 과거 값, 스트리밍 ta 계산, 색, 그리기, 알림, 상위 시간 단위를 지원하며, 실시간 봉은 틱마다 다시 실행됩니다." />
</svelte:head>

<h1>스크립트</h1>
<p>
  <code>@tradecanvas/script</code>는 트레이더가 차트를 읽는 방식, 즉 한 번에 봉 하나씩 지표를 작성합니다.
  스크립트는 봉에서 봉으로 값을 유지하고, 자신의 과거 값을 다시 읽고, 한 번에 봉 하나를 받는 <code>ta</code> 계산을
  실행하며, 틱마다 실시간 봉을 다시 실행합니다. 스크립트는 평범한 지표가 되므로, 기본 제공 지표처럼 그려지고,
  눈금이 맞춰지고, 저장되고, 알림을 냅니다.
</p>
<p class="note">
  차트와 함께 설치합니다: <code>npm install @tradecanvas/script @tradecanvas/chart</code>. 1.0 전까지는 마이너 버전 사이에 API가 바뀔 수 있습니다.
  전체 시리즈를 한 번에 계산하는 지표라면 <a href={href('/docs/plugins')}>플러그인</a>을 작성하세요.
</p>

<h2>첫 스크립트</h2>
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
  입력은 지표의 설정입니다: 위젯의 설정 대화상자가 입력을 보여 주고,
  <code>addIndicator</code>는 입력을 이름으로 받습니다.
</p>

<h2>스크립트가 실행되는 방식</h2>
<ul>
  <li>
    <strong><code>setup</code>은 한 번 실행됩니다.</strong> 플롯, 표시, 채우기, 레벨을 선언하고,
    <code>ta</code> 계산과 유지되는 상태를 만든 뒤, 각 봉이 실행할 함수를 반환합니다.
  </li>
  <li>
    <strong>각 <code>ta</code> 계산은 자체 상태를 유지합니다:</strong> <code>ta.ema(9)</code>를 두 번 호출하면
    평균이 둘입니다. 봉에서가 아니라 <code>setup</code>에서 만들고, 모든 봉에서 각각에 값을 넣으세요: 일부 봉에서만
    값을 받은 계산은 그 봉들만 평균합니다. 그 값은 차트의 기본 제공 지표의 값과 같습니다.
  </li>
  <li>
    <strong>마감된 봉은 한 번 실행되고, 마지막 봉은 실시간으로 남습니다.</strong> 틱은 그 봉을 직전 봉이 남긴
    상태에서 다시 실행하므로, 틱 하나의 비용은 전체 시리즈가 아니라 봉 하나입니다. 새 봉이 오면 실시간 봉이 마감된 봉으로 한 번 더
    실행되므로, 실시간 결과는 봉을 불러온 결과와 같습니다.
  </li>
  <li>
    <strong>값은 <code>state</code>에 유지하세요.</strong> 스크립트가 <code>state.var</code>,
    <code>state.array</code>, <code>state.series</code>로 유지하는 값과 <code>ta</code> 계산은 봉이 다시 실행되기 전에
    되돌려집니다. <code>setup</code> 안의 평범한 <code>let</code>은 그렇지 않으므로, 다시 실행된 봉이 그 값에 두 번 더해집니다.
  </li>
  <li>
    <strong>예외를 던진 봉에서 스크립트가 멈춥니다.</strong> 출력의 <code>meta.errors</code>가 어느 봉에서 왜
    멈췄는지 알려 줍니다. 실시간 봉의 틱은 그 봉을 다시 실행합니다. 그 봉이 마감되면, 봉을 다시 불러올 때까지
    스크립트는 멈춘 채로 있습니다.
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

<h2>ta 계산 함수</h2>
<p>각 함수는 <code>setup</code>에서 설정값으로 만들고, 바마다 값을 하나씩 넘깁니다.</p>
<ul>
  <li><strong>이동평균:</strong> <code>sma</code>, <code>ema</code>, <code>rma</code>, <code>wma</code>, <code>vwma</code> (값, 거래량), <code>hma</code>, <code>alma(period, offset, sigma)</code>, <code>swma</code> (값 네 개, 가중치 1, 2, 2, 1), <code>linreg(period, offset)</code>.</li>
  <li><strong>윈도 안에서:</strong> <code>sum</code>, <code>stdev</code>, <code>variance</code>, <code>dev</code> (평균으로부터의 평균 거리), <code>median</code>, <code>percentileNearestRank(period, percentage)</code>, <code>percentileLinearInterpolation(period, percentage)</code>, <code>percentrank</code> (이전 바 가운데 현재 값 이하인 비율), <code>correlation</code> (값 두 개), <code>highest</code>, <code>lowest</code>, <code>highestbars</code> 와 <code>lowestbars</code> (극값이 몇 바 전인지, 0 이하).</li>
  <li><strong>누적:</strong> <code>cum</code> (지금까지의 합계), <code>change</code>, <code>mom</code>, <code>roc</code>, <code>barssince</code>, <code>valuewhen</code>.</li>
  <li><strong>오실레이터:</strong> <code>rsi</code>, <code>macd</code>, <code>bb</code>, <code>stoch</code> (값, high, low: 원시 %K), <code>mfi</code> (값, 거래량).</li>
  <li><strong>바에서:</strong> <code>tr</code>, <code>atr</code>, <code>supertrend</code>, <code>sar(start, increment, max)</code>, <code>obv</code> (close, 거래량).</li>
  <li><strong>이벤트:</strong> <code>crossover</code>, <code>crossunder</code>, <code>cross</code>, <code>rising(period)</code> 와 <code>falling(period)</code> (이전의 모든 바보다 위(또는 아래)), <code>pivothigh</code>, <code>pivotlow</code>.</li>
</ul>
<p>
  ALMA, <code>linreg</code>, 스토캐스틱, MFI, OBV, <code>sar</code>는 내장 지표(ALMA, LSMA, Stochastic, MFI, OBV, Parabolic SAR)와 같은 값을 냅니다. <code>sar</code>는 두 번째 바부터 시작하며, 첫 추세는 처음 두 종가로 정합니다.
  빠진 값이 있는 윈도는 값을 내지 않습니다. <code>cum</code>은 빠진 값을 건너뜁니다.
  <code>bar.live</code>는 라이브 바(마지막 바이며 틱마다 다시 실행되는 바)에서 true이고, 마감되면 false입니다.
</p>
<p>
  <code>setup</code>의 <code>chart.timeZone</code>은 거래소 시간대(차트가 밝히지 않으면 <code>'UTC'</code>), <code>chart.interval</code>은 차트의
  시간 단위(<code>'5m'</code>, 모르면 null)입니다. <code>setup</code>에서 시간 단위를 읽는 스크립트는 그것이 바뀌면 다시 실행됩니다.
</p>

<h2>차트 없이 스크립트 실행하기</h2>
<p>
  <code>ScriptRun</code>은 테스트, 워커, 서버에서 직접 가진 봉으로 스크립트를 실행합니다. 출력에는 플롯마다
  타입 배열이 하나씩 들어 있습니다.
</p>
<pre><code>{`import { ScriptRun } from '@tradecanvas/script'

const run = new ScriptRun(emaCross, { fast: 12 })
run.load(bars)          // every closed bar
run.tick(liveBar)       // the live bar again, as a tick changes it
run.next(newBar)        // the live bar closed, a new one opened
run.output.plots[0].values`}</code></pre>

<h2>색, 채우기, 배경</h2>
<ul>
  <li><code>line.set(value, color)</code>는 봉에 자체 색을 줍니다. 그 봉까지 이어지는 선 구간이 그 색을 씁니다.</li>
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code>는 두 플롯 사이를 칠하고, <code>.set(color)</code>는 봉 하나의 구간에 색을 줍니다.</li>
  <li><code>bgcolor()</code>는 봉 뒤의 패널을 캔들과 레벨 뒤에 칠합니다.</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code>는 선 아래에서 0까지의 공간을 칠합니다.</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code>는 각 표시 옆에 글자를 씁니다. <code>shape: 'labelUp'</code>과 <code>'labelDown'</code>은 그 글자를 담는 말풍선입니다. <code>.set(true, color)</code>는 한 봉의 표시에 따로 색을 줍니다. <code>size: 16</code>은 사용자가 직접 크기를 정하기 전까지 각 표시를 16 px 너비로(2에서 40까지) 그립니다. 없으면 표시의 너비는 봉이 허용하는 만큼입니다.</li>
  <li><code>barcolor()</code>는 가격 위에 그리는 스크립트에서, 캔들이나 OHLC 봉 차트의 봉을 칠합니다. <code>barcolor({'{'} offset: -2 {'}'})</code>는 칠하라고 한 봉에서 두 봉 이전의 봉을 칠하고(마지막 봉 이후의 봉은 캔들이 없으므로 칠하지 않습니다), <code>last: 20</code>은 마지막 20개 봉이 칠하라고 한 것만 칠합니다.</li>
  <li><code>hline(70, {'{'} color: '#ef4444', lineStyle: 'solid', width: 2 {'}'})</code>는 자체 색, 선 종류, 두께(1에서 10 px까지)로 레벨을 그립니다. 없으면 흐린 점선이고 두께는 1픽셀입니다.</li>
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

<h2>레이블, 선, 상자</h2>
<p>
  <code>setup</code> 안의 <code>drawings()</code>는 그릴 목록을 줍니다. 봉에서 <code>label</code>,
  <code>line</code>, <code>box</code>는 각각 나중에 <code>set()</code>이나 <code>remove()</code>할 핸들을 반환합니다.
  점은 <code>{'{'} bar, value {'}'}</code>이며, <code>bar</code>는 봉의 인덱스입니다. 종류별 한도(따로 정하지 않으면 50,
  최대 500)를 넘으면 가장 오래된 것이 사라집니다. 봉을 넘어 유지할 핸들은 <code>state.var</code>에 두어, 틱이 되돌릴 수 있게 하세요.
</p>
<pre><code>{`setup({ drawings }) {
  const draw = drawings({ maxLabels: 20 })
  return (bar) => {
    if (bar.close > bar.open * 1.02) {
      draw.label({ at: { bar: bar.index, value: bar.high }, text: '+2%' })
    }
  }
}`}</code></pre>

<h2>알림</h2>
<p>
  <code>setup</code> 안의 <code>alertCondition(title, {'{'} message {'}'})</code>는 시점에 이름을 붙이고,
  <code>.set(true)</code>는 그 시점이 성립하는 봉을 표시합니다. 위젯의 알림 양식은 이것을
  <em>name: title</em>로 나열하며, 여기에 설정한 알림은 조건이 참이 될 때 울립니다.
</p>
<pre><code>{`setup({ alertCondition }) {
  const cross = ta.crossover()
  const fast = ta.ema(9)
  const slow = ta.ema(21)
  const crossed = alertCondition('Fast crosses up', { message: 'EMA 9 crossed above EMA 21' })
  return (bar) => { crossed.set(cross(fast(bar.close), slow(bar.close))) }
}`}</code></pre>
<p>
  <code>setup</code> 안의 <code>alert({'{'} title, frequency {'}'})</code>는 스크립트가 직접 보내는 알림으로, 보낼 때마다
  스크립트가 정한 문구를 씁니다: 봉에서 <code>.send(message)</code>를 호출합니다. 알림은 봉마다 한 번, 그 봉이 처음 요청할 때
  보내지거나(따로 정하지 않으면 <code>frequency: 'bar'</code>), 봉이 마감될 때만 보내지거나(<code>'close'</code>), 요청하는
  틱마다 보내집니다(<code>'all'</code>). 불러온 봉은 알림을 보내지 않습니다: 알림은 그 뒤에 온 틱이나, 그 뒤에 새로 오거나 마감된
  봉의 것입니다. 차트 없이 실행하면 <code>run.alerts</code>로 알려 줍니다: 마지막 <code>tick</code>,
  <code>next</code> 또는 <code>update</code>가 보낸 알림이며, 각각 봉, 시간, 메시지, 제목이 들어 있습니다.
</p>
<p>
  차트에서는 알림을 보낸 봉의 실행이 끝나면 각 알림을 <code>indicatorAlert</code> 이벤트로 전하며, 워커에서 실행해도
  마찬가지입니다. <code>ChartWidget</code>은 이를 토스트로 보여 줍니다(알림 소리나 데스크톱 알림이 켜져 있으면 그것으로도
  전합니다). <code>alerts</code> 기능이 꺼져 있을 때, 리플레이 중일 때, 그리고 렌코처럼 봉이 시장 자체의 봉이 아닌 차트
  유형에서는 차트가 알림을 전하지 않습니다. 스크립트를 다시 계산해도(새 테마, 다른 입력) 봉마다 한 번 보내는 알림이 실시간 봉에서
  두 번 보내지지 않습니다. 여러 봉이 한꺼번에 오면(재연결이나 백필의 봉) 마지막 두 봉만 알림을 전합니다. 차트가 스크립트를 다시
  계산하는 틱, 예를 들어 스크립트가 읽는 다른 종목의 새 봉과 함께 오는 틱은 알림을 보내지 않습니다. 한꺼번에 여러 알림을 전할 때
  토스트는 마지막 것을 보여 주고, 처음 세 개가 소리를 내거나 데스크톱 알림을 띄웁니다.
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

<h2>로그</h2>
<p>
  <code>setup</code> 안의 <code>log</code>는 스크립트를 작성하는 사람을 위한 줄을 씁니다:
  <code>log.info(message)</code>, <code>log.warning(message)</code>, <code>log.error(message)</code>를 봉에서나
  setup 자체에서 호출합니다. 실행은 각 봉의 줄을 그 봉의 마지막 실행이 쓴 대로 유지합니다: 실시간 봉은 틱마다 다시 실행되고,
  그때 쓴 줄이 직전 틱에서 쓴 줄을 대신하므로, 줄이 틱마다 하나씩 쌓이지 않습니다. 불러온 봉도 줄을 쓰고, 예외를 던진 봉은
  그때까지 쓴 줄을 유지합니다. 실행은 최근 1,000줄을 보관하며, 각 줄은 4,096자에서 잘립니다. 이 줄들로는 아무것도 그리지 않습니다.
</p>
<p>
  <code>run.logs</code>에서 읽습니다. 각각 <code>{'{'} bar, time, level, message {'}'}</code>이며 오래된 것부터 나옵니다.
  setup의 줄은 <code>bar: -1</code>(<code>SETUP_BAR</code>)이고 시간이 없습니다. 차트에서는 지표의 출력에 오류와 나란히
  <code>meta.logs</code>로 들어 있으며, 워커에서 실행해도 마찬가지입니다: 차트가 그려진 뒤나 틱 뒤에 읽어서, 스크립트를 작성하는
  곳에 보여 주세요.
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

<h2>상위 시간 단위</h2>
<p>
  <code>request.security(interval, setup)</code>는 같은 종목의 상위 시간 단위를 읽습니다. 이것은 차트 자체의
  봉으로 만들어지며, 하루는 거래소 시계로 나뉩니다. 각 봉은 자신보다 먼저 마감된 상위 시간 단위의 마지막 봉 값을
  읽으며, 이 값은 이후 바뀌지 않습니다.
  <code>{'{'} live: true {'}'}</code>를 쓰면 형성 중인 봉의 값을 그 봉 시점의 값으로 읽으며, 이 값은 다시 그려집니다(repaint).
  어느 쪽도 차트 자체의 봉 이후의 봉은 읽지 않습니다.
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
  시간 단위는 개수와 단위입니다: <code>'15m'</code>, <code>'1h'</code>, <code>'4h'</code>, <code>'1d'</code>,
  <code>'1w'</code>, <code>'1M'</code>. 차트의 봉보다 상위여야 합니다. 다른 종목은 아직 읽지 않습니다.
</p>

<h2>제한</h2>
<p>
  실행은 제한 중 하나를 넘은 바에서 스크립트를 멈추고, 오류가 어떤 제한인지 알려 줍니다(<code>limit: 'loop'</code>,
  <code>'array'</code> 또는 <code>'time'</code>).
</p>
<ul>
  <li><strong>루프 단계.</strong> 루프를 한 번 돌 때마다 한 번 호출하는 <code>loop()</code>가 한 바의 단계를 셉니다. 백만(<code>loopSteps</code>)을 넘으면 그 바가 멈추므로, 끝나지 않는 루프도 차트를 멈추게 하지 않습니다.</li>
  <li><strong>리스트.</strong> <code>state.array</code>는 최대 100,000개의 숫자를 담습니다(<code>arraySize</code>). 바마다 숫자를 추가하고 줄이지 않는 리스트는 더 긴 차트에서 더 큰 <code>arraySize</code>가 필요하거나, <code>shift()</code>로 짧게 유지해야 합니다.</li>
  <li><strong>시간.</strong> <code>runMs</code>를 설정하면 <code>load</code>, <code>tick</code>, <code>next</code>가 그 ms를 넘었을 때 방금 끝난 바에서 멈춥니다.</li>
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
  상위 시간 단위의 실행도 같은 루프 단계와 리스트 크기를 지키며, 그 시간은 스크립트의 시간에 포함됩니다.
  오류를 잡고 계속하는 스크립트도 똑같이 멈춥니다. 돌아오지 않는 바(<code>loop()</code>가 없는 루프)는 페이지 자체의
  스레드에서는 멈출 수 없습니다. 그러려면 워커가 필요합니다.
</p>

<h2>워커에서 실행하기</h2>
<p>
  스크립트를 워커에서 실행하면 돌아오지 않는 바가 있어도 페이지가 멈추지 않습니다. 워커의 모듈이 스크립트를
  제공하고, 페이지는 <code>scriptWorkerIndicator</code>로 각 스크립트를 등록합니다:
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
  페이지는 바를 한 번 보낸 뒤 틱마다 바 하나씩 보내고, 워커가 돌려주는 점을 그립니다. 첫 답이 오기 전에는 지표가
  아무것도 그리지 않습니다. 요청 하나에 <code>timeoutMs</code>(설정하지 않으면 5초, 첫 바 로드 포함) 안에 답하지 않는 워커는
  멈춥니다. 멈추게 한 스크립트는 이를 알리고(<code>limit: 'time'</code>) 입력이나 바가 바뀔 때만 다시 로드되며, 다른 스크립트는
  새 워커에서 다시 로드됩니다. 제거된 지표의 실행도 함께 사라지고, 아무것도 실행하지 않는 워커는 멈춥니다. setup도 페이지에서
  한 번 실행되어 스크립트가 무엇을 그리는지 알아냅니다.
</p>

<h2>아직 없는 것</h2>
<ul>
  <li><code>request.security</code>에서 다른 종목 읽기.</li>
  <li>Pine Script 소스: 이 스크립트로 변환하는 컴파일러가 계획되어 있습니다.</li>
</ul>
