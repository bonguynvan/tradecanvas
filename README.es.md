<p align="center">
  <a href="https://tradecanvas.dev/es/"><img src=".github/assets/banner.png" alt="TradeCanvas, el motor de gráficos para apps de trading" width="100%"></a>
</p>

<h3 align="center">Gráficos de trading que son tuyos.</h3>

<p align="center">
  <a href="https://www.npmjs.com/package/@tradecanvas/chart"><img src="https://img.shields.io/npm/v/@tradecanvas/chart?style=flat-square&labelColor=0b0e13&color=f2a93b&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@tradecanvas/chart"><img src="https://img.shields.io/npm/dm/@tradecanvas/chart?style=flat-square&labelColor=0b0e13&color=3ccf91" alt="npm downloads"></a>
  <a href="https://github.com/bonguynvan/tradecanvas/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/bonguynvan/tradecanvas/ci.yml?branch=main&style=flat-square&labelColor=0b0e13&label=CI" alt="CI status"></a>
  <a href="https://pkg.pr.new/~/bonguynvan/tradecanvas"><img src="https://pkg.pr.new/badge/bonguynvan/tradecanvas" alt="pkg.pr.new previews"></a>
  <img src="https://img.shields.io/badge/third--party%20deps-0-3ccf91?style=flat-square&labelColor=0b0e13" alt="No third-party dependencies">
  <img src="https://img.shields.io/badge/TypeScript-strict-4c8dff?style=flat-square&labelColor=0b0e13" alt="TypeScript">
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/bonguynvan/tradecanvas?style=flat-square&labelColor=0b0e13&color=a9b0bd" alt="MIT license"></a>
  <a href="https://github.com/bonguynvan/tradecanvas/stargazers"><img src="https://img.shields.io/github/stars/bonguynvan/tradecanvas?style=flat-square&labelColor=0b0e13&color=f2a93b" alt="GitHub stars"></a>
  <a href="https://discord.gg/6Ghjs9wjUk"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&amp;logo=discord&amp;logoColor=white&amp;labelColor=0b0e13" alt="Únete al Discord de TradeCanvas"></a>
  <a href="https://github.com/sponsors/bonguynvan"><img src="https://img.shields.io/github/sponsors/bonguynvan?style=flat-square&labelColor=0b0e13&color=db61a2&label=sponsors&logo=githubsponsors&logoColor=db61a2" alt="GitHub Sponsors"></a>
</p>

<p align="center">
  <b><a href="https://tradecanvas.dev/es/chart/">Demo en vivo</a></b> ·
  <a href="https://tradecanvas.dev/es/docs/getting-started/">Documentación</a> ·
  <a href="https://tradecanvas.dev/es/examples/">Ejemplos</a> ·
  <a href="https://tradecanvas.dev/es/audit/">Auditoría del sistema</a> ·
  <a href="./CHANGELOG.md">Registro de cambios</a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <b>Español</b>
</p>

**TradeCanvas es la librería de gráficos de código abierto para apps de trading** ([tradecanvas.dev](https://tradecanvas.dev/es/)), con licencia MIT. De velas japonesas a Renko, 138 indicadores, 76 herramientas de dibujo, datos en vivo de exchanges y órdenes sobre el gráfico, dibujado con Canvas 2D o WebGL y sin dependencias de terceros. Usa el `ChartWidget` completo o construye tu propia interfaz sobre el `Chart` headless, en TypeScript, React, Vue o Svelte.

Es un motor de gráficos que es tuyo: licencia MIT, se instala desde npm y se sirve con tu app, con tus propios datos y bajo tu propia marca. Sin logo en el gráfico, sin nada que solicitar, sin una plataforma entre tú y tus usuarios. ¿Vienes de la charting library de TradingView o de Lightweight Charts? Conserva tu datafeed: [pasar desde TradingView](https://tradecanvas.dev/es/docs/from-tradingview/).

<p align="center">
  <a href="https://tradecanvas.dev/es/chart/"><img src=".github/assets/clips/hero.webp" alt="ChartWidget sobre un mercado en vivo: EMA 21 y 55, RSI, la cruz y una línea de tendencia dibujada con el ratón" width="100%"></a>
</p>

## Lo más destacado

- **25 tipos de gráfico, 138 indicadores, 76 herramientas de dibujo**, indicadores sobre indicadores, alertas en líneas, deshacer y rehacer.
- **Trading en el gráfico**: posiciones con P&L en vivo, órdenes y stops que arrastras, un bróker simulado o el tuyo.
- **Datos en vivo** de Binance, Bybit, Coinbase, Kraken y Upbit, o tu propio feed en unas veinte líneas.
- **Rápido**: un millón de barras desplazadas a 60 fps con WebGL; un tick en vivo en un microsegundo, más o menos; diez minutos de 30.000 operaciones por segundo sobre un millón de barras sin que crezca la memoria ([prueba](benchmarks/2026-11-03.md)).
- **Un espacio de trabajo**: cuadrículas de gráficos, diseños, repetición de barras, backtesting.
- **Veintidós gráficos más** para las páginas que rodean al gráfico: profundidad, curva de equity, cascada, mapa de calor y mapa de sectores, barras, donut, dispersión, histograma, calendario, matriz de correlación, indicador de aguja, sparkline, el payoff de opciones, curvas (sonrisa de volatilidad, estructura temporal), diagrama de caja, radar, sunburst, áreas apiladas, una superficie 3D que se gira arrastrando (superficie de volatilidad, profundidad en el tiempo), barras 3D y un panel de resultados de backtest.
- **En papel y sin página**: cualquier gráfico como imagen nítida, impreso por separado o guardado como PDF; el gráfico de precios y los gráficos de arriba también se dibujan en Node o en un worker, sin página de navegador.
- **A tu medida**: temas, siete aspectos, 139 interruptores, plugins; 30 idiomas; móviles y apps.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src=".github/assets/clips/trading.webp" alt="Arrastrando el take-profit y el stop-loss de una posición larga; su P&amp;L cambia con el precio">
      <br><b>Órdenes que arrastras</b>: stops, objetivos y límites se mueven con el ratón.
    </td>
    <td width="50%" valign="top">
      <img src=".github/assets/clips/replay.webp" alt="La repetición de barras reproduce un mercado con Bandas de Bollinger">
      <br><b>Repetición de barras</b>: reproduce un mercado y opera sobre él en simulado.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src=".github/assets/clips/grid.webp" alt="Cuatro gráficos en una cuadrícula de dos por dos con intervalos distintos; la cruz los sigue a todos">
      <br><b>Cuadrículas</b>: hasta seis gráficos, enlazados por símbolo, intervalo, cruz o tiempo.
    </td>
    <td width="50%" valign="top">
      <img src=".github/assets/clips/looks.webp" alt="Un gráfico que cambia entre los aspectos Graphite, Terminal, Capsule y Studio, oscuro y claro">
      <br><b>Tu aspecto</b>: Graphite (el predeterminado), Modern, Print (papel y tinta, en la proporción áurea), Studio, Terminal, Capsule, Desk (una ventana de plataforma de escritorio), claro u oscuro, o tus propios tokens.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src=".github/assets/clips/phone.webp" alt="El widget en un móvil: un dedo desplaza el gráfico y dibuja una línea de tendencia" width="46%">
    </td>
    <td width="50%" valign="top">
      <br><b>En el móvil</b>: un dedo desplaza, hace zoom, dibuja y arrastra órdenes, y el widget se reorganiza para una pantalla pequeña. También funciona en un WebView, React Native, Capacitor o Tauri.
    </td>
  </tr>
</table>

## Inicio rápido

```bash
npm install @tradecanvas/chart
```

```typescript
import { ChartWidget } from '@tradecanvas/chart/widget'
import { BinanceAdapter } from '@tradecanvas/chart'

new ChartWidget(document.getElementById('chart')!, {
  symbol: 'BTCUSDT',
  timeframe: '5m',
  theme: 'dark',
  adapter: new BinanceAdapter(), // datos en vivo, sin API key
  trading: true,
})
```

El `Chart` sin interfaz recibe tus propias barras (`chart.setData(bars)`) y te deja la interfaz a ti. Una fuente propia es un `DataFeed` de dos métodos (`getBars`, `subscribeBars`), que se pasa como `feed` donde va un adaptador; un mismo feed sirve a cualquier número de gráficos. Para React, Vue y Svelte, `@tradecanvas/react`, `/vue` y `/svelte` lo envuelven en un componente con las mismas props.

## Herramientas de programación con IA

La skill para agentes de [`skills/tradecanvas`](skills/tradecanvas/SKILL.md) enseña la API a los agentes de programación, con ejemplos cuyos tipos comprueba la CI. En Claude Code:

```text
/plugin marketplace add bonguynvan/tradecanvas
/plugin install tradecanvas@tradecanvas
```

Otros agentes (Cursor, Codex, Copilot y más): `npx skills add bonguynvan/tradecanvas`. Sin skill, [`llms.txt`](https://tradecanvas.dev/llms.txt) y [`llms-full.txt`](https://tradecanvas.dev/llms-full.txt) dan a un asistente la documentación en un solo archivo. ¿Vas a cambiar TradeCanvas con un agente? Las reglas del repositorio están en [AGENTS.md](AGENTS.md).

El servidor MCP `@tradecanvas/mcp` busca indicadores, herramientas de dibujo, opciones, interruptores y claves de estilo en el propio catálogo de la biblioteca, y revisa un objeto de opciones antes de usarlo ([configuración en otros clientes](https://tradecanvas.dev/es/docs/getting-started/#ai)):

```bash
claude mcp add tradecanvas -- npx -y @tradecanvas/mcp
```

En Windows fuera de WSL: `claude mcp add tradecanvas -- cmd /c npx -y @tradecanvas/mcp`. En Git Bash, que ejecuta los comandos `!` de Claude Code en Windows, escribe `//c`: Git Bash convierte `/c` en una ruta.

¿Pasas una app desde la charting library de TradingView o Lightweight Charts? El mismo servidor relaciona sus opciones, featuresets, overrides, studies, dibujos y métodos (`migration_plan`, `migration_lookup`, `convert_widget_options`), y `feedFromJsApi` deja el datafeed como está ([Pasar desde TradingView](https://tradecanvas.dev/es/docs/from-tradingview/)).

Medido, no afirmado: en 24 tareas un agente con la skill terminó todas las ejecuciones (48 de 48, y 47 de 48 sin ella), en 10 turnos frente a 15 y 169k tokens frente a 221k, y fue a leer el código compilado en 1 ejecución de 48 frente a 6 ([la ejecución](evals/baselines/2026-11-13-sonnet.md), sobre 2.1.1; las tareas y lo que revelaron están en [`evals`](evals/README.md)).

## Empieza con una plantilla

Tres proyectos pequeños de Vite + TypeScript para clonar y ejecutar en un minuto, cada uno una plantilla de GitHub con su página en vivo:

- **Terminal cripto**: el widget con datos en vivo de Binance y una lista de seguimiento. [En vivo](https://tradecanvas.dev/starters/crypto/) · [plantilla](https://github.com/bonguynvan/tradecanvas-starter-crypto)
- **Gráfico de acciones**: horario de NYSE, barras diarias de un CSV, o tu propio servidor con `udfFeed`. [En vivo](https://tradecanvas.dev/starters/stocks/) · [plantilla](https://github.com/bonguynvan/tradecanvas-starter-stocks)
- **Workspace**: cuatro gráficos en una cuadrícula 2×2, con cruz, temporalidad y tiempo enlazados y el diseño guardado. [En vivo](https://tradecanvas.dev/starters/workspace/) · [plantilla](https://github.com/bonguynvan/tradecanvas-starter-workspace)

## Documentación

[Primeros pasos](https://tradecanvas.dev/es/docs/getting-started/) · [Desde TradingView](https://tradecanvas.dev/es/docs/from-tradingview/) · [API](https://tradecanvas.dev/es/docs/api/) · [Indicadores](https://tradecanvas.dev/es/docs/indicators/) · [Herramientas de dibujo](https://tradecanvas.dev/es/docs/drawing-tools/) · [Tiempo real](https://tradecanvas.dev/es/docs/realtime/) · [Trading](https://tradecanvas.dev/es/docs/trading/) · [Estilos](https://tradecanvas.dev/es/docs/styling/) · [Frameworks](https://tradecanvas.dev/es/docs/frameworks/) · [Plugins](https://tradecanvas.dev/es/docs/plugins/) · [Móviles y apps](https://tradecanvas.dev/es/docs/embed/#mobile-app) · [Rendimiento](https://tradecanvas.dev/es/docs/performance/)

La documentación está escrita en inglés; la mayoría de las páginas también están en Tiếng Việt, 简体中文, 日本語, 한국어 y Español, y una página aún sin traducir se muestra en inglés. Las mediciones, los límites y cómo se prueba están en la [auditoría del sistema](https://tradecanvas.dev/es/audit/).

## Más

- **Paquetes**: [`@tradecanvas/chart`](https://www.npmjs.com/package/@tradecanvas/chart) (el gráfico y el widget), [`react`](https://www.npmjs.com/package/@tradecanvas/react) · [`vue`](https://www.npmjs.com/package/@tradecanvas/vue) · [`svelte`](https://www.npmjs.com/package/@tradecanvas/svelte), y [`analytics`](https://www.npmjs.com/package/@tradecanvas/analytics) para backtests, [`script`](https://www.npmjs.com/package/@tradecanvas/script) para indicadores escritos barra a barra, y [`mcp`](https://www.npmjs.com/package/@tradecanvas/mcp) para agentes de programación.
- **Versiones preliminares**: cada pull request y cada commit en `main` está en [pkg.pr.new](https://pkg.pr.new/~/bonguynvan/tradecanvas), instalable antes de publicarse.
- **Navegadores**: Chrome 80+, Edge 80+, Firefox 80+, Safari 14+.
- **Licencia**: MIT, una sola licencia para todos, sea un proyecto personal o el producto de una empresa: ningún logo que mostrar, nada que solicitar.
- **Para empresas**: la página [Para empresas](https://tradecanvas.dev/es/business/) responde lo que pregunta una revisión de TI. business@tradecanvas.dev
- **Proyectos relacionados**: [bo-grid](https://github.com/bonguynvan/bo-grid), una cuadrícula de datos rápida en Svelte para la mitad tabular de una mesa de trading.
- **Contribuir**: preguntas en [Discussions](https://github.com/bonguynvan/tradecanvas/discussions), errores en los issues, y [CONTRIBUTING.md](./CONTRIBUTING.md) para pull requests. Problemas de seguridad: [SECURITY.md](./SECURITY.md).
- **Patrocinio**: TradeCanvas es gratuito y se desarrolla en abierto; [GitHub Sponsors](https://github.com/sponsors/bonguynvan) lo mantiene en marcha.

[MIT](./LICENSE)
