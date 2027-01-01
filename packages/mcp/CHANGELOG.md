# @tradecanvas/mcp

## 3.19.0

### Patch Changes

- Updated dependencies [8066256]
- Updated dependencies [c232e11]
- Updated dependencies [7137261]
- Updated dependencies [d28c90a]
- Updated dependencies [fcb5361]
- Updated dependencies [e9b6aa2]
- Updated dependencies [2e25b2b]
- Updated dependencies [e5355c9]
- Updated dependencies [ab250ab]
- Updated dependencies [e64dcb7]
- Updated dependencies [7a10488]
- Updated dependencies [1dc8a46]
- Updated dependencies [195343f]
- Updated dependencies [4bc00ca]
  - @tradecanvas/commons@3.19.0

## 3.18.0

### Patch Changes

- ea96efe: Instant orders from Sell and Buy on the chart.

  With instant orders on, a quantity field takes the spread's place between the widget's Sell and Buy buttons, and a press on either asks for an order at the market for that quantity, where it otherwise opens the order ticket. The buttons are filled while they do.

  - Off until asked for: `instantOrders: true` starts with them on, the trader turns them on and off in the toolbar's Trade menu, and `widget.setInstantOrders(on)` and `widget.isInstantOrders()` do from code.
  - Confirmed first, like any trade one press would make: it takes `confirmOrders: false` as well for one press to send the order.
  - Held back as the ticket's market order is, with a note that says why: with no live price, while trading is halted, without a quantity or off the market's lot, and where the broker's rules take no order at the market. Under those rules the order goes by the exchange's name (`exchangeType`).
  - The quantity starts on the market's lot (else 1), moves by it, and starts over with the symbol.
  - After an order goes, the buttons take no press until the broker answers it and for half a second at least, so a double press is one order. With no answer in ten seconds they take a press again and say to check the orders first.
  - The widget does not keep the choice between visits: `onInstantOrdersChange` tells the app when it changes.
  - A new switch, `instantOrders`, takes the entry out of the Trade menu and keeps them off.

  `@tradecanvas/mcp`: the catalog knows the `instantOrders` option and switch and `onInstantOrdersChange`.

- 148fecb: A review of `ChartWidget` and `ChartWidgetGrid`, and what it fixed.

  - Enter places a bracket only on the chart in use: not from a text field elsewhere on the page, not on two charts at once, and not from the bracket bar's Cancel or its − and + buttons, where it sent the order.
  - In a grid with **Drawings** synced, a chart that joins a symbol another chart shows (added by a larger layout, by a change of symbol, or reading a layout kept for the symbol) keeps both charts' drawings. The first drawing made after it wiped the other chart's.
  - A grid's shortcuts go to its active chart after a press on the grid's own bar, before any chart was pressed, and in a chart added by a larger layout. The drawing shortcuts (undo, delete, copy, paste) follow the chart whose toolbar or menu was pressed, not the one whose plot was pressed last.
  - Charts a grid adds later open in the theme it was given, and a switch between dark and light on one chart keeps the others' own `Theme`.
  - A grid opening a saved layout of fewer charts no longer keeps the charts the previous layout had beyond them.
  - A grid's **Time** sync led by a Renko, Kagi or other chart that draws bars of its own sends the times on screen.
  - With `persistLayouts`, each chart of a grid keeps a symbol's indicators and drawings under a prefix of its own (`tcw:layout:1:`…): two charts on one symbol wrote over each other's. The first chart keeps the prefix given, and the others read it until they have kept something. New `persistLayouts.readFrom` does the same for a widget moved to another `keyPrefix`.
  - A grid taken off the page gives no picture (`toCanvas`, `screenshotDataURL`, `print`, `toPdf` return null or false) where it threw.
  - A menu as tall as the room beside its button no longer passes the window's edge by its padding and border.
  - The drawing toolbar's colour, width and style choices open inside the chart: above the toolbar when there is no room under it, and moved in from the right edge. In a narrow chart or a grid's cell they were cut.
  - A toast stands above the bar of a bracket being placed, where it was behind it, and the docked watchlist's column names stay under the page's header when the list is scrolled.
  - With a part of the host's page round the widget in fullscreen (a panel, a grid of charts), the widget's dialogs and menus open inside it; they opened on the page's body, unseen. A grid saving an unnamed layout with Ctrl+S while one of its charts is fullscreen leaves the fullscreen before it asks for the name.
  - A symbol or an interval picked on one chart while a grid opens a layout reaches the charts linked to it once the layout has opened; it stayed on that chart.
  - An interval being typed shows over the dock's sheet in a narrow widget, and a tool group's list opens over the drawing style panel; each was cut off by the other.
  - A tooltip shows over a dialog or a menu its control is in.
  - The keyboard's focus ring is whole on the account panel's tabs, the watchlist's sort buttons, the Buy and Sell quote buttons, the symbol search's kind tabs on a phone, and the first row of the indicators dialog, which also no longer scrolls under its heading.

  `@tradecanvas/mcp`: the catalog knows `persistLayouts.readFrom`.

  - Less work as the crosshair is followed: the Sell and Buy buttons on the chart no longer lay the page out again at each frame of the legend, and the Data Window keeps its rows and writes only the figures that changed.
  - @tradecanvas/commons@3.18.0

## 3.17.1

### Patch Changes

- @tradecanvas/commons@3.17.1

## 3.17.0

### Patch Changes

- Updated dependencies [67d1e25]
- Updated dependencies [91f0e58]
  - @tradecanvas/commons@3.17.0

## 3.16.0

### Patch Changes

- @tradecanvas/commons@3.16.0

## 3.15.0

### Patch Changes

- 5574ea9: Compare lines follow the price scale: at their own prices on a regular or logarithmic scale, the chart's first, and rebased on a percentage or indexed-to-100 scale. A line added with `chart.addCompareSymbol` on a regular scale was rebased onto the chart's own price, and turning % off after a percent compare in ChartWidget left it so, which read on the price axis as a price the other symbol never had. `setCompareMode('percent')` keeps the rebased line on a price scale, until the scale changes. The MCP server's migration note for an extra line says so.
- Updated dependencies [4336908]
  - @tradecanvas/commons@3.15.0

## 3.14.1

### Patch Changes

- eeb782c: The `custom_indicator` guide covers indicators written bar by bar with `@tradecanvas/script` (`defineScript`, `scriptIndicator`, `scriptWorkerIndicator`), and no longer offers a gradient, a candle's wick and border colours or a mark's word colours to `defineIndicator`, which gives no `palette`: they are shown on an `IndicatorBase` that returns one. It also names the descriptor's reads (`readsSymbol`, `symbolsOf`, `intervalsOf`, `readsChartColors`, `readsVisibleRange`), `ahead` and `host.alert`. A custom study being moved over (`custom_indicators_getter`) maps to a `defineScript` script, or an indicator plugin. The server's instructions mention `@tradecanvas/script`, and `list_finance_charts` names the counter-clockwise chart.
  - @tradecanvas/commons@3.14.1

## 3.14.0

### Patch Changes

- Updated dependencies [e0e98d6]
- Updated dependencies [7d9dcfd]
- Updated dependencies [fbbdefe]
- Updated dependencies [701fcc1]
- Updated dependencies [a112318]
- Updated dependencies [c56117f]
- Updated dependencies [8d7292e]
- Updated dependencies [a8bad54]
- Updated dependencies [5cf688c]
- Updated dependencies [3d30b36]
- Updated dependencies [9915de9]
- Updated dependencies [8222fc2]
- Updated dependencies [89227f1]
  - @tradecanvas/commons@3.14.0

## 3.13.0

### Patch Changes

- @tradecanvas/commons@3.13.0

## 3.12.0

### Patch Changes

- Updated dependencies [35af249]
  - @tradecanvas/commons@3.12.0

## 3.11.0

### Patch Changes

- Updated dependencies [f9013ab]
  - @tradecanvas/commons@3.11.0

## 3.10.0

### Patch Changes

- Updated dependencies [e9131d1]
  - @tradecanvas/commons@3.10.0

## 3.9.0

### Patch Changes

- Updated dependencies [2b686e3]
  - @tradecanvas/commons@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [d94e029]
  - @tradecanvas/commons@3.8.0

## 3.7.0

### Patch Changes

- Updated dependencies [2d38490]
- Updated dependencies [abe1ad8]
- Updated dependencies [320664b]
- Updated dependencies [1c85480]
- Updated dependencies [298110a]
  - @tradecanvas/commons@3.7.0

## 3.6.0

### Patch Changes

- @tradecanvas/commons@3.6.0

## 3.5.0

### Patch Changes

- Updated dependencies [6789360]
  - @tradecanvas/commons@3.5.0

## 3.4.0

### Patch Changes

- Updated dependencies [b7a6b5f]
- Updated dependencies [8cfb54c]
  - @tradecanvas/commons@3.4.0

## 3.3.0

### Patch Changes

- Updated dependencies [7505f51]
  - @tradecanvas/commons@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [8ec6426]
  - @tradecanvas/commons@3.2.0

## 3.1.0

### Patch Changes

- Updated dependencies [f7ba33c]
- Updated dependencies [f0cb2dd]
- Updated dependencies [82d6c2c]
- Updated dependencies [7357738]
- Updated dependencies [599f3ed]
- Updated dependencies [a99383e]
- Updated dependencies [6d44790]
  - @tradecanvas/commons@3.1.0

## 3.0.0

### Minor Changes

- a02e56c: Six more finance charts, twenty in all, for options and portfolios: `PayoffChart` (what an options position makes or loses at expiry, with its breakevens and the price now; `payoffStats` and `optionPayoff` give the numbers), `CurveChart` (values against a strike or a tenor: a volatility smile, a term structure, a yield curve), `BoxPlotChart` (quartiles, whiskers and outliers for each group; `boxPlotStats`), `RadarChart` (several measures on spokes, a shape a series), `SunburstChart` (parts inside parts, a ring a level, with a click) and `StackedAreaChart` (series one on another, or as shares with `normalized`). Each reads out under the pointer, takes `theme`, `font`, `locale` and `ariaLabel`, and is in the MCP server's `list_finance_charts`.
- 8c7206e: The price chart drawn with no page. `renderPriceChart(ctx, options, size)` draws the price chart on a 2D context of your own: a canvas made in Node (`@napi-rs/canvas`, `skia-canvas`) for a picture in an email, a report or a message from a bot, or an OffscreenCanvas in a worker. It is one frame, put together as `Chart` puts its own together: at the same size it is the picture a chart on a page gives of the same bars after `fitContent()`, with the chart type, volume, both axes, the legend, the last price, a watermark, indicators on the price pane and in panes, drawings, and buy and sell marks. `options` are `Chart`'s where they say how the chart looks, with `data`, `symbol`, `timeframe`, `indicators` (as `chart.getIndicatorSetup()` gives them), `drawings`, `markers`, `visibleRange`, `pricePrecision`, `timeZone`, `symbolSeries` and `plugins`. Node has no `Path2D`: give your canvas library's as `path2D`. An option that is wrong throws before anything is drawn, by its name. It has no crosshair, orders, positions, alerts or compare lines. `ChartLegend.measure()` works out the legend's size without drawing it. The MCP server's `list_options` and `validate_options` take `renderPriceChart` as a target.

  Fixed: a chart beside a left price scale keeps its fit when its container reports its size. With bars fitted closer than a slot usually gets, a size report widened the slots as if the left scale were not there, and the oldest bars went off view.

- ce79cad: Charts in three dimensions, twenty-two finance charts in all. `SurfaceChart` draws values over two axes as a sheet in a box (implied volatility by strike and expiry, a profit by price and day): a shaded surface, a wireframe, or with `style: 'slices'` a filled line for each `y`. `Bar3DChart` stands a column on each value in rows a series deep. A drag turns them (a mouse turns and tilts, a finger turns only, so a page still scrolls under them), a double click goes back to the `view` given, and `getView`, `setView`, `onViewChange` and `rotate` are there for it. `depthSurface` turns a run of order books into a surface: depth over time. Values are coloured by `colorRamp`. Both read out under the pointer, take a click, and are in the MCP server's `list_finance_charts`.

### Patch Changes

- Updated dependencies [911facf]
- Updated dependencies [2c9573d]
- Updated dependencies [c2ca355]
- Updated dependencies [97b23f2]
- Updated dependencies [aa3d83e]
- Updated dependencies [0255b1c]
- Updated dependencies [ff55699]
- Updated dependencies [a02e56c]
- Updated dependencies [155c3c2]
- Updated dependencies [a20d034]
- Updated dependencies [bc8c0ad]
- Updated dependencies [7794c09]
- Updated dependencies [3424cac]
- Updated dependencies [4b0db09]
- Updated dependencies [c831304]
- Updated dependencies [17e2036]
- Updated dependencies [15f357d]
- Updated dependencies [64ee76c]
- Updated dependencies [421cf22]
- Updated dependencies [4577047]
- Updated dependencies [a710c22]
- Updated dependencies [6b21eed]
- Updated dependencies [8f4964c]
- Updated dependencies [f8890a4]
- Updated dependencies [99ce483]
- Updated dependencies [6d0d6c8]
- Updated dependencies [4ea3014]
- Updated dependencies [63f07fd]
- Updated dependencies [093d887]
- Updated dependencies [8c7206e]
- Updated dependencies [db1febf]
- Updated dependencies [ce79cad]
- Updated dependencies [6dbd99c]
- Updated dependencies [4a7c3e0]
- Updated dependencies [d6dbb34]
- Updated dependencies [a3ba736]
- Updated dependencies [7d320ac]
  - @tradecanvas/commons@3.0.0

## 3.0.0-beta.2

### Patch Changes

- Updated dependencies [093d887]
  - @tradecanvas/commons@3.0.0-beta.2

## 3.0.0-beta.1

### Patch Changes

- @tradecanvas/commons@3.0.0-beta.1

## 3.0.0-beta.0

### Minor Changes

- a02e56c: Six more finance charts, twenty in all, for options and portfolios: `PayoffChart` (what an options position makes or loses at expiry, with its breakevens and the price now; `payoffStats` and `optionPayoff` give the numbers), `CurveChart` (values against a strike or a tenor: a volatility smile, a term structure, a yield curve), `BoxPlotChart` (quartiles, whiskers and outliers for each group; `boxPlotStats`), `RadarChart` (several measures on spokes, a shape a series), `SunburstChart` (parts inside parts, a ring a level, with a click) and `StackedAreaChart` (series one on another, or as shares with `normalized`). Each reads out under the pointer, takes `theme`, `font`, `locale` and `ariaLabel`, and is in the MCP server's `list_finance_charts`.
- 8c7206e: The price chart drawn with no page. `renderPriceChart(ctx, options, size)` draws the price chart on a 2D context of your own: a canvas made in Node (`@napi-rs/canvas`, `skia-canvas`) for a picture in an email, a report or a message from a bot, or an OffscreenCanvas in a worker. It is one frame, put together as `Chart` puts its own together: at the same size it is the picture a chart on a page gives of the same bars after `fitContent()`, with the chart type, volume, both axes, the legend, the last price, a watermark, indicators on the price pane and in panes, drawings, and buy and sell marks. `options` are `Chart`'s where they say how the chart looks, with `data`, `symbol`, `timeframe`, `indicators` (as `chart.getIndicatorSetup()` gives them), `drawings`, `markers`, `visibleRange`, `pricePrecision`, `timeZone`, `symbolSeries` and `plugins`. Node has no `Path2D`: give your canvas library's as `path2D`. An option that is wrong throws before anything is drawn, by its name. It has no crosshair, orders, positions, alerts or compare lines. `ChartLegend.measure()` works out the legend's size without drawing it. The MCP server's `list_options` and `validate_options` take `renderPriceChart` as a target.

  Fixed: a chart beside a left price scale keeps its fit when its container reports its size. With bars fitted closer than a slot usually gets, a size report widened the slots as if the left scale were not there, and the oldest bars went off view.

- ce79cad: Charts in three dimensions, twenty-two finance charts in all. `SurfaceChart` draws values over two axes as a sheet in a box (implied volatility by strike and expiry, a profit by price and day): a shaded surface, a wireframe, or with `style: 'slices'` a filled line for each `y`. `Bar3DChart` stands a column on each value in rows a series deep. A drag turns them (a mouse turns and tilts, a finger turns only, so a page still scrolls under them), a double click goes back to the `view` given, and `getView`, `setView`, `onViewChange` and `rotate` are there for it. `depthSurface` turns a run of order books into a surface: depth over time. Values are coloured by `colorRamp`. Both read out under the pointer, take a click, and are in the MCP server's `list_finance_charts`.

### Patch Changes

- Updated dependencies [911facf]
- Updated dependencies [2c9573d]
- Updated dependencies [c2ca355]
- Updated dependencies [97b23f2]
- Updated dependencies [aa3d83e]
- Updated dependencies [0255b1c]
- Updated dependencies [ff55699]
- Updated dependencies [a02e56c]
- Updated dependencies [155c3c2]
- Updated dependencies [a20d034]
- Updated dependencies [bc8c0ad]
- Updated dependencies [7794c09]
- Updated dependencies [3424cac]
- Updated dependencies [4b0db09]
- Updated dependencies [c831304]
- Updated dependencies [17e2036]
- Updated dependencies [15f357d]
- Updated dependencies [64ee76c]
- Updated dependencies [421cf22]
- Updated dependencies [4577047]
- Updated dependencies [a710c22]
- Updated dependencies [6b21eed]
- Updated dependencies [8f4964c]
- Updated dependencies [f8890a4]
- Updated dependencies [99ce483]
- Updated dependencies [6d0d6c8]
- Updated dependencies [4ea3014]
- Updated dependencies [63f07fd]
- Updated dependencies [8c7206e]
- Updated dependencies [db1febf]
- Updated dependencies [ce79cad]
- Updated dependencies [6dbd99c]
- Updated dependencies [4a7c3e0]
- Updated dependencies [d6dbb34]
- Updated dependencies [a3ba736]
- Updated dependencies [7d320ac]
  - @tradecanvas/commons@3.0.0-beta.0

## 2.17.1

### Patch Changes

- @tradecanvas/commons@2.17.1

## 2.17.0

### Patch Changes

- df6d54e: The packages' npm descriptions name TradeCanvas the open-source chart library for trading apps, and their keywords say what a search for a trading, candlestick, stock or crypto chart library looks for.
- Updated dependencies [d7c1844]
- Updated dependencies [a6e24ea]
- Updated dependencies [9dc652e]
- Updated dependencies [c0a3049]
  - @tradecanvas/commons@2.17.0

## 2.16.0

### Patch Changes

- Updated dependencies [d494334]
- Updated dependencies [7b396bc]
- Updated dependencies [bfde7a3]
  - @tradecanvas/commons@2.16.0

## 2.15.0

### Patch Changes

- Updated dependencies [1d30fff]
- Updated dependencies [df27329]
- Updated dependencies [c105460]
  - @tradecanvas/commons@2.15.0

## 2.14.0

### Minor Changes

- 465101e: The MCP server's `custom_indicator` tool gives the guide to writing an indicator of your own: the descriptor, `calculate`, the incremental `update` and `revisesBefore`, drawing with the theme, colours by theme, registering it before a saved layout is read, and what the chart reads off the descriptor, with code type-checked against the packages. `IndicatorBase.render` takes the render context, so an override can pass it on, and `IndicatorRenderContext` is exported from `@tradecanvas/chart`.

### Patch Changes

- Updated dependencies [94a5466]
- Updated dependencies [fe4a897]
- Updated dependencies [433f450]
  - @tradecanvas/commons@2.14.0

## 2.13.1

### Patch Changes

- @tradecanvas/commons@2.13.1

## 2.13.0

### Patch Changes

- @tradecanvas/commons@2.13.0

## 2.12.1

### Patch Changes

- Updated dependencies [e299da1]
  - @tradecanvas/commons@2.12.1

## 2.12.0

### Minor Changes

- a515c66: `MatrixChart` takes `cellWidth`: `'square'` (default) keeps square cells, `'fill'` spreads the columns over the width beside the row names, and a number sets each column's width in pixels, no wider than the room. Rows keep their height, so a matrix of a few columns, such as a statement's lines by period, uses the chart. Cells in the layout carry `width` and `height` beside `size`, and the layout `pitchX` and `pitchY` beside `pitch`.

### Patch Changes

- Updated dependencies [a515c66]
  - @tradecanvas/commons@2.12.0

## 2.11.2

### Patch Changes

- @tradecanvas/commons@2.11.2

## 2.11.1

### Patch Changes

- @tradecanvas/commons@2.11.1

## 2.11.0

### Patch Changes

- Updated dependencies [24ce531]
  - @tradecanvas/commons@2.11.0

## 2.10.0

### Minor Changes

- 26562df: Moving an app from another charting library without changing its backend. `feedFromJsApi(datafeed)` turns a datafeed written for the callback-style JS API (`onReady`, `resolveSymbol`, `getBars`, `subscribeBars`, and `searchSymbols`, `getQuotes`, `subscribeQuotes` when it has them) into a `DataFeed`: it resolves each symbol once, turns timeframes into resolutions and the chart's requests into `from`/`to` in seconds, and loads the series again when the datafeed resets its cache. `udfFeed({ url })` reads a UDF server, asking again every `updateFrequency` ms for live bars and quotes. `resolutionToTimeframe` and `timeframeToResolution` convert intervals. The MCP server gains `migration_plan`, `migration_lookup` and `convert_widget_options`, which map the old library's options, featuresets, overrides, studies, drawings, methods, datafeed and broker members to TradeCanvas's, and say what has no equivalent.

### Patch Changes

- Updated dependencies [26562df]
  - @tradecanvas/commons@2.10.0

## 2.9.0

### Patch Changes

- Updated dependencies [819f3f7]
  - @tradecanvas/commons@2.9.0

## 2.8.1

### Patch Changes

- @tradecanvas/commons@2.8.1

## 2.8.0

### Patch Changes

- Updated dependencies [f106063]
  - @tradecanvas/commons@2.8.0

## 2.7.0

### Patch Changes

- Updated dependencies [8d16916]
  - @tradecanvas/commons@2.7.0

## 2.6.0

### Patch Changes

- Updated dependencies [787f14e]
  - @tradecanvas/commons@2.6.0

## 2.5.0

### Patch Changes

- Updated dependencies [67d58ce]
  - @tradecanvas/commons@2.5.0

## 2.4.0

### Patch Changes

- Updated dependencies [00fcfb0]
  - @tradecanvas/commons@2.4.0

## 2.3.0

### Patch Changes

- Updated dependencies [12f7164]
  - @tradecanvas/commons@2.3.0

## 2.2.2

### Patch Changes

- @tradecanvas/commons@2.2.2

## 2.2.1

### Patch Changes

- @tradecanvas/commons@2.2.1

## 2.2.0

### Patch Changes

- Updated dependencies [182207a]
  - @tradecanvas/commons@2.2.0

## 2.1.2

### Patch Changes

- Updated dependencies [7cfaaae]
  - @tradecanvas/commons@2.1.2

## 2.1.1

### Patch Changes

- Updated dependencies [289d839]
  - @tradecanvas/commons@2.1.1

## 2.1.0

### Patch Changes

- Updated dependencies [a77d4d1]
  - @tradecanvas/commons@2.1.0

## 2.0.5

### Patch Changes

- Updated dependencies [b1876ad]
  - @tradecanvas/commons@2.0.5

## 2.0.4

### Patch Changes

- @tradecanvas/commons@2.0.4

## 2.0.3

### Patch Changes

- @tradecanvas/commons@2.0.3

## 2.0.2

### Patch Changes

- @tradecanvas/commons@2.0.2

## 2.0.1

### Patch Changes

- @tradecanvas/commons@2.0.1

## 2.0.0

### Minor Changes

- 1e4f8f9: The MCP server knows the finance charts: `list_finance_charts` names the fourteen classes with what each is for, and `list_options` and `validate_options` take a class name (`BarChart`, `DepthChart`, `PerformanceDashboard`…) as `target`, checking option names, the values of choices and the data a chart needs. `width` and `height` are removed from the finance charts' options: they were never read, and a finance chart fills its element.

### Patch Changes

- Updated dependencies [6dd0f76]
- Updated dependencies [1d4a78c]
- Updated dependencies [1e4f8f9]
- Updated dependencies [31f5c88]
- Updated dependencies [90149cc]
  - @tradecanvas/commons@2.0.0

## 2.0.0-beta.7

### Patch Changes

- Updated dependencies [90149cc]
  - @tradecanvas/commons@2.0.0-beta.7

## 2.0.0-beta.6

### Minor Changes

- 1e4f8f9: The MCP server knows the finance charts: `list_finance_charts` names the fourteen classes with what each is for, and `list_options` and `validate_options` take a class name (`BarChart`, `DepthChart`, `PerformanceDashboard`…) as `target`, checking option names, the values of choices and the data a chart needs. `width` and `height` are removed from the finance charts' options: they were never read, and a finance chart fills its element.

### Patch Changes

- Updated dependencies [1e4f8f9]
  - @tradecanvas/commons@2.0.0-beta.6

## 2.0.0-beta.5

### Patch Changes

- Updated dependencies [1d4a78c]
  - @tradecanvas/commons@2.0.0-beta.5

## 2.0.0-beta.4

### Patch Changes

- @tradecanvas/commons@2.0.0-beta.4

## 2.0.0-beta.3

### Patch Changes

- @tradecanvas/commons@2.0.0-beta.3

## 2.0.0-beta.2

### Patch Changes

- @tradecanvas/commons@2.0.0-beta.2

## 2.0.0-beta.1

### Patch Changes

- Updated dependencies [31f5c88]
  - @tradecanvas/commons@2.0.0-beta.1

## 2.0.0-beta.0

### Patch Changes

- Updated dependencies [6dd0f76]
  - @tradecanvas/commons@2.0.0-beta.0

## 1.84.1

### Patch Changes

- @tradecanvas/commons@1.84.1

## 1.84.0

### Patch Changes

- Updated dependencies [9996a0f]
  - @tradecanvas/commons@1.84.0

## 1.83.1

### Patch Changes

- @tradecanvas/commons@1.83.1

## 1.83.0

### Patch Changes

- @tradecanvas/commons@1.83.0

## 1.82.0

### Patch Changes

- Updated dependencies [640f0f2]
  - @tradecanvas/commons@1.82.0

## 1.81.0

### Patch Changes

- Updated dependencies [d6bc169]
  - @tradecanvas/commons@1.81.0

## 1.80.0

### Patch Changes

- Updated dependencies [6157cb6]
  - @tradecanvas/commons@1.80.0

## 1.79.2

### Patch Changes

- @tradecanvas/commons@1.79.2

## 1.79.1

### Patch Changes

- @tradecanvas/commons@1.79.1

## 1.79.0

### Patch Changes

- @tradecanvas/commons@1.79.0

## 1.78.0

### Patch Changes

- @tradecanvas/commons@1.78.0

## 1.77.0

### Patch Changes

- @tradecanvas/commons@1.77.0

## 1.76.0

### Patch Changes

- @tradecanvas/commons@1.76.0

## 1.75.0

### Patch Changes

- Updated dependencies [db3cedc]
  - @tradecanvas/commons@1.75.0

## 1.74.0

### Patch Changes

- Updated dependencies [6e60085]
  - @tradecanvas/commons@1.74.0

## 1.73.2

### Patch Changes

- @tradecanvas/commons@1.73.2

## 1.73.1

### Patch Changes

- @tradecanvas/commons@1.73.1

## 1.73.0

### Patch Changes

- @tradecanvas/commons@1.73.0

## 1.72.2

### Patch Changes

- @tradecanvas/commons@1.72.2

## 1.72.1

### Patch Changes

- @tradecanvas/commons@1.72.1

## 1.72.0

### Patch Changes

- Updated dependencies [5c5d273]
  - @tradecanvas/commons@1.72.0

## 1.71.0

### Minor Changes

- 0c85f24: Every built-in indicator says what each input takes. An input's new `kind` (`'int'`, `'number'`, `'boolean'`, `'choice'`, `'source'`, `'color'`, `'text'`), with its `min`, `max` and `step`, decides its field in ChartWidget's indicator settings: a period can no longer be set below the lowest value the indicator uses, Parabolic SAR's step moves by 0.01 instead of 0.1, and a whole number is rounded as it is typed, so the field shows the value the indicator computes with. `describeInputs(descriptor)` lists an indicator's inputs as the settings dialog reads them; the generated docs, the `BuiltInIndicators` notes and the MCP catalog read the same list, and the catalog adds each indicator's group. Supertrend no longer throws with a period of 1.

### Patch Changes

- Updated dependencies [0c85f24]
  - @tradecanvas/commons@1.71.0

## 1.70.0

### Patch Changes

- @tradecanvas/commons@1.70.0

## 1.69.0

### Patch Changes

- Updated dependencies [c2ed723]
  - @tradecanvas/commons@1.69.0

## 1.68.1

### Patch Changes

- @tradecanvas/commons@1.68.1

## 1.68.0

### Patch Changes

- @tradecanvas/commons@1.68.0

## 1.67.0

### Patch Changes

- Updated dependencies [ecd7b39]
  - @tradecanvas/commons@1.67.0

## 1.66.0

### Patch Changes

- cef38f3: Four drawing tools, 73 in all. `signpost` writes its text on a board atop a post standing on a bar, and `balloon` in a bubble pointing at a bar. `anchoredText` and `anchoredNote` are kept to a place on the screen: they stay put as the chart scrolls, zooms or changes symbol. A tool's `DrawingDescriptor.anchoring: 'screen'` makes its points shares of the plot (`time` across from the left, `price` down from the top, 0 to 1), so a plugin can be kept to the screen too. The widget lists the four in its annotation group, asks for their words as soon as they are drawn, and leaves the Coordinates tab out for the screen ones.
- Updated dependencies [cef38f3]
  - @tradecanvas/commons@1.66.0

## 1.65.0

### Patch Changes

- Updated dependencies [7131683]
  - @tradecanvas/commons@1.65.0

## 1.64.0

### Patch Changes

- Updated dependencies [f62b54f]
  - @tradecanvas/commons@1.64.0

## 1.63.0

### Patch Changes

- @tradecanvas/commons@1.63.0

## 1.62.0

### Patch Changes

- Updated dependencies [8c55a7b]
  - @tradecanvas/commons@1.62.0

## 1.61.0

### Minor Changes

- e180585: The widget's trash button opens a menu: remove the drawings, the indicators, or both, each with how many there are, in one undo step. `chart.removeAll(what)` does the same from code (`'drawings'`, `'indicators'` or `'all'`) and returns how many of each went; locked drawings stay. The trash button used to remove every drawing, locked ones too, with no way back.

  A drawing tool of your own now types: `DrawingToolType` takes the name a plugin registered (`setDrawingTool('targetLine')`, `addDrawing({ type: 'targetLine', … })`) and still completes the built-in ones, which `BuiltInDrawingToolType` lists. A misspelt built-in name now compiles too; type a value as `BuiltInDrawingToolType` where you want that caught. `UndoRedoManager.group(fn)` keeps every step `fn` records as one. The MCP server still lists the built-in tools for `drawingFavorites`, and `validate_options` notes a name that looks like a mistyped built-in one instead of rejecting a plugin's.

### Patch Changes

- Updated dependencies [e180585]
- Updated dependencies [45e18a3]
  - @tradecanvas/commons@1.61.0

## 1.60.0

### Minor Changes

- db2340e: `ReconnectManager` and `ReplayController` are exported from `@tradecanvas/chart`, as the realtime page imports them. Ten chart events carry typed payloads (`executionFill`, `ordersChange`, `positionsChange`, `positionReverse`, `chartContextMenu`, `priceAxisAdd`, `drawingUpdate`, `drawingDoubleClick`, `drawingContextMenu`, `toolModeChange`), so `e.payload` is no longer `unknown` in TypeScript; a cast of one to a shape it does not have no longer compiles. The MCP server's `list_options` finds options one level in by their path (`chartOptions.numberLocale`, `features.priceAxisAddButton`), and `validate_options` checks a `numberLocale` is a tag numbers can be written in.

### Patch Changes

- Updated dependencies [db2340e]
  - @tradecanvas/commons@1.60.0

## 1.59.3

### Patch Changes

- @tradecanvas/commons@1.59.3

## 1.59.2

### Patch Changes

- Updated dependencies [f408fa6]
  - @tradecanvas/commons@1.59.2

## 1.59.1

### Patch Changes

- @tradecanvas/commons@1.59.1

## 1.59.0

### Patch Changes

- @tradecanvas/commons@1.59.0

## 1.58.0

### Patch Changes

- Updated dependencies [c95fdca]
  - @tradecanvas/commons@1.58.0

## 1.57.0

### Patch Changes

- Updated dependencies [aab008d]
  - @tradecanvas/commons@1.57.0

## 1.56.1

### Patch Changes

- @tradecanvas/commons@1.56.1

## 1.56.0

### Patch Changes

- @tradecanvas/commons@1.56.0

## 1.55.0

### Patch Changes

- Updated dependencies [3342605]
  - @tradecanvas/commons@1.55.0

## 1.54.4

### Patch Changes

- @tradecanvas/commons@1.54.4

## 1.54.3

### Patch Changes

- @tradecanvas/commons@1.54.3

## 1.54.2

### Patch Changes

- aeb3220: The package names its server for the official MCP Registry (`mcpName`: `io.github.bonguynvan/tradecanvas`), so it can be listed there and in the directories that read it.
  - @tradecanvas/commons@1.54.2

## 1.54.1

### Patch Changes

- Updated dependencies [656f663]
  - @tradecanvas/commons@1.54.1

## 1.54.0

### Patch Changes

- Updated dependencies [2f662ea]
- Updated dependencies [4363ad6]
- Updated dependencies [b355fb9]
- Updated dependencies [4363ad6]
- Updated dependencies [243d105]
- Updated dependencies [4c475f7]
- Updated dependencies [58aa1c8]
  - @tradecanvas/commons@1.54.0

## 1.53.1

### Patch Changes

- @tradecanvas/commons@1.53.1

## 1.53.0

### Patch Changes

- Updated dependencies [5d0aa7c]
- Updated dependencies [0d4c66b]
- Updated dependencies [4e44074]
- Updated dependencies [9c18140]
  - @tradecanvas/commons@1.53.0

## 1.52.0

### Patch Changes

- Updated dependencies [eb38de1]
- Updated dependencies [84a263b]
- Updated dependencies [41bbc39]
- Updated dependencies [d9920d2]
- Updated dependencies [26f9fc2]
- Updated dependencies [f7ac032]
  - @tradecanvas/commons@1.52.0

## 1.51.0

### Patch Changes

- Updated dependencies [9193d11]
- Updated dependencies [d4ca85b]
  - @tradecanvas/commons@1.51.0

## 1.50.0

### Patch Changes

- Updated dependencies [0c72b8d]
  - @tradecanvas/commons@1.50.0

## 1.49.1

### Patch Changes

- Updated dependencies [9764d44]
  - @tradecanvas/commons@1.49.1

## 1.49.0

### Patch Changes

- Updated dependencies [b890f07]
  - @tradecanvas/commons@1.49.0

## 1.48.0

### Patch Changes

- @tradecanvas/commons@1.48.0

## 1.47.0

### Patch Changes

- Updated dependencies [5f9b252]
  - @tradecanvas/commons@1.47.0

## 1.46.0

### Patch Changes

- @tradecanvas/commons@1.46.0

## 1.45.0

### Patch Changes

- @tradecanvas/commons@1.45.0

## 1.44.0

### Patch Changes

- @tradecanvas/commons@1.44.0

## 1.43.0

### Patch Changes

- @tradecanvas/commons@1.43.0

## 1.42.0

### Patch Changes

- Updated dependencies [b1b49f5]
  - @tradecanvas/commons@1.42.0

## 1.41.0

### Patch Changes

- @tradecanvas/commons@1.41.0

## 1.40.0

### Patch Changes

- Updated dependencies [ce7bc71]
  - @tradecanvas/commons@1.40.0

## 1.39.0

### Patch Changes

- @tradecanvas/commons@1.39.0

## 1.38.0

### Patch Changes

- Updated dependencies [126328a]
  - @tradecanvas/commons@1.38.0

## 1.37.0

### Patch Changes

- @tradecanvas/commons@1.37.0

## 1.36.0

### Patch Changes

- @tradecanvas/commons@1.36.0

## 1.35.0

### Patch Changes

- @tradecanvas/commons@1.35.0

## 1.34.0

### Patch Changes

- Updated dependencies [9a3f221]
  - @tradecanvas/commons@1.34.0

## 1.33.0

### Patch Changes

- Updated dependencies [08724a2]
  - @tradecanvas/commons@1.33.0

## 1.32.0

### Minor Changes

- 009755e: A new package: `@tradecanvas/mcp`, an MCP server for coding agents. `npx -y @tradecanvas/mcp` starts it; seven read-only tools look up the indicators (params and line keys), the drawing tools, the options of ChartWidget, Chart and ChartWidgetGrid, the feature switches and the style keys, from a catalog generated from the library's code. `validate_options` checks an options object and names the option likely meant.

### Patch Changes

- @tradecanvas/commons@1.32.0
