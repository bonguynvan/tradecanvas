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
  <code>setup</code> se ejecuta de nuevo cuando cambia.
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
  <li><code>fill(plotA, plotB, {'{'} color {'}'})</code> sombrea entre dos plots; <code>.set(color)</code> colorea el tramo de una barra.</li>
  <li><code>bgcolor()</code> sombrea el panel detrás de una barra, detrás de las velas y los niveles.</li>
  <li><code>plot(title, {'{'} kind: 'area' {'}'})</code> sombrea el espacio bajo la línea hasta el cero.</li>
  <li><code>shape(title, {'{'} text: 'Buy' {'}'})</code> escribe palabras junto a cada marca; <code>shape: 'labelUp'</code> y <code>'labelDown'</code> son burbujas que las contienen. <code>.set(true, color)</code> da a la marca de una barra su propio color. <code>size: 16</code> dibuja cada marca con 16 px de ancho (de 2 a 40), hasta que el usuario fija un tamaño propio; sin él, una marca es tan ancha como permiten las barras.</li>
  <li><code>barcolor()</code> pinta la vela de una barra, en un script dibujado sobre los precios, en un gráfico de velas o de barras OHLC. <code>barcolor({'{'} offset: -2 {'}'})</code> pinta la barra que está dos barras antes de la que lo dice (una barra posterior a la última no tiene vela, y no se pinta), y <code>last: 20</code> solo lo que dicen las últimas 20 barras.</li>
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

<h2>Etiquetas, líneas y cajas</h2>
<p>
  <code>drawings()</code> en <code>setup</code> da una lista sobre la que dibujar. En una barra, <code>label</code>,
  <code>line</code> y <code>box</code> devuelven cada uno un handle para hacer <code>set()</code> o <code>remove()</code> más tarde.
  Un punto es <code>{'{'} bar, value {'}'}</code>, siendo <code>bar</code> el índice de una barra. Pasado el límite de un tipo (50 salvo
  que se fije, 500 como máximo) se va el más antiguo. Guarda un handle entre barras en <code>state.var</code>, para que un tick lo restaure.
</p>
<pre><code>{`setup({ drawings }) {
  const draw = drawings({ maxLabels: 20 })
  return (bar) => {
    if (bar.close > bar.open * 1.02) {
      draw.label({ at: { bar: bar.index, value: bar.high }, text: '+2%' })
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

<h2>Intervalos superiores</h2>
<p>
  <code>request.security(interval, setup)</code> lee un intervalo superior del mismo símbolo, hecho con las
  barras propias del gráfico, con los días cortados según el reloj de la bolsa. Cada barra lee el valor de la última barra del
  intervalo superior que cerró antes que la suya, que ya no cambia después. Con
  <code>{'{'} live: true {'}'}</code> lee el valor de la barra en formación tal como era en esa barra, lo que redibuja el pasado.
  Ninguno de los dos lee una barra posterior a la del gráfico.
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
  <code>'1w'</code>, <code>'1M'</code>. Debe ser superior a las barras del gráfico. Otros símbolos aún no se leen.
</p>

<h2>Límites</h2>
<p>
  Una ejecución detiene el script en la barra que supera uno de sus límites, y su error dice cuál
  (<code>limit: 'loop'</code>, <code>'array'</code> o <code>'time'</code>).
</p>
<ul>
  <li><strong>Pasos de bucle.</strong> <code>loop()</code>, llamado una vez en cada vuelta de un bucle, cuenta los pasos de una barra; pasado un millón (<code>loopSteps</code>) la barra se detiene, así que un bucle que nunca termina no cuelga el gráfico.</li>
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
  (<code>limit: 'time'</code>) y vuelve a cargarse solo con otras entradas u otras barras; los demás vuelven a cargarse en un
  worker nuevo. La ejecución de un indicador eliminado se va con él, y el worker cuando ya no ejecuta nada. El setup también
  se ejecuta una vez en la página, para saber qué dibuja el script.
</p>

<h2>Lo que aún no está</h2>
<ul>
  <li>Otros símbolos en <code>request.security</code>.</li>
  <li>Código fuente de Pine Script: está previsto un compilador a estos scripts.</li>
</ul>
