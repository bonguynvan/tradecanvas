<p align="center">
  <a href="https://tradecanvas.dev/"><img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/banner.png" alt="TradeCanvas, the chart engine for trading apps" width="100%"></a>
</p>

<h3 align="center">Trading charts you own.</h3>

<p align="center">
  <a href="https://www.npmjs.com/package/@tradecanvas/chart"><img src="https://img.shields.io/npm/v/@tradecanvas/chart?style=flat-square&labelColor=0b0e13&color=f2a93b&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@tradecanvas/chart"><img src="https://img.shields.io/npm/dm/@tradecanvas/chart?style=flat-square&labelColor=0b0e13&color=3ccf91" alt="npm downloads"></a>
  <a href="https://github.com/bonguynvan/tradecanvas/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/bonguynvan/tradecanvas/ci.yml?branch=main&style=flat-square&labelColor=0b0e13&label=CI" alt="CI status"></a>
  <a href="https://pkg.pr.new/~/bonguynvan/tradecanvas"><img src="https://pkg.pr.new/badge/bonguynvan/tradecanvas" alt="pkg.pr.new previews"></a>
  <img src="https://img.shields.io/badge/third--party%20deps-0-3ccf91?style=flat-square&labelColor=0b0e13" alt="No third-party dependencies">
  <img src="https://img.shields.io/badge/TypeScript-strict-4c8dff?style=flat-square&labelColor=0b0e13" alt="TypeScript">
  <a href="https://github.com/bonguynvan/tradecanvas/blob/main/LICENSE"><img src="https://img.shields.io/github/license/bonguynvan/tradecanvas?style=flat-square&labelColor=0b0e13&color=a9b0bd" alt="MIT license"></a>
  <a href="https://github.com/bonguynvan/tradecanvas/stargazers"><img src="https://img.shields.io/github/stars/bonguynvan/tradecanvas?style=flat-square&labelColor=0b0e13&color=f2a93b" alt="GitHub stars"></a>
  <a href="https://github.com/sponsors/bonguynvan"><img src="https://img.shields.io/github/sponsors/bonguynvan?style=flat-square&labelColor=0b0e13&color=db61a2&label=sponsors&logo=githubsponsors&logoColor=db61a2" alt="GitHub Sponsors"></a>
</p>

<p align="center">
  <b><a href="https://tradecanvas.dev/chart/">Live demo</a></b> ·
  <a href="https://tradecanvas.dev/docs/getting-started/">Docs</a> ·
  <a href="https://tradecanvas.dev/examples/">Examples</a> ·
  <a href="https://tradecanvas.dev/audit/">System audit</a> ·
  <a href="https://github.com/bonguynvan/tradecanvas/blob/main/CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <b>English</b> · <a href="https://github.com/bonguynvan/tradecanvas/blob/main/README.vi.md">Tiếng Việt</a> · <a href="https://github.com/bonguynvan/tradecanvas/blob/main/README.zh-CN.md">简体中文</a> · <a href="https://github.com/bonguynvan/tradecanvas/blob/main/README.ja.md">日本語</a> · <a href="https://github.com/bonguynvan/tradecanvas/blob/main/README.ko.md">한국어</a> · <a href="https://github.com/bonguynvan/tradecanvas/blob/main/README.es.md">Español</a>
</p>

**TradeCanvas is the open-source chart library for trading apps** ([tradecanvas.dev](https://tradecanvas.dev/)), under the MIT licence. Candlesticks to Renko, 138 indicators, 76 drawing tools, live feeds and orders on the chart, on Canvas 2D or WebGL, with no third-party dependencies. Use the full `ChartWidget`, or build your own interface on the headless `Chart`, in TypeScript, React, Vue or Svelte.

It is a charting engine you own: MIT-licensed, installed from npm and served with your app, fed by your own data, shown under your own brand. No logo on the chart, nothing to apply for, no platform between you and your users. Coming from TradingView's charting library or Lightweight Charts? Keep your datafeed: [moving from TradingView](https://tradecanvas.dev/docs/from-tradingview/).

<p align="center">
  <a href="https://tradecanvas.dev/chart/"><img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/hero.webp" alt="ChartWidget on a live market: EMA 21 and 55 and RSI, the crosshair, and a trend line drawn with the mouse" width="100%"></a>
</p>

## Highlights

- **25 chart types, 138 indicators, 76 drawing tools**, indicators on indicators, alerts on lines, undo and redo.
- **Trading on the chart**: positions with live P&L, orders and stops you drag, a paper broker or your own.
- **Live data** from Binance, Bybit, Coinbase, Kraken and Upbit, or your own feed in about twenty lines.
- **Fast**: a million bars panned at 60 fps with WebGL; a live tick in about a microsecond; ten minutes of 30,000 trades a second on a million bars with no memory growth ([soak](https://github.com/bonguynvan/tradecanvas/blob/main/benchmarks/2026-11-03.md)).
- **A workspace**: grids of charts, layouts, bar replay, backtesting.
- **Twenty-two more charts** for the pages around the chart: depth, equity curve, waterfall, heatmap and sector map, bars, donut, scatter, histogram, calendar, correlation matrix, gauge, sparkline, an options payoff, curves (a volatility smile, a term structure), box plot, radar, sunburst, stacked area, a 3D surface you turn by dragging (a volatility surface, depth over time), 3D bars, and a backtest dashboard.
- **On paper, and with no page**: any chart as a sharp picture, printed on its own or saved as a PDF; the price chart and the charts above also draw in Node or a worker, with no browser page.
- **Yours to shape**: themes, seven looks, 139 switches, plugins; 30 languages; phones and apps.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/trading.webp" alt="Dragging the take-profit and stop-loss of a long position; its P&amp;L updates as the price moves">
      <br><b>Orders you drag</b>: stops, targets and limits move with the mouse.
    </td>
    <td width="50%" valign="top">
      <img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/replay.webp" alt="Bar replay playing a market back with Bollinger Bands">
      <br><b>Bar replay</b>: play a market back, then trade it on paper.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/grid.webp" alt="Four charts in a two-by-two grid on different intervals, the crosshair following across all of them">
      <br><b>Grids</b>: up to six charts, linked by symbol, interval, crosshair or time.
    </td>
    <td width="50%" valign="top">
      <img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/looks.webp" alt="One chart switching between the Graphite, Terminal, Capsule and Studio looks, dark and light">
      <br><b>Your look</b>: Graphite (a trading desk's neutral chrome, the default), Modern (a code editor's window), Print (paper and ink, kept to the golden ratio), Studio, Terminal, Capsule, Desk (a desktop trading window), light or dark, or your own tokens.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/phone.webp" alt="The widget on a phone: a finger pans the chart and draws a trend line" width="46%">
    </td>
    <td width="50%" valign="top">
      <br><b>On phones</b>: a finger pans, zooms, draws and drags orders, and the widget lays itself out for a small screen. It also runs in a WebView, React Native, Capacitor or Tauri.
    </td>
  </tr>
</table>

## Quick start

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
  adapter: new BinanceAdapter(), // live data, no API key
  trading: true,
})
```

The headless `Chart` takes your own bars (`chart.setData(bars)`) and leaves the interface to you. A source of your own is a `DataFeed` of two methods (`getBars`, `subscribeBars`), given as `feed` wherever an adapter goes; one feed serves any number of charts. For React, Vue and Svelte, `@tradecanvas/react`, `/vue` and `/svelte` wrap it in a component with the same props.

## AI coding tools

The agent skill in [`skills/tradecanvas`](https://github.com/bonguynvan/tradecanvas/blob/main/skills/tradecanvas/SKILL.md) teaches coding agents the API, with examples that CI type-checks. In Claude Code:

```text
/plugin marketplace add bonguynvan/tradecanvas
/plugin install tradecanvas@tradecanvas
```

Other agents (Cursor, Codex, Copilot and more): `npx skills add bonguynvan/tradecanvas`. Or ask any agent to set it all up, the package, the skill and the MCP server, asking you the scope first:

```text
Install TradeCanvas for me by reading https://tradecanvas.dev/llms.txt
```

Without a skill, [`llms.txt`](https://tradecanvas.dev/llms.txt) and [`llms-full.txt`](https://tradecanvas.dev/llms-full.txt) give an assistant the docs in one file. Changing TradeCanvas itself with an agent? [AGENTS.md](https://github.com/bonguynvan/tradecanvas/blob/main/AGENTS.md) holds the repo's rules.

The MCP server `@tradecanvas/mcp` looks up indicators, drawing tools, options, feature switches and style keys in the library's own catalog, and checks an options object before it is used ([set it up in other clients](https://tradecanvas.dev/docs/getting-started/#ai)):

```bash
claude mcp add tradecanvas -- npx -y @tradecanvas/mcp
```

On Windows outside WSL: `claude mcp add tradecanvas -- cmd /c npx -y @tradecanvas/mcp`. In Git Bash, which runs the `!` commands of Claude Code on Windows, write `//c`: Git Bash turns `/c` into a path.

Moving an app from TradingView's charting library or Lightweight Charts? The same server maps their options, featuresets, overrides, studies, drawings and methods (`migration_plan`, `migration_lookup`, `convert_widget_options`), and `feedFromJsApi` keeps the datafeed as it is ([Moving from TradingView](https://tradecanvas.dev/docs/from-tradingview/)).

Measured, not claimed: on 24 tasks an agent with the skill finished every run (48 of 48, and 47 of 48 without it), in 10 turns against 15 and 169k tokens against 221k, and went reading the compiled code in 1 run of 48 against 6 ([the run](https://github.com/bonguynvan/tradecanvas/blob/main/evals/baselines/2026-11-13-sonnet.md), on 2.1.1; the tasks and what they turned up are in [`evals`](https://github.com/bonguynvan/tradecanvas/blob/main/evals/README.md)).

## Start from a template

Three small Vite + TypeScript projects to clone and run in a minute, each a GitHub template with a live page:

- **Crypto terminal**: the widget on live Binance data, with a watchlist. [Live](https://tradecanvas.dev/starters/crypto/) · [template](https://github.com/bonguynvan/tradecanvas-starter-crypto)
- **Stock chart**: NYSE hours, daily bars from a CSV, or your own server through `udfFeed`. [Live](https://tradecanvas.dev/starters/stocks/) · [template](https://github.com/bonguynvan/tradecanvas-starter-stocks)
- **Workspace**: four charts in a 2×2 grid, the crosshair, interval and time linked, the layout saved. [Live](https://tradecanvas.dev/starters/workspace/) · [template](https://github.com/bonguynvan/tradecanvas-starter-workspace)

## Documentation

[Getting started](https://tradecanvas.dev/docs/getting-started/) · [From TradingView](https://tradecanvas.dev/docs/from-tradingview/) · [API](https://tradecanvas.dev/docs/api/) · [Indicators](https://tradecanvas.dev/docs/indicators/) · [Drawing tools](https://tradecanvas.dev/docs/drawing-tools/) · [Realtime](https://tradecanvas.dev/docs/realtime/) · [Trading](https://tradecanvas.dev/docs/trading/) · [Styling](https://tradecanvas.dev/docs/styling/) · [Frameworks](https://tradecanvas.dev/docs/frameworks/) · [Plugins](https://tradecanvas.dev/docs/plugins/) · [Phones and apps](https://tradecanvas.dev/docs/embed/#mobile-app) · [Performance](https://tradecanvas.dev/docs/performance/)

The docs are written in English; most pages are also in Tiếng Việt, 简体中文, 日本語, 한국어 and Español, and a page not yet in your language shows in English. Measurements, limits and how it is tested are on the [system audit](https://tradecanvas.dev/audit/).

## More

- **Packages**: [`@tradecanvas/chart`](https://www.npmjs.com/package/@tradecanvas/chart) (the chart and the widget), [`react`](https://www.npmjs.com/package/@tradecanvas/react) · [`vue`](https://www.npmjs.com/package/@tradecanvas/vue) · [`svelte`](https://www.npmjs.com/package/@tradecanvas/svelte), and [`analytics`](https://www.npmjs.com/package/@tradecanvas/analytics) for backtests, [`script`](https://www.npmjs.com/package/@tradecanvas/script) for indicators written bar by bar, and [`mcp`](https://www.npmjs.com/package/@tradecanvas/mcp) for coding agents.
- **Previews**: every pull request and commit on `main` is on [pkg.pr.new](https://pkg.pr.new/~/bonguynvan/tradecanvas), installable before a release.
- **Browsers**: Chrome 80+, Edge 80+, Firefox 80+, Safari 14+.
- **Licence**: MIT, one licence for everyone, a personal project or a company's product: no logo to show, nothing to apply for.
- **For businesses**: the [For businesses](https://tradecanvas.dev/business/) page answers an IT review. business@tradecanvas.dev
- **Related**: [bo-grid](https://github.com/bonguynvan/bo-grid), a fast Svelte data grid for the table half of a trading desk.
- **Contributing**: questions in [Discussions](https://github.com/bonguynvan/tradecanvas/discussions), bugs in the issues, and [CONTRIBUTING.md](https://github.com/bonguynvan/tradecanvas/blob/main/CONTRIBUTING.md) for pull requests. Security issues: [SECURITY.md](https://github.com/bonguynvan/tradecanvas/blob/main/SECURITY.md).
- **Sponsor**: TradeCanvas is free and built in the open; [GitHub Sponsors](https://github.com/sponsors/bonguynvan) keeps it going.

[MIT](https://github.com/bonguynvan/tradecanvas/blob/main/LICENSE)
