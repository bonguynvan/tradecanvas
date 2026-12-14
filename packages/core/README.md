# @tradecanvas/core

Canvas rendering engine, indicators, drawing tools, trading overlays, and real-time streaming for the [@tradecanvas/chart](https://www.npmjs.com/package/@tradecanvas/chart) library.

**[Live Demo](https://tradecanvas.dev/)** | **[GitHub](https://github.com/bonguynvan/tradecanvas)** | **[Documentation](https://tradecanvas.dev/docs/getting-started/)**

## Install

You don't need to install this package directly. It's included as a dependency of `@tradecanvas/chart`.

```bash
npm install @tradecanvas/chart
```

## What's Inside

### Rendering Engine

Two stacked canvases — a hover repaints only the thin top one:

```
  Top canvas    (crosshair + axis pills, legend, countdown, measure)   z=1
  Scene canvas  (grid, candles, indicators, drawings, orders, axes)    z=0
```

- `RenderEngine` -- orchestrates the render pipeline
- `LayerManager` -- the scene and top canvases
- `RenderLoop` -- requestAnimationFrame loop with dirty tracking
- `DPRManager` -- device pixel ratio handling for crisp rendering
- `loadWebGL` -- the WebGL 2 renderer for the series (`renderer: 'webgl' | 'auto'` on the chart), loaded on first use; the chart draws with Canvas 2D where WebGL cannot be had

### Chart Renderers (25 chart types, some sharing a renderer)

`CandlestickRenderer`, `HollowCandleRenderer`, `BarRenderer`, `LineRenderer`, `AreaRenderer`, `BaselineRenderer`, `RenkoRenderer`, `KagiRenderer`, `PointAndFigureRenderer`, `VolumeRenderer`, `VolumeCandleRenderer`, `EquivolumeRenderer`, `HLCAreaRenderer`, `StepLineRenderer`, `LineWithMarkersRenderer`, `HiLoRenderer`, `FootprintRenderer`, `ColumnsRenderer`, `HLCBarRenderer`, `DotsRenderer`, `StepAreaRenderer`, `SplineRenderer`, `CompareRenderer`. Heikin-Ashi, Line Break, and Range Bars reuse `CandlestickRenderer` against transformed data.

Data transforms: `toHeikinAshi`, `toSmoothedHeikinAshi`, `toRenko`, `toLineBreak`, `toKagi`, `toPointAndFigure`, `toRangeBars` (and `pointAndFigureColumns`, the columns of `toPointAndFigure` with the box they were built on, to draw them that size)

### Indicators (138 built-in)

Moving averages, bands and channels, trend and stops, VWAPs and profiles on the price pane; oscillators, volume and volatility indicators in panes of their own. Every id with its inputs, lines and levels is in the [indicator catalog](https://tradecanvas.dev/docs/indicators). Four more read a second symbol's bars (`compareSymbol`, `spread`, `correlation`, `correlationlog`); `@tradecanvas/chart`'s `Chart` registers them with its symbol store.

Indicator parameters are read through `getNumberParam` / `getIntParam` helpers, so invalid values (NaN, Infinity, missing keys, non-numeric strings) safely fall back to defaults instead of producing NaN-laced calculations.

Extensible via `IndicatorBase` for custom indicators.

### Indicator math in a worker

The chart computes its indicators in a Web Worker with `indicatorWorker: 'auto'` (a `ChartOptions` field of `@tradecanvas/chart`): full recomputes over 50,000 bars or more go there, and the results come back as columns of numbers. The worker ships inside the package, inlined in a chunk that loads the first time it is needed and starts from a Blob URL, so there is nothing to serve.

To compute an indicator off the main thread yourself, hand the same worker to `IndicatorWorkerHost`, which has a Promise-based `calculate()`, a per-request timeout and a `ping()` health check:

```ts
import { IndicatorWorkerHost, createIndicatorWorker } from '@tradecanvas/core'

const host = new IndicatorWorkerHost(await createIndicatorWorker())
const output = await host.calculate('rsi', config, bars)
```

Pass `null` instead of a worker to calculate synchronously (SSR, tests). `createIndicatorWorker()` rejects where there are no workers, or where a Content Security Policy refuses `blob:` and `data:` workers.

### Drawing Tools (76)

Lines, channels, Fibonacci and Gann tools, pitchforks, patterns, Elliott waves, shapes, ranges, notes and more: every tool is listed in the [drawing tools docs](https://tradecanvas.dev/docs/drawing-tools/).

All tools support magnet snapping, undo/redo, and serialization. Extensible via `DrawingBase`.

### Trading

- `TradingManager` -- manage positions and orders
- `TradingRenderer` -- render entry lines, P&L zones, SL/TP markers
- `OrderRenderer` -- render pending orders with drag-to-modify
- `PaperExecutionAdapter` -- a paper account: fills orders against the price it is given, with positions, fills and an account summary
- `DepthOverlay` -- bid/ask depth visualization

### Real-Time Streaming

- `StreamManager` -- manage data connections with auto-reconnect
- `BinanceAdapter`, `BybitAdapter`, `CoinbaseAdapter`, `KrakenAdapter`, `UpbitAdapter` -- built-in exchange adapters
- `WebSocketAdapter`, `PollingAdapter` -- adapters for a feed of your own, over a WebSocket or by polling
- `MockAdapter` -- testing and demo data
- `TickAggregator` -- aggregate raw ticks into OHLC bars
- `ReconnectManager` -- exponential backoff reconnection

### Order Flow

- `FootprintStore`, `FootprintRenderer` -- what traded at each price of each bar, bought and sold, drawn as a footprint chart
- `withTickBars`, `TickBarBuilder` -- bars of N trades each (`'100T'`), from a feed with trades
- `DepthHeatmapRenderer` -- the order book's depth over time as a heatmap

### Finance Charts

Charts that are not price charts (bars, a donut, an order book's depth, an equity curve, a market map, a gauge, a payoff and more), drawn on a canvas of your own with `renderFinanceChart(ctx, kind, options, size)`; `FINANCE_CHART_KINDS` names them. `@tradecanvas/chart` wraps each one in a class of its own for a page.

### Interaction

- Pan, zoom (wheel/pinch), crosshair tracking
- Keyboard shortcuts (arrows, +/-, Home/End, Space)
- Drawing tool interaction with magnet snapping

### Features

- `AlertManager` -- price and indicator alerts
- `ReplayManager` -- bar-by-bar historical replay (Chart-tied)
- `ReplayController` -- headless replay decoupled from Chart; powers backtest visualization
- `ChartStateManager` -- save/load chart state as JSON
- `UndoRedoManager` -- undo/redo for drawings
- `DataExporter` -- export visible/all data as CSV or JSON

### UI

- `ChartLegend` -- OHLCV overlay display
- `Screenshot` -- export chart as PNG
- `Watermark` -- background text watermark
- `BarCountdown` -- time until candle close
- `SessionBreaks` -- market session visualization

## License

[MIT](https://github.com/bonguynvan/tradecanvas/blob/main/LICENSE)
