<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Scripts — Documentación de TradeCanvas</title>
  <meta name="description" content="Escribe indicadores barra a barra con @tradecanvas/script: estado guardado, valores pasados, cálculos ta en streaming, colores, dibujos, alertas e intervalos superiores, con la barra en vivo ejecutada de nuevo en cada tick." />
</svelte:head>

<h1>Scripts</h1>
<p>
  <code>@tradecanvas/script</code> escribe un indicador como un trader lee un gráfico: una barra cada vez.
  Un script guarda valores de una barra a otra, vuelve a leer sus valores pasados, ejecuta cálculos de <code>ta</code> que
  reciben una barra cada vez y ejecuta de nuevo la barra en vivo en cada tick. Se convierte en un indicador corriente, así que
  se dibuja, se escala, se guarda y lanza alertas como los integrados.
</p>
<p class="note">
  Se instala junto al gráfico: <code>npm install @tradecanvas/script @tradecanvas/chart</code>. Antes de la 1.0, su API
  todavía puede cambiar entre versiones menores. Para un indicador calculado sobre toda la serie de una vez, escribe
  <a href={href('/docs/plugins')}>un plugin</a>.
</p>

<h2>Un primer script</h2>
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
  Las entradas son la configuración del indicador: el diálogo de configuración del widget las muestra, y
  <code>addIndicator</code> las recibe por nombre.
</p>

<h2>Cómo se ejecuta un script</h2>
<ul>
  <li>
    <strong><code>setup</code> se ejecuta una vez.</strong> Declara los plots, las marcas, los rellenos y los niveles, crea los
    cálculos de <code>ta</code> y el estado guardado, y devuelve la función que ejecuta cada barra.
  </li>
  <li>
    <strong>Cada cálculo de <code>ta</code> guarda su propio estado:</strong> dos llamadas a <code>ta.ema(9)</code> son dos
    medias. Créalos en <code>setup</code>, nunca en una barra, y aliméntalos en cada barra: un cálculo alimentado solo en algunas
    barras promedia solo esas barras. Sus valores son los de los indicadores integrados del gráfico.
  </li>
  <li>
    <strong>Las barras cerradas se ejecutan una vez; la última barra sigue en vivo.</strong> Un tick la ejecuta de nuevo desde el
    estado que dejó la barra anterior, así que un tick cuesta una barra, no toda la serie. Cuando llega una barra nueva, la barra en
    vivo se ejecuta una vez más como barra cerrada, así que los datos en vivo acaban igual que al cargar las barras.
  </li>
  <li>
    <strong>Guarda los valores en <code>state</code>.</strong> Lo que un script guarda mediante <code>state.var</code>,
    <code>state.array</code> y <code>state.series</code>, y los cálculos de <code>ta</code>, se restaura antes de que
    una barra se ejecute de nuevo. Un <code>let</code> normal en <code>setup</code> no, así que una barra ejecutada de nuevo sumaría dos veces en él.
  </li>
  <li>
    <strong>Una barra que lanza un error detiene el script ahí.</strong> El <code>meta.errors</code> de la salida dice qué
    barra y por qué. Un tick en la barra en vivo la ejecuta de nuevo; una vez que esa barra cierra, el script sigue detenido
    hasta que las barras se cargan de nuevo.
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

<h2>Los cálculos de ta</h2>
<p>Cada uno se crea en <code>setup</code> con sus parámetros y luego recibe un valor en cada barra.</p>
<ul>
  <li><strong>Medias:</strong> <code>sma</code>, <code>ema</code>, <code>rma</code>, <code>wma</code>, <code>vwma</code> (valor, volumen), <code>hma</code>, <code>alma(period, offset, sigma)</code>, <code>swma</code> (cuatro valores, con pesos 1, 2, 2, 1), <code>linreg(period, offset)</code>.</li>
  <li><strong>Sobre una ventana:</strong> <code>sum</code>, <code>stdev</code>, <code>variance</code>, <code>dev</code> (distancia media a la media), <code>median</code>, <code>percentileNearestRank(period, percentage)</code>, <code>percentileLinearInterpolation(period, percentage)</code>, <code>percentrank</code> (la proporción de barras anteriores iguales o por debajo de esta), <code>correlation</code> (dos valores), <code>highest</code>, <code>lowest</code>, <code>highestbars</code> y <code>lowestbars</code> (cuántas barras atrás está el extremo, 0 o menos).</li>
  <li><strong>Acumulados:</strong> <code>cum</code> (el total hasta ahora), <code>change</code>, <code>mom</code>, <code>roc</code>, <code>barssince</code>, <code>valuewhen</code>.</li>
  <li><strong>Osciladores:</strong> <code>rsi</code>, <code>macd</code>, <code>bb</code>, <code>stoch</code> (valor, high, low: el %K en bruto), <code>mfi</code> (valor, volumen).</li>
  <li><strong>De las barras:</strong> <code>tr</code>, <code>atr</code>, <code>supertrend</code>, <code>sar(start, increment, max)</code>, <code>obv</code> (close, volumen).</li>
  <li><strong>Eventos:</strong> <code>crossover</code>, <code>crossunder</code>, <code>cross</code>, <code>rising(period)</code> y <code>falling(period)</code> (por encima, o por debajo, de cada una de las barras anteriores), <code>pivothigh</code>, <code>pivotlow</code>.</li>
</ul>
<p>
  ALMA, <code>linreg</code>, el estocástico, MFI, OBV y <code>sar</code> dan los valores de los indicadores incorporados (ALMA, LSMA, Stochastic, MFI, OBV, Parabolic SAR); <code>sar</code> empieza en la segunda barra y lee su primera tendencia de los dos primeros cierres.
  Una ventana con un valor que falta no da resultado; <code>cum</code> lo salta.
  <code>bar.live</code> es true en la barra en vivo, la última, que cada tick vuelve a ejecutar, y false cuando cierra.
</p>
<p>
  En <code>setup</code>, <code>chart.timeZone</code> es la zona de la bolsa (<code>'UTC'</code> si el gráfico no da ninguna) y
  <code>chart.interval</code> su intervalo (<code>'5m'</code>, null si no se conoce). Un script que lee el intervalo en
  <code>setup</code> se ejecuta de nuevo cuando cambia. <code>chart.symbol</code> es lo que se sabe del símbolo, null si no se
  sabe nada (su <code>symbol</code>, <code>minTick</code>, <code>currency</code>, <code>exchange</code>…), y se lee del mismo
  modo, y <code>chart.dayStart</code> el minuto del día en el que empieza el día de negociación (0 para la medianoche).
  <code>chart.colors</code> son los colores con los que se dibuja el gráfico, <code>{'{'} background, foreground {'}'}</code> de su
  tema (null si no se conocen): un script que lo lee en <code>setup</code> se ejecuta de nuevo con un tema nuevo.
  <code>chart.visibleRange</code> son las horas de la primera y la última barra a la vista, <code>{'{'} from, to {'}'}</code>
  (null si no se conocen): a un script que lo lee en <code>setup</code> se le comunica cuando se añade y un momento
  después de que la vista deje de moverse, y se ejecuta de nuevo entonces, así que un desplazamiento lo ejecuta una vez, cuando termina.
  <code>bar.lastIndex</code> es la posición de la última barra que hay: para las barras cargadas, la última de ellas; para una que
  llegó después, la suya propia, y <code>bar.lastTime</code> su hora. Lo que se dibuja a partir de él se dibuja de otro modo una vez que las barras se
  cargan de nuevo.
</p>

<h2>Ejecutar un script sin gráfico</h2>
<p>
  <code>ScriptRun</code> ejecuta un script sobre barras propias, en un test, un worker o un servidor. Su salida contiene un
  array tipado por plot.
</p>
<pre><code>{`import { ScriptRun } from '@tradecanvas/script'

const run = new ScriptRun(emaCross, { fast: 12 })
run.load(bars)          // every closed bar
run.tick(liveBar)       // the live bar again, as a tick changes it
run.next(newBar)        // the live bar closed, a new one opened
run.output.plots[0].values`}</code></pre>

<h2>Colores, rellenos y fondos</h2>
<ul>
  <li><code>line.set(value, color)</code> da a una barra su propio color; el tramo de la línea hasta esa barra lo toma.</li>
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code> sombrea entre dos plots; <code>.set(color)</code> colorea el tramo de una barra.
    <code>last: 20</code> sombrea solo las últimas veinte barras, y <code>acrossGaps: true</code> sigue a través de las barras
    en las que uno de los plots no tiene valor, en línea recta desde la última barra que tiene ambos hasta la siguiente, en el color de esa barra.</li>
  <li><code>bgcolor()</code> sombrea el panel detrás de una barra, detrás de las velas y los niveles.</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code> sombrea el espacio bajo la línea hasta el cero.</li>
  <li><code>plot(title, {'{'} kind: 'histogram', base: 50 {'}'})</code> hace crecer las columnas desde 50, hacia arriba y hacia abajo, en lugar de desde el cero, y el panel mantiene 50 a la vista; un área con un <code>base</code> se sombrea hasta él.</li>
  <li><code>plot(title, {'{'} kind: 'dots', join: true {'}'})</code> dibuja además una línea que une los puntos, cortada donde una barra no tiene valor.</li>
  <li><code>plot(title, {'{'} trackPrice: true {'}'})</code> dibuja una línea punteada a lo ancho del panel en el último valor del plot, en el color que tiene ahí.</li>
  <li><code>plot(title, {'{'} offset: 26 {'}'})</code> dibuja un plot 26 barras más adelante de las barras en las que se fija, también más allá de la última barra (<code>-26</code>: hacia atrás; 500 como máximo en cada sentido). Su valor en una barra es entonces el que se dibuja ahí. <code>last: 20</code> dibuja solo lo que fijan las últimas 20 barras. <code>shape</code> y <code>bgcolor</code> aceptan los dos.</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code> escribe palabras junto a cada marca; <code>shape: 'labelUp'</code> y <code>'labelDown'</code> son burbujas que las contienen. <code>.set(true, color)</code> da a la marca de una barra su propio color. <code>size: 16</code> dibuja cada marca con 16 px de ancho (de 2 a 40), hasta que el usuario fija un tamaño propio; sin él, una marca es tan ancha como permiten las barras. <code>char: 'B'</code> dibuja ese carácter como cada marca en lugar de la forma, en el color de la marca y con <code>size</code> px de alto (tan alto como las palabras del gráfico si no se indica); sus palabras van más allá de él. Si el usuario elige otra forma, se dibuja la forma.</li>
  <li><code>barcolor()</code> pinta la vela de una barra, en un script dibujado sobre los precios, en un gráfico de velas o de barras OHLC. <code>barcolor({'{'} offset: -2 {'}'})</code> pinta la barra que está dos barras antes de la que lo dice (una barra posterior a la última no tiene vela, y no se pinta), y <code>last: 20</code> solo lo que dicen las últimas 20 barras.</li>
  <li><code>candles(title)</code> dibuja velas propias del script: <code>.set(open, high, low, close, color)</code> en cada barra (Heikin-Ashi en un panel, las velas de un spread). Una barra en la que alguno de los cuatro no es un número no tiene vela. Su panel se ajusta a los máximos y los mínimos, y su valor es el cierre. Acepta <code>offset</code> y <code>last</code> como un plot.</li>
  <li><code>hline(70, {'{'} color: '#ef4444', lineStyle: 'solid', width: 2 {'}'})</code> dibuja un nivel con un color, un trazo y un grosor propios (de 1 a 10 px); sin ellos es tenue, discontinuo y de un píxel de grosor.</li>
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

<h2>Etiquetas, líneas, cajas y tablas</h2>
<p>
  <code>drawings()</code> en <code>setup</code> da una lista sobre la que dibujar. En una barra, <code>label</code>,
  <code>line</code> y <code>box</code> devuelven cada uno un handle para hacer <code>set()</code> o <code>remove()</code> más tarde.
  Un punto es <code>{'{'} bar, value {'}'}</code>, siendo <code>bar</code> el índice de una barra. Pasado el límite de un tipo (50 salvo
  que se fije, 500 como máximo) se va el más antiguo. Guarda un handle entre barras en <code>state.var</code>, para que un tick lo restaure.
</p>
<p>
  <code>polyline({'{'} points, curved, closed, fill {'}'})</code> es una línea que pasa por muchos puntos (10.000 como máximo;
  <code>maxPolylines</code>, 100 como máximo), y
  <code>fill(a, b, {'{'} color {'}'})</code> rellena el espacio entre dos líneas, siguiéndolas.
  <code>all('label')</code> (o <code>'line'</code>, <code>'box'</code>, <code>'polyline'</code>, <code>'lineFill'</code>,
  <code>'table'</code>) lista los handles de las formas de un tipo que aún se guardan, de la más antigua a la más reciente.
  <code>table({'{'} position: 'top-right', columns: 2, rows: 3 {'}'})</code> es una tabla en un lugar del panel:
  <code>cell(column, row, {'{'} text, color, textColor, size, align, columnSpan {'}'})</code> fija una celda (fijada de nuevo,
  conserva lo que no se indica) y <code>clear()</code> las vacía. Una tabla se mantiene apartada de la leyenda, y también una etiqueta
  en el panel de precio: pasa al otro lado de su punto, o a su lado, o debajo de la leyenda.
</p>
<p>
  El texto de una etiqueta y el de una celda se escriben con la tipografía del gráfico salvo que indiquen <code>font: 'monospace'</code>, con la que
  las cifras quedan alineadas de una línea a la siguiente, y en <code>bold</code> o <code>italic</code> cuando lo indican; el de una
  caja, igual, con <code>textFont</code>, <code>textBold</code> y <code>textItalic</code>. Una caja con
  <code>textWrap: true</code> parte su texto en líneas no más anchas que ella, por los espacios (una palabra más ancha que la
  caja, por sus caracteres), y lo vuelve a partir cuando un zoom hace la caja más ancha o más estrecha.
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

<h2>Alertas</h2>
<p>
  <code>alertCondition(title, {'{'} message {'}'})</code> en <code>setup</code> nombra un momento, y
  <code>.set(true)</code> marca las barras en las que se cumple. El formulario de alertas del widget lo lista como
  <em>nombre: título</em>, y una alerta puesta sobre él salta cuando pasa a ser verdadero.
</p>
<pre><code>{`setup({ alertCondition }) {
  const cross = ta.crossover()
  const fast = ta.ema(9)
  const slow = ta.ema(21)
  const crossed = alertCondition('Fast crosses up', { message: 'EMA 9 crossed above EMA 21' })
  return (bar) => { crossed.set(cross(fast(bar.close), slow(bar.close))) }
}`}</code></pre>
<p>
  <code>alert({'{'} title, frequency {'}'})</code> en <code>setup</code> es una alerta que el script envía por sí mismo, cada
  vez con sus propias palabras: <code>.send(message)</code> en una barra. Se envía una vez por barra, la primera vez que la
  barra lo pide (<code>frequency: 'bar'</code>, salvo que se fije otra), solo cuando la barra cierra (<code>'close'</code>), o en
  cada tick que lo pide (<code>'all'</code>). Las barras cargadas no envían ninguna: una alerta es de un tick, o de una barra
  que llegó o cerró, después de ellas. Una ejecución sin gráfico las da en <code>run.alerts</code>: lo que envió su último
  <code>tick</code>, <code>next</code> o <code>update</code>, cada una con su barra, su hora, su mensaje y su título.
</p>
<p>
  En un gráfico, cada una se comunica con el evento <code>indicatorAlert</code> una vez ejecutadas las barras que la enviaron,
  también desde un worker, y <code>ChartWidget</code> la muestra en un aviso (y con su sonido o su notificación de alerta,
  cuando están activados). El gráfico no comunica ninguna con su interruptor <code>alerts</code> apagado, ni en una repetición,
  ni en un tipo de gráfico cuyas barras no son las propias del mercado, como Renko. Un script calculado de nuevo (un tema
  nuevo, otras entradas) no envía dos veces, para la barra en vivo, una alerta de una vez por barra. Cuando llegan muchas barras
  a la vez (las de una reconexión, las de un relleno de historial), solo las dos últimas comunican las suyas; un tick en el que
  el gráfico calcula de nuevo el script, como el que llega con barras nuevas de otro símbolo que el script lee, no envía
  ninguna. De muchas comunicadas a la vez, el aviso muestra la última, y las tres primeras suenan o notifican.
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

<h2>Registros</h2>
<p>
  <code>log</code> en <code>setup</code> escribe líneas para quien está escribiendo el script:
  <code>log.info(message)</code>, <code>log.warning(message)</code> y <code>log.error(message)</code>, en una barra o en
  el propio setup. Una ejecución guarda las líneas de cada barra tal como las escribió la última vez que se ejecutó: la barra
  en vivo se ejecuta de nuevo en cada tick, y lo que escribe entonces ocupa el lugar de lo que escribió en el tick anterior, así
  que una línea no aparece una vez por tick. Las barras cargadas también escriben las suyas, y una barra que lanzó un error
  conserva lo que escribió hasta ese punto. Una ejecución guarda sus últimas 1.000 líneas, cada una cortada a los 4.096
  caracteres. De ellas no se dibuja nada.
</p>
<p>
  Léelas en <code>run.logs</code>, cada una <code>{'{'} bar, time, level, message {'}'}</code>, de la más antigua a la más
  reciente; una línea del setup tiene <code>bar: -1</code> (<code>SETUP_BAR</code>) y no tiene hora. En un gráfico están en
  la salida del indicador junto a sus errores, <code>meta.logs</code>, también desde un worker: léelas cuando el gráfico
  haya dibujado, o después de un tick, y muéstralas donde se escribe el script.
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

<h2>Intervalos superiores y otros símbolos</h2>
<p>
  <code>request.security(interval, setup)</code> lee un intervalo superior del mismo símbolo, hecho con las
  barras propias del gráfico, con los días cortados según el reloj de la bolsa. Cada barra lee el valor de la última barra del
  intervalo superior que cerró antes que la suya, que ya no cambia después; con
  <code>{'{'} atClose: true {'}'}</code> la barra del gráfico que la cierra también la lee, una vez que esa barra ha cerrado. Con
  <code>{'{'} live: true {'}'}</code> lee el valor de la barra en formación tal como era en esa barra, lo que redibuja el pasado.
  Ninguno de los dos lee una barra posterior a la del gráfico. El valor puede ser un número, o una tupla o un objeto; es
  <code>NaN</code> antes del primero.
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
  Un intervalo es una cantidad y una unidad: <code>'15m'</code>, <code>'1h'</code>, <code>'4h'</code>, <code>'1d'</code>,
  <code>'1w'</code>, <code>'1M'</code>. Debe ser superior a las barras del gráfico.
</p>
<p>
  <code>{'{'} symbol: 'ETHUSDT' {'}'}</code> lee otro símbolo: sus barras tal como las da la app, o cortadas en el
  intervalo cuando se nombra uno (<code>null</code> las toma como llegan). Se alinean con las barras del gráfico por hora:
  una barra del gráfico recibe las barras del otro que han terminado para cuando ella termina (una barra de una hora en un gráfico de cinco minutos solo cuando
  la hora ha pasado, así que ninguna barra lee lo que llegó después de ella), y las lee como lee un intervalo superior
  (la última que cerró antes que la suya; con <code>atClose</code>, la que cierra con ella; con
  <code>live</code>, la que está en formación). Una barra del otro termina una de sus propias separaciones después de empezar, y cierra
  con su periodo cuando se nombra un intervalo; un hueco en sus barras lee su última barra antes del hueco, y de dos barras
  con la misma hora cuenta la que se dio después. El valor es <code>NaN</code> en todas las barras
  mientras sus barras no están, y el script se ejecuta de nuevo cuando llegan.
</p>
<pre><code>{`inputs: { other: { default: 'ETHUSDT' } },
setup({ inputs, plot, request }) {
  const other = request.security(null, () => (bar) => bar.close, { symbol: inputs.other, atClose: true })
  const ratio = plot('Ratio')
  return (bar) => { ratio.set(bar.close / other(bar)) }
}`}</code></pre>
<p>
  El gráfico sabe qué símbolos lee un script por su setup, para sus entradas, y pide sus barras a la app
  con <code>symbolSeriesRequest</code>, como hace para las <a href={href('/docs/api#comparing-symbols')}>líneas de comparación</a>; la app las da
  con <code>chart.setSymbolSeries(symbol, bars)</code>, y de nuevo cuando cambian. <code>ChartWidget</code> las obtiene
  de su adaptador de datos en el intervalo del gráfico. Un script lee como mucho otros 40 símbolos. Ejecutado en un worker,
  dice los símbolos que lee una vez que el worker lo ha ejecutado, y las barras van al worker con las del gráfico. El nombre de un
  símbolo viene del script: trátalo como tratas lo que un usuario escribe en una búsqueda de símbolos antes de que entre en una
  petición.
</p>
<p>
  Los símbolos que se nombran mientras el script se ejecuta, no en su setup (una lista escrita en una entrada, recorrida en cada barra), se
  leen con <code>request.bySymbol(interval, setup, options)</code>: da <code>read(bar, symbol)</code>, que
  lee ese símbolo como lo hace <code>request.security</code> con <code>{'{'} symbol {'}'}</code>, cada símbolo ejecutado con
  sus propios cálculos de <code>setup</code>. Un símbolo nombrado por primera vez en una barra posterior se lee desde su propia primera barra, y uno
  que no se nombra en algunas barras sigue leyendo desde donde estaba. El gráfico pide cada símbolo una vez que el script lo ha nombrado
  (<code>run.symbols</code> y <code>plugin.symbolsOf(config)</code> lo listan entonces, con los del setup, 40 como máximo
  en total), y ejecuta de nuevo el script cuando llegan sus barras; uno que ya tiene se lee de inmediato. Un nombre vacío
  lee <code>NaN</code>.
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

<h3 id="lower-intervals">Intervalos inferiores</h3>
<p>
  <code>request.lower(interval, setup, options)</code> lee dentro de cada barra: las barras de un intervalo inferior
  (<code>'1m'</code> en un gráfico de 15 minutos) que empiezan en ella, en orden temporal, cada una dada a los cálculos de <code>setup</code>,
  que las recorren una tras otra en una ejecución propia. Cada barra del gráfico recibe una lista de sus valores: hasta
  quince en ese caso, ninguno para una barra sin barras inferiores dentro, ninguno en todas las barras mientras no hay ninguna. Una barra de
  días o más larga contiene las de su día, su semana o su mes, según el reloj de la bolsa. <code>{'{'} symbol {'}'}</code> lee
  las barras inferiores de otro símbolo. Un intervalo superior al del gráfico es un error; un script lee como mucho 8 intervalos
  inferiores.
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
  Las barras inferiores son de la app, como las de otro símbolo: el gráfico las pide con
  <code>intervalSeriesRequest</code> (<code>{'{'} interval, symbol? {'}'}</code>, sin símbolo para el propio del gráfico) y ejecuta
  de nuevo el script cuando <code>chart.setIntervalSeries(interval, bars, symbol?)</code> las da, y cuando las da
  otra vez. Las del símbolo propio del gráfico se van cuando este muestra otro, y se piden de nuevo.
</p>
<p>
  Las barras inferiores de la barra en vivo llegan con <code>chart.updateIntervalSeries(interval, bars, symbol?)</code>: la barra aún
  en formación con sus últimos valores, y las posteriores a ella, que ocupan el lugar de las barras guardadas desde la hora de la
  primera en adelante. El script ejecuta de nuevo solo la barra en vivo del gráfico, y su ejecución inferior continúa desde la última barra inferior que ejecutó; una
  barra inferior anterior a esa que cambió, o una que cambió o llegó en una barra del gráfico anterior a la barra en vivo, lo ejecuta
  desde el principio. <code>ChartWidget</code> hace las dos cosas desde su adaptador de
  datos: obtiene las barras tan atrás como llegan las barras del gráfico (100.000 como máximo) y luego, mientras la barra en vivo del gráfico
  se mueve, de nuevo las barras inferiores de la barra en vivo, como mucho cada 5 segundos. Un mercado quieto y una repetición no obtienen nada.
</p>
<pre><code>{`chart.on('intervalSeriesRequest', async ({ payload }) => {
  const symbol = payload.symbol ?? chart.getSymbol()
  chart.setIntervalSeries(payload.interval, await adapter.fetchHistory(symbol, payload.interval, 5000), payload.symbol)
})
chart.getRequiredIntervals()   // what to fetch again
// the live bar's minutes, as they form: from the last one given on
chart.updateIntervalSeries('1m', await adapter.fetchHistory(chart.getSymbol(), '1m', 3))`}</code></pre>

<h2>Límites</h2>
<p>
  Una ejecución detiene el script en la barra que supera uno de sus límites, y su error dice cuál
  (<code>limit: 'loop'</code>, <code>'array'</code> o <code>'time'</code>).
</p>
<ul>
  <li><strong>Pasos de bucle.</strong> <code>loop()</code>, llamado una vez en cada vuelta de un bucle, cuenta los pasos de una barra; pasado un millón (<code>loopSteps</code>) la barra se detiene, así que un bucle que nunca termina no cuelga el gráfico. <code>loop(n)</code> cuenta <code>n</code> pasos, para un trabajo hecho de una vez (una lista de <code>n</code> ordenada). Los cálculos de <code>ta</code> que leen una ventana de valores en cada barra (<code>median</code>, <code>highest</code>, <code>pivothigh</code>, <code>correlation</code>…) cuentan los valores que leen.</li>
  <li><strong>Ventanas.</strong> Un cálculo de <code>ta</code> que guarda una ventana de valores (<code>sma</code>, <code>highest</code>, <code>median</code>, <code>valuewhen</code>…) guarda como mucho 5.000 barras, como en Pine; uno más largo lanza un error al crearse, antes de ocupar su memoria. Uno que no guarda ninguna (<code>ema</code>, <code>rma</code>, <code>atr</code>) acepta cualquier longitud.</li>
  <li><strong>Listas.</strong> Un <code>state.array</code> guarda como mucho 100.000 números (<code>arraySize</code>). Una lista que recibe un número en cada barra y nunca se recorta necesita un <code>arraySize</code> mayor en un gráfico más largo, o un <code>shift()</code> para mantenerla corta.</li>
  <li><strong>Tiempo.</strong> Con <code>runMs</code> definido, un <code>load</code>, <code>tick</code> o <code>next</code> que pasa de esos ms se detiene en la barra recién terminada.</li>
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
  La ejecución de un intervalo superior respeta los mismos pasos de bucle y tamaños de lista; su tiempo cuenta en
  el del script. Un script que captura el error y sigue se detiene igualmente. Una barra que nunca vuelve (un bucle sin
  <code>loop()</code> dentro) no se puede detener en el propio hilo de la página: para eso hace falta un worker.
</p>

<h2>En un worker</h2>
<p>
  Un script puede ejecutarse en un worker, para que una barra que nunca vuelve no cuelgue la página. El módulo del
  worker sirve los scripts, y la página registra cada uno con <code>scriptWorkerIndicator</code>:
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
  La página envía las barras una vez y luego una barra por tick, y dibuja los puntos que devuelve el worker; hasta
  la primera respuesta el indicador no dibuja nada. Un worker que no responde a una petición en <code>timeoutMs</code> (5
  segundos si no se define, incluida la primera carga de las barras) se detiene: el script en el que se colgó lo indica
  (<code>limit: 'time'</code>) y vuelve a cargarse solo con otras entradas, o con barras que no continúan aquellas en las que se
  colgó (otro símbolo u otro intervalo), no en cada tick; los demás vuelven a cargarse en un
  worker nuevo. La ejecución de un indicador eliminado se va con él, y el worker cuando ya no ejecuta nada. El setup también
  se ejecuta una vez en la página, para saber qué dibuja el script.
</p>

<h2>Scripts creados a partir de un código fuente</h2>
<p>
  Para un editor, o un lenguaje propio: la página envía solo el código fuente, y el worker crea el script a partir de él
  con el <code>resolve</code> que le das. El setup también se ejecuta allí, así que nada del script se ejecuta en la página,
  cuya Content Security Policy no necesita permitir <code>eval</code>.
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
    <code>scriptFromWorker</code> pregunta al worker qué dibuja el script, y rechaza con un
    <code>ScriptSourceError</code>: su <code>line</code>, y <code>limit: 'time'</code> cuando el worker no
    respondió en <code>timeoutMs</code>.
  </li>
  <li>
    <code>chart.replaceIndicator</code> lo pone en el lugar de la versión dibujada antes
    (<a href={href('/docs/plugins')}>Plugins</a>), que se sigue dibujando hasta que llegan los valores de la nueva.
  </li>
  <li>
    <code>{`scriptFromWorkerNow({ id, source, descriptor, spawn })`}</code> está disponible de inmediato, con el
    <code>descriptor</code> guardado de antes (<code>plugin.descriptor</code>, datos planos): registra con él los scripts
    guardados antes de que se restaure un diseño que los dibuja. Un descriptor que no es el de un script lanza un
    <code>TypeError</code>: pregunta entonces de nuevo a <code>scriptFromWorker</code>, y también cuando el compilador es uno más nuevo.
  </li>
  <li>
    <code>errorAtLine(error, line)</code> dice en qué línea del código fuente se detuvo un error, en
    <code>resolve</code> o en una barra; <code>errors</code> la da como <code>line</code>.
  </li>
  <li>
    Un worker ejecuta código hecho de texto si tu <code>resolve</code> lo hace: sirve el archivo del worker con una política
    propia (<code>default-src 'none'; script-src 'self' 'unsafe-eval'</code>), que además mantiene al script fuera de la
    red. La política hace falta incluso cuando el worker quita <code>fetch</code> y similares de su ámbito:
    <code>import()</code> es sintaxis, que nada en el worker puede quitar, y la política es lo que lo limita a
    tus propios archivos.
  </li>
  <li>
    Un script por worker: <code>spawn</code> arranca un worker nuevo cada vez que se llama. Un worker dado a varios
    scripts dejaría que uno leyera los códigos fuente y las barras enviados para otro.
  </li>
</ul>

<h3>Lo que la página acepta de un worker</h3>
<p>
  La página lee las respuestas de un worker como si las hubiera podido enviar código que ella no escribió. Acepta solo la respuesta a la
  petición más antigua en espera, de esa ejecución. Un campo de otro tipo, un punto de una barra que no se le envió, más dibujos o
  errores de los que guarda una ejecución, o una respuesta que nadie pidió detienen el worker y todas las ejecuciones que hay en él (el error dice por qué),
  y estas vuelven a cargarse solo como lo hace una que se colgó. El texto que pasa de 4.096 caracteres se corta, y un color que no es un color
  (uno con una comilla, dos puntos o <code>url(</code>) se omite, así que nada de lo que dibuja un script hace que la página cargue algo.
</p>

<h2>Lo que aún no está</h2>
<ul>
  <li>Código fuente de Pine Script: está previsto un compilador a estos scripts.</li>
</ul>
