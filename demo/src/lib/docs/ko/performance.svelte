<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>성능 — TradeCanvas 문서</title>
  <meta name="description" content="TradeCanvas가 빠른 이유: 2-캔버스 렌더링, 보이는 범위만 처리, 증분 지표 계산, 가벼운 전체 로드, LTTB 다운샘플링 — 벤치마크 수치 포함." />
</svelte:head>

<h1>성능</h1>
<p>
  2-캔버스 Canvas2D 파이프라인은 바뀐 부분만 다시 그리며, 프레임마다 하는 모든 작업은
  불러온 과거 데이터의 양이 아니라 화면에 보이는 것만큼으로 제한됩니다. 아래 수치는
  <code>pnpm bench</code>(단일 코어)와 실제 위젯 프로파일링에서 얻은 것이며,
  <a href={href('/') + '#lab-title'}>Feature Lab</a>에서는 클릭할 때마다 실제 전환 시간을 측정합니다.
</p>

<h2>프레임: 500봉에서 100,000봉까지 일정</h2>
<ul>
  <li><strong>두 개의 캔버스</strong> — 장면 캔버스(격자, 시리즈, 지표, 차트 개체, 축)와 십자선, 범례 등 포인터를 따라가는 요소를 위한 얇은 상단 캔버스로 나뉩니다. 마우스를 올리면 상단 캔버스만 다시 그리며(~0.2 ms), 브라우저는 네 개가 아니라 두 개의 표면만 합성합니다.</li>
  <li><strong>보이는 범위만 렌더링</strong> — 모든 렌더러, 자동 눈금, 지표 가격 범위 계산이 화면에 보이는 봉만 순회합니다.</li>
  <li><strong>프레임별 가비지 없음</strong> — 뷰포트 스냅샷은 변경이 있을 때까지 캐시되며, 숫자와 날짜 포매터는 라벨마다 새로 만들지 않고 재사용합니다.</li>
  <li><strong>자동 크기 가격 축</strong> — 가장 긴 라벨에 축 너비를 맞추는 비용은 ~0.05 ms이며, 너비가 실제로 바뀔 때만 레이아웃을 다시 계산합니다.</li>
</ul>

<h2>실시간 틱: 증분 지표 계산</h2>
<p>
  틱은 형성 중인 봉만 바꾸므로, 자체 <code>update()</code>를 가진 지표는 그 봉만 다시 계산합니다: ATR, Bollinger Bands, Chande Kroll Stop, DEMA, EMA, Envelope, KAMA, MACD, MA Cross, McGinley Dynamic, OBV, RSI, SMA, SMMA, Stochastic, Ulcer Index, Volume Oscillator, VWMA, WMA. 이 밖에 31개가 <code>PointwiseIndicator</code> 위에 만들어져 같은 방식으로 마지막 봉부터 이어서 계산합니다. 또 다른 33개는 각 봉 이전의 정해진 개수의 봉으로 만들어지며(가장 높은 고가, 합계, 단순 또는 가중 평균: Donchian Channel, CCI, Williams %R, Aroon, Hull MA, Know Sure Thing, 이동평균 세트와 리본 등) 틱에서는 시리즈의 끝만 계산합니다: 100,000봉에서 모든 봉을 다시 계산하면 2–35 ms가 걸리던 것이 0.002–0.025 ms입니다. 또 다른 20개는 합계나 평균을 봉에서 다음 봉으로 이어 갑니다(Accumulation/Distribution, Anchored VWAP와 Session VWAP, Keltner Channel, Parabolic SAR, Supertrend, Triple EMA, TRIX, True Strength Index, Volume Delta 등): 각각 마지막 봉 이전의 상태를 그대로 유지했다가 틱에서 그 봉을 다시 계산하며, 값은 마지막 자릿수까지 같습니다. 평활 평균이나 선의 마지막 값들을 이어 가는 또 다른 21개(ADX, Alligator, Connors RSI, Fisher Transform, Guppy, Klinger, Schaff Trend Cycle, Stochastic RSI 등)도 그렇게 하고, Ichimoku Cloud는 시리즈의 끝만 계산합니다: 100,000봉에서 모든 봉을 다시 계산하면 1–40 ms가 걸리던 것이 틱당 0.001–0.005 ms입니다. ZigZag는 마지막 봉 이전의 스윙에서부터 그 봉을 다시 계산하고, Volume Profile은 그 봉을 이전 봉들의 행에 더합니다. 다만 행을 나누는 범위의 양 끝인 최고가나 최저가를 틱이 움직이면 그렇게 하지 않습니다. 다른 지표의 선을 읽는 지표도 이어서 계산합니다. 기억하는 봉이 더 이상 맞지 않으면 전체를 다시 계산합니다. BB + EMA + RSI + MACD 기준:
</p>
<table>
  <thead><tr><th>과거 데이터</th><th>전체 재계산</th><th>증분 <code>update()</code></th></tr></thead>
  <tbody>
    <tr><td>20,000봉</td><td>~5 ms</td><td>~0.0005 ms</td></tr>
    <tr><td>100,000봉</td><td>~27 ms</td><td>~0.001 ms</td></tr>
  </tbody>
</table>
<p>
  사용자 지정 지표도 이 방식을 사용할 수 있습니다 — <a href={href('/docs/plugins')}>플러그인 → 빠른 실시간 업데이트</a>를 참고하세요.
</p>

<h2>종목 또는 시간 단위 전환</h2>
<ul>
  <li><strong>가벼운 전체 로드</strong> — 지표 값은 <code>IndicatorValueMap</code>(배열 기반으로, 타임스탬프를 키로 쓰는 <code>Map</code>보다 만드는 비용이 ~3배 저렴)에 저장되며, <code>setData</code>는 이미 유효한 봉을 복사하지 않고 재사용합니다.</li>
  <li><strong>느릴 때만 로딩 표시</strong> — 이전 차트가 그대로 유지되고, 전환이 200 ms를 넘길 때만 가림막이 나타나므로 일반적인 ~130 ms 네트워크 전환에서는 화면이 깜박이지 않습니다.</li>
  <li><strong>오래된 데이터 없음</strong> — 대체된 과거 데이터 요청은 버리고 이전 소켓은 분리하므로, 항상 마지막 클릭이 반영됩니다.</li>
  <li><strong>로컬 리샘플링</strong> — 정적 데이터는 다시 가져오지 않고 시간 단위를 전환하며, 느린 리샘플링은 메인 스레드가 바빠지기 전에 가림막부터 그립니다.</li>
</ul>

<h2>LTTB 다운샘플링</h2>
<p>
  라인 및 영역 차트는 픽셀보다 봉이 훨씬 많을 때 <strong>Largest-Triangle-Three-Buckets</strong>로
  보이는 범위를 픽셀당 ~2개의 점으로 다운샘플링합니다. 그리는 점은 수십 배 줄어도 선은
  시각적으로 똑같이 유지됩니다. 일반적인 확대 수준에서는 아무 일도 하지 않습니다. 알고리즘은
  직접 사용할 수 있도록 export되어 있습니다.
</p>
<pre><code>{`import { lttbDownsample } from '@tradecanvas/chart'

// indices preserving the shape of a 100k series, reduced to 1600 points
const idx = lttbDownsample(series.length, 1600, (i) => series[i].close)`}</code></pre>
<table>
  <thead><tr><th>보이는 점 수 → 1600</th><th>프레임당 시간</th><th>처리량</th></tr></thead>
  <tbody>
    <tr><td>10,000</td><td>~0.025 ms</td><td>39,600 / s</td></tr>
    <tr><td>100,000</td><td>~0.32 ms</td><td>3,100 / s</td></tr>
    <tr><td>1,000,000</td><td>~2.6 ms</td><td>380 / s</td></tr>
  </tbody>
</table>

<h2>축소했을 때의 지표</h2>
<p>
  봉 하나가 1픽셀보다 좁아지면 지표의 선, 밴드, 히스토그램은 픽셀 열마다 하나의 구간으로 그려집니다. 열의 최저점부터 최고점까지, 앞 열과 이어지고, 폭은 선 두께와 같습니다. 수천 개의 점을 지나는 선과 거의 같아 보이면서도 래스터 작업은 훨씬 적습니다. 200,000개 봉을 축소해 볼린저 밴드, EMA, RSI, MACD를 함께 띄우면 내장 GPU에서 한 프레임이 약 54 ms에서 약 21 ms로 줄었습니다. <code>node scripts/bench-render.mjs</code>로 내 컴퓨터에서도 측정할 수 있습니다.
</p>

<h2>WebGL 렌더러 (미리 보기)</h2>
<p>
  <code>renderer: 'webgl'</code>을 쓰면 플롯 영역과 지표 패널을 WebGL 2로 2D 장면 아래의 캔버스에 그립니다. 그리드, 세션, 캔들, 거래량은 직접 그리고, 지표·비교선·대부분의 차트 유형의 Canvas 2D 그리기는 GPU의 선, 채우기, 사각형으로 기록되어 Canvas 2D처럼 가장자리가 안티앨리어싱됩니다. 호가 깊이 히트맵, 볼륨 프로파일, 마켓 프로파일도 같은 방식으로 기록되어 캔들 아래에 그려집니다. 통계 상자나 TPO 문자를 표시하는 마켓 프로파일은 Canvas 2D로 남습니다. 텍스트, 드로잉, 주문, 축, 크로스헤어는 Canvas 2D로 남고, GPU가 똑같이 그릴 수 없는 것도 Canvas 2D가 그립니다(순서대로 그리므로 겹침 순서는 그대로입니다). 직접 만든 지표 플러그인도 수정 없이 동작합니다. 캔들은 Canvas 2D와 똑같은 디바이스 픽셀에 그려지고, 선과 채우기는 안티앨리어싱된 가장자리의 일부 픽셀만 다릅니다. WebGL 코드는 별도 청크(gzip 약 17 KB)로, 처음 쓸 때 불러옵니다. WebGL 2가 없거나 컨텍스트를 잃으면 차트는 Canvas 2D로 계속 그립니다. 컨텍스트가 돌아오면 WebGL로도 돌아옵니다. Chrome과 Safari는 페이지당 WebGL 컨텍스트를 16개 정도만 유지하고 넘치면 가장 오래된 것을 버리므로, 한 페이지에서 동시에 WebGL로 그리는 차트는 최대 8개입니다(<code>setMaxWebGLCharts</code>). 한도를 넘은 차트는 컨텍스트가 반환될 때까지 Canvas 2D로 그립니다. Chrome, Firefox, WebKit에서 확인했습니다.
</p>
<pre><code>{`const chart = new Chart(el, { renderer: 'webgl' })

chart.on('rendererChange', (e) => console.log(e.payload))
// { renderer: 'webgl', reason?: 'contextRestored' }, or { renderer: 'canvas', reason: 'unsupported' | 'contextLost' | 'limit' }

await chart.setRenderer('canvas')   // resolves to what draws now

setMaxWebGLCharts(4)   // from '@tradecanvas/chart': at most 4 charts on the page draw with WebGL (8 by default)`}</code></pre>
<p>이동 중 프레임 시간, 내장 GPU(Intel UHD, 16.7 ms가 60 fps):</p>
<table>
  <thead><tr><th>차트</th><th>픽셀 비율</th><th>Canvas 2D</th><th>WebGL</th></tr></thead>
  <tbody>
    <tr><td>1600×900, 캔들 500개 + 지표 4개</td><td>2</td><td>27.4 ms</td><td>19.6 ms</td></tr>
    <tr><td>1600×900, 봉 200,000개를 축소 + 지표 4개</td><td>2</td><td>34.5 ms</td><td>20.2 ms</td></tr>
    <tr><td>1600×900, 봉 1,000,000개를 축소 + 지표 4개</td><td>2</td><td>34.5 ms</td><td>16.7 ms</td></tr>
    <tr><td>1600×900, 호가 깊이 히트맵, 스냅샷 240개 × 호가 80단계</td><td>2</td><td>25.5 ms</td><td>16.8 ms</td></tr>
    <tr><td>차트 6개, 각각 캔들 500개와 지표 2개</td><td>2</td><td>23.5 ms</td><td>17.2 ms</td></tr>
    <tr><td>2560×1400, 캔들 2,000개 + 지표 4개</td><td>1</td><td>41.6 ms</td><td>17.7 ms</td></tr>
    <tr><td>2560×1400, 캔들 2,000개 + 지표 4개</td><td>1.5</td><td>70.8 ms</td><td>17.6 ms</td></tr>
    <tr><td>2560×1400, 캔들 2,000개 + 지표 4개</td><td>2</td><td>114.5 ms</td><td>29.1 ms</td></tr>
    <tr><td>2560×1400, 캔들 2,000개</td><td>2</td><td>33.1 ms</td><td>20.9 ms</td></tr>
  </tbody>
</table>
<p>
  위 WebGL 프레임 대부분은 16.7 ms이며, 평균에는 몇몇 긴 프레임이 포함됩니다. 픽셀 비율 2의 2560×1400 차트에서는 이 GPU에서 브라우저가 전체 크기 레이어를 합성하는 데만 약 23 ms가 걸립니다. <code>node scripts/bench-render.mjs --renderer=webgl</code>로 내 컴퓨터에서 측정할 수 있습니다.
</p>
<p>
  봉은 CSS 픽셀의 4분의 1보다 좁아지지 않으므로, “봉 1,000,000개를 축소”해도 픽셀당 약 4개(1600 px 차트에서 약 6,400개)가 보이며, 측정 장면은 나머지 봉을 이동하며 지나갑니다.
</p>

<h2 id="mobile">휴대폰과 앱</h2>
<p>
  휴대폰은 3배 화면, 느린 CPU, 그리고 배터리를 씁니다. 차트는 픽셀 비율 최대 2로 그립니다(<code>maxPixelRatio</code>). 3배보다 픽셀이 56% 적고, 선은 거의 부드러워지지 않습니다. 화면 밖에 있거나 페이지가 숨겨지면 그리기를 멈추고(<code>pauseWhenHidden</code>), WebView에 넣은 앱은 <code>suspend()</code>로 멈출 수 있습니다. 틱이 프레임보다 빨리 오는 실시간 피드에서는 지표를 읽기 전에 프레임마다 한 번만 다시 계산합니다. 페이지나 네트워크가 돌아오면 너무 오래 조용한 스트림은 하트비트를 기다리지 않고 바로 다시 연결하고, 제거된 차트는 캔버스 메모리를 바로 돌려줍니다.
</p>
<pre><code>{`new Chart(host, {
  maxPixelRatio: 2,       // the default; Infinity draws at the screen's own
  pauseWhenHidden: true,  // the default: no frames off screen or on a hidden page
})
chart.suspend()   // your app went to the background (a WebView): stop drawing
chart.resume()    // back: one frame draws what changed`}</code></pre>
<p>휴대폰 화면에서 측정(390 × 844, 3배, CPU 4배 느리게, 내장 GPU), 지표 4개가 있는 차트 하나:</p>
<table>
  <thead><tr><th></th><th>이전</th><th>현재</th></tr></thead>
  <tbody>
    <tr><td>장면 그리기, 봉 300개</td><td>34 ms</td><td>25 ms</td></tr>
    <tr><td>실시간, 프레임당 틱 2개</td><td>18.5 ms</td><td>11–13 ms</td></tr>
    <tr><td>캔버스 메모리</td><td>17.1 MB</td><td>7.6 MB</td></tr>
  </tbody>
</table>
<p>
  터치 화면의 위젯: 입력 칸은 16 px라 포커스될 때 페이지가 확대되지 않고, 시트는 화면 키보드 위에 있으며, 높이는 동적 뷰포트 단위입니다. 직접 측정하려면 <code>node scripts/bench-render.mjs --mobile</code>.
</p>

<h2 id="soak">바쁜 피드에서 10분</h2>
<p>
  계속 켜 두는 라이브 데스크: 1,000,000개의 1초 봉 위의 전체 위젯, WebGL로 그리기, 지표 4개, 손절과 익절이 걸린 포지션, 체결되고 다시 주문되고 옮겨지는 대기 주문, 매수·매도 호가, 호가 히트맵, 그리고 소켓 역할을 하는 워커가 보내는 초당 30,000건의 체결. 모든 체결은 틱으로 차트에 도착합니다. 30초마다 가비지를 수집한 뒤 아직 잡혀 있는 메모리를 읽습니다.
</p>
<table>
  <thead><tr><th>측정 항목</th><th>1분 후</th><th>10분 후</th></tr></thead>
  <tbody>
    <tr><td>수집 후 JS 힙</td><td>418.0 MB</td><td>418.3 MB</td></tr>
    <tr><td>DOM 노드</td><td>1,220</td><td>1,220</td></tr>
    <tr><td>이벤트 리스너</td><td>364</td><td>364</td></tr>
    <tr><td>초당 받은 체결</td><td>30,027</td><td>29,998</td></tr>
    <tr><td>초당 프레임</td><td>56.7</td><td>56.4</td></tr>
    <tr><td>p95 프레임</td><td>18.2 ms</td><td>18.2 ms</td></tr>
    <tr><td>50 ms가 넘는 메인 스레드 작업</td><td>0</td><td>0</td></tr>
  </tbody>
</table>
<p>
  9분 동안 힙은 0.3 MB 늘었습니다. 새 봉 600개와 그 지표 값입니다. 체결을 받는 데는 메인 스레드의 약 1%가 들고, 프레임의 대부분은 그리기입니다. 1.68.0에서는 같은 데스크가 초당 약 29프레임을 그렸고 매초 50 ms 작업이 있었습니다. 시간 축이 매 프레임 모든 봉의 시각을 확인했고, 일 구분선이 새 봉마다 전체 이력을 다시 훑었으며, 히트맵이 매 프레임 스냅숏마다 가격을 정렬했기 때문입니다. Intel UHD 770의 헤드리스 Chrome에서 측정했습니다. 내 컴퓨터에서 실행하려면:
</p>
<pre><code>{`pnpm build
pnpm soak                          # 10 minutes, 30,000 trades/s, 1,000,000 bars, WebGL
pnpm soak --minutes=30 --rate=50000 --renderer=canvas`}</code></pre>

<h2 id="download">페이지가 내려받는 것</h2>
<p>
  <code>new ChartWidget()</code>는 gzip 기준 386 kB(압축 전 1.46 MB)의 JavaScript를 불러오며, 영어 문자열이 포함됩니다. 페이지가 열릴 때는 필요 없는 대화상자(지표 대화상자, 명령 팔레트, 종목 검색, 차트 설정, 지표 설정과 드로잉 설정, 이동, 단축키 표)는 34 kB가 더 있습니다. 이들은 하나가 처음 열릴 때, 또는 위젯이 뜬 뒤 페이지가 한가할 때 중 먼저 오는 때에 불러옵니다. 번들러는 이들을 별도 파일로 나눕니다. 패키지에서 바로 제공한다면 엔트리와 같은 <code>dist</code> 폴더에 있으니 폴더 전체를 복사하세요. <code>pnpm build</code> 뒤에 <code>pnpm size</code>를 실행하면 엔트리마다 이 숫자를 보여 줍니다. 지표 워커(<code>indicatorWorker: 'auto'</code>)는 36 kB가 더 들며, 차트가 처음 작업을 보낼 때 불러오고 <code>'off'</code>에서는 불러오지 않습니다.
</p>

<h2 id="worker">메인 스레드</h2>
<p>
  기본적으로 지표는 메인 스레드에서 계산됩니다. <code>indicatorWorker: 'auto'</code>로 두면 50,000봉 이상인 시리즈의 전체 재계산(<code>setData</code>, 종목이나 주기 변경, 지표 추가, 파라미터 변경 시)은 패키지에 포함된 Web Worker에서 이루어집니다. 그 코드는 처음 필요할 때 불러오는 청크에 인라인으로 들어 있고 Blob URL에서 시작되므로 따로 서빙할 파일이 없으며, 페이지의 모든 차트가 워커 하나를 함께 씁니다. 봉 데이터는 숫자 열로 보내지고 결과도 같은 방식으로 돌아오며, 봉 구간 단위로 조금씩 포인트로 되돌려지므로 그동안에도 페이지는 계속 그리고 입력에 응답합니다. 실시간 틱은 계속 메인 스레드에서 증분 계산됩니다.
</p>
<pre><code>{`new Chart(el, { indicatorWorker: 'auto' })
new ChartWidget(el, { chartOptions: { indicatorWorker: 'auto' } })`}</code></pre>
<p>
  결과가 도착할 때까지 차트는 직전 결과를 계속 그립니다. 종목이나 주기를 바꾼 뒤라면 이전 시리즈의 선을, 방금 추가한 지표라면 아무것도 그리지 않습니다. <code>getIndicatorOutput</code>이나 내보내기로 값을 읽으면 아직 워커에 있는 계산을 먼저 메인 스레드에서 끝내므로 읽은 값이 오래된 경우는 없습니다. 아직 워커에서 계산 중인 선에 걸린 알림은 결과가 도착할 때 확인합니다. <code>getIndicatorOutput(id, {'{'} drawn: true {'}'})</code>는 기다리지 않고 지금 그려진 값을 돌려줍니다. 다른 지표의 선이나 다른 종목을 읽는 지표, 그리고 직접 만든 지표(<code>registerIndicator</code>)는 메인 스레드에서 계산되며, 워커를 쓸 수 없는 환경(서버, jsdom, <code>blob:</code> 워커를 막는 Content Security Policy)에서는 모두 메인 스레드에서 계산됩니다.
</p>
<table>
  <thead><tr><th>setData 후 EMA, RSI, MACD, 볼린저 밴드</th><th>200,000봉, off</th><th>auto</th><th>1,000,000봉, off</th><th>auto</th></tr></thead>
  <tbody>
    <tr><td>호출이 메인 스레드를 붙잡은 시간</td><td>74 ms</td><td>21 ms</td><td>269 ms</td><td>43 ms</td></tr>
    <tr><td>50 ms를 넘는 작업</td><td>1</td><td>0</td><td>1</td><td>0</td></tr>
    <tr><td>프레임 사이 가장 긴 간격</td><td>50 ms</td><td>33 ms</td><td>250 ms</td><td>33 ms</td></tr>
    <tr><td>모든 선이 그려진 시점</td><td>74 ms</td><td>243 ms</td><td>269 ms</td><td>1,025 ms</td></tr>
  </tbody>
</table>
<p>
  워커가 일을 줄여 주지는 않습니다. 결과를 포인트로 되돌리는 데 드는 메인 스레드 시간은 계산하는 시간과 비슷합니다. 대신 그 일을 한 프레임이 감당할 수 있는 조각으로 나누고, 선이 늦게 나타나는 대가를 치릅니다. 그래서 50,000봉부터 사용합니다. 데스크톱의 헤드리스 Chrome, 세 번 실행한 중앙값입니다. <code>pnpm bench</code>는 두 부분을 Node에서 측정합니다(<code>recompute.bench.ts</code>).
</p>
