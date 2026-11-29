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
  이 패키지는 아직 npm에 없습니다: 첫 릴리스를 준비 중이며, 그 전까지 API가 바뀔 수 있습니다.
  전체 시리즈를 한 번에 계산하는 지표라면, 오늘 게시된 방법은 <a href={href('/docs/plugins')}>플러그인</a>입니다.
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
    상태에서 다시 실행하므로, 틱 하나의 비용은 전체 시리즈가 아니라 봉 하나입니다.
  </li>
  <li>
    <strong>값은 <code>state</code>에 유지하세요.</strong> 스크립트가 <code>state.var</code>,
    <code>state.array</code>, <code>state.series</code>로 유지하는 값과 <code>ta</code> 계산은 틱 전에
    되돌려집니다. <code>setup</code> 안의 평범한 <code>let</code>은 그렇지 않으므로, 틱이 그 값에 두 번 더해집니다.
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
  <li><code>barcolor()</code>는 가격 위에 그리는 스크립트에서, 캔들이나 OHLC 봉 차트의 봉을 칠합니다.</li>
  <li><code>hline(70, {'{'} color: '#ef4444', lineStyle: 'solid' {'}'})</code>는 자체 색과 선 종류로 레벨을 그립니다. 없으면 흐린 점선입니다.</li>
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

<h2>아직 없는 것</h2>
<ul>
  <li><code>request.security</code>에서 다른 종목 읽기.</li>
  <li>루프, 시간, 메모리 한도를 둔 워커 안의 스크립트 실행. 스크립트는 플러그인처럼 신뢰하는 코드입니다.</li>
  <li>Pine Script 소스: 이 스크립트로 변환하는 컴파일러가 계획되어 있습니다.</li>
</ul>
