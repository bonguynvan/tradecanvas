<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>API 레퍼런스 — TradeCanvas 문서</title>
  <meta name="description" content="Chart, ChartWidget, ChartGrid 및 TradeCanvas 핵심 API 레퍼런스." />
</svelte:head>

<h1>API 레퍼런스</h1>
<p>최상위 클래스 <code>Chart</code>, <code>ChartWidget</code>, <code>ChartWidgetGrid</code>, <code>ChartGrid</code>의 공개 API입니다.</p>

<h2>Chart</h2>
<p>헤드리스 렌더러입니다. UI는 직접 만들고, 이벤트를 구독하며, 상태는 명령형으로 변경합니다.</p>

<h3>생성</h3>
<pre><code>{`new Chart(host: HTMLElement, options?: ChartOptions)`}</code></pre>

<h3>데이터</h3>
<table>
  <thead><tr><th>메서드</th><th>용도</th></tr></thead>
  <tbody>
    <tr><td><code>setData(data)</code></td><td>전체 시리즈를 교체합니다.</td></tr>
    <tr><td><code>appendBar(bar)</code></td><td>새 봉을 추가합니다. 활성화되어 있으면 자동으로 스크롤합니다.</td></tr>
    <tr><td><code>appendBars(bars)</code></td><td>일괄 추가합니다. 지표는 한 번만 다시 계산합니다.</td></tr>
    <tr><td><code>updateLastBar(bar)</code></td><td>현재 형성 중인 봉을 변경합니다.</td></tr>
    <tr><td><code>updateLastBarFromTick(tick)</code></td><td>틱을 마지막 봉에 병합합니다.</td></tr>
    <tr><td><code>addTrades(trades)</code></td><td>체결을 <a href={href('/docs/realtime#footprint')}>풋프린트</a>에 넣습니다: 각 체결을 그 시각의 봉과 그 가격의 행에, 가져간 쪽으로 계산합니다.</td></tr>
    <tr><td><code>followTrades()</code></td><td>피드의 체결을, 최근 체결에 이어 실시간 체결을, 돌려주는 함수가 호출될 때까지 <code>trades</code> 이벤트로 따라갑니다. <a href={href('/docs/realtime#tape')}>체결 내역</a>을 참고하세요.</td></tr>
    <tr><td><code>getTrades()</code></td><td>최근에 알린 체결을 오래된 것부터: 피드의 체결과 직접 넣은 체결. 체결이 알려진 뒤에 온 리스너를 위한 것입니다.</td></tr>
    <tr><td><code>setFootprint(bars)</code> / <code>getFootprint(time?)</code> / <code>clearFootprint()</code></td><td>풋프린트의 행을 봉 단위로: 직접 넣기, 다시 읽기(한 봉의 것, 또는 모든 봉의 것), 지우기.</td></tr>
    <tr><td><code>updateBar(bar)</code></td><td>불러온 봉을 고칩니다. 시리즈 어디에 있든 시각이 같은 봉입니다. 보는 위치는 그대로이며, 그 시각의 봉이 없으면 false를 돌려줍니다.</td></tr>
    <tr><td><code>getData()</code></td><td>원본 OHLC 시리즈를 읽습니다.</td></tr>
  </tbody>
</table>

<p id="live-price">
  <code>appendBar</code>, <code>appendBars</code>, <code>updateLastBar</code>로 넣은 봉과 틱은 현재 가격입니다. 가격선, 알림, 주문의 손익은 연결된 스트림이나 <code>setCurrentPrice</code>를 따를 때처럼 이를 따릅니다. 새 봉은 <code>dataUpdate</code>를 보내고, 형성 중인 봉의 틱은 보내지 않습니다.
</p>

<p id="corrections">
  피드가 고친 봉은 <code>updateBar(bar)</code>로 넣습니다. 시리즈 어디에 있든 <code>time</code>이 같은 불러온 봉을 바꾸고 <code>true</code>를 돌려줍니다. 지표는 그 봉부터 다시 계산되고, 하이킨아시, 렌코 등 봉으로 만드는 차트 유형도 따라가며, 보는 위치는 그대로입니다. 다음 프레임 전의 여러 수정은 가장 이른 봉부터 한 번만 계산됩니다. 그 시각의 불러온 봉이 없거나(새 봉은 <code>appendBar</code>, 더 오래된 봉은 <code>prependBars</code>로 넣습니다) 차트가 받을 수 없는 봉이면 <code>false</code>를 돌려주고 아무것도 바꾸지 않습니다. 실시간 가격이 아닙니다. 주문과 알림은 이를 따르지 않고, 이것으로 알림이 울리지 않으며, 지표 선의 알림도 고친 값으로 다시 확인하지 않습니다. 마지막 봉을 고치면 <code>setData</code> 뒤처럼 가격선이 그 종가로 옮겨 갑니다. 리플레이 중에는 실시간 시리즈를 고칩니다. 리플레이가 지나간 봉은 고친 모습이 바로 보이고, 그 뒤의 봉은 리플레이가 거기에 이르면 보입니다. 시간외 거래를 숨긴 동안 시간외 봉은 다시 보이게 하면 나타납니다. 불러온 봉과 같은 봉을 다시 보내면 아무것도 바뀌지 않습니다. 거래량이 없으면 <code>setData</code>처럼 0이 되므로 봉의 값을 모두 보내세요. <code>dataUpdate</code>를 <code>{'{'} kind: 'correction', time, index {'}'}</code>로 보냅니다. ChartWidget에서는 연결된 피드의 봉을 <code>widget.getChart().updateBar(bar)</code>로 고칩니다. <code>setData</code>로 위젯에 준 봉은 위젯이 시간 단위를 다시 만드는 원본 복사본이라, 그에 대한 수정은 다음에 시간 단위를 바꿀 때까지만 남습니다(이를 위한 위젯 메서드는 나중에 추가됩니다).
</p>

<p id="bar-times">
  봉의 시간은 에포크 밀리초 또는 초이며, 시리즈 전체가 하나의 단위를 씁니다. 차트는 가장 최근 봉에서 단위를 한 번 읽습니다: <code>barTimeUnit(data)</code>는 1(밀리초, 1e11 이상) 또는 1000(초)을 돌려줍니다. 그래서 밀리초 시리즈는 1e12보다 작은 2001년 이전 날짜도 올바르게 유지합니다. 한 시리즈는 한 단위로 유지하세요. 차트가 돌려주는 시간(이벤트, <code>getData()</code>)도 그 단위입니다.
</p>

<h3>차트 유형 및 테마</h3>
<table>
  <thead><tr><th>메서드</th><th>용도</th></tr></thead>
  <tbody>
    <tr><td><code>setChartType(type)</code></td><td>25가지 유형 중 하나 —<a href={href('/docs/chart-types')}>차트 유형</a>을 참고하세요.</td></tr>
    <tr><td><code>getChartType()</code></td><td>현재 그리고 있는 차트 유형(기본값 <code>'candlestick'</code>).</td></tr>
    <tr><td><code>setTheme(name | theme)</code></td><td>내장 테마 사이에서 전환하거나 자신의 테마를 설정합니다. <code>getTheme()</code> 은 설정한 그대로 돌려줍니다.</td></tr>
    <tr><td><code>applyOverrides(patch, {'{ layer }'})</code></td><td>차트의 어떤 부분이든 키로 스타일 지정(<code>'grid.vertical.visible'</code>, <code>'series.candlestick.upColor'</code>…). <code>null</code> 은 키를 뺍니다. <a href={href('/docs/styling#overrides')}>스타일</a> 참고.</td></tr>
    <tr><td><code>setOverrides(overrides, {'{ layer }'})</code> · <code>resetOverrides(keys?, {'{ layer }'})</code></td><td>레이어 전체를 한 번에. 키(또는 전부)를 뺌.</td></tr>
    <tr><td><code>getOverrides({'{ layer }'})</code> · <code>getStyle()</code> · <code>getStyleValue(key)</code></td><td>레이어의 오버라이드, 해석된 모양, 키의 최종 값.</td></tr>
    <tr><td><code>setTimeframe(tf)</code></td><td>활성 시간 단위를 바꾸고 실시간 스트림을 다시 연결합니다.</td></tr>
  </tbody>
</table>

<h3>렌더러</h3>
<table>
  <thead><tr><th>메서드</th><th>용도</th></tr></thead>
  <tbody>
    <tr><td><code>renderer</code> 옵션</td><td><code>'canvas'</code>(기본값), <code>'webgl'</code>, 또는 <code>'auto'</code>(하드웨어 GPU일 때만 WebGL).</td></tr>
    <tr><td><code>setRenderer(mode)</code></td><td>실행 중에 전환합니다. 실제로 그리는 렌더러를 반환합니다(WebGL 2가 없으면 <code>'canvas'</code>).</td></tr>
    <tr><td><code>getRenderer()</code></td><td><code>'canvas'</code> 또는 <code>'webgl'</code>.</td></tr>
  </tbody>
</table>
<p>GPU가 그리는 것과 측정값: <a href={href('/docs/performance')}>성능 → WebGL 렌더러</a>.</p>

<h3>지표</h3>
<table>
  <thead><tr><th>메서드</th><th>용도</th></tr></thead>
  <tbody>
    <tr><td><code>addIndicator(id, params?, position?)</code></td><td>오버레이 또는 패널 지표를 추가합니다. 인스턴스 id를 반환합니다.</td></tr>
    <tr><td><code>updateIndicator(instanceId, params)</code></td><td>실행 중인 지표를 변경합니다.</td></tr>
    <tr><td><code>removeIndicator(instanceId)</code></td><td>지표를 제거하고 정리합니다.</td></tr>
    <tr><td><code>removeIndicators(instanceIds)</code></td><td>여러 지표를 한 번의 실행 취소 단계로 제거합니다.</td></tr>
    <tr><td><code>removeAll(what?)</code></td><td>모든 그리기(<code>'drawings'</code>), 모든 지표(<code>'indicators'</code>) 또는 둘 다(<code>'all'</code>)를 한 번의 실행 취소 단계로 제거합니다. 잠긴 그리기는 남습니다. 각각 몇 개가 제거됐는지 돌려줍니다.</td></tr>
    <tr><td><code>takeBackDrawing(id)</code></td><td>방금 만든 그리기를 되돌립니다(그린 직후의 취소처럼). 그것을 만든 단계가 마지막 단계면 그 단계째 되돌려, 실행 취소나 다시 실행할 것이 남지 않습니다. 포인터로 방금 그린 그리기에는 <code>drawingCreate</code> 이벤트에 <code>drawn: true</code>가 붙습니다.</td></tr>
    <tr><td><code>updateIndicatorStyle(instanceId, style)</code></td><td>색, 선 두께, 불투명도, 그리고 플롯별 선 종류와 표시(<code>plots: {`{ signal: { lineStyle: 'dashed' } }`}</code>), 마커 플롯의 <code>shape</code>와 <code>size</code>.</td></tr>
    <tr><td><code>setIndicatorDefaults(id, style | null)</code></td><td>앞으로 추가할 같은 종류 지표의 시작 스타일.</td></tr>
    <tr><td><code>setIndicatorIntervals(instanceId, intervals | null)</code> · <code>getIndicatorIntervals(instanceId)</code></td><td>지표가 표시되는 시간 단위(<code>{`{ minutes: false, hours: [1, 4] }`}</code>). <code>null</code>이면 전체. 레이아웃과 함께 저장.</td></tr>
    <tr><td><code>setDataTimeframe(timeframe | null)</code></td><td><code>setData</code>로 넣은 바의 시간 단위. 범례 제목 줄에 표시되고, 일부 시간 단위에서만 표시하는 지표가 이를 따릅니다.</td></tr>
    <tr><td><code>setPaneStyle(instanceId, {'{ background, separator }'} | null)</code> · <code>getPaneStyle(instanceId)</code></td><td>패널 자체의 모양, 지표와 함께 저장.</td></tr>
  </tbody>
</table>

<h3>축 및 눈금</h3>
<p>
  가격 축(오른쪽 영역)과 시간 축(아래쪽 영역)은 트레이더에게 익숙한 제스처로
  포인터를 직접 조작할 수 있습니다.
</p>
<table>
  <thead><tr><th>제스처</th><th>효과</th></tr></thead>
  <tbody>
    <tr><td>가격 축을 위 / 아래로 드래그</td><td>세로 가격 범위를 축소 / 확대합니다(자동 눈금 해제).</td></tr>
    <tr><td>시간 축을 왼쪽 / 오른쪽으로 드래그</td><td>시간 축을 확대 / 축소합니다.</td></tr>
    <tr><td>가격 축 더블 클릭</td><td>자동 눈금을 다시 켭니다.</td></tr>
    <tr><td>시간 축 더블 클릭</td><td>모든 데이터를 화면에 맞춥니다.</td></tr>
  </tbody>
</table>
<p>
  <strong>시간대.</strong> 시간 축, 십자선의 시간, 툴팁, 날짜 구분선, 기간 프리셋은 기본적으로
  브라우저의 시간대를 따릅니다. IANA 시간대(서머타임 포함), UTC 기준 동쪽으로의 고정
  오프셋(분), 또는 <code>'exchange'</code>(종목의 시간대 <code>SymbolInfo.timeZone</code>, 없으면
  시장의 시간대)를 <code>timeZone</code> 옵션, 위젯의 설정 또는 코드로 직접 지정할 수 있습니다.
</p>
<pre><code>{`new Chart(host, { timeZone: 'America/New_York' }) // 처음부터

chart.setTimeZone('America/New_York')  // 뉴욕 시간, 서머타임 포함
chart.setTimeZone(330)                 // UTC+5:30, 분 단위
chart.setTimeZone(null)                // 브라우저의 시간대
chart.setTimeZone('exchange')          // 종목의 시간대, 없으면 시장의 시간대
chart.getTimeZone()                    // 설정한 그대로 'exchange'
chart.getEffectiveTimeZone()           // 가리키는 시간대: HOSE에서는 'Asia/Ho_Chi_Minh'`}</code></pre>
<p>
  차트의 메서드와 타입은 <code>Intl.DateTimeFormat</code>과 같이 <code>timeZone</code>으로 씁니다. 1.x의
  표기(<code>setTimezone</code> 등과 <code>SymbolInfo.timezone</code>)는 2.0에서 제거되었습니다.
  <a href={href('/docs/migration#removed')}>2.0으로 마이그레이션</a>을 참고하세요.
</p>

<p>같은 효과를 코드로도 적용할 수 있습니다.</p>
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
  <strong>긴 기간.</strong> 봉 하나의 자리는 0.25 px보다 좁아지지 않으므로, 그보다 긴 기간(노트북에서 26년치 일봉)은 가장 최근 부분만 보입니다. 위젯에서는 기간 막대의 긴 기간이 봉당 2 px 이상으로 들어가는 시간 단위로 바뀝니다: 5Y 일봉은 주봉으로, All은 월봉으로. 짧은 기간은 고른 시간 단위로 돌아오며, 그보다 촘촘해지지 않습니다. 데이터 피드가 제공하는(또는 가진 봉을 모아 만들 수 있는) 시간 단위로만 바뀝니다. <code>{`features: { 'statusBar.rangeTimeframe': false }`}</code>는 시간 단위를 유지합니다. <code>Chart</code>를 직접 쓸 때는 <code>minBarUnit</code>(옵션, 또는 <code>setMinBarUnit</code>)으로 0.02 px까지 좁힐 수 있고, 픽셀 열 단위로 그립니다.
</p>

<p>
  <strong>가격 눈금 모드.</strong> 일반 눈금과 로그 눈금 외에도, 축 라벨을 첫 번째로
  보이는 봉을 기준으로 다시 매길 수 있습니다. <code>percentage</code>는
  % 변화를 표시하고, <code>indexedTo100</code>은 기준값을 100으로 맞춥니다. 일반,
  퍼센트, 100 기준 모드는 같은 선형 기하를 공유하며 라벨만
  다릅니다. 차트 설정 패널에서 또는 코드로 직접 설정할 수 있습니다.
</p>
<pre><code>{`chart.setScaleMode('percentage')   // axis labels: +12.34% from first visible bar
chart.setScaleMode('indexedTo100') // first visible bar reads as 100
chart.setScaleMode('logarithmic')
chart.getScaleMode()`}</code></pre>

<h3>가격 및 시간 형식</h3>
<p>
  가격은 원하는 형식으로 표시할 수 있고, 채권과 채권 선물의 호가처럼 1포인트의 분수로도 표시할 수
  있습니다(<code>101'16</code>은 101과 32분의 16). 이 형식은 가격 눈금을 따라 가격을 표시하는 모든 곳에
  적용됩니다. 축, 십자선, 현재가 태그, 범례, 툴팁, 주문, 알림, 그림 라벨이 모두 해당하며, 축 눈금은 정확히
  분수 단위에 놓이고 <code>roundPrice</code>도 그 단위로 반올림합니다. 지표 패널은 자체 숫자 형식을
  유지합니다. 형식을 직접 정하지 않으면 가격은 숫자 로캘에 따라 자릿수를 묶어 표시합니다. 축의 눈금 라벨은 그 간격에
  필요한 소수 자릿수만 보여 주고(73,500), 최근 가격, 십자선, 축 옆의 태그는 모든 소수 자릿수를 보여 줍니다. 종목과 시장 모두 소수 자릿수를 정하지 않았다면 그 자릿수는 눈금 간격에 필요한 것보다 하나 많고, 1 미만의 가격은 적어도 유효 숫자 네 자리를 보여 줍니다(0.000004349. 간격만으로는 0.00000435 였습니다). 시간도 원하는 형식으로 표시할 수 있으며, 포매터에는 라벨의 종류가 함께 전달됩니다.
</p>
<pre><code>{`new Chart(host, { priceFormat: { denominator: 32 } })                    // 101'16
chart.setPriceFormat({ denominator: 32, subDenominator: 2 })            // 101'165: 16½ 32nds
chart.setPriceFormat((p) => '$' + p.toFixed(2))
chart.setPriceFormat(null)                                              // decimals again

chart.setTimeFormatter((time, { kind, timeZone }) =>
  // kind: 'year', 'month', 'day' (the step a label starts), 'time' (within a day), 'crosshair'
  new Intl.DateTimeFormat('en-GB', { timeZone: typeof timeZone === 'string' ? timeZone : undefined, hour: '2-digit', minute: '2-digit' }).format(time))`}</code></pre>

<h3 id="axis-labels">축이 라벨을 고르는 방식</h3>
<p>
  시간축은 가장 큰 달력 단위를 시작하는 봉에 라벨을 붙입니다: 연도(굵게), 월, 일, 정시이며 서로 최소 80 px 떨어집니다. 그래서 5Y에서는 <code>2022 · Jul · 2023</code>, 한 달에서는 <code>Oct · 8 · 15</code>, 하루 안에서는 <code>12:00 · 18:00</code>으로 읽힙니다. 라벨은 화면이 아니라 봉에 속합니다: 이동하면 봉과 함께 움직이고, 앞쪽에 기록을 더 불러와도 제자리에 있습니다. 가장 오래된 봉의 왼쪽에는 없습니다. 새 연도가 라벨로 붙지 않은 곳에서는 왼쪽 끝에, 오른쪽의 시간대 태그와 같은 모양의 태그가 보이는 첫 봉을 기준으로 라벨이 빠뜨린 것을 적습니다: 월들 사이에서는 연도, 일들 사이에서는 <code>Mar 2023</code>, 하루의 시각들 사이에서는 날짜 전체입니다. 왼쪽 끝의 라벨 위에 놓이면 그 라벨을 대신하며, 라벨이 쓰던 내용도 함께 씁니다(<code>Mar</code> 위의 <code>Mar 2023</code>). 과거 기록 쪽으로 이동해 있을 때는 연도가 항상 축에 있습니다. 월 이름은 <code>setNumberLocale</code>을 따르며, 격자선은 라벨 위치에 그어집니다.
</p>
<p>
  가격축은 높이에 맞는 만큼의 라벨을 최소 30 px 간격으로, 시장의 호가 단위에 놓습니다. 로그 축에서는 간격이 가격과 함께 커지므로 위쪽처럼 아래쪽에도 라벨이 붙고, 퍼센트나 지수 축에서는 기준에서 센 반듯한 퍼센트나 지수 포인트가 됩니다. 지표 창도 자기 높이로 라벨 수를 정합니다.
</p>

<h3>시장: 호가 단위, 가격 제한, 거래 세션</h3>
<p>
  <code>setMarket</code>은 차트에 거래소의 규칙을 알려 줍니다. 캔들 색상, 소수 자릿수, 호가 단위(가격에 따라
  달라질 수 있음), 그날의 상한가와 하한가, 매매 단위가 여기에 해당합니다.
  <code>roundPrice</code>와 <code>getPriceStep</code>은 가격이 속한 가격대의 호가 단위를 따르므로 차트 메뉴에서
  고른 가격은 항상 유효한 가격이 되고, 위젯의 주문 티켓은 호가 단위, 그날의 가격 제한, 매매 단위를 기준으로 주문을
  검사합니다. 프리셋에는 거래소의 거래 세션과 시간대도 들어 있어 <code>getCurrentSession</code>과 직접 작성한
  코드에서 쓸 수 있습니다. 차트의 세션 음영과 시간외 거래는 <code>setSymbolInfo</code>에서 정합니다. 프리셋은 2025년 5월 기준 베트남 거래소를 다룹니다. HOSE(가격에 따라 10, 50, 100동 단위, ±7%),
  HOSE의 ETF와 커버드 워런트(10동), HNX(±10%, 장 마감 후 세션), UPCoM(±15%), VN30 지수 선물(0.1포인트
  단위, ±7%, 8:45 개장)이며, 주식은 100주 단위, 상승은 초록, 하락은 빨강, 상한가는 보라, 하한가는 청록, 기준가는
  노랑입니다. 프리셋의 가격은 시세판처럼 1,000동 단위이며, <code>scaleMarketPrices(preset, 1000)</code>을 쓰면
  동 단위 가격을 읽습니다.
</p>
<pre><code>{`import {
  MARKET_HOSE, scaleMarketPrices, priceStepAt, roundToPriceStep, getCurrentSession,
  vn30fContracts, vn30fLastTradingDay,
} from '@tradecanvas/chart'

chart.setMarket(MARKET_HOSE)                 // 25350 같은 가격이면 scaleMarketPrices(MARKET_HOSE, 1000)
chart.setTimeZone('exchange')                // 시간 축을 시장의 시간대로: Asia/Ho_Chi_Minh
chart.setPriceLimits(25.35)                  // 기준가: 전일 종가
chart.getPriceLimits()                       // { ceiling: 27.1, floor: 23.6, reference: 25.35 }
chart.roundPrice(25.37)                      // 25.35, 50동 단위
chart.getPriceStep(9.5)                      // 10,000동 미만은 0.01

// 규칙만 따로 쓰기
priceStepAt(25.35, MARKET_HOSE)              // 0.05
roundToPriceStep(10.486, MARKET_HOSE, 'down') // 10.45
getCurrentSession(MARKET_HOSE.sessions, Date.now(), MARKET_HOSE.timeZone) // { name: 'ATC', type: 'preClose', … }, 시각만으로 판단

// VN30 선물: 상장된 네 개 계약과 각각의 최종 거래일
vn30fContracts(Date.now())                   // [{ symbol: 'VN30F2611', lastTradingDay: '2026-11-19', … }, …]
vn30fLastTradingDay(2026, 12, (day) => holidays.has(day)) // 셋째 목요일, 휴일이면 앞당김`}</code></pre>
<p>
  한국(2026년 9월 기준): <code>MARKET_KRX</code>는 원화 표시 KOSPI·KOSDAQ 주식용입니다(가격대별
  호가 단위 1~1,000원, 가격제한폭 ±30%로 KRX와 같이 변동폭을 기준가격의 호가 단위로 먼저
  절사, 장 시작·마감 동시호가, 정규장, 20:00까지의 애프터마켓). <code>MARKET_NXT</code>는
  넥스트레이드용(호가 단위와 가격제한폭은 KRX와 같고, 거래 시간은 8:00~20:00),
  <code>MARKET_UPBIT_KRW</code>는 업비트 KRW 마켓용입니다(호가 단위 1,000원부터 1억분의 1원까지,
  가격제한 없음). 상승은 빨간색, 하락은 파란색으로 그립니다(<code>KR_COLORS</code>).
  <code>createMarketTheme(theme, KR_COLORS)</code>로 어떤 테마든 이 캔들 색을 쓸 수 있고,
  <code>formatVolumeLoc(value, 'ko')</code>는 거래량을 만·억·조 단위로 줄여 표시합니다.
  <code>numberLocale: 'ko-KR'</code>로 설정하면 차트도 범례, 크로스헤어 툴팁, ChartWidget의 데이터 창, Date and Price Range 상자에서 거래량을 이 단위로 표시합니다.
</p>
<pre><code>{`import { MARKET_KRX, KR_COLORS, createMarketTheme, LIGHT_THEME, formatVolumeLoc } from '@tradecanvas/chart'

chart.setMarket(MARKET_KRX)                  // red up, blue down
chart.setPriceLimits(9980)                   // the reference: yesterday's close
chart.getPriceLimits()                       // { ceiling: 12970, floor: 6990, reference: 9980 }
chart.roundPrice(72340)                      // 72300, a 100-won step
createMarketTheme(LIGHT_THEME, KR_COLORS)    // a theme with Korea's candles
formatVolumeLoc(345_000_000, 'ko')           // '3.45억'`}</code></pre>
<p>
  직접 만드는 시장은 <code>MarketConfig</code>입니다. <code>priceStep</code>(가격대별로는
  <code>priceSteps: [{'{'} from, step {'}'}]</code>), <code>priceLimits</code>,
  <code>volumeUnit</code>(매매 단위), <code>sessions</code>, <code>timeZone</code>,
  <code>colorScheme</code>를 지정합니다. 종목 자체의 <code>minTick</code>이 시장의 호가 단위보다 우선합니다.
  거래소 규칙은 때때로 바뀌므로, 프리셋을 사용하기 전에 해당 거래소의 현행 규칙과 대조해 보세요.
</p>

<p>
  가격 제한은 CE, FL, REF라는 이름의 점선과 축 위의 태그로 그려지며, 색은 시장의
  <code>colorScheme</code>, 없으면 테마의 <code>priceLimits</code>를 따릅니다. 테마 배경에서 4.5:1 대비에 못 미치는 색은 그 대비가 될 때까지 짙어지므로,
  시세판의 밝은 자홍, 청록, 노랑이 라이트 테마에서도 색조를 유지합니다.
  <code>priceLimits</code>가 없는 자체 테마는 밝은 배경에서는 라이트 테마의 색을, 어두운 배경에서는 다크 테마의 색을 씁니다.
</p>

<h3 id="broker-limits">브로커가 주는 당일 가격 제한</h3>
<p>
  <code>setPriceLimits</code>는 기준가만이 아니라 그 종목의 당일 상한가, 하한가, 기준가를 그대로 받습니다. 브로커나
  거래소가 제공한다면 그것을 넘기세요. 특별한 제한폭이나 다른 거래소로 옮긴 종목의 첫 거래일은 기준가의 몇 퍼센트로
  구할 수 없으며, 그럴 때 시장의 퍼센트는 더 나은 정보가 없을 때 쓰는 대안일 뿐입니다. 차트의 선, 주문을 끌어다 놓을 수
  있는 가격, 티켓의 검사는 모두 넘겨받은 값을 따릅니다. 위젯의 주문 티켓은 가격 칸 위에 이 세 가격을 보여 주며, 누르면
  그 가격이 설정됩니다. <code>priceLimitOrder</code>로 시세판과 같은 순서로 배치하고, 적지 않은 것은 표시하지 않습니다.
</p>
<pre><code>{`chart.setMarket(MARKET_HOSE)
chart.setPriceLimits({ ceiling: 27.1, floor: 23.6, reference: 25.35 })   // as the broker gives them for the symbol
chart.setPriceLimits(25.35)                                              // or the reference alone: the market's percentages of it

new ChartWidget(host, { trading: true, priceLimitOrder: ['reference', 'ceiling', 'floor'] })   // the ticket's row, in your board's order`}</code></pre>

<h3 id="comparing-symbols">종목 비교</h3>
<p>
  다른 종목의 변동률을 가격 눈금에 표시하거나(<code>addCompareSymbol</code>), 그 가격을 별도 눈금이나
  별도 패널에 표시하거나, 차트 종가와의 스프레드 또는 비율을 표시할 수 있습니다. 뒤의 방식들은
  지표(<code>compareSymbol</code>, <code>compareSymbolPane</code>, <code>spread</code>)이므로 다른 지표처럼 범례, 값 라벨, 알림을 갖고
  레이아웃에도 저장됩니다. 다른 종목의 봉은 시간 기준으로 차트의 봉에 맞춰집니다. 차트가 필요한 봉을
  요청하므로, 시간 단위를 바꾼 뒤에는 다시 넘겨 주세요. <code>correlation</code>(종가 기준)과
  <code>correlationlog</code>(봉별 수익률 기준)도 같은 방식으로 다른 종목을 읽으며, 값은 −1에서 1 사이입니다.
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
  변동률 비교선은 화면의 첫 봉에서 주 종목의 종가, 즉 퍼센트 눈금이 0%로 읽는 가격에서 시작하며, 다른 종목 자신의
  화면상 첫 봉부터 셉니다. 봉이 더 늦게 시작하는 종목도 0%에서 시작합니다. 가격 눈금을 퍼센트로 두면
  (<code>chart.setScaleMode('percentage')</code>) 각 선은 화면의 첫 봉 이후 자신의 변동률을 그대로 나타내며, 차트를
  이동하면 함께 바뀝니다. 선의 라벨은 선의 끝에 있습니다. <code>chart.getCompareValues(barIndex?)</code>는 직접 만드는
  범례를 위해 어떤 봉(기본값은 마지막 봉)에서 각 선의 값을 돌려줍니다: <code>{'{'} id, label, color, visible, close, change, stale {'}'}</code>. <code>close</code>는 그 봉 또는 그 이전의
  다른 종목 종가이고 <code>change</code>는 선이 나타내는 그대로의 변동률(%)입니다. 다른 종목의 마지막 봉을 지나면(봉을 한 번만
  가져오고 차트는 계속 갱신되는 경우) 마지막 종가를 <code>stale: true</code>와 함께 돌려줍니다.
  <code>chart.setCompareVisible(id, false)</code>는 선을 숨기고 자동 눈금에서 뺍니다.
</p>
<p>
  렌코, 카기, 라인 브레이크, P&amp;F, 레인지 바에서는 비교선을 그리지 않습니다. 이들의 봉은 첫 봉부터 차례로 셀 뿐 자신의
  시각이 없어서, 선을 그리면 다른 종목을 엉뚱한 봉에서 읽게 되기 때문입니다. 이 유형에서는 비교선이 자동 눈금에 들어가지
  않으며, <code>getCompareValues()</code>는 어느 봉을 묻든 각 종목의 최신 데이터 봉 종가를 <code>change: null</code>과 함께
  돌려줍니다. 시각으로 다른 종목을 읽는 지표(자체 눈금이나 자체 창의 종목, 스프레드, 비율, 상관계수)도 이 유형에서는
  그려지지 않고 어떤 눈금에도 들어가지 않습니다. <code>getActiveIndicators()</code>는 이들에 <code>shown: false</code>와
  <code>offChartType: true</code>를 주고, ChartWidget은 비교 행처럼 그 행을 흐리게 표시합니다. 캔들로 돌아가면 다시 나타납니다.
  그 밖에 아무것도 없는 창은 여기서 빠지고 그 자리는 차트 영역이 쓰며, 이들과 함께 돌아옵니다.
</p>
<pre><code>{`chart.setScaleMode('percentage')       // each line reads its change on the axis
chart.getCompareValues()               // [{ id: 'eth', label: 'ETHUSDT', color, visible, close: 2650.4, change: -1.82, stale: false }]
chart.getCompareValues(barIndex)       // at a bar: the one under the cursor
chart.setCompareVisible('eth', false)  // hidden, and out of the auto scale`}</code></pre>
<p>
  ChartWidget에서는 도구 모음의 비교(그리고 개체 트리의 +)가 비교 대화상자를 엽니다. 종목을 검색하고
  <strong>추가 방식</strong>에서 표시 방식(변동률, 별도 눈금, 별도 보조 차트, 스프레드, 비율, 가격 또는 수익률 상관관계)을
  고른 뒤 원하는 만큼 추가할 수 있습니다. 이미 비교 중인 종목은 맨 앞에 나열되며, 각각 표시 방식과 제거 버튼이
  붙습니다. 다음에 열 때는 마지막으로 쓴 방식이 선택되어 있습니다.
</p>
<p>
  ChartWidget은 종목을 변동률로 비교하는 동안 가격 눈금을 퍼센트로 바꾸고, 마지막 비교를 제거하면 원래 눈금으로 되돌립니다.
  로그, 퍼센트, 100 기준 눈금은 그대로 두며, 비교 중에 직접 고른 눈금(상태 표시줄의 % 또는 log, 차트 메뉴, 설정)은 마지막
  비교를 제거한 뒤에도 유지됩니다. 이 퍼센트 눈금은 저장되지 않습니다. 레이아웃과 공유 링크에는 사용자의 눈금이 남습니다.
  범례는 지표 위에 변동률로 비교 중인 각 종목을 선 색 표시와 함께 가격, 커서 아래 봉(그 밖에는 마지막 봉)에서의 변동률, 숨기기 위한 눈 버튼,
  제거 버튼과 함께 나열합니다. 그 봉은 차트만큼 깊이 가져오며, 차트가 과거 봉을 불러오면 늘어난 구간만 가져오므로
  (<code>fetchHistoryBefore</code>가 없는 피드에서는 더 오래된 봉이 있는 동안 각 비교를 차트만큼 깊이 다시 가져옵니다) 선이 차트와 같은 곳에서 시작합니다. 비교선을 그리지 않는 차트 유형에서는 눈금을 그대로 두고 범례의 각 비교 행을 흐리게 표시하며, 그 이유는
  툴팁과 화면 낭독기로 알려 줍니다. 선을 그리는 유형으로 돌아가면 퍼센트 눈금도 돌아옵니다.
</p>

<h3>데이터 내보내기</h3>
<p>
  봉을 CSV 또는 JSON으로 내보내며, 각 지표 선은 범례에 표시되는 이름으로 별도의 열이 됩니다.
  ChartWidget에서는 차트의 오른쪽 클릭 메뉴에 <strong>데이터 내보내기 (CSV)</strong>가 있습니다.
  소수가 있는 숫자는 유효 숫자 15자리로 기록되므로, 더 작은 봉에서 합산한 거래량은
  40.370000000000005가 아니라 40.37로 기록됩니다.
</p>
<pre><code>{`chart.exportAllData('csv', 'btc-1h.csv')                 // every bar loaded
chart.exportVisibleData('json', undefined, { indicators: false })
const text = chart.getExportText('csv', { range: 'visible' })
const { bars, columns } = chart.getExportData()          // columns: { name, values }[]`}</code></pre>

<h3 id="pictures">이미지, 인쇄, PDF</h3>
<p>
  차트를 이미지로 얻습니다: 파일로 저장하거나, 복사하거나, 데이터 URL, 바이트 또는 캔버스로 읽습니다. 그 밖에
  요청한 것이 없으면 화면에 있는 그대로 차트의 캔버스에서 읽습니다. 더 많은 픽셀(<code>pixelRatio</code>)이나
  다른 테마(<code>theme</code>)를 요청하면 차트 자체가 무엇으로 그리든 Canvas 2D로 이미지를 위해 프레임을 다시
  그립니다. 페이지의 차트는 크기가 바뀌지 않고 아무 알림도 받지 않습니다. <code>width</code>나 <code>height</code>를
  주면 차트를 그 크기로 다시 배치해 화면에 있던 봉을 거기에 그대로 보여 주고, 페이지의 배치를 되돌려 놓습니다.
  사이드바에 있는 차트에서 슬라이드나 종이 한 장에 쓸 이미지를 얻는 방법입니다. 봉의 너비는 봉이 가질 수 있는
  범위 안에서 그 크기가 정하는 대로입니다. 그 범위를 넘으면 가운데를 거의 그대로 두고 보이는 봉이 늘거나 줄어듭니다.
  자체 크기로 만든 이미지에는 포인터를 따르는 것(십자선, 측정)도, 호스트가 차트 위에 올린 캔버스도 없으며,
  플롯이 들어갈 자리가 없는 크기에서는 이미지가 나오지 않습니다. <code>type</code>은 <code>'png'</code>(기본값),
  <code>'jpeg'</code> 또는 <code>'webp'</code>이며, 뒤의 둘에는 <code>quality</code>를 줍니다.
</p>
<pre><code>{`chart.screenshot('btc-1h')                                   // btc-1h.png, as on the screen
chart.screenshot('btc-1h', { pixelRatio: 3, type: 'webp' })  // drawn again at three times the pixels
await chart.copyScreenshot()                                 // a PNG on the clipboard; false where the browser refuses
const url = chart.screenshotDataURL({ theme: 'light' })      // in the light theme; the chart stays as it is
const blob = await chart.screenshotBlob({ type: 'jpeg', quality: 0.9 })
const canvas = chart.toCanvas({ pixelRatio: 2 })             // to draw on, or to read yourself
const slide = await chart.screenshotBlob({ width: 1920, height: 1080 })   // laid out again at that size`}</code></pre>
<p>
  <code>print()</code>는 차트만을 위한 브라우저의 인쇄 대화상자를 엽니다. 차트의 이미지만 담고 차트가 있는
  페이지의 것은 아무것도 담지 않은 페이지입니다. 인쇄할 이미지가 없었으면 <code>false</code>를 돌려줍니다.
  <code>toPdf()</code>는 한 페이지짜리 PDF를 돌려주며, 이미지는 손실 없이, 여백 안에 들어가는 가장 큰 크기로
  담깁니다. 둘 다 달리 지정하지 않으면 라이트 테마와 두 배의 픽셀로, 종이에 맞게 차트를 다시 그립니다.
  <code>chartsToPdf</code>는 여러 차트를 한 페이지에 하나씩 담아 PDF 하나로 만듭니다: 가격 차트,
  <a href={href('/docs/finance')}>금융 차트</a>, 또는 직접 만든 캔버스.
</p>
<pre><code>{`import { chartsToPdf } from '@tradecanvas/chart'

chart.print({ title: 'BTCUSDT, 1h' })
const pdf = await chart.toPdf({ pageSize: 'letter', margin: 12, title: 'BTCUSDT' })   // a Blob
const full = await chart.toPdf({ width: 1123, height: 794 })   // laid out in the page's own shape: as large as its margins allow
const report = await chartsToPdf([chart, equityChart, allocationChart], { title: 'March', theme: 'dark' })`}</code></pre>
<p>
  <code>pageSize</code>는 <code>'a4'</code>(기본값), <code>'a3'</code>, <code>'letter'</code>,
  <code>'legal'</code> 또는 밀리미터로 적은 용지의 두 변입니다. <code>orientation</code>은
  <code>'landscape'</code>(기본값) 또는 <code>'portrait'</code>이고, <code>margin</code>은 밀리미터 단위입니다.
  PDF에는 자체 텍스트가 없어 글꼴이 필요 없습니다. 차트의 글자는 어떤 언어든 이미지 안에 있습니다.
  이미지는 브라우저가 그릴 수 있는 크기로 제한되므로(어느 변도 16,384픽셀을 넘지 않고, 전체로는 약 1,600만 픽셀)
  아주 큰 차트는 요청한 것보다 적은 픽셀을 받습니다. 픽셀은 브라우저의
  <code>CompressionStream</code>으로 손실 없이 압축하며, 현재의 브라우저는 모두 이를 갖추고 있습니다. 이것이 없는
  브라우저는 이미지를 거의 그대로 담은 JPEG를 받습니다. 인쇄는 이미지를 <code>data:</code> URL로 프레임에 넣으므로,
  콘텐츠 보안 정책이 있는 페이지는 이미지에 그 URL을 허용해야 합니다.
</p>
<p>
  이미지에 담기는 것은 차트가 자신의 캔버스에 그리는 것입니다: 플롯, 축, 범례, 보이고 있다면 십자선, 그리고
  호스트가 차트 위에 올린 캔버스(숨겨져 있거나, 어떤 페이지도 다시 읽어 올 수 없는 다른 사이트의 이미지를 담고
  있는 경우는 제외). 페이지 요소로 만든 것은 담기지 않습니다: 툴팁, 그리고 위젯의 바와 지표 이름 행.
  <code>features.screenshot</code>을 끄면 이미지도, 인쇄도, PDF도 없습니다. ChartWidget은 명령 팔레트에
  <strong>차트 인쇄</strong>와 <strong>차트를 PDF로 저장</strong>이 있고,
  <code>widget.printChart()</code>와 <code>widget.saveChartPdf()</code>가 있습니다. 둘 다 차트의 종목과
  시간 단위를 이름으로 하며, 인쇄하거나 저장할 것이 없었으면 토스트를 띄웁니다. 이들은 <code>screenshot</code>
  스위치를 따릅니다.
</p>

<h3 id="no-page">페이지 없이 그리는 차트</h3>
<p>
  <code>renderPriceChart</code>는 페이지가 없는 곳에서, 직접 마련한 2D 컨텍스트에 가격 차트를 그립니다:
  이메일, 보고서, 봇의 메시지에 넣을 이미지를 위해 Node에서 만든 캔버스, 또는 워커의
  <code>OffscreenCanvas</code>. <code>Chart</code>가 자신의 프레임을 구성하는 방식 그대로 구성한
  한 프레임입니다. 같은 크기에서는, <code>chart.fitContent()</code>가 모든 봉을 화면에 넣은 뒤
  (<code>visibleRange</code>를 쓴다면 <code>chart.setVisibleRange()</code> 뒤) 페이지의 차트가 같은 봉으로 내는
  이미지와 같습니다.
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
  차트의 모양을 정하는 옵션은 <code>Chart</code>의 것입니다: <code>chartType</code>과
  <code>chartTypeOptions</code>, <code>theme</code>, <code>font</code>, <code>overrides</code>,
  <code>density</code>, <code>logScale</code>, <code>numberLocale</code>, <code>priceFormat</code>,
  <code>watermark</code>, 그리고 거래량, 격자, 축, 범례를 빼는 <code>features</code>.
  페이지의 차트가 호출로 받는 것을 여기서는 옵션으로 받습니다: <code>data</code>,
  범례에 쓰는 <code>symbol</code>과 <code>timeframe</code>, <code>indicators</code>,
  <code>drawings</code>(<code>addDrawing</code>이 받는 그대로), <code>markers</code>(<code>addSignalMarker</code>가
  받는 그대로), <code>visibleRange</code>(화면의 첫 봉과 마지막 봉의 시각),
  <code>pricePrecision</code>, <code>timeZone</code>(없으면 그 컴퓨터의 시간대입니다. 읽는 사람이 있는
  시간대를 지정하세요), <code>symbolSeries</code>(<code>'compareSymbol'</code>, <code>'spread'</code>,
  상관계수를 위한 다른 종목의 봉). 지표는 저장된 레이아웃의 지표와 같은 방식으로 읽으므로
  <code>chart.getIndicatorSetup()</code>과 <code>chart.getDrawings()</code>가 그대로 들어가고, 지표 패널에 있는
  그림도 함께 들어갑니다. 누군가 브라우저에서 구성한 차트를 서버에서 다시 그리는 것입니다. <code>plugins</code>는
  직접 만든 지표, 차트 유형, 그리기 도구 또는 오버레이를 받습니다.
</p>
<p>
  지정한 크기를 컨텍스트 자체의 단위로, 테마의 배경 위에 그립니다. 픽셀을 늘리려면 먼저 컨텍스트의 배율을
  조정하세요. 봉은 <code>Path2D</code>로 그리는데 Node에는 이것이 없습니다.
  <code>@napi-rs/canvas</code>와 <code>skia-canvas</code>는 각자의 것을 내보내므로
  <code>path2D</code>로 넘기면 됩니다. 워커에는 자체의 것이 있습니다. 텍스트는 테마의 글꼴로 그리므로, 캔버스에 있는
  글꼴을 <code>font</code>로 지정하세요. 포인터를 따르는 것은 없습니다: 십자선, 카운트다운, 툴팁이 없습니다. 주문과
  포지션, 알림, 비교선, 매물대와 마켓 프로파일, 세션 음영, 시장의 가격 제한은 아직 이 방식으로 그려지지 않습니다.
  금융 차트는 <code>renderFinanceChart</code>가 같은 방식으로 그리고, <code>imagesToPdf</code>는 이렇게 만든
  이미지를 PDF에 넣습니다.
</p>
<p>
  옵션에 잘못된 것이 있으면 아무것도 그리기 전에 옵션의 이름으로 알립니다: 모르는 지표, 테마, 시간대,
  같은 <code>instanceId</code>를 가진 두 지표, 허용 범위를 벗어난 숫자에는 <code>RangeError</code>,
  종류가 맞지 않는 옵션에는 <code>TypeError</code>. 봉이라 할 수 없는 봉은 차트가 빼듯이 빠집니다.
  컨텍스트는 받은 상태 그대로 남깁니다. 직접 만든 플러그인이 그리는 도중에 예외를 던지면 다음 차트는 다른
  컨텍스트에 그리세요.
</p>

<h3>매물대 (Volume Profile)</h3>
<p>
  보이는 범위의 거래량을 가격대별로 나누어 보여 주는 가로 히스토그램입니다.
  기본값은 꺼짐이며, 코드나 위젯 설정 창에서
  켜고 끌 수 있습니다.
</p>
<pre><code>{`chart.setVolumeProfileVisible(true)
chart.setVolumeProfileConfig({
  buckets: 48,        // resolution of the histogram
  widthRatio: 0.18,   // % of chart width
  opacity: 0.32,
  highlightPoC: true, // mark the highest-volume bucket
})`}</code></pre>

<h3>스윙 표시 (피벗)</h3>
<p>
  프랙탈 스윙 고점/저점을 작은 삼각형으로 표시합니다(확정된 피벗 고점 위에 ▼,
  피벗 저점 아래에 ▲). 강도는 양쪽에서 몇 개의 봉이 더 낮아야 하는지를
  정합니다. 설정 창에서 켜고 끄거나 다음과 같이 설정합니다.
</p>
<pre><code>{`chart.setPivotMarkersVisible(true)
chart.setPivotMarkersConfig({ left: 5, right: 5, showLabels: true })

// market-structure labels (HH / HL / LH / LL) instead of price
chart.setPivotMarkersConfig({ structureLabels: true })

// pure detection + classification are exported
import { findPivots, classifyPivots } from '@tradecanvas/core'
const pivots = findPivots(bars, 5, 5)        // [{ index, price, type }]
const structure = classifyPivots(pivots)     // adds label: 'HH'|'LH'|'HL'|'LL'`}</code></pre>

<h3>세션 음영 (정규 거래 시간)</h3>
<p>
  정규 세션 밖의 봉(장전/장후 또는 야간 휴장)을 흐리게 표시해
  정규장이 눈에 띄게 합니다. 기본값은 미국 주식 정규 거래 시간(뉴욕 시간
  09:30–16:00, 서머타임 반영)이며, 하루 중 분 단위로 시간 창을 정하고
  시장의 시간대를 함께 설정합니다. 피드가 세션 정보를 제공하는 종목은
  세션이 자동으로 설정됩니다.
</p>
<pre><code>{`chart.setSessionShadingVisible(true)
chart.setSessionShadingConfig({
  startMinute: 9 * 60 + 30,     // 09:30
  endMinute: 16 * 60,           // 16:00 (end-exclusive; end < start wraps midnight)
  timeZone: 'America/New_York', // or tzOffsetMinutes: -300 for a fixed offset
})`}</code></pre>
<p>
  <strong>시간외 거래.</strong> 끄면 종목의 정규 거래 시간(종목의 <code>timeZone</code> 기준
  <code>SymbolInfo.sessions</code>) 밖의 봉이 차트에서 빠집니다. 빠진 봉은 실시간 봉과 과거 데이터
  페이지까지 따로 보관되며, 다시 켜면 돌아옵니다. 하루 이상 단위의 봉은 그대로 둡니다.
</p>
<pre><code>{`chart.setSymbolInfo({ symbol: 'AAPL', timeZone: 'America/New_York', sessions: [{ start: '09:30', end: '16:00' }] })
chart.setExtendedHours(false)     // or new Chart(host, { extendedHours: false })
chart.isExtendedHoursVisible()`}</code></pre>
<p>
  <strong>거래일.</strong> 자정을 넘기는 세션(CME 시카고 시간 17:00~16:00)은 개장 시각에 거래일을 시작합니다. 그러면 하루, 한 주, 한 달마다 다시 시작하는 지표(Session VWAP, VWAP과 누적 델타의 anchor, 세션 거래량 프로파일, MTF 평균의 하루), 전일 레벨선, 마켓 프로파일의 하루가 17:00부터 17:00까지이며, 끝나는 날의 날짜로 부릅니다. 하루 안에 있는 세션은 자정 그대로입니다. 일봉과 체결로 만드는 하루는 시간대의 자정 그대로입니다. 차트가 거래소 시간을 보여 주는 동안(<code>setTimeZone('exchange')</code> 또는 거래소 시간대를 이름으로 지정) 차트의 날짜 구분선도 거기서 시작합니다. 다른 시간대에서는 하루가 자정부터 자정까지입니다.
</p>
<pre><code>{`chart.setSymbolInfo({ symbol: 'ES', timeZone: 'America/Chicago', sessions: [{ start: '17:00', end: '16:00' }] })
// Session VWAP, svp, 전일 레벨선: 17:00부터 17:00까지

import { tradingDayStart } from '@tradecanvas/chart'
tradingDayStart([{ start: '17:00', end: '16:00' }])   // 1020: minutes after midnight
tradingDayStart([{ start: '09:30', end: '16:00' }])   // null: midnight`}</code></pre>

<h3>이전 기간 레벨 (PDH / PDL / PDC)</h3>
<p>
  전일(또는 전주)의 고가, 저가, 종가와 현재 기간의 시가를
  라벨이 붙은 수평선으로 그립니다. 데이 트레이더가 주시하는 지지/저항
  레벨입니다. 설정 창에서 또는 코드로 직접 켜고 끌 수 있습니다.
</p>
<pre><code>{`chart.setPeriodLevelsVisible(true)
chart.setPeriodLevelsPeriod('week')   // 'day' (PDH/PDL/PDC) | 'week' (PWH/PWL/PWC)

// pure computation is exported; the chart passes the exchange's zone (left out, the days are UTC's)
import { computePeriodLevels } from '@tradecanvas/core'
const levels = computePeriodLevels(bars, 'day', 'Australia/Sydney')  // [{ id, label, price }]`}</code></pre>

<h3>마켓 프로파일 (TPO)</h3>
<p>
  가격별 체류 시간 히스토그램입니다. 각 봉은 자신의 범위가 닿은 모든 가격 구간에
  TPO를 하나씩 더하며, 이를 통해 POC(Point of Control, 가장 오래 머문 가격)와
  가치 영역(TPO의 약 70%. Market Profile처럼 POC에서 더 무거운 쪽으로 두 칸씩 넓힙니다)이 드러납니다. 거래량이 아니라 시간으로 가중한다는 점에서
  매물대와 다르며, 왼쪽에 고정되므로 둘을 함께 표시할 수 있습니다. 기본값은 꺼짐이며,
  설정 창에서 또는 코드로 직접 켜고 끌 수 있습니다.
</p>
<pre><code>{`chart.setMarketProfileVisible(true)
chart.setMarketProfileConfig({
  buckets: 48,
  widthRatio: 0.18,
  opacity: 0.32,
  valueAreaPct: 0.7,  // fraction of TPOs in the value area
  highlightPoC: true, // dashed line at the point of control
  valueAreaColor: '#7e57c2', color: '#90a4ae', // 자체 색상. null이면 테마의 색(상승 봉, 보조 텍스트)
})

// split into one mini-profile per trading day, in the exchange's zone
chart.setMarketProfileConfig({ splitBySession: true })

// classic TPO letters per session (when zoomed in enough to be legible)
chart.setMarketProfileConfig({ splitBySession: true, letters: true })

// pure computation is exported too; give the sessions the exchange's zone, as the chart does (left out, UTC's days)
import { computeMarketProfile, computeSessionProfiles } from '@tradecanvas/core'
const profile = computeMarketProfile(bars, priceMin, priceMax, { buckets: 48 })
const sessions = computeSessionProfiles(bars, priceMin, priceMax, {}, 'Australia/Sydney')  // per-day TPO`}</code></pre>

<h3>터치 및 모바일</h3>
<table>
  <thead><tr><th>제스처</th><th>동작</th></tr></thead>
  <tbody>
    <tr><td>한 손가락 드래그(차트 영역)</td><td>이동 + 십자선 이동</td></tr>
    <tr><td>두 손가락 핀치</td><td>가운데를 중심으로 확대/축소</td></tr>
    <tr><td>길게 누르기(~500 ms)</td><td>봉에 OHLC 툴팁 고정(Alt-클릭의 모바일 버전)</td></tr>
    <tr><td>가격 / 시간 축 영역 안에서 한 손가락 드래그</td><td>해당 축의 눈금 조정</td></tr>
    <tr><td>탭</td><td>클릭: <code>click</code>, <code>barClick</code>, 시그널 마커. 드로잉 위면 선택</td></tr>
    <tr><td>두 번 탭</td><td>더블클릭: 축 위면 초기화, 드로잉 위면 설정 열기</td></tr>
    <tr><td>드로잉 위에서 한 손가락 드래그</td><td>이동하거나, 선택한 드로잉의 핸들로 모양 변경</td></tr>
    <tr><td>드로잉 도구 선택 중: 탭, 탭 — 또는 누르고, 끌고, 떼기</td><td>점을 찍습니다. 누르고 끌다 떼면 두 점 선을 한 번에 그립니다</td></tr>
    <tr><td>드로잉 위에서 길게 누르기</td><td>그 메뉴(오른쪽 클릭과 같음)</td></tr>
    <tr><td>알림·주문·브래킷 선이나 창 구분선 위에서 한 손가락 드래그</td><td>그것을 끌기</td></tr>
  </tbody>
</table>
<p>
  손가락은 마우스보다 멀리 닿습니다: 선까지 약 16 px, 핸들까지 약 22 px(마우스는 8 px). 스크롤되는 페이지에서는 <code>pageScroll: true</code>가 세로 스와이프와 일반 마우스 휠을 페이지에 맡깁니다. 차트는 가로 스와이프로 이동하고 두 손가락이나 Ctrl + 휠(트랙패드 핀치)로 확대/축소하며, 드로잉·선·축을 누르는 동작은 계속 차트가 받습니다. <code>chart.setPageScroll(on)</code>으로 실행 중에 바꿀 수 있습니다.
</p>
<p>
  모달(설정, 단축키 목록, 명령 팔레트, 종목 검색)은 뷰포트 너비가 640 px 미만이면
  잡기 핸들과 안전 영역을 고려한 여백이 있는 바텀 시트 형태로
  자동 전환됩니다.
</p>

<h3>측정 도구</h3>
<p>
  <kbd>Shift</kbd>를 누른 채 차트를 드래그하면 두 지점 사이의 봉 수 × 가격을
  측정합니다. 오버레이에 가격 Δ(절대값 + %), 봉 수, 시간 범위가
  표시됩니다. 마우스를 놓는 즉시 오버레이가 사라지며, 저장된
  상태에는 남지 않습니다.
</p>

<h3>이벤트</h3>
<p>모든 이벤트는 <code>ChartEventMap</code>으로 타입이 지정됩니다.</p>
<pre><code>{`chart.on('orderPlace', e => /* OrderPlacePayload */)
chart.on('orderModify', e => /* OrderModifyPayload */)
chart.on('signalMarkerAdd', e => /* { marker } */)
chart.on('tradeZoneAdd', e => /* { zone } */)
chart.on('dataUpdate', e => /* setData와 새 봉에서는 { kind: 'bars', length }, 봉을 고치면 { kind: 'correction', time, index }, 그 밖에는 kind 'alert' | 'bracket' | 'connection' | 'error' */)
chart.on('ordersChange', e => /* { orders } */)
chart.on('positionsChange', e => /* { positions } */)
chart.on('executionFill', e => /* { side, price, quantity, reason, pnl } */)
chart.on('marginCall', e => /* { marginLevel, level, equity, marginUsed }: 계좌가 증거금 경고를 받음 */)
chart.on('trades', e => /* { trades, recent }: 심볼의 체결. 따라가는 동안(followTrades, 풋프린트) 또는 넣었을 때(addTrades) */)
chart.on('chartContextMenu', e => /* { area, x, y, price, time } */)
chart.on('stateChange', () => /* 그림, 지표, 알림, 차트 유형 또는 테마가 바뀌었을 수 있음 */)
chart.on('paneChange', e => /* { instanceId, change: 'collapsed' | 'maximized' | 'order' } */)
chart.on('crosshairMove', e => /* { point, bar, barIndex, time, prevClose }: time은 축이 붙이는 그 봉의 시각(Renko에서는 벽돌이 완성된 봉의 시각), prevClose는 바로 앞에 그려진 봉의 종가 */)
chart.on('crosshairSync', e => /* { barIndex, bar, time, prevClose }: 연동된 차트의 크로스헤어(setCrosshairTime, 그리드)가 이 봉에 있음. 떠나면 barIndex는 null. crosshairMove로는 발생하지 않음 */)
chart.on('legendResize', e => /* { bottom }: 범례가 더 높게 또는 낮게 그려지거나 숨겨지거나 다시 보임; 그 아래에 쌓은 내용은 getLegendBottom()으로 옮김 */)
chart.on('chartTypeChange', e => /* { type, previous } */)
chart.on('symbolChange', e => /* { symbol, previous } */)
chart.on('marketChange', e => /* { market }: setMarket */)
chart.on('compareChange', e => /* { id, change: 'add' | 'remove' | 'data' | 'visible' }: addCompareSymbol and the rest */)
chart.on('timeframeChange', e => /* { timeframe, previous } */)
chart.on('historyChange', e => /* { canUndo, canRedo } */)
chart.on('drawingSelect', e => /* { ids, primary } */)
chart.on('rendererChange', e => /* { renderer: 'canvas' | 'webgl', reason?: 'unsupported' | 'contextLost' | 'contextRestored' | 'limit' } */)`}</code></pre>
<p>
  범례 아래에 두는 자체 레이블은 <code>getLegendBottom()</code>에서 시작하고 <code>legendResize</code>에
  따라 옮깁니다. <code>setLegendStack({'{'} width, height {'}'})</code>로 그 크기를 차트에 알리면
  (플롯의 왼쪽 가장자리와 그 아래쪽에서 잰 값, 없으면 <code>null</code>) 수평선의 가격이나 포지션의 목표 같은
  드로잉 레이블이 범례를 피하듯 그것을 피합니다. ChartWidget은 지표 행에 이렇게 합니다.
  이들에 가려지는 라벨은 같은 줄에서 옆으로 비켜나고, 선에 가까우면 그 아래로, 아니면 비어 있을 때 가격 축 옆의 선 위에
  놓입니다. 옮겨진 라벨끼리는 겹치지 않고, 포지션의 태그는 가격 순서를 지킵니다.
</p>

<h3>직접 만든 변경의 실행 취소</h3>
<p>
  <code>recordUndo</code>는 여러분의 변경을 그림, 지표와 함께 차트의 실행 취소 기록에 넣습니다. Ctrl/Cmd+Z는
  <code>undo</code>를, 다시 실행은 <code>redo</code>를 호출합니다. 같은 <code>subject</code>에 대해 잇달아 일어난 변경은
  한 단계로 묶입니다. ChartWidget도 설정과 차트 유형을 이렇게 기록합니다.
</p>
<pre><code>{`const before = panel.color
panel.color = 'red'
chart.recordUndo({ subject: 'panel-color', undo: () => (panel.color = before), redo: () => (panel.color = 'red') })`}</code></pre>

<h3>키보드와 스크린 리더</h3>
<p>
  포커스를 받은 차트는 화살표 키로 스크롤하고(Shift를 누르면 봉 열 개씩), ↑/↓ 또는 +/−로 확대/축소하며, Home과 End로
  처음과 끝으로 이동합니다. 스크린 리더에게는 요약(종목, 유형, 시간 단위, 현재가)이 있는 애플리케이션입니다. 키로 보기를
  움직이면 화면에 보이는 내용을 알려 주고, 쉼표와 마침표로 봉을 하나씩 읽습니다. <code>a11y.labels</code>로 원하는 언어로
  바꾸고, <code>a11y: false</code>로 뺄 수 있습니다. <code>scrollBars(n)</code>와 <code>selectDrawing(id)</code>는 키와
  클릭이 하는 일을 코드에서 합니다.
</p>
<pre><code>{`new Chart(host, { a11y: { labels: { role: 'gráfico', summary: '{what}. Último precio {close}.' } } })`}</code></pre>
<p>
  포인터 위치에서 얻은 가격은 <code>chart.roundPrice(price)</code>로 시장의 가격 단위에 맞출 수 있습니다.
  종목의 <code>minTick</code> 배수로, 그 값이 없으면 종목의 정밀도에 맞춥니다. ChartWidget의 메뉴, 주문 티켓과
  그리기 설정의 Coordinates 탭도 이렇게 합니다. <code>chart.getPriceStep()</code>은 그 단위 자체를 돌려줍니다.
</p>

<h2>ChartWidget</h2>
<p><code>Chart</code>를 완전한 UI로 감쌉니다. <code>widget.getChart()</code>로 같은 인스턴스를 얻습니다.</p>

<pre><code>{`import { ChartWidget } from '@tradecanvas/chart/widget'

const widget = new ChartWidget(host, {
  symbol: 'BTCUSDT',
  timeframe: '5m',
  theme: 'dark',
  adapter: new BinanceAdapter(),   // 또는 feed: 차트가 가져가는 DataFeed (실시간 참고)
  historyLimit: 500,
  trading: true,
  features: { 'toolbar.replay': false },   // 위젯의 스위치: 커스터마이징 참고
  onReady: (chart, widget) => { /* once built, just after new ChartWidget() returns */ },
})

widget.getChart().setData(...)
widget.destroy()`}</code></pre>

<h3 id="bars">각 바</h3>
<table>
  <thead><tr><th>바</th><th>들어 있는 것</th></tr></thead>
  <tbody>
    <tr><td>도구 모음</td><td>
      종목과 종목 정보, 시간 단위(고정한 것은 버튼으로 나오고, 모든 시간 단위를 분부터 월까지 단위별로 모은 메뉴도 있어 항목마다
      있는 별로 고정합니다), 아이콘으로 표시되는 차트 유형, 지표(대화상자: <a href={href('/docs/indicators')}>지표</a> 참고)와 (데이터 어댑터가 있을 때) 비교, 실행 취소와 다시 실행. 오른쪽에는 레이아웃, 바 리플레이,
      거래 메뉴(새 주문, 롱·숏 브래킷 주문, 호가창, 계좌 패널), 이어서 스크린샷, 설정, 테마, 전체 화면이 있고, 레일이
      없을 때(휴대폰, 또는 <code>{`features: { dock: false }`}</code>)는 알림과 개체 트리도 있습니다. 자리가 모자라면
      나머지는 “더보기” 안으로 접힙니다.
    </td></tr>
    <tr><td>그리기 도구</td><td>
      각 그룹의 메뉴에는 도구의 단축키(Alt+T는 추세선)가 적혀 있고, 행마다 별이 있어 그 도구를 맨 위에 고정할 수 있습니다.
      맨 아래에는 그리기 스타일, 자석, 지우개, 영역 확대, 그리기 모드 유지, 잠금, 숨기기, 그리고 휴지통 버튼이 있습니다. 휴지통 메뉴는 그리기, 지표 또는 둘 다를 각각의 개수와 함께 한 번의 실행 취소 단계로 제거합니다.
      자석, 잠금, 숨기기 버튼에는 모서리에 메뉴가 있습니다(오른쪽 클릭이나 화살표 키로도 열립니다). 자석 메뉴는 약함이나 강함을
      고르고, 버튼은 그 세기로 자석을 켜고 끕니다. 잠금 메뉴는 그리기, 포지션과 주문, 또는 전부를 잠그고, 숨기기 메뉴는 그리기,
      지표, 포지션과 주문, 또는 전부를 숨기며 숨긴 항목에 체크 표시를 합니다. 메뉴에서 고른 것이 이후 버튼이 하는 일이 됩니다.
      지표를 숨기면 보이던 것만 숨기고, 다시 보이면 그것만 돌아옵니다.
    </td></tr>
    <tr><td>상태 바</td><td>
      기간 프리셋과 날짜로 이동, 시장 상태, 연결, 표시 시간대의 시계(누르면 고를 수 있는 시간대 목록이 열립니다), 가격 눈금의
      <code>%</code> · <code>log</code> · <code>auto</code> 전환.
    </td></tr>
    <tr><td>선택한 그림에 대해</td><td>
      색, 선 두께와 선 모양, 설정, 알림, 잠금, 더보기, 삭제. 도구 모음을 손잡이로 끌어 옮기면 다음 그림에서도 그 자리에
      머물고, 손잡이를 더블 클릭하면 원래 자리로 돌아갑니다. 도구 모음은 그림이 어느 패널에 있든 가격 패널의 위쪽 가까이에 놓여 방금 그린 것을 가리지 않습니다(좁은 차트에서는 아래쪽).
    </td></tr>
    <tr><td>도크</td><td>
      바깥쪽 가장자리의 레일로, 패널마다 버튼이 하나씩 있습니다: 관심 종목, 알림, 개체 트리, 데이터 창, 종목 정보.
      <a href="#dock">도크</a> 참고.
    </td></tr>
  </tbody>
</table>

<h3 id="dock">도크</h3>
<p>
  위젯의 패널은 차트 옆에 한 번에 하나씩 놓이며, 바깥쪽 가장자리의 레일에서 엽니다(좌우 반전된 위젯에서는 왼쪽).
  레일의 버튼을 누르면 그 패널이 열리고, 이미 열려 있는 패널이면 닫힙니다. 각 패널의 닫기 버튼으로도 닫을 수 있습니다.
  패널은 저절로 열리지 않습니다. 패널을 열기 전까지는 차트가 자리를 모두 씁니다
  (코드에서는 <code>widget.openPanel('watchlist')</code>로 엽니다). 패널 가장자리를 끌거나
  가장자리에서 화살표 키를 쓰면 너비를 233~377 px(처음에는 262)로 바꿀 수 있고, 너비는 이 브라우저에 저장됩니다.
  패널은 행의 38.2%를 넘지 않으며, 나머지는 차트가 씁니다.
</p>
<p>
  휴대폰이나 너비가 641 px 미만인 위젯에는 레일이 없습니다: 패널이 아래에서 차트 위로 올라오고, 처음에는 닫혀 있으며
  Escape로 닫힙니다. 위젯이 좁아지면(태블릿을 돌렸을 때 등) 열려 있던 패널은 닫힙니다.
  이때 알림과 개체 트리는 도구 모음에서, 종목 정보는 종목 옆의 <strong>ⓘ</strong>에서 열고, 어떤 패널이든 직접 작성한
  코드에서 열 수 있습니다. <code>ChartWidgetGrid</code>의 차트에는 각자의 레일이 없습니다. 단, 그
  <code>widget.features</code>에서 <code>dock</code>을 켜면 생깁니다.
</p>
<p>
  직접 만든 페이지는 <code>addDockPage</code>로 같은 도크에 넣습니다: 그 버튼은 레일에서 내장 버튼들 뒤에 놓이고,
  여러분의 요소는 도크의 머리(라벨과 닫기 버튼) 아래에 위젯의 <code>--tcw-*</code> 토큰으로 놓입니다.
  <code>openPanel(id)</code>로 열고, <code>getOpenPanel()</code>이 그것을 알려 주며, <code>onShow</code>는 열릴 때마다
  크기가 정해진 뒤에 호출됩니다. <code>remove()</code>는 페이지를 없애며, 열려 있으면 먼저 닫습니다. 휴대폰에는 내장
  패널과 마찬가지로 레일이 없으므로 직접 만든 컨트롤에서 여세요. 내장 패널이나 다른 페이지가 이미 쓰는 id를 주면
  <code>null</code>이 돌아옵니다. <code>onPanelChange</code> 옵션은 어떻게 바뀌었든(레일, 닫기 버튼, 여러분의 코드,
  위젯이 좁아짐) 열린 패널의 id 또는 <code>null</code>을 받습니다.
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

<h3 id="search-dialogs">종목 검색, 비교, 이동</h3>
<p>
  <strong>종목 검색</strong>은 도구 모음의 종목, <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>P</kbd>,
  또는 차트 위에서 입력한 글자로 열리며, 그 글자로 검색을 시작합니다. 아무것도 입력하기 전에는 <code>symbols</code> 목록을
  보여 주고, 입력하면 입력이 멈출 때마다 피드의 검색(<code>searchSymbols</code> 또는 어댑터의 검색)에 묻습니다. 각 행의 앞에는
  배지(종목의 로고, 없으면 티커의 첫 글자를 종류의 색으로)가 있고, 이어서 종목, 이름, 종류, 거래소가 열로 나뉘어 표시되며,
  차트의 종목에는 표시가 붙습니다. 휴대폰에서는 거래소가 티커 아래에 놓이므로, 긴 이름(SIMULATED, ALL VENUES)도
  잘리지 않고 두 거래소의 행을 구별할 수 있습니다. 탭으로 한 종류(주식, 암호화폐)만 볼 수 있고, 입력하는 동안에도 탭은 그대로입니다. 행이 두 곳
  이상의 거래소에서 오면 옆의 목록으로 한 거래소만 볼 수 있습니다. 둘 다 이미 받은 행만 걸러 내며 다시 검색하지 않습니다. 검색은
  결과 한 페이지를 돌려주므로(어댑터의 검색에는 50개를 요청합니다), <code>V</code>를 입력한 뒤 HNX를 고르면 그중 HNX 종목이
  보이며, V가 들어간 모든 HNX 종목이 아닙니다. 목록은 가장 잘 맞는 200개 행까지 보여 주고, 그 아래 한 줄이 입력해서 좁힐 수 있는
  나머지 개수를 알려 줍니다.
  검색이 없으면 입력한 글자로 티커와 이름 모두에서 찾으며, 베트남어 성조 부호는 있어도 없어도 됩니다
  (<code>ngan hang</code>으로 “Ngân hàng”을 찾습니다).
  <code>{`features: { symbolTyping: false }`}</code>로 하면 차트 위에서 글자를 입력해도 열리지 않습니다.
</p>
<p>
  <code>symbols</code>를 <code>SymbolInfo</code>로 주면 목록이 이름, 종류, 거래소, 로고와 함께 열립니다. 차트가 모를 때는
  도구 모음의 종목과 종목 정보 패널도 여기에서 이름과 거래소를 가져옵니다. 피드의 검색 결과가 이 정보보다 우선하지만 로고는
  남습니다. 차트가 자기 종목에 대해 아는 내용은 검색에서 빠진 이름이나 로고만 채웁니다. 종류와 거래소를 목록과 다른 말(Cổ phiếu 대신 stock, 거래소 대신 증권사)로 부를 수 있기 때문입니다. 여기서 준 호가 단위와 거래 시간은 차트에 적용되지 않으며,
  어댑터의 <code>resolveSymbol</code>이나 <code>chart.setSymbolInfo</code>에서 옵니다.
</p>
<pre><code>{`new ChartWidget(el, {
  symbols: [
    { symbol: 'VNM', description: 'Vinamilk', type: 'stock', exchange: 'HOSE', logo: '/logos/vnm.svg' },
    'FPT',   // 이전처럼 티커만
  ],
})`}</code></pre>
<p>
  종목의 <code>last</code> 가격과 그날의 <code>changePercent</code>는 <code>symbols</code>로 주든 검색 결과에 담든
  행 끝의 각자 열에 표시되고(휴대폰에서는 등락률이 가격 아래), 등락률은 상승 또는 하락 색입니다. 나열된 행 중 어느
  것에도 둘 다 없으면 이 열들은 빠집니다. 숫자는 종목의 <code>pricePrecision</code> 자릿수로, 없으면 크기에 따라,
  위젯의 숫자 로캘로 씁니다. 문자열은 그대로 씁니다. 위젯은 이 값들을 하나도 가져오지 않습니다. 앱이 가진 것을
  넘겨 줍니다. 검색이 준 수치는 그 결과가 보이는 동안 표시되며, 다음에 검색을 열 때까지 남지 않습니다.
</p>
<pre><code>{`widget.setSymbols([
  { symbol: 'BTCUSDT', exchange: 'Binance', last: 61668.46, changePercent: 0.37 },
  { symbol: 'VCB', exchange: 'HOSE', last: 61.2, pricePrecision: 2, changePercent: -0.65 },
])`}</code></pre>
<p>
  <code>logo</code>는 <code>https:</code> 또는 <code>http:</code> 주소, 사이트의 경로, <code>blob:</code> URL, 또는
  <code>data:</code>로 쓴 이미지(PNG, JPEG, GIF, WebP, AVIF, SVG)입니다. 그 밖의 값은 무시합니다. 이미지로만, 리퍼러 없이
  불러오므로 페이지의 <code>img-src</code> 정책이 그 호스트를 허용해야 합니다. 불러오지 못한 로고 대신 첫 글자가 보입니다. 첫 글자의 색은 <code>--tcw-kind-1</code> … <code>--tcw-kind-5</code>(주식, 선물, 지수, 암호화폐와 무기한 선물, 외환. 영어, 베트남어, 일본어, 중국어, 한국어 중 어느 것으로 써도 같은 색입니다. 워런트는 선물의 색, 펀드와 ETF는 지수의 색, 채권은 외환의 색을 쓰며, 다른 종류는 이름에 따라 하나가 정해집니다)이며, 어두운 테마와 밝은 테마에 각각 설정되어 있습니다.
</p>
<p>
  검색으로 한 번 알려진 종목은 검색 결과뿐 아니라 열릴 때의 목록에서도 피드의 이름으로 표시됩니다. 텍스트가 아닌 이름,
  종류, 거래소, 로고(JSON 피드의 <code>null</code>, 숫자로 된 거래소 코드)는 피드의 결과에 있든 차트의 정보에 있든 주지 않은 것으로 보아, 표시하지도 않고
  여러분의 값을 지우지도 않습니다. 종목은 티커로 표시하고 콜론 앞의 거래소 이름은 붙이지 않습니다(<code>BINANCE:BTCUSDT</code>는 BTCUSDT, <code>HYPERLIQUID:xyz:NVDA</code>는 NVDA).
  툴바, 범례, 각 행, 정보 패널 모두 같으며, 피드가 거래소를 알려 주지 않으면 거래소 열에 들어가고, 마우스를 올리면 전체 종목이 보입니다. 휴대폰에서는 종류 탭이 한 줄로 스크롤되고, 가려진 탭이 있는 쪽 끝이 흐려집니다. 차트가 자기
  종목에 대해 아는 정보는 같은 종목의 것일 때(대소문자, 콜론 앞 거래소 이름의 유무와 관계없이) 또는 종목이 바뀐 뒤에
  설정되었을 때 도구 모음과 정보 패널에서 종목의 이름이 됩니다. 그래서 피드만의 표기(<code>BTCUSD</code> 대신
  <code>BTC-USD</code>)도 인정됩니다.
</p>
<p>
  <strong>비교</strong>는 같은 대화상자로, 검색창 아래에 <strong>추가 방식</strong>이 있고 비교 중인 종목이 맨 앞에
  나열됩니다(<a href="#comparing-symbols">종목 비교</a> 참고).
</p>
<p>
  <strong>이동</strong>(상태 바의 달력, <kbd>Alt</kbd>+<kbd>G</kbd>, 또는 차트 메뉴)에는 탭이 두 개 있습니다.
  <strong>날짜</strong>는 지정한 날짜와 시각의 봉을 가운데로 가져오고, <strong>사용자 지정 범위</strong>는 두 시점 사이의 봉을
  화면 끝에서 끝까지 채워 보여 주며, 처음 값은 지금 화면에 보이는 범위입니다. 입력란 아래의 월 달력은 입력 중인 날짜 칸을
  채우고, 범위의 시작을 고르면 끝으로 넘어갑니다. 일봉 이상에서는 시각을 입력하지 않으며, 오늘 이후의 날짜는 고를 수
  없습니다. 날짜와 시각은 표시 시간대 기준으로 읽습니다.
</p>

<h3>위젯 키보드 단축키</h3>
<table>
  <thead><tr><th>단축키</th><th>동작</th></tr></thead>
  <tbody>
    <tr><td><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd></td><td>명령 팔레트: 위젯 명령과 단축키(이동, 화면 초기화, 레이아웃 저장, 각 패널…), 그리기 도구, 차트 유형, 시간 단위, 지표. 최근 사용한 명령이 맨 위에 옵니다</td></tr>
    <tr><td><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>P</kbd></td><td>종목 검색: 설정된 종목 목록, 또는 입력하는 대로 피드의 검색</td></tr>
    <tr><td><kbd>A</kbd>–<kbd>Z</kbd></td><td>입력한 글자로 시작하는 종목 검색(<code>{`features: { symbolTyping: false }`}</code>로 끌 수 있음)</td></tr>
    <tr><td><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>S</kbd></td><td>레이아웃 저장(처음에는 이름을 묻습니다)</td></tr>
    <tr><td><kbd>0</kbd>–<kbd>9</kbd></td><td>시간 단위(<code>5</code>, <code>15m</code>, <code>1h</code>, <code>1D</code>)를 입력하고 Enter로 적용(<code>intervalTyping: false</code>로 끌 수 있음)</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>T</kbd> / <kbd>H</kbd> / <kbd>J</kbd> / <kbd>V</kbd> / <kbd>C</kbd> / <kbd>F</kbd></td><td>추세선, 수평선, 수평 반직선, 수직선, 십자선, 피보나치 되돌림</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>R</kbd></td><td>보기 재설정: 모든 봉을 화면에 담고 가격 눈금을 그에 맞춤</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>I</kbd></td><td>가격 눈금 반전</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>G</kbd></td><td>날짜로 이동</td></tr>
    <tr><td><kbd>?</kbd></td><td>키보드 단축키 목록. 기능이나 키로 검색할 수 있습니다</td></tr>
    <tr><td><kbd>Alt</kbd> + 차트 클릭</td><td>마우스를 올린 봉에 OHLC 툴팁 고정(실시간 십자선과의 차이 표시)</td></tr>
    <tr><td>차트에서 마우스 길게 누르기</td><td>버튼을 누르고 있는 동안 포인터 아래 봉의 플로팅 OHLCV 툴팁 표시. 포인터를 따라가며 차트는 이동하지 않음(<code>{`chartOptions: { features: { crosshairTooltip: true } }`}</code>이면 올려놓기만 해도 따라다니고, <code>false</code>이면 표시하지 않음)</td></tr>
    <tr><td><kbd>Esc</kbd></td><td>툴팁 고정 해제 / 그리기 취소</td></tr>
    <tr><td><kbd>Shift</kbd> + <kbd>←</kbd> / <kbd>→</kbd></td><td>리플레이 한 단계 뒤로 / 앞으로</td></tr>
    <tr><td><kbd>Space</kbd></td><td>리플레이 재생 또는 일시정지(차트나 트랙에서; 리플레이 밖에서는 차트 맞춤)</td></tr>
    <tr><td><kbd>Esc</kbd></td><td>리플레이 시작 봉 선택 취소</td></tr>
    <tr><td>도구 모음에서 종목 클릭</td><td>종목 검색 모달을 엽니다</td></tr>
    <tr><td>도구 모음에서 재생 클릭</td><td>바 리플레이 스크러버를 엽니다(재생/한 봉씩 이동/탐색/속도)</td></tr>
  </tbody>
</table>
<p>
  검색할 수 있는 종목은 런타임에 <code>widget.setSymbols(['BTCUSDT', 'ETHUSDT', …])</code>로 바꿉니다.
  <code>symbols</code>처럼 티커나 <code>SymbolInfo</code>를 줄 수 있습니다. <code>symbols</code>로 만든 관심 종목 목록(<code>lists</code>가
  없고 저장하지 않는 것)은 이 종목들로 바뀌고 각 종목의 시세를 요청합니다. 서버에서 받은 긴 목록이라면 관심 종목에 따로
  목록을 주세요.
</p>
<pre><code>{`const widget = new ChartWidget(el, {
  adapter: feed,
  watchlist: { lists: [{ id: 'main', name: '기본', symbols: ['VNM', 'FPT'] }] },
})
widget.setSymbols(await loadMarkets())   // 서버에서 받은 SymbolInfo[]: 검색이 이것으로 열리고, 관심 종목은 그대로`}</code></pre>

<h3>데이터 창</h3>
<p>
  마우스를 올린 봉의 정확한 O/H/L/C/V, 봉 변동, 모든 활성 지표의 값을
  보여 주는 플로팅 표시창으로, 십자선을 움직이면 실시간으로 갱신됩니다.
  명령 팔레트(<kbd>Ctrl/⌘ K</kbd> →
  "데이터 창 표시/숨기기")에서 켜고 끕니다. 터치스크린에서는 차트를 터치하면
  십자선이 봉 위에 놓입니다. 가격, 변동, 가격 창 지표의 값은 차트가 가격을 쓰는
  방식대로, 별도 창 지표의 값은 범례 행과 같은 방식으로, 모두 차트의 숫자 로캘로 표시됩니다.
  비교, 스프레드, 비율, 그리고 자체 눈금에 놓인 선은 차트 가격이 아니라 값의 크기에 맞는
  소수 자릿수로 표시됩니다. Renko, Kagi 등에서는 데이터 창이 포인터 아래 벽돌과 앞 벽돌
  대비 변화를 보여 줍니다.
</p>

<h3>공유 가능한 보기 (딥 링크)</h3>
<p>
  종목, 시간 단위, 차트 유형, 가격 눈금, 지표(파라미터 포함), 그림, 그리고 기본값에서
  바꾼 차트 설정(시간대와 숫자 형식 제외) 등 보기 전체를 딥 링크용의 간결하고 URL에 안전한
  문자열로 인코딩합니다.
  <code>shareUrl: true</code>를 설정하면 위젯이 로드 시
  <code>#tcw=…</code> 해시를 복원하고, 명령 팔레트의 "보기 공유" 동작이
  링크를 클립보드에 복사합니다.
</p>
<pre><code>{`const widget = new ChartWidget(host, { shareUrl: true })

const token = widget.exportState()      // portable string
await widget.importState(token)         // restore a view
await widget.copyShareLink()            // copy "<url>#tcw=<token>"`}</code></pre>

<h3>이름 있는 레이아웃</h3>
<p>
  도구 모음의 레이아웃 버튼은 차트를 이름을 붙여 저장합니다. 종목, 시간 단위, 가격 눈금,
  차트 유형, 지표, 그림, 알림, <a href="#chart-settings">차트 설정</a>이 저장되며, 테마와
  시간대, 숫자 형식은 보는 사람의 설정이므로 저장하지 않습니다.
  레이아웃 열기, 이름 바꾸기, 삭제는 이 버튼의 메뉴에서 합니다. 열려 있는 레이아웃은
  바뀔 때마다 자동 저장되며, <kbd>Ctrl/⌘ S</kbd>로도 저장할 수 있습니다. <code>storage</code>를
  넘기지 않으면 레이아웃은 이 브라우저의 <code>localStorage</code>에 저장됩니다.
  <code>storage</code>는 네 가지 호출로 이루어지며, 각각 프로미스를 반환해도 됩니다.
</p>
<pre><code>{`import { ChartWidget, type LayoutStorage } from '@tradecanvas/chart/widget'

const server: LayoutStorage = {
  list: () => api.get('/layouts'),              // [{ id, name, symbol, timeframe, updatedAt }]
  load: (id) => api.get(\`/layouts/\${id}\`),     // { ...summary, content } 또는 null
  save: (layout) => api.put(\`/layouts/\${layout.id}\`, layout),
  remove: (id) => api.delete(\`/layouts/\${id}\`),
}

const widget = new ChartWidget(host, {
  layouts: { storage: server, autoSave: true, openLast: true },  // 끄려면 false
})

const layouts = widget.getLayoutSession()!
await layouts.saveAs('Swing BTC')
await layouts.open(id)
layouts.current()          // { id, name, … } 또는 null
layouts.setAutoSave(false)

// 내용만 꺼내서 원하는 곳에 보관
const json = widget.getLayoutContent()
await widget.applyLayoutContent(json)`}</code></pre>
<p>
  기본 제공 저장소는 <code>localStorageLayouts(prefix)</code>와 <code>memoryLayouts()</code> 두
  가지입니다. 저장된 내용은 방어적으로 읽기 때문에, 해석할 수 없는 레이아웃은 절반만 적용되지 않고
  거부됩니다. 각 레이아웃은 자신의 <code>kind</code>(<code>'chart'</code> 또는 <code>'grid'</code>)를
  기록하므로, 위젯과 그리드가 저장소 하나를 함께 써도 각자 자신의 레이아웃만 나열합니다. 저장, 열기,
  자동 저장은 한 번에 하나씩 실행되므로, 저장이 그 뒤에 연 레이아웃에 기록되는 일은 없습니다.
</p>

<h3 id="chart-settings">차트 설정</h3>
<p>
  설정 대화 상자의 스위치와 선택 항목(거래량 프로파일과 마켓 프로파일, 스윙 표시, 세션 음영,
  이전 기간 레벨, 격자, 범례, 십자선, 가격 눈금, 시간대, 숫자 형식)이 위젯의 차트 설정입니다.
  <code>getSettings()</code>로 읽고(사본을 돌려줍니다), <code>setSettings(patch)</code>로 일부를
  바꿉니다. 읽을 수 없는 값은 버리고, 숫자는 대화 상자의 범위 안으로 맞추며, 실행 취소 단계를 남기지
  않습니다. 바뀔 때마다 <code>onSettingsChange(listener)</code>로 알림을 받을 수 있으며, 이 함수는
  알림을 멈추는 함수를 돌려줍니다. 대화 상자를 확인으로 닫을 때 한 번 호출되고, 취소하거나 아무것도
  바뀌지 않은 변경에는 호출되지 않습니다. 차트에 아직 봉이 없는 동안 <code>setSettings</code>는 자동
  눈금을 켠 채로 둡니다. 끄면 화면의 가격 범위를 고정하는데, 그때는 아직 범위가 없기 때문입니다. 그래서
  <code>onSettingsChange</code>가 준 설정(가격 축을 드래그해 자동 눈금이 꺼진 것)을 생성자 바로 뒤에
  돌려줘도 안전합니다. <code>persistSettings: true</code>를 설정하면 위젯이 이
  브라우저에 설정을 보관했다가 다음 방문 때 되돌려 놓습니다.
</p>
<pre><code>{`const widget = new ChartWidget(host, {
  chartOptions: { timeZone: 'UTC' },
  persistSettings: true,            // 또는 { key: 'myapp:settings' }
})

widget.setSettings({ volumeProfileVisible: true, timezone: 'exchange' })
widget.getSettings().timezone       // 'exchange'

const stop = widget.onSettingsChange((settings) => {
  api.put('/me/chart-settings', settings)   // 예: 내 서버에 저장
})
stop()`}</code></pre>
<p>
  <code>getSettings()</code>는 <code>getChart()</code>에 직접 설정한 내용도 다시 읽으므로,
  레이아웃이나 링크에 그대로 저장됩니다. 차트는 이 설정들을
  <code>isVolumeVisible()</code>, <code>isLegendVisible()</code>,
  <code>isBarCountdownVisible()</code>, <code>isIndicatorValueLabelsVisible()</code>,
  <code>isLeftPriceScaleVisible()</code>, <code>getMarketProfileConfig()</code>,
  <code>getDepthHeatmapConfig()</code>, <code>getPivotMarkersConfig()</code>,
  <code>getPeriodLevelsPeriod()</code>로 돌려주며, 각 오버레이에는 <code>is…Visible()</code>도 있습니다.
</p>
<ul>
  <li><strong>persistSettings</strong>는 사용자가 여러분의 값에서 바꾼 것을 브라우저별로 보관합니다.
    보관된 값이 <code>chartOptions</code>보다 우선하며, 초기화하면 여러분의 값으로 돌아갑니다.
    로그 눈금과 자동 눈금 플래그, 차트 유형별 설정(렌코 박스 등)은 차트의 상태이므로 보관하지 않습니다.
    페이지의 위젯마다 각자의 <code>key</code>를 주세요. 그리드는 각 차트에 하나씩 알아서 줍니다.
    누가 바꿨는지는 구분하지 않습니다. 여러분이 <code>setSettings</code>로 정한 값(예: <code>onReady</code> 안에서)과
    연 레이아웃이 가져온 설정도 사용자의 선택으로 보관되며, 코드가 더 이상 정하지 않아도 다음 방문 때
    <code>chartOptions</code>보다 우선합니다. 어떤 설정을 <code>chartOptions</code>의 값으로 되돌리면 보관 대상에서 빠집니다.
    연 공유 링크가 가져온 설정은 다른 사람의 선택이므로 그 방문 동안에만 보이고, 보관되지 않으며,
    <code>onSettingsChange</code> 리스너도 부르지 않습니다(다음 변경 때 함께 알립니다).</li>
  <li><strong>이름 있는 레이아웃</strong>은 시간대와 숫자 형식(보는 사람의 설정), 그리고 가격 축을 끌면 꺼지는
    자동 눈금을 뺀 전부를 저장합니다. 레이아웃 JSON에서는 <code>settings</code> 아래에 있지만, 가격 눈금과 그 뒤집기는
    각자의 필드에, 차트 유형별 설정은 차트의 상태에 들어갑니다. 이 기능 이전에 저장한 레이아웃에는 설정이 없으며,
    열어도 설정은 그대로입니다. 이전 버전의 라이브러리는 새 레이아웃을 설정 없이 열고, 그 자동 저장은 설정 없이 다시 기록합니다.</li>
  <li><strong>공유 링크</strong>는 보낸 사람이 기본값에서 바꾼 설정을 담으며, 시간대, 숫자 형식, 자동 눈금은 담지 않습니다.
    링크에 담긴 차트 유형별 설정은 보낸 사람이 정한 유형과 표시 중인 유형(보낸 사람이 기본값 그대로 두었다면 기본값)에만 적용되고, 보는 사람의 다른 유형 설정은 그대로 남습니다.
    여러분의 <code>features</code>가 처음 상태를 정하는 스위치(범례, 거래량, 봉의 남은 시간, 지표 값 라벨)는
    <code>features</code>가 둔 상태가 기본값이므로, 보낸 사람의 앱이 끈 스위치는 변경으로 보내지지 않습니다.</li>
  <li><strong>꺼진 기능</strong>: 여러분의 <code>features</code>가 범례, 거래량, 봉의 남은 시간, 로그 눈금을 끄면,
    보관된 값, 공유된 값, 연 레이아웃, 정한 값, 적용한 차트 템플릿 그 어느 것도 이를 켜지 못하며,
    설정 대화 상자에도 범례나 거래량의 스위치와 색이 나오지 않습니다.</li>
  <li><strong>종목별 레이아웃</strong>(<code>persistLayouts</code>)과
    <code>chart.saveState()</code>에는 차트 상태의 일부인 차트 유형별 설정만 있고, 다른 설정은 하나도 없습니다.</li>
</ul>

<h3>종목별 레이아웃</h3>
<p>
  이와 별도로, 종목별 지표 구성, 그림, 알림, 차트 유형을
  <code>localStorage</code>에 자동으로 저장할 수 있습니다.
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
  레이아웃은 종목을 전환할 때와 위젯이 소멸될 때 저장되므로, 사용자가
  페이지를 떠나도 잃는 것이 없습니다. 차트 설정 중에는 차트 유형별 설정만
  담으며, 나머지는 <code>persistSettings</code>가 보관합니다.
</p>

<h3>드래그 앤 드롭 데이터 가져오기</h3>
<p>
  CSV 또는 JSON 파일을 차트에 끌어다 놓으면 즉시 불러옵니다. 기본적으로
  활성화되어 있으며 <code>dragDropImport: false</code>로 끌 수 있습니다. 파서는
  일반적인 열 구성(<code>time, open, high, low, close, volume</code>),
  ISO 8601 타임스탬프, 유닉스 초/밀리초를 처리합니다.
</p>
<pre><code>{`// Programmatic use
import { parseOHLCV } from '@tradecanvas/chart'

const { data, rowCount, skipped } = parseOHLCV(csvText)
chart.setData(data)`}</code></pre>

<h3>시간 단위 리샘플링</h3>
<p>
  가장 세밀한 해상도의 시리즈를 <code>widget.setData()</code>로 위젯에 넘기면
  도구 모음의 시간 단위 버튼이 클라이언트에서 집계합니다. 데이터셋 하나로
  모든 해상도를 구동하므로 다시 가져올 필요가 없습니다. 실시간 어댑터가 연결되지
  않았을 때 항상 동작하며, <code>resampleTimeframes: false</code>로 끌 수 있습니다.
  주간 구간은 기본적으로 월요일 기준입니다(일요일 기준은 <code>weekStartsOn: 0</code>).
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
  달력을 고려한 구간 나누기: 분과 시간 단위(1h 이하)는 Unix epoch부터 단위의 배수로 내림합니다.
  일, 주(설정된 주 시작일부터), 월, 분기, 연 단위는 거래소의 자정에 시작하며, 하루를 나누어떨어지게 하는
  시간 단위(2h, 3h, 4h, 6h, 8h, 12h)도 마찬가지입니다. <code>widget.setData</code>에 준 봉의 기준은
  종목의 <code>timeZone</code>(<code>setSymbolInfo</code>), 없으면 시장의 것(<code>setMarket</code>), 그것도 없으면
  UTC입니다. 피드에 없는 단위는 그 피드의 <code>resolveSymbol</code>이 알려 주는 시간대의 자정, 없으면 UTC 자정에
  시작하며, 시장의 시간대로는 옮겨지지 않습니다. 시계가 바뀌는 날은 23시간 또는 25시간입니다. 00:00 UTC로 찍힌 일봉은 그것이 가리키는
  날짜로 읽으므로, UTC 서쪽에서도 월요일은 제 주에 남고 주봉은 00:00 UTC 시각을 유지합니다.
  입력 봉은 절대 변경되지 않습니다.
</p>
<p>
  일봉은 차트가 어떤 시간대로 보여 주든 그 봉이 나타내는 날짜를 보여 줍니다. 00:00 UTC로 찍힌 봉은 UTC 날짜를,
  거래소 자정에 맞춰 만든 봉은 거래소의 날짜를 보여 줍니다(시간 축, 십자선과 그 카드, Alt 클릭으로 고정하는 툴팁, 화면 낭독기가 읽는 봉의 시각에서). 봉을 직접 만들 때는
  <code>timeframeBucketStart(time, timeframe, {'{'} timeZone {'}'})</code>가 어떤 시각이 속한 봉의 시작 시각을 알려 줍니다.
</p>

<h3>관심 종목</h3>
<p>
  도크의 패널 중 하나로, 종목 목록을 담고 종목마다 한 줄로, 열 이름 아래에 현재가, 변동, % 변화를 보여 줍니다(<code>sparkline: true</code>면 변동 대신 스파크라인을 표시하고, <code>HYPERLIQUID:xyz:</code>처럼 종목 앞의 거래소는 마우스를 올리면 보입니다). 목록은 메뉴에서 전환, 생성,
  이름 바꾸기, 삭제하고, 종목은 종목 검색(+)으로 추가하고 삭제하며 드래그나 Alt+↑/↓로 순서를 바꿉니다. 각 행의
  시세는 어댑터의 <code>subscribeQuotes</code>, 직접 만든 시세 소스, 또는 직접 넣은 값에서 가져옵니다.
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
  <code>watchlist: true</code>는 예전처럼 <code>symbols</code> 목록 하나를 보여 주고, <code>setWatchlistEntry</code>로
  여전히 행의 가격, 변동, 스파크라인을 넣을 수 있습니다.
</p>

<h3>종목 정보</h3>
<p>
  도크의 패널 중 하나로, 종목 옆의 ⓘ, 레일, 또는 명령 팔레트에서 엽니다. 종목의 이름, 현재가와 변동, 다음 개장이나 마감까지
  카운트다운하는 시장 상태, 당일 시가, 범위, 거래량, 전일 종가, 매수호가와 매도호가, 호가 단위, 통화, 시간대와
  거래 시간, 뉴스를 보여 줍니다. 시장이 닫혀 있으면 상태 표시줄에도 표시됩니다.
</p>
<pre><code>{`new ChartWidget(host, {
  symbol: 'AAPL',
  news: (symbol, limit) => api.headlines(symbol, limit),   // or the adapter's fetchNews
})
widget.toggleSymbolInfo(true)`}</code></pre>
<p>
  뉴스 제목은 게시된 시각의 봉에 마크로 차트에도 표시됩니다
  (<code>newsMarks: false</code>로 끔). 트레이딩 페이지의 <em>마크</em>를 참고하세요.
</p>

<h3>탐색, 실행 취소, 방향</h3>
<p>
  차트 위의 버튼 — 축소와 확대, 이전과 이후로 스크롤(누르고 있으면 계속 이동), 재설정 — 은 마우스가 데이터를 가리지 않는 플롯 영역 아래쪽 가장자리
  근처에 있을 때나 버튼 하나에 포커스가 있을 때 나타납니다(<code>navigation: false</code>로 뺄 수 있습니다). 설정 변경과 차트 유형 변경은 그림, 지표와 함께
  Ctrl/Cmd+Z로 되돌립니다. 아랍어, 히브리어, 페르시아어, 우르두어에서는 위젯이 좌우 반전됩니다(<code>dir: 'auto'</code>,
  또는 <code>'rtl'</code> / <code>'ltr'</code>). 차트의 시간은 그대로 왼쪽에서 오른쪽으로 흐릅니다.
</p>

<h3>그리기 도구 즐겨찾기</h3>
<p>
  자주 쓰는 그리기 도구를 사이드바 위쪽 띠에 고정합니다.
  도구(그룹 플라이아웃 안이든 띠 안이든)를 마우스 오른쪽 버튼으로 클릭하면 고정하거나
  해제할 수 있으며, 고정한 목록은 localStorage에 저장됩니다. 처음 고정할 도구는
  <code>drawingFavorites</code>로 지정합니다.
</p>
<pre><code>{`new ChartWidget(host, {
  drawingFavorites: ['trendLine', 'horizontalLine', 'fibRetracement', 'rectangle'],
})`}</code></pre>
<p>
  사이드바의 별 버튼은 고정한 도구를 차트 위에 떠 있는 <strong>즐겨찾기 도구 모음</strong>으로 보여 줍니다. 손잡이를 끌어
  차트의 원하는 곳에 두고, 도구를 눌러 고르고, 오른쪽 클릭으로 고정을 풉니다. 표시 여부와 놓인 위치는 이 브라우저에 저장되며
  한 페이지의 위젯이 함께 쓰는 설정입니다. 도구 모음이 보이는 동안 사이드바의 고정 도구 줄은 비켜나고, 스위치가 꺼져 있으면
  고정한 도구는 줄에 남습니다. 처음에는 차트 위쪽 가운데에 나타납니다. <code>{`features: { favoritesBar: false }`}</code>는 도구 모음과 그 버튼을 뺍니다.
</p>

<h3>그리기 스타일 및 템플릿</h3>
<p>
  그리기 사이드바의 팔레트 버튼을 누르면 스타일 팝오버가 열립니다. 다음 그림(및
  선택된 그림)의 색상, 선 두께, 선 스타일을 고르고, 이름을 붙인
  <strong>템플릿</strong>으로 localStorage에 저장해 클릭 한 번으로 다시 쓸 수
  있습니다. 코드로는 다음과 같습니다.
</p>
<pre><code>{`chart.setDrawingStyle({ color: '#e8505b', lineWidth: 2, lineStyle: 'dashed' })
chart.getDrawingStyle()
chart.setSelectedDrawingStyle({ color: '#1fa874' })  // restyle the selected drawing`}</code></pre>

<h3>개체 트리</h3>
<p>
  레일의 레이어 버튼(레일이 없으면 도구 모음의 버튼)을 누르면 모든 활성 지표(칩과 같은 이름, 예: EMA 20, Compare ETHUSDT)와 그림을 나열하는 개체 트리가
  도크에 열립니다. 지표는 삭제할 수 있고, 그림은 항목마다
  표시 / 숨기기, 잠금 / 잠금 해제, 설정, 삭제를 할 수 있고, 그룹은 소속된 그림과
  함께 그 아래에 나열됩니다. 기본적으로 활성화되어 있으며
  <code>objectTree: false</code>로 끌 수 있습니다. 그림 관련 컨트롤은 다음 API에 대응합니다.
</p>
<pre><code>{`chart.getDrawings()                 // DrawingState[] (id, type, visible, locked, intervals)
chart.setDrawingVisible(id, false)  // hide a single drawing
chart.isDrawingShown(id)            // 숨겨지지 않았고, 이 시간 단위에서 표시됨
chart.setDrawingLocked(id, true)    // lock it from edits
chart.removeDrawing(id)
chart.groupDrawings(ids, 'Weekly levels')  // 함께 숨기고, 잠그고, 선택됨
chart.renameDrawingGroup(groupId, 'Old highs')
chart.getActiveIndicators()         // active indicator instances
chart.updateIndicator(instanceId, { period: 50 })  // re-tune params live
chart.removeIndicator(instanceId)`}</code></pre>
<h3>그림 설정과 메뉴</h3>
<p>
  그림을 더블 클릭하거나 개체 트리의 톱니바퀴 버튼을 누르면 그 그림의 설정이 탭으로 나뉘어 열립니다.
  탭은 스타일(선, 선 끝, 채우기, 그리고 피보나치 레벨, 연장, 라벨 같은 도구 고유의 설정), 글을 쓰는 도구의
  텍스트, 좌표(차트 시간대 기준의 각 점), 표시(그림이 보이는 시간 단위)이고, 아래쪽에 템플릿 메뉴, 취소,
  확인이 있습니다. 그림을 오른쪽 클릭하면 메뉴가 열리며, 설정, 선에 거는 알림, 순서,
  그룹, 잠금, 숨기기, 복제, 삭제를 고를 수 있습니다. 사이드바에는 지우개, 확대 도구,
  그리고 메뉴에서 약함이나 강함을 고르는 자석도 있습니다. 바탕이 되는 API는
  <a href={href('/docs/drawing-tools')}>그리기 도구</a>를 참고하세요.
</p>

<p>
  각 지표 행의 톱니바퀴 버튼을 누르면 <strong>설정 대화상자</strong>가 열립니다.
  이 대화상자는 지표의 파라미터(숫자, 토글, 색상)를 자동으로 읽어 오고, 변경 사항을
  <code>updateIndicator</code>로 즉시 적용합니다. 기간이나 색상을 바꾸려고
  지표를 지웠다가 다시 추가할 필요가 없습니다.
</p>
<p>
  개체 트리의 <strong>비교</strong> 섹션에는 비교 대화상자처럼 모든 비교가 나열됩니다. 종목마다
  비교 방식(변동률, 별도 눈금, 별도 보조 차트, 스프레드, 비율, 상관관계)과 비교를 없애는 버튼이 붙습니다.
  실시간 어댑터가 있으면 이 섹션의 + 버튼이 비교 대화상자를 엽니다. 어떤 방식이든 위젯은 비교를 추가하기 전에
  <code>adapter.fetchHistory</code>로 다른 종목의 봉을 가져오고, 봉이 오지 않으면(가져오기 실패, 또는 이 시간 단위에
  봉이 없음) 아무것도 추가하지 않고 토스트로 이유를 알립니다. 저장된 상태에서 돌아온 비교는 봉을 불러오지 못해도
  차트에 남아 있다가, 봉이 있는 시간 단위에서 채워집니다. 비교 종목은
  시간 단위가 바뀌면 자동으로 다시 가져옵니다. 코드로는 다음과 같습니다.
</p>
<pre><code>{`widget.addCompareSymbol('ETHUSDT')   // fetches + overlays (needs an adapter)
await widget.addCompareSymbol('ETHUSDT', 'scale')  // its bars first; nothing added if they don't come

// or drive the chart directly with your own data
chart.addCompareSymbol('ETHUSDT', 'ETH', ethBars, '#627eea')
chart.setCompareMode('percent')      // 'percent' | 'absolute'
chart.setScaleMode('percentage')     // each line's change, read on the axis
chart.removeCompareSymbol('ETHUSDT')`}</code></pre>

<h3>가격 알림</h3>
<p>
  알림은 가격 수준뿐 아니라 한 선을 다른 선과 비교할 수 있고(가격이 이동평균선을 교차, MACD가
  시그널선을 교차), 일정 봉 수(2~500) 안에 일정 퍼센트 움직이면 발생하게 하거나, 마감된 봉만 보게
  하거나(되돌아오는 꼬리에는 발생하지 않음), 만료되게 할 수 있습니다. 위젯의 알림 패널에서 이 모두를
  설정할 수 있고, 코드에서는 <code>addAlert</code>의 마지막 인수로 지정합니다. 알림은
  <code>setCurrentPrice</code>에서 오든 연결된 피드에서 오든 가격이 들어올 때마다, 감시하는 선과 함께
  검사됩니다.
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
  도구 모음의 종 아이콘을 누르면 가격 알림을 추가, 조회, 삭제하는 플로팅 패널이
  열리며, 알림이 발생하면 토스트가 표시됩니다. 알림 선은
  <strong>드래그</strong>할 수도 있어서, 차트에서 잡고 밀어 가격을 바꿀 수 있습니다
  (알림을 옮기면 다시 활성화됩니다). 기본적으로 활성화되어 있으며
  <code>alerts: false</code>로 끌 수 있습니다. 코드에서는
  <code>Chart</code> API와 타입이 지정된 알림 이벤트로 제어합니다.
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
  알림이 발생할 때 소리 및/또는 데스크톱 알림을 받도록 선택할 수 있습니다(둘 다
  기본값은 꺼짐). <code>sound: true</code>는 내장 비프음을 재생하며, URL을 넘기면
  사용자 지정 소리를 사용합니다. <code>desktop: true</code>는 Notification API를 사용하며
  처음 사용할 때 권한을 요청합니다.
</p>
<pre><code>{`new ChartWidget(host, {
  alertNotifications: { sound: true, desktop: true },
})`}</code></pre>

<h3>기능 스위치</h3>
<p>스위치 139개가 있고, 끄기 전까지 모두 켜져 있습니다. 점이 없는 이름은 기능 전체로 나타나는 모든 곳에서 꺼지고, 점이 있는 이름은 한 자리입니다. 위젯이 실행 중일 때도 바꿀 수 있습니다. 전체 목록과 그에 해당하는 예전 옵션은 <a href={href('/docs/customization')}>커스터마이징</a>에 있습니다.</p>
<pre><code>{`new ChartWidget(host, { features: { 'toolbar.replay': false, 'sidebar.patterns': false, hotkeys: false } })   // 버튼 하나, 그리기 도구 묶음 하나, 모든 단축키

widget.setFeatures({ sidebar: false, statusBar: false })
widget.isFeatureOn('sidebar')    // false
widget.getFeatures()             // 모든 스위치의 켜짐/꺼짐`}</code></pre>

<h3>직접 추가하는 버튼과 메뉴 항목</h3>
<p>
  도구 모음에 버튼(내장 아이콘 또는 직접 만든 요소, 텍스트, 스위치)을, 차트의 오른쪽 클릭 메뉴에
  항목을 추가합니다. 추가한 버튼과 항목은 위젯 기본 항목 뒤에 놓입니다.
</p>
<pre><code>{`const news = widget.addToolbarButton({
  id: 'news',
  label: 'News',
  icon: 'bell',            // 또는 <svg> 요소, 혹은 text: 'News'
  side: 'right',           // 'left'는 차트 컨트롤 옆에 놓임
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
<p>그 밖에 툴바의 메뉴 버튼, 그리기 사이드바의 버튼, 상태 바의 항목, 각 바와 차트 위의 내 자리, 그림이나 지표 메뉴 끝의 항목도 있습니다(<a href={href('/docs/customization#parts')}>커스터마이징</a> 참고):</p>
<pre><code>{`widget.addToolbarDropdown({ id: 'scans', label: 'Scans', icon: 'layers', items: () => [...] })   // 열 때마다 새로 가져옴
widget.addSidebarButton({ id: 'ruler', label: 'Ruler', icon: 'ruler', toggle: true, onClick })
widget.addStatusBarItem({ id: 'latency', text: '12 ms', label: 'Latency' })
widget.getSlot('chart')          // 차트 위의 층
widget.addHotkey({ keys: 'Alt+N', label: 'New note', onPress })   // 직접 만든 단축키, 같은 키의 위젯 단축키를 대신함

new ChartWidget(host, {
  drawingMenuItems: ({ id, type }) => [{ label: 'Share', onSelect: () => share(id) }],
  indicatorMenuItems: ({ instanceId, indicatorId }) => [{ label: 'Explain', onSelect: () => explain(indicatorId) }],
})`}</code></pre>

<h2>ChartWidgetGrid</h2>
<p>
  여러 차트 위젯을 나란히 배치하며, 각 차트는 자신만의 종목, 시간 단위, 지표, 그림을 가집니다.
  위쪽 막대에서 배치를 고르고, 차트를 연동하고, 그리드 전체를 이름 있는 레이아웃으로 저장합니다.
  마지막으로 누른 차트가 활성 차트(테두리 표시)입니다.
</p>
<pre><code>{`import { ChartWidgetGrid } from '@tradecanvas/chart/widget'

const grid = new ChartWidgetGrid(host, {
  layout: '2x2',                                   // '1x2', '2x2', '3x3', '1+2', '1/3'… (전체 목록은 ChartGrid 항목)
  widget: { timeframe: '1h' },                    // 모든 차트에 적용
  adapter: () => new BinanceAdapter(),            // 차트마다 하나: 어댑터 하나는 스트림 하나를 유지
  // 또는 widget: { timeframe: '1h', feed }: DataFeed 하나로 모든 차트에
  cells: [{ symbol: 'BTCUSDT' }, { symbol: 'ETHUSDT' }, { symbol: 'SOLUSDT' }, { symbol: 'BNBUSDT' }],
  sync: { crosshair: true, time: false, symbol: false, interval: false, drawings: false, replay: false },
})

grid.setLayout('1x2')
grid.setSync({ interval: true })   // 나머지 차트를 활성 차트에 맞춤
grid.applyOverrides({ 'grid.vertical.visible': false })   // 모든 차트의 모양, 나중에 추가하는 차트까지
grid.setFeatures({ 'toolbar.replay': false })               // 모든 차트의 스위치, 나중에 추가하는 차트까지
grid.getActiveWidget().getChart()
grid.getLayoutSession()?.saveAs('Majors')

// 차트들을 각자의 칸에 담은 한 장의 이미지: 파일, 인쇄 대화상자, PDF
grid.screenshot('majors', { pixelRatio: 2 })
await grid.copyScreenshot()                             // PNG로 클립보드에
const sheet = await grid.toPdf({ title: 'Majors' })   // 차트 하나일 때처럼 라이트 테마와 두 배의 픽셀로

// 각 차트가 만들어질 때마다 (처음, 그리고 그리드가 커질 때)
new ChartWidgetGrid(host, {
  onChartAdd: (widget, index) => widget.getChart().addIndicator('ema', { period: 21 }),
})`}</code></pre>
<p>
  막대의 카메라 버튼은 같은 일을 메뉴에서 합니다. 차트들을 담은 이미지를 저장하거나, 복사하거나, 인쇄하거나,
  PDF로 저장하며, 파일 이름은 표시 중인 종목에서 따옵니다(셋을 넘으면 <code>charts</code>).
  <code>picture: false</code>는 버튼을 없앱니다. 차트의 <code>screenshot</code> 스위치가 꺼져 있는 동안에도 숨겨지고,
  <code>copyImage</code>가 꺼져 있으면 복사 항목이 없습니다.
</p>
<p>
  십자선 동기화는 포인터 아래의 시간을 모든 차트에 표시하고, 시간 축 동기화는 사용 중인 차트에 맞춰
  나머지 차트를 스크롤하고 확대/축소하며, 그림은 같은 종목을 보여 주는 차트로 복사됩니다(이 동기화를 켜면
  그 차트들의 그림이 하나로 합쳐지며, 사라지는 그림은 없습니다). 리플레이 동기화는 리플레이 중인 차트와
  같은 시간까지 다른 차트도 리플레이합니다(리플레이 스텝보다 긴 봉의 차트에는 그 시간을 포함하는 봉 전체가 표시됩니다).
  그리드가 작아질 때 빠진 차트는 치워 두며
  저장된 레이아웃에도 남고, 그리드가 다시 커지면 이전 모습 그대로 돌아옵니다. 완전히 새로운 차트는 종목과
  시간 단위가 동기화되어 있으면 활성 차트의 종목과 시간 단위로 열립니다.
</p>

<h2>ChartGrid</h2>
<p>헤드리스 차트(도구 모음 없음)로 이루어진 동기화된 다중 차트 레이아웃입니다. 전체 UI가 필요하면 <code>ChartWidgetGrid</code>를 참고하세요.</p>
<pre><code>{`import { ChartGrid } from '@tradecanvas/chart'

const grid = new ChartGrid(host, { layout: '2x2', theme: 'dark' })
// 차트마다 어댑터 하나: 어댑터 하나는 스트림 하나를 유지
await grid.connectAll(() => new BinanceAdapter(), ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT'], '5m')
grid.setLayout('1x2')`}</code></pre>

<p>
  레이아웃은 <code>ChartGrid</code>와 <code>ChartWidgetGrid</code>에서 같습니다.
  일반 그리드는 행 × 열로 이름 붙입니다(<code>'1x2'</code>는 한 행에 두 개): <code>'1x1'</code>, <code>'1x2'</code>, <code>'2x1'</code>, <code>'1x3'</code>, <code>'3x1'</code>, <code>'2x2'</code>, <code>'1x4'</code>, <code>'4x1'</code>, <code>'2x3'</code>, <code>'3x2'</code>, <code>'2x4'</code>, <code>'3x3'</code>.
  나머지는 큰 차트가 하나 있습니다: <code>'1+2'</code>와 <code>'1+3'</code>(왼쪽에 크게, 오른쪽에 두 개 또는 세 개를 세로로),
  <code>'2+1'</code>(왼쪽에 두 개를 세로로, 오른쪽에 크게), <code>'1/2'</code>와 <code>'1/3'</code>(위에 크게, 아래에 두 개 또는 세 개),
  <code>'2/1'</code>(위에 두 개, 아래에 넓게 하나). 큰 차트는 첫 번째 차트이며, <code>'2+1'</code>와 <code>'2/1'</code>에서는 마지막 차트입니다.
  <code>GRID_SHAPES</code>는 각 레이아웃의 <code>cols</code>, <code>rows</code>와, 큰 차트가 있는 레이아웃에서는 각 차트가 차지하는
  <code>areas</code>(<code>[col, row, colSpan, rowSpan]</code>, 차트 순서)를 알려 줍니다.
  <code>ChartWidgetGrid</code>의 바는 사용 중인 레이아웃을 버튼 하나로 보여 주고, 누르면 차트 수별로 한 줄씩 놓인 선택 창이 열립니다.
  <code>layoutChoices</code>로 보여 줄 레이아웃을 줄일 수 있습니다.
</p>
