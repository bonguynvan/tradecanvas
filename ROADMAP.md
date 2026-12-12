# Roadmap

Where TradeCanvas is, and where it is going. This is a direction, not a
promise of dates: what ships is in the [changelog](./CHANGELOG.md), and what
a release is checked against is in [AGENTS.md](./AGENTS.md).

Last reviewed for 3.13 (December 2026).

## Where it is

The road to 1.0 that this file used to hold is finished, and 2.0 and 3.0
have shipped. What the library has today:

- **The chart**: 25 chart types, 138 indicators, 76 drawing tools, on Canvas
  2D or WebGL, with no third-party dependencies.
- **Trading on the chart**: positions, orders and stops that are dragged, a
  paper account or a broker of your own through `ExecutionAdapter`, bracket
  orders, an order ticket, alerts and a trailing stop.
- **Data**: feeds for Binance, Bybit, Coinbase, Kraken and Upbit, bases for a
  WebSocket or a polled feed of your own, a TradingView datafeed kept as it
  is (`feedFromJsApi`, `udfFeed`), replay, and timeframes built from the ones
  a feed serves.
- **The widget**: `ChartWidget` with its toolbar, panels and dialogs in 30
  languages, seven looks, a touch layout for phones, and grids of charts.
- **Around the chart**: twenty-two finance charts, and the price chart drawn
  with no page, in Node or a worker.
- **Scripts**: `@tradecanvas/script`, indicators written bar by bar, at 0.12.
- **Wrappers** for React, Vue and Svelte.
- **For coding agents**: a skill, an MCP server, the docs in one file, and
  evals that measure what an agent needs to get a task right
  ([the latest run](./evals/baselines/2026-11-13-sonnet.md)).

The contracts frozen at 1.0 (`DataAdapter`, `ExecutionAdapter`, the plugin
SDK, the event names) are recorded in [V1-CONTRACTS.md](./V1-CONTRACTS.md).
The two adapter interfaces read today as they were written there, with
members added since; what 2.0 took away were the names deprecated through
1.x, listed in the [changelog](./CHANGELOG.md).

What it lacks is not a feature. Asked for a trading chart with no library
named, a model picked TradeCanvas in 1 run of 138
([the probe](./evals/baselines/2026-11-19-probe.md)), and three major
versions came in five months. The next stretch is about being found and
being safe to build on, ahead of more chart.

## What is next

In this order.

1. **Being found.**
   - Pages that compare TradeCanvas with Lightweight Charts, KLineChart and
     Vela, each claim with a benchmark anyone can run again
     (`pnpm bench:render`, `pnpm soak`).
   - A list of the apps that use it.
   - The probe run again with each minor release, as the measure of both.
2. **Being safe to build on.**
   - A major version is kept for longer: 2.0 and 3.0 came thirteen days
     apart. What would break waits for the next major, and the next major
     waits.
   - Fixes for the major before the current one, for a time this file names
     once it is decided.
   - This file reviewed with each minor release.
3. **Scripts to 1.0, and a way in from Pine Script.** `@tradecanvas/script`
   with its interface frozen, and a converter from a Pine script to one of
   ours, under the same MIT licence as the rest.
4. **Data beyond crypto.** The built-in feeds are five crypto exchanges; a
   stock chart is fed from a CSV or a server of your own. Feeds for stock and
   forex data that people already pay for.
5. **Small things the last releases left open.**
   - **Trailing stop**: a field for the distance itself (today it is the
     distance between the entry and the stop), and a trail on the quick
     order from the chart's menu.
   - **The price axis**: one height for every tag, and the tags of a scale on
     the left written the way its labels are.
   - **The widget on a phone**: the dock's empty states.
   - **Languages**: a read of the widget's 30 languages by people who speak
     them, and dates and times in a language written right to left.
   - **Agents**: the evals run again with each minor release, and the docs a
     page at a time in Markdown beside the one-file version.

## What is being weighed

Larger, and not decided:

- **WebGL as the default renderer.** Canvas 2D stays the default until WebGL
  has been checked in the three browser engines on the machines people have.
- **A wrapper for Python notebooks**, for people who chart in Jupyter and
  not in a web app. The chart already draws with no page, which is most of
  what a notebook needs.
- **Many panes at once**: folding a stack of indicator panes away and back.
- **An option chain** beside the payoff and the volatility charts.
- **A chart several people draw on together.**

## What stays

- The library is MIT, with every chart type, indicator and drawing tool in
  it.
- No third-party dependencies in any package.
- The interfaces frozen at 1.0 are not broken inside a major version; a name
  that has to go is deprecated first and removed at the next major.

## Saying what you need

A use the library does not serve yet is worth more here than a vote: open a
[discussion](https://github.com/bonguynvan/tradecanvas/discussions) with
what you are building and where the chart stopped you. Bugs go in the
[issues](https://github.com/bonguynvan/tradecanvas/issues).
