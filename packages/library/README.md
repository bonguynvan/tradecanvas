<p align="center">
  <a href="https://tradecanvas.dev/"><img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/banner.png" alt="TradeCanvas, the chart engine for trading apps" width="100%"></a>
</p>

<h2 align="center">Trading charts you own.</h2>

<p align="center">
  The open-source chart engine for trading apps: candles to footprints, live feeds, orders on the chart and indicators of your own.<br>
  MIT-licensed, zero dependencies, served with your app under your brand.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@tradecanvas/chart"><img src="https://img.shields.io/npm/v/@tradecanvas/chart?style=flat-square&labelColor=0b0e13&color=f2a93b&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@tradecanvas/chart"><img src="https://img.shields.io/npm/dm/@tradecanvas/chart?style=flat-square&labelColor=0b0e13&color=3ccf91" alt="npm downloads"></a>
  <a href="https://github.com/bonguynvan/tradecanvas/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/bonguynvan/tradecanvas/ci.yml?branch=main&style=flat-square&labelColor=0b0e13&label=CI" alt="CI status"></a>
  <img src="https://img.shields.io/badge/third--party%20deps-0-3ccf91?style=flat-square&labelColor=0b0e13" alt="No third-party dependencies">
  <img src="https://img.shields.io/badge/TypeScript-strict-4c8dff?style=flat-square&labelColor=0b0e13" alt="TypeScript">
  <a href="https://github.com/bonguynvan/tradecanvas/blob/main/LICENSE"><img src="https://img.shields.io/github/license/bonguynvan/tradecanvas?style=flat-square&labelColor=0b0e13&color=a9b0bd" alt="MIT license"></a>
  <a href="https://github.com/bonguynvan/tradecanvas/stargazers"><img src="https://img.shields.io/github/stars/bonguynvan/tradecanvas?style=flat-square&labelColor=0b0e13&color=f2a93b" alt="GitHub stars"></a>
  <a href="https://discord.gg/6Ghjs9wjUk"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&amp;logo=discord&amp;logoColor=white&amp;labelColor=0b0e13" alt="Join the TradeCanvas Discord"></a>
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

<p align="center">
  <a href="https://tradecanvas.dev/chart/"><img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/hero.webp" alt="ChartWidget on a live market: EMA 21 and 55 and RSI, the crosshair, and a trend line drawn with the mouse" width="100%"></a>
</p>

<table>
  <tr>
    <td width="25%" valign="top"><b>Yours</b><br>MIT for everyone, a side project or a broker's app. No logo on the chart, nothing to apply for, no platform between you and your users.</td>
    <td width="25%" valign="top"><b>Fast</b><br>A million bars panned at 60 fps with WebGL. A live tick in about a microsecond. Ten minutes of a busy feed with flat memory.</td>
    <td width="25%" valign="top"><b>Complete</b><br>25 chart types, 141 indicators, 76 drawing tools, trading, order flow and a workspace, in one package.</td>
    <td width="25%" valign="top"><b>Agent-ready</b><br>A skill, an MCP server and the docs in one file, so a coding agent writes against the real API, not a guess.</td>
  </tr>
</table>

## Up and running in a minute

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

That is a full trading chart: toolbar, indicators, drawings, alerts and orders on a live market.

Building your own interface? The headless `Chart` takes your bars (`chart.setData(bars)`) and leaves the UI to you. Your own data source is a `DataFeed` of two methods, `getBars` and `subscribeBars`, given as `feed` wherever an adapter goes, and one feed serves any number of charts. For React, Vue and Svelte, `@tradecanvas/react`, `/vue` and `/svelte` wrap it in a component with the same props.

Coming from TradingView's charting library or Lightweight Charts? Keep your datafeed: [moving from TradingView](https://tradecanvas.dev/docs/from-tradingview/).

## What's in the box

| Area | What you get |
|---|---|
| **Chart** | 25 chart types, from candles and Heikin-Ashi to Renko, Kagi, Point & Figure, range bars and footprint. 141 indicators, from moving averages, RSI and VWAP to Squeeze Momentum, WaveTrend, order blocks and volume against the same time on other days, which stack on each other. 76 drawing tools, with alerts on lines. Undo and redo. |
| **Trade** | Positions with live P&L. Orders, stops and brackets you drag. An order ticket, a depth ladder and an account panel. A paper broker, or your own. |
| **Order flow** | Footprint bars of buy and sell volume, a tape of trades, volume delta and volume profile. |
| **Live data** | Binance, Bybit, Coinbase, Kraken and Upbit built in, or your own feed in about twenty lines. |
| **Scripts** | [`@tradecanvas/script`](https://github.com/bonguynvan/tradecanvas/blob/main/packages/script/README.md): indicators written bar by bar, with plots, fills and gradients, candles, marks, alerts and logs, run on the page or in a worker. |
| **Workspace** | Grids of up to sixteen linked charts, watchlists, compared symbols, saved layouts, bar replay and backtests. |
| **Beyond the price chart** | Twenty-two more charts for the pages around it: depth, equity curve, waterfall, heatmap and sector map, donut, calendar, correlation matrix, gauge, options payoff, volatility smile, a 3D surface you turn by dragging, a backtest dashboard and more. |
| **Anywhere** | Any chart as a sharp picture or a PDF. The price chart drawn in Node or a worker, with no page. Fingers on phones, and inside a WebView, React Native, Capacitor or Tauri. |
| **Your look** | Seven looks, light or dark, 128 style keys and 141 feature switches. Plugins. 30 languages. |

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
      <br><b>Grids</b>: up to sixteen charts, linked by symbol, interval, crosshair or time.
    </td>
    <td width="50%" valign="top">
      <img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/looks.webp" alt="One chart switching between the Graphite, Terminal, Capsule and Studio looks, dark and light">
      <br><b>Your look</b>: Graphite (the default), Modern, Print, Studio, Terminal, Capsule and Desk, light or dark, or your own tokens.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/bonguynvan/tradecanvas/main/.github/assets/clips/phone.webp" alt="The widget on a phone: a finger pans the chart and draws a trend line" width="46%">
    </td>
    <td width="50%" valign="top">
      <br><b>On phones</b>: a finger pans, zooms, draws and drags orders, and the widget lays itself out for a small screen.
    </td>
  </tr>
</table>

## Write your own indicator

State kept from bar to bar, `ta` sums that run one bar at a time, and a live bar run again on each tick, so a tick costs one bar:

```ts
import { defineScript, scriptIndicator, ta } from '@tradecanvas/script';

const emaCross = defineScript({
  id: 'emaCross',
  name: 'EMA Cross',
  overlay: true,
  inputs: { fast: { default: 9, kind: 'int', min: 1 }, slow: { default: 21, kind: 'int', min: 1 } },
  setup({ inputs, plot, shape }) {
    const fast = ta.ema(inputs.fast);
    const slow = ta.ema(inputs.slow);
    const up = ta.crossover();
    const fastLine = plot('Fast', { color: '#f5c542' });
    const slowLine = plot('Slow', { color: '#3b82f6' });
    const mark = shape('Cross up', { shape: 'triangleUp', position: 'belowBar', color: '#22c55e' });
    return (bar) => {
      const f = fastLine.set(fast(bar.close));
      const s = slowLine.set(slow(bar.close));
      mark.set(up(f, s));
    };
  },
});

chart.registerIndicator(scriptIndicator(emaCross));
chart.addIndicator('emaCross');
```

`@tradecanvas/script` is versioned apart from the chart, and its API can still change between minor versions before 1.0.

## Measured, not claimed

| What | Result |
|---|---|
| A million bars, panned with WebGL | 60 fps |
| A live tick into the chart | about a microsecond |
| Ten minutes of 30,000 trades a second on a million bars | no memory growth ([soak](https://github.com/bonguynvan/tradecanvas/blob/main/benchmarks/2026-11-03.md)) |
| A live tick of most built-in indicators on 100,000 bars | 0.03 ms at most, where it took up to 40 ms: only the end of the series is computed again ([3.14.0](https://github.com/bonguynvan/tradecanvas/blob/main/CHANGELOG.md)) |
| A hundred watchlist rows, each quoted every frame | 0.6 ms a frame |

How it is tested, the limits and the numbers behind each claim are on the [system audit](https://tradecanvas.dev/audit/).

## Built for coding agents

The agent skill in [`skills/tradecanvas`](https://github.com/bonguynvan/tradecanvas/blob/main/skills/tradecanvas/SKILL.md) teaches coding agents the API, with examples that CI type-checks. In Claude Code:

```text
/plugin marketplace add bonguynvan/tradecanvas
/plugin install tradecanvas@tradecanvas
```

Other agents (Cursor, Codex, Copilot and more): `npx skills add bonguynvan/tradecanvas`. Or ask any agent to set it all up, the package, the skill and the MCP server, asking you the scope first:

```text
Install TradeCanvas for me by reading https://tradecanvas.dev/llms.txt
```

The MCP server `@tradecanvas/mcp` looks up indicators, drawing tools, options, feature switches and style keys in the library's own catalog, and checks an options object before it is used ([set it up in other clients](https://tradecanvas.dev/docs/getting-started/#ai)):

```bash
claude mcp add tradecanvas -- npx -y @tradecanvas/mcp
```

On Windows outside WSL: `claude mcp add tradecanvas -- cmd /c npx -y @tradecanvas/mcp`. In Git Bash, which runs the `!` commands of Claude Code on Windows, write `//c`: Git Bash turns `/c` into a path.

The same server maps the options, featuresets, overrides, studies, drawings and methods of TradingView's charting library and Lightweight Charts (`migration_plan`, `migration_lookup`, `convert_widget_options`), and `feedFromJsApi` keeps the datafeed as it is.

Without a skill, [`llms.txt`](https://tradecanvas.dev/llms.txt) and [`llms-full.txt`](https://tradecanvas.dev/llms-full.txt) give an assistant the docs in one file. Changing TradeCanvas itself with an agent? [AGENTS.md](https://github.com/bonguynvan/tradecanvas/blob/main/AGENTS.md) holds the repo's rules.

Does it help? On 24 tasks an agent with the skill finished every run (48 of 48, and 47 of 48 without it), in 10 turns against 15 and 169k tokens against 221k, and went reading the compiled code in 1 run of 48 against 6 ([the run](https://github.com/bonguynvan/tradecanvas/blob/main/evals/baselines/2026-11-13-sonnet.md), on 2.1.1; the tasks and what they turned up are in [`evals`](https://github.com/bonguynvan/tradecanvas/blob/main/evals/README.md)).

## Start from a template

Three small Vite + TypeScript projects, each a GitHub template with a live page, to clone and run in a minute:

- **Crypto terminal**: the widget on live Binance data, with a watchlist. [Live](https://tradecanvas.dev/starters/crypto/) · [template](https://github.com/bonguynvan/tradecanvas-starter-crypto)
- **Stock chart**: NYSE hours, daily bars from a CSV, or your own server through `udfFeed`. [Live](https://tradecanvas.dev/starters/stocks/) · [template](https://github.com/bonguynvan/tradecanvas-starter-stocks)
- **Workspace**: four charts in a 2×2 grid, the crosshair, interval and time linked, the layout saved. [Live](https://tradecanvas.dev/starters/workspace/) · [template](https://github.com/bonguynvan/tradecanvas-starter-workspace)

## Documentation

[Getting started](https://tradecanvas.dev/docs/getting-started/) · [From TradingView](https://tradecanvas.dev/docs/from-tradingview/) · [API](https://tradecanvas.dev/docs/api/) · [Indicators](https://tradecanvas.dev/docs/indicators/) · [Drawing tools](https://tradecanvas.dev/docs/drawing-tools/) · [Realtime](https://tradecanvas.dev/docs/realtime/) · [Trading](https://tradecanvas.dev/docs/trading/) · [Styling](https://tradecanvas.dev/docs/styling/) · [Frameworks](https://tradecanvas.dev/docs/frameworks/) · [Plugins](https://tradecanvas.dev/docs/plugins/) · [Phones and apps](https://tradecanvas.dev/docs/embed/#mobile-app) · [Performance](https://tradecanvas.dev/docs/performance/) · [From 2.x to 3.x](https://tradecanvas.dev/docs/migration-3/)

The docs are written in English; most pages are also in Tiếng Việt, 简体中文, 日本語, 한국어 and Español, and a page not yet in your language shows in English.

## Packages

| Package | What it is |
|---|---|
| [`@tradecanvas/chart`](https://www.npmjs.com/package/@tradecanvas/chart) | The chart, the widget and the grid |
| [`@tradecanvas/react`](https://www.npmjs.com/package/@tradecanvas/react) · [`vue`](https://www.npmjs.com/package/@tradecanvas/vue) · [`svelte`](https://www.npmjs.com/package/@tradecanvas/svelte) | Components with the same props |
| [`@tradecanvas/script`](https://www.npmjs.com/package/@tradecanvas/script) | Indicators written bar by bar |
| [`@tradecanvas/analytics`](https://www.npmjs.com/package/@tradecanvas/analytics) | Backtests, strategies, risk metrics |
| [`@tradecanvas/mcp`](https://www.npmjs.com/package/@tradecanvas/mcp) | The MCP server for coding agents |

The versions differ by package. `chart`, `core`, `commons`, `analytics` and `mcp` are released together on one version line (3.x). `script` has a line of its own (0.x), and each of its releases depends on the `core` and `commons` of the same release. `react`, `vue` and `svelte` are on 2.0.x, and each of their releases depends on the `chart` of the same release. These dependencies are exact versions, so install the latest of each.

Every pull request and commit on `main` is on [pkg.pr.new](https://pkg.pr.new/~/bonguynvan/tradecanvas), installable before a release. Browsers: Chrome 80+, Edge 80+, Firefox 80+, Safari 14+.

## Contributors

TradeCanvas is maintained by [Bo Nguyen](https://github.com/bonguynvan), with code, tests and docs from:

[@akawahuynh](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3Aakawahuynh), [@Lereste](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3ALereste), [@pranaykhodade1922-dot](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3Apranaykhodade1922-dot), [@blazze-dev](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3Ablazze-dev), [@555241213](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3A555241213), [@sapeya-dev](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3Asapeya-dev), [@Buzzed-Monkey](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3ABuzzed-Monkey), [@shreyanshverma7](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3Ashreyanshverma7), [@MikeFTV](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3AMikeFTV), [@davidcelekli](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3Adavidcelekli), [@0Oqg](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3A0Oqg) and [@Luoqiu1](https://github.com/bonguynvan/tradecanvas/pulls?q=author%3ALuoqiu1).

Want to join them? Start with a [good first issue](https://github.com/bonguynvan/tradecanvas/labels/good%20first%20issue).

## Community

- **Questions** in [Discussions](https://github.com/bonguynvan/tradecanvas/discussions), bugs in the issues, and [CONTRIBUTING.md](https://github.com/bonguynvan/tradecanvas/blob/main/CONTRIBUTING.md) for pull requests. Security issues: [SECURITY.md](https://github.com/bonguynvan/tradecanvas/blob/main/SECURITY.md).
- **For businesses**: the [For businesses](https://tradecanvas.dev/business/) page answers an IT review. business@tradecanvas.dev
- **Related**: [bo-grid](https://github.com/bonguynvan/bo-grid), a fast Svelte data grid for the table half of a trading desk.
- **Sponsor**: TradeCanvas is free and built in the open; [GitHub Sponsors](https://github.com/sponsors/bonguynvan) keeps it going.

[MIT](https://github.com/bonguynvan/tradecanvas/blob/main/LICENSE): one licence for everyone, a personal project or a company's product.
