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
  <code>chart.symbol</code>은 종목에 대해 알려진 것이며 아무것도 모르면 null이고(<code>symbol</code>, <code>minTick</code>,
  <code>currency</code>, <code>exchange</code>…), 같은 방식으로 읽습니다. <code>chart.dayStart</code>는 거래일이 시작하는
  하루 중의 분입니다(자정이면 0).
  <code>chart.colors</code>는 차트를 그리는 색으로, 테마에서 온 <code>{'{'} background, foreground {'}'}</code>입니다(모르면
  null): <code>setup</code>에서 이것을 읽는 스크립트는 새 테마에서 다시 실행됩니다.
  <code>chart.visibleRange</code>는 보이는 첫 바와 마지막 바의 시간인 <code>{'{'} from, to {'}'}</code>입니다(모르면 null):
  <code>setup</code>에서 이것을 읽는 스크립트는 추가될 때와 보기가 움직임을 멈춘 잠시 뒤에 이 값을 전달받고 그때 다시
  실행되므로, 화면을 끌어 옮기면 끝날 때 한 번 실행됩니다.
  <code>bar.lastIndex</code>는 지금 있는 마지막 바의 위치입니다: 로드된 바에서는 그중 마지막 바의 위치이고, 그 뒤에 온
  바에서는 그 바 자신의 위치이며, <code>bar.lastTime</code>은 그 시간입니다. 이것으로 그린 것은 바를 다시 로드하면
  다르게 그려집니다.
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
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code>는 두 플롯 사이를 칠하고, <code>.set(color)</code>는 봉 하나의 구간에 색을 줍니다.
    <code>last: 20</code>은 마지막 20개 봉만 칠하고, <code>acrossGaps: true</code>는 두 플롯 중 하나에 값이 없는 봉들을
    건너, 둘 다 값이 있는 마지막 봉에서 그다음 봉까지 곧게, 그다음 봉의 색으로 이어 칠합니다.</li>
  <li><code>bgcolor()</code>는 봉 뒤의 패널을 캔들과 레벨 뒤에 칠합니다.</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code>는 선 아래에서 0까지의 공간을 칠합니다.</li>
  <li><code>plot(title, {'{'} kind: 'histogram', base: 50 {'}'})</code>는 막대를 0 대신 50에서부터 위로, 또 아래로 자라게 하고, 패널은 50이 보이게 유지합니다. <code>base</code>가 있는 영역은 그 값까지 칠합니다.</li>
  <li><code>plot(title, {'{'} kind: 'dots', join: true {'}'})</code>는 점들을 잇는 선도 그리며, 값이 없는 봉에서는 선이 끊깁니다.</li>
  <li><code>plot(title, {'{'} trackPrice: true {'}'})</code>는 플롯의 마지막 값 위치에 패널을 가로지르는 점선을 그 지점의 색으로 그립니다.</li>
  <li><code>plot(title, {'{'} offset: 26 {'}'})</code>는 플롯을 값을 설정한 봉에서 26개 봉 이후에 그리며, 마지막 봉 이후에도 그립니다(<code>-26</code>: 이전으로. 어느 쪽이든 최대 500). 그러면 어떤 봉에서의 플롯 값은 그 봉에 그려진 값입니다. <code>last: 20</code>은 마지막 20개 봉이 설정한 것만 그립니다. <code>shape</code>와 <code>bgcolor</code>도 둘 다 받습니다.</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code>는 각 표시 옆에 글자를 씁니다. <code>shape: 'labelUp'</code>과 <code>'labelDown'</code>은 그 글자를 담는 말풍선입니다. <code>.set(true, color)</code>는 한 봉의 표시에 따로 색을 줍니다. <code>size: 16</code>은 사용자가 직접 크기를 정하기 전까지 각 표시를 16 px 너비로(2에서 40까지) 그립니다. 없으면 표시의 너비는 봉이 허용하는 만큼입니다. <code>char: 'B'</code>는 도형 대신 그 글자를 각 표시로 그리며, 표시의 색으로, <code>size</code> px 높이로(없으면 차트 글자와 같은 높이로) 그립니다. 표시의 글자는 그 바깥에 씁니다. 사용자가 다른 도형을 고르면 그 도형이 그려집니다.</li>
  <li><code>barcolor()</code>는 가격 위에 그리는 스크립트에서, 캔들이나 OHLC 봉 차트의 봉을 칠합니다. <code>barcolor({'{'} offset: -2 {'}'})</code>는 칠하라고 한 봉에서 두 봉 이전의 봉을 칠하고(마지막 봉 이후의 봉은 캔들이 없으므로 칠하지 않습니다), <code>last: 20</code>은 마지막 20개 봉이 칠하라고 한 것만 칠합니다.</li>
  <li><code>candles(title)</code>는 스크립트 자체의 캔들을 그립니다: 봉마다 <code>.set(open, high, low, close, color)</code>를 호출합니다(패널에 그리는 하이킨아시, 스프레드의 캔들). 넷 중 하나라도 숫자가 아닌 봉에는 캔들이 없습니다. 패널은 고가와 저가에 맞춰지고, 값은 종가입니다. 플롯처럼 <code>offset</code>과 <code>last</code>를 받습니다.</li>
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

<h2>레이블, 선, 상자, 표</h2>
<p>
  <code>setup</code> 안의 <code>drawings()</code>는 그릴 목록을 줍니다. 봉에서 <code>label</code>,
  <code>line</code>, <code>box</code>는 각각 나중에 <code>set()</code>이나 <code>remove()</code>할 핸들을 반환합니다.
  점은 <code>{'{'} bar, value {'}'}</code>이며, <code>bar</code>는 봉의 인덱스입니다. 종류별 한도(따로 정하지 않으면 50,
  최대 500)를 넘으면 가장 오래된 것이 사라집니다. 봉을 넘어 유지할 핸들은 <code>state.var</code>에 두어, 틱이 되돌릴 수 있게 하세요.
</p>
<p>
  <code>polyline({'{'} points, curved, closed, fill {'}'})</code>은 여러 점을 지나는 선이고(점은 최대 10,000개.
  <code>maxPolylines</code>는 최대 100), <code>fill(a, b, {'{'} color {'}'})</code>는 두 선 사이의 공간을 선을 따라 채웁니다.
  <code>all('label')</code>(또는 <code>'line'</code>, <code>'box'</code>, <code>'polyline'</code>, <code>'lineFill'</code>,
  <code>'table'</code>)은 아직 유지되는 그 종류 도형의 핸들을 오래된 것부터 나열합니다.
  <code>table({'{'} position: 'top-right', columns: 2, rows: 3 {'}'})</code>는 패널의 정해진 자리에 놓이는 표입니다:
  <code>cell(column, row, {'{'} text, color, textColor, size, align, columnSpan {'}'})</code>이 셀을 설정하고(다시 설정하면
  밝히지 않은 것은 그대로 유지합니다) <code>clear()</code>가 셀을 비웁니다. 표는 범례를 피하고, 가격 패널의 레이블도
  마찬가지입니다: 레이블은 점의 반대쪽이나, 점 옆이나, 범례 아래로 갑니다.
</p>
<p>
  레이블과 셀의 글자는 차트의 글꼴로 쓰입니다. <code>font: 'monospace'</code>라고 하면 고정폭이 되어 숫자가 줄마다
  나란히 맞고, <code>bold</code>나 <code>italic</code>이라고 하면 굵게 또는 기울여 씁니다. 박스의 글자도 같으며
  <code>textFont</code>, <code>textBold</code>, <code>textItalic</code>을 씁니다. <code>textWrap: true</code>인 박스는 글자를
  자기 너비를 넘지 않는 줄로, 빈칸에서 나누고(박스보다 넓은 단어는 글자에서), 확대·축소로 박스가 넓어지거나 좁아지면
  다시 나눕니다.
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

<h2>상위 시간 단위와 다른 종목</h2>
<p>
  <code>request.security(interval, setup)</code>는 같은 종목의 상위 시간 단위를 읽습니다. 이것은 차트 자체의
  봉으로 만들어지며, 하루는 거래소 시계로 나뉩니다. 각 봉은 자신보다 먼저 마감된 상위 시간 단위의 마지막 봉 값을
  읽으며, 이 값은 이후 바뀌지 않습니다.
  <code>{'{'} atClose: true {'}'}</code>를 쓰면 상위 시간 단위의 봉을 마감하는 차트의 봉도, 그 봉이 마감된 뒤에 그 값을 읽습니다.
  <code>{'{'} live: true {'}'}</code>를 쓰면 형성 중인 봉의 값을 그 봉 시점의 값으로 읽으며, 이 값은 다시 그려집니다(repaint).
  어느 쪽도 차트 자체의 봉 이후의 봉은 읽지 않습니다. 값은 숫자이거나 튜플 또는 객체일 수 있으며, 첫 값 이전에는
  <code>NaN</code>입니다.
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
  <code>'1w'</code>, <code>'1M'</code>. 차트의 봉보다 상위여야 합니다.
</p>
<p>
  <code>{'{'} symbol: 'ETHUSDT' {'}'}</code>는 다른 종목을 읽습니다: 앱이 주는 그대로의 봉이거나, 시간 단위를 지정하면
  그 시간 단위로 묶은 봉입니다(<code>null</code>은 오는 그대로 받습니다). 이 봉들은 시간으로 차트의 봉과 맞춰집니다:
  차트의 봉은 자신이 끝나는 시점까지 끝난 다른 종목의 봉을 받아들이고(5분 차트에서 1시간 봉은 그 시간이 다 지난
  뒤에만 받아들이므로, 어떤 봉도 자신보다 뒤에 온 것을 읽지 않습니다), 상위 시간 단위를 읽는 방식대로 읽습니다
  (자신보다 먼저 마감된 마지막 봉. <code>atClose</code>를 쓰면 자신과 함께 마감되는 봉,
  <code>live</code>를 쓰면 형성 중인 봉). 다른 종목의 봉은 시작한 뒤 그 종목 봉의 간격 하나만큼 지나서 끝나며, 시간
  단위를 지정하면 그 기간과 함께 마감됩니다. 봉 사이에 빈 구간이 있으면 그 구간 직전의 마지막 봉을 읽고, 시간이 같은
  봉이 둘이면 나중에 준 봉을 씁니다. 그 종목의 봉이 없는 동안에는 모든 봉에서 값이 <code>NaN</code>이며,
  봉이 오면 스크립트가 다시 실행됩니다.
</p>
<pre><code>{`inputs: { other: { default: 'ETHUSDT' } },
setup({ inputs, plot, request }) {
  const other = request.security(null, () => (bar) => bar.close, { symbol: inputs.other, atClose: true })
  const ratio = plot('Ratio')
  return (bar) => { ratio.set(bar.close / other(bar)) }
}`}</code></pre>
<p>
  차트는 스크립트가 어떤 종목을 읽는지를 그 입력값에 대한 setup에서 알아내고, <a href={href('/docs/api#comparing-symbols')}>비교선</a>에서처럼
  <code>symbolSeriesRequest</code>로 앱에 그 봉을 요청합니다. 앱은 <code>chart.setSymbolSeries(symbol, bars)</code>로 봉을 주고,
  봉이 바뀌면 다시 줍니다. <code>ChartWidget</code>은 데이터 어댑터에서 차트의 시간 단위로 봉을 가져옵니다. 스크립트는
  다른 종목을 최대 40개 읽습니다. 워커에서 실행하면 워커가 스크립트를 실행한 뒤에 읽는 종목을 알려 주고, 그 봉은 차트의
  봉과 함께 워커로 갑니다. 종목 이름은 스크립트에서 옵니다: 요청에 넣기 전에, 사용자가 종목 검색에 입력한 것을 다루듯이
  다루세요.
</p>
<p>
  setup이 아니라 스크립트가 실행되는 동안 지정되는 종목(입력에 적은 목록을 봉마다 훑는 경우)은
  <code>request.bySymbol(interval, setup, options)</code>로 읽습니다: 이것은 <code>read(bar, symbol)</code>을 주며,
  <code>{'{'} symbol {'}'}</code>을 쓴 <code>request.security</code>처럼 그 종목을 읽고, 종목마다
  <code>setup</code>의 계산을 따로 가지고 실행됩니다. 나중 봉에서 처음 지정된 종목은 그 종목의 첫 봉부터 읽고, 일부
  봉에서 지정되지 않은 종목은 멈춘 곳에서 이어 읽습니다. 차트는 스크립트가 종목을 지정한 뒤에 각 종목을 요청하고
  (그때 <code>run.symbols</code>와 <code>plugin.symbolsOf(config)</code>가 setup의 종목과 함께 그 종목을 나열하며, 모두
  합쳐 최대 40개입니다), 그 봉이 오면 스크립트를 다시 실행합니다. 이미 갖고 있는 종목은 바로 읽습니다. 빈 이름은
  <code>NaN</code>을 읽습니다.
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

<h3 id="lower-intervals">하위 시간 단위</h3>
<p>
  <code>request.lower(interval, setup, options)</code>는 각 봉의 안을 읽습니다: 그 봉 안에서 시작하는 하위 시간 단위의
  봉(15분 차트에서 <code>'1m'</code>)을 시간 순서대로 읽으며, 각 봉은 <code>setup</code>의 계산에 넘겨지고, 그 계산은
  자체 실행 안에서 이 봉들을 차례로 거칩니다. 차트의 각 봉은 그 값들의 리스트를 받습니다: 이 예에서는 최대
  15개이고, 안에 하위 봉이 없는 봉은 빈 리스트를 받으며, 하위 봉이 전혀 없는 동안에는 모든 봉이 빈 리스트를 받습니다.
  일 단위 이상의 봉은 거래소 시계로 그 일, 주, 월의 하위 봉을 담습니다. <code>{'{'} symbol {'}'}</code>은
  다른 종목의 하위 봉을 읽습니다. 차트보다 상위인 시간 단위는 오류입니다. 스크립트는 하위 시간 단위를 최대 8개
  읽습니다.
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
  하위 봉은 다른 종목의 봉처럼 앱이 줍니다: 차트는 <code>intervalSeriesRequest</code>로 요청하고
  (<code>{'{'} interval, symbol? {'}'}</code>, 차트 자체의 종목이면 symbol 없음),
  <code>chart.setIntervalSeries(interval, bars, symbol?)</code>가 봉을 줄 때와 다시 줄 때 스크립트를 다시 실행합니다.
  차트 자체 종목의 하위 봉은 차트가 다른 종목을 보여 주면 사라지고, 다시 요청됩니다.
</p>
<p>
  실시간 봉의 하위 봉은 <code>chart.updateIntervalSeries(interval, bars, symbol?)</code>로 옵니다: 최신 값을 담은 아직
  형성 중인 봉과 그 뒤의 봉들이며, 이 봉들은 갖고 있던 봉 가운데 그 첫 봉의 시간부터의 봉을 대신합니다. 스크립트는
  차트의 실시간 봉만 다시 실행하고, 하위 실행은 마지막으로 실행한 하위 봉에서 이어 갑니다. 그보다 앞의 하위 봉이
  바뀌었거나, 실시간 봉보다 앞의 차트 봉 안에서 하위 봉이 바뀌거나 새로 왔으면 스크립트를
  처음부터 실행합니다. <code>ChartWidget</code>은 두 가지 모두를 데이터
  어댑터로 합니다: 차트의 봉이 있는 데까지 거슬러 하위 봉을 가져오고(최대 100,000개), 그다음에는 차트의 실시간 봉이
  움직이는 동안 실시간 봉의 하위 봉을 많아야 5초에 한 번 다시 가져옵니다. 조용한 시장과 리플레이에서는 아무것도 가져오지 않습니다.
</p>
<pre><code>{`chart.on('intervalSeriesRequest', async ({ payload }) => {
  const symbol = payload.symbol ?? chart.getSymbol()
  chart.setIntervalSeries(payload.interval, await adapter.fetchHistory(symbol, payload.interval, 5000), payload.symbol)
})
chart.getRequiredIntervals()   // what to fetch again
// the live bar's minutes, as they form: from the last one given on
chart.updateIntervalSeries('1m', await adapter.fetchHistory(chart.getSymbol(), '1m', 3))`}</code></pre>

<h2>제한</h2>
<p>
  실행은 제한 중 하나를 넘은 바에서 스크립트를 멈추고, 오류가 어떤 제한인지 알려 줍니다(<code>limit: 'loop'</code>,
  <code>'array'</code> 또는 <code>'time'</code>).
</p>
<ul>
  <li><strong>루프 단계.</strong> 루프를 한 번 돌 때마다 한 번 호출하는 <code>loop()</code>가 한 바의 단계를 셉니다. 백만(<code>loopSteps</code>)을 넘으면 그 바가 멈추므로, 끝나지 않는 루프도 차트를 멈추게 하지 않습니다. <code>loop(n)</code>은 한꺼번에 하는 작업(<code>n</code>개짜리 리스트 정렬)을 위해 <code>n</code>단계를 셉니다. 바마다 값의 윈도를 읽는 <code>ta</code> 계산(<code>median</code>, <code>highest</code>, <code>pivothigh</code>, <code>correlation</code>…)은 읽은 값의 개수를 셉니다.</li>
  <li><strong>윈도.</strong> 값의 윈도를 유지하는 <code>ta</code> 계산(<code>sma</code>, <code>highest</code>, <code>median</code>, <code>valuewhen</code>…)은 Pine처럼 최대 5,000개 바를 유지합니다. 더 긴 윈도는 메모리를 차지하기 전에, 만들 때 예외를 던집니다. 윈도를 유지하지 않는 계산(<code>ema</code>, <code>rma</code>, <code>atr</code>)은 어떤 길이든 받습니다.</li>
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
  멈춥니다. 멈추게 한 스크립트는 이를 알리고(<code>limit: 'time'</code>), 틱마다가 아니라 입력이 달라지거나 멈췄을 때의
  바에서 이어지지 않는 바(다른 종목이나 시간 단위)가 올 때만 다시 로드되며, 다른 스크립트는
  새 워커에서 다시 로드됩니다. 제거된 지표의 실행도 함께 사라지고, 아무것도 실행하지 않는 워커는 멈춥니다. setup도 페이지에서
  한 번 실행되어 스크립트가 무엇을 그리는지 알아냅니다.
</p>

<h2>소스로 만드는 스크립트</h2>
<p>
  편집기나 직접 만든 언어를 위한 것입니다: 페이지는 소스만 보내고, 워커가 직접 넘긴 <code>resolve</code>로 그 소스에서
  스크립트를 만듭니다. setup도 워커에서 실행되므로 스크립트의 어떤 부분도 페이지에서 실행되지 않으며, 페이지의
  콘텐츠 보안 정책(Content Security Policy)이 <code>eval</code>을 허용할 필요가 없습니다.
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
    <code>scriptFromWorker</code>는 스크립트가 무엇을 그리는지 워커에 묻고, 실패하면
    <code>ScriptSourceError</code>로 거부됩니다: 여기에 <code>line</code>이 있고, 워커가
    <code>timeoutMs</code> 안에 답하지 않았으면 <code>limit: 'time'</code>이 있습니다.
  </li>
  <li>
    <code>chart.replaceIndicator</code>는 이것을 이전에 그려지던 버전의 자리에 넣으며
    (<a href={href('/docs/plugins')}>플러그인</a>), 이전 버전은 새 버전의 값이 들어올 때까지 그려집니다.
  </li>
  <li>
    <code>{`scriptFromWorkerNow({ id, source, descriptor, spawn })`}</code>는 이전에 보관해 둔
    <code>descriptor</code>(<code>plugin.descriptor</code>, 평범한 데이터)로 바로 준비됩니다: 저장된 스크립트를 그리는
    레이아웃이 복원되기 전에 이것으로 그 스크립트를 등록하세요. 스크립트의 것이 아닌 디스크립터는
    <code>TypeError</code>를 던집니다: 그때는, 그리고 컴파일러가 더 새것일 때는 <code>scriptFromWorker</code>에 다시 물으세요.
  </li>
  <li>
    <code>errorAtLine(error, line)</code>은 <code>resolve</code>에서든 봉에서든 오류가 소스의 몇 번째 줄에서 멈췄는지
    알려 줍니다. <code>errors</code>는 이를 <code>line</code>으로 전합니다.
  </li>
  <li>
    <code>resolve</code>가 텍스트로 만든 코드를 실행하면 워커도 그렇게 합니다: 워커의 파일을 자체 정책
    (<code>default-src 'none'; script-src 'self' 'unsafe-eval'</code>)과 함께 제공하세요. 이 정책은 스크립트가
    네트워크에 닿지 못하게도 합니다. 워커가 자신의 스코프에서 <code>fetch</code> 같은 것을 없애더라도 이 정책은 필요합니다:
    <code>import()</code>는 구문이라 워커 안의 무엇으로도 없앨 수 없으며, 그것을 직접 만든 파일로만 묶어 두는 것이
    이 정책입니다.
  </li>
  <li>
    워커 하나에 스크립트 하나입니다: <code>spawn</code>은 호출될 때마다 새 워커를 시작합니다. 워커 하나를 여러
    스크립트에 주면 한 스크립트가 다른 스크립트를 위해 보낸 소스와 봉을 읽을 수 있게 됩니다.
  </li>
</ul>

<h3>페이지가 워커에서 받는 것</h3>
<p>
  페이지는 워커의 답을, 페이지가 작성하지 않은 코드가 보냈을 수 있는 것으로 읽습니다. 그 실행에서 기다리는 가장
  오래된 요청에 대한 답만 받습니다. 타입이 다른 필드, 워커에 보낸 적 없는 봉의 점, 실행이 유지하는 것보다 많은 그림이나
  오류, 아무도 요청하지 않은 답은 워커와 그 안의 모든 실행을 멈추고(오류가 이유를 알려 줍니다),
  이들은 답하지 않아 멈춘 스크립트와 같은 경우에만 다시 로드됩니다. 4,096자를 넘는 텍스트는 잘리고, 색이 아닌 색
  (따옴표, 콜론 또는 <code>url(</code>이 든 것)은 빠지므로, 스크립트가 그리는 어떤 것도 페이지가 무언가를 로드하게 만들지 못합니다.
</p>

<h2>아직 없는 것</h2>
<ul>
  <li>Pine Script 소스: 이 스크립트로 변환하는 컴파일러가 계획되어 있습니다.</li>
</ul>
