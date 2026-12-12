<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Script — Tài liệu TradeCanvas</title>
  <meta name="description" content="Viết indicator theo từng bar với @tradecanvas/script: state được giữ lại, giá trị quá khứ, các phép tính ta dạng streaming, màu, hình vẽ, alert và interval cao hơn, với bar live được chạy lại ở mỗi tick." />
</svelte:head>

<h1>Script</h1>
<p>
  <code>@tradecanvas/script</code> viết một indicator theo cách trader đọc biểu đồ: từng bar một.
  Một script giữ giá trị từ bar này sang bar khác, đọc lại các giá trị quá khứ của nó, chạy các phép tính <code>ta</code>
  nhận từng bar một, và chạy lại bar live ở mỗi tick. Script trở thành một indicator bình thường, nên nó vẽ,
  co giãn thang, lưu và đặt alert như các indicator có sẵn.
</p>
<p class="note">
  Cài cùng với biểu đồ: <code>npm install @tradecanvas/script @tradecanvas/chart</code>. Trước 1.0, API của nó
  vẫn có thể thay đổi giữa các bản minor. Với một indicator tính trên toàn bộ chuỗi dữ liệu một lần, hãy viết
  <a href={href('/docs/plugins')}>plugin</a>.
</p>

<h2>Script đầu tiên</h2>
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
  Các input là thiết lập của indicator: hộp thoại cài đặt của widget hiển thị chúng, và
  <code>addIndicator</code> nhận chúng theo tên.
</p>

<h2>Script chạy thế nào</h2>
<ul>
  <li>
    <strong><code>setup</code> chạy một lần.</strong> Nó khai báo các plot, dấu đánh dấu, vùng tô và level, tạo các phép tính
    <code>ta</code> và state được giữ lại, rồi trả về hàm mà mỗi bar sẽ chạy.
  </li>
  <li>
    <strong>Mỗi phép tính <code>ta</code> giữ state riêng của nó:</strong> hai lần gọi <code>ta.ema(9)</code> là hai
    đường trung bình. Hãy tạo chúng trong <code>setup</code>, đừng bao giờ tạo trên một bar, và đưa dữ liệu vào mỗi phép tính ở mọi bar: một phép tính chỉ được đưa dữ liệu ở vài
    bar thì chỉ lấy trung bình của những bar đó. Giá trị của chúng chính là giá trị của các indicator có sẵn trong biểu đồ.
  </li>
  <li>
    <strong>Các bar đã đóng chạy một lần; bar cuối cùng vẫn live.</strong> Một tick chạy lại bar đó từ state mà
    bar trước để lại, nên một tick chỉ tốn công tính một bar, không phải cả chuỗi. Khi có bar mới, bar live
    chạy thêm một lần như một bar đã đóng, nên nhận dữ liệu live cho cùng kết quả với tải các bar đó.
  </li>
  <li>
    <strong>Giữ giá trị trong <code>state</code>.</strong> Những gì script giữ qua <code>state.var</code>,
    <code>state.array</code> và <code>state.series</code>, cùng các phép tính <code>ta</code>, được khôi phục trước mỗi
    lần một bar chạy lại. Một biến <code>let</code> thường trong <code>setup</code> thì không, nên một bar chạy lại sẽ cộng dồn vào nó hai lần.
  </li>
  <li>
    <strong>Một bar ném lỗi sẽ dừng script tại đó.</strong> <code>meta.errors</code> của output cho biết bar nào
    và vì sao. Một tick trên bar live sẽ chạy lại nó; khi bar đó đã đóng, script vẫn dừng cho đến khi
    các bar được tải lại.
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

<h2>Các hàm ta</h2>
<p>Mỗi hàm được tạo trong <code>setup</code> với các tham số của nó, rồi mỗi bar được đưa vào một giá trị.</p>
<ul>
  <li><strong>Trung bình:</strong> <code>sma</code>, <code>ema</code>, <code>rma</code>, <code>wma</code>, <code>vwma</code> (giá trị, volume), <code>hma</code>, <code>alma(period, offset, sigma)</code>, <code>swma</code> (bốn giá trị, trọng số 1, 2, 2, 1), <code>linreg(period, offset)</code>.</li>
  <li><strong>Trên một cửa sổ:</strong> <code>sum</code>, <code>stdev</code>, <code>variance</code>, <code>dev</code> (khoảng cách trung bình tới giá trị trung bình), <code>median</code>, <code>percentileNearestRank(period, percentage)</code>, <code>percentileLinearInterpolation(period, percentage)</code>, <code>percentrank</code> (tỷ lệ các bar trước bằng hoặc thấp hơn bar này), <code>correlation</code> (hai giá trị), <code>highest</code>, <code>lowest</code>, <code>highestbars</code> và <code>lowestbars</code> (cách bao nhiêu bar tới cực trị, 0 hoặc âm).</li>
  <li><strong>Cộng dồn:</strong> <code>cum</code> (tổng tới hiện tại), <code>change</code>, <code>mom</code>, <code>roc</code>, <code>barssince</code>, <code>valuewhen</code>.</li>
  <li><strong>Oscillator:</strong> <code>rsi</code>, <code>macd</code>, <code>bb</code>, <code>stoch</code> (giá trị, high, low: %K thô), <code>mfi</code> (giá trị, volume).</li>
  <li><strong>Theo bar:</strong> <code>tr</code>, <code>atr</code>, <code>supertrend</code>, <code>sar(start, increment, max)</code>, <code>obv</code> (close, volume).</li>
  <li><strong>Sự kiện:</strong> <code>crossover</code>, <code>crossunder</code>, <code>cross</code>, <code>rising(period)</code> và <code>falling(period)</code> (cao hơn, hoặc thấp hơn, mọi bar trước đó), <code>pivothigh</code>, <code>pivotlow</code>.</li>
</ul>
<p>
  ALMA, <code>linreg</code>, stochastic, MFI, OBV và <code>sar</code> cho ra đúng giá trị của các indicator có sẵn (ALMA, LSMA, Stochastic, MFI, OBV, Parabolic SAR); <code>sar</code> bắt đầu từ bar thứ hai, trend đầu tiên đọc từ hai giá close đầu.
  Một cửa sổ có giá trị thiếu thì không cho kết quả; <code>cum</code> bỏ qua giá trị thiếu.
  <code>bar.live</code> là true trên bar đang chạy, tức bar cuối, bar mà mỗi tick chạy lại, và là false khi bar đó đóng.
</p>
<p>
  Trong <code>setup</code>, <code>chart.timeZone</code> là múi giờ của sàn (<code>'UTC'</code> khi biểu đồ không nêu) và
  <code>chart.interval</code> là interval của biểu đồ (<code>'5m'</code>, null khi chưa biết). Script đọc interval trong
  <code>setup</code> được chạy lại khi interval đổi.
</p>

<h2>Chạy script không cần biểu đồ</h2>
<p>
  <code>ScriptRun</code> chạy một script trên các bar của riêng bạn, trong test, worker hay server. Output của nó chứa
  một typed array cho mỗi plot.
</p>
<pre><code>{`import { ScriptRun } from '@tradecanvas/script'

const run = new ScriptRun(emaCross, { fast: 12 })
run.load(bars)          // every closed bar
run.tick(liveBar)       // the live bar again, as a tick changes it
run.next(newBar)        // the live bar closed, a new one opened
run.output.plots[0].values`}</code></pre>

<h2>Màu, vùng tô và nền</h2>
<ul>
  <li><code>line.set(value, color)</code> cho một bar màu riêng; đoạn đường dẫn tới bar đó sẽ mang màu này.</li>
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code> tô vùng giữa hai plot; <code>.set(color)</code> tô màu đoạn của một bar.</li>
  <li><code>bgcolor()</code> tô nền pane phía sau một bar, nằm dưới các nến và các level.</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code> tô vùng từ đường xuống đến mức 0.</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code> viết chữ cạnh mỗi dấu đánh dấu; <code>shape: 'labelUp'</code> và <code>'labelDown'</code> là các bong bóng chứa chữ đó. <code>.set(true, color)</code> cho dấu đánh dấu của một bar màu riêng. <code>size: 16</code> vẽ mỗi dấu đánh dấu rộng 16 px (2 đến 40), cho đến khi người xem tự đặt kích thước riêng; nếu không có, dấu đánh dấu rộng hết mức các bar cho phép.</li>
  <li><code>barcolor()</code> tô màu nến của một bar, với script vẽ đè lên giá, trên biểu đồ nến hoặc bar OHLC. <code>barcolor({'{'} offset: -2 {'}'})</code> tô bar đứng trước bar đặt màu hai bar (bar nằm sau bar cuối không có nến, nên không được tô), và <code>last: 20</code> chỉ tô những gì 20 bar cuối đặt.</li>
  <li><code>hline(70, {'{'} color: '#ef4444', lineStyle: 'solid', width: 2 {'}'})</code> vẽ một level với màu, kiểu nét và độ dày riêng (1 đến 10 px); nếu không có, nó mờ, nét đứt và dày một pixel.</li>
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

<h2>Nhãn, đường và hộp</h2>
<p>
  <code>drawings()</code> trong <code>setup</code> cho một danh sách để vẽ lên. Trên một bar, <code>label</code>,
  <code>line</code> và <code>box</code> mỗi hàm trả về một handle để sau này <code>set()</code> hoặc <code>remove()</code>.
  Một điểm là <code>{'{'} bar, value {'}'}</code>, trong đó <code>bar</code> là chỉ số của bar. Khi vượt giới hạn của một loại (50 nếu không
  đặt, tối đa 500), hình cũ nhất bị bỏ. Giữ handle qua các bar trong <code>state.var</code> để một tick khôi phục được nó.
</p>
<pre><code>{`setup({ drawings }) {
  const draw = drawings({ maxLabels: 20 })
  return (bar) => {
    if (bar.close > bar.open * 1.02) {
      draw.label({ at: { bar: bar.index, value: bar.high }, text: '+2%' })
    }
  }
}`}</code></pre>

<h2>Alert</h2>
<p>
  <code>alertCondition(title, {'{'} message {'}'})</code> trong <code>setup</code> đặt tên cho một thời điểm, và
  <code>.set(true)</code> đánh dấu các bar thoả điều kiện đó. Form alert của widget liệt kê nó dưới dạng
  <em>name: title</em>, và một alert đặt trên nó sẽ kích hoạt khi điều kiện chuyển thành true.
</p>
<pre><code>{`setup({ alertCondition }) {
  const cross = ta.crossover()
  const fast = ta.ema(9)
  const slow = ta.ema(21)
  const crossed = alertCondition('Fast crosses up', { message: 'EMA 9 crossed above EMA 21' })
  return (bar) => { crossed.set(cross(fast(bar.close), slow(bar.close))) }
}`}</code></pre>
<p>
  <code>alert({'{'} title, frequency {'}'})</code> trong <code>setup</code> là một alert do script tự gửi, mỗi lần
  bằng lời riêng của nó: <code>.send(message)</code> trên một bar. Nó được gửi một lần mỗi bar, ở lần đầu tiên bar đó
  yêu cầu (<code>frequency: 'bar'</code>, nếu không đặt), chỉ khi bar đóng (<code>'close'</code>), hoặc ở mỗi tick
  có yêu cầu (<code>'all'</code>). Các bar đã tải không gửi gì: alert thuộc về một tick, hoặc một bar đến hay đóng
  sau chúng. Run không có biểu đồ báo chúng trong <code>run.alerts</code>: những gì lần <code>tick</code>,
  <code>next</code> hoặc <code>update</code> gần nhất của nó đã gửi, mỗi alert kèm bar, thời gian, thông điệp và tiêu đề của nó.
</p>
<p>
  Trên biểu đồ, mỗi alert được báo bằng event <code>indicatorAlert</code> khi các bar gửi nó đã chạy xong, kể cả từ
  worker, và <code>ChartWidget</code> hiện nó trong một toast (kèm âm thanh alert hoặc thông báo, khi chúng đang
  bật). Biểu đồ không báo alert nào khi tính năng <code>alerts</code> tắt, trong replay, hay trên loại biểu đồ
  có các bar không phải bar của chính thị trường, như Renko. Script được tính lại (theme mới, input khác) không
  gửi hai lần một alert loại một lần mỗi bar cho bar live. Khi nhiều bar đến cùng lúc (sau khi kết nối lại, khi backfill), chỉ hai
  bar cuối báo alert của chúng; một tick mà biểu đồ tính lại script ở đó, chẳng hạn tick đến cùng các bar mới của một
  symbol khác mà script đọc, không gửi gì. Khi nhiều alert được báo cùng lúc, toast hiện alert cuối, và ba alert đầu phát âm thanh hoặc
  gửi thông báo.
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

<h2>Log</h2>
<p>
  <code>log</code> trong <code>setup</code> ghi các dòng cho người đang viết script:
  <code>log.info(message)</code>, <code>log.warning(message)</code> và <code>log.error(message)</code>, trên một bar
  hoặc ngay trong setup. Run giữ các dòng của mỗi bar như lần chạy cuối của bar đó đã ghi: bar live chạy lại ở mỗi
  tick, và những gì nó ghi lúc đó thay cho những gì nó ghi ở tick trước, nên một dòng không xuất hiện mỗi tick một
  lần. Các bar đã tải cũng ghi dòng của chúng, và bar ném lỗi vẫn giữ những gì nó đã ghi trước khi lỗi. Run giữ
  1.000 dòng mới nhất, mỗi dòng bị cắt ở 4.096 ký tự. Không có gì trong số đó được vẽ lên biểu đồ.
</p>
<p>
  Đọc chúng trong <code>run.logs</code>, mỗi dòng là <code>{'{'} bar, time, level, message {'}'}</code>, cũ nhất trước; dòng
  của setup có <code>bar: -1</code> (<code>SETUP_BAR</code>) và không có thời gian. Trên biểu đồ, chúng nằm trong
  output của indicator, bên cạnh các lỗi của nó, <code>meta.logs</code>, kể cả từ worker: đọc chúng khi biểu đồ đã
  vẽ xong, hoặc sau một tick, và hiển thị chúng ở nơi script được viết.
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

<h2>Interval cao hơn</h2>
<p>
  <code>request.security(interval, setup)</code> đọc một interval cao hơn của cùng symbol, dựng từ chính các
  bar của biểu đồ, với ngày được cắt theo giờ của sàn. Mỗi bar đọc giá trị của bar cuối cùng thuộc
  interval cao hơn đã đóng trước bar của nó, giá trị này không bao giờ đổi sau đó. Với
  <code>{'{'} live: true {'}'}</code>, nó đọc giá trị của bar đang hình thành như tại thời điểm bar đó, nên sẽ repaint.
  Cả hai cách đều không đọc bar nào nằm sau bar của chính biểu đồ.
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
  Một interval gồm số lượng và đơn vị: <code>'15m'</code>, <code>'1h'</code>, <code>'4h'</code>, <code>'1d'</code>,
  <code>'1w'</code>, <code>'1M'</code>. Nó phải cao hơn interval các bar của biểu đồ. Hiện chưa đọc được symbol khác.
</p>

<h2>Giới hạn</h2>
<p>
  Run dừng script ở bar vượt quá một trong các giới hạn, và lỗi cho biết giới hạn nào
  (<code>limit: 'loop'</code>, <code>'array'</code> hoặc <code>'time'</code>).
</p>
<ul>
  <li><strong>Số bước lặp.</strong> <code>loop()</code>, gọi một lần mỗi vòng lặp, đếm số bước của một bar; quá một triệu (<code>loopSteps</code>) thì bar đó dừng, nên một vòng lặp không bao giờ kết thúc cũng không làm treo chart.</li>
  <li><strong>Danh sách.</strong> Một <code>state.array</code> chứa tối đa 100.000 số (<code>arraySize</code>). Danh sách thêm một số mỗi bar mà không bao giờ cắt bớt thì cần <code>arraySize</code> lớn hơn trên chart dài hơn, hoặc một <code>shift()</code> để giữ nó ngắn.</li>
  <li><strong>Thời gian.</strong> Khi đặt <code>runMs</code>, một lần <code>load</code>, <code>tick</code> hoặc <code>next</code> chạy quá chừng ấy ms thì dừng ở bar vừa xong.</li>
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
  Run của interval cao hơn giữ cùng giới hạn bước lặp và kích thước danh sách; thời gian của nó tính vào
  thời gian của script. Script bắt lỗi rồi chạy tiếp vẫn bị dừng. Một bar không bao giờ trả về (vòng lặp không có
  <code>loop()</code> bên trong) thì không dừng được trên luồng của chính trang: việc đó cần worker.
</p>

<h2>Trong worker</h2>
<p>
  Script có thể chạy trong worker, để một bar không bao giờ trả về cũng không làm treo trang. Module của worker
  phục vụ các script, còn trang đăng ký từng script qua <code>scriptWorkerIndicator</code>:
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
  Trang gửi các bar một lần, sau đó mỗi tick một bar, và vẽ các điểm worker gửi về; trước câu trả lời đầu
  tiên, chỉ báo không vẽ gì. Worker không trả lời một request trong <code>timeoutMs</code> (5 giây nếu không đặt, tính cả
  lần load bar đầu tiên) thì bị dừng: script gây treo báo lỗi (<code>limit: 'time'</code>) và chỉ load lại khi đổi input
  hoặc đổi bar; các script khác load lại trong worker mới. Chỉ báo bị xoá thì run của nó cũng đi theo, và worker dừng khi
  không còn chạy gì. Setup cũng chạy một lần trên trang, để biết script vẽ những gì.
</p>

<h2>Những gì chưa có</h2>
<ul>
  <li>Symbol khác trong <code>request.security</code>.</li>
  <li>Mã nguồn Pine Script: một trình biên dịch sang các script này đang được lên kế hoạch.</li>
</ul>
