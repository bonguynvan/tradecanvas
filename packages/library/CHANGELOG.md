# @tradecanvas/chart

## 3.19.0

### Minor Changes

- 8066256: `entrance: true` brings a chart's first bars in from left to right over half a second, with the axes and the legend there from the start. It plays once, when the chart is first drawn, and not for a reader who asked for less motion; the chart draws no frame more than without it. Off by default in `Chart`, on in `ChartWidget`: `chartOptions: { entrance: false }` turns it off there.
- c232e11: The price axis is clear of orders and positions at rest: the tag on an order's, a position's, a stop's or a target's line says its price when it is pointed at or tapped, and the price is on the axis while the line is dragged. `setTradingConfig({ axisPrices: 'always' })` keeps every one of them on the axis, as before.
- 4cc54e0: A finger held still on the plot for a quarter of a second takes the crosshair: it stays when the finger lifts, a drag from anywhere moves it by as much without panning, and a tap lets it go. It replaces the long press that pinned the OHLC tooltip, which is left to a chart whose crosshair is hidden.
- a9dd138: Drawings under Shift, the arrow keys and the right button. With Shift held a rectangle is drawn square on screen and stays square while a corner is dragged, and a drawing being moved goes only across or only up and down. The up and down arrows move the selected drawings by the price step (`getPriceStep`), as many whole steps as come nearest a pixel, so a line on the market's grid stays on it; they moved it a pixel. A right-click with a drawing tool or the eraser in hand puts it away, as Escape does, and opens no menu.
- 7137261: Drawings off the plot are not drawn, so a chart with hundreds of drawings in its past stays quick: with 1,000 of them, nine in ten off screen, they take 9 ms of a frame where they took 21. The labels of ranges, measures, info lines, forecasts and projections no longer stay at the plot's edge once their drawing has been scrolled away, and a text off the plot is no longer pressed where it was last seen. A drawing tool of your own says how far it draws with `area` (`DrawingPlugin`; `areaBy` in `DrawingBase`); without it, it is always drawn.
- d28c90a: `EquityCurveChart` answers a click and shows moments and stretches of time: `onPointClick` gives the curve's point nearest the click, `marks` are named lines up the plot (a rebalance, a deposit), and `spans` tint stretches of time (a drawdown picked out). `findDrawdowns(curve, { minDepthPct })` lists a curve's falls, each with its peak, its low, its depth in percent and when it was made good.
- fcb5361: The widget's menus, panels and dialogs are evened out: the order ticket in the dock has every name over its control and every control the column's width, with the times in force on one line (GTC, its words the tooltip); the chart settings' rows are one height; the toolbar's menus are in the text's ink; the time zones scroll in part of the height; the symbol search heads only the columns that say something, its rows a little taller with a mouse; badges, magnifiers, rows and footers start in line with their dialog's or panel's title. Time and sales has an icon of its own beside the order ticket's. The symbol info's change has its price's decimals, and on a phone the interval menu's field no longer has a row showing under it, and the symbol search's rows stand in the middle of their highlight.
- 102c2af: A fill has an id and is kept once, and a fill the exchange made to restate a position is told apart.

  - `FillEvent.id`: the fill's own id as the broker gives it. A fill that comes again with an id the account was told already, of the same `symbol`, is left out (an execution adapter's `fill`, and `chart.addFill`): one read from the broker's history after its stream told of it is marked, logged and counted once, and no second `executionFill` follows. A fill with no id is a fill of its own, as before.
  - `reason: 'adjustment'`: a fill an exchange makes of its own after a stock split or a reverse split. It is kept and logged, the widget's History and Log name it "Adjustment" where an unknown reason read "Order", and the chart puts no mark on its bar. `FillReason` has one member more: a map over every reason needs an entry for it.

- e9b6aa2: A filled shape no longer stops the chart being dragged: a mouse's press inside a filled rectangle, circle, ellipse, polyline or price and date range goes on to the chart, and the shape is taken by its border, its lines, its handles or a text written in it. A finger still takes it by its inside. A drawing also shows its handles under the pointer, before it is selected, and one drag from a handle reshapes it. A drawing tool of your own can tell its lines from its fill with `hitTestOutline`, and draw its handles alone in `renderHandles`.
- 2e25b2b: The finance charts and `PerformanceDashboard` take `emptyText`: what is written in the middle of a chart while it has nothing to show, in your words. The 3D surface and the 3D bars are drawn larger in the room they have, by about a fifth on most sizes, still one size as they are turned; on a wide chart the surface's colour bar and the bars' legend sit in a corner beside the box and take no row of their own.
- e5355c9: The finance charts and `PerformanceDashboard` take `entrance: true`: the chart comes in over half a second as it is first drawn. Bars, boxes and a gauge grow, a donut and a sunburst turn open, lines and areas open from left to right, a heatmap, a matrix and the 3D charts fade in. Once, when it is on screen and has something to show, and at once for a reader who asked for less motion. Off by default.
- ab250ab: The finance charts and `PerformanceDashboard` have one new look: a slim gauge needle with its figure clear of it, rounded bars and rings with even gaps, areas that fade, parts that step back from the one under the pointer, and a readout and a legend with the figures in line. Some defaults change with it: a gauge's `thickness` is 0.1, a donut's `innerRadius` 0.66, a scatter's `maxRadius` 16, a waterfall's totals are grey and its connectors solid. `EquityCurveChart` takes `label`, the curve's own name, and `fillBase`, the value its area fills to (`0` for a drawdown).
- e64dcb7: Moving the chart. New bars leave the newest one where it is on screen, wherever it was dragged to, where a chart more than two bars from its rest stood still. While the newest bar is off the plot, the widget has a button in the corner that glides back to it, on a phone too; `chart.isLatestBarVisible()` and `chart.scrollToEnd({ animate: true })` are for one of your own. `scalePriceOnly` (an option, `chart.setScalePriceOnly`, and "Scale to the price only" in the widget's settings and price axis menu) fits the price scale to the bars alone, so an average far from the price no longer presses them flat.
- fc1f76f: Grids of up to sixteen charts: `'2x5'`, `'2x6'`, `'3x4'` and `'4x4'` join the layouts of `ChartGrid` and `ChartWidgetGrid`, for ten, twelve and sixteen charts where nine were the most. The widget grid's picker lists them after the ones it had; `layoutChoices` narrows it as before. `GridLayout` has four members more: a map over every layout needs an entry for each.
- 1dc8a46: The price axis is as wide as its figures and no wider (68 px from 76 for 66,885.14), its labels stand out more in the default look, and they have no tick beside them. The crosshair's lines are dashed (`crosshair.horizontal.style` and `crosshair.vertical.style`: `'solid'` for the old ones), and on a light chart its price and time are white on a dark tag. The last price's tag is white on a deeper shade of its bar's colour in the dark theme too. An indicator's tag on the price axis has as many decimals as the price (1.0834, not 1.08).
- 7dc5f5b: The legend's open, high, low and close are all in the bar's colour, a rise's or a fall's (`legend.upColor`, `legend.downColor`), where the close alone was. On a touch screen, where the four prices have no room beside the symbol's name, the legend shows the close and the change alone on one line (the volume after them where it fits), and everything while a bar is under the crosshair; `setLegend({ briefOnTouch: false })` wraps all four there as before. `coarsePointer()` is exported from `@tradecanvas/core`.
- 62847fe: The legend shows the symbol's logo before its name, on a disc, when the symbol has one (`SymbolInfo.logo`: from the feed, `chart.setSymbolInfo`, or the `symbols` given to `ChartWidget`). A symbol without a logo looks as before.

  - `chart.setSymbolLogo(address)` gives the logo yourself until the symbol changes, `null` for none. On a `ChartWidget`'s chart it stands over the one the widget's `symbols` give.
  - `chart.setLegend({ showLogo: false })` leaves it out.
  - A logo from another site has to be served with CORS headers, as one in a heatmap's cell does; without them it is not drawn, and the chart can still be saved as a picture.

- 4cc54e0: A horizontal line's and a horizontal ray's price is on the price axis alone, not beside the line as well; it is beside the line where the axis has no tags for drawings.
- 7329af0: The band an exchange takes limit orders in. A futures exchange takes a buy limit at a price or under and a sell limit at a price or over, both counted from the mark price and sent with its ticker: `chart.setOrderPriceBand({ maxBuy, minSell })` takes them (one side alone too; `null` takes them away), `getOrderPriceBand()` reads them back and `orderPriceBandChange` tells each change, each side as a price an order may be at (on the market's grid, from inside). The band is the symbol's: another symbol starts with none.

  - A limit order dragged on the chart stops at its side's price, a stop-limit's limit with it; a stop order's own price is not held. With a ceiling and a floor for the day too, an order is held by whichever is nearer.
  - `ChartWidget`'s order ticket shows both over its price (a press on one is the order's price), names a limit past its side's before the order goes, and follows the band as it moves without being drawn anew. A limit asked for from the chart's menu or the depth ladder past its side's is not sent, with a note.
  - Fixed: with the order ticket in a dock shorter than its form, the line that says why the order cannot be placed sat beneath the ticket's foot; it stays in sight over it.

- c232e11: The tags of orders and positions are easier to read: the quantity, TP, SL and STOP are white and plain on a slightly deeper shade of their line's colour, where they were dark and bold, and a loss is written with a minus sign as wide as a profit's plus. In the looks that fill the tags on the price axis, those are white on a deeper shade too.
- 4303b61: A price step that changes while the chart runs. An exchange changes a contract's price step with orders resting on the step before; given the symbol's details again (`setSymbolInfo`, or a feed's `symbolInfo` event), the chart followed in its grid and its scale, and now also in what it writes:

  - A symbol that gives a `minTick` and no `pricePrecision` has its prices written in its step's decimals (a step of 0.000001 writes six), where they were written in the decimals of the range on view. That is every price the chart writes, as a `pricePrecision` would be; a step of 1 or 5 writes none, so give a `pricePrecision` where more are wanted.
  - An order placed before the step grew rests off the new grid: its tag beside the price axis, its row in the widget's account panel and a fill's row write it whole, where the scale's decimals wrote a price it is not at (0.241375 as 0.24138). `chart.formatOrderPrice(price)` writes a price that way for a list of your own.
  - The widget's account panel writes its rows again when the symbol's details or the market change, where it kept the old decimals until a bar or an order came.
  - The widget's order ticket holds a price to the symbol's own step (`minTick`) as it does to a market's: a price typed off it, or left in an open ticket when the step changes, is named before the order goes, where it went out as it was.
  - A price step of 1e-10 or less was read as having no decimals (`stepDecimals`), and `roundPrice` gave 0 for every price of such a symbol.

- 652daa8: Drawings and marks are easier on the eye. A drawing's tags and bubbles are white on a slightly deeper shade of their colour, where they had dark ink. A Long/Short position shows its side and R:R at rest, and its quantity, target, stop and result while it is selected or under the pointer (`alwaysShowStats: true` keeps them on). Marks at the foot of the chart are a ring and a letter, filled under the pointer, and what they say is over the crosshair in a box as wide as its words. A Fibonacci's bands are a little stronger, and a figure of the price scale half under a drawing's tag is left out.
- 4cc54e0: `ChartWidget`: an indicator's inputs are dimmer than its name in the legend, rows with no room in the price pane fold behind their count instead of lying over the pane below, and the Objects panel's buttons come with the pointer, so names have the panel's width.
- 4bc00ca: A drawing, a signal marker, a mark or a trade is on its bar whether its time is in seconds or milliseconds, whichever the bars are in, and so is a time given to `goToTime`, `scrollTo`, `setVisibleRange`, `setCrosshairTime` and `replaySeekToTime`. One in the other unit than the bars was not drawn, with no word of why. The chart keeps a drawing's times in the bars' unit; markers, marks and trades are given back as they came. `timeInSeriesUnit(time, bars)` does the same for times of your own.
- f805443: The wheel and the trackpad. A sideways wheel, two fingers swiped sideways on a trackpad, or Shift + wheel moves the chart by as far as it went: it did nothing before. A swipe that is plainly sideways does not zoom on the little it strays up or down. One wheel event zooms a notch at most (a tenth of the bars' width), so a free-spinning wheel zooms in steps and not in one jump, and a browser that tells the wheel in lines zooms a notch for a notch. Over the price axis the wheel scales the price, a notch as a drag of 15 px along it, where it zoomed the time scale. A double-click on the time axis puts the bars back at the width the chart opened at, at the newest ones (`resetTimeScale()`), where it showed every bar loaded; `fitContent()` still does that.

### Patch Changes

- 3008d52: The fields of the widget's dialogs and of its alert form are as tall as the buttons beside them (`--tcw-control-h`: 28 px, 32 under a finger), where they were 30, 32 and 34 px in one dialog. The order ticket's fields stay at 36 px, its expiry's date and time with them.
- 3f87075: The widget's dialogs grow with a wide screen, as its type and its buttons do: on a 4K screen the symbol search was still a laptop's size, ten rows in a third of the screen's height. The symbol search, the indicators and the shortcuts are taller too on a tall screen, for more rows. In a right-to-left widget the search writes a day's change with its sign in front.
- a3c6d55: A drawing's handles and its toolbar. Over a handle of the selected drawing the cursor says which way it goes: up and down or across for one that goes one way (the middle of a rectangle's side, a horizontal or a vertical line), the move cursor for one that goes anywhere; a tool of your own is read the same way, from its `moveHandle`. In the widget the toolbar over a selected drawing goes while a press on the chart is dragged and comes back when it ends, so it is never over what is dragged, and the place it was dragged to by its grip is kept in this browser for the next visit (a double-click on the grip forgets it).
- 7a10488: The last price is in its bar's colour. Its line and tag take the up or the down colour as the chart type in use draws its newest bar, so the tag and the bar beside it are one colour: from the bar's own open on candles, bars, Heikin Ashi and Renko, from the close before on hollow candles, columns, HLC bars and equivolume. They were measured from the close before on every type: a candle that opened on a gap and sold off had a green tag beside it, and a chart's first bars always a green one. A line or an area is measured from the close before as it was, and so is a price no bar shown closed at (a trade in hours that are hidden, a `setCurrentPrice` away from the newest bar's close).
- 617371c: A pane's divider lights under the pointer: the line between two panes is under a soft band where a press would resize the pane, and while it is dragged, so a finger sees which divider it took. Only the cursor said so before.
- b417f9b: The figures on the chart's axes are plain. The last price's tag, an indicator's, an order's and a pane's were written bold, the crosshair's price and time at 600, the scales' own labels at 500 and the figures of the card beside the crosshair at 500 and 600: a column of heavy type, each tag wider than the labels around it. They are all at 400 now; a tag's fill, its outline or a figure's colour says what it is. On the time axis a new day, month or year alone stays strong. The price axis is measured in the same plain font, so it is a few pixels narrower where a tag set its width. The card names the volume "Vol", as the legend does. `axisFigureFont` and `axisTagSize` are exported from `@tradecanvas/core` for what draws on an axis of its own.
- 195343f: Reading the axes. On the time axis only the largest step on view is strong (a year among months, a month among days, a day among times), where every new day, month and year was: a daily chart's axis is no longer a row of bold day numbers. The time left in the bar has two digits of minutes (`04:25`), so its width holds as it counts down. A percent scale writes a fall with a minus sign (U+2212), as wide as the plus, and `formatPriceScaleLabel` returns it so. The crosshair's time writes the seconds of bars less than a minute apart, which read the same before, and the year of a bar that is not of the newest bar's year.
- 8ac1900: A widget in a narrow column (a chart among five or six across `ChartWidgetGrid`, or four across on a tablet) keeps its symbol's name on its toolbar. The chart's own controls took the bar and left the symbol's button 16 px wide, with no letter in it. A bar out of room now lets its dividers go and keeps room for a ticker, then puts Compare, the symbol's info and Indicators under "More", one at a time; the symbol's button goes as narrow as a button only when that is not enough. Under a finger, Indicators and Compare are a finger's press wide with their icon alone (they were 30 px). The status bar there keeps "More" whole: the clock shows its time alone when "More" has no room beside it, its zone left to the zones' menu and to screen readers.
- Updated dependencies [8066256]
- Updated dependencies [c232e11]
- Updated dependencies [4cc54e0]
- Updated dependencies [a9dd138]
- Updated dependencies [7137261]
- Updated dependencies [d28c90a]
- Updated dependencies [fcb5361]
- Updated dependencies [e9b6aa2]
- Updated dependencies [2e25b2b]
- Updated dependencies [e5355c9]
- Updated dependencies [ab250ab]
- Updated dependencies [e64dcb7]
- Updated dependencies [a3c6d55]
- Updated dependencies [7a10488]
- Updated dependencies [1dc8a46]
- Updated dependencies [7dc5f5b]
- Updated dependencies [4cc54e0]
- Updated dependencies [617371c]
- Updated dependencies [c232e11]
- Updated dependencies [b417f9b]
- Updated dependencies [652daa8]
- Updated dependencies [195343f]
- Updated dependencies [4bc00ca]
- Updated dependencies [f805443]
  - @tradecanvas/commons@3.19.0
  - @tradecanvas/core@3.19.0

## 3.18.0

### Minor Changes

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

### Patch Changes

- 93f6b7b: A bar whose prices are not numbers is no bar. Prices given as text (`"101.5"`, as a feed's JSON often has them) or as `null` passed for prices: the bars loaded, and no chart type drew them, a plot with no bars and no price axis. They are left out now by every write (`setData`, `appendBar`, `updateBar`…), like a bar with a price that is `NaN`. When `setData` leaves bars out it says so in the console: how many of how many, and what a bar needs. Convert a feed's text to numbers before giving the bars.
- a3fe13e: In a `ChartWidgetGrid` of several charts, the ring round the active chart shows on all four sides. It was drawn under that chart's own toolbar, which hid its top side and the start of the two beside it.
- e97537a: A number between a − and a + is one field in every look. In Modern, Print, Studio, Terminal, Capsule and Desk the figure of a stepper (the order ticket's quantity and prices, the bracket bar's quantity, the quantity between Sell and Buy) kept an edge, a corner and a focus line of its own inside the stepper's: a box in a box. It has the stepper's alone now, as in Graphite.

  With `ui.intervals: 'segmented'` (Studio, Capsule) the interval buttons take a finger's press on a tablet: 32 px of each, where they had the 26 px they are drawn at.

- Updated dependencies [148fecb]
  - @tradecanvas/core@3.18.0
  - @tradecanvas/commons@3.18.0

## 3.17.1

### Patch Changes

- Updated dependencies [297fd5d]
  - @tradecanvas/core@3.17.1
  - @tradecanvas/commons@3.17.1

## 3.17.0

### Minor Changes

- 67d1e25: A compare is changed from the legend: a compare line's row has a settings button with a menu to show it another way and to draw its line in another colour, and a compare that is an indicator offers the other ways in its more menu. `chart.setCompareColor(id, color)` redraws a compare line in another colour, told as `compareChange` with `change: 'color'`. Where the compare lines at their prices go is the widget setting `compareScale`, in the Settings and kept with the others. Compares are named alike in the legend: a symbol on its own scale or pane by its ticker, its price in a percent compare's decimals; a spread and a ratio by what they take from what ("BTCUSDT − ETHUSDT", "BTCUSDT / ETHUSDT"); a correlation of returns as the compare dialog names it.

  A legend name too long for its row ends in an ellipsis before the row's buttons.

- 91f0e58: The left price scale is dragged and right-clicked on its own. While it reads lines of its own (compare lines, overlays on it), a drag on it stretches it and leaves the price scale as it is, where it did nothing; a double-click on it, or the new `chart.resetLeftPriceScale()`, fits it again. The stretch stays while its lines scroll off screen and back; other lines on it start as fit. A right-click there gives `chartContextMenu` the area `'priceAxis'` with `side: 'left'` and no price, and `ChartWidget` opens the left scale's own menu: its reset, where the compare lines go (by their prices, all on the left scale or all on the price scale, offered on the price axis's menu too) and the settings. The left scale's labels give way to its tags, as the price scale's do, and a compare added on a scale of its own is tagged there as a compare line is, with the indicators' value tags off. On a percent or indexed scale the last price's tag reads as the scale does, not in price. In core, `AxisScaleCallback` and the axis double-click are given where the drag or click was, `IndicatorEngine.getLatestOverlayValues` takes `otherSymbolsOnly`, and `AxisStrips.left.scales` is true when the strip scales its own range.
- a59a6a6: The watchlist and the symbol sheets read better. A watchlist name with no room for its quote drops the quote whole, and so does every row of that quote ("DOGE" where it showed "DOGE/US…"); sorted rows move at most four times a second; a price with no decimals of its own is written in its feed's decimals, two at the least (60.21 where it showed 60.2100), and its column stays as wide as the widest price it has shown, so the columns no longer jump as prices tick; the Chg% column's name sorts the rows by their change. The watchlist's + opens a dialog titled "Add symbol" that ticks the symbols already in the list, where it said "Symbol search" and ticked the chart's symbol. On a phone the kinds' tabs of the symbol search and the compare dialog have a row of their own, where the exchanges' list covered the last ones. On the dark look a coin's logo sits on a light disc, where a logo drawn dark (XRP, NEAR, APT) faded into the row.

### Patch Changes

- 00b674f: The account panel writes another symbol's prices in that symbol's decimals: its own (`pricePrecision`) where the symbol's information has them, else as many as its prices have, where the chart's decimals wrote a coin's 0.00000382 as 0.00 on a BTCUSDT chart. Positions, orders, fills and the log alike. ChartWidget saves the chart as an image at once with Alt+S (switch `hotkeys.screenshot`), written beside Save image in the camera's menu, in the command palette and on the shortcut sheet.
- 97e3e93: Reset chart view (Alt+R) goes back to the view the chart opened on, the newest bars at the opening width, where it zoomed out to every bar loaded; `chart.resetTimeScale()` does it on a `Chart`, and `Viewport.getOpeningSlot()` gives that width. On a plot under 480 px the order book's lane takes a fifth, and with the book on, the volume profile and the book together take at most a third, so the newest candles stay in view on a phone. No axis label shows half covered: the crosshair's, a drawing's and the time zone's tags clear the time labels under them, a pane's scale writes no label over its border, and the widget's notes stand clear of the time axis. The toolbar's camera opens a menu (save, copy, print, PDF), names the image after the symbol and interval and says it was saved. The replay's status dot is a play mark.
- fb70fe5: The widget's money (the order ticket's value, risk, reward and what the account has free, and the account panel's figures) is written in no more decimals than its currency has. The order's value, risk and reward take the market's currency (`setMarket`), else the account's; what the account has free and the account panel's figures take the account's, whatever the chart shows. A HOSE order read "2,640,000.00" where dong have no cents; it reads "2,640,000", as it did with prices written in dong. The order's money in a currency with cents keeps the price step's decimals, two at most; the account's money in a named currency takes that currency's, so a USD account reads "500.00" where an integer price step wrote "500".
- 33fc261: A replay shows "Replay" in the status bar with its own dot, not the live one. A toolbar switch that is on is filled as the sidebar's tool that is on. The watchlist's lists menu closes on Escape and on a press outside it, the + beside it included. The indicators' count sits on the Indicators button's icon and moves no button. The symbol search reads the quote of a pair written with a mark (`ETH/USD`, `XBT-USD`).
- 84286aa: The symbol search lists your symbols that match as you type while a feed's search runs, shows a turning ring while it does, and puts the symbols on the chart's exchange that start with what was typed first, those quoted as the chart's symbol before the rest, so Enter keeps the chart on its exchange and its quote. A bar of the last symbol's stream no longer ends the loading state of a slow switch. A control that a closed dialog left focus or the pointer on shows no tooltip until the pointer moves on.
- Updated dependencies [97e3e93]
- Updated dependencies [67d1e25]
- Updated dependencies [91f0e58]
  - @tradecanvas/core@3.17.0
  - @tradecanvas/commons@3.17.0

## 3.16.0

### Minor Changes

- 84d7b8c: Compare lines far from the chart's prices go on the left price scale. On a regular or logarithmic scale a compare line (`chart.addCompareSymbol`) far from the bars' prices on screen is now read on the left price scale, which shows by itself, is fit to the compare lines there alone and tags each one's latest close, and the price scale is left to the chart's own bars. A symbol far from the chart's price (ETH at 1,600 beside BTC at 45,000) was drawn on the one scale with the bars, as a flat line under them, with the bars squeezed into the top and the scale padded under zero. A line near the bars' prices (one market on two exchanges) still shares the price scale with them: each line is placed by its own prices, sharing when the bars would keep at least 40% of a scale fit to them and the line (a quiet line within their prices always does) and leaving under 25%, so a scroll does not throw it from side to side. `chart.setCompareScale('left' | 'right' | 'auto')` puts every line on one side or places each (`'auto'`, the default); `getCompareScale()` says which, and the `CompareScale` type names them. Rebased lines on a percentage or indexed-to-100 scale stay on that scale. The left scale takes no room under zero when nothing on it is under zero, for left-scale overlays too, and, with only compare lines on it, reads on a log scale or upside down when the price scale does. In `@tradecanvas/core`, `CompareRenderer.setOwnScale(ids)` names the lines on a scale of their own (`onOwnScale(id)` asks), `render` takes the scale they are read on, which `RenderContext.compareViewport` gives, `getPriceRange` takes `'own'` or `'shared'` to range those lines or the rest, and `getSymbolRange(id, …)` ranges one.

### Patch Changes

- Updated dependencies [84d7b8c]
  - @tradecanvas/core@3.16.0
  - @tradecanvas/commons@3.16.0

## 3.15.0

### Minor Changes

- 5574ea9: Compare lines follow the price scale: at their own prices on a regular or logarithmic scale, the chart's first, and rebased on a percentage or indexed-to-100 scale. A line added with `chart.addCompareSymbol` on a regular scale was rebased onto the chart's own price, and turning % off after a percent compare in ChartWidget left it so, which read on the price axis as a price the other symbol never had. `setCompareMode('percent')` keeps the rebased line on a price scale, until the scale changes. The MCP server's migration note for an extra line says so.

### Patch Changes

- 4336908: A percent price scale keeps its baseline while the chart is dragged. The baseline was the first bar on screen at every frame, so each time a bar crossed the left edge the percent labels, the percent compare lines and a pane in percent stepped to a new start, and the compare lines jumped about against the bars. It now stays at the bar it was on until the drag is over, a flick's coasting included, and then moves to the first bar on screen once. `PanHandler` takes an `onEnd` hook and gives `isPanning()`; `ViewportState.scaleBaseIndex` and `Viewport.setScaleBaseline(price, index)` name the bar the baseline is at, which `CompareRenderer` rebases on.
- Updated dependencies [4336908]
  - @tradecanvas/core@3.15.0
  - @tradecanvas/commons@3.15.0

## 3.14.1

### Patch Changes

- Updated dependencies [7dd49fd]
  - @tradecanvas/core@3.14.1
  - @tradecanvas/commons@3.14.1

## 3.14.0

### Minor Changes

- e0e98d6: Arrows as long as a value. A script's `arrows(title, { upColor, downColor, minLength, maxLength })` draws an arrow on each bar it is set on, `.set(value, color)`: up under the bar where the value is over 0, down over it where it is under, none at 0. The longest among the bars in view is `maxLength` px long (60 unless set) and the others in proportion, none under `minLength` (5 unless set), so the lengths change as the view moves. An indicator of one's own says the same on a markers plot of arrows in its descriptor: `length: { by, min, max }`, where `by` names the output field that holds each bar's measure; two plots that name one field are on one scale.

  `ScriptOutput` and `ScriptDeclarations` gain `arrows`.

- fbbdefe: A candle's wick and border in colours of their own. A script's candles take `wickColor` and `borderColor`, for every candle (`candles(title, { wickColor, borderColor })`) or for one bar (`.set(open, high, low, close, color, wickColor, borderColor)`): the wick is drawn over and under the body in its colour, and the border a pixel wide round the body, so a clear body with a border is a hollow candle. An indicator of one's own says the same in its plot's `candle` fields: `wickColor` and `borderColor` name the output fields that hold, on each bar, the place in the output's `palette` of each colour. A bar with neither is drawn as before.

  `CandleOutput` gains `wickColors` and `borderColors`, once a bar has one.

- 701fcc1: Candles of an indicator's own drawn as OHLC bars. A script's `candles(title, { shape: 'bar' })` draws a bar on each bar in place of a candle: a line from the low to the high, a tick to its left at the open and one to its right at the close, as the chart draws its own bars. An indicator of one's own says the same on a candles plot of its descriptor (`candleShape: 'bar'`). Colours, a bar's own colour, `offset` and `last` are as a candle's.
- a112318: The text an indicator draws can be monospaced, bold or italic, and a box's text can wrap. A label and a table's cell take `font: 'monospace'` (figures line up from one line to the next), `bold` and `italic`; a box takes `textFont`, `textBold` and `textItalic`, and with `textWrap: true` breaks its text into lines no wider than itself, at the spaces, and again as a zoom changes its width. In a script they go to `draw.label`, `draw.box` and a table's `cell`, and come from a worker as they do on the page.
- c56117f: A fill shaded from one colour to another. A script's fill takes a gradient on a bar, `fill(a, b).gradient(top, bottom, topColor, bottomColor)`: that bar's stretch is shaded up and down from `topColor` at the value `top` to `bottomColor` at the value `bottom`, and in each colour beyond its value. The two values need not be the plots', so a band can take the part of a wider gradient it stands in (an RSI's shade that fades out from 100 down to 70). A bar that asks for none is shaded plain, as before. An indicator of one's own says the same on a fill of its descriptor: `gradient: { top, bottom, topColor, bottomColor }` names the output fields that hold, on each bar, the two values and the places in the output's `palette` of the two colours.

  `FillOutput` gains `gradient`, once a bar asks for one.

- 8d7292e: A fill on the last bars only, and across the bars without a value. A script's `fill(a, b, { last: 20 })` shades the last twenty bars only and moves on as bars come; `fill(a, b, { acrossGaps: true })` goes on across the bars where one of its plots has no value, straight from the last bar that has both to the next one that does, in that bar's colour. An indicator of one's own says the same on a fill of its descriptor: `where` names an output field, and the fill is shaded only on the stretches that end on a bar with a number under it; `acrossGaps: true` shades across the gaps.
- a8bad54: A chart tells the alerts its indicators send themselves. The `indicatorAlert` event comes for each alert a script on the chart sends with `alert()`: `{ instanceId, id, name, time, message, title?, symbol?, timeframe? }`, once the bars that sent it have run, from a script run in a worker too. `ChartWidget` says each in a toast, and with its alert sound or notification when those are on.

  - None comes with the `alerts` feature off, in a replay, or on a chart type whose bars are not the market's own (Renko and the like). When many bars come at once (a reconnect's, a backfill's), only the last two tell theirs, and of many told at once the widget's first three sound or notify.
  - A script calculated again (a new theme, other inputs, bars that came late) does not send once a bar twice for the live bar. A run of your own made in another's place is told when that one sent: `new ScriptRun(script, params, { alertsSentAt: before.alertsSentAt })`.
  - An indicator of your own sends them through its host: keep the host `connect(host)` gives, and call `host.alert?.(config, [{ time, message, title? }])`.

- 5cf688c: An indicator sets how wide a level is drawn and how large a markers plot's marks are. In a script, `hline(70, { width: 2 })` draws the level 2 px wide (1 to 10) and `shape(title, { size: 16 })` draws each mark 16 px across (2 to 40). An indicator of your own says the same in its descriptor: `levelLooks: [{ price: 70, width: 2 }]`, and `size` on a plot of `kind: 'markers'`. A size the viewer sets in the indicator's settings is over the one declared; `'auto'` there is the declared one, or as wide as the bars allow with none.
- 3d30b36: A mark that is a character. A script's `shape(title, { char: 'B' })` draws that character on each marked bar in place of the shape, in the mark's colour; `size` is its height in px, and without one it is as high as the chart's words. The mark's `text` goes beyond it as before. An indicator of one's own says the same on a markers plot of its descriptor (`char`). In the indicator's settings the plot's own shape is named by the character; a viewer who picks another shape gets that shape.
- 9915de9: A mark's words in a colour of their own on each bar. A script's shape takes a third value on a bar, `.set(true, color, textColor)`: the words by that bar's mark, or in its label, are written in it, over the shape's `textColor`; a bar given none keeps that one. Words given a colour are written by a mark that is not seen too, so a `'transparent'` mark leaves its words alone on the bar. An indicator of one's own says the same on a markers plot of its descriptor: `textPaletteBy` names the output field that holds, on each bar, the place in the output's `palette` of its words' colour.

  `ShapeOutput` gains `textColors`, each bar's words' colour.

- 8222fc2: A plot's base, its joined dots and a line at its last value. A script's `plot(title, { kind: 'histogram', base: 50 })` grows its columns from 50, up from it and down from it, in place of zero, and its pane keeps 50 in view where it kept zero; an `'area'` with a `base` is shaded to it. `plot(title, { kind: 'dots', join: true })` draws a line through the dots too, broken where a bar has no value; the widget's indicator settings give that line a dash, as any line. `plot(title, { trackPrice: true })` draws a dotted line across the pane at the plot's last value, in the colour it has there: the last that has one among the last 500 places it draws, those past the last bar counted, and none when that value is off the pane.

  An indicator of your own declares them on a plot the same way: `IndicatorPlot` gains `base`, `join` and `trackPrice`. `paneValueRange` and `paneLogRange` take `keep`, values kept in view as zero is, and `plotBases(plots)` names what a list's histograms grow from.

### Patch Changes

- 7d9dcfd: Bars stay in time order, and a few states no longer outlive what they belong to:

  - `appendBar`, `appendBars` and `updateLastBar` place a bar by its time, as a stream's bar is placed. A bar at the last bar's time is that bar again, a later one is a new bar, and an older one is left out, price and all. Correct an older bar with `updateBar`. Give `updateLastBar` the forming bar at its own time, the time it opened: one stamped with each trade's time is now a new bar each time (a trade goes in with `updateLastBarFromTick`).
  - `setData` given bars out of order puts them in time order, one per time; of two at the same time it keeps the one given last.
  - A stream switched to another symbol or interval takes no bar or trade until the new series' history is in. Before, one the old series sent meanwhile was put on the end of the new one.
  - `setSymbol` takes back the session phase that was said for the last symbol, as a stream's symbol change does.
  - An alert that fired once, or ran out, stays done when its indicator is replaced and the alert moves to the new one; it keeps its id.
  - A `pricePrecision` that is not a whole number of decimals from 0 to 16 (from a symbol or a market) is rounded into that range, where it threw from every price written.
  - A script that names a symbol first on a bar a stream started (`request.bySymbol`) has that symbol asked for (`symbolSeriesRequest`).
  - An equity curve with a time no date can be draws, with no date written for it.

- 15b3293: ZigZag and Volume Profile no longer go through every bar on a live tick. They were the last two: each of the 138 built-in indicators now has a tick of its own. What still computes all the bars again is a setting or a tick that leaves no other way: a moving-average set given exponential averages, a Moving Average Channel drawn some bars back, a Volume Profile when the tick moves the highest or the lowest price, any of them when a bar before the last one was corrected.

  ZigZag keeps the swing as it was before the last bar and takes that bar again from there; the swing points the bar settled or left open are taken back and made again, wherever they are. Volume Profile keeps the rows of the bars before the last and adds the last bar to them. Its rows are cut between the lowest and the highest price of all the bars, so a tick that moves either computes all the bars again, as before.

  On 100,000 bars a tick of ZigZag took 0.4 ms and one of Volume Profile 0.7 ms; each takes 0.0006 ms now. The values are the same to the last digit.

- 489665b: Nothing is left running when a chart, a widget or a grid is used after `destroy()`:

  - `ChartWidgetGrid.setLayout` builds no charts, and `setActive`, `setTheme`, `setUI`, `setSync`, `setFeatures` and `restoreLayout` do nothing.
  - `ChartWidget.setSymbol` and `setTimeframe` open no connection.
  - `Chart.connect` and `Chart.connectExecution` connect to nothing.

  A `ChartWidget` given no container throws before it adds its stylesheet to the page. An adapter connected again without a disconnect closes its first socket: this covers `WebSocketAdapter` and the adapters built on it, and `BinanceAdapter`.

- 77da9d5: Keep a panned viewport in place when a stream reconnect snapshot or a bar correction lands during bar replay, instead of jumping back to the right edge. A view already resting at the right edge still follows it.
- 89227f1: A live tick no longer recomputes every bar of 20 more built-in indicators, the ones that carry a total or an average from each bar to the next: Accumulation/Distribution, Accumulative Swing Index, Anchored VWAP, Chaikin Oscillator, Elder Ray, Force Index, Keltner Channel, Negative and Positive Volume Index, Parabolic SAR, Percentage Price Oscillator, Price Volume Trend, Session VWAP, Smoothed Rate of Change, Supertrend, Triple EMA, TRIX, True Strength Index, Volume Delta and Williams A/D. Each keeps its state as it was before the last bar, and a tick takes that bar again from there: the steps all the bars take, so the same values to the last digit.

  On 100,000 bars a tick of one of them took 1.6 to 8 ms and takes 0.0005 to 0.004 ms now; the saving grows with the history. What all the bars compute is unchanged, and takes as long as it did. A bar corrected before the last one is computed in full, as before.

  `@tradecanvas/commons` exports `DAILY_SPACING_BARS`, the count of a series' first bars that `barsAreDaily` reads.

- 5e717d6: A live tick no longer recomputes every bar of 22 more built-in indicators. Twenty-one carry a smoothed average, a trailing stop or the last values of a line from each bar to the next: Alligator, Average Directional Index, Binary Wave, Chaikin Volatility, Chandelier Exit, Chop Zone, Connors RSI, Fisher Transform, Guppy Multiple Moving Average, Klinger Oscillator, Mass Index, MTF Moving Average, Pretty Good Oscillator, Relative Momentum Index, Relative Volatility Index, Schaff Trend Cycle, SMI Ergodic, Sonar, Stochastic Momentum Index, Stochastic RSI and Volatility Index. Each keeps its state as it was before the last bar, and a tick takes that bar again from there: the steps all the bars take, so the same values to the last digit. Ichimoku Cloud computes the end of the series alone, the lagging span of the bar the displacement back with it.

  On 100,000 bars a tick of one of them took 1 to 40 ms and takes 0.001 to 0.005 ms now (Ichimoku 0.03 ms); the saving grows with the history. What all the bars compute is unchanged. Computed in full on those bars, the 22 take 239 ms between them where they took 281: Average Directional Index, Alligator, Relative Volatility Index, Binary Wave and Guppy are faster, and six are slower by 0.4 to 3.4 ms (Stochastic RSI the most, 12.2 to 15.6 ms). A bar corrected before the last one is computed in full, as before.

- 3fb3e1d: A watchlist with sparklines (`watchlist: { sparkline: true }`) draws each row's sparkline once a frame. It was drawn on every quote, and read its canvas's size right after the row's figures were written, so the browser laid the widget out again for each quote: with a hundred rows given a quote each a frame, 94 ms of every frame in Chrome, which held the chart to about ten frames a second. It takes 0.6 ms a frame now, and the chart keeps the screen's rate. A sparkline's canvas is also no longer made again on every draw where the screen's pixel ratio is not a whole number.
- 148475a: The widget's panels write their numbers with formatters they keep. A watchlist row's price, move and change, a tape row's size, and the prices and figures of the depth ladder, the order ticket and the account panel where nothing sets the symbol's decimals were each written with `toLocaleString(locale, options)`, which makes a formatter for the one number. A tick to a watchlist row took 31 µs in Chrome and takes 2.7 µs; what is written is the same, letter for letter, in every number locale.
- e45feb0: A live tick no longer recomputes every bar of 33 more built-in indicators. Each is made of a fixed number of bars before a bar (a highest high, a sum, a simple or weighted average), so a tick now computes the end of the series alone, and gives the values all the bars give: Accelerator Oscillator, Aroon, Awesome Oscillator, Balance of Power, Chaikin Money Flow, Chande Momentum, Choppiness Index, Commodity Channel Index, Coppock Curve, Detrended Price Oscillator, Disparity Index, Donchian Channel, Ease of Movement, Hull Moving Average, Know Sure Thing, Linear Regression Channel, Money Flow Index, Moving Average Channel, Moving Average Double, Triple, Rainbow and Ribbon, Pivot Points, Price Oscillator, Qstick, Rate of Change, Relative Vigor Index, Standard Deviation, Standard Error Bands, Ultimate Oscillator, Volume Rate of Change, Vortex Indicator and Williams %R.

  On 100,000 bars a tick of one of them took 2 to 35 ms and takes 0.002 to 0.025 ms now; the saving grows with the history, and is small on a few thousand bars. The moving-average sets, ribbon and rainbow set to exponential averages, and a Moving Average Channel drawn some bars back, are computed in full on a tick as before.

- Updated dependencies [e0e98d6]
- Updated dependencies [1fb8c55]
- Updated dependencies [7d9dcfd]
- Updated dependencies [fbbdefe]
- Updated dependencies [701fcc1]
- Updated dependencies [a112318]
- Updated dependencies [c56117f]
- Updated dependencies [8d7292e]
- Updated dependencies [f663a89]
- Updated dependencies [a8bad54]
- Updated dependencies [15b3293]
- Updated dependencies [5cf688c]
- Updated dependencies [3d30b36]
- Updated dependencies [9915de9]
- Updated dependencies [489665b]
- Updated dependencies [8222fc2]
- Updated dependencies [89227f1]
- Updated dependencies [5e717d6]
- Updated dependencies [e45feb0]
  - @tradecanvas/core@3.14.0
  - @tradecanvas/commons@3.14.0

## 3.13.0

### Minor Changes

- 9726108: Symbols named as a script runs: `request.bySymbol(interval, setup, options)` gives `read(bar, symbol)`, which reads a symbol named on the bar (a list an input gives, gone through on each bar) as `request.security` with `{ symbol }` does. The chart asks for each symbol once the script has named it, on any bar, and runs the script again when its bars come; bars it already holds are read at once.

### Patch Changes

- @tradecanvas/commons@3.13.0
- @tradecanvas/core@3.13.0

## 3.12.0

### Minor Changes

- 35af249: A script reads the chart's colours (`chart.colors`: its theme's background and text) and the bars in view (`chart.visibleRange`: the times of the first and the last), and `bar.lastTime`. A script that reads the colours is run again in a new theme; one that reads the bars in view is told of them when it is added and a moment after the view stops moving, and run again then. An indicator of your own says `readsChartColors` or `readsVisibleRange` and reads `config.chartColors` or `config.visibleRange`.
- f184eae: The live bar's lower bars as they form: `chart.updateIntervalSeries(interval, bars, symbol?)` gives the bar at a lower interval still forming with its latest values and those after it, which take the place of the bars held from the first one's time on, and a script's `request.lower` runs only the chart's live bar again, its lower run going on from the last lower bar it ran (from the start when a bar before it changed, or bars of a chart bar before the live one changed or came). A script run in a worker is sent only those bars, with its tick. `ChartWidget` fetches the live bar's lower bars again while it moves, at most every 5 seconds, and not in a quiet market or a replay. `run.followIntervals(series)` does it for a run of your own.

### Patch Changes

- Updated dependencies [35af249]
- Updated dependencies [35af249]
  - @tradecanvas/commons@3.12.0
  - @tradecanvas/core@3.12.0

## 3.11.0

### Minor Changes

- f9013ab: A script reads inside each bar: `request.lower('1m', setup, { symbol? })` gives each chart bar a list of the values of the lower interval's bars that start in it, in time order, `setup`'s sums run over them one after another; a bar of days or longer holds those of its period. The chart asks the app for those bars with `intervalSeriesRequest` (`{ interval, symbol? }`) and computes the script again when `chart.setIntervalSeries(interval, bars, symbol?)` gives them; `ChartWidget` fetches them from its adapter. An indicator of your own names what it reads with `intervalsOf(config)` and is given it as `context.intervalSeries(interval, symbol?)`; `renderPriceChart` takes them as `intervalSeries`.

### Patch Changes

- Updated dependencies [f9013ab]
  - @tradecanvas/commons@3.11.0
  - @tradecanvas/core@3.11.0

## 3.10.0

### Minor Changes

- e9131d1: Candles an indicator draws of its own: a plot of `kind: 'candles'` draws a candle a bar from four fields, `key` the close and `candle: { open, high, low }` the rest (Heikin-Ashi of the prices in a pane, a spread's candles), coloured as any plot is; its pane is fitted to the highs and lows and its value is the close. A script draws them with `candles(title)` and `.set(open, high, low, close, color)`, with `offset` and `last` as a plot takes them.

### Patch Changes

- Updated dependencies [e9131d1]
  - @tradecanvas/commons@3.10.0
  - @tradecanvas/core@3.10.0

## 3.9.0

### Minor Changes

- 2b686e3: A script reads another symbol: `request.security(interval, setup, { symbol: 'ETHUSDT' })`, its bars cut into `interval`, or as they come with `null`, lined up with the chart's bars by time and read as a higher interval is (`atClose`, `live`); NaN while its bars are not there. The chart asks the app for them (`symbolSeriesRequest`) from the symbols the script's setup names, at most 40, and runs it again when `setSymbolSeries` gives them, also in a worker. An indicator of your own does the same with `symbolsOf(config)` and reads the bars in `calculate(data, config, context)` (`context.symbolSeries(symbol)`).

### Patch Changes

- Updated dependencies [2b686e3]
  - @tradecanvas/commons@3.9.0
  - @tradecanvas/core@3.9.0

## 3.8.0

### Minor Changes

- d94e029: Say where the market's day stands with `chart.setSessionPhase`: `'regular'`, `'premarket'`, `'postmarket'`, `'overnight'`, `'auction'`, `'closed'`, `'halted'` or `'maintenance'`, with a `reason` and an `until` if known. It wins over the symbol's hours: `ChartWidget`'s status bar and symbol info say it, a feed quiet in an auction, a halt or maintenance is not called stalled, and while trading is halted or in maintenance the order ticket sends no market order and a position is not closed or reversed, each with a note. Orders at a price still go. The phase is the symbol's: another symbol starts with none. `getSessionPhase()`, the `sessionPhaseChange` event, and `readSessionPhase` and `stopsMarketOrders` in `@tradecanvas/commons` come with it.

### Patch Changes

- Updated dependencies [d94e029]
  - @tradecanvas/commons@3.8.0
  - @tradecanvas/core@3.8.0

## 3.7.0

### Minor Changes

- 2d38490: The order book on the plot keeps its own lane by the price axis: the newest bars rest left of it (`depthOverlay.room: false` keeps the old layout) and the volume profile ends left of it. A card under the pointer reads the book's level there (side, price, size, total) and the liquidity heatmap's cell there (side, price, size, time); `depthOverlay.readout` and `readoutLabels` set it. The widget's heatmap switch says the heatmap builds from the moment the chart opens.
- abe1ad8: A book from snapshots and numbered deltas: `chart.setBookSnapshot` takes the whole book and `chart.applyBookDelta` each change, as an exchange's depth stream sends them (also on `ChartWidget`); another symbol shown forgets the book. The book is drawn on the overlay, the ladder and the heatmap once a frame (`bookUpdate`). Changes that come while the book waits for a snapshot are held and put in after it; a change after a gap is not put in, and `bookGap` is told. A snapshot or change naming another `symbol` than the one shown is refused. While the book waits, or `chart.setDepthStale(true)` says its feed is quiet or reconnecting, the book and the heatmap's newest column are drawn faint and the ladder dimmed with a note (`bookStale`, `getBookState()`); the widget says so from its feed's health by itself.
- 1c85480: Where an order stands with its broker: `TradingOrder.state` (`'submitted'`, `'working'`, `'triggered'` or `'rejected'`) and `rejectReason`. The order's tag says "Sent", "Triggered" or "Rejected" with the start of the reason, and the widget's account panel writes the state beside its type, with the whole reason. The widget's Log writes a refusal once, with the reason, also when the adapter raises an `executionError` for it as well (named by the new `orderId`, or by `clientOrderId`, now on `TradingOrder` too). An order sent or refused waits at no price: its lines and its price on the axis are drawn faint while its tag stays readable, it cannot be dragged, and the depth ladder does not mark it (`isOffBook`). The paper account marks a stop-limit `'triggered'` once its stop is reached.
- 298110a: A paper account fills a market order at the quote: a buy at the ask, a sell at the bid, as the chart's buttons and the order ticket show it, where it filled at the last trade. A position closed or reversed by hand goes at the side that takes it out (a long at the bid). `PaperExecutionAdapter.setQuote({ bid, ask }, symbol?)` gives it the quote, and `null` takes it back; without both sides, or with a bid over its ask, a market order fills at the last price, as before. Limit orders, stops and what positions are worth stay on the last price. A chart tells the account connected to it the quote it shows, of the symbol it shows (`ExecutionAdapter.setQuote`, optional), and takes it back when another symbol is shown, when its stream is disconnected and during a replay.
- 4213d41: Shut while its order was on its way, the order ticket keeps what was typed until the broker answers. A refusal then stays as a note until it is closed, with "Reopen ticket", which opens the ticket on what was typed and says why it was refused. An order taken keeps nothing.

### Patch Changes

- 320664b: An indicator's labels on the price pane keep clear of the legend, as its tables do: a label the legend would cover goes to its point's other side, else beside it, else under the legend. A plugin's `render` is told the boxes to keep clear of (`context.keepOut`) and the labels moved under them (`context.labelsUnder`).
- abe1ad8: The depth ladder's rows take a finger's press on a tablet: under a finger on a wide screen a row was 21 px tall, under the 32 px a press that places an order needs; it is a control's height now, as on a phone.
- 7e36aba: With the liquidity heatmap on, the volume profile's rows are drawn whole in the theme's secondary text colour instead of the rising and falling candles' colours, which are the heatmap's bids and asks: the rows no longer read as more of the book. Before the heatmap has a book to draw, the profile keeps its colours. The pointer's layer is no longer painted again on each new bar when the book's card is off (`depthOverlay.readout: false`).
- 52cbc1e: An indicator that paints the bars draws its own labels, boxes and fills once a frame, not twice. With the newest bar on view, a plot that changes width (a panel opened beside it, a window resized) keeps its right edge, so the newest bars stay in view. Ichimoku's cloud past the latest bar is in its output's `ahead`, as any indicator's; `meta.ahead` still holds it.
- Updated dependencies [2d38490]
- Updated dependencies [abe1ad8]
- Updated dependencies [320664b]
- Updated dependencies [1c85480]
- Updated dependencies [298110a]
- Updated dependencies [7e36aba]
- Updated dependencies [52cbc1e]
  - @tradecanvas/commons@3.7.0
  - @tradecanvas/core@3.7.0

## 3.6.0

### Minor Changes

- f765a3c: `chart.whenIndicatorsReady()` and `Chart.preloadIndicators(ids?)`: in 3.x a chart has every built-in indicator's code at once and both resolve at once. From 4.0 a chart will load each built-in's code the first time one is added, its output `pending` till then: awaiting `whenIndicatorsReady()` before reading an indicator's values keeps the read right through it. In `@tradecanvas/core`, `registerBuiltInIndicatorsOnDemand(engine)` registers the built-ins that way already, for an engine of your own, `preloadBuiltInIndicators(ids?)` loads their code, and `IndicatorEngine.whenPluginsLoaded()` waits for it. `@tradecanvas/core` is published a file per module, so that a bundler leaves out more of what a page never uses.
- f81fffa: `ChartWidget` loads less as a page opens: its stylesheet comes written short (the widget's own CSS, a third of its code before), and the dock's alerts, objects, symbol info, tape and depth ladder, the order ticket and the account panel load their code the first time they open, as the larger dialogs do, or once the page is idle. `new ChartWidget()` brings in 458 kB gzipped where it was 504. `ChartWidget.preload()` loads that code at once, for a page that opens a panel from code as it starts.

### Patch Changes

- Updated dependencies [f765a3c]
  - @tradecanvas/core@3.6.0
  - @tradecanvas/commons@3.6.0

## 3.5.0

### Minor Changes

- 6789360: Indicators may draw tables in a place of their pane (`{ kind: 'table', position: 'top-right', columns, rows, cells }`), clear of the legend and of one another, over every indicator's lines; lines through many points (`kind: 'polyline'`, curved, closed or filled); and the space between two lines (`kind: 'lineFill'`). Their labels may stand to the left or right of their point (`position`), their boxes be carried on to the pane's edge (`extend`) with text of a size and in a place asked (`textSize`, `align`, `verticalAlign`), and the text of either be of several lines.

### Patch Changes

- Updated dependencies [6789360]
  - @tradecanvas/commons@3.5.0
  - @tradecanvas/core@3.5.0

## 3.4.0

### Minor Changes

- b7a6b5f: `chart.createAlert(request)` sets an alert by name: on the price, an indicator's line or a moment it says, against a value, another line or a drawing, with how often it fires (`trigger`: `'once'`, `'oncePerBar'`, `'oncePerBarClose'`, `'everyTime'`), an end and a message; `chart.updateAlert(id, patch)` changes one. An indicator's line can cross a drawing, in the price pane or in its own. `alertTriggered` also says `value`, `time`, `symbol` and `timeframe`. In the widget, `Add alert` in an indicator's or a drawing's menu opens the alerts panel on its form, filled for it, and `widget.openAlertForm(request)` does it from code; a drawing's alert is no longer added at once. `AlertManager.checkChannels` also checks the alerts on drawings that watch the channels it is given.
- 8cfb54c: Indicators may draw past the last bar (`IndicatorOutput.ahead`, values at the bars after it), write by their marks (`text` and `textColor` on a markers plot) and mark with four more shapes: `'cross'`, `'xCross'`, and the labels `'labelUp'` and `'labelDown'`, which hold the words. They are told the chart's symbol (`config.symbol`: ticker, smallest step, currency and what else `setSymbolInfo`, the stream or `setMarket` says); one that says `readsSymbol: true` is computed again when it changes.

### Patch Changes

- Updated dependencies [b7a6b5f]
- Updated dependencies [8cfb54c]
  - @tradecanvas/commons@3.4.0
  - @tradecanvas/core@3.4.0

## 3.3.0

### Minor Changes

- 7505f51: `chart.replaceIndicator(plugin)` puts a new version of an indicator in the place of the old in every instance, as one edited and run again: the instance keeps its id, pane, size, order, style, levels, visibility and the inputs the new version takes, and the alerts and indicators on its lines follow each line by its title. An output that comes later (`IndicatorOutput.pending`) takes the place once it is in; the old one is drawn till then. `indicatorChange` says `'plugin'`, with the lines that are gone in `lostLines`. A plugin registered over while an indicator is still drawn by it stays connected until nothing draws it.

### Patch Changes

- d3112fc: On Renko, Kagi and the like, indicators stay on the bricks drawn when the exchange's zone changes, a streamed bar comes or a bar is corrected: they were computed on the bars under them, until the next frame or, for the zone, until the next bar. With the indicator worker on, `getIndicatorOutput` right after a change of zone or interval no longer gives the values from before it.
- Updated dependencies [d3112fc]
- Updated dependencies [7505f51]
  - @tradecanvas/core@3.3.0
  - @tradecanvas/commons@3.3.0

## 3.2.0

### Minor Changes

- 8ec6426: Indicators are told the chart's interval (`config.interval`), and one whose descriptor says `readsInterval: true` is computed again when it changes. Scripts read it, and the exchange's zone, from `chart` in `setup` (`chart.interval`, `chart.timeZone`).

### Patch Changes

- Updated dependencies [8ec6426]
  - @tradecanvas/commons@3.2.0
  - @tradecanvas/core@3.2.0

## 3.1.0

### Minor Changes

- f7ba33c: Two plot kinds: `'area'`, a line with the space down to zero shaded under it, and `'barColor'`, which paints the price bars it has a value at in its colour (one a bar with `colorBy` or `paletteBy`), over candles and OHLC bars, right after them and under every indicator's lines. An overlay's render context carries the bars' shape (`barShape`), and `IndicatorLayer` gains `'bars'`.
- f0cb2dd: Indicators can say moments a viewer can set an alert on: a descriptor's `alertConditions` names output fields that are 1 where a condition holds. The widget's alert form lists each as "<name>: <title>", asks nothing more of it, and the alert fires as the condition turns true, with its own message unless one is typed. `defineIndicator` takes `alertConditions` too.
- 82d6c2c: An indicator's plots and fills can be coloured bar by bar: `colorBy` names an output field with the index of the style colour for each bar, `paletteBy` one that indexes the output's own `palette`. A new plot kind, `'background'`, shades the pane behind each bar with a value, drawn behind the candles (with Canvas 2D and WebGL alike) and the pane's levels, at the plot's `opacity` (0.1 by default). Marks can sit at the top or the bottom of any pane (`position: 'top'`, `'bottom'`).

  A fill in a colour that is see-through of its own (`#rrggbbaa`, `rgba()`) now keeps that alpha, times its `opacity`: such a fill is fainter than before, where its alpha was replaced by the `opacity`. A plugin with background plots that draws its own `render` passes the render context's `layer` on to `super.render`, or its backgrounds are drawn twice.

- 7357738: An indicator computed somewhere else (a worker, a server) can say when its output is in: `connect(host)` on the plugin is called once for each chart it is registered with, and `host.recompute(config)` has that chart calculate the instance again, with the indicators that read it, and draw them. `release(config)` tells it an instance is gone.
- 599f3ed: An indicator can draw labels, lines and boxes of its own: an output's `drawings` (`IndicatorDrawing`, at `{ bar, value }` points) are drawn over its plots on its scale. A label is a bubble pointing at its point, or text alone; a line can be carried on to the pane's edge; a box can be filled and hold text. They show and hide with the indicator, and no layout saves them.
- 6d44790: The widget's navigation over the chart has a button to the latest bar, after the scroll buttons: back to the newest bars in one press, the zoom kept. A new icon, `toLatest`, draws it.

### Patch Changes

- e788225: The toolbar's menus (Trade among them) open over the order ticket when it is shown in the dock; they went under it.
- Updated dependencies [f7ba33c]
- Updated dependencies [7dd9dee]
- Updated dependencies [f0cb2dd]
- Updated dependencies [82d6c2c]
- Updated dependencies [7357738]
- Updated dependencies [599f3ed]
- Updated dependencies [a99383e]
- Updated dependencies [6d44790]
- Updated dependencies [a1526df]
  - @tradecanvas/commons@3.1.0
  - @tradecanvas/core@3.1.0

## 3.0.0

### Major Changes

- 911facf: **Breaking:** with an execution adapter connected, a confirmed bracket now goes to it as one order when `brackets` is left out (`'place'`), where it stayed the `bracketPlace` event with a warning in the console. An app that places the event's bracket itself connects with `connectExecution(adapter, { brackets: 'event' })`.

  A bracket has a size: `chart.startBracket(side, entry, size)` takes `{ quantity }`, or `{ risk, quantityStep, multiplier }` for the quantity that loses `risk` at the stop, which follows the lines as they are dragged. The quantity is written on the entry's tag and sent with `bracketPlace`. With an adapter that places brackets, `confirmBracket()` does not confirm one with no quantity: it returns false, `executionError` says why (`reason: 'noQuantity'`), and the bracket stays to be given a size. `chart.setBracketSize(size)` and `chart.getBracket()` change and read the bracket being placed, and `bracketQuantity(bracket, size)` is the sum on its own. The widget's bracket bar has a quantity field (the quantity last typed, else the market's lot), and `widget.startBracket(side, size)` takes a size.

- 3424cac: The Graphite look, and the widget's default: neutral grounds in dark and light, one corner of 3 px, controls on five heights, what is picked on a lighter ground with amber kept for what you act on. `GRAPHITE_DARK_THEME` and `GRAPHITE_LIGHT_THEME` are exported. `ui: 'modern'` keeps the look before it. The order ticket's button names the order ("Buy 100 HPG") with the order's value over it, and a position's Reverse and Close buttons come right after its P&L.
- a710c22: **Breaking:** `PaperExecutionAdapter` no longer fills a `stopLimit` order at its stop: once the stop is reached it becomes a limit order at its `price`, and fills only within that limit. `TimeInForce` has three more members (`'gtd'`, `'ioc'`, `'fok'`), which code that handles every member needs.

  Orders say more: `ocoGroup` names a group of which one cancels the others (the paper account cancels the rest when one fills, and the tags read OCO), and `timeInForce` takes `'gtd'` with an `expireTime`, `'ioc'` and `'fok'`. `new PaperExecutionAdapter({ positions: 'net' })` keeps one net position: fills the same way average in, fills the other way take from it and realise that part, and a larger one turns it round.

- 57d5697: The widget's order ticket opens as a page of the dock, beside the chart, where it was a dialog over it: it hides no price and stays for the next order. `ticketPlace: 'dialog'` keeps the dialog, and a phone or a widget with no dock has it as before. `'orderTicket'` is a new `WidgetPanel`.
- 7d320ac: The Vietnamese share presets (`MARKET_HOSE`, `MARKET_HOSE_ETF`, `MARKET_HNX`, `MARKET_UPCOM`) say what their prices are worth: a `contractMultiplier` of 1,000, so an order's value and a position's profit read in dong (100 shares at 26.40 are 2,640,000, not 2,640). Money is counted by the market's multiplier wherever the chart counts it: the amounts on its trading tags, the quantity a position drawing's risk buys, a bracket sized by `risk`, and a `PaperExecutionAdapter` given no `multiplier` of its own, which takes the market's from the chart it is connected to. `scaleMarketPrices` divides the multiplier by its factor, and `positionLevels(drawing, multiplier)` takes the market's.

### Minor Changes

- 2c9573d: `chart.setPriceLimits({ ceiling, floor, reference })` takes the day's limits as the broker or the exchange gives them for the symbol, over what the market's percentages make of a reference. The widget's order ticket shows the ceiling, the reference and the floor over its price, each a press that sets the price, in the order `priceLimitOrder` gives.
- c2ca355: `ChartWidget` takes a broker's rules for orders (`orderRules`, `widget.setOrderRules`): the kinds of order by the exchange's own names (HOSE: LO, ATO, ATC, MP), the times in force taken and the lot, over the market's preset. The exchange's name goes with the order as `exchangeType`, which `PaperExecutionAdapter` keeps.
- 97b23f2: A filled tag on the price axis (the last price, a quote, an indicator's value) is filled a shade deeper where its ink would not read on it at 4.5:1. In the themes that outline the values on their axis (`Theme.valueTagsOutlined`, the Graphite themes), the bid, ask, high and low tags are outlined too. The chart's smaller type (limit tags, pane titles, alert and signal labels, the measure tool) follows the theme's small size, and the crosshair's percentage is no longer written with the last price switched off.
- aa3d83e: The ink on a filled tag of the chart (the last price, an indicator's value, a mark) is chosen by contrast with its fill, in every theme: dark ink on the candles' green and red, where white was under 3:1. In the Graphite themes an indicator's value tags on the price axis are outlined, so the last price is the one block of colour there (`Theme.valueTagsOutlined`; the `axis.price.valueTagsOutlined` style key is over it), and the chart's small type is 12 px, as the legend's prices are.
- 0255b1c: Six more chart types, 24 in all: `columns` (a column up to each close), `hlcBars` (high, low and close, with no open), `stepArea` (the step line, filled), `spline` (a smooth curve through the closes that never goes past a high or low close), `dots` (a dot at each close) and `smoothedHeikinAshi` (Heikin-Ashi of prices averaged over `chartTypeOptions.smoothedHeikinAshi.period` bars first, 10). Columns, HLC bars and the candles take the candles' colours, the lines the line's; the widget's chart type menu lists them and its settings set the smoothed Heikin-Ashi's length, in 30 languages.
- ff55699: The crosshair's price on the axis can say how far it is from the last price, in percent: the `crosshair.labelChange` style key, on in the Graphite themes (`Theme.crosshairChange`). The card beside the crosshair and a pinned bar's card are set in the theme's small size and face, where they had sizes and a face of their own, and take a widget look's ground, edge and shadow through `--tcw-chart-card-*`.
- e2b7b78: While the chart shows the exchange's time, its day lines fall at the open of a session that runs past midnight (17:00 for CME's), where Session VWAP and the session volume profile start again, not at midnight.
- de238f7: Graphite follows a design file (`DESIGN.md` in the repository): a field in focus changes its own line and draws no ring, the account panel's totals are a muted name and its figure with the open profit first, a tab's count is a plain number, New order has no border, and a single time in force reads as text. A total in the account panel is three parts for CSS (`tcw-account-total-name`, `tcw-account-total-sep`, `tcw-account-total-figure`). The other looks are unchanged.
- 8591bff: Divergences: `addIndicator('rsidiv')` is the RSI with a line between its two turns wherever the price went on and the RSI did not, and a mark at the second; `hidden: 1` adds the hidden ones. `detectDivergences(bars, line, options)` reads any line with one value a bar.
- 5453906: Fair value gaps: `addIndicator('fvg')` draws a box over the prices three bars left traded by the middle one alone, to the right edge while the gap is open; `showFilled: 1` keeps the filled ones and `minPercent` leaves out the small ones. `detectFairValueGaps(bars)` gives them all with no chart.
- a02e56c: Six more finance charts, twenty in all, for options and portfolios: `PayoffChart` (what an options position makes or loses at expiry, with its breakevens and the price now; `payoffStats` and `optionPayoff` give the numbers), `CurveChart` (values against a strike or a tenor: a volatility smile, a term structure, a yield curve), `BoxPlotChart` (quartiles, whiskers and outliers for each group; `boxPlotStats`), `RadarChart` (several measures on spokes, a shape a series), `SunburstChart` (parts inside parts, a ring a level, with a click) and `StackedAreaChart` (series one on another, or as shares with `normalized`). Each reads out under the pointer, takes `theme`, `font`, `locale` and `ariaLabel`, and is in the MCP server's `list_finance_charts`.
- 155c3c2: A position's value before expiry, clicks on a box plot and a radar, and 3D charts turned from the keyboard. `PayoffChart` takes a `model` (`{ daysToExpiry, volatility, rate?, dividendYield? }`) and draws a second, dashed line: what the legs make or lose with that many days to go, each option priced as a European one by Black-Scholes; `positionValue` and `optionPrice` are the sums. `BoxPlotChart` has `onBoxClick(group, stats)` and `RadarChart` `onAxisClick({ axis, index, values })`. `SurfaceChart` and `Bar3DChart` are reached with Tab: the arrows turn and tilt them, Home goes back, and a screen reader is told where the chart is seen from (`describeView` for your words); a chart that turns is `role="application"`, one with `rotate: false` stays a picture.
- a20d034: A footprint chart writes under each bar what its rows add up to: bought less sold, and both together. `chartTypeOptions.footprint.totals: false` writes none, and the widget has a switch for it in Chart Settings.
- bc8c0ad: A footprint chart. `chartType: 'footprint'` draws, by each bar, what traded at every price inside it: what the sellers took at the bid on the left and what the buyers took at the ask on the right, or their difference, or their sum (`chartTypeOptions.footprint.cells`). A row where one side outdid the other is marked, the row most traded at is outlined. A chart connected to a feed with trades asks for them itself while it shows a footprint; a host gives its own with `chart.addTrades(trades)` or `chart.setFootprint(bars)`, and reads them with `chart.getFootprint(time?)`. Zoomed out, the numbers give way to a bar for each side, then to candles. It is in the widget's chart type menu, with its settings in Chart Settings, and `renderPriceChart` draws it from `footprint`. `MockAdapter`'s trades are now its bars' own.
- 7d4f0e6: Graphite's chrome is set in two type sizes, 13 and 12, with the strong weight kept for what is read first and what is picked; a look's small size is its own (`ui.font.smallSize`). The order ticket has no rules between its rows, its day's limits have no boxes and its button that sends is as wide as the ticket leaves it. The toolbar draws a rule only between its groups, the drawing tools stand at one pitch, and a tool group's corner mark shows under the pointer or on focus. The other looks are unchanged.
- 7794c09: In the Graphite look the accent no longer fills a button or marks what is picked: the button that sends, a tick box, a radio and a slider's thumb are the text's colour, and what is on is on the picked ground. On the price axis an order's and a position's tags are outlined where a theme outlines the values on its axis (`Theme.valueTagsOutlined`), and in every theme are filled a shade deeper where their figure would not read.
- 36b1bdd: Graphite's order ticket and account panel hold to the look's sizes (36 px sides and fields, 28 px segments and rows, 40 px buttons, a 15 px title), Buy and Sell have deeper fills with white type and no border, the ticket opens in its quantity, and a position's row ends with its P&L and its buttons.
- 932609e: In the Graphite look the smallest type (`--tcw-font-size-xs`) is the small size, 12 px, so nothing to read in the widget is 10 px; a look that sets `ui.font.smallSize` has nothing smaller. A new token, `--tcw-font-size-glyph`, keeps a character inside a set shape (a badge's letter) two steps under the body. The watchlist's row for the symbol on the chart has no accent bar.
- 4b0db09: The grid's bar has a picture button: a menu that saves the charts together as an image, copies it, prints it or saves it as a PDF, named after the symbols shown. `grid.copyScreenshot()` is new; `picture: false` leaves the button out, and it goes with the charts' `screenshot` and `copyImage` switches. Three new icons: `download`, `printer`, `file`. Fixed: a grid's bar is written right to left in a language that is, as its charts are; a file named after a symbol keeps the symbol's own letters (`fileNamePart()` in core); a menu under a button gives the keyboard back to it in Safari too.
- c831304: A heatmap's cell may carry a `logo`, drawn over its name where the cell has room: the addresses a symbol's `logo` takes, loaded once, left out when it fails or when its site does not allow it to be read (CORS), so the chart can still be saved as a picture. `showLogos: false` draws none.
- 040c968: On a phone or a tablet no control of the widget is smaller than 32 px each way, in every look and density: buttons, fields, tabs and menu rows are raised to it, each row of the indicator legend is a finger tall, and a pane's buttons and its legend names take 32 px of a press around their drawing. Under a mouse a control takes 20 px of a press at least, drawn as before.
- 17e2036: `features.crosshairTooltip` takes `'hold'`: the floating OHLCV tooltip shows only while a mouse press is held still on the plot, follows the pointer until the button is let go, and the chart does not pan meanwhile. `ChartWidget` starts on it (it had no popup under the mouse); `Chart` keeps the popup under a pointer that hovers.
- 15f357d: Pictures at any size, print and PDF, and finance charts with no page. `chart.screenshot`, `screenshotDataURL`, `screenshotBlob` and `copyScreenshot` take options: `type` (`'png'`, `'jpeg'`, `'webp'`) with `quality`, and `pixelRatio` or `theme`, for which the frame is drawn again for the picture and the chart on the page is left as it is; `chart.toCanvas` gives the canvas. `chart.print()` opens the print dialog for the chart alone, and `chart.toPdf()` gives a PDF of one page with the picture kept without loss, both in the light theme and at twice the pixels unless told otherwise. Every finance chart has the same methods, and takes a `width` and a `height` for a picture of another size. `chartsToPdf` makes one PDF of several charts, a page each. `renderFinanceChart(ctx, kind, options, size)` draws a finance chart on a context of your own with no page: a canvas made in Node, an OffscreenCanvas in a worker. The widget's command palette has Print chart and Save chart as PDF (`widget.printChart()`, `widget.saveChartPdf()`).
- 1cf861e: An indicator's name in the legend, the chips, the Objects panel and the CSV no longer shows an on/off input as a bare 0 or 1: it is left out at its default and named away from it, on ("OB 5 5 Broken", "Vol Δ Cumulative") or off ("Patterns 10 Reversal off"), in the widget's language. `indicatorChipLabel` takes the indicator's `inputs` as a fifth argument.
- a0f0aeb: `setDepthHeatmapConfig({ bidColor, askColor })` and `setMarketProfileConfig({ valueAreaColor, color })` give the liquidity heatmap and the market profile colours of their own, so a chart that hides or recolours its candles keeps them; the profile's POC, VAH and VAL are written under the legend and the widget's rows beneath it, not over them.
- 64ee76c: A day's limit tags on the price axis are the height and type of the tags beside them and are filled so that their figure reads at 4.5:1. A new style key, `lastPrice.limitColors` (off by default), draws the last price's line and tag in a limit's colour while the price is at the ceiling, the floor or the reference price. The chart writes nothing under 10 px.
- c8534af: `ChartWidget` knows when its price is no longer live: its feed not connected, or connected and telling nothing for longer than `feedQuietAfter` (seconds, 60). The status bar then says so in place of "Live" and the ticket sends no market order; with the feed not connected, an order asked for in one press and a bracket or a draft confirmed are held back with a note (`chart.setOrderGate`). `chart.getFeedTime()` is when the stream last told anything.
- b92ecc2: Order blocks: `addIndicator('orderblocks')` draws the bar the market last turned from before a close broke a swing, as a box to the right edge until a close goes through it; `showBroken: 1` keeps the broken ones, and `count` (5) is how many standing blocks of each side are drawn. `detectOrderBlocks(bars, { length })` gives them with no chart.
- 479559b: `ChartWidget` asks before a trade that one press would make: a position closed or reversed (the account panel, the buttons on the chart) and an order from the right-click menu or the depth ladder; `confirmOrders: false` is one-click trading, and `chart.setPositionGuard` holds a press on a position's button for a guard of your own. On the depth ladder a press on a bid places a buy limit at that price and a press on an ask a sell limit, and each cell says so before the press.
- 421cf22: The order ticket offers good till a date (GTD) for a limit and a stop order: a date and a time on the chart's clock, sent as `expireTime`, counted from `chart.getTradingTime()` (a replay's clock while a paper account trades on it). An IOC or FOK limit may be priced through the market, and is summed up from the market it fills at. A fill that drops the rest of its order says how much in `dropped`; the activity log writes it as cancelled and the widget says how much filled. The widget says when the adapter refused an order; one toast shows at a time, and a long one wraps. While a line is dragged to a price the crosshair draws no horizontal line and no price beside it.
- 4577047: Who took the trades: a true volume delta. A bar may carry `buyVolume`, the part of its volume the buyers took, and a trade its `side`. `barDelta(bar)` is bought less sold. The Volume Delta indicator (`voldelta`) draws the true delta and its running sum from bars that say, and its estimate from the close for those that do not; a new `anchor` input starts the running sum again with each session, week or month. `BinanceAdapter` fills both in. The chart carries `buyVolume` through resampling, tick bars, replay, and the CSV and JSON export and import.
- c5aac1f: The widget's order ticket offers IOC and FOK for a limit order, and its account panel writes OCO beside an order of a group and a good-till-date order's date. On the paper account, moving a stop order (`modifyOrder`, a drag of its line) moves its `stopPrice` with its `price`, where it kept waiting at the old stop; a stop-limit's stop and limit move by as much.
- 6b21eed: The order ticket trades a Buy at the ask and a Sell at the bid where the feed gives both, waits for the execution adapter's answer (a second press sends nothing, and a refused order keeps what was typed and says why), and no longer shuts on a press outside it. Every order asked for goes out with a `clientOrderId`, `placeOrderIntent` returns the order as sent, and the new `orderPlaced` event says an adapter took it. An order from the right-click menu or the depth ladder is for the market's lot.
- 8f4964c: Orders, positions and fills can name their `symbol`, and the chart draws those of the symbol it shows (`chart.getSymbol()`, and `chart.setSymbol(symbol)` for bars set by hand), keeping the others in `getOrders()`, `getPositions()` and `getFills()`: a position opened on one symbol is no longer drawn, or valued, on the next. An order the chart asks for names the symbol shown; `PaperExecutionAdapter` keeps it on the order, its position and its fills, and `setMarkPrice(price, time, symbol)` works and values that symbol alone. The widget's account panel names each row's symbol once one is of another, the depth ladder marks the orders of its own symbol, and the fill history stays when the symbol changes.
- 8ba4951: On a market with a ceiling and a floor for the day, an order set by hand keeps inside them: its line stops at the limit when dragged past it, a bracket's entry and a draft order stay inside, and the right-click menus offer no order past them.
- f8890a4: A paper account with money: `new PaperExecutionAdapter({ balance, leverage, multiplier, commission })` keeps a balance, holds margin for open positions, charges each fill (`commission` on the fill, a rate of its value and an amount a unit, with a least), and refuses an order its free margin cannot carry; a waiting order whose money has gone when its price comes is cancelled. `chart.getAccount()` and the `accountChange` event give the connected adapter's `AccountSummary` (balance, equity, margin used and free, what trading cost), and the widget's account panel heads its totals with the balance, the equity and the free margin. An execution adapter of your own gives its account with `getAccount()` and an `account` event.
- 99ce483: Orders that fill in parts. `new PaperExecutionAdapter({ fillSize })` fills no more than that of a limit order at one price: a larger one fills a part at each price that reaches its limit and works on for the rest. `TradingOrder.filledQuantity` says how far an order has got and `FillEvent.remaining` what a part left working. Of an `'ioc'` order what fills at once fills and the rest is dropped; a `'fok'` order larger than the size is refused; a market order and a stop fill whole. The chart writes what has filled on the order's tag and the widget's account panel in its row.
- 6d0d6c8: A picture at a size of its own, and of a whole grid. `width` and `height` on `chart.toCanvas`, `screenshot`, `screenshotDataURL`, `screenshotBlob`, `copyScreenshot`, `print` and `toPdf` lay the price chart out again at that size, the bars it has on view on view there (as wide as the size makes them, within what a bar can be), and put the page's layout back: nothing on the page is resized or told. A picture at a size of its own has nothing that follows the pointer on it, nor a canvas a host laid over the chart. `ChartWidgetGrid` has `toCanvas`, `screenshot`, `screenshotDataURL`, `screenshotBlob`, `print` and `toPdf`: the grid's charts as one picture, each in its cell. `Viewport.snapshot()` and `restore()` put a viewport back as it was, and `ChartLegend.keepSize()` a legend's size. Fixed: a picture held to the most pixels a canvas has could pass it by a few through rounding.
- e16e7b9: A price set by hand on the chart keeps to the market's grid: lines dragged (orders, stops, targets, levels), a bracket's and a draft order's lines, a stop added from its button, an alert dragged, the right-click menu's orders, and the prices of `priceAxisAdd` and `chartContextMenu`. They are on the market's price step, else to the decimals the price axis shows (`chart.roundPrice`), and the crosshair writes the price under the pointer on the same grid.
- 093d887: A symbol whose session runs past midnight (`sessions: [{ start: '17:00', end: '16:00' }]`) starts its trading day at the session's open: Session VWAP, VWAP's and Volume Delta's anchors, the session volume profile, the MTF average's days, the prior-day lines and the market profile's days no longer cut the session in two. `tradingDayStart(sessions)` gives the minute.
- c192eaa: A volume profile a day: `addIndicator('svp')` draws each trading day's volume by price from the day's first bar, with its point of control and value area as lines. `sessionVolumeProfiles(bars, options)` gives the rows with no chart.
- 8c7206e: The price chart drawn with no page. `renderPriceChart(ctx, options, size)` draws the price chart on a 2D context of your own: a canvas made in Node (`@napi-rs/canvas`, `skia-canvas`) for a picture in an email, a report or a message from a bot, or an OffscreenCanvas in a worker. It is one frame, put together as `Chart` puts its own together: at the same size it is the picture a chart on a page gives of the same bars after `fitContent()`, with the chart type, volume, both axes, the legend, the last price, a watermark, indicators on the price pane and in panes, drawings, and buy and sell marks. `options` are `Chart`'s where they say how the chart looks, with `data`, `symbol`, `timeframe`, `indicators` (as `chart.getIndicatorSetup()` gives them), `drawings`, `markers`, `visibleRange`, `pricePrecision`, `timeZone`, `symbolSeries` and `plugins`. Node has no `Path2D`: give your canvas library's as `path2D`. An option that is wrong throws before anything is drawn, by its name. It has no crosshair, orders, positions, alerts or compare lines. `ChartLegend.measure()` works out the legend's size without drawing it. The MCP server's `list_options` and `validate_options` take `renderPriceChart` as a target.

  Fixed: a chart beside a left price scale keeps its fit when its container reports its size. With bars fitted closer than a slot usually gets, a size report widened the slots as if the left scale were not there, and the oldest bars went off view.

- db1febf: A stop-limit order shows its stop on the chart (a line of its own tagged STOP, its price on the axis). Dragging the order moves both; dragging its stop moves the stop alone, and `orderModify` carries `newStopPrice`. The widget's order ticket places one with a stop price and a limit price, and the account panel names it and writes both. A drag of an order that filled or was cancelled meanwhile is called off.
- ce79cad: Charts in three dimensions, twenty-two finance charts in all. `SurfaceChart` draws values over two axes as a sheet in a box (implied volatility by strike and expiry, a profit by price and day): a shaded surface, a wireframe, or with `style: 'slices'` a filled line for each `y`. `Bar3DChart` stands a column on each value in rows a series deep. A drag turns them (a mouse turns and tilts, a finger turns only, so a page still scrolls under them), a double click goes back to the `view` given, and `getView`, `setView`, `onViewChange` and `rotate` are there for it. `depthSurface` turns a run of order books into a surface: depth over time. Values are coloured by `colorRamp`. Both read out under the pointer, take a click, and are in the MCP server's `list_finance_charts`.
- 6dbd99c: A position can be taken off in parts: `takeProfits` on an order's intent, an order and a position is a list of levels (`TakeProfitLevel`: a price and the quantity that closes there). `modifyPositionIntent({ positionId, takeProfits })` sets a position's levels, and `null` takes them off. The paper account closes a level's part when the price reaches it, a fill each with `reason: 'takeProfit'`, and `takeProfit` or the stop-loss closes what they leave. The chart draws a line and a tag for each level (TP1 is the nearest), the account panel writes the nearest level and how many more there are, and the widget's order ticket reaches a take-profit in one, two or three targets, an even part of the quantity at each.
- 62d446b: The tape has a menu: it lists one side's trades alone, and makes one row of the trades made together (one moment, one price, one side). `tape: { side, group }` starts it so, and what a reader chooses in the panel is kept in the browser, the least size by symbol (`persist: false` keeps nothing).
- 4a7c3e0: A tape, and the trades themselves. `chart.followTrades()` follows the trades of the chart's symbol until the function it returns is called: the feed's recent trades, then its live ones, as `trades` events; trades given with `chart.addTrades()` are told the same way, none of the feed's recent trades is told again, and `chart.getTrades()` gives the ones told lately. In the widget, `tape: true` adds the tape (time and sales) to the dock: the trades newest on top, each with its time, price and size in the colour of who took it, how the rows split between buyers and sellers over them, a large trade standing out, and a least size under which trades are left out. `MockAdapter` tells its bars' trades in whole sizes, and still tells them once it streams.
- b339b84: The order ticket's receipt says what the account has free to pay for the order (Available, the account's `freeMargin`) followed by the account's `currency` where the adapter names one. In the dock, the day's ceiling, reference and floor no longer wrap onto a second line.
- d6dbb34: A take-profit level dragged on the chart, and a paper account that calls margin and stops out. A position's take-profit level is dragged by its line or its tag, as its stop is, and letting go raises `positionModify` with all its `takeProfits`. `PaperExecutionAdapter` takes `marginCallLevel` and `stopOutLevel`: it warns once as the equity falls under the first (`marginCall`) and closes positions under the second, the one losing most first (fills with `reason: 'liquidation'`). `AccountSummary` has `marginLevel`, which the widget's account panel shows. `FillReason` and `ExecutionEventType` each have a new member.
- a3ba736: `chart.getActivityLog()` gives what happened to the orders: each placed, moved, cancelled or filled, and what was refused with its reason, the latest 200, oldest first (`chart.clearActivityLog()` empties it). The widget's account panel shows it in a Log tab. While an execution adapter is connected, the widget also shows Sell and Buy under the chart's legend, each with the price it would trade at (the bid and the ask with their spread, else the last price); a press opens the order ticket on that side, and the `tradeButtons` switch turns them off. `executionChange` says when an adapter is connected or taken away, and `bidAskChange` when the bid and the ask marked on the chart change.
- 77da99c: The chart's market profile and the range volume profile drawing grow their value area two rows at a time toward the heavier pair, as Market Profile counts it and as the session volume profile does: on some ranges its edges move.

### Patch Changes

- 6614328: A finance chart whose values are too near each other to scale (an `EquityCurveChart` with a flat curve beside a benchmark flat at nearly the same value) no longer throws "Invalid array length" and holds the page: such a range is drawn as one value with room above and below.
- 10cd425: In the Graphite look, the Indicators, Symbol search and Chart Settings dialogs follow the design file: a 15 px title, nothing under 12 px to read, plain numbers where there were accent badges, the symbol on the chart in the text's colour, and Cancel, Template and Auto with no outline. Every dialog's title is 15 px.
- 02df041: In the Graphite look, the dark theme's picked ground is a shade deeper so that a muted figure on it reads at 4.5:1, the day picked in the calendar is a block in the text's colour, and the alerts panel's open new-alert button is on the picked ground: neither is in the accent.
- 7a0931e: With `lastPrice.limitColors` on and the last price at a day's limit, the limit's own tag on the price axis gives way to the last price's tag, so the price is written once.
- 4ea3014: A position keeps what its price was worth when it opened (`TradingPosition.multiplier`, set by the paper account): a chart shown another market or another symbol no longer revalues open positions, books their profit at the wrong scale or calls them for margin. The chart hands an adapter what a price is worth on its market beside each order, a confirmed bracket's too (`placeOrder(intent, context)`, the new `OrderContext`), read as the order leaves: orders sent in one turn, or from charts sharing an account, are each counted at their own. The order itself is as it was, with nothing added to what a broker is sent. `ExecutionAdapter.setMultiplier(multiplier, symbol?)` is told the symbol. The account panel and the chart's tags count each position by its own multiplier. The paper account's positions carry `multiplier` in `getPositions()` and the `positions` event once a chart is connected. Its stop-out closes the position that loses the most money, and a market traded in lots refuses a part of a share in the order ticket.
- 63f07fd: Where an execution adapter gives a position its `markPrice`, the account panel's row and the chart's tag on the position count its profit at that price, for a position of the chart's own symbol too, so the rows agree with the account's Open P&L when the broker's mark is not the chart's last trade. `positionMark(position)` reads it. Without a `markPrice`, the chart's latest price as before. An adapter that gives a `markPrice` keeps it current: one that stamped it once on a position of the chart's symbol now shows a row that stands still.
- 2bbf960: The toolbar of a selected drawing no longer lies over a menu opened from the top bar, nor over the drawing tools on a phone. On a chart too narrow for its buttons it stays on one line, giving up first the buttons the drawing's menu holds too, and on a phone it waits beside the drawing tools' button.
- 9470add: The tape writes its sizes to the decimals the rows it lists need: a fine print kept and not listed (older than the rows, or under the least size) no longer writes every whole size as "16.00".
- Updated dependencies [6614328]
- Updated dependencies [911facf]
- Updated dependencies [2c9573d]
- Updated dependencies [c2ca355]
- Updated dependencies [97b23f2]
- Updated dependencies [aa3d83e]
- Updated dependencies [0255b1c]
- Updated dependencies [ff55699]
- Updated dependencies [e2b7b78]
- Updated dependencies [8591bff]
- Updated dependencies [5453906]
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
- Updated dependencies [1cf861e]
- Updated dependencies [a0f0aeb]
- Updated dependencies [7a0931e]
- Updated dependencies [64ee76c]
- Updated dependencies [b92ecc2]
- Updated dependencies [421cf22]
- Updated dependencies [4577047]
- Updated dependencies [c5aac1f]
- Updated dependencies [a710c22]
- Updated dependencies [6b21eed]
- Updated dependencies [8f4964c]
- Updated dependencies [8ba4951]
- Updated dependencies [f8890a4]
- Updated dependencies [99ce483]
- Updated dependencies [6d0d6c8]
- Updated dependencies [4ea3014]
- Updated dependencies [e16e7b9]
- Updated dependencies [63f07fd]
- Updated dependencies [093d887]
- Updated dependencies [c192eaa]
- Updated dependencies [8c7206e]
- Updated dependencies [db1febf]
- Updated dependencies [ce79cad]
- Updated dependencies [6dbd99c]
- Updated dependencies [4a7c3e0]
- Updated dependencies [d6dbb34]
- Updated dependencies [a3ba736]
- Updated dependencies [77da99c]
- Updated dependencies [7d320ac]
  - @tradecanvas/core@3.0.0
  - @tradecanvas/commons@3.0.0

## 3.0.0-beta.2

### Minor Changes

- e2b7b78: While the chart shows the exchange's time, its day lines fall at the open of a session that runs past midnight (17:00 for CME's), where Session VWAP and the session volume profile start again, not at midnight.
- 1cf861e: An indicator's name in the legend, the chips, the Objects panel and the CSV no longer shows an on/off input as a bare 0 or 1: it is left out at its default and named away from it, on ("OB 5 5 Broken", "Vol Δ Cumulative") or off ("Patterns 10 Reversal off"), in the widget's language. `indicatorChipLabel` takes the indicator's `inputs` as a fifth argument.
- 093d887: A symbol whose session runs past midnight (`sessions: [{ start: '17:00', end: '16:00' }]`) starts its trading day at the session's open: Session VWAP, VWAP's and Volume Delta's anchors, the session volume profile, the MTF average's days, the prior-day lines and the market profile's days no longer cut the session in two. `tradingDayStart(sessions)` gives the minute.
- 77da99c: The chart's market profile and the range volume profile drawing grow their value area two rows at a time toward the heavier pair, as Market Profile counts it and as the session volume profile does: on some ranges its edges move.

### Patch Changes

- Updated dependencies [e2b7b78]
- Updated dependencies [1cf861e]
- Updated dependencies [093d887]
- Updated dependencies [77da99c]
  - @tradecanvas/core@3.0.0-beta.2
  - @tradecanvas/commons@3.0.0-beta.2

## 3.0.0-beta.1

### Minor Changes

- 8591bff: Divergences: `addIndicator('rsidiv')` is the RSI with a line between its two turns wherever the price went on and the RSI did not, and a mark at the second; `hidden: 1` adds the hidden ones. `detectDivergences(bars, line, options)` reads any line with one value a bar.
- b92ecc2: Order blocks: `addIndicator('orderblocks')` draws the bar the market last turned from before a close broke a swing, as a box to the right edge until a close goes through it; `showBroken: 1` keeps the broken ones, and `count` (5) is how many standing blocks of each side are drawn. `detectOrderBlocks(bars, { length })` gives them with no chart.
- c192eaa: A volume profile a day: `addIndicator('svp')` draws each trading day's volume by price from the day's first bar, with its point of control and value area as lines. `sessionVolumeProfiles(bars, options)` gives the rows with no chart.
- b339b84: The order ticket's receipt says what the account has free to pay for the order (Available, the account's `freeMargin`) followed by the account's `currency` where the adapter names one. In the dock, the day's ceiling, reference and floor no longer wrap onto a second line.

### Patch Changes

- 9470add: The tape writes its sizes to the decimals the rows it lists need: a fine print kept and not listed (older than the rows, or under the least size) no longer writes every whole size as "16.00".
- Updated dependencies [8591bff]
- Updated dependencies [b92ecc2]
- Updated dependencies [c192eaa]
  - @tradecanvas/core@3.0.0-beta.1
  - @tradecanvas/commons@3.0.0-beta.1

## 3.0.0-beta.0

### Major Changes

- 911facf: **Breaking:** with an execution adapter connected, a confirmed bracket now goes to it as one order when `brackets` is left out (`'place'`), where it stayed the `bracketPlace` event with a warning in the console. An app that places the event's bracket itself connects with `connectExecution(adapter, { brackets: 'event' })`.

  A bracket has a size: `chart.startBracket(side, entry, size)` takes `{ quantity }`, or `{ risk, quantityStep, multiplier }` for the quantity that loses `risk` at the stop, which follows the lines as they are dragged. The quantity is written on the entry's tag and sent with `bracketPlace`. With an adapter that places brackets, `confirmBracket()` does not confirm one with no quantity: it returns false, `executionError` says why (`reason: 'noQuantity'`), and the bracket stays to be given a size. `chart.setBracketSize(size)` and `chart.getBracket()` change and read the bracket being placed, and `bracketQuantity(bracket, size)` is the sum on its own. The widget's bracket bar has a quantity field (the quantity last typed, else the market's lot), and `widget.startBracket(side, size)` takes a size.

- 3424cac: The Graphite look, and the widget's default: neutral grounds in dark and light, one corner of 3 px, controls on five heights, what is picked on a lighter ground with amber kept for what you act on. `GRAPHITE_DARK_THEME` and `GRAPHITE_LIGHT_THEME` are exported. `ui: 'modern'` keeps the look before it. The order ticket's button names the order ("Buy 100 HPG") with the order's value over it, and a position's Reverse and Close buttons come right after its P&L.
- a710c22: **Breaking:** `PaperExecutionAdapter` no longer fills a `stopLimit` order at its stop: once the stop is reached it becomes a limit order at its `price`, and fills only within that limit. `TimeInForce` has three more members (`'gtd'`, `'ioc'`, `'fok'`), which code that handles every member needs.

  Orders say more: `ocoGroup` names a group of which one cancels the others (the paper account cancels the rest when one fills, and the tags read OCO), and `timeInForce` takes `'gtd'` with an `expireTime`, `'ioc'` and `'fok'`. `new PaperExecutionAdapter({ positions: 'net' })` keeps one net position: fills the same way average in, fills the other way take from it and realise that part, and a larger one turns it round.

- 57d5697: The widget's order ticket opens as a page of the dock, beside the chart, where it was a dialog over it: it hides no price and stays for the next order. `ticketPlace: 'dialog'` keeps the dialog, and a phone or a widget with no dock has it as before. `'orderTicket'` is a new `WidgetPanel`.
- 7d320ac: The Vietnamese share presets (`MARKET_HOSE`, `MARKET_HOSE_ETF`, `MARKET_HNX`, `MARKET_UPCOM`) say what their prices are worth: a `contractMultiplier` of 1,000, so an order's value and a position's profit read in dong (100 shares at 26.40 are 2,640,000, not 2,640). Money is counted by the market's multiplier wherever the chart counts it: the amounts on its trading tags, the quantity a position drawing's risk buys, a bracket sized by `risk`, and a `PaperExecutionAdapter` given no `multiplier` of its own, which takes the market's from the chart it is connected to. `scaleMarketPrices` divides the multiplier by its factor, and `positionLevels(drawing, multiplier)` takes the market's.

### Minor Changes

- 2c9573d: `chart.setPriceLimits({ ceiling, floor, reference })` takes the day's limits as the broker or the exchange gives them for the symbol, over what the market's percentages make of a reference. The widget's order ticket shows the ceiling, the reference and the floor over its price, each a press that sets the price, in the order `priceLimitOrder` gives.
- c2ca355: `ChartWidget` takes a broker's rules for orders (`orderRules`, `widget.setOrderRules`): the kinds of order by the exchange's own names (HOSE: LO, ATO, ATC, MP), the times in force taken and the lot, over the market's preset. The exchange's name goes with the order as `exchangeType`, which `PaperExecutionAdapter` keeps.
- 97b23f2: A filled tag on the price axis (the last price, a quote, an indicator's value) is filled a shade deeper where its ink would not read on it at 4.5:1. In the themes that outline the values on their axis (`Theme.valueTagsOutlined`, the Graphite themes), the bid, ask, high and low tags are outlined too. The chart's smaller type (limit tags, pane titles, alert and signal labels, the measure tool) follows the theme's small size, and the crosshair's percentage is no longer written with the last price switched off.
- aa3d83e: The ink on a filled tag of the chart (the last price, an indicator's value, a mark) is chosen by contrast with its fill, in every theme: dark ink on the candles' green and red, where white was under 3:1. In the Graphite themes an indicator's value tags on the price axis are outlined, so the last price is the one block of colour there (`Theme.valueTagsOutlined`; the `axis.price.valueTagsOutlined` style key is over it), and the chart's small type is 12 px, as the legend's prices are.
- 0255b1c: Six more chart types, 24 in all: `columns` (a column up to each close), `hlcBars` (high, low and close, with no open), `stepArea` (the step line, filled), `spline` (a smooth curve through the closes that never goes past a high or low close), `dots` (a dot at each close) and `smoothedHeikinAshi` (Heikin-Ashi of prices averaged over `chartTypeOptions.smoothedHeikinAshi.period` bars first, 10). Columns, HLC bars and the candles take the candles' colours, the lines the line's; the widget's chart type menu lists them and its settings set the smoothed Heikin-Ashi's length, in 30 languages.
- ff55699: The crosshair's price on the axis can say how far it is from the last price, in percent: the `crosshair.labelChange` style key, on in the Graphite themes (`Theme.crosshairChange`). The card beside the crosshair and a pinned bar's card are set in the theme's small size and face, where they had sizes and a face of their own, and take a widget look's ground, edge and shadow through `--tcw-chart-card-*`.
- de238f7: Graphite follows a design file (`DESIGN.md` in the repository): a field in focus changes its own line and draws no ring, the account panel's totals are a muted name and its figure with the open profit first, a tab's count is a plain number, New order has no border, and a single time in force reads as text. A total in the account panel is three parts for CSS (`tcw-account-total-name`, `tcw-account-total-sep`, `tcw-account-total-figure`). The other looks are unchanged.
- 5453906: Fair value gaps: `addIndicator('fvg')` draws a box over the prices three bars left traded by the middle one alone, to the right edge while the gap is open; `showFilled: 1` keeps the filled ones and `minPercent` leaves out the small ones. `detectFairValueGaps(bars)` gives them all with no chart.
- a02e56c: Six more finance charts, twenty in all, for options and portfolios: `PayoffChart` (what an options position makes or loses at expiry, with its breakevens and the price now; `payoffStats` and `optionPayoff` give the numbers), `CurveChart` (values against a strike or a tenor: a volatility smile, a term structure, a yield curve), `BoxPlotChart` (quartiles, whiskers and outliers for each group; `boxPlotStats`), `RadarChart` (several measures on spokes, a shape a series), `SunburstChart` (parts inside parts, a ring a level, with a click) and `StackedAreaChart` (series one on another, or as shares with `normalized`). Each reads out under the pointer, takes `theme`, `font`, `locale` and `ariaLabel`, and is in the MCP server's `list_finance_charts`.
- 155c3c2: A position's value before expiry, clicks on a box plot and a radar, and 3D charts turned from the keyboard. `PayoffChart` takes a `model` (`{ daysToExpiry, volatility, rate?, dividendYield? }`) and draws a second, dashed line: what the legs make or lose with that many days to go, each option priced as a European one by Black-Scholes; `positionValue` and `optionPrice` are the sums. `BoxPlotChart` has `onBoxClick(group, stats)` and `RadarChart` `onAxisClick({ axis, index, values })`. `SurfaceChart` and `Bar3DChart` are reached with Tab: the arrows turn and tilt them, Home goes back, and a screen reader is told where the chart is seen from (`describeView` for your words); a chart that turns is `role="application"`, one with `rotate: false` stays a picture.
- a20d034: A footprint chart writes under each bar what its rows add up to: bought less sold, and both together. `chartTypeOptions.footprint.totals: false` writes none, and the widget has a switch for it in Chart Settings.
- bc8c0ad: A footprint chart. `chartType: 'footprint'` draws, by each bar, what traded at every price inside it: what the sellers took at the bid on the left and what the buyers took at the ask on the right, or their difference, or their sum (`chartTypeOptions.footprint.cells`). A row where one side outdid the other is marked, the row most traded at is outlined. A chart connected to a feed with trades asks for them itself while it shows a footprint; a host gives its own with `chart.addTrades(trades)` or `chart.setFootprint(bars)`, and reads them with `chart.getFootprint(time?)`. Zoomed out, the numbers give way to a bar for each side, then to candles. It is in the widget's chart type menu, with its settings in Chart Settings, and `renderPriceChart` draws it from `footprint`. `MockAdapter`'s trades are now its bars' own.
- 7d4f0e6: Graphite's chrome is set in two type sizes, 13 and 12, with the strong weight kept for what is read first and what is picked; a look's small size is its own (`ui.font.smallSize`). The order ticket has no rules between its rows, its day's limits have no boxes and its button that sends is as wide as the ticket leaves it. The toolbar draws a rule only between its groups, the drawing tools stand at one pitch, and a tool group's corner mark shows under the pointer or on focus. The other looks are unchanged.
- 7794c09: In the Graphite look the accent no longer fills a button or marks what is picked: the button that sends, a tick box, a radio and a slider's thumb are the text's colour, and what is on is on the picked ground. On the price axis an order's and a position's tags are outlined where a theme outlines the values on its axis (`Theme.valueTagsOutlined`), and in every theme are filled a shade deeper where their figure would not read.
- 36b1bdd: Graphite's order ticket and account panel hold to the look's sizes (36 px sides and fields, 28 px segments and rows, 40 px buttons, a 15 px title), Buy and Sell have deeper fills with white type and no border, the ticket opens in its quantity, and a position's row ends with its P&L and its buttons.
- 932609e: In the Graphite look the smallest type (`--tcw-font-size-xs`) is the small size, 12 px, so nothing to read in the widget is 10 px; a look that sets `ui.font.smallSize` has nothing smaller. A new token, `--tcw-font-size-glyph`, keeps a character inside a set shape (a badge's letter) two steps under the body. The watchlist's row for the symbol on the chart has no accent bar.
- 4b0db09: The grid's bar has a picture button: a menu that saves the charts together as an image, copies it, prints it or saves it as a PDF, named after the symbols shown. `grid.copyScreenshot()` is new; `picture: false` leaves the button out, and it goes with the charts' `screenshot` and `copyImage` switches. Three new icons: `download`, `printer`, `file`. Fixed: a grid's bar is written right to left in a language that is, as its charts are; a file named after a symbol keeps the symbol's own letters (`fileNamePart()` in core); a menu under a button gives the keyboard back to it in Safari too.
- c831304: A heatmap's cell may carry a `logo`, drawn over its name where the cell has room: the addresses a symbol's `logo` takes, loaded once, left out when it fails or when its site does not allow it to be read (CORS), so the chart can still be saved as a picture. `showLogos: false` draws none.
- 040c968: On a phone or a tablet no control of the widget is smaller than 32 px each way, in every look and density: buttons, fields, tabs and menu rows are raised to it, each row of the indicator legend is a finger tall, and a pane's buttons and its legend names take 32 px of a press around their drawing. Under a mouse a control takes 20 px of a press at least, drawn as before.
- 17e2036: `features.crosshairTooltip` takes `'hold'`: the floating OHLCV tooltip shows only while a mouse press is held still on the plot, follows the pointer until the button is let go, and the chart does not pan meanwhile. `ChartWidget` starts on it (it had no popup under the mouse); `Chart` keeps the popup under a pointer that hovers.
- 15f357d: Pictures at any size, print and PDF, and finance charts with no page. `chart.screenshot`, `screenshotDataURL`, `screenshotBlob` and `copyScreenshot` take options: `type` (`'png'`, `'jpeg'`, `'webp'`) with `quality`, and `pixelRatio` or `theme`, for which the frame is drawn again for the picture and the chart on the page is left as it is; `chart.toCanvas` gives the canvas. `chart.print()` opens the print dialog for the chart alone, and `chart.toPdf()` gives a PDF of one page with the picture kept without loss, both in the light theme and at twice the pixels unless told otherwise. Every finance chart has the same methods, and takes a `width` and a `height` for a picture of another size. `chartsToPdf` makes one PDF of several charts, a page each. `renderFinanceChart(ctx, kind, options, size)` draws a finance chart on a context of your own with no page: a canvas made in Node, an OffscreenCanvas in a worker. The widget's command palette has Print chart and Save chart as PDF (`widget.printChart()`, `widget.saveChartPdf()`).
- a0f0aeb: `setDepthHeatmapConfig({ bidColor, askColor })` and `setMarketProfileConfig({ valueAreaColor, color })` give the liquidity heatmap and the market profile colours of their own, so a chart that hides or recolours its candles keeps them; the profile's POC, VAH and VAL are written under the legend and the widget's rows beneath it, not over them.
- 64ee76c: A day's limit tags on the price axis are the height and type of the tags beside them and are filled so that their figure reads at 4.5:1. A new style key, `lastPrice.limitColors` (off by default), draws the last price's line and tag in a limit's colour while the price is at the ceiling, the floor or the reference price. The chart writes nothing under 10 px.
- c8534af: `ChartWidget` knows when its price is no longer live: its feed not connected, or connected and telling nothing for longer than `feedQuietAfter` (seconds, 60). The status bar then says so in place of "Live" and the ticket sends no market order; with the feed not connected, an order asked for in one press and a bracket or a draft confirmed are held back with a note (`chart.setOrderGate`). `chart.getFeedTime()` is when the stream last told anything.
- 479559b: `ChartWidget` asks before a trade that one press would make: a position closed or reversed (the account panel, the buttons on the chart) and an order from the right-click menu or the depth ladder; `confirmOrders: false` is one-click trading, and `chart.setPositionGuard` holds a press on a position's button for a guard of your own. On the depth ladder a press on a bid places a buy limit at that price and a press on an ask a sell limit, and each cell says so before the press.
- 421cf22: The order ticket offers good till a date (GTD) for a limit and a stop order: a date and a time on the chart's clock, sent as `expireTime`, counted from `chart.getTradingTime()` (a replay's clock while a paper account trades on it). An IOC or FOK limit may be priced through the market, and is summed up from the market it fills at. A fill that drops the rest of its order says how much in `dropped`; the activity log writes it as cancelled and the widget says how much filled. The widget says when the adapter refused an order; one toast shows at a time, and a long one wraps. While a line is dragged to a price the crosshair draws no horizontal line and no price beside it.
- 4577047: Who took the trades: a true volume delta. A bar may carry `buyVolume`, the part of its volume the buyers took, and a trade its `side`. `barDelta(bar)` is bought less sold. The Volume Delta indicator (`voldelta`) draws the true delta and its running sum from bars that say, and its estimate from the close for those that do not; a new `anchor` input starts the running sum again with each session, week or month. `BinanceAdapter` fills both in. The chart carries `buyVolume` through resampling, tick bars, replay, and the CSV and JSON export and import.
- c5aac1f: The widget's order ticket offers IOC and FOK for a limit order, and its account panel writes OCO beside an order of a group and a good-till-date order's date. On the paper account, moving a stop order (`modifyOrder`, a drag of its line) moves its `stopPrice` with its `price`, where it kept waiting at the old stop; a stop-limit's stop and limit move by as much.
- 6b21eed: The order ticket trades a Buy at the ask and a Sell at the bid where the feed gives both, waits for the execution adapter's answer (a second press sends nothing, and a refused order keeps what was typed and says why), and no longer shuts on a press outside it. Every order asked for goes out with a `clientOrderId`, `placeOrderIntent` returns the order as sent, and the new `orderPlaced` event says an adapter took it. An order from the right-click menu or the depth ladder is for the market's lot.
- 8f4964c: Orders, positions and fills can name their `symbol`, and the chart draws those of the symbol it shows (`chart.getSymbol()`, and `chart.setSymbol(symbol)` for bars set by hand), keeping the others in `getOrders()`, `getPositions()` and `getFills()`: a position opened on one symbol is no longer drawn, or valued, on the next. An order the chart asks for names the symbol shown; `PaperExecutionAdapter` keeps it on the order, its position and its fills, and `setMarkPrice(price, time, symbol)` works and values that symbol alone. The widget's account panel names each row's symbol once one is of another, the depth ladder marks the orders of its own symbol, and the fill history stays when the symbol changes.
- 8ba4951: On a market with a ceiling and a floor for the day, an order set by hand keeps inside them: its line stops at the limit when dragged past it, a bracket's entry and a draft order stay inside, and the right-click menus offer no order past them.
- f8890a4: A paper account with money: `new PaperExecutionAdapter({ balance, leverage, multiplier, commission })` keeps a balance, holds margin for open positions, charges each fill (`commission` on the fill, a rate of its value and an amount a unit, with a least), and refuses an order its free margin cannot carry; a waiting order whose money has gone when its price comes is cancelled. `chart.getAccount()` and the `accountChange` event give the connected adapter's `AccountSummary` (balance, equity, margin used and free, what trading cost), and the widget's account panel heads its totals with the balance, the equity and the free margin. An execution adapter of your own gives its account with `getAccount()` and an `account` event.
- 99ce483: Orders that fill in parts. `new PaperExecutionAdapter({ fillSize })` fills no more than that of a limit order at one price: a larger one fills a part at each price that reaches its limit and works on for the rest. `TradingOrder.filledQuantity` says how far an order has got and `FillEvent.remaining` what a part left working. Of an `'ioc'` order what fills at once fills and the rest is dropped; a `'fok'` order larger than the size is refused; a market order and a stop fill whole. The chart writes what has filled on the order's tag and the widget's account panel in its row.
- 6d0d6c8: A picture at a size of its own, and of a whole grid. `width` and `height` on `chart.toCanvas`, `screenshot`, `screenshotDataURL`, `screenshotBlob`, `copyScreenshot`, `print` and `toPdf` lay the price chart out again at that size, the bars it has on view on view there (as wide as the size makes them, within what a bar can be), and put the page's layout back: nothing on the page is resized or told. A picture at a size of its own has nothing that follows the pointer on it, nor a canvas a host laid over the chart. `ChartWidgetGrid` has `toCanvas`, `screenshot`, `screenshotDataURL`, `screenshotBlob`, `print` and `toPdf`: the grid's charts as one picture, each in its cell. `Viewport.snapshot()` and `restore()` put a viewport back as it was, and `ChartLegend.keepSize()` a legend's size. Fixed: a picture held to the most pixels a canvas has could pass it by a few through rounding.
- e16e7b9: A price set by hand on the chart keeps to the market's grid: lines dragged (orders, stops, targets, levels), a bracket's and a draft order's lines, a stop added from its button, an alert dragged, the right-click menu's orders, and the prices of `priceAxisAdd` and `chartContextMenu`. They are on the market's price step, else to the decimals the price axis shows (`chart.roundPrice`), and the crosshair writes the price under the pointer on the same grid.
- 8c7206e: The price chart drawn with no page. `renderPriceChart(ctx, options, size)` draws the price chart on a 2D context of your own: a canvas made in Node (`@napi-rs/canvas`, `skia-canvas`) for a picture in an email, a report or a message from a bot, or an OffscreenCanvas in a worker. It is one frame, put together as `Chart` puts its own together: at the same size it is the picture a chart on a page gives of the same bars after `fitContent()`, with the chart type, volume, both axes, the legend, the last price, a watermark, indicators on the price pane and in panes, drawings, and buy and sell marks. `options` are `Chart`'s where they say how the chart looks, with `data`, `symbol`, `timeframe`, `indicators` (as `chart.getIndicatorSetup()` gives them), `drawings`, `markers`, `visibleRange`, `pricePrecision`, `timeZone`, `symbolSeries` and `plugins`. Node has no `Path2D`: give your canvas library's as `path2D`. An option that is wrong throws before anything is drawn, by its name. It has no crosshair, orders, positions, alerts or compare lines. `ChartLegend.measure()` works out the legend's size without drawing it. The MCP server's `list_options` and `validate_options` take `renderPriceChart` as a target.

  Fixed: a chart beside a left price scale keeps its fit when its container reports its size. With bars fitted closer than a slot usually gets, a size report widened the slots as if the left scale were not there, and the oldest bars went off view.

- db1febf: A stop-limit order shows its stop on the chart (a line of its own tagged STOP, its price on the axis). Dragging the order moves both; dragging its stop moves the stop alone, and `orderModify` carries `newStopPrice`. The widget's order ticket places one with a stop price and a limit price, and the account panel names it and writes both. A drag of an order that filled or was cancelled meanwhile is called off.
- ce79cad: Charts in three dimensions, twenty-two finance charts in all. `SurfaceChart` draws values over two axes as a sheet in a box (implied volatility by strike and expiry, a profit by price and day): a shaded surface, a wireframe, or with `style: 'slices'` a filled line for each `y`. `Bar3DChart` stands a column on each value in rows a series deep. A drag turns them (a mouse turns and tilts, a finger turns only, so a page still scrolls under them), a double click goes back to the `view` given, and `getView`, `setView`, `onViewChange` and `rotate` are there for it. `depthSurface` turns a run of order books into a surface: depth over time. Values are coloured by `colorRamp`. Both read out under the pointer, take a click, and are in the MCP server's `list_finance_charts`.
- 6dbd99c: A position can be taken off in parts: `takeProfits` on an order's intent, an order and a position is a list of levels (`TakeProfitLevel`: a price and the quantity that closes there). `modifyPositionIntent({ positionId, takeProfits })` sets a position's levels, and `null` takes them off. The paper account closes a level's part when the price reaches it, a fill each with `reason: 'takeProfit'`, and `takeProfit` or the stop-loss closes what they leave. The chart draws a line and a tag for each level (TP1 is the nearest), the account panel writes the nearest level and how many more there are, and the widget's order ticket reaches a take-profit in one, two or three targets, an even part of the quantity at each.
- 62d446b: The tape has a menu: it lists one side's trades alone, and makes one row of the trades made together (one moment, one price, one side). `tape: { side, group }` starts it so, and what a reader chooses in the panel is kept in the browser, the least size by symbol (`persist: false` keeps nothing).
- 4a7c3e0: A tape, and the trades themselves. `chart.followTrades()` follows the trades of the chart's symbol until the function it returns is called: the feed's recent trades, then its live ones, as `trades` events; trades given with `chart.addTrades()` are told the same way, none of the feed's recent trades is told again, and `chart.getTrades()` gives the ones told lately. In the widget, `tape: true` adds the tape (time and sales) to the dock: the trades newest on top, each with its time, price and size in the colour of who took it, how the rows split between buyers and sellers over them, a large trade standing out, and a least size under which trades are left out. `MockAdapter` tells its bars' trades in whole sizes, and still tells them once it streams.
- d6dbb34: A take-profit level dragged on the chart, and a paper account that calls margin and stops out. A position's take-profit level is dragged by its line or its tag, as its stop is, and letting go raises `positionModify` with all its `takeProfits`. `PaperExecutionAdapter` takes `marginCallLevel` and `stopOutLevel`: it warns once as the equity falls under the first (`marginCall`) and closes positions under the second, the one losing most first (fills with `reason: 'liquidation'`). `AccountSummary` has `marginLevel`, which the widget's account panel shows. `FillReason` and `ExecutionEventType` each have a new member.
- a3ba736: `chart.getActivityLog()` gives what happened to the orders: each placed, moved, cancelled or filled, and what was refused with its reason, the latest 200, oldest first (`chart.clearActivityLog()` empties it). The widget's account panel shows it in a Log tab. While an execution adapter is connected, the widget also shows Sell and Buy under the chart's legend, each with the price it would trade at (the bid and the ask with their spread, else the last price); a press opens the order ticket on that side, and the `tradeButtons` switch turns them off. `executionChange` says when an adapter is connected or taken away, and `bidAskChange` when the bid and the ask marked on the chart change.

### Patch Changes

- 6614328: A finance chart whose values are too near each other to scale (an `EquityCurveChart` with a flat curve beside a benchmark flat at nearly the same value) no longer throws "Invalid array length" and holds the page: such a range is drawn as one value with room above and below.
- 10cd425: In the Graphite look, the Indicators, Symbol search and Chart Settings dialogs follow the design file: a 15 px title, nothing under 12 px to read, plain numbers where there were accent badges, the symbol on the chart in the text's colour, and Cancel, Template and Auto with no outline. Every dialog's title is 15 px.
- 02df041: In the Graphite look, the dark theme's picked ground is a shade deeper so that a muted figure on it reads at 4.5:1, the day picked in the calendar is a block in the text's colour, and the alerts panel's open new-alert button is on the picked ground: neither is in the accent.
- 7a0931e: With `lastPrice.limitColors` on and the last price at a day's limit, the limit's own tag on the price axis gives way to the last price's tag, so the price is written once.
- 4ea3014: A position keeps what its price was worth when it opened (`TradingPosition.multiplier`, set by the paper account): a chart shown another market or another symbol no longer revalues open positions, books their profit at the wrong scale or calls them for margin. The chart hands an adapter what a price is worth on its market beside each order, a confirmed bracket's too (`placeOrder(intent, context)`, the new `OrderContext`), read as the order leaves: orders sent in one turn, or from charts sharing an account, are each counted at their own. The order itself is as it was, with nothing added to what a broker is sent. `ExecutionAdapter.setMultiplier(multiplier, symbol?)` is told the symbol. The account panel and the chart's tags count each position by its own multiplier. The paper account's positions carry `multiplier` in `getPositions()` and the `positions` event once a chart is connected. Its stop-out closes the position that loses the most money, and a market traded in lots refuses a part of a share in the order ticket.
- 63f07fd: Where an execution adapter gives a position its `markPrice`, the account panel's row and the chart's tag on the position count its profit at that price, for a position of the chart's own symbol too, so the rows agree with the account's Open P&L when the broker's mark is not the chart's last trade. `positionMark(position)` reads it. Without a `markPrice`, the chart's latest price as before. An adapter that gives a `markPrice` keeps it current: one that stamped it once on a position of the chart's symbol now shows a row that stands still.
- 2bbf960: The toolbar of a selected drawing no longer lies over a menu opened from the top bar, nor over the drawing tools on a phone. On a chart too narrow for its buttons it stays on one line, giving up first the buttons the drawing's menu holds too, and on a phone it waits beside the drawing tools' button.
- Updated dependencies [6614328]
- Updated dependencies [911facf]
- Updated dependencies [2c9573d]
- Updated dependencies [c2ca355]
- Updated dependencies [97b23f2]
- Updated dependencies [aa3d83e]
- Updated dependencies [0255b1c]
- Updated dependencies [ff55699]
- Updated dependencies [5453906]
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
- Updated dependencies [a0f0aeb]
- Updated dependencies [7a0931e]
- Updated dependencies [64ee76c]
- Updated dependencies [421cf22]
- Updated dependencies [4577047]
- Updated dependencies [c5aac1f]
- Updated dependencies [a710c22]
- Updated dependencies [6b21eed]
- Updated dependencies [8f4964c]
- Updated dependencies [8ba4951]
- Updated dependencies [f8890a4]
- Updated dependencies [99ce483]
- Updated dependencies [6d0d6c8]
- Updated dependencies [4ea3014]
- Updated dependencies [e16e7b9]
- Updated dependencies [63f07fd]
- Updated dependencies [8c7206e]
- Updated dependencies [db1febf]
- Updated dependencies [ce79cad]
- Updated dependencies [6dbd99c]
- Updated dependencies [4a7c3e0]
- Updated dependencies [d6dbb34]
- Updated dependencies [a3ba736]
- Updated dependencies [7d320ac]
  - @tradecanvas/core@3.0.0-beta.0
  - @tradecanvas/commons@3.0.0-beta.0

## 2.17.1

### Patch Changes

- 53ae587: A `ChartWidgetGrid`'s bar is written right to left in a language that is, as its charts are; and a menu opened under a toolbar button gives the keyboard back to that button when it shuts, in Safari too.
  - @tradecanvas/commons@2.17.1
  - @tradecanvas/core@2.17.1

## 2.17.0

### Minor Changes

- 3d7ed94: `defineIndicator({ id, name, inputs, plots, calculate })` makes an indicator of your own from one function, with no class: `calculate({ bars, inputs, ta })` reads the bars as columns and returns its lines by key, each a value a bar (`true` marks a bar for a markers plot). The chart draws them, lists them and gives each input a field in the settings dialog; with no `plots`, every line returned is drawn as a line. `ta` has the sums indicators are made of (`sma`, `ema`, `wma`, `rma`, `stdev`, `highest`, `lowest`, `change`, `rsi`, `macd`, `atr`, `bollinger`, `crossover`, `crossunder`), with the built-in indicators' values, and is exported on its own.
- d7c1844: Williams Fractals draws its marks as triangles above a fractal high and below a fractal low, clear of the bar, instead of 3 px dots on the tips of the wicks, which were hard to see. As marks, they no longer show a value in the legend or a tag on the axis, and the widget no longer offers them as a line another indicator reads; `indicatorSource` still reads them.

  A markers plot's style takes a `shape` (`triangleUp`, `triangleDown`, `arrowUp`, `arrowDown`, `dot`, `square`, `diamond`) and a `size` in pixels across, 2 to 40, or `'auto'` (as wide as the bars allow, 4 to 8 px): `chart.updateIndicatorStyle(id, { plots: { up: { shape: 'arrowUp', size: 14 } } })`. Saved layouts keep them, and the indicator settings' Style tab picks them for each mark.

- a6e24ea: An indicator's `category` takes a group of your own, `{ id, label }`, besides the built-in kinds. The widget's Indicators dialog lists the indicators with that id together under the label, in a tab of their own before the kinds and first in All, and a search for the label finds them. Favourites and templates keep them as before. `indicatorGroup(descriptor)` returns the group, or null; `indicatorCategory` gives such an indicator the built-in's kind, else `'other'`.

  `IndicatorDescriptor['category']` is now `IndicatorCategory | IndicatorGroup`: code that read it as a kind reads `indicatorCategory(descriptor)` instead. A `category` that is no kind and no group (from code without types) now lists the indicator under Other, where it was listed nowhere.

- 9dc652e: Two style keys, `legend.upColor` and `legend.downColor`, colour a rise and a fall where a bar's values are read: the legend's close and change, the crosshair and pinned tooltips and the measure tool. Unset, they follow the main series' up and down, as before. A chart that hides its candles by making them transparent (an overlay drawing its own) sets these to keep the readouts visible.
- c0a3049: Style keys for the price axis's tags, and a grid ruled at the starts of periods. `lastPrice.labelBackground` fills the last price's tag in one colour whatever the day's direction, and `lastPrice.labelTextColor` colours its text; unset, the tag is the up or the down colour as before, and the line keeps `upColor` and `downColor` either way. `axis.price.valueTagsOutlined` draws an indicator's value tags on the price axis outlined (the chart's background inside an edge of the line's colour, its text in that colour) instead of filled. `grid.vertical.periodsOnly` rules the vertical grid where a period begins, not at the axis's labels: each day's first bar on an intraday chart, each month's on a chart of days, each year's on a chart of weeks or months, and the next coarser period where those would be closer than 40 px. Each has a row in Chart Settings.
- e2b9725: `ta.indicator(id, input, params)` runs any built-in indicator and returns its lines by key, typed by the id: `ta.indicator('stochastic', bars, { kPeriod: 14 }).k`. Its input is the bars, or a value a bar that the indicator reads as its prices. `ta.rsi`, `ta.macd`, `ta.atr` and `ta.bollinger` now run the built-in indicators themselves, so their values are the chart's by construction.

### Patch Changes

- df6d54e: The packages' npm descriptions name TradeCanvas the open-source chart library for trading apps, and their keywords say what a search for a trading, candlestick, stock or crypto chart library looks for.
- Updated dependencies [3d7ed94]
- Updated dependencies [d7c1844]
- Updated dependencies [a6e24ea]
- Updated dependencies [9dc652e]
- Updated dependencies [c0a3049]
- Updated dependencies [e2b9725]
  - @tradecanvas/core@2.17.0
  - @tradecanvas/commons@2.17.0

## 2.16.0

### Minor Changes

- d494334: An equity curve's levels too close for both tags at the axis move their tags apart, each as little as it can, where one was drawn over the other; when there is no room for them all, the lowest levels' are left out. A level's `labelAt: 'start'` writes its name at the line's left end, away from the curve's latest point; `'end'`, the right, is the default. Names in the plot keep clear of each other: a level's goes under its line when another name is over it, and a band's moves down its band past a level's.
- 7b396bc: The widget opens in a new look, Modern: a code editor's window in its Dark Modern and Light Modern colours, the chart on the editor's ground, 16 px icons in 28 px buttons on a 38 px toolbar, corners of 4, 6 and 8 px, the logo's amber for what you act on and pick, and candles in teal (`#089981`) and red (`#f23645`). Without a theme object the widget's chart takes `MODERN_DARK_THEME` and `MODERN_LIGHT_THEME`, new in `@tradecanvas/commons` and `@tradecanvas/chart`. To keep the widget as it was, pass `ui: 'print'`, or `preset: 'print'` in a `ui` object (one without a preset now starts from Modern): the look, the colours and the candles come back, and the other looks keep those colours too. A chart without the widget is unchanged.
- bfde7a3: The widget's symbol search shows a symbol's last price and day's change when you give them: `SymbolInfo` takes `last` (a number, or text written as it is) and `changePercent`, and when any row listed has one they show in two columns at the end of it, the change in the up or down colour. The widget fetches none of them. On a phone the exchange goes under the ticker, where a long one (SIMULATED, ALL VENUES) was cut short in a column of its own.

### Patch Changes

- 22bb51b: The price axis is as wide as the indicator panes' labels and tags need, not the prices' alone: a pane of millions under prices of tens of thousands had its last value's tag cut and the tick under it hidden. The axis refits when the panes' tags are turned on or off.
- 62204ed: On a phone the widget's drawing button sits at the bottom of the price pane, clear of the indicator panes under it, whose first bars and legend it covered; it moves as panes come, go or are resized.
- bc3afdf: The widget's Vietnamese strings (`locale: 'vi'`) are translated again from the English as plain technical Vietnamese, keeping the trading and chart terms Vietnamese traders use in English. Every key and placeholder is the same.
- Updated dependencies [d494334]
- Updated dependencies [7b396bc]
- Updated dependencies [22bb51b]
- Updated dependencies [bfde7a3]
  - @tradecanvas/commons@2.16.0
  - @tradecanvas/core@2.16.0

## 2.15.0

### Minor Changes

- 1d30fff: A confirmed bracket can go to the execution adapter. `chart.connectExecution(adapter, { brackets: 'place' })` sends it as one order with `placeOrder`:

  - the entry, a limit or a stop against the price;
  - its quantity;
  - its stop-loss and take-profit.

  The chart then sends `bracketOrder` (`{ order, bracket }`) once the adapter took it, or `executionError` with the new `command: 'bracketPlace'` field. Some brackets are not sent: one with no quantity, since no one saw a size to place, and one confirmed before the chart has a price to tell a limit entry from a stop. `executionError` gives the new `reason` (`'noQuantity'`, `'noPrice'`). The brackets that the toolbar and `startBracket` start have no quantity yet, so they are not sent. `chart.placesBrackets()` says whether it does. Without `brackets`, a bracket stays the `bracketPlace` event as before, and the chart warns once in the console when one is confirmed with an adapter connected. `'place'` becomes the default in the next major version, so an app that places the event's bracket itself passes `brackets: 'event'`.

  The widget no longer says a bracket was "placed" when it only went out as the event. It says it was confirmed, says "placed" once the adapter took it, and says why one was not placed.

- 6626fe0: A page of your own in the widget's dock: `widget.addDockPage({ id, label, icon, element, onShow, onHide })` puts its button on the rail after the built-in panels, and your element under the dock's header (its label and a close button). `openPanel(id)` opens it, `getOpenPanel()` reports it, and the handle's `remove()` takes it away, shutting it first if it is open. `icon` is a built-in icon's name or an element of yours. An id a built-in panel or another page has gives `null`. The new `onPanelChange` option is told the open panel's id, or `null`, however it changed, so an app no longer polls `getOpenPanel()`. `openPanel` and `getOpenPanel` now take and give `DockPanelId` (a built-in panel or a page's id) in place of `WidgetPanel`: code that keeps `getOpenPanel()` in a `WidgetPanel` variable, or switches over every `WidgetPanel`, widens its type to `DockPanelId`.
- df27329: `EquityCurveChart` draws levels and bands. `levels` are lines across the plot at fixed values, each with its value in a tag at the axis and an optional `label`, `color` and `dash`. `bands` are tinted stretches of values under the curve, with an optional `label` and `color`. The value scale widens to show them unless `fitLevels: false`, and `setOptions` changes them without making the chart again.
- 178722d: A favorites toolbar: the star button on the drawing sidebar shows the pinned drawing tools as a bar floating over the chart. Drag its grip to put it anywhere on the chart, press a tool to pick it, right-click one to unpin it. Whether it shows, and where it was left, are kept in this browser, one setting for the widgets of a page; a chart made too small for it holds it inside, and it goes back to its place when there is room again. It first appears centred at the chart's top, and the sidebar's strip of pinned tools steps aside while it shows. The new `favoritesBar` switch (`features: { favoritesBar: false }`) leaves out the bar and its button.
- c105460: A position with no stop-loss or no take-profit can be given one on the chart. Its entry's tag has an **SL** or a **TP** button: press it and drag the new line where you want it, or just click to set it where it starts. A stop starts 1% of the entry away and a target at twice the stop's distance, both at least 1% beyond the price now. Letting go sends `positionModify`, as dragging a stop does, so a connected execution adapter applies it. Before, a position opened without them, or whose stop was removed with its ×, could get one back only from code. `lineButtons: { addStops: false }` leaves the buttons out.
- 0f66f7f: `positionLevels(drawing)` reads a Long/Short Position drawing as a trade: its side (`'buy'` for a long), entry, stop-loss, take-profit, and the quantity its risk buys, unrounded, with the decimals the drawing writes it in, the money at risk and to gain, and the R:R. It gives `null` for any other drawing, for a position whose stop is still on its entry, for one with no risk set, and for prices that are not finite, so a result is always an order that can be placed. An app that places an order from the drawing gets the numbers its tags show, without working them out from the anchors and options again. The `PositionLevels` type is exported with it.
- c977b58: The Long/Short Position drawing has a fourth handle, its right edge on the entry line, which sets how long the trade runs; the stop, the target and the entry sit on the entry's edge, and the stop's handle changes only its price. Over the bars in its span it plays the trade out: entered on the first bar at or after the entry, closed where the price first reaches the stop or the target (the stop when one bar reaches both; a bar's open when it gaps past a level), at its right edge, or still open at the last bar. The part it went through is tinted in the colour of what it made, with a dashed line from the entry to the close and a tag there: `Target hit`, `Stop hit`, `Closed` or `Open`, with the profit or loss. It is on for positions already drawn too; the `showOutcome` option turns it off. It is played on the series' own prices, and left out for a box drawn back from its entry and on chart types whose bars are not the series' (Renko and the like). Saved drawings keep their place: the second anchor still holds the stop's price and the right edge's time.
- fcbedc2: A Long/Short Position drawing can be placed as an order: selected in the widget with trading on, its toolbar shows **Create order**, which opens the order ticket filled from the drawing: its side, entry as the price, stop-loss, take-profit and the quantity its risk buys, taken down to the decimals the drawing writes. The order type follows the entry against the market (a buy limit below it, a stop above, the market at it), and nothing is sent until Place.
- c9379d6: The drawing sidebar's magnet, lock and hide buttons each have a menu, opened from their corner, a right click or an arrow key:

  - **Hide:** the drawings, the indicators, the positions and orders, or all. What is hidden is ticked.
  - **Lock:** the drawings, the positions and orders, or all.
  - **Magnet:** weak or strong. The magnet button now turns the magnet on at the strength last chosen, and off; before, it cycled through off, weak and strong.

  What a menu picks is what its button does from then on, and the button is named after it. Hiding the indicators hides the ones that showed, and showing them brings back those only.

  New on `Chart`:

  - `setTradingVisible(visible)` / `isTradingVisible()`: hides the positions, orders and fills. None is drawn or can be pressed, and they still follow the execution adapter.
  - `setTradingLocked(locked)` / `isTradingLocked()`: no line or tag of theirs can be dragged. Their buttons still act.
  - `setIndicatorsVisible(ids, visible)`: one undo step for several indicators.

### Patch Changes

- 5732771: The time axis says which year is on view when no new year is labelled there: panned back into history, it read "Mar … Apr" with no year until a January came on view. A tag at the left end, in the style of the timezone tag at the right, writes what the labels leave out, as of the first bar on view: the year among months, the month and year among days, the whole date among the times of one day. Over a label at the left end it stands in for it and says what it said ("Mar 2023" over "Mar"). It is left out where a year is labelled, and when the labels come from your own `timeFormatter`.
- f9a700a: The watchlist row of the chart's own symbol, with no quote for it, shows the day's move: against the close before the last day in the bars, in the exchange's zone, as the symbol info panel reads it. It was read against the first bar loaded, so a daily chart showed the move over its whole history. With no day before the last in the bars, the row shows no move. A `refPrice` given with `setWatchlistEntry` still wins.
- Updated dependencies [1d30fff]
- Updated dependencies [df27329]
- Updated dependencies [c105460]
- Updated dependencies [0f66f7f]
- Updated dependencies [c977b58]
- Updated dependencies [c9379d6]
- Updated dependencies [5732771]
  - @tradecanvas/commons@2.15.0
  - @tradecanvas/core@2.15.0

## 2.14.0

### Minor Changes

- 94a5466: A choice input's `options` take `{ value, label }` as well as plain values: the indicator settings dialog and the legend show the label, and the indicator is given the value. `describeInputs()` gives the labels as `optionLabels`.
- fe4a897: A custom indicator's colours can follow the theme: its descriptor takes `defaultStyle`, a style or a function of the theme (`(theme) => ({ colors: … })`). An instance on it changes with `chart.setTheme()`, a colour someone picks for it stays, and it sits under the viewer's saved default (`chart.setIndicatorDefaults()`). A saved layout and the widget's _Save as default_ leave out what the theme gives. An indicator's `render` is also given `{ theme }`, the theme the chart draws with, as its fifth argument.
- 433f450: A plot of `kind: 'markers'` marks the bars where its field has a value: a `shape` (`'dot'`, `'triangleUp'`, `'triangleDown'`) at the value, or above the bar's high or below its low on the price pane (`position: 'aboveBar' | 'belowBar'`). It gets no value in the legend, no tag on the price axis, no column in the CSV export and no place in the data window, and is not offered as a line another indicator can read.
- d01856c: `ChartWidget` takes `plugins` (your indicators, drawing tools, chart types and overlays), typed, and `chartOptions.plugins` is typed too. They are registered with the widget's chart before it restores a saved layout, a template or a shared view, so a layout that names an indicator of your own gets it back.

### Patch Changes

- c511392: The Powered by badge without the chart: `@tradecanvas/chart/brand` exports the badge (`createPoweredBy`, `poweredByHtml`, `poweredByLayout`, the mark and the wordmark) and reaches none of the chart, so a page that shows the badge and draws no chart no longer loads the chart's engine with it. The Svelte `<PoweredBy>` imports from it. The main entry still exports the same names.
- 465101e: The MCP server's `custom_indicator` tool gives the guide to writing an indicator of your own: the descriptor, `calculate`, the incremental `update` and `revisesBefore`, drawing with the theme, colours by theme, registering it before a saved layout is read, and what the chart reads off the descriptor, with code type-checked against the packages. `IndicatorBase.render` takes the render context, so an override can pass it on, and `IndicatorRenderContext` is exported from `@tradecanvas/chart`.
- 779b49f: Larger targets for a finger: on a touch screen, a pane's fold and maximise buttons take about 30 by 32 px, the range presets, Go to date and "more" at least 32 by 32 px, and the clock is 32 px tall. On a desk, a legend row's Hide, Settings, More and Remove are 24 px wide each.
- Updated dependencies [94a5466]
- Updated dependencies [465101e]
- Updated dependencies [fe4a897]
- Updated dependencies [433f450]
  - @tradecanvas/commons@2.14.0
  - @tradecanvas/core@2.14.0

## 2.13.1

### Patch Changes

- 5f40b8b: The legend takes less of a phone's chart. An indicator's row in `ChartWidget`'s legend showed its buttons (show, settings, more, remove) at all times on a touch screen, so a few rows covered the candles at the top left; they now show once a tap opens the row, as a hover does with a mouse, and a tap of its name then opens the settings. They are further apart for a thumb. A pane's first row stops short of the pane's buttons, which covered the end of its values. On a chart too narrow for the legend's prices on one line, the volume ends their last line when it fits there, instead of taking a line of its own.
- Updated dependencies [5f40b8b]
  - @tradecanvas/core@2.13.1
  - @tradecanvas/commons@2.13.1

## 2.13.0

### Patch Changes

- 8850740: The chart's screen-reader summary follows the last bar: its "Last price" is said again, at most once a second, when a feed's `bar` updates (forming or closed), `updateLastBar`, `updateLastBarFromTick`, or a replay's steps and forming bar change the last bar's close, not only when the series grows.
- 196e02e: The order book during a replay: `pushDepthSnapshot` without a time stamps a live book at the live series' last bar, not at the bar the replay is on; the liquidity heatmap draws only the books of the bars the replay has shown, and all of them again after it; the depth overlay, the live market's book, is not drawn beside a replay's price and comes back when it ends. `DepthHeatmapRenderer.setShownUntil(time)` draws only the books stamped before `time` (null draws them all).
- 77aa135: `ChartWidget`'s replay bar is a row under the chart, across the widget, instead of a bar floating over the main pane's foot: the chart is made shorter for it while it is open, so the volume and the bottom panes are no longer covered. The widget no longer sets `--tcw-replay-foot` or `--tcw-replay-plot-*` on it.
- Updated dependencies [b27aa3f]
- Updated dependencies [196e02e]
  - @tradecanvas/core@2.13.0
  - @tradecanvas/commons@2.13.0

## 2.12.1

### Patch Changes

- e299da1: HNX_SESSIONS and UPCOM_SESSIONS (and so MARKET_HNX and MARKET_UPCOM) open at 09:00 instead of 09:15: neither exchange has an opening auction, so continuous matching starts at 9:00. UPCOM_SESSIONS' afternoon runs to 15:00 instead of 14:30, as UPCoM has no closing auction and matches until 15:00.
- Updated dependencies [e299da1]
  - @tradecanvas/commons@2.12.1
  - @tradecanvas/core@2.12.1

## 2.12.0

### Minor Changes

- a515c66: `MatrixChart` takes `cellWidth`: `'square'` (default) keeps square cells, `'fill'` spreads the columns over the width beside the row names, and a number sets each column's width in pixels, no wider than the room. Rows keep their height, so a matrix of a few columns, such as a statement's lines by period, uses the chart. Cells in the layout carry `width` and `height` beside `size`, and the layout `pitchX` and `pitchY` beside `pitch`.

### Patch Changes

- Updated dependencies [a515c66]
  - @tradecanvas/commons@2.12.0
  - @tradecanvas/core@2.12.0

## 2.11.2

### Patch Changes

- 1eff94b: The colour bar under `MatrixChart` and `CalendarChart` is as wide as its labels need when the chart is narrower, so a one-column matrix no longer prints `-10.0%`, `0.0%` and `+10.0%` over each other. The bar measures its labels: the middle one is left out when it would touch an end, and the ends too when even they cannot stand apart.
- Updated dependencies [1eff94b]
  - @tradecanvas/core@2.11.2
  - @tradecanvas/commons@2.11.2

## 2.11.1

### Patch Changes

- 63fd898: A widget fed its own bars (`setData`, no adapter or feed) names its symbol on the legend, at the start and after `setSymbol`. A grid's link switches (Symbol, Interval, Crosshair, Time) show on as blue text, as the scale's switches do, instead of the chosen-button fill, under which the blue washed out in the dark Print look.
  - @tradecanvas/commons@2.11.1
  - @tradecanvas/core@2.11.1

## 2.11.0

### Minor Changes

- 24ce531: `depthOverlay.rowOrigin` sets where the depth overlay's rows start: with `rowSize`, row k runs from `rowOrigin + k × rowSize` to the next row's start, and a level on a row's start is in that row. `rowOrigin: -tick / 2` lines the book up with a footprint whose cells start at multiples of its row size.

### Patch Changes

- Updated dependencies [24ce531]
  - @tradecanvas/commons@2.11.0
  - @tradecanvas/core@2.11.0

## 2.10.0

### Minor Changes

- 26562df: Moving an app from another charting library without changing its backend. `feedFromJsApi(datafeed)` turns a datafeed written for the callback-style JS API (`onReady`, `resolveSymbol`, `getBars`, `subscribeBars`, and `searchSymbols`, `getQuotes`, `subscribeQuotes` when it has them) into a `DataFeed`: it resolves each symbol once, turns timeframes into resolutions and the chart's requests into `from`/`to` in seconds, and loads the series again when the datafeed resets its cache. `udfFeed({ url })` reads a UDF server, asking again every `updateFrequency` ms for live bars and quotes. `resolutionToTimeframe` and `timeframeToResolution` convert intervals. The MCP server gains `migration_plan`, `migration_lookup` and `convert_widget_options`, which map the old library's options, featuresets, overrides, studies, drawings, methods, datafeed and broker members to TradeCanvas's, and say what has no equivalent.

### Patch Changes

- Updated dependencies [26562df]
  - @tradecanvas/commons@2.10.0
  - @tradecanvas/core@2.10.0

## 2.9.0

### Minor Changes

- 819f3f7: The depth overlay takes a `rowSize` in price: the book's levels are added up into rows that far apart, each drawn from half a row below its price to half a row above, so a dense book under a coarse price scale, or a book with empty levels, draws even bars.

### Patch Changes

- Updated dependencies [819f3f7]
  - @tradecanvas/commons@2.9.0
  - @tradecanvas/core@2.9.0

## 2.8.1

### Patch Changes

- cd17ae2: `DepthOverlayConfig` is exported from `@tradecanvas/chart`, the type `setDepthOverlay`, `getDepthOverlay` and the `depthOverlay` option take.
  - @tradecanvas/commons@2.8.1
  - @tradecanvas/core@2.8.1

## 2.8.0

### Minor Changes

- f106063: The order book can be drawn on a chart that only shows prices: `features: { depth: true }` needs no orders and works with `trading: false`. `chart.setDepthOverlay` (and the `depthOverlay` option) take a `mode` (`'cumulative'`, the default, or `'level'`, each price's own size), `markBest` (a line at the best bid and ask) and the bars' `maxWidth` and colours. Books are read in any order and bad levels are ignored.

### Patch Changes

- Updated dependencies [f106063]
  - @tradecanvas/commons@2.8.0
  - @tradecanvas/core@2.8.0

## 2.7.0

### Minor Changes

- 8d16916: Three more drawing tools, 76 in all: `disjointChannel` (two lines leaning opposite ways), `flatTopBottom` (a sloping line and a level one) and `rotatedRectangle` (a rectangle at any angle). Each takes three points and a fill; the two channels extend and carry alerts.

### Patch Changes

- Updated dependencies [8d16916]
  - @tradecanvas/commons@2.7.0
  - @tradecanvas/core@2.7.0

## 2.6.0

### Minor Changes

- 787f14e: A line's and a rectangle's words are typed in place in ChartWidget: a Text button on the toolbar over the selected drawing, Text in its menu, or a double-click on the words opens the box a text tool has. `drawingDoubleClick` carries where it was (`{ id, x, y }`).

### Patch Changes

- Updated dependencies [787f14e]
  - @tradecanvas/commons@2.6.0
  - @tradecanvas/core@2.6.0

## 2.5.0

### Minor Changes

- 67d58ce: Marks on the chart: `chart.setMarks`, `addMark`, `removeMark`, `getMarks` and `clearMarks` put headlines, earnings dates, dividends and splits on the bars they happened in, as badges at the foot of the price pane that the pointer reads and a click opens (`markHover`, `markClick`, `marksChange`; feature switch `marks`). ChartWidget marks the symbol's headlines from its news source by itself (`newsMarks: false` stops it).

### Patch Changes

- Updated dependencies [67d58ce]
  - @tradecanvas/commons@2.5.0
  - @tradecanvas/core@2.5.0

## 2.4.0

### Minor Changes

- 00fcfb0: An order can open a position that already trails: `trailingStop` on `OrderPlaceIntent` and `TradingOrder`, a Trailing stop switch under the stop-loss in the order ticket, and TSL on a waiting order's stop. The trail button on a stop's tag is filled while the stop is trailing.

### Patch Changes

- Updated dependencies [00fcfb0]
  - @tradecanvas/core@2.4.0
  - @tradecanvas/commons@2.4.0

## 2.3.0

### Minor Changes

- 12f7164: A trailing stop: a position's `trailingStop` is the distance its stop-loss keeps behind the best price, never moving back. The stop's tag reads TSL and has a button that starts a trail at its distance from the price now, or ends one (`lineButtons.trailStop`); `modifyPositionIntent({ positionId, trailingStop })` does the same from code, and `PaperExecutionAdapter` moves the stop on each price.

### Patch Changes

- Updated dependencies [12f7164]
  - @tradecanvas/core@2.3.0
  - @tradecanvas/commons@2.3.0

## 2.2.2

### Patch Changes

- dc94f17: Every tag on the price axis is one shape: the axis's width, no arrow or notch, its price in one column with the scale's own labels. The last price's, the crosshair's, an order's, an alert's, a drawing's and an indicator value's no longer differ in width and inset.
- Updated dependencies [dc94f17]
  - @tradecanvas/core@2.2.2
  - @tradecanvas/commons@2.2.2

## 2.2.1

### Patch Changes

- d25cd02: The alerts panel opens on its alerts, with the form behind a `+` in its header (open when there is none yet), and a price that has not moved reads `0.00%` in the watchlist, neither up nor down.
  - @tradecanvas/commons@2.2.1
  - @tradecanvas/core@2.2.1

## 2.2.0

### Minor Changes

- 182207a: A Fibonacci retracement puts level 0 where the move ends (its option is now `reversed`; the earlier `reverse` is still read), its levels and an extension's stay between their points with each label beside its line's end, a parallel channel has its middle line, and a horizontal line's price and a vertical line's time are tagged on the axes whether selected or not. Drawings saved before keep the look they were drawn with: `DrawingOptionDef` gains `savedDefault` and `invertedAlias`.

### Patch Changes

- Updated dependencies [182207a]
  - @tradecanvas/core@2.2.0
  - @tradecanvas/commons@2.2.0

## 2.1.2

### Patch Changes

- 7cfaaae: The two axes read at a glance. The price scale takes the largest round step whose labels sit no farther apart than 56 px (it left a laptop six labels where sixteen fit). The last price's line is dotted, the crosshair's tags are quieter than the last price's, a date on a tag names its month (`Nov 12 23:05`, never `11/12`), a new day is in the heavier weight on the time axis, and the dark theme's grid is a step lighter. `lastPrice.style`, `crosshair.labelBackground` and `crosshair.labelTextColor` set the old looks back.
- Updated dependencies [7cfaaae]
  - @tradecanvas/core@2.1.2
  - @tradecanvas/commons@2.1.2

## 2.1.1

### Patch Changes

- 289d839: With no decimals set by the symbol or the market, a price under 1 shows at least four significant figures of itself on the legend, the crosshair and the tags beside the axis (0.000004349 where it read 0.00000435): the price scale's step alone left a sub-cent coin two or three. `autoPricePrecision`, `chart.roundPrice` and `chart.getPriceStep` follow.
- Updated dependencies [289d839]
  - @tradecanvas/core@2.1.1
  - @tradecanvas/commons@2.1.1

## 2.1.0

### Minor Changes

- a77d4d1: `SymbolInfo.delayMinutes`: a symbol whose prices run behind the market says by how much, and the widget's status bar reads "Delayed 15 min", with a ring in place of the live dot, where it read "Live".

### Patch Changes

- Updated dependencies [a77d4d1]
  - @tradecanvas/commons@2.1.0
  - @tradecanvas/core@2.1.0

## 2.0.5

### Patch Changes

- b1876ad: A price however small keeps its figures away from the axis: the watchlist, the market profile's stats, the data window, the alerts list and what a position makes or loses show four significant figures of a price under 1, where they stopped at a fixed count of decimals or wrote `7.855e-8`. The watchlist writes a symbol at its own `pricePrecision` when its entry in `symbols` gives one. `smallValueDecimals` and `MAX_PRICE_DECIMALS` are exported from `@tradecanvas/commons`.
- Updated dependencies [b1876ad]
  - @tradecanvas/core@2.0.5
  - @tradecanvas/commons@2.0.5

## 2.0.4

### Patch Changes

- The packages' npm pages say what TradeCanvas is: descriptions that name it as an open-source trading chart library, the keywords people search by, and tradecanvas.dev as the homepage. No code changed.
  - @tradecanvas/commons@2.0.4
  - @tradecanvas/core@2.0.4

## 2.0.3

### Patch Changes

- 14aa5a1: A drawing tool's menu opens every time the pointer comes to its button: moving from one tool button to another by way of the gap between them, or the chart, sometimes left the pointer on a button with no menu.
  - @tradecanvas/commons@2.0.3
  - @tradecanvas/core@2.0.3

## 2.0.2

### Patch Changes

- e8f499a: A note, a callout, a signpost and a balloon write in a bubble filled with their colour, in the ink that reads on it, where a faint tint let the candles show through their words; a fill or a text colour set by hand is kept. A callout's pointer is its bubble's tail, leaving the side that faces the point, in place of a hairline. The box a text is typed in is as wide as the text on the chart, so a line no longer breaks in two while it is typed, and an empty one shows the tool's name.
- Updated dependencies [e8f499a]
  - @tradecanvas/core@2.0.2
  - @tradecanvas/commons@2.0.2

## 2.0.1

### Patch Changes

- 93049d0: A selected drawing's toolbar waits in one place, near the top of the price pane (at its foot on a narrow chart), whichever pane the drawing is on, where it was put over the drawing and covered a text or a price label just drawn; it no longer follows the drawing. Dragging it by its grip keeps it where it is dropped, and a double-click on the grip sends it back. The widget's Vietnamese strings keep the trading terms Vietnamese traders use in English (Bar replay, Liquidity heatmap, Crosshair, Watchlist, Trend line, DOM ladder, Spread…).
  - @tradecanvas/commons@2.0.1
  - @tradecanvas/core@2.0.1

## 2.0.0

### Major Changes

- 6dd0f76: The chart and the widget open with more room, on even pixels, and sharp at 125% and 150%. This changes how they look by default; one option gives the look of 1.x back.

  **To keep the look of 1.x**: `new ChartWidget(host, { ui: { density: 'classic' } })` (or `widget.setUI({ density: 'classic' })`) is the widget as it was (at 100% the same pixels on the chart, but for the price axis's tick marks, which are sharper; in a button wider than its label, the arrow now keeps to the far edge, and on a wide screen Print's small headings grow with the rest of its type). For a `Chart` of your own, `new Chart(host, { density: 'compact' })`. `ui: { density: 'compact' }`, the smaller controls with classic bars, is unchanged.

  What is new by default:

  - **A chart leaves more room around its bars.** `density: 'comfortable'` is the default of `Chart`: golden bars (`barLayout: 'golden'`, the body 62% of its slot, which only the widget opened with before), 8 slots past the newest bar instead of 5, φ⁻⁴·⁵ (11.5%) of the height free above and below the prices instead of φ⁻⁵ (9%), a gap of φ⁻⁶ (5.6%) between the candles and the volume band instead of φ⁻⁷ (3.4%), and the legend 12 px in from the plot's corner instead of 8. `chart.setDensity()` / `getDensity()` change and read it; `CHART_SPACING` holds the numbers. `barLayout` and `rightMargin` still win when you set them.
  - **The widget's sizes and spacing are even numbers of pixels**, so an icon sits a whole number of pixels from its button's edge and never on half of one. Print's button and menu row are 34 px (from 33); the drawing tools' column is 40 in Terminal, 48 in Capsule and 38 in Desk (from 39, 47 and 37); spacious sizes are even too. Spacing (`--tcw-space-1` to `-7`) is 2, 4, 6, 8, 12, 20, 32 (from 2, 3, 5, 8, 13, 21, 34), and on a wide screen each grown size goes to the even number nearest. A line of body text is 18 px at 13 px.
  - **Controls have a step more padding**: 12 px beside a toolbar button's label, a menu row's text and the toolbar's first button, from 8. New tokens to set them: `--tcw-control-pad`, `--tcw-bar-pad`, `--tcw-menu-row-pad`; also `--tcw-line-height`, `--tcw-line-xs`, `--tcw-legend-line`, `--tcw-legend-line-pane` and `--tcw-text-w`.
  - **Hairlines are sharp at 125% and 150%.** The chart's canvases take the browser's own count of device pixels, so they are no longer stretched or shifted by a fraction of a pixel, and the grid, the axes' lines and ticks, the last price's line, order, alert, limit and level lines, a pane's divider and the edges of price tags land on whole device pixels. A 1 px line is one device pixel wide at 125% and at 150%, as a 1 px border is; the crosshair was two at 150%. A line of a width between whole pixels now takes the whole pixels below it (1.5 px is one device pixel at 100%, where it was two).
  - A price label the top or the bottom of its pane would cut is left out; its grid line stays.
  - The React, Vue and Svelte components no longer set `rightMargin: 5` themselves: the room past the newest bar is the chart's (8 slots, or 5 with `options={{ density: 'compact' }}`).

  For a look of your own: `evenPx(n)` from `@tradecanvas/commons` rounds a size to the even number nearest. `PRICE_SCALE_MARGIN` from `@tradecanvas/core` is now φ⁻⁴·⁵, the default density's margin; `DEFAULT_CHART_OPTIONS.rightMargin` and a `Viewport` made without one are 8.

- 31f5c88: The names deprecated in 1.x are removed.

  | Removed                                                             | Use                                                                |
  | ------------------------------------------------------------------- | ------------------------------------------------------------------ |
  | `chart.setTimezone(tz)`                                             | `chart.setTimeZone(tz)`                                            |
  | `chart.getTimezone()`                                               | `chart.getTimeZone()`                                              |
  | `chart.getEffectiveTimezone()`                                      | `chart.getEffectiveTimeZone()`                                     |
  | `chart.getExchangeTimezone()`                                       | `chart.getExchangeTimeZone()`                                      |
  | `chart.setTimezoneOffset(minutes)`                                  | `chart.setTimeZone(minutes)`                                       |
  | `EXCHANGE_TIMEZONE`                                                 | `EXCHANGE_TIME_ZONE`                                               |
  | `SymbolInfo.timezone`                                               | `SymbolInfo.timeZone`                                              |
  | `TimeFormatContext.kind` `'date'`                                   | `'year'`, `'month'`, `'day'` (the axis gave no `'date'` since 1.x) |
  | `SessionBreaks.setLocale()`, `renderLabels()` (`@tradecanvas/core`) | nothing: both did nothing                                          |
  | the widget string `replay.barsPerSecond`                            | nothing: unused; the speed reads `replay.rate`                     |

  **`SymbolInfo.timezone` is no longer read.** A symbol that gives only `timezone` (from `symbols`, `resolveSymbol`, a feed or an adapter) has no zone of its own now: `setTimeZone('exchange')` and the dates of daily bars fall back to the market's zone or UTC, its own `sessions` are not shaded, and its status reads as a market that trades around the clock. A `timezone` still passed is carried along in `getSymbolInfo()` and nothing reads it. Rename the field where you build symbols.

  Not changed: the widget's setting is still `timezone` (`widget.setSettings({ timezone: 'exchange' })`), and so are the string keys `settings.timezone` and `menu.chart.timezone`.

  The docs have a page for the move from 1.x: Moving to 2.0.

- 90149cc: The dark and the light theme set the chart's text in `FIGURES_FONT_FAMILY`, a new constant (Segoe UI, Roboto, Helvetica Neue, Arial: sans faces whose digits are one width), where they named a monospaced one: a `Chart` of your own draws its axes, tags, crosshair pills and legend as the widget and the finance charts do. `font: { family: MONO_FONT_FAMILY }` keeps the monospaced figures. `DEFAULT_FONT_FAMILY` is renamed `MONO_FONT_FAMILY`, since the face it names is no longer the default. The finance charts take the same face, in place of `SANS_FONT_FAMILY`. The widget, which sets its chart's face from its look, is unchanged.

### Minor Changes

- 1d4a78c: The finance charts draw their text in the system's sans face, as the widget's figures are, where they used the theme's monospaced one. Every finance chart takes `font` (the face and sizes; `{ family: DEFAULT_FONT_FAMILY }` brings the monospaced face back, and a theme with a face of its own keeps it) and `locale` (a BCP 47 tag for how numbers, percentages and dates are written; the browser's language without one). A depth chart's `spreadLabel` takes a word of yours; `PerformanceDashboard` takes `font`, `locale` and `labels` for its titles and stat names. The depth, equity curve, waterfall, sparkline and gauge charts describe themselves to screen readers when no `ariaLabel` is given. `@tradecanvas/core` exports `numberFormat`, `percentFormat` and `financeTheme`, and `axisFormat` takes a locale; `@tradecanvas/chart` exports `DEFAULT_DASHBOARD_LABELS` and the `DashboardLabels` type.
- 9777fb2: The depth, equity curve and waterfall charts are laid out as the newer finance charts are: margins sized to their labels and 12 px from the edge (they were fixed numbers), value axes in round steps, a time axis in round times, numbers as on the other charts, and the shared rounded tooltip (also on the heatmap). They look different from 1.x. On a touch screen a tap now shows the tooltip of every finance chart that has one and keeps it until a tap elsewhere. The canvases are sized in the container's own device pixels and follow a change of pixel ratio, and hairlines fall on whole device pixels, so the charts are sharp at 125% and 150%. A waterfall's long labels are turned in the room they need and cut with an ellipsis; an equity curve names its benchmark in a legend and takes points in any order of time; a depth chart writes small prices in full; a heatmap's default colours follow the theme. `@tradecanvas/core` exports `computeWaterfallLayout`, `hitWaterfallBar`, `computeEquityLayout` and `computeDepthLayout`.

### Patch Changes

- 2b05f68: Fixes in the older finance charts. A waterfall keeps its running total through a step of 0 (it was read as a subtotal) and through a value that is no number, and its turned labels are drawn in place on screens with a pixel ratio other than 1. `setOptions` now applies `theme` on `DepthChart`, `EquityCurveChart`, `WaterfallChart`, `SparklineChart`, `GaugeChart` and `HeatmapChart`, `crosshair` on the four with a readout and `onCellClick` on a heatmap made without one; `ariaLabel` labels all of them. Colours given as `#rgb`, with an alpha or as `rgb()` fade correctly under a sparkline, an equity curve and a depth chart. An equity curve reads its benchmark at the pointed time, draws flat data with its value labels, and keeps a longer benchmark inside the plot. A depth chart draws a book of one level, as a shelf out to the plot's edge, and marks no middle price or spread on a book with one side; a heatmap gives a `NaN` value the scale's `zero` colour and no value text, and a `NaN` weight no room. With no data, an equity curve, a depth chart and a waterfall draw their background.
- 476a246: A retry of a dropped connection sends `connectionChange` with `state: 'reconnecting'` once an attempt, with that attempt's number (it was sent twice, the first with the number before). A `disconnect()` or a switch of symbol or timeframe while a feed's first bars are still loading now aborts that `getBars` request through its `signal`, as it did for a series already streaming.
- 5ff644f: However many indicator panes are open, the price pane keeps at least 38.2% of the chart's height: the open panes share the rest, each by the same part of the height it was given (six panes on a laptop used to leave the price pane no height and the chart blank). The panel beside the chart grows with the look's type on a wide screen, its limits with it. Go to keeps its buttons in view in a window under about 630 px high. A select in a settings dialog is as tall as the number field beside it.
- Updated dependencies [6dd0f76]
- Updated dependencies [1d4a78c]
- Updated dependencies [9777fb2]
- Updated dependencies [1e4f8f9]
- Updated dependencies [2b05f68]
- Updated dependencies [476a246]
- Updated dependencies [31f5c88]
- Updated dependencies [90149cc]
  - @tradecanvas/core@2.0.0
  - @tradecanvas/commons@2.0.0

## 2.0.0-beta.7

### Major Changes

- 90149cc: The dark and the light theme set the chart's text in `FIGURES_FONT_FAMILY`, a new constant (Segoe UI, Roboto, Helvetica Neue, Arial: sans faces whose digits are one width), where they named a monospaced one: a `Chart` of your own draws its axes, tags, crosshair pills and legend as the widget and the finance charts do. `font: { family: MONO_FONT_FAMILY }` keeps the monospaced figures. `DEFAULT_FONT_FAMILY` is renamed `MONO_FONT_FAMILY`, since the face it names is no longer the default. The finance charts take the same face, in place of `SANS_FONT_FAMILY`. The widget, which sets its chart's face from its look, is unchanged.

### Patch Changes

- Updated dependencies [90149cc]
  - @tradecanvas/commons@2.0.0-beta.7
  - @tradecanvas/core@2.0.0-beta.7

## 2.0.0-beta.6

### Patch Changes

- Updated dependencies [1e4f8f9]
  - @tradecanvas/commons@2.0.0-beta.6
  - @tradecanvas/core@2.0.0-beta.6

## 2.0.0-beta.5

### Minor Changes

- 1d4a78c: The finance charts draw their text in the system's sans face, as the widget's figures are, where they used the theme's monospaced one. Every finance chart takes `font` (the face and sizes; `{ family: DEFAULT_FONT_FAMILY }` brings the monospaced face back, and a theme with a face of its own keeps it) and `locale` (a BCP 47 tag for how numbers, percentages and dates are written; the browser's language without one). A depth chart's `spreadLabel` takes a word of yours; `PerformanceDashboard` takes `font`, `locale` and `labels` for its titles and stat names. The depth, equity curve, waterfall, sparkline and gauge charts describe themselves to screen readers when no `ariaLabel` is given. `@tradecanvas/core` exports `numberFormat`, `percentFormat` and `financeTheme`, and `axisFormat` takes a locale; `@tradecanvas/chart` exports `DEFAULT_DASHBOARD_LABELS` and the `DashboardLabels` type.

### Patch Changes

- Updated dependencies [1d4a78c]
  - @tradecanvas/commons@2.0.0-beta.5
  - @tradecanvas/core@2.0.0-beta.5

## 2.0.0-beta.4

### Minor Changes

- 9777fb2: The depth, equity curve and waterfall charts are laid out as the newer finance charts are: margins sized to their labels and 12 px from the edge (they were fixed numbers), value axes in round steps, a time axis in round times, numbers as on the other charts, and the shared rounded tooltip (also on the heatmap). They look different from 1.x. On a touch screen a tap now shows the tooltip of every finance chart that has one and keeps it until a tap elsewhere. The canvases are sized in the container's own device pixels and follow a change of pixel ratio, and hairlines fall on whole device pixels, so the charts are sharp at 125% and 150%. A waterfall's long labels are turned in the room they need and cut with an ellipsis; an equity curve names its benchmark in a legend and takes points in any order of time; a depth chart writes small prices in full; a heatmap's default colours follow the theme. `@tradecanvas/core` exports `computeWaterfallLayout`, `hitWaterfallBar`, `computeEquityLayout` and `computeDepthLayout`.

### Patch Changes

- Updated dependencies [9777fb2]
  - @tradecanvas/core@2.0.0-beta.4
  - @tradecanvas/commons@2.0.0-beta.4

## 2.0.0-beta.3

### Patch Changes

- 2b05f68: Fixes in the older finance charts. A waterfall keeps its running total through a step of 0 (it was read as a subtotal) and through a value that is no number, and its turned labels are drawn in place on screens with a pixel ratio other than 1. `setOptions` now applies `theme` on `DepthChart`, `EquityCurveChart`, `WaterfallChart`, `SparklineChart`, `GaugeChart` and `HeatmapChart`, `crosshair` on the four with a readout and `onCellClick` on a heatmap made without one; `ariaLabel` labels all of them. Colours given as `#rgb`, with an alpha or as `rgb()` fade correctly under a sparkline, an equity curve and a depth chart. An equity curve reads its benchmark at the pointed time, draws flat data with its value labels, and keeps a longer benchmark inside the plot. A depth chart draws a book of one level, as a shelf out to the plot's edge, and marks no middle price or spread on a book with one side; a heatmap gives a `NaN` value the scale's `zero` colour and no value text, and a `NaN` weight no room. With no data, an equity curve, a depth chart and a waterfall draw their background.
- Updated dependencies [2b05f68]
  - @tradecanvas/core@2.0.0-beta.3
  - @tradecanvas/commons@2.0.0-beta.3

## 2.0.0-beta.2

### Patch Changes

- 476a246: A retry of a dropped connection sends `connectionChange` with `state: 'reconnecting'` once an attempt, with that attempt's number (it was sent twice, the first with the number before). A `disconnect()` or a switch of symbol or timeframe while a feed's first bars are still loading now aborts that `getBars` request through its `signal`, as it did for a series already streaming.
- Updated dependencies [476a246]
  - @tradecanvas/core@2.0.0-beta.2
  - @tradecanvas/commons@2.0.0-beta.2

## 2.0.0-beta.1

### Major Changes

- 31f5c88: The names deprecated in 1.x are removed.

  | Removed                                                             | Use                                                                |
  | ------------------------------------------------------------------- | ------------------------------------------------------------------ |
  | `chart.setTimezone(tz)`                                             | `chart.setTimeZone(tz)`                                            |
  | `chart.getTimezone()`                                               | `chart.getTimeZone()`                                              |
  | `chart.getEffectiveTimezone()`                                      | `chart.getEffectiveTimeZone()`                                     |
  | `chart.getExchangeTimezone()`                                       | `chart.getExchangeTimeZone()`                                      |
  | `chart.setTimezoneOffset(minutes)`                                  | `chart.setTimeZone(minutes)`                                       |
  | `EXCHANGE_TIMEZONE`                                                 | `EXCHANGE_TIME_ZONE`                                               |
  | `SymbolInfo.timezone`                                               | `SymbolInfo.timeZone`                                              |
  | `TimeFormatContext.kind` `'date'`                                   | `'year'`, `'month'`, `'day'` (the axis gave no `'date'` since 1.x) |
  | `SessionBreaks.setLocale()`, `renderLabels()` (`@tradecanvas/core`) | nothing: both did nothing                                          |
  | the widget string `replay.barsPerSecond`                            | nothing: unused; the speed reads `replay.rate`                     |

  **`SymbolInfo.timezone` is no longer read.** A symbol that gives only `timezone` (from `symbols`, `resolveSymbol`, a feed or an adapter) has no zone of its own now: `setTimeZone('exchange')` and the dates of daily bars fall back to the market's zone or UTC, its own `sessions` are not shaded, and its status reads as a market that trades around the clock. A `timezone` still passed is carried along in `getSymbolInfo()` and nothing reads it. Rename the field where you build symbols.

  Not changed: the widget's setting is still `timezone` (`widget.setSettings({ timezone: 'exchange' })`), and so are the string keys `settings.timezone` and `menu.chart.timezone`.

  The docs have a page for the move from 1.x: Moving to 2.0.

### Patch Changes

- 5ff644f: However many indicator panes are open, the price pane keeps at least 38.2% of the chart's height: the open panes share the rest, each by the same part of the height it was given (six panes on a laptop used to leave the price pane no height and the chart blank). The panel beside the chart grows with the look's type on a wide screen, its limits with it. Go to keeps its buttons in view in a window under about 630 px high. A select in a settings dialog is as tall as the number field beside it.
- Updated dependencies [31f5c88]
  - @tradecanvas/core@2.0.0-beta.1
  - @tradecanvas/commons@2.0.0-beta.1

## 2.0.0-beta.0

### Major Changes

- 6dd0f76: The chart and the widget open with more room, on even pixels, and sharp at 125% and 150%. This changes how they look by default; one option gives the look of 1.x back.

  **To keep the look of 1.x**: `new ChartWidget(host, { ui: { density: 'classic' } })` (or `widget.setUI({ density: 'classic' })`) is the widget as it was (at 100% the same pixels on the chart, but for the price axis's tick marks, which are sharper; in a button wider than its label, the arrow now keeps to the far edge, and on a wide screen Print's small headings grow with the rest of its type). For a `Chart` of your own, `new Chart(host, { density: 'compact' })`. `ui: { density: 'compact' }`, the smaller controls with classic bars, is unchanged.

  What is new by default:

  - **A chart leaves more room around its bars.** `density: 'comfortable'` is the default of `Chart`: golden bars (`barLayout: 'golden'`, the body 62% of its slot, which only the widget opened with before), 8 slots past the newest bar instead of 5, φ⁻⁴·⁵ (11.5%) of the height free above and below the prices instead of φ⁻⁵ (9%), a gap of φ⁻⁶ (5.6%) between the candles and the volume band instead of φ⁻⁷ (3.4%), and the legend 12 px in from the plot's corner instead of 8. `chart.setDensity()` / `getDensity()` change and read it; `CHART_SPACING` holds the numbers. `barLayout` and `rightMargin` still win when you set them.
  - **The widget's sizes and spacing are even numbers of pixels**, so an icon sits a whole number of pixels from its button's edge and never on half of one. Print's button and menu row are 34 px (from 33); the drawing tools' column is 40 in Terminal, 48 in Capsule and 38 in Desk (from 39, 47 and 37); spacious sizes are even too. Spacing (`--tcw-space-1` to `-7`) is 2, 4, 6, 8, 12, 20, 32 (from 2, 3, 5, 8, 13, 21, 34), and on a wide screen each grown size goes to the even number nearest. A line of body text is 18 px at 13 px.
  - **Controls have a step more padding**: 12 px beside a toolbar button's label, a menu row's text and the toolbar's first button, from 8. New tokens to set them: `--tcw-control-pad`, `--tcw-bar-pad`, `--tcw-menu-row-pad`; also `--tcw-line-height`, `--tcw-line-xs`, `--tcw-legend-line`, `--tcw-legend-line-pane` and `--tcw-text-w`.
  - **Hairlines are sharp at 125% and 150%.** The chart's canvases take the browser's own count of device pixels, so they are no longer stretched or shifted by a fraction of a pixel, and the grid, the axes' lines and ticks, the last price's line, order, alert, limit and level lines, a pane's divider and the edges of price tags land on whole device pixels. A 1 px line is one device pixel wide at 125% and at 150%, as a 1 px border is; the crosshair was two at 150%. A line of a width between whole pixels now takes the whole pixels below it (1.5 px is one device pixel at 100%, where it was two).
  - A price label the top or the bottom of its pane would cut is left out; its grid line stays.
  - The React, Vue and Svelte components no longer set `rightMargin: 5` themselves: the room past the newest bar is the chart's (8 slots, or 5 with `options={{ density: 'compact' }}`).

  For a look of your own: `evenPx(n)` from `@tradecanvas/commons` rounds a size to the even number nearest. `PRICE_SCALE_MARGIN` from `@tradecanvas/core` is now φ⁻⁴·⁵, the default density's margin; `DEFAULT_CHART_OPTIONS.rightMargin` and a `Viewport` made without one are 8.

### Patch Changes

- Updated dependencies [6dd0f76]
  - @tradecanvas/core@2.0.0-beta.0
  - @tradecanvas/commons@2.0.0-beta.0

## 1.84.1

### Patch Changes

- 6bf3ef0: The "+" by the price axis takes the click when a drawing's body lies under it. A position's zone (or any filled drawing) that reached the price axis swallowed the click, though the "+" was drawn over it, so no alert or order could be added at a price inside the zone. Only the selected drawing's handle still comes first there; away from the "+" the drawing takes the click as before.
- Updated dependencies [6bf3ef0]
  - @tradecanvas/core@1.84.1
  - @tradecanvas/commons@1.84.1

## 1.84.0

### Minor Changes

- 9996a0f: `indicatorWorker: 'auto'` computes full indicator recomputes in a Web Worker when the series has 50,000 bars or more (default `'off'`); ticks stay on the main thread. Reads stay synchronous, and `getIndicatorOutput(id, { drawn: true })` reads what is drawn without waiting.

### Patch Changes

- Updated dependencies [9996a0f]
  - @tradecanvas/core@1.84.0
  - @tradecanvas/commons@1.84.0

## 1.83.1

### Patch Changes

- 956525f: The symbol search's kinds and exchange filter (and the compare dialog's row under its search) stand off the search field's rule instead of touching it.

  A watchlist row's logo stays beside its ticker on a page whose reset makes images blocks.

  - @tradecanvas/commons@1.83.1
  - @tradecanvas/core@1.83.1

## 1.83.0

### Minor Changes

- 0c79dad: The watchlist:
  - with `persist`, a list added to `lists` later is added to the lists the user kept, and one they removed stays removed;
  - where there is no rail (a grid's charts), the toolbar has a Watchlist button to open it again;
  - a row shows the symbol's logo before its ticker when the symbol has one.

### Patch Changes

- @tradecanvas/commons@1.83.0
- @tradecanvas/core@1.83.0

## 1.82.0

### Minor Changes

- 640f0f2: Cursor kinds and a drawing's span on the axes.

  - `crosshair.cursor` / `setCrosshairCursor` chooses what the pointer looks like: `'cross'` (the default), `'dot'` (the crosshair's lines with a dot for a cursor) or `'arrow'` (no lines; the price and the time still follow the pointer on the axes). ChartWidget's cursor button opens a menu of the three, and the Chart Settings have the row.
  - While a drawing is selected, moved or being drawn, the axes are tinted over its span and its ends are labelled in its colour (`features.drawingAxisSpans: false` turns this off).
  - The eraser glows the drawing a click would remove.
  - A hidden crosshair no longer draws its lines and price in the indicator panes.
  - The drawing tools' menus wait a moment before one takes another's place, so a pointer crossing a button on its way into a menu keeps it; a menu opened from the keyboard gives the focus back to its button.

### Patch Changes

- Updated dependencies [640f0f2]
  - @tradecanvas/core@1.82.0
  - @tradecanvas/commons@1.82.0

## 1.81.0

### Minor Changes

- c6889dc: A quieter loading screen: the candles that say a chart is loading stand alone, with no progress line under them and no panel behind them. A slow switch dims the chart under it less (45%, where it was 55%) and blurs it slightly.

### Patch Changes

- d6bc169: A quote for a symbol longer than 64 characters (a DEX pool's, which names its network, address and pair) reaches the watchlist: quotes take symbols up to 160 characters, as the watchlist and the symbol search have since 1.80.0. `MAX_SYMBOL_LENGTH` is exported from `@tradecanvas/commons`.
- Updated dependencies [d6bc169]
  - @tradecanvas/commons@1.81.0
  - @tradecanvas/core@1.81.0

## 1.80.0

### Minor Changes

- 6157cb6: The ticker everywhere a symbol is named. An indicator on another symbol ("Compare NVDA", which the alert sources name too), a compare line's label, the compare toasts, the object tree's compares, the layouts dialog, the grid's tabs and the order ticket show the symbol without the venue before it, as the toolbar and the legend do. `tickerOf(symbol)`, from `@tradecanvas/chart` or `@tradecanvas/commons`, gives the same. A data export's column for such an indicator is headed the same way ("Compare ETHUSDT"). A watchlist row keeps a pair already written with its slash (a DEX pool's "WBTC/WETH") as it is, where it read "WBTC/W/ETH". A symbol may be up to 160 characters, where it was 64: a DEX pool's, which names its network, its address and its pair, was dropped from the watchlist and the search unseen.

### Patch Changes

- Updated dependencies [6157cb6]
  - @tradecanvas/commons@1.80.0
  - @tradecanvas/core@1.80.0

## 1.79.2

### Patch Changes

- ef7b429: The symbol search's exchange filter shows beside an "All" kind tab even when no kind is known: with plain symbols that name their venues (`BINANCE:BTCUSDT`, `KRAKEN:ETHUSD`), "All exchanges" stood alone at the end of an empty row.
  - @tradecanvas/commons@1.79.2
  - @tradecanvas/core@1.79.2

## 1.79.1

### Patch Changes

- f1a3c79: A watchlist panel under 300 px drops the move, where it dropped it under 250 px. In the dock, which opens at 262, the names keep their room: a list with a price as small as 0.00000528 cut them to "ETH/US…".
  - @tradecanvas/commons@1.79.1
  - @tradecanvas/core@1.79.1

## 1.79.0

### Minor Changes

- 182bae3: A symbol shows as its ticker, without the venue before a colon (`HYPERLIQUID:xyz:NVDA` reads NVDA), on the toolbar, in the legend, the watermark, the symbol search and the info panel; the exchange names where it trades, and the whole symbol is in each tooltip. The drawing tools are six buttons where there were thirteen, each menu listing its tools under the kinds it gathers (`heading` on a tool of your own groups does the same), so an icon keeps its full 26 px in a column of 42 px in Print, where it was 53. A watchlist row is 24 px, a panel under 250 px drops the move, and the dock opens 262 px wide, where it opened at 296.

### Patch Changes

- Updated dependencies [182bae3]
  - @tradecanvas/core@1.79.0
  - @tradecanvas/commons@1.79.0

## 1.78.0

### Minor Changes

- 1262b47: The watchlist reads a line a symbol: the ticker, last price, move and % change, in columns under their names, about half as tall as before. The sparkline beside each price is off by default; `watchlist: { sparkline: true }` brings it back in the move's place. A ticker shows without its venue (`HYPERLIQUID:xyz:NVDA` reads NVDA, the whole symbol on hover).

### Patch Changes

- @tradecanvas/commons@1.78.0
- @tradecanvas/core@1.78.0

## 1.77.0

### Minor Changes

- 95151d5: A "Powered by TradeCanvas" badge: the words, the TC mark and the wordmark in one link, in the text colour around it so it follows a light or dark theme. `<PoweredBy size={14} />` in Svelte; `createPoweredBy()` or `poweredByHtml()` from `@tradecanvas/chart` anywhere else.

### Patch Changes

- @tradecanvas/commons@1.77.0
- @tradecanvas/core@1.77.0

## 1.76.0

### Patch Changes

- Updated dependencies [a8d79d4]
- Updated dependencies [854449e]
  - @tradecanvas/core@1.76.0
  - @tradecanvas/commons@1.76.0

## 1.75.0

### Minor Changes

- db3cedc: Drawings are drawn one way, and easier to read. Handles are rings in the drawing's colour filled with the chart's background, sized to the line, bigger under the pointer and filled while dragged; the others of a selection and locked drawings show small dots, and the nearest handle in reach is the one taken. A drawing under the pointer glows a little, and a drawing being made shows its placed points. Text people write is set at 14 px in the system's sans face (new `font.textFamily` on the chart, set by the widget from its look), and figures at 12 px, both growing with the chart's type; a saved size of 12, the old default, reads as none. Fills follow the line's colour unless set on their own (the old default blue reads as "follow the line"; `LINE_TINT_FILL` and `ownFillColor` in commons). Dashes, dots and arrowheads grow with the line; label boxes take the chart's surface and text colour; text on coloured tags is black or white, whichever reads. A `Chart` paints its element in the theme's background from the start unless the host gave it one, so a dark chart on a light page is no longer drawn on white. `DEFAULT_DRAWING_STYLE` no longer sets `fontSize`.

### Patch Changes

- ae71c05: Measuring tools, positions and profiles read cleaner. A price range is tinted and edged in the rise or fall colour with an arrow and its change on a tag; a date range has an arrow and its bars and time on a tag, its handles halfway up the plot (as Fibonacci time zones' and cyclic lines' now are); a date and price range draws its arrow heads; a measure drops "Price:" and "Bars:", and a measure too short for its arrow head leaves it off. A price range keeps a colour picked for it. Rises and falls take the theme's `trading.profitColor` and `trading.lossColor`, green and red without them (price ranges, Long/Short positions, forecasts). A bars pattern marks the bars it copies with a band instead of a line across the price, and draws its copy sharp. A volume profile draws its histogram inside its range with the range outlined and the value area shaded, and its handles, like an anchored VWAP's, sit where its lines are, not at prices that mean nothing to it. `Chart.getDrawingRect` takes in a drawing's tags and handles, so the widget's floating toolbar keeps clear of them, and a position's entry tag sits past its handle.
- Updated dependencies [5044b7b]
- Updated dependencies [db3cedc]
- Updated dependencies [ae71c05]
  - @tradecanvas/core@1.75.0
  - @tradecanvas/commons@1.75.0

## 1.74.0

### Minor Changes

- 6e60085: The Print look is lighter to look at. Its icons are a size larger (20 px in the toolbar, 26 px in the drawing tools) and drawn in 1 px lines at every size, with smaller anchor dots, its buttons are 33 px, labels are written as they are instead of in capitals, emphasis is a medium weight instead of semibold, the face is Segoe UI Variable on Windows 11, and menus and dialogs sit on a fainter line with a wider shadow. A new `ui.iconStroke` sets the icons' line width in CSS px (0 draws them as the icon set does, as the other looks still do). Where the drawing tools' column is too short for them all, they now shrink down to the icon size and 2 px a side before it scrolls. Labels written as they are, in any look, are a size up (11 px) from labels in capitals. The chart type's toolbar icon is the size of the other toolbar icons, and a drawing tool group is marked by a small triangle in its button's corner instead of a dot. `iconSvg` marks its SVG with the class `tc-icon`.

### Patch Changes

- Updated dependencies [6e60085]
  - @tradecanvas/commons@1.74.0
  - @tradecanvas/core@1.74.0

## 1.73.2

### Patch Changes

- 01d0afe: A toolbar whose width is a fraction of a pixel (a widget in half of a 1535 px grid is 767.5 px wide) no longer folds every button under "more". Once collapsed, "more" sits right at the end of the room, which the fit counted as a pixel past it, so the fit kept folding and switched to icons: your buttons on the left folded too, with half the bar empty.
  - @tradecanvas/commons@1.73.2
  - @tradecanvas/core@1.73.2

## 1.73.1

### Patch Changes

- bb6470e: The symbol search's exchange column takes its text's width up to 144 px, from 89, and the description gives way first. An exchange with a venue, such as "XYZ · HYPERLIQUID", shows whole in a desktop-sized dialog. A phone keeps its 55 px column.
  - @tradecanvas/commons@1.73.1
  - @tradecanvas/core@1.73.1

## 1.73.0

### Minor Changes

- 5ac707a: The drawing tools are a size bigger. Their buttons and icons are a half step of φ over the widget's other buttons: in the Print look a 33 px button with a 20 px icon, in a 53 px column (it was 26 and 16 in 42). The dock's rail matches the column. Where the column is too short for every tool, the buttons shrink back, down to the other buttons' size, before it scrolls. A tool group's menu opens at the column's edge, with no gap a slow pointer could fall into on its way. `density: 'compact'` keeps them at the other buttons' size. The cursor's icon is no longer drawn two pixels smaller than the others.
- 51e3a07: The widget opens the chart with more bars on screen: golden bars, the body φ⁻¹ of its slot at every zoom, opening at φ⁴ ≈ 6.85 px a slot. That is about 250 bars across a 1920 px screen, from about 170. `ui: { density: 'compact' }` keeps the classic bars, a 2 px gap in a 10 px slot, and `chartOptions.barLayout` still wins over the look. A `Chart` of your own keeps `'classic'` as its default.

### Patch Changes

- 91a8abe: The dialogs' search fields (symbol search, indicators, command palette, keyboard shortcuts, layouts) are a band across the dialog with a rule under it: no box and no ring when focused, the typed text a size larger. A dialog's close is sized from its title, and a search field's clear button is the widget's own quiet icon instead of the browser's.
- b42037e: The symbol search grows with a wide screen: 610 px up to a 1597 px screen, then 38.2% of it, up to 987 px. Its symbol column takes up to a quarter of the list (144 to 233 px), so ids with a venue before the ticker show whole, and a symbol keeps a clear gap before its description.
  - @tradecanvas/commons@1.73.0
  - @tradecanvas/core@1.73.0

## 1.72.2

### Patch Changes

- 59146cf: An open Chart Settings dialog shows the settings as they change while it is open, whatever changed them. A setting read back from the chart (`widget.getSettings()` after a change made on `getChart()`) used to leave the dialog showing the old value. The dialog is built again only when something it shows changed, so `widget.setSettings()` with the values it already shows no longer redraws it under the user's pointer.
  - @tradecanvas/commons@1.72.2
  - @tradecanvas/core@1.72.2

## 1.72.1

### Patch Changes

- 1bac61e: ChartWidget loads less up front again: the indicators dialog, the command palette and the symbol search load their code the first time one opens, or once the page is idle after the widget is up, like the settings dialogs. `new ChartWidget()` now brings in 385.8 kB of JavaScript gzipped instead of 394.6 kB (1,457 kB instead of 1,491 kB before compression). Letters typed on the chart while the symbol search's code loads are all kept: it opens with every one of them.
  - @tradecanvas/commons@1.72.1
  - @tradecanvas/core@1.72.1

## 1.72.0

### Minor Changes

- 5c5d273: An indicator's descriptor now says how its plots look, and the chart draws them from it: `fills` shade between two plots (`{ between: ['upper', 'lower'], color: 0, opacity: 0.1 }`), and a plot's `width`, `lineStyle`, `opacity` and `breakOn` keep it at a width of its own, dash it until its style says otherwise, set it back, and break its line where a field such as `session` changes. A band or channel of your own needs no `render` method. The built-in moving averages, channels, bands, VWAPs, pivot points, Chandelier Exit, Supertrend and Parabolic SAR are drawn this way. In ChartWidget's indicator settings, a line its indicator dashes shows as dashed, and Cancel and Reset put it back dashed instead of solid. Supertrend is drawn at the width the settings show, half a pixel thinner than before, and the dashed lines of Chandelier Exit, the pivot levels and Session VWAP's bands take the same dash as the other indicators. The pivot levels other than P stay 1 px whatever the width set, like Session VWAP's bands and Donchian's middle line. Zoomed far out, Parabolic SAR draws one dot per pixel column, and Session VWAP's bands are drawn over its line instead of under it.

### Patch Changes

- b7a154d: ChartWidget loads less up front: the chart settings, an indicator's and a drawing's settings, Go to and the shortcut sheet load their code the first time one opens, or once the page is idle after the widget is up, whichever comes first. `new ChartWidget()` now brings in 394.6 kB of JavaScript gzipped instead of 405.3 kB (1,491 kB instead of 1,549 kB before compression). A bundler puts the dialogs in files of their own; if you serve the package's files yourself, copy the whole `dist` folder, not only the entry files. If a dialog's code can't be loaded (a dropped connection), the widget says so and tries again the next time it is opened. `widget.setTheme()` now gives the watermark the ink of the new mode, as the theme button does; before, it kept the old one.
- Updated dependencies [5c5d273]
  - @tradecanvas/commons@1.72.0
  - @tradecanvas/core@1.72.0

## 1.71.0

### Minor Changes

- 0c85f24: Every built-in indicator says what each input takes. An input's new `kind` (`'int'`, `'number'`, `'boolean'`, `'choice'`, `'source'`, `'color'`, `'text'`), with its `min`, `max` and `step`, decides its field in ChartWidget's indicator settings: a period can no longer be set below the lowest value the indicator uses, Parabolic SAR's step moves by 0.01 instead of 0.1, and a whole number is rounded as it is typed, so the field shows the value the indicator computes with. `describeInputs(descriptor)` lists an indicator's inputs as the settings dialog reads them; the generated docs, the `BuiltInIndicators` notes and the MCP catalog read the same list, and the catalog adds each indicator's group. Supertrend no longer throws with a period of 1.

### Patch Changes

- Updated dependencies [0c85f24]
  - @tradecanvas/commons@1.71.0
  - @tradecanvas/core@1.71.0

## 1.70.0

### Patch Changes

- 5a9e1e6: An undo, a redo and a loaded layout put the indicators back as they were. An indicator taken down and put back keeps its place in the list, so the legend, the order overlays are drawn in and a pane's stack no longer shift; a layout saved with an indicator before the pane's host loads in that order. An input the indicator didn't have (`period` on MACD, say) is taken back by an undo instead of staying. A drawing on a pane that another indicator took over goes back to its pane on undo when that pane held other indicators too, instead of landing on a pane that is gone. `IndicatorEngine.orderIndicators(ids)` puts the engine's indicators in a given order.
- Updated dependencies [5a9e1e6]
  - @tradecanvas/core@1.70.0
  - @tradecanvas/commons@1.70.0

## 1.69.0

### Minor Changes

- c2ed723: A data source of your own can be a `DataFeed`: two Promise-based methods, `getBars({ symbol, timeframe, countBack, before, signal })` and `subscribeBars(request, subscriber)`, which returns its unsubscribe. The chart pages back, reconnects, builds the timeframes the feed lacks and subscribes again on a switch; the feed only answers, and what a subscription sends after its unsubscribe is dropped. Pass it as `feed` where an adapter goes: `chart.connect({ feed, symbol, timeframe })`, the widget's `feed` option, `ChartGrid.connectAll(feed, …)` and the React, Vue and Svelte components' `feed` prop. One feed serves any number of charts, so a `ChartWidgetGrid` takes one in its shared `widget` options. `ManualFeed` keeps the bars you give it (`setBars`) and sends the ones you push (`pushBar`) to the charts subscribed to that series. `feedFromAdapter` and `adapterFromFeed` convert between feeds and adapters. A feed with only the newest bars sets `pagesBack: false`; the chart does not take a quiet feed for a dead one, so a feed reports a dropped connection itself. Adapters work as before; `StreamConfig.adapter` is now optional (give it or `feed`), so code that reads `config.adapter` from a config of its own may need a check.

### Patch Changes

- Updated dependencies [c2ed723]
  - @tradecanvas/commons@1.69.0
  - @tradecanvas/core@1.69.0

## 1.68.1

### Patch Changes

- bd718ff: A chart holding a long history keeps its frame rate while a busy feed runs. The time axis no longer looks at every bar's time on each frame, the day and month lines look only at the new bars when one arrives, and the depth heatmap measures the gap between a snapshot's levels once, when it comes in, rather than on every frame. On a million one-second bars with a feed of 30,000 trades a second, four indicators, orders and the heatmap, the widget went from about 29 to about 57 frames a second, and the main-thread tasks over 50 ms, about one a second, are gone.
- Updated dependencies [bd718ff]
  - @tradecanvas/core@1.68.1
  - @tradecanvas/commons@1.68.1

## 1.68.0

### Minor Changes

- 5170c50: A click on the words on a trend line, ray, extended, info or angle line, arrow, horizontal or vertical line, or inside a rectangle, picks the drawing, and the toolbar over a selected line keeps clear of its words. Escape while a drawing is dragged calls the drag off: a moved or reshaped drawing goes back, a copy being dragged out goes, and nothing is left to undo. The widget's object tree lists the drawings as they stack, the one on top first, so the arrow keys on a grip move a drawing up the list and up the stack together.

### Patch Changes

- Updated dependencies [5170c50]
  - @tradecanvas/core@1.68.0
  - @tradecanvas/commons@1.68.0

## 1.67.0

### Minor Changes

- ecd7b39: The widget fits wide screens, and texts are typed in place. Its bars, buttons, icons and type grow with its width (`ui.scale: 'auto'`, the default): as set up to full HD, then a sixth of φ bigger from 1800 px, a third from 2560 and a half from 3400, the chart's axis type with them; a number sets the scale at every width and `1` keeps the sizes. A text, a note, a callout, a signpost, a balloon or an anchored text or note opens a box over its words when it is drawn and on a double-click: Enter or a click away keeps them, Shift+Enter starts a line, Escape puts them back, and one undo takes a text just drawn and its words away. `DrawingPlugin.textBox`, `Chart.getDrawingTextRect` and `Chart.amendNewDrawing` are new.

### Patch Changes

- Updated dependencies [ecd7b39]
  - @tradecanvas/commons@1.67.0
  - @tradecanvas/core@1.67.0

## 1.66.0

### Minor Changes

- cef38f3: Four drawing tools, 73 in all. `signpost` writes its text on a board atop a post standing on a bar, and `balloon` in a bubble pointing at a bar. `anchoredText` and `anchoredNote` are kept to a place on the screen: they stay put as the chart scrolls, zooms or changes symbol. A tool's `DrawingDescriptor.anchoring: 'screen'` makes its points shares of the plot (`time` across from the left, `price` down from the top, 0 to 1), so a plugin can be kept to the screen too. The widget lists the four in its annotation group, asks for their words as soon as they are drawn, and leaves the Coordinates tab out for the screen ones.

### Patch Changes

- Updated dependencies [cef38f3]
  - @tradecanvas/commons@1.66.0
  - @tradecanvas/core@1.66.0

## 1.65.0

### Minor Changes

- 7131683: Drawings have names, and the object tree works on them. `DrawingState.name` names a drawing (at most 80 characters, kept in saved layouts); `updateDrawing(id, { name })` sets it and `null` clears it, and the object tree lists a drawing by it. In the tree, a click on a drawing's name selects it, a double-click renames it, a button clones it, and a grip drags it onto another row's place in the order (the arrow keys on the grip move it one row; a drawing in a group moves with its group). `moveDrawing(id, index)` takes a place in the order as well as `'front'`, `'back'`, `'forward'` and `'backward'`.

### Patch Changes

- Updated dependencies [7131683]
  - @tradecanvas/commons@1.65.0
  - @tradecanvas/core@1.65.0

## 1.64.0

### Minor Changes

- f62b54f: Lines and boxes take a text. A trend line, a ray, an extended, info or angle line, an arrow, a horizontal or vertical line and a rectangle write `style.text` along the line or inside the box: `textAlign` puts it at an end or the middle, the new `textVAlign` above, on or under the line (top, middle or bottom in a box), and it follows the line's slope. The widget's Text tab has both rows. A horizontal line and ray can hide their price (`showPrice: false`), and a vertical line can show its bar's time as the crosshair writes it (`showTime: true`). A rectangle has eight handles, one per corner and one per side. Fibonacci retracements and extensions draw a dashed trend line through their points (`trendLine`) and can draw every level in one colour (`oneColor`).

### Patch Changes

- Updated dependencies [f62b54f]
  - @tradecanvas/commons@1.64.0
  - @tradecanvas/core@1.64.0

## 1.63.0

### Minor Changes

- e162106: Editing drawings feels like drawing them. The magnet pulls a dragged handle and a moved drawing onto a bar's prices too, and the weak magnet reaches 50 px. Hold Ctrl or ⌘ to turn the magnet over while drawing or dragging, and Shift to keep a line or a path flat, upright or at 45°; Shift + drag measures only on empty chart now. The arrow keys move the selected drawings a bar across or a pixel up or down (Shift: ten), one undo step for a run of presses. Ctrl/⌘ + drag on a drawing drags out a copy, one undo step; on a handle of the selected drawing it reshapes it with the magnet turned over. The shortcut sheet lists all four.

### Patch Changes

- Updated dependencies [e162106]
  - @tradecanvas/core@1.63.0
  - @tradecanvas/commons@1.63.0

## 1.62.0

### Minor Changes

- 8c55a7b: Text on the chart gets a style of its own. `DrawingStyle` takes `bold`, `italic`, `textColor`, `textAlign`, `textBackground` (in `fillColor`), `textBorder` (in `borderColor`) and `textWrap`, and the text tools use them: a Text writes several lines, wraps at a width when given one, and is picked anywhere on its text as drawn; a Note and a Callout can drop their box or border; a Price Label and an Arrow Mark write in bold, italics and their text colour. The widget's Text tab sets all of them; a Text, a Note or a Callout opens on that tab as soon as it is drawn (Cancel takes it back) and when double-clicked; the toolbar over a selection sets the fill and the text colour. The widget now starts with the drawing magnet off, so a drawing goes where it is placed until the magnet button turns it on. `chart.takeBackDrawing(id)` takes back a drawing just made, with its undo step when that is the last one, and `drawingCreate` says `drawn: true` for one the pointer just made.

### Patch Changes

- Updated dependencies [8c55a7b]
  - @tradecanvas/commons@1.62.0
  - @tradecanvas/core@1.62.0

## 1.61.0

### Minor Changes

- e180585: The widget's trash button opens a menu: remove the drawings, the indicators, or both, each with how many there are, in one undo step. `chart.removeAll(what)` does the same from code (`'drawings'`, `'indicators'` or `'all'`) and returns how many of each went; locked drawings stay. The trash button used to remove every drawing, locked ones too, with no way back.

  A drawing tool of your own now types: `DrawingToolType` takes the name a plugin registered (`setDrawingTool('targetLine')`, `addDrawing({ type: 'targetLine', … })`) and still completes the built-in ones, which `BuiltInDrawingToolType` lists. A misspelt built-in name now compiles too; type a value as `BuiltInDrawingToolType` where you want that caught. `UndoRedoManager.group(fn)` keeps every step `fn` records as one. The MCP server still lists the built-in tools for `drawingFavorites`, and `validate_options` notes a name that looks like a mistyped built-in one instead of rejecting a plugin's.

- 45e18a3: Drawings go on indicator panes. A drawing begun on an RSI or MACD pane is made there, on the pane's scale: its anchors' prices are the pane's values, the magnet snaps to the pane's lines, and it moves, scales and is clipped with the pane. `DrawingState.paneId` names the pane (an id from `getIndicatorPanes()`; unset is the price pane, so saved layouts are unchanged), and `addDrawing({ …, paneId })` puts one there from code. When another indicator takes a pane over, its drawings follow, through undo and redo too; when a pane goes, its drawings are hidden until undo brings it back; a loaded layout puts them back on their panes and drops those whose pane it doesn't have. Side and folded panes take none, the tools that read the bars' prices (`priceOnly` in a tool's descriptor: Anchored VWAP, Volume Profile, Long/Short Position) stay on the price pane, and a pane's drawing takes no price alert. `IndicatorEngine.getPaneValuesAt(pane, bar)` gives the values a pane draws at a bar.

### Patch Changes

- Updated dependencies [e180585]
- Updated dependencies [45e18a3]
  - @tradecanvas/commons@1.61.0
  - @tradecanvas/core@1.61.0

## 1.60.0

### Minor Changes

- db2340e: `ReconnectManager` and `ReplayController` are exported from `@tradecanvas/chart`, as the realtime page imports them. Ten chart events carry typed payloads (`executionFill`, `ordersChange`, `positionsChange`, `positionReverse`, `chartContextMenu`, `priceAxisAdd`, `drawingUpdate`, `drawingDoubleClick`, `drawingContextMenu`, `toolModeChange`), so `e.payload` is no longer `unknown` in TypeScript; a cast of one to a shape it does not have no longer compiles. The MCP server's `list_options` finds options one level in by their path (`chartOptions.numberLocale`, `features.priceAxisAddButton`), and `validate_options` checks a `numberLocale` is a tag numbers can be written in.

### Patch Changes

- Updated dependencies [db2340e]
  - @tradecanvas/commons@1.60.0
  - @tradecanvas/core@1.60.0

## 1.59.3

### Patch Changes

- 0f5b05b: The Date and Price Range box writes its volume as the chart's numbers read: in 만, 억 and 조 with `numberLocale: 'ko-KR'`, and with the locale's decimal mark elsewhere (`Vol 2,75M` under `de-DE`).
- Updated dependencies [0f5b05b]
  - @tradecanvas/core@1.59.3
  - @tradecanvas/commons@1.59.3

## 1.59.2

### Patch Changes

- f408fa6: The legend is drawn around the trading tags, so a tag under it (a target near the top of a narrow chart) stays whole and its buttons can be pressed. The OHLCV legend and the data window write volumes in the number locale's decimal mark (`66,10K` under `de-DE`), and `formatVolumeLoc` writes a locale it has no table for as `Intl` does.
- Updated dependencies [f408fa6]
  - @tradecanvas/commons@1.59.2
  - @tradecanvas/core@1.59.2

## 1.59.1

### Patch Changes

- 03d8b0c: The "+" by the price axis no longer covers the order and position tags' buttons: while it shows, the tags end left of it. `PRICE_AXIS_ADD_STRIP` gives its width, and `TradingManager.setTagInset(px)` keeps the tags that far from the plot's right edge. `setFeatures({ priceAxisAddButton })` now turns the "+" off and on as `setPriceAxisAddButton` does.
- Updated dependencies [03d8b0c]
  - @tradecanvas/core@1.59.1
  - @tradecanvas/commons@1.59.1

## 1.59.0

### Minor Changes

- ac3bd56: ChartWidget's chart draws its figures (axes, price tags, the crosshair's pills, the legend) in the look's figures face. In the default Print look that is now a sans face whose digits are one width (Segoe UI on Windows, Helvetica Neue on Apple systems, Roboto on Android) instead of a monospaced one, so prices still line up. The other looks' axes move from the theme's Cascadia Mono to the face their legend already used: JetBrains Mono's list in Studio and Capsule, IBM Plex Mono's in Terminal. A new look, `'desk'`, is a desktop trading platform's window: Tahoma at 12px for the labels and the figures, square corners and tags, tighter bars. `chartOptions.font.family` still wins over the look's face: `chartOptions: { font: { family: DEFAULT_FONT_FAMILY } }` brings the monospaced figures back. The plain `Chart` keeps its monospaced default.

### Patch Changes

- @tradecanvas/commons@1.59.0
- @tradecanvas/core@1.59.0

## 1.58.0

### Minor Changes

- c95fdca: Volumes in Korean units on the chart: with `numberLocale: 'ko-KR'` the legend, the crosshair tooltip and ChartWidget's data window write them in 만, 억 and 조 (`3.45억`), as `formatVolumeLoc` does. Other locales keep K, M and B. `usesKoreanUnits(locale)` tells which locales write them so.

### Patch Changes

- Updated dependencies [c95fdca]
  - @tradecanvas/commons@1.58.0
  - @tradecanvas/core@1.58.0

## 1.57.0

### Minor Changes

- aab008d: Korea's markets: `MARKET_KRX` (KOSPI and KOSDAQ: steps by price band in won, ±30% limits rounded as KRX rounds them, the calls, the regular session and the After-Market), `MARKET_NXT` (Nextrade) and `MARKET_UPBIT_KRW` (Upbit's KRW market), with `KRX_SESSIONS`, `NXT_SESSIONS` and `KR_COLORS` (red up, blue down). `UpbitAdapter` streams Upbit's candles and loads its history. `createMarketTheme(theme, colors)` gives any theme a market's candle colours; `priceLimits.roundMove` rounds the move before the limits, as KRX does; `formatVolumeLoc(value, 'ko')` shortens volumes in 만, 억 and 조.

### Patch Changes

- Updated dependencies [aab008d]
  - @tradecanvas/commons@1.57.0
  - @tradecanvas/core@1.57.0

## 1.56.1

### Patch Changes

- ab1e1f4: Ichimoku's cloud runs the displacement (26 bars by default) ahead of the price, as it should, and is drawn past the latest bar; the values ahead of it are in the output's `meta.ahead`, from bar `meta.aheadFrom`, and the price scale makes room for them. Lead A and Lead B at a bar, in the legend, the data window and an export, are now the values drawn there, worked out the displacement before. The cloud is filled only where both lead lines are, and the label names all four inputs, the displacement among them.
- Updated dependencies [ab1e1f4]
  - @tradecanvas/core@1.56.1
  - @tradecanvas/commons@1.56.1

## 1.56.0

### Minor Changes

- 5a3f39c: The legend's rows sit on a see-through ground of the chart's background, so moving averages and other lines across the top of the plot run behind the text, not through it. `setLegend({ ground: false })` leaves it out. ChartWidget's indicator rows have the same ground, the CSS variable `--tcw-legend-ground` (`transparent` for none).

### Patch Changes

- Updated dependencies [5a3f39c]
  - @tradecanvas/core@1.56.0
  - @tradecanvas/commons@1.56.0

## 1.55.0

### Minor Changes

- 3342605: Tags on the price axis no longer cover one another. The last price's tag stays on its line, and the other tags (bid and ask, high and low, the day's limits, orders and positions) move up or down only as far as they must. It is on by default: `features.alignAxisLabels`, `chart.setAxisLabelsAligned(false)` to keep every tag on its line. ChartWidget lists it as "No overlapping labels" in the price scale menu and in Settings, in all 30 languages.

### Patch Changes

- Updated dependencies [3342605]
  - @tradecanvas/commons@1.55.0
  - @tradecanvas/core@1.55.0

## 1.54.4

### Patch Changes

- 9b2c452: The bid, ask, high and low lines are drawn under the labels of orders and positions too, as the last price line is since 1.54.3: a label near the bid or ask stays readable. Their tags on the price axis are still drawn over the axis.
- Updated dependencies [9b2c452]
  - @tradecanvas/core@1.54.4
  - @tradecanvas/commons@1.54.4

## 1.54.3

### Patch Changes

- 5c96dc3: The last price's line is drawn under the labels of orders and positions, so a label near the last price stays readable; its tag on the price axis is still drawn over the axis. `CurrentPriceLine` gains `renderLine` and `renderTag` (`render` still draws both).
- Updated dependencies [5c96dc3]
  - @tradecanvas/core@1.54.3
  - @tradecanvas/commons@1.54.3

## 1.54.2

### Patch Changes

- @tradecanvas/commons@1.54.2
- @tradecanvas/core@1.54.2

## 1.54.1

### Patch Changes

- 656f663: A grid's other charts show the bar the linked crosshair is on: their OHLC legend, indicator rows and data window read it, and go back to the latest bar when the pointer leaves. The new `crosshairSync` event (`{ barIndex, bar, time, prevClose }`, `barIndex: null` when it goes) says which bar `setCrosshairTime` put the line on; it never fires as `crosshairMove`.
- Updated dependencies [656f663]
  - @tradecanvas/commons@1.54.1
  - @tradecanvas/core@1.54.1

## 1.54.0

### Minor Changes

- 58ba934: The time axis of Renko, Kagi, line break, point & figure and range bars reads real dates. It wrote one label across the whole axis (`00:00:00`, or the minutes of 1970), from times that only count the bricks. A brick, line or column is now dated by the bar it was finished on, on the axis and on the crosshair's time label, so the axis reads the years, months and days the chart spans; bricks finished on one bar share its label. Their own `time` values are as before. The new `axisTimes(series)` gives those dates for a series built by `toRenko`, `toKagi`, `toLineBreak`, `toPointAndFigure` or `toRangeBars`.
- 2f662ea: A compare added in a pane of its own gets one. In ChartWidget, Compare's "Price, in a pane of its own" drew the other symbol's price on the main pane, as "on its own scale" without the scale: the line was an overlay, and an overlay can't open a pane. It now adds the new `compareSymbolPane` indicator, which reads the symbol as `compareSymbol` does and draws its close in a pane of its own, on that pane's scale; taking the comparison off takes the pane away. On a `Chart`, `chart.addIndicator('compareSymbolPane', { symbol: 'ETHUSDT' })` does the same; `compareSymbol` stays on the price pane (on the price scale, or `{ scale: 'left' }` for a scale of its own). A layout or template saved before this holds such a compare as `compareSymbol` and opens it as a line on the price pane, as it was drawn: take it off and add it again in its own pane. The chart can't tell it from a `compareSymbol` you put on the price scale on purpose, so it is not moved for you.
- b355fb9: Ichimoku Cloud draws its lagging span. Each bar's close is plotted the displacement back (the `displacement` input, 26 by default), as the standard definition has it, so the last 26 bars have none yet. It is the line `chikou` ("Lagging Span") in the indicator's fifth colour: it has a value in the legend, a column in the CSV and JSON export (`Ichimoku 9 26 52 Lagging Span`), a style of its own in the indicator settings, and `indicatorSource(id, 'chikou')` reads it. Hide it with `plots: { chikou: { visible: false } }`. With only four colours of your own it takes the series palette's fifth, not the conversion line's. The cloud is unchanged: its two lead lines are still drawn on the bar they are worked out for, not the displacement ahead. `getIndicatorOutput` already held a `chikou` field, which was the bar's own close; it is now the close the displacement on, and the `displacement` input, which did nothing before, sets it.
- 4363ad6: Indicators on Renko, Kagi, line break, point & figure and range bars are worked out on the bricks, lines or columns drawn. They were worked out on the bars under them and drawn at the bricks' places, so an EMA stayed near 92,000 while the bricks climbed to 98,900, an RSI line had nothing to do with the value its legend gave, and the lines started a third of the way across the plot. Now a line sits on the bricks and reads their closes; `getIndicatorOutput(id).series` holds a point per brick, the legend and ChartWidget's data window read it at the brick under the pointer (the latest brick with none), an alert on an indicator line reads its last brick, and an export writes the bricks beside their values, dated as the axis dates them. The indicators that count days, VWAP, Session VWAP and the multi-timeframe moving average, are left off these types as the ones that read another symbol are (`offChartType: true`), and `getActiveIndicators()` now gives `scale: 'left'` for an overlay on a scale of its own. Back on candles everything is worked out on the bars again.
- 1cd314e: A horizontal line's and a horizontal ray's price label keeps clear of the legend. Drawn at the line's start, it lay under the OHLCV rows and, in ChartWidget, under the indicator rows and their collapse button whenever the line ran near the top of the chart. It now moves to the line's right end when the legend covers its start, below the line when both ends are covered, and under the legend's foot when the legend spans the plot, as on a phone. The new `chart.setLegendStack({ width, height })` gives the size of rows you lay under the legend yourself (from the plot's left edge and `getLegendBottom()`, `null` for none) so drawing labels keep clear of them too; ChartWidget gives its indicator rows. The API docs in all six languages and the skill say so.
- 243d105: ChartWidget's indicator rows move with the OHLCV legend when it gets taller or shorter. A switch that wrapped the legend onto another line (a timeframe or a status text on a phone) left the rows where they were, over the legend's last line, until something else redrew them; with auto-scale off nothing did. The chart now emits `legendResize` with `{ bottom }`, the new `getLegendBottom()`, after a draw that changed the legend's height, and the widget places the rows again. Labels of your own stacked under the legend can follow it the same way. The API docs in all six languages and the skill list the event. It also comes when the legend is hidden or shown again, by `setLegend({ visible })` or `setFeatures({ legend })`.
- be78a93: The indicators that read another symbol are not drawn on Renko, Kagi, line break, point & figure and range bars. A symbol compared on its own scale or in its own pane, a spread, a ratio and a correlation were still drawn there, read at the bricks' times, which only count the bricks: the other symbol's prices landed on the wrong bars. Like a percent compare, they are now left out on those types, and out of every scale; `getActiveIndicators()` gives them `shown: false` and the new `offChartType: true`, and ChartWidget dims their legend rows with "Not drawn on this chart type". Back on candles they come back.

### Patch Changes

- bd09daf: Renko, Kagi, line break and range bars with fewer bricks than the view holds fill it, as point & figure does: on daily data they sat in the plot's right part with about 300 px empty on the left. A point & figure column's volume is now the volume of the bars it was made of; it was the reversing bar's alone, and 0 for the column still forming, so the legend read `Vol 0` beside volume bars. Their time axis keeps the two coarsest kinds of label on view, so a lone day (`Jul, 31, Oct`) no longer shows among the months.
- 4363ad6: The crosshair's tooltip dates a Renko brick, a Kagi line or a point & figure column as the time axis does. It showed the brick's own time, which only counts bricks from the first bar's, so a brick of 2026 read 4 Jan 2016 with seconds while the axis under it read 2026. The `crosshairMove` payload gains `time`, that same date (a candle's own time), and `prevClose`, the close of the bar drawn before it (the brick before, on Renko).
- 8615681: ChartWidget's data window writes a compare in its own decimals and shows the brick under the pointer on Renko. A compare on its own scale, a spread or a ratio was written in the chart's price decimals, so a coin near 0.00005 compared on a chart of BTC near 64,000 read `0.00`; such lines, and any line on a scale of its own, now read in the decimals their size calls for, in the data window and the legend. On Renko, Kagi and the like the data window showed the data bar with the brick's index (brick 3 with the third day's prices and a change from the second); it now shows the brick, as the legend does, and its change from the brick before.
- 9ea8298: On a touch screen, ChartWidget's data window asks you to touch the chart ("Touch the chart") rather than to hover it, which a finger can't. The new string `dataWindow.touch` is in all 30 languages.
- e5cd6ea: ChartWidget's data window writes its indicator values as the legend does: a line on the price pane as the chart writes prices (the market's or the symbol's decimals, else the axis's), one in a pane of its own in the decimals its size calls for, both in the number locale. They were rounded on their own, without grouping (`96848.73`, `54.3220`). The change is in the decimals the bar's prices show (`-206.95`, not `-206.949`).
- 2f6c431: ChartWidget's drawing button on a phone stays over the chart's plot. In a right-to-left widget (Arabic, Hebrew, Persian) it sat at the right edge, over the price axis and its labels, since the axis stays on the chart's right; with the left price scale shown it sat over that scale. It now sits in from the plot's left edge in either direction, and follows when the chart lays out again or the left scale comes or goes.
- 0c75c8e: ChartWidget's Indicators button no longer counts compares in its badge. A symbol compared on its own scale, in its own pane or as a ratio read "Indicators 1" with no indicator on the chart, while the indicators' menu and dialog leave compares out.
- 073c546: Drawing labels moved off the legend keep their place and keep clear of one another. A long position whose tags the legend covered had its Target tag stacked under the entry's, below the entry line and in the stop's zone; the tags now slide right of the legend on their own rows where there is room, and when they must go under it they keep the order of their prices. Two positions' tags under the legend no longer print over each other, nor do two horizontal lines' labels. A horizontal line's label that only had room far under the legend, over 100 px from its line on a phone, is drawn on its line by the price axis instead where nothing covers it there, and a line near the plot's top keeps its label inside the plot. The measure's label goes under the legend where it would cover its rows.
- e88972b: The OHLCV legend shows the bar under a pointer that has come to rest. It was drawn in the frame that found the bar, before it knew it, so after a single move (the pointer coming onto the chart as ChartWidget's data window opened, say) it stayed on the latest bar while the data window and the indicator rows showed the hovered one. The legend is drawn again once the bar is known, and again when the pointer leaves.
- ffa3154: On Renko, Kagi and the other types that leave the compares off, their panes go too. A compare in a pane of its own, a correlation or another indicator that reads a symbol by time kept its pane there, empty, with a made-up 0, 50, 100 scale; with two such panes they took about 40% of the chart's height. A pane with nothing else drawn in it is now laid out as if it weren't there, its room going to the plot, and it comes back, with its size and place, on candles. The indicator's row in ChartWidget's legend stays, dimmed, with "Not drawn on this chart type".
- e394049: The measure tool's label and the time axis's first label stay whole at the plot's left edge. A measure drawn by the edge, which is where it often starts on a phone, had its label centred on its middle and cut there ("511.53 (+0.53%)" for "Price: +511.53 (+0.53%)"); it now moves onto the plot, and keeps inside its right edge, top and bottom too. A time label of a bar by the left edge started left of the plot and lost its first characters; it now starts at the edge, and a bar off the plot gets no label.
- 4c475f7: A point & figure chart fills the view. Its automatic box was 1% of the average close, which on a stock that moved 7% made a single column of a few X's at the right edge. It is now a fiftieth of the range from the lowest low to the highest high (the bar still forming left out), rounded to 1, 2 or 5, so the columns span the scale. A chart with fewer columns than the view holds is fitted to it when the type, the box or the series changes. Boxes a few pixels high or less, from a box set small for the prices, are drawn as solid columns in the colour of their way instead of X's and O's too small to see.
- e7fa6cf: A long or short position's tags keep clear of the legend. On a phone the OHLCV rows span the plot, so a target near the top had its tag drawn under them (the legend's values over "Target 99,089.22 (+1.04%)"). A tag the legend or ChartWidget's indicator rows would cover now goes under them, one under the other when several do.
- e10507a: The ceiling, floor and reference lines show as soon as `setPriceLimits` gives the day's reference. After `setMarket` on a market with limits, they stayed off the chart until something else redrew it (a pan, a zoom, a new bar), and a new reference moved them only then. They are now drawn, or moved, at once.
- 58aa1c8: The price limits read on the light theme. With `MARKET_HOSE` or another Vietnamese preset, the REF and FL names were yellow and cyan on the cream background (under 2.5:1), and CE was magenta at 3.3:1. A limit's colour that doesn't read at 4.5:1 on the theme's background is now shaded toward the theme's text until it does, for its line, its name and its axis tag, and the tag's price is written in the background's colour or the text's, whichever reads on it. On the dark theme the colours already read and stay as they were. Themes gain an optional `priceLimits` (`{ ceiling, floor, reference }`), the colours used when the market's colour scheme gives none: the dark theme's are the magenta, cyan and gold the chart drew before, the light theme's deeper shades of them (`DARK_PRICE_LIMITS`, `LIGHT_PRICE_LIMITS`). `contrastRatio`, `readableOn` and `inkOn` are new colour helpers. A theme of your own that sets no `priceLimits` takes the light ones on a light background and the dark ones on a dark one.
- d4ce838: Stochastic RSI is named after all four of its lengths, "Stoch RSI 14 14 3 3", in the legend, the indicator chips, the Objects panel and the CSV and JSON export. It showed only three, so two instances that differed in the %D smoothing read the same. A column renamed: an export's Stochastic RSI columns are now `Stoch RSI 14 14 3 3 %K` and `Stoch RSI 14 14 3 3 %D` (they were `Stoch RSI 14 14 3 %K` and `Stoch RSI 14 14 3 %D`), so a script that reads them by name needs the new name.
- da8b971: A watchlist row's remove button no longer covers the price and the change. Shown when the row has focus from the keyboard (or on hover), it sat over the numbers; it now has a column of its own after them, in rows that can be removed.
- Updated dependencies [58ba934]
- Updated dependencies [bd09daf]
- Updated dependencies [2f662ea]
- Updated dependencies [4363ad6]
- Updated dependencies [b355fb9]
- Updated dependencies [4363ad6]
- Updated dependencies [1cd314e]
- Updated dependencies [073c546]
- Updated dependencies [243d105]
- Updated dependencies [e394049]
- Updated dependencies [4c475f7]
- Updated dependencies [e7fa6cf]
- Updated dependencies [58aa1c8]
- Updated dependencies [be78a93]
  - @tradecanvas/core@1.54.0
  - @tradecanvas/commons@1.54.0

## 1.53.1

### Patch Changes

- 0073176: In ChartWidget, a bar clicked to start a replay while another symbol's or timeframe's bars are loading is no longer lost. The click was dropped, and once the bars came in the replay bar still asked for a bar. The widget now keeps the time of the bar clicked, says Loading chart until the bars are in, then starts the replay at the bar that holds that time. If the bars fail to load, or the pick is cancelled or the replay closed first, nothing starts; if the new bars don't reach that time (another symbol with a shorter history), the replay bar asks for a bar again.
  - @tradecanvas/commons@1.53.1
  - @tradecanvas/core@1.53.1

## 1.53.0

### Minor Changes

- 0d4c66b: A replay goes on when the bars under it change. Started while another timeframe's history loaded, it replayed the old bars and kept the new ones out of sight until it stopped; a symbol or timeframe switch during a replay did the same, `setData` ended it, and older bars were dropped. Now the replay is a time over the live series: a new symbol or timeframe (`connect`, `switchStream`), `setData`, older bars (`prependBars` returns their count, and history pages in during a replay), the extended hours and a corrected bar carry it over to the same time, showing only bars that closed by then. While a new series loads it waits, playing or paused as it was, and says nothing on `replayState`; a `duration` keeps the time it had left. A replay a paper account trades ends when the symbol changes. `replaySeekToTime` no longer shows a coarser bar whole before it closes, so a grid's synced replay doesn't give the coming hours away. `replayStep` gains `cause` (`'play'`, `'seek'` or `'series'`), `getReplayProgress()` gains `time` and `until`, and a page of history dropped by a new series is reported as `loaded` with no bars. Indices (`barIndex`, `total`, `replaySeekToBar`) are of the bars replayed now; keep a position by time. To end a replay on a new series as before, call `replayStop()` first. In ChartWidget the replay bar stays open across a switch, says Loading chart and waits while the bars load, then follows their total and the new interval's steps. `loadMoreHistory()` called while a page is on its way resolves to that page's count, where it gave 0, so a replay paging back no longer stops at the newest page.
- 4e44074: Bars form as a replay plays. With `animate: true` (`replayStart`, `ReplayConfig`) each bar grows over its time as a live one does, from its open to the extreme its direction says came first, the other one, then its close, and ends as the bar is in the series; a pause holds it half drawn, a seek or a step shows whole bars, and a paper account fills as the drawn price reaches an order. `step: 'auto'` (or an interval such as `'1m'`) shapes each bar with finer bars the chart fetches through the connected feed's `fetchHistoryBefore` for the bars it is about to play, only while it plays, one request at a time; `'auto'` is the finest the feed serves with at most 60 to a bar, and the new `replayStepsLoad` event says how the fetching goes. Finer `steps` you pass shape the bars the same way with `animate`; without it they stay steps of their own, as before, now keeping only the hours shown, and a bar's last step shows the bar as the series has it. Indices, `speed` and `duration` count the chart's bars, and `getReplayBarIndex()` is the bar forming. Bars shorter than three frames come whole; under reduced motion a bar steps between its prices. `ReplayManager` gains a `phase` event, `getFraction()` and `getStepMs()`. ChartWidget replays this way by default: the Step menu starts on Auto, the new `replayStep` and `replayAnimate` options set it, step forward completes a half-drawn bar first, and the widget no longer fetches the newest finer bars, which were not the ones replayed, when the feed has `fetchHistoryBefore`; with `replayAnimate: false`, Auto replays whole bars as before; on a feed without it the widget fetches them in one request as before and the bars form along them.
- 9c18140: ChartWidget's replay bar is redesigned. It is a compact bar on the foot of the main pane, centred on its plot, so bottom panes stay readable; toasts and the phone's drawing button move above it. It shows the date and time of the step on screen (in the display timezone, the year only when it isn't this one) and fills the played part of its track. Speeds are multipliers from 0.1× to 50×, where 1× plays one bar of the chart a second whatever the step, and the default is now 1× (it was 5 bars a second); with `replayAnimate: false` and finer steps a speed now means chart bars, not steps, a second. **Select bar** pauses and picks another start among the bars shown without showing the bars to come, and Cancel or Esc goes back to the same place. Space on the chart or the track plays or pauses during a replay (outside one it still fits the chart), and Shift+←/→ now step only the widget used last, never the replay behind an open dialog, after a shortcut you added with `addHotkey` on the same keys. The toolbar's Bar replay button shows as pressed while the replay is open, focus goes back to it when the bar closes, the keyboard-shortcut sheet lists the replay's keys (and Space, not F, for fitting the chart), and the bar opens without jumping sideways. On a phone or a narrow chart it takes two rows. In a right-to-left widget the bar runs left to right with time, its words read right to left, and a select's chevron no longer sits over its value. `replayStep` gains `stepTime`, when the step shown opened (a required field: code that builds a `ReplayStepPayload` itself, a test fake say, adds it), and the icon set gains `replayPick`. Nine new strings in all 30 languages (`replay.selectBar`, `replay.rate`, `replay.rateHint`, `replay.playingAt`, `replay.pausedAt`, `replay.endedAt`, `hotkeys.replayStep`, `hotkeys.replayPlay`, `hotkeys.replayCancel`); `replay.barsPerSecond` is no longer used. Hosts that styled `.tcw-replay-progress` lose it: the bar shows the date instead.

### Patch Changes

- 5d0aa7c: The chart's `resize` event now also comes when its element changes size (a window resize, a phone rotation, a dock panel opening), not only from `chart.resize()`, so ChartWidget's replay bar fits and places itself again after one.
- Updated dependencies [5d0aa7c]
- Updated dependencies [0d4c66b]
- Updated dependencies [4e44074]
- Updated dependencies [9c18140]
  - @tradecanvas/commons@1.53.0
  - @tradecanvas/core@1.53.0

## 1.52.0

### Minor Changes

- eb38de1: **A bar already on the chart can be corrected.** `chart.updateBar(bar)` replaces the loaded bar with the same `time`, wherever it is in the series, and returns `true`. The indicators are computed again from that bar on, Heikin-Ashi, Renko and the other types built from the bars follow, and the view stays where it is, so a feed that learns a closed bar was off no longer needs `setData`, which scrolled to the newest bar, ended a replay and computed everything again. Several corrections before the next frame are computed once, from the earliest. It returns `false`, and changes nothing, when no loaded bar has that time (a new bar is still `appendBar`'s, older ones `prependBars`') or the chart can't take the bar. A correction is no live price: orders and alerts don't follow it and no alert fires on it; alerts on indicator lines aren't checked against the corrected values. A corrected last bar moves the price line, measured from the bar before it, and is where the next price's alert crossing counts from, as after `setData`. During a replay it corrects the live series, shown when the replay ends; a bar in the extended hours while they are hidden shows when they are shown. The bar loaded sent again computes nothing, also without volume or with a high under its close, so a feed that sends its last closed bars on every poll costs nothing for those that didn't change; a missing volume is 0, as with `setData`. The shown array is changed in place, as `updateLastBar` does, so an array you kept from `getData()` sees the new bar. With the WebGL renderer the corrected candle is drawn too.

  `dataUpdate` has a new kind, `{ kind: 'correction', time, index }`, sent after the indicators have the corrected bar (none for a hidden bar, during a replay, or for a bar sent again unchanged). In TypeScript, an exhaustive `switch` over `DataUpdatePayload` needs a `'correction'` case. The legend, the crosshair tooltip, the pinned tooltip, the widget's data window and your `crosshairMove` listeners show the corrected values while the pointer rests on that bar or the one after it. In ChartWidget, `widget.getChart().updateBar(bar)` corrects a connected feed's bars; bars given to the widget with `setData` are a copy it builds its timeframes from, so a correction to them lasts until the next timeframe switch (a widget method for these is to come).

  **A connected feed corrects a bar by sending it again, closed.** A closed bar (`{ bar, closed: true }`) older than the newest the stream has seen is now the feed's last word on that bar, a venue's final that came after the next bar's first frame or a revision, and goes in as `updateBar`; until now it was dropped. A feed that re-sends outdated closed bars would now apply them. A forming frame older than the newest is still left out, and no longer moves the price line, the orders' P&L or the alerts: a stale frame closing at 90 fired an alert at 95 while every bar stayed at 100. The built-in adapters made a tick from every bar frame's close, a late final's and a stale frame's too, so those moved the price as a live price would: `BinanceAdapter` and `WebSocketAdapter` (`BybitAdapter`, `KrakenAdapter` and your adapters built on it) now make one only from a frame of the newest bar, of those they have sent on the connection and the last of the history they served for its symbol and timeframe (a feed that sends its last closed bar again on subscribing made a tick from it after every reconnect), and none from that last bar sent closed at the close it was served at, until a frame of it comes forming, while its final at another close, the bar having been served still forming, makes one; `PollingAdapter` (`CoinbaseAdapter`) leaves out an answer older than one it already sent or than the last bar of the history it served, a slow request overtaken by the next or a cached page, and sends that last bar closed, with its final values, when the next bar started before the first poll. A `DataAdapter` of your own that makes ticks from its bars should leave older bars out too. On a timeframe built from a finer one, a corrected base bar builds its bar again for the last two built bars before the forming one (`KEPT_BUCKETS`); a correction further back, or to a bar whose base bars were never seen, is left out.

  With `aggregateTicks`, the history's last bar is now the one the trades build on: the first trade after connecting kept only itself, so the forming bar lost its open, high, low and volume. A reconnect (the page coming back, a retry, a heartbeat timeout) whose history ends on the bar before the forming one keeps the forming bar's trades; one whose history holds the forming bar takes the history's, which has the trades missed while away. Such a reconnect also set the price line, the orders' P&L and the alerts back to the history's last close, and the chart left out the forming bar until the next trade: with trades at 96 and the history ending at 100, an alert at 98 fired, and the next trade's crossing back over 98 didn't. The forming bar now stays on the chart and the price on its close, for a feed's own bars without `aggregateTicks` too. Its price tag keeps its colour: it showed a fall as a rise until the next trade, as it did whenever a feed sent a frame at an unchanged price (`CurrentPriceLine.setPrice` given no close to measure from keeps the one it has when the price is the same), and a bar you add with `appendBar` or `appendBars` is measured from the close before it, as a stream's new bar is, so one opening at the last close is level. A trade for a bar already past, delivered late, is left out, where it closed the forming bar early and started it again, and a closed bar for the bar before the forming one corrects it, the forming bar keeping its trades. A trade from after the newest bar starts goes in that bar even when the buckets start it earlier, as for a daily history stamped at another hour than the buckets' midnight (05:00 UTC, a browser's midnight five hours west) or a symbol whose zone comes after the first trade, so the price, the orders and the alerts follow every trade.

  `TickAggregator` and `StreamManager`, exported from `@tradecanvas/core` and `@tradecanvas/chart`, change with this. `TickAggregator` keeps the newest bar time it has seen: `processBar` sends a closed bar older than it as the new `correction` event (not `barClose`) and leaves out a forming one, and `processTick` leaves out a trade from before that bar starts and puts a later one whose bucket starts before it in that bar. `seed(time)` starts it from a history's last bar and doesn't move the newest back, unless the trades built the newer bar on buckets they no longer start on (the exchange's zone came after them, or a reconnect's history starts its 4h bars at the zone's midnight where the first connect had none), a bar it then lets go so that the next trades aren't left out as late until the next bucket; `resume(bar)` makes the history's last bar, still forming, the one the next trades build on unless it is older than the newest, and `reset()` and `setTimeframe()` forget the newest. `StreamManager` seeds it on every connect and switch, puts the bar it was building on top of a reconnect's `snapshot` whose history ends before that bar, with no `priceChange` for the history's last close, sends a correction as the new `barCorrection` event with no `priceChange`, and moves the previous close a price's change is measured from when the corrected bar is the last closed one. It sends `priceChange` at an unchanged price too when that previous close moved, as when a new bar opens at the last close, which is level with it. `GpuFrame` has an optional `seriesRevision`, which moves when a bar of the same array was replaced in place; a GPU renderer of your own that keeps the bars should write them all again then. The Anchored VWAP drawing kept its line by the array, its length and the last bar, so it drew the old line after a correction further back; it now follows the corrected bar. `DrawingPlugin.setDataGetter(getter, revision?)` hands a drawing tool of your own the same revision beside the bars, for what it keeps computed from them.

  The React, Vue and Svelte components take a change to one of the last three bars before the forming one (`CORRECTABLE_BARS`), its time the same, as a correction (`updateBar`), not a new series: the view stays. In Vue and Svelte that holds for a bar changed in place too, which the components didn't see before. A change further back is still a new series. `BarFeedHost` has an optional `updateBar`; without it, or when the chart refuses a correction, the bars are given as a new series, once.

- 84a263b: **Bars the library builds start at the exchange's midnight, not UTC's.** This changes where some bars start. When the chart knows the symbol's zone (for the timeframes a feed lacks, only `SymbolInfo.timeZone` from your adapter's `resolveSymbol`; for bars given to `ChartWidget.setData`, the symbol's zone, else the market's from `setMarket`), the days, weeks, months and the hour frames that divide a day (2h, 3h, 4h, 6h, 8h, 12h) it builds from shorter bars start at that zone's midnight. They used to start at UTC's, so a Ho Chi Minh City 1D bar opened at 07:00 there and a 4H bar split the morning session at 11:00; it now opens at 00:00 there (17:00 UTC the day before), and 4H bars run 08:00–12:00 and 12:00–16:00. Where a session crosses UTC midnight (Sydney, New York's evening hours in winter), the days' open, high, low, close and volume change too. A day the clocks change is 23 or 25 hours long. 1h and shorter bars keep their floor on the epoch, so the hour a fall-back night repeats stays two bars. Nothing changes without a zone, or with UTC: Binance, Bybit, Coinbase and Kraken build exactly what they built before.

  Daily bars stamped at 00:00 UTC (as feeds and CSV files usually stamp them) are read as the dates they name: weeks and months built from them keep the Monday in its own week and their 00:00 UTC stamps, in any zone.

  For a feed with `supportedTimeframes`, the wrapper that builds its missing timeframes asks `resolveSymbol` for the zone once per symbol, as it fetches the first history of such a timeframe (the chart's own question about the symbol is the same request), builds that history once the answer comes, and keeps the zone, so history, older pages and live bars agree. A zone whose days need a finer timeframe than UTC's (Ho Chi Minh City's on a feed of 4h bars) has the history fetched again at that one. It waits at most 5 s; 1h and shorter timeframes never wait. A feed without `resolveSymbol`, one that names no zone, fails to answer or answers after 5 s, or one whose timeframes can't line up with that midnight (only 4h bars for a zone 7 hours from UTC) builds UTC days as before, and keeps the timeframe; once a symbol's days are built in UTC they stay so, so older pages and the history after a reconnect never hold a day twice. After a failed or late answer they stay so only until the chart loads the symbol afresh (connects to it, or switches to it from another symbol or timeframe): that load builds them in the zone the feed has named since, or asks it again, without waiting a second time for an answer still on its way (`ResamplingAdapter.renewZone(symbol)`, which `StreamManager` calls on such a load). When a chart comes back to a symbol before the history of the one it left lands, and that load builds the symbol's days in a zone the feed has named since, the new history replaces the bars on screen instead of being merged with them; with the days in the same zone it is merged as before when older bars were paged in, keeping them and the view. `setMarket`'s zone doesn't move a feed's built bars. A zone the feed sends later in a `symbolInfo` event changes the times shown, not where built days start. The widget builds the days, weeks, months and 2h to 12h bars it made from bars it was given again when the symbol's zone or the market's arrives after them, a view scrolled back staying on the times it showed, at its zoom, and one at the newest bars staying there to follow the next (on Renko and the other types that redraw the bars, at the newest bars); the shorter ones it made (15m or 1h from minutes) start where they did in any zone and stay as they are, the indicators computed once.

  Daily bars show the date they stand for in any zone shown, on the time axis, the crosshair's label and its card, the tooltip Alt-click pins (which now writes a daily bar's date with its year, `10/23/2026`, where it wrote `10/22 17:00`) and the bar times a screen reader reads (the date alone): a bar stamped at 00:00 UTC its UTC date (a New York viewer saw the day before), a bar stamped at the exchange's midnight the exchange's date, any other bar the date in the zone shown (a bar stamped at the browser's midnight keeps its date).

  New: `timeframeBucketStart(time, timeframe, { timeZone, weekStartsOn, dates })` and its `BucketOptions` type are exported from `@tradecanvas/chart`, to build your own bars where the chart's start (the third argument may still be the day weeks start on). `resampleBars` takes the same options, and `pickBaseTimeframe` a `{ timeZone }`. `chart.setMarket` sends a `marketChange` event. `TickAggregator` starts weeks on Monday and months on the 1st (it counted 7 and 30 days from 1970) and takes `setTimeZone(zone, dateStamps?)`; `StreamManager.setTimeZone(zone)` passes the chart's zone to it for `aggregateTicks` (and throws a RangeError for a zone the browser doesn't know, as `chart.setTimeZone` does, keeping the zone it has), and the bars it builds from ticks land on the history's: days are stamped at 00:00 UTC when the history's are, and 2h to 12h bars start at the exchange's midnight only when the history's do, so a feed's own 4h bars (00:00, 04:00… UTC) keep their times. On a timeframe built from a shorter one of the feed's they start where the built bars start. Built from hours, they start at the midnight of the zone the feed named for the symbol, else UTC's, whatever zone the chart has: a trade on a Friday evening in New York no longer lands in a day older than the history's last when the feed named no zone. Built from the feed's days stamped at 00:00 UTC, weeks and months keep the feed's dates, and a trade is dated in the zone the feed named, else the chart's, as on the feed's own days: a Monday morning trade in Sydney opens the new week. `ResamplingAdapter.bucketFor(symbol, timeframe)` says how a timeframe it builds is bucketed.

  `@tradecanvas/commons` also exports the helpers these use: `timeframeFollowsDays(tf)` (whether a frame's buckets start at a midnight: days, weeks, months, 2h to 12h), `timeframeSpansDays(tf)` (bars a day long or more), `isUtcTimeZone(tz)`, and `barDateZone(time, tz, exchangeZone)` / `barDateParts(time, tz, exchangeZone)`, the zone and the calendar parts a daily bar is dated in.

- 41bbc39: **A symbol compared in percent reads as a percent, not as a price.** `widget.addCompareSymbol(symbol)` drew the other symbol's percent line on your price axis, so a 0.10 coin compared with a 3,000 coin seemed to trade at about 3,000, and no legend said otherwise. The widget now puts the price scale in percent while a symbol is compared in percent, and back to your scale when the last one goes; a logarithmic, percentage or indexed-to-100 scale is left alone, and a scale you pick while comparing (the status bar, the chart's menu, the settings) is kept. The percent scale is never saved in a layout or a shared link, and the chart's menu and the settings show the scale on screen. The legend lists each symbol compared in percent above the indicators, marked with a stroke of its line's colour, with its own price and its change at the bar under the cursor in the legend's text colour (no one colour reads as text on both the dark and the light theme), an eye to hide it and a button to take it off; it follows a pan, since the change is counted from the first bar on screen. A compare line you put on the chart yourself (`widget.getChart().addCompareSymbol`) gets a row too, and its eye and remove button work on that line. Each line's label is at its end, where the lines part, not at their shared start, its name in the text colour after a stroke of its line's colour, with a halo of the chart's ground around its letters (no box over the newest candles), and keeps clear of a price alert's label at the plot's right edge and of the other lines' labels, going below its line's end when above is taken, and never further out to a spot nearer another line's end, where it would read as that line's name, while it has another (`CompareRenderer.setReservedLevels` gives it the prices to keep clear of).

  Every percent line now starts at the chart's close on the first bar on screen, the price a percent scale reads 0% at, so a symbol whose bars begin later reads its own change rather than the chart's move plus its own; on a regular scale such a line now starts level with the first bar on screen. The widget fetches the other symbol's bars as deep as the chart's and, when the chart loads older bars, only the stretch those add (through the adapter's `fetchHistoryBefore`, one round at a time; without it, each line short of the chart's first bar again, as deep as the chart's, and no more once the feed gave fewer bars than asked or none older), at the interval the line's bars are at: older bars that load while a new interval's bars are on their way are fetched once those have come, so a line never holds bars of two intervals. Overlay indicator tags on the price axis (an EMA's) read in percent on a percent or indexed scale, as the scale does.

  Renko, Kagi, line break, point & figure and range bars now draw no compare lines. Their bars have no time of their own to line another symbol up by, so its line read it at the wrong bars: flat at its first close on Renko and range bars, missing on Kagi, line break and point & figure. On those types the lines stay out of the auto scale, the widget leaves your scale as it is and dims each compare's legend row, whose tooltip says why, and `getCompareValues()` gives each compare's close at the latest data bar, with no change; on a chart type that draws the lines the percent scale comes back. One new string in all 30 languages, `legend.offChartType`.

  New on `Chart`: `getCompareValues(barIndex?)` gives each compare line's close at a bar and its change in percent as its line reads, with its last close and `stale: true` past its last bar; `setCompareVisible(id, visible)` hides a line and leaves it out of the auto scale. The new `compareChange` event (`{ id, change: 'add' | 'remove' | 'data' | 'visible' }`) says when a compare line is added, taken off (`clearCompareSymbols` tells each one), given new bars, shown or hidden, so the widget lists a line you add with `getChart().addCompareSymbol` in its legend at once, where its row came only once the pointer moved. `CompareRenderer.valuesAt` (with no viewport, no change) and the `CompareValue` type are what they read.

  Compare lines take colours that keep 3:1 on both the dark and the light theme, as the indicators' do, and the first is no longer the blue of a first EMA, a drawing and an alert.

- d9920d2: Prices away from the axis now read as the axis writes them. With a symbol's or a market's decimals set (`SymbolInfo.pricePrecision`, `setMarket({ pricePrecision })`), a BTC chart at one decimal showed '100,018.7' on the axis but 'Crossing 100,018.70' in the widget's alerts list, '23.6% (99125.18)' on a Fibonacci retracement and 'REF 98937.00' on the day's price limits. Drawing labels (Fibonacci levels, horizontal lines and rays, price labels, a trend line's stats, the long and short position, price ranges, the measure tools, forecasts, info lines, anchored VWAP and volume profile ranges), pivot labels, the shift-drag measure, the market profile's POC, VAH and VAL, the day's price limits and the pinned tooltip now take those decimals, and the widget's data window, alerts list, order ticket, account panel, depth ladder, symbol info and toasts write prices with `chart.formatPrice`. The lists and the data window are written again when the symbol's details arrive after them.

  All of these now group thousands and follow the chart's number locale ('99,125.18', '98.937,0' in `de-DE`), on every chart, also where no decimals are set; there each label keeps the decimals it had, except the day's price limits, which take the axis's decimals for the range on view (an FX limit on a 1.05 to 1.15 view reads 1.085, where it read 1.08). The long and short position's reward, risk and quantity and a trade zone's P&L stay at their decimals, grouped too. The figures beside the prices follow the locale as well: a Fibonacci level's percentage ('61,8% (99.726,1)' in `de-DE`), the pinned tooltip's move, the data window's and the symbol info's change, the long and short position's percentages and its R:R. A `pricePrecision` of `null`, as a feed's JSON may send, counts as none set in the widget, as it does on the chart. If your tests compare these labels' text, they may need updating.

  A price limit's tag on the axis now hides the scale's label under it, as the last price's tag does.

  The percent scale writes its labels in the number locale too, grouped ('+8,46%' and '+1.234,50%' in `de-DE`, where it wrote '+8.46%' and '+1234.50%' beside a legend reading '-0,23%'), and so do the crosshair's label and the indicators' tags on it; `formatPriceScaleLabel` does the same, and a change that reads as nothing has no sign ('0.00%', not '-0.00%').

  For plugins: `ViewportState.pricePrecision` carries the market's or the symbol's decimals (unset on indicator panes and the left scale), `priceTagText(price, viewport)` reads it, and `Viewport.setPricePrecision` sets it.

- 26f9fc2: Range bars draw on intraday data. The automatic range was 0.5% of the average close, about $500 for a symbol at 100,000, more than a one-second or one-minute chart moves in hours, so no bar closed and the chart stayed blank ("Chart, no data." to a screen reader). `'auto'` now follows the bars' true range: the mean true range of the last 100 closed bars, rounded to a 1, 2 or 5 and to a whole number of the symbol's price step (`minTick`, or the market's step; on a market whose step depends on the price, the largest step those bars traded at), so bars close on prices the market can trade. The bar still forming is left out, so a tick changes only the range bars built from it and the ones before stay as they are; when a bar closes and moves the mean to the next 1-2-5 number, every bar is built again on the new range. A daily chart on `'auto'` gets fewer, larger bars than before. A range you set is used as it is, unless it is far too small for the move (below).

  The bar still forming is drawn as the last bar, so the chart ends at the last price and always has a bar. Bars have wicks: a bar closes at its low plus the range on the way up, or its high minus the range on the way down, where it used to close at its open plus or minus the range, a price that may never have traded. Closes are kept to 15 significant digits, and a price those digits read as a close reaches it: a feed that writes its prices as whole ticks times the tick size (`100209.40000000001` for `100209.4`) gets the bars its decimals make, and a range under half the last of those digits closes no bar, however the prices are written. A jump of several ranges, a gap between bars too, makes one bar for each range, where the rest of the move was dropped, and its volume is shared over them; the bars that fill a gap stand at prices the gap skipped, which never traded. A range, set or automatic, is raised to 2, 5, 10, 20… times itself, the first that makes no more, when the closed bars would make more than 100,000 range bars, or the bar still forming more than 100,000 on its own, so a range typed far too small for the symbol can't fill the page's memory; every bar is then built again on the raised range.

  `toRangeBars` makes these bars too, and takes `includeForming: true` to add the bar still forming. `chart.setChartTypeOptions()` now tells a screen reader the new summary.

- 3b0b576: **The Chart Settings can be read, set and kept.** The settings dialog's switches and choices (the volume and market profiles, swing markers, session shading, prior-period levels, grid, legend, crosshair, scales, time zone, number format) lived only in the widget's memory: a reload, a named layout or a shared link brought them all back to the defaults, and the time zone back to the browser's, and there was no way to read them. `widget.getSettings()` now gives them (a copy, read back from the chart, so what you set on `getChart()` is in it), `widget.setSettings(patch)` changes some, leaving out what it can't read, keeping numbers in the dialog's ranges and recording no undo step, and `widget.onSettingsChange(listener)` is called on each change, once when the dialog closes with OK and never for Cancel or a change that changes nothing; it returns the function that stops it. `ChartSettingsState`, their type, is exported, with a note on every field. New on `Chart`, to read each setting back: `isVolumeVisible()`, `isLegendVisible()`, `isBarCountdownVisible()`, `isIndicatorValueLabelsVisible()`, `isLeftPriceScaleVisible()`, `getMarketProfileConfig()`, `getDepthHeatmapConfig()`, `getPivotMarkersConfig()` and `getPeriodLevelsPeriod()`, with the `MarketProfileConfig` and `PivotMarkersConfig` types; `MarketProfileRenderer`, `DepthHeatmapRenderer`, `PivotMarkersRenderer` and `ChartLegend` in `@tradecanvas/core` have a `getConfig()`. So a layout or a link saves what you set on `getChart()` as it is, where a volume or a legend you hid there came back. With the new `persistSettings: true` (or `{ key }`) the widget keeps what the user changed from your values in this browser and puts it back on the next visit: a kept value wins over `chartOptions` and the features' defaults, Reset goes back to yours, and the log and auto-scale flags and a chart type's own settings are not kept. It is off by default, and each chart of a `ChartWidgetGrid` gets a key of its own. A named layout saved from now on keeps the Chart Settings and opens with them, but not the time zone or the number format, which stay the viewer's (a layout saved before has none and leaves the settings as they are; an older version drops them). A shared link carries the ones changed from the defaults (the legend, volume, bar countdown and value-label switches from where your `features` put them), a flipped scale and a chart type's own settings among them (those of the types the sender set and the type shown, at its defaults when the sender left it there: the viewer's settings of the other types stay), again without the time zone and the number format, and its scale is now the one a layout opened from it keeps. Stored, shared and layout settings are all checked as they are read (a fixed time zone offset only between UTC-14 and UTC+14), and where your `features` turn off the legend, the volume, the bar countdown or the log scale, none of them turns it on, and neither does a chart template the user applies; the settings dialog no longer offers the legend's or the volume's switch and colours there, which did nothing. With `persistSettings` on, what `setSettings` sets and what an opened layout brings are kept as the user's too. What an opened share link brings shows for that visit only: it is not kept, and `onSettingsChange` isn't called for it (the next change tells it with the rest), so a link someone else made can't leave the viewer's scale upside down or the price hidden on later visits, or reach your server. One the viewer then changes, picks again or resets is theirs and kept as they left it. `setSettings` leaves auto-scale on until the chart has bars, since off holds the price range on screen and there is none before them: the settings `onSettingsChange` gives, auto-scale off after a drag on the price axis, are safe to give back right after the constructor, and the chart follows the price from its first bars. A chart with auto-scale off now fits each new series once and holds that range from there: with `autoScale: false` (the components' `autoScale={false}` too) or `setAutoScale(false)` before its first bars it kept an empty 0 to 1 price range, and turned off after them, by the settings too, it kept the last symbol's range on a switch to another, which could leave the candles off screen. The first bars, `setData`'s and a stream's symbol or timeframe switch are fitted, on a chart with no size yet (in a hidden tab or panel) once it gets one, and bars that come one by one into an empty chart (`appendBar`, a feed with no history) until they fill the screen; ticks, new bars and older pages move nothing. A listener that throws is reported in the console; the others still hear it, and the dialog's undo step is kept. The widget also starts its settings from `chartOptions.crosshair.mode` and `chartOptions.logScale`, as the chart does.

  A link, a layout or a size typed in the dialog can no longer stall the chart. A Renko box far too small for the prices (0.000000001 near 60,000) made the tab lay bricks until it ran out of memory. Renko's box, Kagi's reversal and a Point & Figure box far too small for the prices are now raised as the range of range bars is: to 2, 5, 10, 20… times themselves, the first that makes no more, when the bars before the last would make more than 100,000 bricks, lines or columns, or the last bar that many on its own. Kagi and Point & Figure make one line or column a bar at most, so only a series of more than 100,000 bars can reach that; Line Break makes one line a bar at most too. `toRenko`, `toKagi` and `toPointAndFigure` do the same, and `pointAndFigureColumns` (from `@tradecanvas/core`) gives the columns with the box they were built on, to draw them that size. A chart keeps the size a box was raised to from tick to tick, so a tick builds the bars once rather than searching for the size again, and works it out again for a new series; `toRenko`, `toKagi`, `toPointAndFigure`, `pointAndFigureColumns` and `toRangeBars` take a `ReshapeMemo` (new, from `@tradecanvas/core` and `@tradecanvas/chart`) as a last argument to do the same: keep one for each series, pass it on every run, and clear it (`memo.clear()`) or make a new one when the series is replaced, since a memo can't tell a new series by itself. A size that is no finite number above 0 is still dropped wherever chart type settings are read, the settings dialog takes no box, reversal or range under 0.00000001 and marks a number it turns away as invalid, in red and to a screen reader, with a line under the field saying what it takes ('0.00000001 or more', 'A whole number from 1 to 10', in the chart's number locale: two new strings in all 30 languages, `settings.numberAtLeast` and `settings.numberWhole`), and Renko passes over a close that is no finite number, where an infinite one laid bricks without end.

- f7ac032: **The built-in VWAP starts again each trading day.** This changes the line you see. Until now `vwap` ran over every bar loaded and never reset, so its value depended on how much history was on the chart and moved when older bars were paged in. It now has an `anchor` input: `'session'`, the default, starts again each trading day, from midnight in the exchange's time zone (the symbol's `timeZone`, else the market's from `setMarket`, else UTC); `'week'` each Monday; `'month'` on the 1st; `'all'` over every bar loaded, as it was. An anchor it does not know is read as `'session'`. Every value after the first loaded day changes, and the line breaks at each new day. Daily charts change most: there a session's VWAP is each bar's typical price, drawn as one line, so choose `'week'` or `'month'` on daily or weekly charts. Weeks start on Monday at midnight, so the Sunday-evening open of FX and futures counts in the week before, and a session that runs past midnight (futures open 17:00 to 16:00) is split there.

  A VWAP saved by 1.51 or earlier in a layout, a template or a saved default comes back with the session anchor; `chart.updateIndicator(id, { anchor: 'all' })` keeps the old line. A layout saved by 1.51 or earlier applied to a chart that already shows that VWAP keeps the anchor it has. Alerts on a VWAP line see it jump at each reset, so a "price crosses VWAP" alert can fire at a session's open. In TypeScript, `addIndicator('vwap', ...)` now takes only `anchor`; any other key stops compiling. The CSV column is still named `VWAP`, and so are the chip and the legend at the session anchor; in ChartWidget a VWAP at another anchor is named by it ('VWAP Week') in the legend, the chips, the Objects panel and another indicator's Source list, so two read apart, to a screen reader too, and the settings name the anchor and its choices in the widget's language (new `indicatorInput.*` messages), where they read 'Anchor | session' in every language.

  A live tick or a new bar is added to the sums kept for the bar before it, so no bar of the period is read again: on 100,000 minute bars a tick took about 2 µs with `'session'`, `'week'` or `'month'`, where a full computation takes 4 to 5 ms, as `vwap` did on every frame. `'all'` still computes in full.

  Indicators get the exchange's zone as `config.exchangeTimeZone`, set by the chart from `setSymbolInfo` and `setMarket` (`IndicatorEngine.setExchangeTimeZone(zone)` for an engine of your own, which with the bars as a second argument computes them again itself), never saved in a layout; a new zone computes again only the indicators that read it and those that read their lines, which the new `IndicatorDescriptor.readsExchangeTimeZone` says (`vwap`, `svwap` and `mtfma` set it; a plugin of yours that leaves it unset is computed again too, and one that sets it to `false` is not), where every indicator was computed again, some 80 ms on 100,000 bars with ten of them; the zone the chart shows (`setTimeZone`) does not move any values. A symbol whose info brings a new zone computes its indicators once, and a symbol in UTC, as every crypto feed names it, sets no zone, so a switch between two of them computes nothing again. While a connected chart asks its feed about the symbol it switches to, the indicators keep the last symbol's zone: a symbol on the same exchange then computes them once, when its bars come, one elsewhere again when its info comes, and a feed that has nothing to say about it, or says nothing within 5 s (as long as the days a feed's wrapper builds wait for it, `SYMBOL_ZONE_WAIT_MS` in `@tradecanvas/core`), brings back the market's zone, else UTC. A switch made of `disconnectStream()` and a `connect()` right after it, as ChartWidget's symbol and interval switches are, holds the zone the same way. The bars the chart builds from trades (`aggregateTicks`) keep it as long, so on the same exchange the next symbol's trades go on building the day its history ends on. `setSymbolInfo(null)` drops the zone at once. Session VWAP (`svwap`), the MTF moving average (`mtfma`), the prior-day lines (`setPeriodLevelsVisible`) and the market profile's sessions now count their days in that zone too, so the chart has one definition of the day, and all of them read bar times given in seconds (before, `svwap`, `mtfma`, the prior-day lines and the market profile's split into days never started a new day on such bars). `mtfma`'s 2h to 12h frames (`timeframe: '4h'`…) start at the exchange's midnight too: in Ho Chi Minh City a 4h frame steps at 01:00, 05:00… UTC. A feed's own 4h bars stay on UTC's grid (00:00, 04:00…), so in a zone whose midnight falls between UTC's 4-hour marks (Ho Chi Minh City, Tokyo, New York in winter) a 4h MTF line steps at other hours than such a feed's 4h candles. They stay the same for UTC symbols, Vietnamese intraday hours and US regular hours, and change where a session crosses UTC midnight: the ASX and the NZX, US post-market bars between 19:00 and 20:00 in New York in winter, and overnight futures. A piece of an indicator's line one bar long, as a VWAP's is on the first bar of a session (just after the exchange's midnight its legend reads the value and nothing was drawn), is drawn as a short level stroke through its value. On daily bars `svwap` now draws its line through each bar's typical price, where it drew nothing; its bands, which a session of one bar holds on that line, are left out, and so are their values: on daily bars its legend and the data window show the line alone, and the export leaves the band columns empty. Counting days in a zone costs a comparison a bar, not a look-up of the zone's offset. `computePeriodLevels` and `computeSessionProfiles` take the zone as a last argument and read one the browser does not know as UTC, and a session's `startTime` is its date on the exchange's clock, at 00:00 UTC.

  Anchored VWAP (`avwap`) finds its anchor bar when the bars are timed in seconds: an `anchorTime` in milliseconds matched no bar and the line was empty. `anchorTime` may be in seconds too.

### Patch Changes

- ba9aba9: **A compare whose bars don't load no longer leaves an empty indicator behind.** `widget.addCompareSymbol(symbol, way)` added a compare on its own scale or pane, a spread, a ratio or a correlation before it knew whether your adapter had the other symbol's bars. When the fetch failed, or came back empty at the chart's interval, an empty 'Compare Symbol' stayed on the chart and in its saves, and came back after every reload. The widget now fetches the bars first in every way, as it already did for the percent way: when they don't come it shows the error in a toast and adds nothing, and when the feed has none at the chart's interval the toast says so ('ETHUSDT: no bars at 1H', a new string in all 30 languages, `toast.compareNoBars`), not that they failed to load; when they do, the chart gets them before the indicator, so they are fetched once, not twice. An interval picked while they load has them fetched again at that interval, so a compare is checked and added at the interval on screen, in the percent way too. An empty answer no longer adds an empty percent line either. A compare that a saved state brings back stays on the chart when its bars fail to load, and fills on an interval that has them. The Objects panel names each indicator as its chip and the legend do ('Compare ETHUSDT', 'EMA 20', 'BB 20 2'), with its full name ('Bollinger Bands') in the row's tooltip, and its Compare section lists every compare with its way, as the compare dialog does; its remove button takes off a compare that is an indicator too.
- 6bdd5b8: **Copy chart image** works on a page whose Content-Security-Policy leaves `data:` out of `connect-src`. The image went to the clipboard by fetching a `data:` URL of itself, which such a policy refuses, so `chart.copyScreenshot()` gave `false` and the widget said "Copy failed — image clipboard unavailable" though the clipboard was fine. The canvas now encodes the PNG itself (`canvas.toBlob`), so copying needs nothing in `connect-src`; `chart.screenshotBlob()` and `Screenshot.toBlob()` no longer fetch either, and give `null` when there is nothing to encode. `copyScreenshot()` also hands the clipboard its item while the click or key that asked for it is still being handled, with the image still encoding, as Safari asks; a browser whose `ClipboardItem` takes only a finished image gets it once it is encoded. The widget's own needs are unchanged: `style-src 'unsafe-inline'` for the `<style>` element it adds, and `img-src data:` for the icons in its fields and checkboxes. The headless chart now needs neither: the pinned tooltip (Alt+click a bar) wrote its move's percentage as markup with a `style` attribute, which a `style-src` without `'unsafe-inline'` refuses, so the percentage lost its fade and the page reported a violation. It is now built as elements, and shows a `priceFormat`'s text as written, fractions of a point (`101'16`) among them, where an apostrophe or an `&` read `&#39;` or `&#38;`.
- 7b01fb7: Exported CSV and JSON no longer show float dust. A volume summed from trades or smaller bars, a price or an indicator value could be written as `40.370000000000005` or `0.30000000000000004`, which is how the computer adds the decimals, not what the feed sent. `chart.exportAllData`, `chart.exportVisibleData`, `chart.getExportText` and the widget's **Export data (CSV)** now write a number with a fraction to 15 significant digits (`40.37`, `0.3`), which keeps every digit of a number up to 15 significant digits (a 16th significant digit, as in `12345678.12345678`, is cut), and leave whole numbers and numbers from 1e15 up as they are, however long. A value that is no number (`NaN`) is an empty cell in the CSV, as a missing indicator value already was, and `null` in the JSON.
- 5f656bf: A horizontal line's and a horizontal ray's price label is drawn in full again. It took its alignment from whatever text the chart drew before it, so after a redraw without a pane indicator, or beside a Gann box or a measure, it was right- or centre-aligned at the plot's left edge and showed only its last character. Each drawing now renders in its own canvas state, starting from a left alignment and the alphabetic baseline, so a drawing plugin you register can no longer change how the next drawing's text sits.
- a2ad447: The Volume Profile indicator (`volumeProfile`) draws see-through rows. They were solid blocks at the left of the price pane: they hid the candles under them and took the contrast from the legend drawn over them (the open, high, low and close, the volume and the other indicators' values), which could not be read. The rows stay where they were, now at the strength of the chart's own volume profile, so the legend over them and the candles under them stay readable; the busiest rows are marked by their colour only, and price bands nobody traded at draw nothing. The indicator also follows its style's `opacity`, so `chart.updateIndicatorStyle(id, { opacity: 0.5 })` fades it further; an opacity above 1 counts as 1, and one that is no number leaves the rows at their usual strength.
- Updated dependencies [eb38de1]
- Updated dependencies [6bdd5b8]
- Updated dependencies [7b01fb7]
- Updated dependencies [84a263b]
- Updated dependencies [5f656bf]
- Updated dependencies [41bbc39]
- Updated dependencies [d9920d2]
- Updated dependencies [26f9fc2]
- Updated dependencies [3b0b576]
- Updated dependencies [a2ad447]
- Updated dependencies [f7ac032]
  - @tradecanvas/commons@1.52.0
  - @tradecanvas/core@1.52.0

## 1.51.0

### Minor Changes

- 3399aef: The widget no longer turns on the OpenType features `'cv11', 'ss01', 'ss03'` for its text. They were Inter's (a one-storey a, open digits, round quotes), left from when the widget drew in Inter, and they reached whatever face it draws in now, where a tag can mean something else: in IBM Plex, the Terminal look's face, they gave a one-storey a and slashed zeros. The widget's text is now drawn as its faces are. To turn on your face's own features, set `--tcw-font-features` on `.tcw-root` from your CSS (`--tcw-font-features: 'cv11', 'ss01'` for Inter), with or without the `ui` option; they reach the widget's buttons and fields too. A `.tcw-root { font-feature-settings: normal }` of yours keeps working. The chart's text no longer takes OpenType features from the page either: its canvases (in Chromium a canvas's text did) and its crosshair and pinned tooltips follow only the chart's font; the widget's tabular figures still reach them. The price axis is now measured on the chart's own canvas, where its labels are drawn: in the airy look, or with a proportional face, it was measured too narrow and cut off the end of the crosshair's price. A measure there costs more than one off the page, so the chart keeps its labels' widths while you pan and zoom, and measures them again when a web font finishes loading: panning costs no more than it did. In the airy look, a `chartOptions.font` that sets only sizes keeps the look's face on the axes; only a `family` there replaces it. The docs no longer say that `ChartOptions.font` and `setFont` size the legend: the legend takes the face at its own size (`setLegend({ fontSize })`), and in the widget its face and size come from `ui.font`.
- ad385ed: Session breaks are lines only: their dates no longer print along the top of the plot. Zoomed out on intraday bars (the All range on daily bars, say, then 4h), they wrote a row of Mondays and months that repeated the time axis and ran under the legend's OHLC line, and at the usual zoom a Monday or a month start near the left edge still landed under it. The time axis names the days, months and years at every zoom. `SessionBreaks.renderLabels` and `SessionBreaks.setLocale` stay for code that calls them, draw and change nothing, and are deprecated; they go in 2.0.
- d4ca85b: The widget's symbol search opens with names. `symbols` (the option and `setSymbols`) now takes `SymbolInfo` as well as tickers, and the list the search opens with shows each one's name, kind and exchange before anything is typed; it used to show bare tickers until a search had named them, so the description column stood empty. `SymbolInfo` has a new `logo` field, shown as a badge at the start of the row; a symbol without one gets the first letter of its ticker on a tint of its kind's colour (new `--tcw-kind-1` … `--tcw-kind-5` tokens, for both themes). A logo is only ever loaded as an image, with no referrer, and only from an `https:`/`http:` address, a path on your site, a `blob:` URL or a `data:image/…` one; anything else shows the letter. The toolbar's symbol and the symbol info panel take a name and an exchange from what you gave when the chart knows none, and no longer show the previous symbol's name when nothing replaced it; the chart's own info still comes first, and counts as the symbol's when it names it or was set since the symbol changed, so a feed's own spelling (`BTC-USD` for `BTCUSD`) still names it; a blank name or a numeric exchange code in it doesn't hide yours. In the search, the chart's info gives only a name or a logo your list lacks, so its own words for a kind or an exchange (`stock` where your list says `Cổ phiếu`, a broker's name) add no tab and no exchange to pick. A feed's search results win over your words, on the list the search opens with too once a search has told of a symbol, and keep your logo; a `null`, a number or a blank where a word goes (as a JSON feed may send) counts as not given, so it neither shows nor erases yours. Price steps and hours given in `symbols` are not applied to the chart.

  The search looks different too: one grid, so the symbol, name, kind and exchange line up in every row under heads that stay at the top as the list scrolls, and the compare dialog's rows follow it. The kind tabs show as soon as the rows carry a kind, stay put while you type (a kind picked stays picked, and kinds that differ only in case are one), and when the rows come from two or more exchanges a list beside them keeps to one. These filters narrow the rows on hand (an adapter's search is asked for 50; a `searchSymbols` of yours gives what it gives); they do not search again. On the list before typing, a symbol you gave with no kind or exchange stays under a filter. With no search function, typing finds your symbols by name as well as ticker, with or without Vietnamese marks. With more kinds than one line holds, the tabs wrap and the exchange list stays on their first line. On a phone the kind column gives way to the badge's colour, the tabs scroll in one line and fade at an end with more past it, and the ticker is the row's key: its column is as wide as the widest ticker (up to 144 px, or 38.2% of the row), so `OKX:BTC-USDT-SWAP` shows `BTC-USDT-SWAP` whole and the name gives way first. A venue before a colon (`BINANCE:BTCUSDT`) is dimmed and shows in the room its ticker leaves, a small gap keeping its ellipsis off the ticker, and the exchange column takes 55 px at most, a longer exchange cut in its own row rather than widening the column for all. A perpetual takes crypto's colour, apart from an exchange's futures, and the five colours are far enough apart to tell at a badge's size, from each other and from the accent and the up and down colours. The usual Vietnamese, Japanese, Chinese and Korean words for the kinds take the same colours as the English ones (`Cổ phiếu`, `株式`, `股票`, `주식` are all a stock's); a warrant takes the futures' colour, a fund or an ETF the index's, and a bond the forex's.

  The list shows the best 200 rows, with a line under them saying how many more typing would narrow (the new `symbolSearch.more` message): every row shares its columns with the rest, so a list of a few thousand symbols took a tenth of a second or more on each keystroke. A logo that fails to load is not asked for again on the next keystroke. The exchange list keeps the keyboard as its arrows change it, where the search took it after the first. A kind or an exchange in Turkish capitals ("HİSSE") is one with its lower case ("Hisse"), and a kind named like a built-in of every object (`constructor`) gets a colour like any other. Right to left, a feed's kinds and exchanges read in their own direction on the tabs and in the exchange list ("Stock." no longer shows as ".Stock"). In the compare dialog, a kind or an exchange that only the chart's own symbol is of, which it never lists, gets no tab.

  Passing objects in `symbols` from plain JavaScript no longer breaks the widget (the chart's symbol became an object, the watchlist came out empty, and typing a letter threw), nor does a name, kind or exchange that isn't text, in `symbols` or in a feed's results, nor a `"__proto__"` key in them, which is dropped. `symbols` entries are cleaned as a watchlist cleans them: trimmed, a repeat listed once, anything that isn't a ticker or a `SymbolInfo` with one dropped. `setSymbols` also replaces a watchlist made from `symbols` (no `lists`, nothing kept), as before; give the watchlist `lists` of its own when the symbols come from your server.

### Patch Changes

- 9193d11: Fixes from a check of every dialog, menu and panel of the widget in a browser. A new name on the layouts button (a layout saved, renamed or opened) refits the toolbar: a longer name pushed "more" past the widget's edge, and pressing it slid the whole widget aside until the window was resized. The toolbar also fits to the pixel, its end padding clear: "more" ran a pixel past the edge (the Studio look, 1365 px wide) and sat on the edge, in the padding the bar keeps everywhere else. When everything that folds is folded and there is still no room, the symbol gives way: a long one (`HYPERLIQUID:xyz:GOLD`) on a 390 px phone pushed "more" partly off the screen, where a tap on it missed. Its venue is cut short first, to a letter and an ellipsis, before anything else shrinks; then the venue goes and the ticker stays whole; only then is the ticker cut. With room, the symbol shows as before. The widget's box also clips what is past its edges (`overflow: clip`, `hidden` where a browser lacks it), so the keyboard landing past an edge never scrolls it. The watchlist scrolls in the dock, by wheel, touch and keyboard, where 34 symbols in a 768 px window stopped at the panel's foot, and a row the arrow keys reach comes in below the panel's header and the rule under it, where it stopped a pixel or so under them. Every group of the shortcut sheet scrolls into view: the groups past its height were laid in columns to the side, out of reach, on a phone too. A menu taller than the window (the clock's time zones, 600 px high) fits inside it with its padding and border, where it ran past the bottom by them. A menu that opens under a still pointer no longer opens the submenu it lands on: on a phone a right-click on the time axis opened its menu as a sheet under the pointer, on Timezone, and the time zones opened over it too, two menus at once. A submenu opens when the pointer moves onto its entry and rests there.

  Right to left, the "more" menu, the Trade and Layouts menus and your menus from `addToolbarDropdown` line up under their buttons as the toolbar's own menus do: "more" opened beside its button, toward the toolbar's middle, and the others hung off their buttons' left edge. Left to right, the Trade and Layouts menus, with no room after their start (picked from "more", say), end where their button ends rather than to its left. The right-click and "more" menus are frosted like the other menus when `ui.blur` is above 0 (the Capsule look). The timeframe menu no longer scrolls 3 px either way, the drawing tools no longer scroll by 2 px in a 768 px window in the Print look, and where a narrow chart cuts an indicator's values, those before the cut stay whole and the one it falls in ends in an ellipsis; with no room for even a digit and an ellipsis (Bollinger's on a 320 px phone, beside the row's buttons), the values hide and the name reads alone, where they showed a sliver, and they come back with the room.

  `lerpColor` mixes `rgb()` and `rgba()` colours as well as hex, and an alpha as `color-mix` does, so a fade toward a see-through colour keeps the other's hue; a colour it can't read comes back as the end it is nearer, never `rgb(NaN,…)`. `PerformanceDashboard`'s monthly returns fade to its panel's see-through surface at zero, so the months between -5% and +5% took the colour of a month before them (green, the falls too, in a rising year): the falls are red now, fainter toward zero. A `HeatmapChart` labels each cell in white or in dark ink, whichever reads better on it as drawn, so every label reads at 4.5:1 where either ink can: white stayed on cells down to 3:1 (a light theme's month at -3.4% read at 3.1:1, and one near zero barely at all). The dark theme's brightest reds and greens take the dark ink too.

- 1a69ed4: `maxDrawdownPct` from `computeRiskMetrics` and the `Backtester` is now the deepest fall from a running peak. It was the percent of the largest fall in money, which on a growing account can be a later, shallower fall: an equity curve of 100, 50, 100, 400, 1000, 800, 1200 gave 0.2 (20%) instead of 0.5 (50%). It only ever gets larger, so a strategy filtered by a drawdown limit can now fail it. `calmar` divides by it and moves toward zero with it: smaller for a strategy that gains, less negative for one that loses. `maxDrawdown` is still the largest fall in money, so the two can now come from different falls. The `RiskMetrics` fields say their units: the percentages are fractions (0.12 is 12%). `PerformanceDashboard` shows the total return and the max drawdown of a `Backtester` result in percent: they read 100 times too small, and for the curve above the Max Drawdown card showed `+0.20%`. It now reads as a fall, `-50.00%`, as the Drawdown panel under it plots it, whichever sign the drawdown is given with. Metrics you build by hand for it take fractions too (0.12 for 12%), as `RiskMetricsLike` now says: given in percent, as it used to show them, they now read 100 times too large. The `RiskMetrics` notes also give the units of `sharpe` and `sortino` (annualised ratios) and of `expectancy`, `averageWin` and `averageLoss` (money).
- 514b21c: The button that confirms deleting a saved layout reads in the dark theme. Its word was white on the dark theme's red, at 3.1:1; it now takes the ink of the widget's accent buttons, dark there (5.9:1) and white in the light theme as before. The dark theme's muted text (`--tcw-text-muted`) is a shade lighter, `#918f8a`, so it reads at 4.5:1 on a dialog's selected row too, where the symbol search's venue and kind were at 4.3:1; the light theme's is a little darker, `#6a6e75` (it was `#6c7077`), where they were at 4.49:1 as the browser draws the row and are at 4.62:1 now. The fields' chevrons and calendar icons, drawn in it, follow.
- 51c0651: The widget's status bar fits its width and keeps the clock whole. On a phone, or in a narrow column or a grid's cell, the clock used to be cut off at the bar's edge (on a 360 px phone with a Vietnamese market, only its hour showed), the range presets past the room hid in a scroller with no scrollbar ("All", "5Y" and go to date out of sight), and your items from `addStatusBarItem` on the left and the right could run into each other ("Dem42 ms"). Now the right group (the market's status, the connection, the clock, your items there) keeps its width, and when the range bar has too little room its presets fold under a "more" button, the longest range first, then go to date. "More" shows only while something is folded, and opens a menu of what is: the presets, then go to date with its Alt+G while that key works (not with `hotkeys.goToDate` off, nor with a key of yours on Alt+G; the go to date button's tooltip says the same). Right to left, that menu and the clock's zones end where their buttons end when there is no room after them, rather than open beside them. Only when all of that is folded and the bar still has no room does the market's status shorten to a word ("Market closed" becomes "Closed"; the full words stay in its tooltip and for screen readers). With the presets and go to date switched off (`rangeBar: false`) there is nothing to fold, so the market's status shortens as soon as the bar has no room. When the preset or go to date you are on with the keyboard folds, the keyboard moves to "more"; when "more" goes, it moves to go to date, else to the last preset that shows, else to the first control the bar still shows (a button of yours, the clock, a scale switch), else to the bar itself, never to the page. The bar is named for screen readers ("Status bar", the new `statusBar.label` message). A menu open from "more" closes when what is folded changes, rather than list what no longer is. The bar measures its room in layout pixels, so in a scaled or zoomed container (`transform: scale(0.75)`, `zoom: 0.8`, a dialog that opens with a scale-in) it folds only what has no room, as it would unscaled. Your items on the left keep their width too, with a gap before the right group, so the presets fold sooner for wide ones. Switching off `statusBar.range` hides "more" with the presets, and go to date then never folds; with `statusBar.goToDate` off it stays out of the menu. Right to left, the range bar keeps its gap before the right group, where it used to overlap it by 8 px, and the clock and your items read in their own direction: "42 ms" no longer shows as "ms 42", and the clock shows "14:05:09 UTC+7" as it does left to right. The presets close up below 641 px of the widget's own width, as the rest of its phone layout does, where they followed the window's width.
- dc82145: Toolbar buttons and menus you add with `addToolbarButton` or `addToolbarDropdown` and `side: 'left'` now fold under the toolbar's "more" menu like the widget's own, after everything on the right. Before, they never folded: on a phone they pushed "more" off the edge of the screen, and everything under it with it. This changes what a narrow widget (under 641 px) shows: a left button of yours that used to stay on the bar there now goes under "more" with the rest, listed first. A menu of yours picked from "more" opens under "more" and, like the "more" menu, ends where "more" ends; it used to open at the widget's top-left corner. Pressing "more" again closes it, as it closes the Trade and Layouts menus picked from it, so two menus are never open at once. The toolbar refits when a button of yours changes width, so a count that grows (`handle.setText`) folds buttons instead of pushing "more" out of the widget, and a count as wide as the last costs no layout: a live count set every frame is free. A count passed as a number from plain JavaScript shows as text, and `null` or `undefined` clears it, as before. In "more", a button of yours is named with its count ("News: 3"), and a switch (yours with `toggle`, the price alerts, the object tree) is listed as a switch whether it is on or off, with its icon while off; your menu entries with `checked: false` show their `icon` too, where they showed none. When a refit folds the button the keyboard is on, the keyboard moves to "more", and when "more" goes, to the last button that came back, never to the page; a menu hanging from "more", or from a button that folded, closes. An `onClick` of yours still gets its own button when it is picked from "more"; that button is folded and has no size then, so a popover you place from it lands at the corner. Place it from "more" when `button.getClientRects()` is empty: `button.closest('.tcw-toolbar')?.querySelector('.tcw-toolbar-more')`, as the note on `onClick` says.
- Updated dependencies [9193d11]
- Updated dependencies [3399aef]
- Updated dependencies [ad385ed]
- Updated dependencies [d4ca85b]
  - @tradecanvas/commons@1.51.0
  - @tradecanvas/core@1.51.0

## 1.50.0

### Minor Changes

- 0c72b8d: An airy look, ahead of 2.0 opening with it. The chart's `barLayout: 'golden'` (or `chart.setBarLayout`) makes a candle's body the slot × φ⁻¹ at every zoom, the rest a gap, and opens the chart at φ⁴ ≈ 6.85 px a slot: more bars on screen, with air between them. `'classic'`, a 2 px gap and 10 px a slot to open, stays the default. Over bars on screen a new layout keeps the zoom. The chart's own text (axes, legend, tags) takes a font over any theme with `font` or `chart.setFont({ family, sizeSmall, … })`, kept through theme changes (`null` goes back to the theme's); `SANS_FONT_FAMILY` is a sans face every system has. In the widget, `ui: { density: 'airy' }` turns it all on: spacious controls, the figures in the look's sans face, golden bars. `chartOptions.barLayout` and `chartOptions.font` win over it.

### Patch Changes

- Updated dependencies [0c72b8d]
  - @tradecanvas/commons@1.50.0
  - @tradecanvas/core@1.50.0

## 1.49.1

### Patch Changes

- 9764d44: A trade fed with `updateLastBarFromTick` keeps the forming bar at its own time. The bar's time moved to the trade's, so `getData()` showed it off its interval, a stream's next update for that bar was taken as an older bar and left out, and with the extended hours hidden the trade was lost when they were shown again. `mergeBar` keeps the bar's time the same way. A stream's bars that arrive during a replay are placed by their time, as they are outside one: a new forming bar no longer replaces the last bar, and a bar's close no longer adds it a second time, so `replayStop()` brings back the series as the feed sent it. With the extended hours hidden, a stream in milliseconds on a series in seconds no longer leaves its bars in milliseconds among the hidden ones, which mixed the two units once the hours were shown. `getIndicatorOutput` and `replayStart` say what they return and take (`series[i]` and its keys; `startIndex`, `interval`, `speed`).
- Updated dependencies [9764d44]
  - @tradecanvas/commons@1.49.1
  - @tradecanvas/core@1.49.1

## 1.49.0

### Minor Changes

- b890f07: The types say what agents read the compiled code for. `BuiltInIndicators` lists the 134 built-in indicators by id, with each one's inputs (their defaults and ranges in their notes) and the keys of the lines it draws. `addIndicator('rsi', { period: 14 })` offers the ids and inputs as you type, and a misspelt input fails the type check (`{ stddev: 2 }` for the bands' `stdDev`): in TypeScript, an object literal with an input the built-in doesn't have no longer compiles; it was ignored. Values stay as loose as they were (text for a number, any text for a kind), but `true` or `false` for a number fails. Any id still takes any inputs, for indicators a plugin registers (`IndicatorId`, `IndicatorParamsFor<Id>`); a function generic over the id should type its inputs `IndicatorParamsFor<Id>`. The components' `indicators` prop takes the same ids. Notes on fields that the published types left out are in them: a replay's `interval` and `speed` (one bar every `interval / speed` ms), the stream's reconnecting (`StreamConfig.reconnect`) and the `DataAdapterConfig` fields it doesn't pass, a market's lot, price step, limits and session times, the trading adapter's events. `applyOverrides`, the `overrides` option and `CHART_STYLE_KEYS` say that `series.candlestick.upColor` / `downColor` colour the wicks too and that `wickUpColor` / `wickDownColor` part them. The widget's `features` and `depthLadder` say a switch never adds a part: `features: { depthLadder: true }` alone makes no ladder.

### Patch Changes

- Updated dependencies [b890f07]
  - @tradecanvas/commons@1.49.0
  - @tradecanvas/core@1.49.0

## 1.48.0

### Minor Changes

- 439834d: The components' `data` takes bars that go on from the last as live ticks, in React too: a new array with its last bar changed, or bars added after it (`setBars((bars) => [...bars, next])`), goes in through `updateLastBar` / `appendBar` / `appendBars`, so the view isn't reset, only the end is computed again, and alerts follow the price. React took each new array as a new series, the view back to the newest bar. Vue and Svelte take a new array the same way, as they took a push onto the same one; several bars pushed between two renders go in together, and the bar before a new one is no longer sent again when it is as it was. Any other bars are a new series: an older bar changed, bars taken away, a bar the chart can't take, and the next bars after a stream or the chart itself gave it bars of its own or after `data` was taken away. The chart gets plain copies of the bars' six fields, so frozen state is left alone. Ticks go on as a stream's do: a replay goes on, a price range the user dragged stays, and bars added together go in as `appendBars` takes them (the alerts check their last close). `feedBars(chart, bars, prev)`, the rule the three share, is exported from `@tradecanvas/chart`. `appendBars` keeps a view that `setAutoScroll(false)` stopped from following new bars, as `appendBar` does; it scrolled to them.

### Patch Changes

- @tradecanvas/commons@1.48.0
- @tradecanvas/core@1.48.0

## 1.47.0

### Minor Changes

- 5f9b252: The chart's methods and types spell the time zone `timeZone`, as the `timeZone` option and `Intl.DateTimeFormat` do: `chart.setTimeZone`, `getTimeZone`, `getEffectiveTimeZone`, `getExchangeTimeZone`, `EXCHANGE_TIME_ZONE`, and `SymbolInfo.timeZone` for the zone a symbol keeps its hours in. The older names still work and are marked deprecated: `setTimezone`, `getTimezone`, `getEffectiveTimezone`, `getExchangeTimezone`, `setTimezoneOffset` (an offset is `setTimeZone(minutes)`), `EXCHANGE_TIMEZONE` and `SymbolInfo.timezone`. A symbol's zone, given either way, reads back both ways from `getSymbolInfo()`, and `timeZone` comes first when both are given (`{ ...chart.getSymbolInfo(), timezone }` still changes it). `marketStatus`, a feed's update and the new `symbolTimeZone(info)` read either; `BinanceAdapter`'s symbols carry both.

### Patch Changes

- Updated dependencies [5f9b252]
  - @tradecanvas/commons@1.47.0
  - @tradecanvas/core@1.47.0

## 1.46.0

### Minor Changes

- 3fd2a36: The widget's `onReady` runs once the widget is built, in a microtask after `new ChartWidget()` returns, and gets the widget as well as its chart: `onReady: () => widget.openPanel('watchlist')` works (it threw, the widget's name not yet set). For code written to the old order: the statements right after the constructor now run before it (a `setData` there comes first; a variable `onReady` sets isn't set yet, so use `widget.getChart()`), a view shared in the URL is still put back after it, and an error it throws is reported as uncaught rather than by the constructor. It no longer runs for a widget destroyed first. A shared link cut short (`#tcw=` that isn't a URI component) is left alone instead of making the constructor throw. The docs say what agents had to read the compiled code for: the `watchlist` option is a panel of the dock that starts shut (`widget.openPanel('watchlist')`), a widget without `adapter` connects nowhere and shows the bars you give `setData`, `isFeatureOn` answers for one switch as set (with `replay: false`, `isFeatureOn('toolbar.replay')` is still `true`), `saveState` / `setAutoSave` / `loadState` / `loadStateFromStorage` say what a layout holds and when it is written, and the React component says which props follow their changes, what a new `data` array does, and what unmounting does.

### Patch Changes

- @tradecanvas/commons@1.46.0
- @tradecanvas/core@1.46.0

## 1.45.0

### Minor Changes

- 5afd866: A price fed by hand is the live price. `updateLastBar`, `updateLastBarFromTick`, `appendBar` and `appendBars` now move the price line, the alerts and the orders' P&L, as a connected stream and `setCurrentPrice` do: alerts on a chart fed by your own code used to stay silent. A bar the chart can't take (a price that isn't a number, a high under its low) is left out, price and all. The first live price after `setData` crosses an alert's level from the last close (it only set the starting point), and a stream's bar close is a live price too. `dataUpdate` says what changed by `kind` (`'bars'` with the series' `length`, `'alert'`, `'bracket'`, `'connection'`, `'error'`), and every new bar sends it, by hand or by the stream; a tick on the forming bar doesn't. Its payload is typed as it is, `DataUpdatePayload` (exported): it was typed as a series it never carried, so code reading `e.payload.length` now checks `e.payload.kind === 'bars'` first. `getChartType()` reads back the chart type. `setTimezone('exchange')` shows the market's zone (`setMarket`) when the symbol names none, and follows a market set later; `getExchangeTimezone()` says which zone that is, and the widget offers it in its zone lists. The market presets and `setMarket` say what they hold and apply.

### Patch Changes

- @tradecanvas/commons@1.45.0
- @tradecanvas/core@1.45.0

## 1.44.0

### Minor Changes

- c4d41fa: The account panel and the depth ladder in the Print look. The account panel keeps the open and realised P&L in its head on every tab, sets its figures right in the mono type with money in the price step's decimals and the number locale, and shows each row as a card in a narrow widget. The depth ladder is a page of the dock beside the chart (`widget.openPanel('depthLadder')`, the Trade menu, or its rail button; the new switch `dock.depthLadder` takes the button away), with the spread between asks and bids and your working orders marked on their rows; it draws only while open and keeps its buttons through a feed's updates. Fixed: the order ticket and the account panel no longer drop a loss's sign in a locale with other digits (Persian, Arabic).

### Patch Changes

- @tradecanvas/commons@1.44.0
- @tradecanvas/core@1.44.0

## 1.43.0

### Minor Changes

- c05d85b: The order ticket in the Print look. It names the symbol; the type and the time in force are choices in a row; − and + move the quantity by a lot and prices by the market's step, and a price from the chart starts rounded to that step (it was a raw float); a stop-loss or take-profit says how far it is in percent and what it would make or lose; a receipt sums up the order's value, risk, reward and reward to risk. Switching between buy and sell keeps a waiting order valid (a buy stop over the market becomes a sell limit), and Place takes the side's colour. The Trade menu sets the panels apart from the orders with a rule.

### Patch Changes

- @tradecanvas/commons@1.43.0
- @tradecanvas/core@1.43.0

## 1.42.0

### Minor Changes

- b1b49f5: Orders and positions on the chart in the Print look. Each line has a tag at its right end, by the price axis, where it no longer covers the legend: an order's quantity and kind ("0.25 Sell limit") and ×; a position's open quantity, side and open profit, then ⇅ and ×; a stop's or a target's "SL"/"TP" and what it would make or lose there, and ×. Tags that would cover each other stand side by side. A press on an order's, a stop's or a target's tag drags that line, whatever line is nearer, and a stop or a target being dragged shows where it is going (its line, what it would make, its price on the axis). Stops and targets have their prices on the axis too, and the axis's trading badges move apart when they would overlap. An order to open with a stop and a target shows them as dotted lines. A bracket being placed has the same tags (its reward to risk on the entry, the distance in percent on the stop and target) and no knobs; its bar sits at the foot of the chart (at the top while the replay bar shows), centred (it started at the middle and ran off a phone's screen), in the widget's direction. `positionLabel` now fills the tag after the quantity. A press between two buttons in a column takes the one it is on. New icon: `arrowUpDown`.

  ChartWidget no longer opens the watchlist by itself on a wide widget: every panel starts shut, on the rail, until it is opened (`widget.openPanel('watchlist')`).

  `MockAdapter`'s history ends on the timeframe's grid, so its ticks build the newest bar from the start (for up to a bar's length they were dropped, and the price line moved while the bars stood still), and the forming bar keeps its open and grows its range.

### Patch Changes

- Updated dependencies [b1b49f5]
  - @tradecanvas/core@1.42.0
  - @tradecanvas/commons@1.42.0

## 1.41.0

### Minor Changes

- 59678e0: The shortcut sheet, the command palette and layouts in the Print look. The shortcut sheet (`?`) is searchable by what a key does or by its keys, writes gestures as words, and has no "Got it" button. The command palette (Ctrl/⌘+K) puts the widget's own commands first with their keys, keeps the commands used last at the top, ranks what is typed, and has new commands: symbol search, compare, go to, reset the view, invert the scale, save the layout, the watchlist, alerts and objects panels and the shortcut sheet. Its rows show only keys that work (not while their switch is off, nor once `addHotkey` takes them). The strings `hotkeys.gotIt`, `common.navigate` and `common.select` are gone. The layouts dialog marks the layout open with a check and shows rename and delete on the row in hand; the menu says Save's keys.

### Patch Changes

- @tradecanvas/commons@1.41.0
- @tradecanvas/core@1.41.0

## 1.40.0

### Minor Changes

- ce7bc71: The panels beside the chart. The watchlist, alerts, the object tree, the data window and the symbol info are panels of one dock beside the chart, opened one at a time from a rail at its outer edge (on the left right to left), each with one header and a close button; the watchlist opens to start with. The panel is 296 px wide to start, 233 to 377 and never more than 38.2% of its row, resized from its edge by pointer or keyboard and kept in this browser; the watchlist opens by itself on a widget 987 px wide or more. On a phone, or a widget narrower than 641 px, there is no rail and a panel rises from the bottom, shut to start. New `widget.openPanel(panel)`, `closePanel()`, `getOpenPanel()` and the `WidgetPanel` type; new switches `dock` and `dock.watchlist`, `dock.alerts`, `dock.objectTree`, `dock.dataWindow`, `dock.symbolInfo`. The charts of a `ChartWidgetGrid` have no rail unless asked. The icon set has `list` and `table`.

### Patch Changes

- Updated dependencies [ce7bc71]
  - @tradecanvas/commons@1.40.0
  - @tradecanvas/core@1.40.0

## 1.39.0

### Minor Changes

- fa57671: Symbol search, Compare and Go to, rebuilt. Symbol search is a dialog with the results in columns (the symbol, its name, its kind and exchange), chips to narrow results of more than one kind to one, and the names a search told of kept for next time; a letter typed on the chart opens it with that letter (`features: { symbolTyping: false }` leaves letters alone). Compare opens the same dialog with **Add as** under the search (percent, own scale, own pane, spread, ratio, correlation of prices or of returns), stays open for the next symbol, lists what is compared already with a button to take each off, and opens next time on the way used last; the menu of ways after a pick is gone. Go to is a dialog with two tabs: Date centres a day and a time, Custom range shows the bars between two of them edge to edge, the month under the fields filling the date in hand; no time on daily bars, no days after today (today in the chart's time zone). New `chart.getVisibleTimeRange()`: the first and last bars on screen. A press elsewhere on the page now leaves the keyboard to the page until the widget is pressed again. On a phone, dialogs keep their top on the screen above the keyboard.

### Patch Changes

- @tradecanvas/commons@1.39.0
- @tradecanvas/core@1.39.0

## 1.38.0

### Minor Changes

- 126328a: A drawing's settings, rebuilt. The dialog is 480 wide with its tabs along the top: Style (the line in one row, its ends, the fill, the tool's switches as ticked rows, its levels in two columns), Text for the tools that write, Coordinates (a row per point: price, date, time) and Visibility (the intervals it shows on). Template, Cancel and OK sit at its foot: the Template menu applies and deletes the saved templates, saves the drawing's look under a name it asks for, keeps the options as the tool's default and resets them. The Properties tab, the template list under the style and the Add alert link are gone. Drawings can be kept to some intervals: `DrawingState.intervals` (the rules of `IndicatorIntervals`), kept in saved layouts, set with `chart.updateDrawing(id, { intervals })` or `chart.addDrawing({ …, intervals })`; `chart.isDrawingShown(id)` says whether one is on the chart now (`DrawingManager.setTimeframe()` and `isShown()` in core). Trend lines, rays and extended lines take a middle point and stats (price change, bars, time, angle) while selected or always, by the line's right end, middle or left end (`showMiddlePoint`, `showPriceRange`, `showBarsRange`, `showDateRange`, `showAngle`, `alwaysShowStats`, `statsPosition`); a trend line's ends can be arrows (`leftEnd`, `rightEnd`). All off by default.

### Patch Changes

- Updated dependencies [126328a]
  - @tradecanvas/core@1.38.0
  - @tradecanvas/commons@1.38.0

## 1.37.0

### Minor Changes

- 362b0b2: The chart's right-click menus, rebuilt. The plot's menu adds Paste (drawings copied here or on another chart of the page) and Remove indicators (a comparison with another symbol stays). The price axis's menu has its reset, auto, invert and the left-hand scale; its four modes (regular, logarithmic, percentage, indexed to 100) as one choice; Labels and Lines submenus; an alert at the price; and the settings, open on their Scales tab. The time axis's menu adds the time zone. An entry names the widget's shortcut for it while that key is on, and Alt+R, new, resets the view. Context menus take radio entries, shortcuts and submenus (a click, Enter, the right arrow or a resting pointer opens one; the left arrow or Escape closes it; on a phone its first row leads back), and the wheel scrolls a long menu instead of closing it. New switches: `menu.chart.indicators`, `menu.chart.timezone`, `hotkeys.resetView`. `chart.canPasteDrawings()` says whether there is something to paste (`DrawingManager.canPaste()` in core), and `chart.removeIndicators(ids)` removes several indicators as one undo step.

### Patch Changes

- Updated dependencies [362b0b2]
  - @tradecanvas/core@1.37.0
  - @tradecanvas/commons@1.37.0

## 1.36.0

### Minor Changes

- 53d2ff2: The chart settings, rewritten. Tabs down the side, each with its icon: Symbol (the chart type's own settings and colours, the main series, the last price, the volume, the high and low), Status line, Scales, Appearance (background, grid, crosshair, session breaks, handles), Layers (the profiles, the depth heatmap, swings, sessions, prior levels) and Trading. Every change shows at once; Cancel, Escape, the close button or a click outside put back what the session changed, and OK keeps it as one undo step. The Template menu saves the look (the switches and the colours that are set; not the time zone, number format or auto-scale) under a name, applies or deletes a saved one, and resets to the defaults. A context menu's entries can now have a remove button (and the Delete key), and a long one scrolls. Fixed: a drag ending outside a dialog no longer closes it; a toast over an open dialog shows above it.

### Patch Changes

- @tradecanvas/commons@1.36.0
- @tradecanvas/core@1.36.0

## 1.35.0

### Minor Changes

- 1a49be6: The widget's bars, rearranged. The interval menu lists each unit under its heading; the chart type shows as its icon; Compare sits beside Indicators when the widget has a data adapter; undo and redo move to the toolbar, and show where the drawing tools are off too (`toolbar.undo` and `toolbar.redo` take them away); the brackets, order ticket, depth ladder and account panel are one Trade menu. The drawing tools' menus name each tool's shortcut and have a star to pin it, and lock all and hide all join clear all. The status bar has a clock in the display time zone that opens the zones, and %, log and auto switches for the price scale; it no longer repeats the symbol. The toolbar over a selected drawing has a grip to drag it out of the way. New switches: `toolbar.compare`, `toolbar.undo`, `toolbar.redo`, `toolbar.trade`, `sidebar.lockAll`, `sidebar.hideAll`, `statusBar.clock`, `statusBar.scale`.
- 30ad5b8: The Indicators dialog and the indicator settings, rewritten. The toolbar's Indicators opens a dialog: a search across every indicator, and groups down the side (Favourites, Templates, All, then moving averages, trend, oscillators, volatility, volume, bands and channels, price and patterns). A row adds its indicator and the dialog stays open; a star keeps it in the favourites. An indicator's settings have Inputs, Style (each line shown or not, its colours and dash, the line width, the scale and the levels) and Visibility (the intervals it shows on); Cancel puts every change back, OK keeps it, and Defaults resets it or saves it as the default for new ones of its kind. New in the chart: `setIndicatorIntervals` and `getIndicatorIntervals` keep an indicator to some intervals, saved with the layout, read against the stream's interval or the one `setDataTimeframe` gives; `getActiveIndicators()` says whether each is `shown`; `beginIndicatorEdit` and `endIndicatorEdit` make a dialog's edits one undo step; `isIndicatorAllowed`. New in core: `indicatorCategory` and `INDICATOR_CATEGORIES`, an optional `category` on an indicator's descriptor, and `SYMBOL_INDICATOR_IDS`. Fixed: Tab no longer leaves a dialog from a row's star, and a dialog's tabs keep their text on a phone.

### Patch Changes

- Updated dependencies [30ad5b8]
  - @tradecanvas/core@1.35.0
  - @tradecanvas/commons@1.35.0

## 1.34.0

### Minor Changes

- 9a3f221: A calmer chart. The candles keep clear of the volume band (φ^-4.5 of the plot, with a gap of φ^-7), and the scale leaves φ^-5 above and below the prices. Tick labels show only the decimals their step needs (73,500). Order, position and alert prices are written as the axis writes them, grouped in the number locale, with an order's quantity on its line rather than its axis tag. Indicator value tags are off by default. The bar countdown hangs under the last-price tag. The crosshair's pills clear the axis labels they would half cover. The legend opens with a title line (symbol · interval · exchange) that carries the prices and wraps on a narrow plot. The zoom and scroll buttons show only near the plot's bottom. New in commons: `fitPriceRange` and `priceTagText`.

### Patch Changes

- Updated dependencies [9a3f221]
  - @tradecanvas/commons@1.34.0
  - @tradecanvas/core@1.34.0

## 1.33.0

### Minor Changes

- 08724a2: A new default look, Print: paper and ink, kept to the golden ratio. The chart's dark and light themes are warm ink on an off-black and on an off-white paper, with deeper candles, the line chart in ink, volume in one neutral ink and every figure in a monospaced face; the crosshair and the last-price line are solid hairlines. The widget's new `print` preset is the default (`ui: 'studio'` brings back the old one): hairlines, small corners, capital labels, a chosen button in solid ink and an ink-blue accent. Its sizes climb in half steps of φ (16, 20, 26, 33, 42), spacing and corners are Fibonacci numbers, a menu row's corner nests inside its menu's, and type climbs a third of φ at a time (10, 11, 13, 15, 18, 21) in every look. `PHI`, `FIBONACCI` and `phiStep` come from `@tradecanvas/commons`.

### Patch Changes

- Updated dependencies [08724a2]
  - @tradecanvas/commons@1.33.0
  - @tradecanvas/core@1.33.0

## 1.32.0

### Patch Changes

- @tradecanvas/commons@1.32.0
- @tradecanvas/core@1.32.0

## 1.31.0

### Minor Changes

- df2fcc9: The widget's form controls get one quiet look: fields with a faint fill and a hairline that turns accent on focus (no ring), selects that open the widget's own list (check on the chosen row, groups, keys, typing a letter), date fields that open the widget's own calendar (weeks from the language's first day, today underlined, min and max), styled checkboxes, radios, sliders and switches, and thin rounded scrollbars, all from `--tcw-field-*` and `--tcw-scroll-*` tokens. On a touch screen the phone's own pickers stay. A list opening above its button no longer lands off screen, and a new price alert starts at the price as the chart shows it.

### Patch Changes

- @tradecanvas/commons@1.31.0
- @tradecanvas/core@1.31.0

## 1.30.0

### Minor Changes

- 1fea5b8: The widget on a phone: below 641 px wide (its own width) the toolbar keeps the symbol, interval, chart type and indicators and puts the rest under a "more" button; a toolbar that doesn't fit at any width does the same. The drawing tools open from a button over the chart. On a phone, menus open as sheets from the bottom. A narrow grid shows one chart at a time with a tab for each. Menus close on a tap on the chart, and a chart with no size no longer pages through its feed's whole history.

### Patch Changes

- @tradecanvas/commons@1.30.0
- @tradecanvas/core@1.30.0

## 1.29.0

### Minor Changes

- 951d365: Everything by finger: with a drawing tool, tap its points or press, drag and lift to draw a line; drawings are selected, moved and reshaped by touch, and a long press opens a drawing's menu. A tap is a click, a double tap a double-click (axis reset, drawing settings). Alert, order and bracket lines and pane dividers drag by finger, and a finger reaches further than a mouse (`TOUCH_REACH`). `pageScroll` (option and `setPageScroll`) leaves vertical swipes and the plain wheel to the page; the chart pans sideways and zooms with two fingers or Ctrl + wheel. A chart that neither pans nor zooms leaves the page's scrolling alone; `touchcancel` ends a gesture without a click.

### Patch Changes

- Updated dependencies [951d365]
  - @tradecanvas/commons@1.29.0
  - @tradecanvas/core@1.29.0

## 1.28.0

### Minor Changes

- 29acbdb: Lighter on phones: the chart draws at a pixel ratio of 2 at most (`maxPixelRatio`, `setMaxPixelRatio`) and follows a ratio change with the size unchanged; it stops drawing, and refitting on live ticks, off screen and on a hidden page (`pauseWhenHidden`, `suspend()` / `resume()` / `isSuspended()`), and draws before a screenshot; a live feed recalculates indicators once before the next read instead of on every tick (`IndicatorEngine.deferRecalculateFrom`); a stream silent too long reconnects when the page or the network comes back (`StreamManager.wake`), and a dropped connection schedules one retry, not two; destroyed charts give their canvas memory back at once; momentum keeps time on 120 Hz screens and stops for reduced motion. The widget skips its timers on a hidden page, keeps sheets above the on-screen keyboard, uses 16 px inputs on touch screens and dynamic viewport units. React no longer adds a crosshair listener on every render. Vue and Svelte feed a bar pushed onto the same array, or a change to its last bar, as a live tick instead of reloading the series (the view stays put); Vue no longer walks every bar, Svelte sees bars pushed onto `$state` data, and both pass plain bars.

### Patch Changes

- Updated dependencies [29acbdb]
  - @tradecanvas/commons@1.28.0
  - @tradecanvas/core@1.28.0

## 1.27.0

### Minor Changes

- 49d0da6: No more emoji or symbol characters as icons: the alert line's bell, the alert notice, the pinned tooltip, trade zones' direction, the drawing favourites' star, the palette's search, checks, keys and close buttons, and the replay controls all come from the TradeCanvas icon set, which moves to commons (`UI_ICONS`, `iconSvg`) so the chart's canvas draws it too (`drawIcon` in core). New icons: pin, search, enter, step back, step forward. `widget.toast(message, kind, icon)` takes an icon's name.
- e429018: Long ranges show all of their span: in the widget a range on the range bar that the bars can't fit switches to the timeframe that can (5Y of days to weeks, All to months, 2 px a bar or more) and a short one goes back to the timeframe the user picked; `features['statusBar.rangeTimeframe']` turns it off. On a bare chart, `minBarUnit` (an option, or `setMinBarUnit`) lets bar slots go from 0.25 px down to 0.02 px so `fitContent` and the 'All' range fit a long series.

### Patch Changes

- Updated dependencies [49d0da6]
- Updated dependencies [e429018]
  - @tradecanvas/commons@1.27.0
  - @tradecanvas/core@1.27.0

## 1.26.0

### Minor Changes

- 05c304f: The time axis labels the bars that start the largest calendar steps (a year in bold, a month, a day, a round hour) at least 80 px apart, as `2024`, `Mar`, `15`, `13:00`; the labels stay on their bars through pans and history loads, month names follow the number locale, and the grid's lines follow the labels. The price scale fits its labels to its height (30 px apart at least), labels a log scale from top to bottom, ticks percent and indexed scales in round percents and index points, and keeps a log scale above zero when it pads the range (`padPriceRange`). `TimeFormatContext.kind` adds `'year'` and `'month'`. Session break lines and labels thin out instead of piling up when zoomed far out.

### Patch Changes

- Updated dependencies [05c304f]
  - @tradecanvas/commons@1.26.0
  - @tradecanvas/core@1.26.0

## 1.25.0

### Minor Changes

- f7357c1: Dates stay right when scrolling back through history: a series' time unit (milliseconds or seconds) is decided once from its newest bar (`barTimeUnit`), so millisecond bars before September 2001 are no longer read as seconds and dated around the year 32,000 (time axis, crosshair, tooltips, measure, session breaks, export, CSV import); a bar or tick in the other unit is stored in the series' unit. The time axis leaves the space before the oldest bar unlabelled and shows the date wherever the date changes; times before the oldest bar follow the spacing of the first bars, weekends included. `setVisibleRange` and `fitContent` work on Renko, Kagi, Point & Figure and Line Break bricks, the crosshair reads the brick under it (`crosshairMove` gives the brick and its index in the series drawn on those types), and the legend's change on hover is from the bar before the hovered one.

### Patch Changes

- Updated dependencies [f7357c1]
  - @tradecanvas/commons@1.25.0
  - @tradecanvas/core@1.25.0

## 1.24.0

### Minor Changes

- caef172: A toolbar over the drawing a user selects in the widget (colour, width, line style, settings, alert, lock, more, delete), so its options no longer hide behind a right-click; `features.selectionToolbar: false` turns it off. `chart.getDrawingRect(id)` gives the box a drawing covers on screen. The OHLCV legend takes a `fontFamily`, draws its volume row at the OHLC size, keeps each value's place as digits change, and follows the widget look's font.

### Patch Changes

- Updated dependencies [caef172]
  - @tradecanvas/core@1.24.0
  - @tradecanvas/commons@1.24.0

## 1.23.0

### Minor Changes

- f020b7a: Candlestick pattern recognition: `detectCandlePatterns` finds 64 patterns of one to five bars (reversals only after the trend they reverse), `CANDLE_PATTERNS` lists them, and the `candlepatterns` indicator marks them on the chart with arrows and short names.

### Patch Changes

- Updated dependencies [f020b7a]
  - @tradecanvas/commons@1.23.0
  - @tradecanvas/core@1.23.0

## 1.22.0

### Minor Changes

- e0886bf: 22 indicators, 133 in all: Psychological Line and New Psychological Line, Volume Ratio, AB Ratio, Sonar, Sigma, Binary Wave, Smoothed ROC, Vertical Horizontal Filter, R-Squared, Random Walk Index, True Range, Intraday Intensity, Volume vs Average, Volume Change, Trade Value, Negative and Positive Volume Index, Time Series Forecast, Weighted Close, the DeMark projected range and a moving-average Rainbow. A `CounterClockChart` plots average price against average volume and names the cycle's phase (`getPhase`, `counterClockPhase`, `counterClockPoints`).

### Patch Changes

- Updated dependencies [e0886bf]
  - @tradecanvas/commons@1.22.0
  - @tradecanvas/core@1.22.0

## 1.21.0

### Minor Changes

- 9e03ead: Four charts for dashboards beside the candle chart: `BarChart` (grouped or stacked, upright or sideways, up and down from zero, coloured by sign), `DonutChart` (or a pie, with a centre caption), `ScatterChart` (bubbles sized by area) and `HistogramChart` (bins by count, width or Sturges' rule, with marker lines). Each follows the pointer with a tooltip, answers clicks with what was under them, describes itself to screen readers (`ariaLabel` in your words), and draws in the dark or light theme. `histogramBins` and `niceScale` are exported. The finance charts' canvases now have an image role and `setLabel`.

  Three more: `CalendarChart` (a value a day in week columns, a calendar year to a band, Monday to Friday with `weekdays: 5`), `MatrixChart` (a coloured value per row and column, half a square matrix with `triangle`, and `correlationMatrix` for Pearson correlations of returns), and `HeatmapChart`'s `grouped` option (a market map by sector, each group under its name and weighted change). `ColorScale` colours can be left out to keep the chart's own.

### Patch Changes

- Updated dependencies [9e03ead]
  - @tradecanvas/commons@1.21.0
  - @tradecanvas/core@1.21.0

## 1.20.0

### Minor Changes

- db15f5e: Exchange rules for Vietnamese markets, checked against the exchanges' rules of May 2025.

  - `MarketConfig.priceSteps`: price steps by price band (HOSE: 10, 50 or 100 dong), with `priceStepAt`, `roundToPriceStep` and `scaleMarketPrices` (presets are in thousands of dong; `scaleMarketPrices(preset, 1000)` reads dong).
  - `computePriceLimits` rounds the ceiling down and the floor up to a valid price, and moves them a step off the reference when they would land on it.
  - Presets: HOSE with its price bands and lots of 100, `MARKET_HOSE_ETF` (10-dong steps), HNX with its post-close session, UPCoM with its own sessions, and `MARKET_VN30F` for VN30 index futures (0.1 a point, ±7%, from 8:45), each with `timeZone: 'Asia/Ho_Chi_Minh'`.
  - `vn30fLastTradingDay` and `vn30fContracts`: the third-Thursday expiry, holidays included, and the four listed contracts.
  - `getCurrentSession(sessions, now, timeZone)` reads the exchange's clock (the time of day only).
  - `chart.getPriceLimits()`; `chart.roundPrice` and `chart.getPriceStep(price?)` follow the market's band; `setPriceLimits` no longer changes the preset it was given.
  - The widget's order ticket keeps prices on the market's step and the order's price within the day's ceiling and floor, starts at one lot, and takes whole lots above one.
  - Looks different: `VN_COLORS` are the price board's (green up, red down) instead of red up and blue down.

### Patch Changes

- Updated dependencies [db15f5e]
  - @tradecanvas/commons@1.20.0
  - @tradecanvas/core@1.20.0

## 1.19.1

### Patch Changes

- db48daa: Package metadata only; no change to the code.
  - @tradecanvas/commons@1.19.1
  - @tradecanvas/core@1.19.1

## 1.19.0

### Minor Changes

- 16baf3a: `chart.requestRender()` draws a frame on request (after a plugin's own setting changed), and an overlay plugin with `enabled: false` stays registered but isn't drawn.

### Patch Changes

- @tradecanvas/commons@1.19.0
- @tradecanvas/core@1.19.0

## 1.18.1

### Patch Changes

- d163d46: On a tick timeframe, and on Renko-like charts, the time axis and the crosshair no longer label the empty space beside the bars with extrapolated times.
- Updated dependencies [d163d46]
  - @tradecanvas/core@1.18.1
  - @tradecanvas/commons@1.18.1

## 1.18.0

### Minor Changes

- a77354c: The drawing settings' Coordinates tab shows and takes prices on the market's grid. New `chart.getPriceStep()`, `overlayScale(context)` for overlay plugins, and the scale functions (`priceToY`, `barIndexToX`, `timeToX` and their inverses) exported from `@tradecanvas/chart`.

### Patch Changes

- @tradecanvas/commons@1.18.0
- @tradecanvas/core@1.18.0

## 1.17.0

### Minor Changes

- 5fc5782: The price scale writes its labels in the symbol's or market's price precision, as the legend and price tags already did, with its ticks on whole price steps (`minTick`). An adapter can send a `symbolInfo` event when it learns the symbol's details after the chart asked `resolveSymbol`; the chart applies them. `PollingAdapter`'s `emitEvent` is protected, for subclasses.

### Patch Changes

- Updated dependencies [5fc5782]
  - @tradecanvas/commons@1.17.0
  - @tradecanvas/core@1.17.0

## 1.16.1

### Patch Changes

- 53ef946: The widget's dialogs keep their tab bar's height (1.16.0 squashed the Settings' tabs under the Style tab's longer list); the tabs wrap on a narrow screen instead of scrolling. On a phone, the indicator settings, drawing settings, order ticket, layouts and name dialogs span the screen like the other sheets instead of stopping at 360px.
  - @tradecanvas/commons@1.16.1
  - @tradecanvas/core@1.16.1

## 1.16.0

### Minor Changes

- 16f3507: The widget's Settings set every style key on the user's layer: the Style tab gives the chart type on view its own colours and widths, and covers the panes, legend, watermark, grid, crosshair, scales, last price, volume, session breaks and high and low lines; a new Trading tab sets the colours of orders, positions, signal markers and trade zones, shown as Auto until one is picked. Undo, Reset and the theme switch cover every key.

### Patch Changes

- @tradecanvas/commons@1.16.0
- @tradecanvas/core@1.16.0

## 1.15.0

### Minor Changes

- ccc6b17: More of the look by key: `trading.buyColor`, `.sellColor`, `.profitColor`, `.lossColor`, `.entryColor` (orders and positions), `markers.longColor`, `.shortColor`, `.neutralColor` (signal markers), `tradeZones.profitColor`, `.lossColor`, `.activeColor` and `drawings.handleColor`: 101 keys in all. The widget's Settings change the grid each way, the crosshair, the scales, the last price's line, the panes' separator and the legend's text, on the user's layer. `widget.addHotkey({ keys, label, onPress })` adds a shortcut of your own (by the letter the keyboard layout types, not while typing or composing text), replacing a widget shortcut on the same keys and listed in the shortcut sheet, which now leaves out the keys that do nothing. The widget's CSS hooks (`--tcw-*`, `data-tcw-part`, `data-tcw-off`, `data-host-button`, `data-host-item`) are stable through 1.x.

### Patch Changes

- Updated dependencies [ccc6b17]
  - @tradecanvas/commons@1.15.0
  - @tradecanvas/core@1.15.0

## 1.14.0

### Minor Changes

- becff24: Replay for apps. During `chart.replayStart()` signal markers and trade zones show as the replay reaches them (a trade drawn open until its exit; `revealMarks: false` shows them all). `startTime` starts at a time, `hideHistory` leaves the bars before the start out until `replayStop()`, and `duration` plays to the end in about that long however many bars: a replay quicker than a bar a frame runs on animation frames, several bars a frame, and a late frame slows it rather than skip ahead. New `replayComplete` event; `replayStep` gives the `total`. The widget's replay reveals them too (`replayRevealMarks: false` shows them all). The React, Vue and Svelte components take `indicators` as `{ id, params, position }` too (`syncIndicators` is exported), open no stream with `data` at mount or `stream={false}`, and follow `features` after mount.

### Patch Changes

- Updated dependencies [becff24]
  - @tradecanvas/commons@1.14.0
  - @tradecanvas/core@1.14.0

## 1.13.0

### Minor Changes

- 23c001e: Style overrides: any part of the chart's look by key, apart from the theme. `chart.applyOverrides({ 'grid.vertical.visible': false, 'series.candlestick.upColor': '#26a69a' })` styles the grid's lines each way, the crosshair, the axes, the panes, the legend, the last price, the volume, the session breaks and the main series as each of the 18 chart types draws it — 89 keys, listed in `CHART_STYLE_KEYS` and checked by TypeScript. Also `setOverrides`, `resetOverrides`, `getOverrides`, `getStyle`, `getStyleValue`, the `overrides` option and the `styleChange` event. Overrides come in two layers: the host's (kept through theme switches, never saved) and the user's (kept with the theme they were made on, saved with `saveState`, snapshot version 3). The widget's Settings write the user's layer. `ChartWidgetGrid.applyOverrides` styles every chart; the React, Vue and Svelte components take an `overrides` prop. Indicators: each plot's dash and visibility (`updateIndicatorStyle(id, { plots })`; a hidden plot stretches no scale), `setIndicatorDefaults(id, style)`, and a pane's own background and separator (`setPaneStyle`), saved with its indicator. The grid and crosshair options (`grid.hLineColor`, `crosshair.vLine.style`…) now work: they are shorthand for their keys. `getTheme()` returns the theme as set. Fixes: the widget's theme toggle brings back the host's own theme instead of a built-in one; the Settings' Reset puts back the current theme's colours instead of the dark theme's; a baseline chart's fills work with `rgb()` colours; a save naming a theme of its own no longer breaks the theme when loaded.
- acd799c: The widget, part by part. 112 feature switches, every one on until turned off and changeable while the widget runs: `features: { 'toolbar.replay': false, hotkeys: false }`, `widget.setFeatures(patch)`, `getFeatures()`, `isFeatureOn(name)` and `ChartWidgetGrid.setFeatures(patch)`. A name without a dot is a whole capability, off wherever it shows (its button, its menu entries, its command, its keys); a dotted name is one place: a toolbar button, a section of drawing tools, a status bar item, a menu entry, a key. The names are listed in `WIDGET_FEATURES`. The older on/off options (`toolbar`, `drawingTools`, `statusBar`, `rangeBar`, `alerts`…) are the same switches; the parts they turned off are now built and hidden, so they can be switched on later. Your own parts: `addToolbarDropdown` (a menu button), `addSidebarButton`, `addStatusBarItem`, `getSlot(name)` (beside the toolbar's controls, under the sidebar's, on the status bar, over the chart), and entries at the end of a drawing's menu (`drawingMenuItems`) and an indicator's (`indicatorMenuItems`). `addToolbarButton` now works with the toolbar switched off: the button shows with it (it used to return `null`). A Customization page in the docs gathers every way to customise.

### Patch Changes

- Updated dependencies [23c001e]
  - @tradecanvas/commons@1.13.0
  - @tradecanvas/core@1.13.0

## 1.12.0

### Minor Changes

- f84f4c5: 16 more indicators (111 in all): Average, Median and Typical Price; Moving Average Channel, Hamming, Double and Triple; Volatility Index; Accumulative Swing Index; Advance/Decline; Majority Rule; Chop Zone; SMI Ergodic; Price Oscillator; Volatility O-H-L-C and Zero Trend Close-to-Close. Correlation Coefficient and Correlation Log (`correlation`, `correlationlog`) read a second symbol, like Compare and Spread, and the widget's compare menu offers them. Pivot Points come in six kinds (`type`: traditional, fibonacci, woodie, classic, camarilla, dm) and are named "Pivot Points". MA Cross takes `type: 'sma-ema'`. ChartWidget speaks 30 languages: Italian, Dutch, Polish, Czech, Slovak, Hungarian, Romanian, Greek, Swedish, Danish, Norwegian Bokmål (also for `no` and `nn`), Estonian, Malay and Persian (right to left) join the 16.
- f914d01: WebGL renderer: a chart whose WebGL context is lost draws with it again once the browser hands it back (`rendererChange` with `reason: 'contextRestored'`). At most 8 charts on a page draw with WebGL at once, as Chrome and Safari drop the oldest context past about 16; a chart past the limit draws with Canvas 2D (`reason: 'limit'`) and takes WebGL as soon as another lets go, and `setMaxWebGLCharts(n)` sets the limit. Checked in Chrome, Firefox and WebKit; Firefox no longer warns about the deprecated `WEBGL_debug_renderer_info`. Baseline, Kagi and point & figure charts draw on the GPU too: baseline and Kagi lines are drawn whole, round where they bend, instead of in pieces with notches at each bend, and an X's two strokes are drawn apart. Point & figure columns are drawn in boxes of the size they were built with (they were drawn in boxes of 1, a smear of specks at prices far from 1).

### Patch Changes

- Updated dependencies [f84f4c5]
- Updated dependencies [f914d01]
  - @tradecanvas/core@1.12.0
  - @tradecanvas/commons@1.12.0

## 1.11.0

### Minor Changes

- 0a3ad0f: WebGL renderer: the depth heatmap, the volume profile and the market profile draw on the GPU, under the bars, with volume under a profile as in Canvas 2D. A market profile showing its stats readout or TPO letters stays with Canvas 2D, as text can't go between the GPU's background and its bars; the extra 2D canvas under the GPU's is now only there for that, a watermark, or what the GPU can't take. A depth heatmap of 240 snapshots by 80 levels pans at 60 fps at a pixel ratio of 2 (25.5 ms a frame with Canvas 2D). Rectangles filled one by one, as heatmap cells are, are recorded straight to the GPU and drawn together. Candles and volume land on the same device pixels with Canvas 2D and WebGL at any scaling: bars exactly on half a device pixel (a round bar step such as 5.1 px at 200%) could land one pixel apart. Volume candles land on whole device pixels as candles do, with a sharp wick in the middle of a body as wide as the bar's volume. `chart.pushDepthSnapshot(book, time)` stamps a heatmap snapshot at `time`, to fill in order books recorded for older bars, oldest first; without `time` it takes the latest bar's, as before.

### Patch Changes

- Updated dependencies [0a3ad0f]
  - @tradecanvas/core@1.11.0
  - @tradecanvas/commons@1.11.0

## 1.10.0

### Minor Changes

- 7924b5a: WebGL renderer: indicators, indicator panes, compare lines and most other chart types (line, area, bars, Heikin-Ashi, hollow candles, Renko, line break, range bars, HLC area, step line, line with markers, equivolume, high-low) draw on the GPU too. Their Canvas 2D drawing is recorded as GPU strokes, fills and rectangles, antialiased at their edges as Canvas 2D is; text goes on the 2D canvas over them. Anything the GPU wouldn't draw the same (images, patterns, rotated or non-rectangular clips, sharp mitered corners, overlapping pieces of one path, shapes other than bands and areas) is left to Canvas 2D, keeping the stacking order: baseline, Kagi and point & figure charts stay on Canvas 2D for now. Custom indicator plugins come along without changes; their `render` may run twice in a frame when part of it falls back. Session break labels now draw over the indicators.

### Patch Changes

- Updated dependencies [7924b5a]
  - @tradecanvas/core@1.10.0
  - @tradecanvas/commons@1.10.0

## 1.9.0

### Minor Changes

- bdab23b: WebGL renderer (preview): `renderer: 'webgl'` (or `'auto'`, WebGL on a hardware GPU only) draws the grid, session shading and break lines, candles and volume with WebGL 2, on a canvas under the 2D scene. `chart.setRenderer(mode)` switches at runtime, `chart.getRenderer()` says what draws, and the `rendererChange` event reports each change and why (`'unsupported'`, `'contextLost'`). Canvas 2D stays the default and takes over wherever WebGL 2 is missing or its context is lost (a failure to load or compile is logged as a warning). The WebGL code loads on first use, as a chunk of its own, and a chart hands its GPU context back when destroyed. Session break labels now draw over the bars instead of under them, inside the plot; `SessionBreaks.renderLines()` draws the lines alone.

### Patch Changes

- 6b396e7: Panning by dragging no longer stops halfway with a "no drop" cursor: quick presses could leave text on the chart selected, and the next press then started the browser's own drag of it. The chart's text can't be selected now, and a native drag that starts on the chart, or while a press on it is held, is cancelled.
- 5588767: Faster when zoomed out: once each bar takes less than a pixel, indicator lines, bands and histograms draw one span per pixel column instead of a stroke through thousands of points. Much the same look for a fraction of the raster work: zoomed out on 200,000 bars with Bollinger Bands, EMA, RSI and MACD, a frame went from about 54 ms to about 21 ms on integrated graphics. Supertrend draws one line per colour instead of one stroke per bar.
- Updated dependencies [6b396e7]
- Updated dependencies [bdab23b]
- Updated dependencies [5588767]
  - @tradecanvas/core@1.9.0
  - @tradecanvas/commons@1.9.0

## 1.8.0

### Minor Changes

- 6fceef2: Sharper, calmer charts.

  - **Sharp at any screen scale**: candles, bars, volume and the drawings' horizontal and vertical lines land on whole device pixels. A one-pixel wick is one sharp pixel at 100%, 125% or 200% scaling; it used to spread over two at half strength.
  - **Volume as a backdrop**: the bars keep to the bottom 15% of the chart (20% before) in the theme's own `volumeUp` / `volumeDown`, which were ignored. A theme that only changes the candle colours (or the widget's settings) gets volume in those colours. `volumeColor(candleColor)` gives the matching shade.
  - **A calmer dark palette**: softer up and down colours and quieter axis labels.
  - **Drawings**:
    - Fibonacci levels each come in their own colour with soft bands between them, and their labels sit above the lines. The drawing's colour goes to its trend line; each level's is set in its levels.
    - Drawing text uses the theme's font, on a halo of the background so it reads over bars.
    - Lines turn corners round.
    - Long/Short labels are tags just outside their zones that never overlap.
  - **Price axis**: indicator value tags step around the last-price, high/low and order tags, and scale labels under any tag are hidden instead of showing half-covered.
  - **Dates**: on an intraday chart a bar at midnight is labelled with its day on the time axis and the crosshair, not with its year as if it were a daily bar. `barsAreDaily(bars)` tells which a series is.
  - **Lines on the pixel**: the crosshair, vertical lines and wicks share one device-pixel column, so a line drawn on a bar runs through its wick.
  - **Widget**: the drawing tools sit in sections with a divider between them: lines; Fibonacci, Gann and cycles; patterns and Elliott waves; forecasting and measuring; shapes, brushes and notes. The tools below are grouped too: modes, undo and redo, clear all.

  Looks different after the update: the dark theme's colours, the volume's height, new Fibonacci drawings' colours and the order of the drawing tool groups change without any change of yours. Set `candleUp` / `candleDown` on the theme to keep the old candle colours.

### Patch Changes

- 133bd38: A position's stop-loss or take-profit priced outside the visible range no longer draws over the time axis or the panes below the chart, and can't be grabbed there by accident (nor can an order line off the plot); an entry scrolled out of view no longer leaves its price tag on the axis. The npm page shows the full README again, with screenshots.
- Updated dependencies [133bd38]
- Updated dependencies [6fceef2]
  - @tradecanvas/core@1.8.0
  - @tradecanvas/commons@1.8.0

## 1.7.0

### Minor Changes

- da9cb37: **Alerts, replay in finer steps, markers and pane scales.**

  - **Alerts** take `AlertOptions` (`addAlert(…, options)`): `target` compares
    with another channel (the price crossing a moving average, one indicator
    line crossing another); `movesUp` / `movesDown` with `percent` and `bars`;
    `onBarClose` looks only at closed bars; `expiresAt` ends it (`expired`, the
    `alertExpired` event). Saved layouts and stored alerts keep them. The
    widget's alerts panel offers all of it. Alerts now also check on a
    connected feed's prices, take the lines they watch at the same moment
    (`AlertManager.checkChannels`), and keep watching the live market during
    a replay (alerts on indicator lines wait for it to end). Alert events say
    what an alert watches (`channel`, `label`, `target`, `drawingId`,
    `percent`, `bars`).
  - **Replay in finer steps**: `replayStart({ steps })` grows the forming bar
    from finer bars; `replaySeekToBar`, `getReplayBarIndex`. ChartWidget's
    replay bar has a Step menu (finer intervals from the feed or the bars
    loaded).
  - **Paper trading in a replay**: `ExecutionAdapter.setMarkPrice?(price,
time)`; the chart feeds it the replayed prices (each step's low, high
    and close, every step a jump passes) and times, and
    `PaperExecutionAdapter` stamps fills with them. It only goes forward
    (after a seek back it waits until the replay is past where it was), and
    goes back to the live price when the replay ends; a mark with no time
    stamps fills now.
  - **Signal markers** react to the pointer: `signalMarkerHover`,
    `signalMarkerClick`, `SignalMarkerManager.markerAt`; ChartWidget shows a
    note by the marker.
  - **Pane scales**: `setPaneScale(id, { log, invert })`, `getPaneScale` (log
    works for volume-like panes too: `paneLogRange`, `getPaneValueRange(…, log)`); kept
    in saved layouts; `chartContextMenu` says which pane (`pane`); ChartWidget's
    pane menu has the switches.

- c063f30: **Drawing toolkit.**

  - **Each tool has its own settings.**
    - A tool's descriptor can list settings (`DrawingDescriptor.options`):
      switches, numbers, choices, text and level lists. A drawing keeps its
      values in `DrawingState.options`; saved layouts and pasted drawings keep
      them, cleaned by `sanitizeDrawingOptions` (at most 48 levels, numbers kept
      within their range).
    - Fibonacci retracement and extension: edit, hide or add levels, show
      prices and percentages, labels left or right, reverse, extend left or
      right, background. Fib channel, speed-resistance fan and time zones edit
      their levels too.
    - Trend lines and parallel channels extend left, right or both; a channel
      can hide its middle line.
    - New `chart.getDrawingOptions(id)`, `setDrawingOptions(id, options)`,
      `getDrawingOptionDefs(type)` and `getDrawingToolDescriptor(type)`;
      `addDrawing` takes `options`.
    - Each tool's starting settings: `setDrawingToolDefaults(type, options)` /
      `getDrawingToolDefaults(type)`.
    - `updateDrawing(id, { style, options, anchors })` changes a drawing in one
      undo step. `beginDrawingEdit(id)` / `endDrawingEdit(id, { cancel })`
      gather a dialog's changes into one undo step, or put the drawing back.
    - New events: `drawingUpdate`, `drawingDoubleClick`, `drawingContextMenu`.
  - **Long/Short position works out the size.** It takes an account size and
    the risk, as a percent of the account or an amount, and shows the
    quantity, the reward:risk ratio and each line's price, distance and P&L.
    The target handle sits on the target line and sets the ratio.
    A plugin can move handles that are not anchors (`DrawingPlugin.moveHandle`).
  - **Alerts on drawings.** `chart.addDrawingAlert(id, { condition, message,
repeating, label })` fires when the price crosses a trend line, ray,
    extended or horizontal line, or a channel's lines, wherever the line is by
    then, as drawn: straight across bars and, on a log scale, in log price.
    `canAddDrawingAlert(id)` tells which drawings take one now
    (`DrawingPlugin.priceAt(state, time, viewport?)`); a trend line that ends
    before the last bar takes none. The alert goes with its drawing, comes
    back with it on undo, and is kept in saved layouts; alerts left without
    their drawing are dropped.
  - **Checked input.** Layouts and templates have every style field checked
    (new `sanitizeDrawingStyle`), group names are capped, and level values and
    money amounts are kept within range.
  - **Order and groups.**
    - `moveDrawing(id, 'front' | 'forward' | 'backward' | 'back')`; undo puts a
      deleted drawing back where it was. Ctrl+] / Ctrl+[ move the selected
      drawing a step, with Shift to the top or bottom.
    - `groupDrawings(ids, name?)`, `ungroupDrawings`, `renameDrawingGroup`,
      `setDrawingGroupVisible`, `setDrawingGroupLocked`, `getDrawingGroups`.
      Clicking one drawing of a group selects the group. Ctrl+G groups the
      selection, Ctrl+Shift+G ungroups it.
    - `removeDrawings(ids)`, `setDrawingsVisible(ids, visible)` and
      `setDrawingsLocked(ids, locked)` change several drawings as one undo
      step; `getSelectedDrawingIds()` lists the selection.
    - Hiding and locking are undoable now, and a hidden drawing leaves the
      selection. New drawings and groups never reuse an id from a loaded
      layout.
  - **Undo, redo and events.** Undo and redo report drawings that come and go
    (`drawingCreate`, `drawingRemove`) and change (`drawingUpdate`), so
    listeners and alerts follow them. `drawingCreate` always carries `id` and
    `type`. Ctrl+Shift+Z redoes, as the hotkey sheet says; it used to undo.
    Drawing shortcuts no longer fire while a dialog or menu has focus.
  - **29 new drawing tools** (69 in all):
    - Notes and marks: Note (a pin with its text), Callout, Flag Mark, Arrow
      Mark (up, down, left, right, with a label) and Icon (star, heart, tick,
      cross, circle, triangles, bolt).
    - Brush and Highlighter, drawn freehand; Path (with an arrow at the end)
      and Polyline, a point per click until a double-click or Enter; Curve and
      Arc through three points.
    - Fib Circles, Fib Spiral, Fib Speed Resistance Arcs, Fib Wedge, Pitchfan
      and Gann Square, each with editable levels.
    - Elliott Impulse, Correction, Triangle, Double Combo and Triple Combo
      waves, with the wave degree's label style (①, (1), 1, i); the Elliott
      Wave tool takes the degree too.
    - Three Drives and Cypher patterns with their ratios; Time Cycles and Sine
      Line.
    - Forecast (green once the price reaches the target, red when its time
      runs out first), Projection (a move carried over from a third point) and
      Bars Pattern (a copy of some bars, as bars, a line or high-low, mirrored
      or flipped).
    - A tool says how it is drawn (`DrawingDescriptor.creation`: 'clicks',
      'freehand' or 'path', with `maxAnchors`); a tool drawn from the bars gets
      them through `DrawingPlugin.setDataGetter`. This also fixes Anchored
      VWAP and Fixed Range Volume Profile, which were never handed the bars
      and drew nothing.
  - **Eraser, zoom area and a strong magnet.** `chart.setEraserMode(true)`:
    each click on a drawing removes it, until Escape or a tool is picked.
    `chart.setZoomAreaMode(true)`: the next drag zooms to the bars in its box.
    Both report `toolModeChange`. `setDrawingMagnetMode('off' | 'weak' |
'strong')`: the strong magnet always snaps to the bar's open, high, low or
    close.
  - **ChartWidget.**
    - Double-clicking a drawing (or its settings button in the object tree)
      opens its settings: Style, the tool's own settings, and Coordinates in
      the chart's time zone. Changes show as you make them; Cancel or Escape
      takes them back. "Save as default" keeps a tool's settings for the next
      drawing; templates keep settings as well as style.
    - Right-clicking a drawing opens its menu: settings, add an alert, order,
      group or ungroup, lock, hide, duplicate and delete. It works from the
      keyboard and stays on screen.
    - The object tree lists each group with its drawings under it, and can
      hide, lock, rename or ungroup it.
    - The sidebar has the new tools in their groups (new Brushes, Cycles and
      Elliott Waves groups), an eraser and a zoom button, and a magnet button
      that goes off, weak, strong. On a short screen the sidebar scrolls and
      its menus open beside it.
    - The alerts panel lists alerts on drawings; the hotkey sheet lists the new
      shortcuts. All of it is in the widget's 14 languages.

- e2516f1: **Panes, indicator templates and undo.**

  - **Move indicators between panes**: `chart.moveIndicatorToPane(id, target)`
    into another indicator's pane, a pane of its own (`'new'`) or the price
    pane (`'price'`); `canMoveIndicatorToPane`. A pane's other indicators stay
    (one takes the pane over) or follow when they read its lines. ChartWidget:
    a ⋯ button on each legend row.
  - **Fold, maximise and reorder panes**: `setPaneCollapsed`, `setMaximizedPane`,
    `movePane`, the `paneChange` event; ChartWidget puts buttons at each pane's
    top right. Saved layouts keep each pane's size, order, fold and maximise
    (`SnapshotIndicator.paneSize`, `paneOrder`, `paneCollapsed`, `paneMaximized`).
  - **Undo for indicators**: adding, removing, editing and moving indicators are
    steps in the drawings' history; an undone indicator comes back under its own
    id; a burst of edits to one indicator is one step; a loaded layout starts a
    fresh history. `UndoableAction` has an `'indicators'` type.
  - **Indicator templates** in ChartWidget (`indicatorTemplates`, on by default),
    built on `chart.getIndicatorSetup()` / `applyIndicatorSetup()`.
  - **Type an interval**: a number typed on the chart opens a field (`5`, `15m`,
    `1h`, `1D`, Enter) — `intervalTyping`, on by default. **Alt+T / H / J / V /
    C / F** pick the trend line, horizontal line and ray, vertical line, cross
    line and Fibonacci retracement.
  - `chart.roundPrice(price)` puts a price on the market's grid (`minTick`);
    ChartWidget's menus and order ticket use it.

- 6b9a936: **Scales, formats and comparisons.**

  - **Price and time formats**: `ChartOptions.priceFormat` (a function, or
    `{ denominator, subDenominator }` fractions: `formatFraction`,
    `fractionTick`, `priceFormatterFor`), `setPriceFormat`,
    `getPriceFormatter`; `timeFormatter` / `setTimeFormatter` (told whether a
    label is a date, a new day, a time or the crosshair's). The format rides
    on `ViewportState.formatPrice` / `priceUnit` to every price label of the
    price scale; indicator panes keep their own numbers. The crosshair pill
    reads in percent on a percent scale.
  - **Chart types**: `'hiLo'`; `ChartTypeOptions` (`chartTypeOptions`,
    `setChartTypeOptions`, `getChartTypeOptions`, `readChartTypeOptions`),
    kept in saved states; Renko's ATR measures the latest bars; `toKagi` takes
    a price reversal. `setMainSeriesVisible`, `setHighLowLines` /
    `highLowLines`, `setBidAsk` (and `RawTick.bid` / `ask` through
    StreamManager's `quote`). ChartWidget offers all 18 types and their
    settings.
  - **Compare**: `compareSymbol` and `spread` indicators on other symbols'
    bars (`SymbolSeriesStore`), `setSymbolSeries`, `getSymbolSeries`,
    `getRequiredSymbols`, the `symbolSeriesRequest` event; compare overlays
    line up by time and count in the auto scale (`CompareRenderer.getPriceRange`);
    `setPaneScale(id, { percent })`. ChartWidget asks how to compare (percent,
    own scale, own pane, spread, ratio) and fetches the bars.
  - **Extended hours**: `setExtendedHours`, `isExtendedHoursVisible`,
    `ChartOptions.extendedHours` (from `SymbolInfo.sessions`).
  - **Export**: `getExportData`, `getExportText`; `exportAllData` /
    `exportVisibleData` take `{ indicators }`; `DataExporter` columns
    (`ExportColumn`), CSV cells safe from formulas.
  - **Replay**: `replayStep` and `replayState` events, `replaySeekToTime`;
    `ChartWidgetGrid` sync `replay`.

- e4fa579: **Trading and workspace.**

  - **Act on orders and positions from the chart.**
    - Order and position lines carry buttons: × cancels an order or closes a
      position, ⇅ reverses a position, × on a stop-loss or take-profit removes
      it (`TradingConfig.lineButtons`).
    - New `positionReverse` intent and `ExecutionAdapter.reversePosition`;
      without it the chart closes and sends a market order the other way.
      `chart.cancelOrderIntent`, `closePositionIntent`, `reversePositionIntent`,
      `modifyPositionIntent` (a `null` stop removes it).
    - **Adapters:** `PositionModifyIntent.stopLoss` / `takeProfit` may now be
      `null`, meaning remove it; a missing field still means keep it. An
      adapter written as `intent.stopLoss ?? position.stopLoss` would keep a
      stop the user removed.
    - Orders take `stopLoss`, `takeProfit` and `timeInForce` (`'gtc'` |
      `'day'`), carried to the position they open. `PaperExecutionAdapter`
      fills stops and targets and reverses.
  - **Fills on the chart**: a mark per fill on its bar (solid opening, hollow
    closing; `TradingConfig.fillMarks`). `FillEvent` has `reason`
    (`order`, `close`, `reverse`, `stopLoss`, `takeProfit`), `pnl` and
    `positionId`; the chart emits `executionFill` and keeps the latest 1000
    (`getFills`, `addFill`, `clearFills`; `getRealisedPnl` sums them all).
  - The buttons on the lines act on release over them; a press that slides off
    does nothing.
  - **Right-click areas and a "+" by the price axis**: `chartContextMenu`
    says which part was clicked (plot, pane, price axis, time axis) with the
    price and time there; `features.priceAxisAddButton` shows a "+" level with
    the crosshair that emits `priceAxisAdd`.
  - **Events**: `ordersChange`, `positionsChange`, and `stateChange` when
    something a saved layout holds may have changed. `setChartType` and
    `setTheme` now schedule an auto-save too.
  - **ChartWidget menus**: the plot offers an alert, a buy and a sell at the
    price (a limit where it would wait, else a stop), an order ticket, a
    horizontal line, reset view and the drawings; the price axis its scale
    switches; the time axis reset view and go to date. `chartMenuItems` adds
    the host's own entries.
  - **Order ticket and account panel** (`accountPanel`, on with trading):
    positions with their P&L, working orders and fills with close, reverse and
    cancel; a ticket with side, type, quantity, price, stop-loss, take-profit
    and time in force, checked as it is filled in, with the reward:risk.
  - **Named layouts** (`layouts`, on by default): save the chart under a name,
    open, rename and delete, auto-save the one open, Ctrl/Cmd+S. Storage is
    pluggable (`LayoutStorage`: `localStorageLayouts`, `memoryLayouts`, or the
    host's server); `LayoutSession` runs it. `widget.getLayoutContent()` /
    `applyLayoutContent()` give the content alone.
  - **ChartWidgetGrid**: up to six chart widgets side by side with a bar to pick
    the arrangement, link symbol, interval, crosshair, time and drawings, and
    save the whole grid as a named layout. `adapter: () => …` gives each chart
    its own feed, `onChartAdd` sees each chart made, and charts the grid shrinks
    from come back as they were.
  - **`ChartGrid.connectAll`** takes a function that makes an adapter per chart:
    an adapter keeps one stream, so one adapter object shared by every chart
    sent each of them the last symbol's bars.
  - Layouts record their `kind` (`'chart'` or `'grid'`), so both can share one
    storage; saving, opening and auto-saving run one at a time.
  - `widget.toggleAccountPanel()`, `getSymbol()`, `getTimeframe()`.
  - **`widget.addToolbarButton()`** for the host's own toolbar buttons (icon or
    element, text, a switch).
  - With several widgets on a page, Ctrl/Cmd+K and +P go to the one used last.

- b92e2fc: **A built-in UI system for the widget.**

  - `ChartWidgetOptions.ui`, `ChartWidget.setUI` / `getUI` and
    `ChartWidgetGrid.setUI`: the widget's look as tokens — a corner scale and
    each kind of part's corners, sizes and density, type, borders and
    separators, shadows, frosted surfaces, how a chosen button shows (`tint`,
    `solid`, `underline`), a docked or floating toolbar and drawing sidebar,
    and plain or segmented interval buttons. Three presets: `studio` (the
    default), `terminal` and `capsule`; a theme of yours lays over one.
    `resolveWidgetUI`, `widgetUIVariables`, `applyWidgetUI` and
    `WIDGET_UI_PRESETS` are exported with their types.
  - The stylesheet reads the look's CSS variables everywhere (new:
    `--tcw-control-radius`, `--tcw-menu-radius`, `--tcw-dialog-radius`,
    `--tcw-toolbar-h`, `--tcw-control-h`, `--tcw-font`, `--tcw-font-size`,
    `--tcw-weight`, `--tcw-sep-w`, `--tcw-menu-shadow`, … ), with Studio's
    values as its defaults; the existing variables stay. Without `ui` they
    are left to the stylesheet, so host CSS can still set them.
  - The chart's tags take a shape: `Theme.shape.tagRadius`,
    `ChartOptions.shapes`, `chart.setShapes` / `getShapes`, and `fillTag` in
    core. Price tags, axis pills, the crosshair's pills, order, position and
    bracket tags and period-level tags are square, rounded or pills. A shape
    in `chartOptions.shapes` stays until `setUI` is called.
  - `ChartWidgetGrid.getUI`. Panels sit below the toolbar and beside the
    drawing tools as the look sizes them; on phones the look keeps 40 px tap
    targets.
  - The widget's stylesheet now goes first in `<head>`, so the page's own CSS
    wins a tie of specificity.
  - Dropdowns grow to fit their labels instead of wrapping them.

  **The default look changes.** Studio is the new default, so an existing
  widget looks different without any change of yours: corners 5/7/11/16 px
  (were 4/6/10/14), a 46 px toolbar and 48 px drawing tools (were 44 and 40),
  30 px controls (were 32), interval buttons in a segmented track, no rules
  between toolbar groups, small labels as written (were capitals), dialog tabs
  as chips, the replay bar, toasts and badges rounded rather than pills, and
  price tags on the chart rounded 4 px. `ui: 'terminal'` is the closest to a
  square, ruled look; any token can be set with `setUI` or in CSS.

- 6d844ad: **Workspace, markets and access.**

  - **Quotes**: `Quote`, `QuoteSource`, `readQuote`; `DataAdapter.subscribeQuotes`
    (BinanceAdapter: a 24 h snapshot, then the mini-ticker stream; MockAdapter
    made-up quotes).
  - **Watchlists**: `watchlist` takes `{ lists, activeList, persist, storageKey,
quotes, onChange }`; lists to switch, create, rename and delete; symbols
    added from the symbol search, removed and reordered (drag, Alt+↑/↓).
    `getWatchlists`, `setWatchlists`, `setActiveWatchlist`, `addToWatchlist`,
    `removeFromWatchlist`, `setQuotes`, `getQuote`; `readWatchlists`.
  - **Symbol info**: a panel with price and move, the market's status, the
    day's numbers, hours and news (`symbolInfo`, `news`, `toggleSymbolInfo`);
    `marketStatus`, `SymbolSession.days`, `NewsItem`, `readNews`,
    `DataAdapter.fetchNews`. The status bar shows the market's status.
  - **Undo**: `Chart.recordUndo` for changes of your own; the widget's settings
    and chart type are undone with drawings and indicators.
  - **Events**: `chartTypeChange`, `symbolChange`, `timeframeChange`,
    `historyChange`, `drawingSelect`; `Chart.selectDrawing`, `Chart.scrollBars`.
  - **Navigation** buttons over the chart (`navigation`).
  - **Accessibility**: charts are announced with a summary, the view after a
    key moves it, and the bars one at a time (comma and period);
    `ChartOptions.a11y`.
  - **Right to left**: `dir` (auto for Arabic, Hebrew, Persian, Urdu); logical
    CSS; Arabic and Hebrew widget strings (16 languages).
  - **Tick charts**: `'100T'` timeframes from a feed's trades (`Trade`,
    `DataAdapter.fetchTrades` / `subscribeTrades`, `tickBarCount`,
    `TickBarBuilder`, `TickBarAdapter`, `withTickBars`); Binance aggregate
    trades.
  - **Stream bars land by their time**: a bar again replaces the last one, a
    later one is added, an older one is left out — so a closed bar keeps its
    final values (it used to keep the ones before its last update).
  - **Indicators**: SMI, Relative Volatility Index, Trend Strength Index,
    Linear Regression Slope, Standard Error, Standard Error Bands, GMMA, MA
    Ribbon, Average Day Range, Net Volume (95 in all).

### Patch Changes

- Updated dependencies [da9cb37]
- Updated dependencies [c063f30]
- Updated dependencies [e2516f1]
- Updated dependencies [6b9a936]
- Updated dependencies [e4fa579]
- Updated dependencies [b92e2fc]
- Updated dependencies [6d844ad]
  - @tradecanvas/commons@1.7.0
  - @tradecanvas/core@1.7.0

## 1.6.0

### Minor Changes

- f7a5202: **Data and time.**

  - **Zoom out until every loaded bar fits.** Below the old 2px bar + 2px gap
    floor the slot keeps shrinking, bar and gap together, down to
    `MIN_BAR_UNIT` (0.25px), as long as the loaded bars do not fit yet. A short
    series still stops at the old floor. Below a pixel per bar, candles, OHLC
    bars, volume candles and volume draw one column per pixel
    (`forEachPixelColumn`, `renderDenseBars`). The 1Y, 5Y and All presets are no
    longer capped at about 200 bars.
  - **Older bars load as you scroll back.** - New optional `DataAdapter.fetchHistoryBefore(symbol, timeframe, before,
limit)`. Binance, Bybit and Mock implement it; `WebSocketAdapter` and
    `PollingAdapter` take it as an option. - A connected chart loads a page (`StreamConfig.historyPageSize`, default 500) when less than a screen of bars is left of the view. - It runs one request at a time and keeps the same bars on screen. - It stops at the start of the history. - After a failed request it waits 5 s before asking again, doubling each
    time; after 5 failures in a row only `loadMore()` retries. - Chart types that reshape the bars (Renko, Kagi…) only page on
    `loadMore()`. - A loader set with `setHistoryLoader` wins over the stream's. - A reconnect keeps the paged-in bars and the view when its bars reach
    back over them. After a longer outage the chart starts over instead of
    joining the two across a gap; a host's `setData` also ends the merging. - New `chart.prependBars()`, `setHistoryLoader()`, `loadMoreHistory()`,
    `hasMoreHistory()`, `isLoadingHistory()` and the `historyLoad` event. - ChartWidget shows a small pill while older bars load (`historyPageSize`
    widget option).
  - **Any interval.**
    - `TimeFrame` accepts any whole count of a unit (`'7m'`, `'90m'`, `'2d'`,
      `'5w'`) besides the listed ones; `parseTimeframe` and `isTimeFrame` check a
      string. `timeframeToMs` and `timeframeBucketStart` handle them all.
    - New optional `DataAdapter.supportedTimeframes`. Binance, Bybit, Kraken and
      Coinbase list theirs; `WebSocketAdapter` and `PollingAdapter` take them as
      an option.
    - The stream builds a timeframe the feed lacks from the coarsest one it has
      that divides it (7m from 1m, 90m from 30m, a quarter from months). This
      covers history (paging back when one request holds too few bars), live
      bars and older pages: `ResamplingAdapter`, `withResampling`,
      `resampleBars`, `pickBaseTimeframe`.
    - Before, Binance quietly sent 15m bars for intervals it lacks (45m, 2d, 3M…).
    - A timeframe the feed cannot build (30s from minutes, or more than 1440 of
      its bars per bar) is refused: `connect` and `setTimeframe` throw a
      RangeError, and the widget rejects it in the menu. New `servesTimeframe`.
    - One history call makes at most 10 requests to the feed, and stops when the
      adapter disconnects.
    - Live bars of a built timeframe hold up when a feed never flags a bar
      closed or repeats a frame. The forming bar starts from the bars history
      served, so a reconnect no longer leaves a partial candle.
    - **Type change.** `TimeFrame` now also accepts any `` `${number}${unit}` ``.
      Code that switches exhaustively over `TimeFrame`, or reads a
      `Record<TimeFrame, X>` as if every key were present, should use
      `KnownTimeFrame` or a fallback.
    - ChartWidget: the timeframe menu takes a typed interval (`7`, `90`, `2h`,
      `3D`, `1W`, `2M`). It is added, pinned, remembered and removable with an
      ×; `customTimeframes: false` hides the field. New `parseTimeframeInput`.
  - **Time zones with daylight saving time.**
    - New `chart.setTimezone(tz)` / `getTimezone()` and `ChartOptions.timeZone`.
      `tz` is an IANA zone (`'America/New_York'`), a fixed offset in minutes,
      or null for the browser's zone. An unknown zone throws a RangeError.
      `setTimezoneOffset` still works.
    - The zone applies to the time axis and its `UTC-4` tag, the crosshair pill,
      the tooltip, day/week/month breaks, the range presets and go-to-date.
      Before, day breaks always followed the browser's zone.
    - Session hours take `timeZone`, so NYSE's 09:30–16:00 holds through
      daylight-saving changes. `DEFAULT_SESSION_HOURS` now uses
      `'America/New_York'`, and `SessionHoursConfig.tzOffsetMinutes` is
      optional. A `tzOffsetMinutes` given without `timeZone` replaces a zone set
      before (new `mergeSessionHours`).
    - The Alt-click pinned tooltip shows the time in the chart's zone too.
    - Zone offsets are cached per week, so a zone costs about what the browser's
      own zone does, and UTC costs nothing. A bar whose time is not a finite
      number is dropped.
    - New commons helpers: `TimeZoneSetting`, `isValidTimeZone`,
      `zoneOffsetMinutes`, `offsetAt`, `wallToUtc`, `zonedDateFormatter`.
      `timeParts` and `tzLabel` accept a zone.
    - ChartWidget's timezone setting lists 28 zones by city, each with the offset
      in force (older fixed-offset settings still apply).
    - YTD now starts on the bar at 1 January 00:00 instead of the one after it.
  - **A left price scale.**
    - `addIndicator(id, params, position, { scale: 'left' })` or
      `chart.setIndicatorScale(id, 'left')` put an overlay on a scale of its own
      on the left, fit to its values over the visible bars. A volume-like line
      over price no longer squashes the candles.
    - The scale shows by itself while an overlay is on it.
      `setLeftPriceScaleVisible(true)` (or `ChartOptions.leftPriceScale`)
      shows it anyway, mirroring the price scale.
    - New `isLeftPriceScaleShown()`, `getLeftPriceRange()` and
      `getIndicatorScale()`; `indicatorChange` reports `'scale'`.
    - The scale is kept in saved layouts. Its overlays get value tags on it.
    - Its strip never starts a drawing or a pan. While it mirrors the price
      scale, dragging it scales prices and a double-click resets them.
    - ChartWidget: a "Left price scale" switch in the settings, and a price
      scale choice in an overlay's Style tab.
  - **Symbol search and symbol info.**
    - New optional `DataAdapter.searchSymbols(query, { limit, signal })` and
      `resolveSymbol(symbol)` that return `SymbolInfo`: description, exchange,
      type, price precision and step, exchange time zone, trading sessions and
      currency.
    - Binance implements both. Its symbol list loads once, on the first search,
      and loads again after a failure. Mock (a `symbols` option) and the
      WebSocket/Polling adapters (options) implement them too.
    - A connected chart asks `resolveSymbol` about its symbol and drops a late
      answer about a symbol it left. A failed lookup is logged with
      `console.warn` and is not a feed error; no answer keeps what the host set.
    - New `chart.setSymbolInfo` / `getSymbolInfo` and the `symbolInfoChange`
      event. The symbol's precision applies unless `setMarket` set one, and its
      sessions feed the session shading. A symbol without sessions goes back to
      the host's hours, and `setSessionShadingConfig` wins until the next
      symbol brings its own.
    - `setTimezone('exchange')` (`EXCHANGE_TIMEZONE`) follows the symbol's zone;
      `getEffectiveTimezone()` returns the resolved zone.
    - ChartWidget's symbol search asks the feed (or a `searchSymbols` option) as
      you type. It debounces, cancels a superseded query, and shows names and
      exchanges.
    - The symbol button shows the name; the settings offer the exchange's zone.
    - New `rankSymbols` and `stepDecimals`.
  - **ChartWidget in 14 languages.**
    - Languages: English, Vietnamese, Simplified and Traditional Chinese,
      Japanese, Korean, Spanish, Portuguese, French, German, Russian, Turkish,
      Indonesian and Thai.
    - Every string the widget shows now goes through its translations: settings,
      drawing tools and their groups, alerts, the object tree, the data window,
      the depth ladder, the symbol search, the command palette, the hotkey sheet,
      the replay bar and toasts. Several of these were English in Vietnamese
      too.
    - The new entry `@tradecanvas/chart/widget/locales` holds the translations,
      so a page loads only what it imports: pass one as `messages`, or call
      `registerWidgetLocales()`. English and Vietnamese stay built in.
    - A locale falls back to its language (`ja-JP` → `ja`); Chinese regions fall
      back to their script (`zh-TW` → `zh-Hant`).
    - New `registerWidgetLocale`, `findWidgetLocale`, `WIDGET_LANGUAGES`, and the
      `MessageKey` / `WidgetMessages` types.
    - The settings offer number formats for these languages.
  - The widget's replay bar sits above the time axis.
  - Pinch-zoom follows the fingers (new `ZoomHandler.onPinch`): spreading them
    twice as far apart doubles the bar width. It used to move about a twentieth
    of that. The chart's surface gets `touch-action: none` while attached.
  - Dragging inside an indicator pane pans the chart. It used to zoom time as if
    the time axis had been dragged (the time strip started at the bottom of the
    price pane, not below the panes). The axis strip beside a pane takes no
    drawing or pan.

### Patch Changes

- Updated dependencies [f7a5202]
  - @tradecanvas/commons@1.6.0
  - @tradecanvas/core@1.6.0

## 1.5.0

### Minor Changes

- ad695c2: **Indicators in depth.**

  - **One scale per pane.** A pane's lines, levels, axis labels and crosshair now
    share one value scale. Before, most pane indicators drew on a scale of their
    own, so the axis and crosshair could disagree with the lines (RSI's 30 line
    read as 38). The price scale no longer stretches to fit fields that are not
    drawn, such as PSAR's trend flag or Session VWAP's session key.
  - **Declared plots.** Indicator descriptors can declare what they draw
    (`plots`: field, title, colour, line/histogram/dots/step, up/down tone), their
    pane `scale`, default `levels` and how `inputs` are edited. All built-ins do,
    and a contract test checks every one. `IndicatorBase.render` draws the
    declared plots, so a custom indicator needs no rendering code.
  - **Sources.** 38 indicators that read the close take a `source`: a price
    (`close`, `open`, `high`, `low`, `hl2`, `hlc3`, `ohlc4`, `hlcc4`) or another
    indicator's line (`indicatorSource(instanceId, key)`). An indicator on a pane
    indicator (an SMA of RSI) is drawn in its pane, recomputed when it changes
    and removed with it.
  - **Shared panes**: `addIndicator(id, params, position, { pane })`;
    `getIndicatorPanes()` lists each pane's `instanceIds`.
  - **Levels** are drawn by the chart and editable per instance:
    `getIndicatorLevels`, `setIndicatorLevels`. They are kept in saved layouts,
    along with sources and shared panes.
  - **Value tags.** Each line's latest value is tagged on its axis in its colour
    (`features.indicatorValueLabels`, `setIndicatorValueLabelsVisible`).
  - **15 new indicators** (85 in all): DEMA, SMMA, ALMA, KAMA, LSMA, McGinley
    Dynamic, MA Cross, Williams Fractals, Chande Kroll Stop, Bollinger %B,
    Bollinger BandWidth, Momentum, Historical Volatility, Volume Oscillator, Ulcer
    Index.
  - **New `indicatorChange` event** (`visible`, `style`, `levels`, `params`,
    `pane`); the widget's legend and object tree follow it.
  - **`ChartOptions.chartType` is optional** and defaults to `'candlestick'`.
  - **Widget changes.**
    - The indicator settings dialog has Inputs (with sources), Style (a colour
      per line, line width) and Levels tabs.
    - The legend colours every value as its line and uses short names.
    - Pane rows no longer cover the divider's grab zone.
    - New lines take a colour that no line in their pane already has.
    - The OHLC legend and bar-countdown toggles in Settings now take effect.
  - **Fixes.** Volume Profile is drawn over the price pane; it never showed as a
    pane. AC uses the style's up and down colours.
  - **Exports.** `PRICE_SOURCES`, `sourcePrice`, `indicatorSource`,
    `parseIndicatorSource` and the plot, scale and input types are exported from
    `@tradecanvas/chart`.
  - **Faster live updates.** The new indicators and indicators read from another
    indicator's line follow live ticks incrementally.
  - **Behaviour changes to note.**
    - Value tags are on by default; turn them off with
      `features.indicatorValueLabels: false`.
    - Built-in pane indicators draw with the viewport's value scale
      (`viewport.priceRange`) and no longer fit their own. Code that calls a
      plugin's `render` directly must pass the pane's viewport with its range
      (`getPaneValueRange`).
    - `new Chart(container, options)` keeps a copy of `options`; changing that
      object afterwards does not affect the chart.
    - A source that would make an indicator read from itself is ignored.

### Patch Changes

- Updated dependencies [ad695c2]
  - @tradecanvas/commons@1.5.0
  - @tradecanvas/core@1.5.0

## 1.4.0

### Minor Changes

- 173787a: **The TradeCanvas icon set, and quicker tooltips.**

  - **Every drawing tool has its own icon** (40, where they used to share about
    ten): filled dots mark the points you click to draw. They show in the
    sidebar, the tool menus (now icon + name) and the pinned strip; a group's
    button shows, and picks, the tool last used in it.
  - **Chart types have icons** in the chart-type menu and on its button.
  - **Interface icons redrawn** on the same grid: 24 px, 1.75 px strokes with
    round caps — same names, so `createIcon(name)` keeps working.
  - **New exports** from `@tradecanvas/chart/widget`: `createIcon`,
    `createToolIcon`, `createChartTypeIcon`, `iconSvg` and the icon maps
    (`UI_ICONS`, `DRAWING_TOOL_ICONS`, `CHART_TYPE_ICONS`), to use the set in
    your own UI.
  - **Tooltips** on the widget's controls replace the browser's: the first after
    300 ms, the next at once while you move along a toolbar, sliding in beside
    the control, and gone when you click, press a key, or the control goes away.
    Keyboard focus shows them too. A control's `title` is lifted only while the
    pointer is on it (so the browser's tooltip can't double up) and put back
    when it leaves.

- 0149807: **Layouts that come back whole, ranges and dates, scale options, faster drawing.**

  - **Saved layouts restore indicators and alerts.** `saveState` / `loadState`
    (and `downloadState`, `setAutoSave`) now keep every indicator's inputs, pane,
    colours and visibility, and alerts keep their channel, repeat and label —
    alerts on indicator lines follow the indicator to its new id. Indicator
    changes trigger the auto-save. Snapshots are version 2; loading a version-1
    save (or one without an indicator list) leaves the chart's current
    indicators alone. An indicator the chart cannot add — say, from a plugin not
    registered yet — is skipped with a warning and kept in the layout when it is
    saved again; one-shot alerts that already fired stay fired.
  - **Several instances of one indicator in ChartWidget**: picking EMA twice
    gives two EMAs, each with its own chip ("EMA 20", "EMA 50"); the chips
    follow indicators added or removed through the chart API too.
  - **ChartGrid links the crosshair by time**, so charts on different symbols or
    timeframes show a vertical line on the matching bar, and it clears when the
    pointer leaves. Cells added by `setLayout` are linked too. New
    `chart.setCrosshairTime(time | null)` and a `crosshairLeave` event;
    `setCrosshairPosition(null)` now clears the crosshair.
  - **Feature flags that did nothing now apply**: `drawingMagnet`,
    `barCountdown`, `compareSymbols`, `dataExport`, `logScale` and `timeframes`
    (a whitelist for `setTimeframe`; `chart.isTimeframeAllowed`).
    ChartWidget leaves out the controls of switched-off features.
  - **Timeframe favourites in ChartWidget**: the toolbar shows pinned timeframes
    (plus the current one); a menu lists them all with a star to pin or unpin,
    remembered across visits. `features.defaultTimeframeFavorites` sets the
    starting set; the menu offers 1m–1M unless `timeframes` narrows it.
  - **Ranges and dates**: `chart.setVisibleRangePreset('1D' | '5D' | '1M' | '3M'
| '6M' | 'YTD' | '1Y' | '5Y' | 'All')` and `chart.goToTime(time)`. ChartWidget
    shows the presets under the chart with a "go to date" button (Alt+G);
    `rangeBar: false` hides them.
  - **Inverted price scale**: `chart.setInvertScale(true)`, in the widget's
    settings or Alt+I. Everything on the price pane follows it — candles, lines,
    axis, grid, profiles, drawings, alerts, orders; indicator panes stay upright.
    Indicator panes no longer pick up the log scale either.
  - **Log scale fix**: candles, bars, lines, areas, the price axis and grid were
    still drawn on a linear scale with the log scale on, while drawings and
    indicators used the log one. They now share one mapping.
  - **Drawing**: stay-in-drawing mode keeps the tool after each drawing
    (`chart.setStayInDrawingMode`, a sidebar toggle in the widget; Esc ends it),
    and Ctrl/⌘+C / Ctrl/⌘+V copy and paste the selected drawings, also into
    another chart on the page (`chart.copyDrawings()` / `chart.pasteDrawings()`).
    New `drawingToolChange` event. With several charts on a page, drawing
    shortcuts (copy/paste, undo/redo, delete) act on the chart used last, and
    never while typing in a text field; undo/redo keeps a picked tool ready.
  - **Fullscreen button** in the widget toolbar (`fullscreen: false` hides it).
  - **Widget dialogs** (settings, symbol search, command palette, shortcuts) now
    carry the widget's theme — the settings panel had lost its background — and
    open inside the widget while it is fullscreen.

- debf905: **Indicators listed on the chart, not in the toolbar.**

  - ChartWidget shows each indicator on the chart: price-pane ones stacked under
    the OHLCV legend, pane ones (RSI, MACD…) at the top of their pane. A row
    reads "EMA 50 135.29": the value at the hovered bar, also over a pane (the
    latest one off the chart, and always on Renko, Kagi, point & figure, line
    break and range bars), in the colour its line is drawn in there (several
    lines share a neutral colour). On hover or focus it offers show/hide,
    settings and remove; clicking the name opens the settings. Values follow
    live ticks and replay. A stack of two or more can be collapsed; it opens
    again when an indicator joins it. The toolbar keeps only the Indicators
    button with its count, so it no longer overflows. `indicatorLegend: false`
    turns the list off.
  - Breaking for custom CSS: the toolbar chip classes `.tcw-indicator-chips`,
    `.tcw-indicator-chip` and `.tcw-chip-remove` are gone; the rows use
    `.tcw-ind-legend*`.
  - Each further instance of an indicator takes a palette colour no other
    instance of it uses, so a second EMA no longer looks like the first.
  - `crosshairMove` now also fires over indicator panes above and below the
    price pane (with the bar under the pointer); the crosshair and the OHLC
    tooltip stay on the price pane. Mouse moves and taps on HTML controls
    inside the chart no longer move the crosshair.
  - New Chart API for labels of your own: `getLegendBottom()`,
    `getIndicatorPanes()`, `getIndicatorStyle(id)`, `formatPrice(price)`,
    `isTimeAligned()`, `setPaneTitlesVisible(false)` (the pane's own name and
    hovered values), and the `paneResize` and `indicatorUpdate` events.

- 378e945: **Bar replay reworked.**

  - **Live data stays out of the replay.** While a replay runs, stream ticks and
    `appendBar` / `appendBars` / `updateLastBar` / `updateLastBarFromTick` /
    `setCurrentPrice` calls are kept aside instead of landing in the replayed
    slice (orders and price alerts keep tracking the live price). The price
    line and its tag show the replayed close, auto-scale is switched on when the
    replay starts so every step refits, and `replayStop()` now brings back the
    live series with everything that arrived meanwhile (it used to leave the
    replayed slice). `setData()` ends the replay; `connect()` first returns to
    the live series. New `chart.isReplayActive()` and `chart.getPlotRect()`.
  - **The replay ends on its last bar**, paused, instead of jumping back to the
    first bar; `getReplayProgress().current` is the bar on screen (`percent`
    counts it), so stepping
    moves exactly one bar. Calling play while playing no longer starts a second
    clock. New `ReplayConfig.paused`: show the start bar at once and wait.
  - **ChartWidget**: opening replay asks for a start bar — the bars right of the
    pointer are shaded and a click cuts the chart there, paused; "Random bar"
    picks one, Play starts 100 bars back. The bar shows speeds in bars per
    second (1–50), "Back to realtime" (highlighted at the end), Shift+← / Shift+→
    step one bar and Escape cancels picking a start bar; the bar closes itself if a symbol or
    timeframe switch ends the session. New `widget.replayFrom(index, play?)`.
    English and Vietnamese labels.

### Patch Changes

- 75a9d23: **ChartWidget polish.**

  - **Drawing tool menus no longer close on the way to them.** The gap between
    a sidebar button and its menu now counts as part of the menu, and a menu
    waits a moment before closing, so a diagonal move to an item doesn't lose it.
  - **The loader never shows "Loading chart…"** and keeps moving with reduced
    motion: the candles glow in turn (opacity only, nothing slides). Page-wide
    reduced-motion resets that zero animation delays no longer flatten it.

- 7d0a743: - **Crosshair tooltip date follows the chart locale**: the month name is formatted with the chart's number locale (e.g. `vi-VN` shows "1 thg 10 · 05:00" instead of "Oct 1 · 05:00"), the same locale the session-break labels use. `formatTooltipTime` takes the locale as an optional fourth argument; an unknown locale tag falls back to English.
  - **No seconds on minute-or-longer bars with second timestamps**: the bar spacing passed to the tooltip was in the series' own unit, so a 1h series with timestamps in seconds looked like sub-minute bars and showed `05:00:00`. New `barTimeStepMs()` reports the spacing in milliseconds for either unit.
  - **Time axis**: the last tick label no longer draws over the timezone tag at the bottom-right (they read as "UTC10/2"); a label that would reach the tag is left out, as on the price axis.
- Updated dependencies [0149807]
- Updated dependencies [debf905]
- Updated dependencies [378e945]
- Updated dependencies [7d0a743]
  - @tradecanvas/commons@1.4.0
  - @tradecanvas/core@1.4.0

## 1.3.0

### Minor Changes

- 03c0581: Drag/pan audit — the chart no longer feels stuck while dragging — plus free
  panning into the future, context cursors, Ctrl/⌘-drag multi-selection and a
  lighter two-canvas renderer.

  **Why dragging felt stuck (fixed):**

  - **Pressing on a drawing swallowed the drag.** The first press on an
    unselected drawing only selected it — the chart neither panned nor moved
    the drawing until a second drag. Now the press that selects a drawing also
    grabs it; a locked drawing is selected and the press pans the chart.
    Clicks that only select (or wobble a pixel or two) no longer move the
    drawing or add an undo step.
  - **A sloppy horizontal drag switched auto-scale off.** 6 px of net vertical
    drift was enough, after which the price scale stopped following the bars
    and wobbled with the hand. Vertical panning now needs a deliberate move
    (more than 24 px, and at least half the horizontal travel); with auto-scale
    already off the price scale still pans freely.
  - **Leaving the chart ended the drag.** Moving past the edge (a fast flick,
    over the toolbar or a side panel) dropped the gesture, and coming back did
    nothing. Drags are now followed on the document until the button is
    released — also for drawings, axis scaling, pane resizing and trading
    lines — and a release outside the window is detected. Price-based drags
    (order / SL / TP lines, alerts, brackets) are pinned to the plot's edge
    instead of taking an off-scale price; page text is no longer selected.
  - **Momentum fired after the pointer had stopped.** Release velocity came from
    the last sample alone, so holding still and letting go flung the chart.
    It is now measured over the last 100 ms, ignored if the pointer rested
    before release, capped, and stopped by any new gesture.
  - **The newest bar was a wall** — see free panning.
  - Right-button presses no longer start a pan under the context menu, and
    presses on HTML controls inside the chart (e.g. the replay scrubber) no
    longer start chart gestures.

  **Free panning.** Drag past the newest bar into empty future space, or past
  the oldest bar, until `panLimits.minVisibleBars` (3) bars remain. The time
  axis and grid continue into the future, the crosshair shows future times, and
  drawings can be placed there — magnet included (times beyond the data are
  extrapolated: `barTimeStep`, `barIndexToTime`; `timestampToBarIndex` and
  `xToTime` no longer clamp to the data). A new bar only scrolls the view when
  it rests at the end; zooming at the live edge keeps the newest bar pinned;
  `fitContent()` rests at the live edge with the usual right margin. New
  `ChartOptions.freePan` (default `true`; `false` restores the old clamp),
  `ChartOptions.panLimits`, `chart.setPanLimits()`, `Viewport.zoomToBarRange()`.
  `setVisibleRange()` now puts the requested range edge to edge (it used to
  only change the bar width around the centre). Trade zones and signal markers
  in the forming bar or beyond are no longer culled.

  **Cursors.** Crosshair over the chart (default cursor when the crosshair is
  hidden), a grabbing hand while panning or moving a drawing, a hand over
  drawings, a move cursor over the selected drawing's handles, resize arrows
  over axes, pane dividers, alert/order/SL/TP lines.

  **Multi-selection.** Ctrl/⌘-drag draws a selection box and selects every
  drawing with an anchor inside it; Ctrl/⌘-click adds or removes one. Dragging
  any selected drawing moves the whole group, Delete removes it, restyling
  applies to all of them — each as a single undo step (new `drawingBatch`
  undo action). `DrawingManager.getSelectedDrawingIds()`, `selectInRect()`,
  `toggleSelectionAt()`.

  **Right-click order menu is now off by default** (`ChartWidget` and `Chart`).
  Opt in with `features.tradingContextMenu: true`.

  **Two canvases instead of four.** The chart used to stack four full-size
  canvases (background, series, overlay, UI); moving the mouse repainted two of
  them, including every drawing, order line and axis. It now paints a scene
  canvas (grid, series, indicators, panes, chart objects, axes) and a thin top
  canvas for what follows the pointer (crosshair and its axis pills, legend,
  bar countdown, measure ruler, selection box). A hover repaints only the top
  canvas, and the browser composites two surfaces instead of four — less GPU
  memory and work, most noticeable on large high-DPI screens. New
  `LayerType.Hover` for `requestRender()`; every other `LayerType` repaints the
  scene, and `LayerManager.getLayer()` returns the scene canvas for every type
  but `Hover`. Overlay plugins behave as before: `main` draws with the series,
  `overlay` and `ui` above the crosshair, repainting as the pointer moves. The
  measure ruler's box stays inside the plot (its info pill may overhang). Also
  fixed: after the page or a scrolling container scrolled, the crosshair
  followed the pointer at an offset until the next click.

  **Price axis:** the tick label the last-price tag would cover is hidden instead
  of showing half-hidden behind it. Anchored VWAP drawings cache their series, so
  hovering over the chart no longer recomputes it on every mouse move.

- a8b6e4f: **TradeCanvas look by default.** `DARK_THEME` and `LIGHT_THEME` use the
  TradeCanvas palette: an ink ground with mint/coral candles and an amber
  series line in dark, crisp white with deeper greens/reds and a deep amber
  line in light. Indicators, orders, signal markers, drawing tools and the
  `ChartWidget` chrome (accent, surfaces, focus ring, settings defaults) follow
  the same palette. Auto-coloured indicators cycle through `TC_SERIES_COLORS`;
  comparison lines no longer start with an orange that blended into the amber
  main line; armed price alerts are blue and triggered ones amber (they were
  gold vs orange). The palette is exported as `TC_PALETTE` for building
  matching custom themes. Tests keep every theme-neutral colour at 3:1 on both
  the dark and the light background, and the widget's accent, green, red and
  muted text at 4.5:1. Charts that pass their own `Theme` are unaffected.

  **Gauge redesign.** `GaugeChart` now draws a thin ring with rounded ends:
  zones are separated by small gaps, bright up to the value and dimmed beyond
  it, and the track shows wherever no zone reaches. A knob on the ring marks
  the value, so the number in the centre is never crossed by a needle; the
  current zone's label shows above the number, with fine ticks inside the
  ring. Text shrinks to fit (or is left out) on small dials. The dial fits its
  container for any start/end angle; odd input is normalised (an end before the
  start wraps once, more than a full turn is a full turn, sweeps narrower than
  90° are widened), a collapsed `min`/`max` range and a missing value (shown as
  "—") no longer produce NaN. Changed defaults: a 240° sweep (`startAngle` 150,
  `endAngle` 390); `thickness` is relative to the ring's centre line and
  defaults to 0.14 (was 0.25 of the outer radius); `showZoneLabels` places
  labels outside the ring, with room reserved for them. The classic needle is
  available with `pointer: 'needle'` (the number moves below the hub).
  `renderGauge` restores the canvas state it changes.

- 8913c92: **Replay follows the newest bar again.** Since free panning, replayed bars
  marched off the right edge while the view stayed put. Replay now behaves like
  live data: the first step and every seek (back or forward) show the replay
  position, and each new bar keeps the view at the latest bar while it rests
  there (and `autoScroll` is on); panning back into history stops the follow
  until the view returns to the end.

  **Loading state redesign.** The `ChartWidget` loader is a short run of candles
  lit one after another over a sweeping accent line, in the theme's up/down
  colours; the "Loading chart…" text is no longer shown (it stays available to
  screen readers), and a failure still shows its message. Motion is
  transform/opacity only; under `prefers-reduced-motion` the candles stand still
  and the text is shown.

  **Crosshair tooltip redesign.** The floating OHLCV card has a header with the
  bar's time and a change pill (measured from the previous close, like the
  legend), an aligned O/H/L/C grid with only the close coloured, and the volume.
  Prices use the chart's precision — a market's `pricePrecision` or the decimals
  the visible range needs — so sub-cent prices no longer round to `0.00`;
  numbers follow the chart's locale and the time its timezone and bar spacing
  (daily bars show the date with the year, sub-minute bars add seconds, a
  midnight bar of an intraday series keeps its `00:00`). The card stays inside
  the plot and flips before the price axis. New `CrosshairTooltip` setters
  `setLocale`, `setPricePrecision`, `setTimezoneOffset`, an optional
  `CrosshairTooltipContext` argument to `show()`, and `formatTooltipTime`.

### Patch Changes

- Updated dependencies [03c0581]
- Updated dependencies [a8b6e4f]
  - @tradecanvas/commons@1.3.0
  - @tradecanvas/core@1.3.0

## 1.2.0

### Minor Changes

- `ChartWidget.toggleReplay()` is now public: open or close bar replay with
  its scrubber from code — what the toolbar's Replay button does.

- Sub-cent prices (e.g. PEPE at 0.0000043) no longer read "0.00". The OHLC
  legend, the crosshair price pill and the last-price tag now use the
  market's `pricePrecision` when `setMarket()` sets one, and otherwise the
  price axis's own precision (new `autoPricePrecision()` in commons), always
  in the configured `numberLocale`. The last-price tag is now the chart's own
  — locale-aware, and set by `setMarket()` even without a stream adapter.
  The price axis widens to fit its longest label (tick labels, last-price
  tag, crosshair pill) like an auto-sized price scale, instead of
  clipping at a fixed 70px; it shrinks back with some slack so panning
  doesn't make it twitch. `ViewportState.priceAxisWidth` exposes the width to
  renderers and plugins.

- 14 new drawing tools (26 → 40):

  - **Lines:** `infoLine` (trend line with a stats box: price change and %,
    bars and time spanned, angle), `trendAngle` (shows its angle in degrees),
    `crossLine` (horizontal + vertical line through one point, single click).
  - **Fibonacci:** `fibChannel` (A→B base, C sets the width; parallels at
    Fibonacci fractions), `fibSpeedResistanceFan` (rays through Fibonacci
    fractions of the move in both price and time).
  - **Pitchforks:** `schiffPitchfork` and `modifiedSchiffPitchfork` alongside
    Andrews' `pitchfork` (which gains a protected `origin()` hook the variants
    override).
  - **Patterns:** `xabcdPattern` (harmonic XABCD with XB / AC / BD / XD ratios),
    `abcdPattern` (BC/AB, CD/BC ratios), `headAndShoulders` (seven pivots with
    the neckline through both neck points).
  - **Shapes / measuring / cycles / annotation:** `circle`,
    `dateAndPriceRange` (price change, bars, time and volume traded in one box),
    `cyclicLines` (vertical lines repeating at the A→B interval), `priceLabel`
    (callout showing a point's price, or `style.text`).

  Measuring labels format prices at the precision of the instrument's price
  level (2 decimals for most, 4 for FX-range prices, significant digits for
  prices under 1) instead of a fixed 2 decimals.

  `ChartWidget` (and the demo) drawing toolbar is regrouped by tool family
  into Lines, Horizontal/Vertical, Channels, Fibonacci, Shapes,
  Gann & Pitchforks, Patterns (new), Measure, Annotation and Forecasting — which
  also exposes three tools that were registered but missing from the toolbar:
  Fib Time Zones, Anchored VWAP and Fixed Range Volume Profile.

  `ChartWidget`'s status bar no longer reads "Connecting..." forever when it
  shows static data without an adapter.

- 43b4ff5: Performance audit, round 2 — measured in a live browser profiler before and
  after each change.

  **Incremental indicators on live ticks (new API).** A live tick only changes
  the forming bar, but every tick re-ran every indicator over the whole
  history: ~30 ms per tick at 20k bars, ~150 ms at 100k, plus megabytes of
  garbage — a main-thread freeze on every websocket update. New optional
  `IndicatorPlugin.update(data, config, prev, from)` recomputes only bars from
  `from` onward; `IndicatorEngine.recalculateFrom(data, from)` uses it and
  falls back to `calculate()` when a plugin doesn't implement it or declines.
  Implemented for SMA, EMA, WMA, VWMA, Bollinger Bands, Envelope, RSI, MACD,
  ATR, OBV and Stochastic, each verified equal to a full recalculation across
  ticks, bar closes and multi-bar appends. Ticks, `appendBar(s)`, stream bar
  closes and replay steps now use it: a tick with 4 indicators at 100k bars
  went from ~96 ms to ~0.001 ms (`pnpm bench`). Note: outputs returned by
  `getIndicatorOutput()` are now updated in place on ticks rather than
  replaced. `IndicatorBase` gains `canResume()` / `writePoint()` helpers.

  **Price scale no longer jumps while live data streams in.** The live-tick
  render path fit the price range to candles only, while the pan/zoom path
  also included overlay indicators (Bollinger, Keltner, Ichimoku…) — so the
  scale snapped back and forth by several percent every second. Both now share
  one auto-scale routine.

  **Switching symbol/timeframe while scrolled into history fits the new data.**
  Auto-scale was computed before scrolling to the end, i.e. over the old
  window, leaving every bar of the new series off-screen.

  **New bars no longer yank you out of history.** `appendBar` and stream bar
  closes now follow the live edge only if the view is already there (as
  `appendBars` already did), and scroll after the viewport knows the new
  length.

  **Cheaper per-frame text.** `formatPrice` (axes, legend, crosshair pills,
  current-price tag, panel axes) and session-break date labels used
  `toLocaleString`/`toLocaleDateString`, which build a new `Intl` formatter on
  every call (~20–40 µs each). Formatters are now cached per locale/precision
  (~0.4 µs). Hover frames dropped from ~0.64 ms to ~0.23 ms.

  **Other fixes found along the way:** `SessionBreaks` rescanned every bar on
  every frame for series with no day boundary; `ATR` threw on series shorter
  than its period; stream bar closes didn't invalidate the display cache (so
  Heikin-Ashi etc. missed the new bar); `replayStart()` rendered the stale
  pre-replay series and stacked a new step listener on every restart.

- 021ea2e: Faster, race-free symbol/timeframe switching with a
  loading state — measured in the live demo before and after.

  **Loading only when it's slow.** `ChartWidget` used to blank the chart with
  its loading overlay on every switch, so a normal ~130 ms request flashed.
  Now the previous chart stays on screen and is veiled (dimmed, with a
  "Loading chart..." card) only if the switch outlasts 200 ms; fast switches
  just swap. The first load still shows the opaque skeleton immediately. Local
  timeframe switches over static data (resampling) that are slow — 50k+ bars,
  or the last one took 48 ms+ — veil the chart and let it paint _before_ the
  main thread gets busy, instead of looking frozen. A failed history request
  shows "Connection failed" on the veil and the status bar, and clears itself
  when the stream's automatic retry succeeds. Outside a load, the status bar
  now follows the stream's connection state (reconnecting / error / live)
  instead of claiming "Live" no matter what — while a single transient error
  on a healthy connection (one failed poll) no longer sticks.

  **Fixed: the widget's loading overlay never went away without an adapter.**
  It was tied to the connection state, which stays `connecting` when the host
  feeds static data via `widget.setData()` / `getChart().setData()`. Any new
  bars now end the loading state.

  **Fixed: stale responses during fast switching.**

  - `StreamManager`: a history request that a newer `connect()`,
    `switchTo()` or `disconnect()` superseded is dropped instead of
    overwriting the newer data (with `switchTo`, a slow earlier timeframe
    could land last and win), and its failure is no longer reported or
    retried. `switchTo()` also no longer lets the adapter's own
    `'disconnected'` (e.g. `PollingAdapter`) schedule a reconnect that
    superseded the switch when its request took longer than the retry delay.
  - `ChartWidget`: a superseded connect no longer marks the widget connected
    or hides the loading state while the newer one is still loading.
  - `BinanceAdapter` / `WebSocketAdapter` (Bybit, Coinbase, Kraken):
    `disconnect()` now detaches all socket handlers, not just `onclose` —
    closing a socket that was still connecting fired `error` into the next
    connection's listeners on the reused adapter.
  - `Chart.connect()` superseded by a newer one no longer resets the bar
    countdown to the old timeframe; `Chart.switchStream()` / `setTimeframe()`
    now update the countdown at all.

  **Cheaper full loads.** A switch recomputes every indicator over the whole
  history; most of that time went into building each indicator's `values`
  `Map` keyed by timestamps. New `IndicatorValueMap` (exported) is a drop-in
  `Map<number, IndicatorValue>` that keeps entries in arrays while keys arrive
  in ascending order and binary-searches lookups, falling back to a real Map
  otherwise; all built-in indicators use it (the indicator Web Worker posts
  results as plain Maps, since structured clone can't see its array-held
  entries). `setData` also reuses
  already-valid bars instead of copying each one. BB + EMA + RSI + MACD full
  recalculation: 20k bars ~13 → ~5 ms, 100k bars ~96 → ~27 ms (`pnpm bench`).

  Demo: `/embed?latency=1500` simulates a slow network (shows the veil on
  switches); `/embed?bars=200000&timeframe=1m` loads a large static series
  whose timeframe switches resample locally.

- 6cf12af: Add three new built-in indicators:

  - `vwma` — Volume Weighted Moving Average
  - `envelope` — Moving Average Envelope (SMA ± a fixed % band)
  - `tema` — Triple EMA (`3×EMA1 − 3×EMA2 + EMA3`, less lag than a plain EMA)

  Also corrects the long-stale "33 indicators" marketing figure across the
  READMEs and demo docs — the registry actually has 69 registered indicators
  (69 after this change); the count had drifted out of sync for a while.

- edbdb56: Second increment of new drawing tools:

  - `horizontalRay` — like `horizontalLine`, but only extends forward in time
    from the anchor instead of spanning the full chart width.
  - `riskReward` — a "Long/Short Position" tool: drag from an
    entry price to a stop price and it draws the risk zone plus a reward zone
    (2:1 by default) on the far side, with direction inferred automatically
    and $/% labels at each level.

  Both tools are wired into the demo and `ChartWidget` drawing toolbars (new
  "Position" group) and object-tree labels, not just the headless API.

  Corrects the stale "24 drawing tools" figure to 26 everywhere it's a live
  (non-changelog) figure.

- 1edf5a2: Three fixes/features requested after embedding `ChartWidget` with
  `numberLocale: 'vi-VN'`:

  - **i18n for widget chrome** — new `locale` (`'en'` default, built-in `'vi'`)
    and `messages` (per-key override/addition) options translate the toolbar,
    watchlist header, indicator-picker (Popular/All, overlay/panel tags),
    status bar, settings panel (titles/tabs/section headers), and hotkey
    sheet (title/group headers). See README "Widget i18n" for exact coverage
    and what's still English.
  - **`numberLocale` now applied to the watchlist and the current-price axis
    tag** — both hardcoded `en-US`/raw `toFixed()` formatting before, so a
    vi-VN host saw `83638.46` in the watchlist next to a correctly-formatted
    `125,00` on the price axis. Also fixed: `ChartWidget`'s own
    `settingsState.numberLocale` was never seeded from the constructor's
    `chartOptions.numberLocale` — it silently stayed on `'en-US'` until the
    host touched the Settings UI, even though the headless `Chart` itself had
    the right locale the whole time.
  - **Watchlist % for the active symbol now respects a host-provided
    `refPrice`** — previously `setWatchlistEntry(activeSymbol, { refPrice })`
    was silently overwritten every tick by the widget's own session-open
    guess. A host-pushed refPrice (even for the active symbol) now always
    wins; falls back to the auto-computed one only when the host hasn't set
    one for that symbol.

  Also documents the `--tcw-*` CSS custom properties on `.tcw-root` as a
  stable, additive-only theming contract (README "Widget Theming").

### Patch Changes

- 2b58ddf: Fix: switching symbol or timeframe no longer gets stuck on the previous
  symbol's price range after a manual price-axis drag or vertical pan.

  `setData()` is always a full series replace (live ticks go through
  `appendBar`/`updateLastBar` instead), so it now restores the chart's
  configured `autoScale` default the same way it already resets the X-axis
  scroll position — a freshly loaded symbol/timeframe always fits,
  just as traders expect, regardless of how the previous one was scaled.
  An explicit `chart.setAutoScale(false)` still sticks across `setData()`
  calls, same as a constructor-time `autoScale: false`.

  Also wires the newly-added indicators (`vwma`, `envelope`, `tema`) and
  drawing tools (`horizontalRay`, `riskReward`) into `ChartWidget`'s own
  indicator/drawing-tool catalogs (`widgetConfig.ts`) — they were only
  reachable through the headless API before, not the widget's pickers,
  which is what the demo site actually runs.

- 2846b8a: Fix two display bugs reported for sub-$1 assets and non-English locales:

  - The OHLCV legend hardcoded 2-decimal, `en-US` number formatting, so a ~$0.34
    asset showed "0.34 0.34 0.34 0.34" and ignored `numberLocale`. It now derives
    decimals from the same tick step the price axis uses, and formats with the
    chart's locale.
  - The month-boundary session-break label used a hardcoded English month array
    and a 2-digit year (e.g. "Oct 26" for October 2026), which read exactly like
    a day-of-month and was mistaken for the wrong date. It now uses the chart's
    locale and always renders the full 4-digit year.

  Also adds `features.crosshairTooltip` to hide the floating OHLCV popup that
  follows the cursor, for embedders who want
  legend-only hover behavior.

- 2ccf273: Fix a real performance bug behind reports of panning/zooming feeling janky
  with indicators active: both `IndicatorEngine.getOverlayPriceRange` (overlay
  indicators auto-scaling the main pane) and `computeIndicatorPriceRange`
  (panel indicators auto-scaling their own pane) ran on **every autoScale
  render frame** — i.e. every pan/zoom/resize, while any indicator is active —
  but walked the indicator's _entire_ `values` Map and discarded everything
  outside the visible range, instead of only visiting the visible bars. That's
  O(dataset length) wasted work per indicator per frame instead of O(visible
  range); with more history loaded or more active indicators, panning did
  proportionally more pointless work on every single frame. Both now walk
  `output.series` (the array already indexed by bar position, maintained
  specifically for this kind of fast lookup) directly over `[from, to]`.

  Also adds the `wma` (Weighted Moving Average) indicator — linear
  recency-weighted, computed incrementally in O(1) per bar. Registry now at 70.

- 999f7fe: - `ChartWidget` now defaults `features.crosshairTooltip` to `false` — the
  floating OHLCV popup that follows the cursor isn't standard on pro
  trading charts; the widget already shows the same data in its OHLCV legend.
  (The headless `Chart` class's own default is unchanged — still `true`.)
  Opt back in with `chartOptions: { features: { crosshairTooltip: true } }`.
  - Fixed a real bug found while wiring that default in: `ChartWidget` spread
    `...options.chartOptions` _after_ its own `features` object, so any host
    passing `chartOptions.features` silently wiped every other feature
    default (drawings, indicators, trading, …). `features` is now merged
    per-key, with host overrides winning.
  - New loading overlay — animated skeleton bars + a
    localized "Loading chart..." label, cross-fading out once the first
    snapshot of bars lands. Shows on every connect (initial load and
    symbol/timeframe switches), not just the first one.
- Updated dependencies
- Updated dependencies [2846b8a]
- Updated dependencies [43b4ff5]
- Updated dependencies [2ccf273]
- Updated dependencies [021ea2e]
- Updated dependencies [6cf12af]
- Updated dependencies [edbdb56]
- Updated dependencies [5053d94]
- Updated dependencies [1edf5a2]
  - @tradecanvas/commons@1.2.0
  - @tradecanvas/core@1.2.0

## 1.1.1

### Patch Changes

- 24b1bed: docs: add a "Related projects" cross-link to bo-grid (sibling Svelte 5 fintech data grid) in the README, and add `fintech` / `realtime` keywords for npm discovery.
  - @tradecanvas/commons@1.1.1
  - @tradecanvas/core@1.1.1

## 1.1.0

### Minor Changes

- d2aecb0: Session shading now supports split sessions. `SessionHoursConfig` gains an
  optional `windows: SessionWindow[]` — when set, a bar is "in session" only if
  it falls inside one of the windows, so a market with a midday recess (e.g. SET's
  10:00–12:30 and 14:30–16:30) dims its lunch break the same way pre-/post-market
  is dimmed. Without `windows` the single `startMinute`/`endMinute` window is used
  exactly as before (fully backward compatible).

  ```ts
  chart.setSessionShadingConfig({
    tzOffsetMinutes: 7 * 60, // ICT
    windows: [
      { startMinute: 10 * 60, endMinute: 12 * 60 + 30 },
      { startMinute: 14 * 60 + 30, endMinute: 16 * 60 + 30 },
    ],
  });
  chart.setSessionShadingVisible(true);
  ```

  Each window handles an overnight wrap (`endMinute < startMinute`) independently.
  New exports: `SessionWindow` type, `isInWindow` helper. `@tradecanvas/chart` now
  also re-exports `SessionShading`, `DEFAULT_SESSION_HOURS`, `SessionHoursConfig`,
  and `SessionWindow`.

### Patch Changes

- Updated dependencies [d2aecb0]
  - @tradecanvas/core@1.1.0
  - @tradecanvas/commons@1.1.0

## 1.0.3

### Patch Changes

- Updated dependencies [debdff7]
  - @tradecanvas/core@1.0.3
  - @tradecanvas/commons@1.0.3

## 1.0.2

### Patch Changes

- 885485d: Add vertical drag-to-pan on the chart body. Dragging the chart up or down now
  slides the price scale (grab-and-drag, content follows the cursor), the vertical
  counterpart to horizontal time-panning. It engages only after ~6px of vertical
  travel so a normal mostly-horizontal pan doesn't disturb the price scale, and —
  like the price-axis drag-scale gesture — it freezes auto-scale (double-click the
  price axis to restore it).

  This fixes the case where a Y-axis scale left the candles pushed off the top or
  bottom of the pane with no way to bring them back except a full auto-scale reset,
  which happens most often on sparse series (few candles, e.g. a stock on a wide
  timeframe).

  New `Viewport.panPriceRange(deltaPixels)` (regular + log scale aware). `PanHandler`
  now reports a second `deltaY` argument and takes an optional `onStart` callback;
  existing single-argument pan callbacks keep working unchanged.

- Updated dependencies [885485d]
  - @tradecanvas/core@1.0.2
  - @tradecanvas/commons@1.0.2

## 1.0.1

### Patch Changes

- d0c938d: Fix: `visibleRangeChange` never fired — along with the sibling `priceRangeChange` and `zoomChange`
  events. All three were documented and typed but never emitted anywhere in `Chart`. They now fire from
  `updateViewportAndRender` (and price-axis drag-scaling) whenever the corresponding viewport state
  actually changes, so panning, zooming, resizing, and data updates surface to `chart.on(...)`
  consumers. `visibleRangeChange` payload is `{ from, to }` bar indices, `priceRangeChange` is
  `{ min, max }`, `zoomChange` is `{ barWidth }` pixels-per-bar.
- Updated dependencies [d844dc2]
  - @tradecanvas/core@1.0.1
  - @tradecanvas/commons@1.0.1

## 1.0.0

### Major Changes

- 96946ac: TradeCanvas 1.0 — first stable release. The public API is now semver-stable.

  Everything an open-source trading chart needs, batteries-included and zero-dependency:

  - **Charting** — 17 chart types, 60+ technical indicators, 24 drawing tools, multi-chart grid, and finance charts (sparkline, depth, equity, heatmap, waterfall, gauge).
  - **Data** — built-in Binance, Coinbase, Bybit, and Kraken adapters, plus generic `WebSocketAdapter` / `PollingAdapter` bases so any feed plugs in with ~20 lines.
  - **Trading** — a real execution surface: connect an `ExecutionAdapter` to route the chart's order/position intents to a broker/OMS and render the fills it reports; drag on the chart to create orders; ships a `PaperExecutionAdapter` sandbox.
  - **Extensibility** — a stable Plugin SDK for custom indicators, drawing tools, chart types, and overlays, registered globally or per-chart.
  - **Layout** — resizable indicator panes with independent price scales.
  - **Performance** — LTTB downsampling keeps 100k+ bar line charts smooth.

  **Frozen 1.0 contracts** (semver-stable for the 1.x line): `DataAdapter`, `ExecutionAdapter`, the Plugin SDK (`IndicatorPlugin` / `DrawingPlugin` / `ChartTypePlugin` / `OverlayPlugin`), and the chart event names + payloads.

  **Breaking from 0.x:** `chart.replay()` is renamed to `chart.replayStart()`, for consistency with `replayPause` / `replayResume` / `replayStop` / `replaySeek`.

### Patch Changes

- Updated dependencies [96946ac]
  - @tradecanvas/commons@1.0.0
  - @tradecanvas/core@1.0.0

## 0.15.0

### Minor Changes

- 1b346bd: Custom chart-type plugins now render. A registered `ChartTypePlugin` is consulted when the chart resolves its renderer and display transform, so `chart.setChartType('myCustomType')` draws via the plugin's `createRenderer()` (and optional `transform()`). `setChartType` accepts custom type strings while preserving autocomplete for built-ins. The resolution is exposed as pure, testable `resolveRenderer` / `resolveDisplayData` helpers.

  `OverlayPlugin` render-time consumption is tracked separately — it needs a core engine render hook.

- b06c803: Add `chart.connectExecution(adapter)` — wire an `ExecutionAdapter` into the chart to make the trading overlay live. The chart routes its emitted order/position intents (`orderPlace`, `orderModify`, `orderCancel`, `positionModify`, `positionClose`) into the adapter's commands, and renders the authoritative `orders` / `positions` the adapter emits back. The adapter is the single source of truth. `disconnectExecution()` and `getExecutionAdapter()` round out the API.

  - Failures — adapter-reported or a failed command — surface on a single new `executionError` chart event: `chart.on('executionError', (e) => …)`.
  - Fully backward-compatible: with no execution adapter connected, the intents remain plain events as before.
  - `OrderModifyIntent.previousPrice` is now optional, so the chart's `orderModify` event payload routes straight into an adapter.

  Pair with `PaperExecutionAdapter` for a zero-setup live trading sandbox.

- 9a4cc2b: Add drag-to-create orders. `chart.startOrderDraft(side, price?)` begins a draggable single-order line at a price level (default: the latest close); drag it to a level and `confirmOrderDraft()` emits an `orderPlace` intent — which a connected `ExecutionAdapter` then fills. The order type (limit vs stop) is inferred from the level relative to the current price. `cancelOrderDraft()` and `isOrderDraftActive()` round out the API.

  The geometry and state live in a pure, testable `OrderDraftTool` (mirrors `BracketTool`), exported from `@tradecanvas/core` along with `inferOrderType`.

- b06c803: Add built-in Coinbase, Bybit, and Kraken data adapters (no API key required), built on the new generic adapter base classes:

  - **`CoinbaseAdapter`** — Coinbase Exchange REST candle polling, covering all supported granularities (the WS candles channel does not). Product ids use the `BTC-USD` format.
  - **`BybitAdapter`** — Bybit v5 `kline` WebSocket stream + REST history. Symbols use the `BTCUSDT` format; `spot` / `linear` / `inverse` categories.
  - **`KrakenAdapter`** — Kraken WebSocket v2 `ohlc` channel + REST history. WS symbols use the `BTC/USD` format; the REST pair is derived by stripping the slash.

  Each was implemented against the exchange's official API docs — candle field order, interval encoding, and ms-vs-seconds time units verified — with parser unit tests over documented sample payloads.

- b06c803: Add the v1 extension contracts — the frozen foundation for a real trading surface and a plugin ecosystem.

  - **`ExecutionAdapter`** — a strategy interface (mirroring `DataAdapter`) that turns the display-only trading overlay into a trading surface. The chart routes its emitted order/position intents into the adapter; the adapter is the single source of truth and emits authoritative `orders` / `positions` back for the chart to render. Fully backward-compatible: with no adapter connected, intents remain plain events.
  - **`PaperExecutionAdapter`** — reference in-memory implementation: virtual fills, hedging-style positions, pending limit/stop triggering via `setMarkPrice`, and SL/TP auto-close. The safe sandbox for demos and tests.
  - **Plugin SDK** — `PluginManager` is now a real registry over four plugin kinds (`IndicatorPlugin`, `DrawingPlugin`, plus new `ChartTypePlugin` and `OverlayPlugin`), unified by a `ChartPlugin` union. Adds a global `registerPlugin()` (inherited by every chart created afterward), a constructor `plugins: []` option, and `chart.plugins.register/unregister/list`. The legacy `registerIndicator` still works.

  Also fixes `Chart.version`, which was hardcoded to a stale `0.7.0`; it is now injected from `package.json` at build time so it can never drift again.

- b06c803: Add generic data-adapter base classes so any feed plugs in with ~20 lines instead of a full `DataAdapter` implementation:

  - **`WebSocketAdapter`** — configurable WebSocket adapter: supply a `wsUrl`, a `parseMessage` that returns a bar/tick, an optional `subscribeMessage`, and a REST `fetchHistory`. The base handles the connection lifecycle, frame decoding, subscribe/unsubscribe, tick synthesis, and event emission, with an injectable socket factory for testing. Reconnection stays orchestrated by `StreamManager`, matching `BinanceAdapter`.
  - **`PollingAdapter`** — REST-polling adapter for feeds without a WebSocket (most stock / FX APIs): supply `fetchBars` + an interval. Emits the latest bar as forming and the prior bar as closed on bucket rollover.

  These are the foundation for the upcoming Coinbase / Bybit / Kraken adapters.

- e9ca1a0: Performance: LTTB downsampling for line/area charts, plus a benchmark harness.

  - **LTTB downsampling** — `LineRenderer` and `AreaRenderer` automatically downsample the visible range to ~2 points per pixel using Largest-Triangle-Three-Buckets when the bar count far exceeds the pixel width, keeping 100k+ bar line charts smooth. Visually identical, and a no-op at normal zoom. The pure `lttbDownsample` / `lttbVisibleIndices` utilities are exported.
  - **Benchmark** — a `pnpm bench` script (vitest bench). Downsampling 100k points to 1,600 runs in ~0.32 ms (3,100/s); 1M in ~2.6 ms — well inside a 16.6 ms frame budget.

- 3930b56: Overlay plugins now render, and the plugin registration surface is complete.

  - **`OverlayPlugin` render-time consumption** — registered overlays draw each frame on their chosen layer (`main` / `overlay` / `ui`) via a new engine render hook, receiving the live `{ viewport, data, theme }`.
  - **Per-chart plugin registration** — `new Chart(el, { plugins: [...] })` and a `chart.plugins` accessor (`register` / `unregister` / `list`) join the existing global `registerPlugin`, completing the global + constructor + instance model.

  Docs + demo updated: new Plugins docs page; the realtime page's `DataAdapter` / `ReconnectManager` examples corrected and the new adapters added; the trading page gains live-execution + drag-to-create sections.

- 09dc432: First-class resizable panes. Drag the divider between the main chart and an indicator pane (or between panes) to resize it — `ns-resize` cursor on hover, working with both mouse and touch. Each pane keeps its own independent price scale. The geometry lives in a pure, testable `PaneResizeHandler`.

  Also fixes `chart.setPanelSize()`, which previously only requested a render without re-resolving the layout (so the pane didn't actually resize); it now performs a full relayout.

### Patch Changes

- c79be24: Fix widget popups that could not be closed (Price Alerts panel, bracket bar). Their `display: flex` rule silently overrode the `hidden` attribute's `display: none`, so calling `el.hidden = true` left them on screen. Added a namespaced normalize rule that forces `hidden` to win for every `tcw-`-prefixed widget element, fixing the current cases and future-proofing the rest.

  Also fix the Price Alerts form overflowing the panel: its grid inputs/selects now get `width: 100%; min-width: 0; box-sizing: border-box` so they shrink to their column instead of spilling past the panel edge.

- Updated dependencies [b06c803]
- Updated dependencies [9a4cc2b]
- Updated dependencies [b06c803]
- Updated dependencies [b06c803]
- Updated dependencies [c79be24]
- Updated dependencies [b06c803]
- Updated dependencies [e9ca1a0]
- Updated dependencies [3930b56]
- Updated dependencies [09dc432]
  - @tradecanvas/commons@0.15.0
  - @tradecanvas/core@0.15.0

## 0.14.0

### Minor Changes

- 794b707: Indicator-depth release: 12 new panel indicators across four batches, bringing the built-in library to 66.

  - Volume flow: Ease of Movement (`emv`), Price Volume Trend (`pvt`), Williams A/D (`wad`)
  - Volatility & momentum: Chaikin Volatility (`chaikinvol`), Relative Vigor Index (`rvi`), Stochastic RSI (`stochrsi`)
  - Oscillators: Percentage Price Oscillator (`ppo`), Accelerator Oscillator (`ac`), Relative Momentum Index (`rmi`)
  - Deviation & sentiment: Disparity Index (`disparity`), Qstick (`qstick`), Pretty Good Oscillator (`pgo`)

  Also fixes an unused import in the Accelerator Oscillator that broke the type-declaration build.

### Patch Changes

- 69b45d8: Add three more panel indicators: Chaikin Volatility (`chaikinvol`), Relative Vigor Index (`rvi`), and Stochastic RSI (`stochrsi`).
- 54cf6fd: Add three more panel indicators: Percentage Price Oscillator (`ppo`), Accelerator Oscillator (`ac`), and Relative Momentum Index (`rmi`).
- 132e170: feat: Ease of Movement, Price Volume Trend, and Williams A/D indicators

  - `emv` — Ease of Movement (Richard Arms): the bar's midpoint move per unit of
    volume, SMA-smoothed; high = price moving easily, zero-centered.
  - `pvt` — Price Volume Trend: a cumulative volume line where each bar's volume
    is weighted by its percent price change (a momentum-aware OBV).
  - `wad` — Williams Accumulation/Distribution: cumulative line adding the move
    from the true-range low on up-closes and from the true-range high on
    down-closes; divergence from price flags accumulation/distribution.

  All three registered in the indicator menu and unit-tested.

- Updated dependencies [69b45d8]
- Updated dependencies [794b707]
- Updated dependencies [54cf6fd]
- Updated dependencies [132e170]
  - @tradecanvas/commons@0.14.0
  - @tradecanvas/core@0.14.0

## 0.13.0

### Minor Changes

- d904d59: feat: Fisher Transform, Detrended Price Oscillator, and Balance of Power indicators

  - `fisher` — Fisher Transform (John Ehlers): Gaussian-normalizes price so
    turning points appear as sharp peaks, plotted with a one-bar lagged trigger
    line (the log singularity is clamped). Zero-centered.
  - `dpo` — Detrended Price Oscillator: removes the longer trend
    (`close[i − period/2 − 1] − SMA(close, period)`) to expose price cycles.
  - `bop` — Balance of Power: per-bar buyer/seller strength
    `(close − open)/(high − low)`, SMA-smoothed, bounded to [−1, 1].

  All three registered in the indicator menu and unit-tested.

### Patch Changes

- 5fe7fbf: feat: Mass Index, Chande Momentum, and TRIX indicators

  - `massindex` — Mass Index (Donald Dorsey): sums the ratio of a single to a
    double EMA of the high-low range to flag "reversal bulges" (rise above 27,
    fall below 26.5). Reference lines at 26.5 / 27.
  - `cmo` — Chande Momentum Oscillator: net momentum over the period swinging
    −100…+100 (no smoothing), with ±50 reference bands.
  - `trix` — TRIX: percent rate of change of a triple-smoothed EMA of close, with
    an EMA signal line. Zero-centered.

  All three registered in the indicator menu and unit-tested.

- Updated dependencies [d904d59]
- Updated dependencies [5fe7fbf]
  - @tradecanvas/commons@0.13.0
  - @tradecanvas/core@0.13.0

## 0.12.0

### Minor Changes

- f3072ed: feat: more indicators — Know Sure Thing, Elder Ray, Schaff Trend Cycle, Klinger Oscillator, Williams Alligator

  Know Sure Thing (KST)

  - New `kst` panel indicator (Martin Pring) — a momentum oscillator from four
    smoothed rates of change weighted 1:2:3:4 toward the longer cycles, plus an
    SMA signal line. KST crossing its signal (and the zero line) flags momentum
    shifts. Zero-centered, auto-scaled, fully configurable ROC/SMA/signal periods.
    Registered in the indicator menu; tested.

### Patch Changes

- ff9b8a5: feat: Williams Alligator indicator

  - New `alligator` overlay (Bill Williams) — three forward-displaced smoothed
    moving averages of the median price: jaw SMMA(13)→8, teeth SMMA(8)→5, lips
    SMMA(5)→3. Intertwined lines = range ("sleeping"); fanned out in order =
    trend ("feeding"). Configurable periods and shifts. Registered in the
    indicator menu; tested.

- 18fdff3: feat: Elder Ray Index (Bull / Bear Power)

  - New `elderray` panel indicator (Alexander Elder) — Bull Power
    (`high − EMA(close, n)`) and Bear Power (`low − EMA(close, n)`) measure how far
    buyers/sellers push price beyond consensus value. Drawn as two zero-centered
    histograms. Configurable `period` (13). Registered in the indicator menu;
    tested.

- 314b98c: feat: Klinger Volume Oscillator

  - New `kvo` panel indicator (Stephen Klinger) — compares volume flow to price
    movement via a cumulative "volume force", then KVO = EMA(VF, fast) −
    EMA(VF, slow) with an EMA signal line. Crossing the signal/zero line flags
    money-flow shifts. Zero-centered, auto-scaled, configurable
    `fast`/`slow`/`signal` (34/55/13). Registered in the indicator menu; tested.

- 888dfac: feat: Schaff Trend Cycle indicator

  - New `stc` panel indicator (Doug Schaff) — runs a MACD line through two passes
    of stochastic smoothing to produce a fast, cyclic 0–100 trend oscillator that
    turns earlier than MACD. Reference lines at 25 / 75; configurable
    `fast`/`slow`/`cycle` (23/50/10). Registered in the indicator menu; tested.

- Updated dependencies [ff9b8a5]
- Updated dependencies [18fdff3]
- Updated dependencies [314b98c]
- Updated dependencies [f3072ed]
- Updated dependencies [888dfac]
  - @tradecanvas/core@0.12.0
  - @tradecanvas/commons@0.12.0

## 0.11.0

### Minor Changes

- a2279b6: feat: indicator expansion — Vortex, Choppiness, Ultimate Oscillator, Force Index, Connors RSI, Coppock, Chandelier Exit, Session VWAP bands

  Vortex Indicator (VI+ / VI−)

  - New `vortex` panel indicator plots VI+ and VI− from consecutive highs/lows
    normalised by true range (configurable `period`, default 14). VI+ crossing
    above VI− signals an up-trend (and vice-versa); a 1.0 reference line marks the
    pivot. Auto-scales to the visible range. Registered in the indicator menu;
    tested.

### Patch Changes

- db5a55e: feat: Chandelier Exit indicator

  - New `chandelier` overlay (Chuck LeBeau) draws ATR-based trailing-stop levels:
    long exit = highest-high(n) − mult·ATR(n), short exit = lowest-low(n) +
    mult·ATR(n). Drawn as two dashed lines (green long stop, red short stop).
    Configurable `period` (22) and `multiplier` (3). Registered in the indicator
    menu; tested.

- 4a50854: feat: Choppiness Index indicator

  - New `chop` panel indicator measures trend vs consolidation on a 0–100 scale
    (> 61.8 choppy/range, < 38.2 trending) from the ratio of summed true range to
    the n-bar high-low range. Reference lines at 38.2 / 61.8, configurable
    `period` (default 14). Registered in the indicator menu; tested.

- 13dad45: feat: Connors RSI indicator

  - New `crsi` panel indicator (Larry Connors) — a composite mean-reversion
    oscillator averaging three 0–100 components: a short price RSI (3), an RSI of
    the up/down streak length (2), and the percent-rank of the 1-bar rate of
    change over a lookback (100). Extremes (< 10 / > 90) flag oversold /
    overbought. Configurable periods, reference lines at 10/90. Registered in the
    indicator menu; tested.

- af69e8b: feat: Coppock Curve indicator

  - New `coppock` panel indicator (Edwin Coppock) — a long-term momentum
    oscillator: a weighted moving average of the sum of two rates of change
    (long 14 + short 11, WMA 10). Turning up from below zero is its classic
    major-bottom signal. Zero-centered, auto-scaled, configurable periods.
    Registered in the indicator menu; tested.

- ecf0ba4: feat: Elder Force Index indicator

  - New `fi` panel indicator combines price direction, extent, and volume into a
    zero-centered oscillator — raw force = (close − prevClose) · volume,
    EMA-smoothed (configurable `period`, default 13). Above zero = bulls in
    control, below = bears; magnitude reflects conviction. Auto-scaled with a
    zero-line reference. Registered in the indicator menu; tested.

- a509df3: feat: Ultimate Oscillator indicator

  - New `uo` panel indicator (Larry Williams) blends three timeframes of buying
    pressure (weighted 4:2:1) into a 0–100 momentum oscillator that's less prone
    to false divergences than single-period oscillators. Configurable
    `fast`/`mid`/`slow` (7/14/28), reference lines at 30/70. Registered in the
    indicator menu; tested.

- Updated dependencies [db5a55e]
- Updated dependencies [4a50854]
- Updated dependencies [13dad45]
- Updated dependencies [af69e8b]
- Updated dependencies [ecf0ba4]
- Updated dependencies [a509df3]
- Updated dependencies [a2279b6]
- Updated dependencies [9ce6081]
  - @tradecanvas/core@0.11.0
  - @tradecanvas/commons@0.11.0

## 0.10.0

### Minor Changes

- d7d777f: feat: draggable bracket order entry

  - **Place an entry + stop-loss + take-profit bracket by dragging.**
    `chart.startBracket('buy' | 'sell', entry?)` opens a live preview — an entry
    line plus shaded red (risk) and green (reward) zones with price and R:R
    labels. Drag any of the three lines to retune (entry translates the whole
    bracket; SL/TP clamp to the correct side). Confirm with <kbd>Enter</kbd> /
    `confirmBracket()`, cancel with <kbd>Esc</kbd> / `cancelBracket()`.
  - Emits a single typed **`bracketPlace`** event
    (`{ side, entry, stopLoss, takeProfit, riskReward }`) — the chart never places
    orders itself, matching the host-owned trading model.
  - Widget: green/red **Long/Short toolbar buttons** start a bracket at the
    latest price; a floating **Place / Cancel** bar appears while placing.
  - Core: new `BracketTool` with pure, tested helpers (`computeBracketDefaults`,
    `bracketRiskReward`) housed in the `TradingManager` pointer/render pipeline;
    `InteractionManager` gains an Enter-to-confirm hook.

### Patch Changes

- 9c4613f: feat: alert sound + desktop notifications

  - New `alertNotifications` widget option fires a sound and/or a desktop
    notification when a price alert triggers (both off by default).
    `sound: true` plays a built-in two-tone Web Audio beep — no asset needed —
    or pass a URL for a custom sound; `desktop: true` uses the Notification API
    and requests permission on first use. Every entry point degrades to a no-op
    in SSR, unsupported browsers, or when permission is denied.

- 6646fa0: feat: price alerts UI panel

  - **Bell button + floating alerts panel** in `ChartWidget` — add, list, and
    delete price alerts from the toolbar without touching the API. The add form
    prefills the current price and offers all five conditions (crossing,
    crossing up/down, greater/less than) plus an optional note. Triggered alerts
    surface a toast and are flagged in the list. Default on; opt out with
    `alerts: false`. Bottom-sheet on phones (< 640 px).
  - **Proper alert events** — the chart now emits typed `alertAdd`,
    `alertRemove`, and `alertTriggered` events (with an `AlertPayload`) instead
    of only piggybacking on `dataUpdate`. Subscribe via
    `chart.on('alertTriggered', e => …)`. The legacy `dataUpdate` alert signal is
    still emitted for back-compat.

- 51b6552: feat: auto Fibonacci + programmatic drawing append

  - **`chart.autoFib()`** draws a Fibonacci retracement over the dominant swing
    (extreme high and low) in the visible range, anchored low→high for an up-swing
    and high→low for a down-swing. Exposed as an "Auto Fibonacci" command-palette
    action. Pure, tested `findDominantSwing(data, from, to)` in `@tradecanvas/core`.
  - **`chart.addDrawing({ type, anchors, … })`** appends a drawing
    programmatically (id auto-assigned, active style applied, undo-tracked), built
    on a new `DrawingManager.addDrawing()`.

- ae46413: feat: chart click events + replay-from-clicked-bar

  - The chart now emits `click` and `barClick` events for a plain left-click
    (press + release without dragging) — distinct from pan, draw, trade, and
    drag gestures. `barClick` carries `{ bar, barIndex, point }`.
  - In the widget's replay mode, **clicking a revealed bar jumps the replay
    cursor** to it (pausing playback). Built on the new click event in
    `InteractionManager` (4px drag threshold so pans never register as clicks).

- 09e74f3: feat: multi-symbol compare overlays UI

  - The object tree gains a **Compare** section. With a live adapter, its +
    button opens the symbol picker, fetches the chosen symbol's history via
    `adapter.fetchHistory`, and overlays it as a normalized line (percent mode by
    default so mixed-price symbols share one axis). Each comparison shows a colour
    dot and a remove button; overlays auto-refetch on timeframe change and drop
    themselves if they become the active symbol.
  - New `widget.addCompareSymbol(symbol)` (async, adapter-backed). The symbol
    picker now accepts a one-shot pick override so it can route to comparison
    instead of switching the main symbol. Surfaces the existing core
    `CompareRenderer` that previously had no widget UI.

- 6c5a4c4: feat: copy chart image to clipboard

  - New `chart.copyScreenshot()` writes the composited chart PNG to the clipboard
    (gracefully returns false where the async Clipboard image API is
    unavailable). Exposed in the widget as a "Copy Chart Image" command-palette
    action with a toast.

- 0123a7f: feat: Data Window (per-bar OHLCV + indicator values)

  - A floating Data Window shows the exact open/high/low/close/volume, bar change
    (absolute + %), and every active indicator's value at the hovered bar,
    updating live from `crosshairMove`. Toggle via the command palette
    ("Toggle Data Window"). Reads indicator values straight from
    `chart.getIndicatorOutput().series[index]` — no new core surface.

- 9815242: feat: trade-from-depth ladder (DOM)

  - A toolbar ladder button opens a depth-of-market panel rendering the order
    book as price rows with bid/ask size columns and depth bars. **Click an ask
    cell to buy, a bid cell to sell** at that price — each click emits an
    `orderPlace` intent (the chart never trades itself, matching the host-owned
    model). Opt in with `depthLadder: true`; feed the book via the new
    `widget.setDepth(data)`, which also drives the on-chart depth overlay.
  - New `chart.placeOrderIntent()` to emit an order intent programmatically, and
    a pure, tested `buildLadderRows()` that merges bids/asks into a high→low
    ladder model with mid-price and bar scaling.

- 053ef97: feat: draggable price-alert lines

  - Grab an alert line on the chart and drag it to a new price — the cursor
    switches to a resize affordance on hover, and moving an alert re-arms a
    triggered one. Scale-aware (works in log / percentage / indexed modes).
  - New `AlertDragHandler` (core) wired into `InteractionManager`; hit-tested
    after trading/drawing so it only claims the gesture right on a line.
  - `AlertManager.getAlertAtPoint()` / `updateAlertPrice()` added; the chart
    emits a typed `alertUpdate` event on drag, and the alerts panel refreshes.

- 1370f1a: feat: drawing favorites strip

  - Pin frequently-used drawing tools to a strip at the top of the sidebar.
    Right-click any tool (in a group flyout or the strip) to pin/unpin it; the
    set persists to localStorage. Seed the initial pins with the new
    `drawingFavorites` widget option. The strip is always available and hides
    while empty.
  - New `DrawingFavoritesStore` (injectable storage, dedup, corruption-tolerant)
    with full unit coverage.

- c97c785: feat: drawing style popover + saved templates

  - A palette button on the drawing sidebar opens a style popover: colour
    swatches + picker, line width, and line style, applied to the next drawing
    **and** the currently selected one. Save named **style templates** (persisted
    to localStorage) for one-click reuse; apply or delete them inline.
  - Core: `DrawingManager.getActiveStyle()` and `setSelectedDrawingStyle()`
    (records an undo entry), surfaced on `Chart` as `getDrawingStyle()`,
    `setSelectedDrawingStyle()`, and `getSelectedDrawingId()`.
  - New `DrawingTemplateStore` (injectable storage, upsert-by-name, corruption-
    tolerant) with full unit coverage.

- 358e636: feat: indicator-value alerts

  - Alerts can now fire on an **indicator line** crossing a level, not just price
    (e.g. "RSI crossing up 70", "MACD histogram crossing 0"). The `AlertManager`
    generalised to per-channel evaluation (`checkChannel`), each alert carrying a
    `channel` (`'price'` or `<instanceId>:<key>`) and a source `label`.
    Indicator-channel alerts don't render as price lines and aren't price-drag
    targets.
  - **Chart**: `addAlert(price, condition, message, channel?, label?)`; latest
    indicator values are fed to matching alerts on every update.
  - **Widget**: the alerts panel's add-form gains a **source dropdown** listing
    price plus every active indicator line, prefilling the threshold with that
    source's current value; alert rows show the source label.

- e3e7641: feat: indicator settings dialog

  - Each indicator row in the object tree gets a gear button that opens a
    parameter editor. The dialog introspects the indicator's default config to
    pick a control per field — number stepper, toggle, colour swatch, or text —
    and applies edits live through `chart.updateIndicator()` (recalculates in
    place; no remove-and-re-add). "Reset to defaults" restores the original
    config.

- 1d2b9bc: feat: show/hide indicators from the object tree

  - Each indicator row in the object tree gains an eye toggle to hide/show it
    without removing it (parity with drawings) — handy for decluttering busy
    charts while keeping the indicator and its settings.
  - Core: `IndicatorEngine.setVisible()` / `isVisible()`, `getActiveIndicators()`
    now reports `visible`; surfaced on `Chart` as `setIndicatorVisible()`.

- 7991e7c: feat: order-book liquidity heatmap

  - Accumulate depth snapshots into a heatmap drawn behind the candles: each
    snapshot is a time-positioned strip where every price level's brightness
    scales (sqrt ramp) with resting size — bids green, asks red. Surfaces
    liquidity walls that persist over time, the classic crypto "heatmap".
  - **Chart API**: `setDepthHeatmapVisible()` / `setDepthHeatmapConfig({ opacity,
capacity })` / `pushDepthSnapshot()` / `clearDepthHeatmap()`. The widget's
    `setDepth()` records a snapshot on every book update; a "Liquidity heatmap"
    settings toggle controls it.
  - Core: `DepthHeatmapRenderer` + a pure, tested `DepthHeatmapBuffer`
    (fixed-capacity ring, same-timestamp replace, max-volume scaling).

- a313aaa: feat: TPO letters for the session-split Market Profile

  - **`setMarketProfileConfig({ splitBySession: true, letters: true })`** renders
    the classic TPO letter columns (A, B, C…) per session instead of solid
    histogram bars — each bracket is a letter placed in every price bucket it
    traded. Value-area rows use the accent colour; the renderer auto-falls back
    to bars when bucket rows are too short to print legible glyphs.
  - Pure, tested helpers exported from `@tradecanvas/core`: `tpoLetter(index)`
    (A–Z then a–z, wrapping) and `assignSessionLetters(bars, min, max, buckets)`.
    Settings sheet gains an "MP letters (TPO)" toggle.

- 1022caf: feat: session-segmented Market Profile (split mode)

  - **`computeSessionProfiles(bars, priceMin, priceMax, opts)`** (core, pure) —
    splits bars into calendar-day sessions and returns a TPO profile per session,
    all sharing the same price window so they align on a common axis. Fully
    tested.
  - **Split rendering**: `setMarketProfileConfig({ splitBySession: true })` draws
    one mini-histogram per session anchored under its bars (each with its own
    value area and POC line) instead of a single merged profile — the classic
    split-profile view. Toggle from the settings sheet ("MP split by session").

- 0f5ea5c: feat: Market Profile (TPO)

  - **`computeMarketProfile(bars, priceMin, priceMax, opts)`** (core, pure) — a
    time-at-price histogram where each bar contributes one TPO to every price
    bucket its [low, high] range touched. Returns the Point of Control (busiest
    price) and the value area (the smallest band, grown out from the POC by the
    heavier neighbour, holding `valueAreaPct` — default 70% — of all TPOs).
  - **`MarketProfileRenderer`** draws it as a left-pinned histogram (so it can sit
    alongside the right-pinned Volume Profile), value-area rows highlighted, a
    dashed POC line. Rebins against the visible range on pan/zoom.
  - **Stats readout**: a compact POC / VAH / VAL label, dotted value-area
    boundary lines, and `chart.getMarketProfileStats()` returning the live
    `{ poc, vah, val, valueAreaPct }`. Toggle the label with
    `setMarketProfileConfig({ showStats: false })`.
  - **Chart API**: `setMarketProfileVisible()` / `isMarketProfileVisible()` /
    `setMarketProfileConfig()` / `getMarketProfileStats()`, plus a
    "Market Profile (TPO)" toggle in the widget settings sheet. (Footprint charts
    need per-trade bid/ask data and are out of scope for an OHLCV library.)

- 17cfd53: feat: market-structure labels (HH / HL / LH / LL)

  - Swing markers can now show market-structure labels — each pivot is tagged
    HH/LH (higher/lower high) or HL/LL (higher/lower low) against the prior
    same-type pivot, the read traders use to judge trend structure. Enable with
    `setPivotMarkersConfig({ structureLabels: true })` or the "Swing structure"
    settings toggle. Pure, tested `classifyPivots()` exported from
    `@tradecanvas/core`.

- a160c43: feat: mobile / touch pass

  - **Long-press tooltip pin** — press-and-hold (~500 ms with < 8px movement) on
    the chart pins an OHLC tooltip at the bar under your finger, the mobile
    equivalent of Alt+click on desktop. Cancelled by movement, by a second
    finger landing, or by `Esc`.
  - **Touch axis-drag scaling** — single-finger drag inside the price-axis
    strip (right) or time-axis strip (bottom) scales that axis exactly like
    the desktop mouse-drag gesture. No more "I can only zoom with pinch."
  - **Bottom-sheet modals** — under 640 px viewports, settings / hotkey sheet /
    command palette / symbol search slide up from the bottom with a grab handle
    and `env(safe-area-inset-bottom)` padding for the iPhone home indicator.
    Hotkey sheet collapses to a single column. Sheet width is full-viewport,
    border-radius only on the top corners.
  - **Bigger touch targets** under 768 px — toolbar height 40→44 px, buttons
    pad up to 40 px square. Apple HIG-compliant.
  - **Hotkey sheet** now documents the touch gestures alongside keyboard
    shortcuts.

- e1a0b47: feat: multi-timeframe moving average indicator

  - New `mtfma` overlay indicator plots a moving average from a higher timeframe
    on the current chart (e.g. the daily 50-MA while viewing 1h bars). Base bars
    are grouped into higher-timeframe buckets and only _completed_ HTF closes are
    averaged, so the line steps at each boundary and **never repaints**.
    Configurable `period` and `timeframe` (editable from the indicator settings
    dialog). Registered in the indicator menu and tested.

- 5994fe4: feat: object tree panel (layers manager)

  - **Layers button + object-tree panel** in `ChartWidget` — lists every active
    indicator and drawing on the chart. Indicators can be removed; drawings get
    per-item show/hide, lock/unlock, and delete, all reflected live. Refreshes on
    drawing/indicator add & remove. Default on; opt out with `objectTree: false`.
    Bottom-sheet on phones.
  - **Per-drawing core API** — `DrawingManager.setDrawingVisible(id, v)` /
    `setDrawingLocked(id, v)` (single-item, alongside the existing bulk
    operations), surfaced on `Chart` as `setDrawingVisible` / `setDrawingLocked`.

- a160c43: feat: strategy performance dashboard

  - **`PerformanceDashboard`** — a composed, themed dashboard rendered from a
    backtest result (structurally any `{ equityCurve, metrics }`, e.g. the
    output of `@tradecanvas/analytics` `Backtester.run()`). One call builds a
    headline stats strip (total return, CAGR, Sharpe, Sortino, max drawdown,
    win rate, profit factor, trades), an equity curve, an underwater drawdown
    panel, and a calendar monthly-returns heatmap. Responsive grid, light/dark
    aware, `update()` / `setTheme()` / `destroy()`.
  - **Pure derivations exported** for custom layouts: `computeMonthlyReturns`,
    `computeDrawdownCurve`, `toEquityPoints`, `selectKeyStats`. Monthly returns
    are chained off the prior month's close so the heatmap reads as sequential
    monthly performance.

- 3ee8efb: feat: prior-period levels (PDH / PDL / PDC)

  - Draw the prior day's or week's high, low, and close — plus the current
    period's open — as labelled horizontal lines (PDH/PDL/PDC + Day Open, or the
    weekly PWH/PWL/PWC). The intraday support/resistance levels traders watch.
  - **Chart**: `setPeriodLevelsVisible()` / `setPeriodLevelsPeriod('day'|'week')`,
    with a settings-sheet toggle + basis selector. Pure, tested
    `computePeriodLevels(bars, period)` exported from `@tradecanvas/core`.

- bf54565: feat: price scale modes (regular / log / percentage / indexed-to-100)

  - **`chart.setScaleMode(mode)` / `getScaleMode()`** — switch the price axis
    between `regular`, `logarithmic`, `percentage`, and `indexedTo100`. Regular,
    percentage, and indexed share linear geometry; percentage labels show the %
    change from the first visible bar, indexed rebases that bar to 100. Logarithmic
    keeps the existing log geometry.
  - **Settings panel** now offers a "Price Scale" selector (replacing the Log
    Scale toggle); the legacy `logScale` flag stays mirrored for persisted
    layouts, and `setLogScale()` / `isLogScale()` keep working.
  - **`formatPriceScaleLabel()`** exported from `@tradecanvas/commons`, plus
    `PriceScaleMode` and `ViewportState.scaleMode` / `scaleBaseline`. The chart
    sets the baseline (first visible bar's close) each frame.

- 226e12c: fix: review-pass hardening of click, alert, and bracket code

  - **Spurious clicks**: resetting click-tracking state in `onMouseLeave` so a
    press that drifts out of the canvas and releases outside no longer fires a
    ghost `click` / `barClick` (and stray replay-seek).
  - **Bar mapping**: the new click handler now uses the canonical `xToBarIndex`
    (accounts for chart-rect offset and bar centering) so the clicked bar matches
    the crosshair and drawings.
  - **Bracket on touch**: touch events route to the trading manager, so the
    bracket handles (and order/position lines) are draggable on mobile.
  - **Alert level conditions**: `greaterThan` / `lessThan` are now edge-triggered
    — they fire once on entering the condition (immediate fire preserved if
    already past the level) instead of every tick; repeating alerts re-arm once
    the value leaves the level.
  - **Alert context switches**: `AlertManager.clearLastValues()` is called on
    `setData` so indicator-channel alerts don't cross against a stale previous
    value after a symbol/timeframe change.
  - **Alert persistence**: `repeating` is now saved/restored, and price-0 alerts
    (e.g. oscillator `> 0`) are no longer dropped on load.
  - **Bracket defaults**: stop distance is floored so a zero entry price can't
    collapse SL/TP onto entry.
  - **Alert sources**: multi-output indicator lines (MACD, Stochastic) are
    discovered from the latest series point so all lines are offered.

- dcacc5b: feat: regular-trading-hours session shading

  - Dim bars outside the regular session (pre/post-market or the overnight break)
    with a translucent overlay so the cash session stands out. Defaults to US
    equity RTH (09:30–16:00 ET); the window is configurable in minutes-of-day plus
    a timezone offset and handles overnight sessions (end < start).
  - **Chart**: `setSessionShadingVisible()` / `setSessionShadingConfig()`, with a
    settings-sheet toggle. Pure, tested `isRegularSession` / `minuteOfDay` helpers
    exported from `@tradecanvas/core`.

- 16ecd48: feat: Session VWAP indicator

  - New `svwap` overlay — a volume-weighted average price that resets at the
    start of each calendar day (UTC), the way intraday traders read VWAP.
    Distinct from the cumulative `vwap` (never resets) and `avwap` (manual
    anchor); the line breaks cleanly at each session boundary. Registered in the
    indicator menu; tested.

- a3de054: feat: tuning sliders in the settings sheet

  - The chart-settings sheet gains range sliders to tune the profile/heatmap
    overlays live: **Market Profile buckets** (8–200) and **opacity**, and
    **liquidity heatmap opacity** — no code needed. Built on a new reusable
    `rangeRow` settings control with a live value readout.

- de4457c: feat: shareable view deep-links

  - Encode the full widget view — symbol, timeframe, chart type, price-scale
    mode, indicators (with params), and drawings — into a compact, URL-safe
    token. New `widget.exportState()` / `importState()` / `copyShareLink()`, and a
    "Share View (copy link)" command-palette action. With the new `shareUrl: true`
    option the widget restores a `#tcw=<token>` URL hash on load.
  - Pure, tested codec (`encodeWidgetState` / `decodeWidgetState`, base64url +
    versioning, unicode-safe, null on malformed) plus `readShareHash` /
    `buildShareUrl` helpers.

- 5e9ab8c: feat: swing / pivot markers

  - Mark fractal swing highs and lows with small triangles (▼ above a confirmed
    pivot high, ▲ below a pivot low) — the market-structure points traders read.
    Strength is configurable (how many bars must be lower/higher on each side),
    with optional price labels. `setPivotMarkersVisible()` /
    `setPivotMarkersConfig()` + a settings-sheet toggle and strength slider.
  - Pure, tested `findPivots(data, left, right)` exported from `@tradecanvas/core`
    (strict comparison so ties / plateaus don't register, unconfirmed tail pivots
    omitted).

- a160c43: feat: client-side timeframe resampling

  - **`resampleOHLCV(bars, target)`** — aggregate a finer OHLCV series into any
    coarser timeframe (1m → 5m / 15m / 1h / 4h / 1D / 1W / 1M …). Open = first,
    high/low = extremes, close = last, volume = sum. Calendar-aware bucketing:
    intraday and daily frames anchor to UTC epoch boundaries, weeks to Monday
    (configurable via `weekStartsOn`), months/quarters/years to calendar
    boundaries. Input bars are never mutated.
  - **`inferTimeframeMs(bars)`** — detect the source bar spacing from the median
    gap, robust to weekend/halt gaps.
  - **`canResample(sourceMs, target)`** — guard against accidental upsampling.
  - **`timeframeBucketStart(time, tf, weekStartsOn?)`** exported from
    `@tradecanvas/commons` — the calendar-aware bucket anchor used by resampling.
  - **Widget integration** — `ChartWidget` now resamples locally when the
    timeframe buttons are clicked and no live adapter is attached: one loaded
    dataset drives every resolution, no refetch. New `widget.setData(bars)`
    registers the finest-resolution base series; opt out with
    `resampleTimeframes: false`. New `weekStartsOn` widget option.

- 8f69419: feat: timezone-aware time axis + crosshair

  - Time-axis labels, the timezone badge, and the crosshair time pill can now
    render in a fixed UTC offset instead of only the browser-local zone — handy
    for trading a market in its exchange time. `chart.setTimezoneOffset(minutes |
null)` (e.g. -300 for EST, 330 for IST, null for local), with a Timezone
    selector in the settings sheet.
  - Pure, tested `timeParts(timeMs, tzOffsetMinutes)` and `tzLabel()` helpers in
    `@tradecanvas/commons` (handles negative offsets that wrap the day and
    fractional offsets like +5:30).

- d9b3ed8: feat: Volume Delta panel indicator

  - New `voldelta` panel indicator approximates directional volume from OHLCV:
    bars closing up contribute positive volume, down bars negative.
    `mode: 0` renders the per-bar delta histogram (green/red), `mode: 1` the
    cumulative delta. Registered in the indicator menu; tested. (A true
    tick-by-tick delta needs per-trade bid/ask data, out of scope for OHLCV.)

- Updated dependencies [6646fa0]
- Updated dependencies [51b6552]
- Updated dependencies [ae46413]
- Updated dependencies [053ef97]
- Updated dependencies [d7d777f]
- Updated dependencies [c97c785]
- Updated dependencies [358e636]
- Updated dependencies [1d2b9bc]
- Updated dependencies [7991e7c]
- Updated dependencies [a313aaa]
- Updated dependencies [1022caf]
- Updated dependencies [0f5ea5c]
- Updated dependencies [17cfd53]
- Updated dependencies [a160c43]
- Updated dependencies [e1a0b47]
- Updated dependencies [5994fe4]
- Updated dependencies [3ee8efb]
- Updated dependencies [bf54565]
- Updated dependencies [226e12c]
- Updated dependencies [dcacc5b]
- Updated dependencies [16ecd48]
- Updated dependencies [5e9ab8c]
- Updated dependencies [a160c43]
- Updated dependencies [8f69419]
- Updated dependencies [d9b3ed8]
  - @tradecanvas/commons@0.10.0
  - @tradecanvas/core@0.10.0

## 0.9.0

### Minor Changes

- feat: axis-drag scaling, measure tool, symbol search + premium CSS

  - **Axis-drag scaling**: drag the price axis vertically to compress/expand the
    price scale (disables auto-scale); drag the time axis horizontally to zoom.
    Double-click the price axis to re-enable auto-scale; double-click the time
    axis to fit all data. Cursor changes to `ns-resize` / `ew-resize` over the
    respective strips.
  - **In-canvas axis polish**: price + time axes now render with subtle dividers,
    thin tick notches, and refined typography weight — drops the heavy per-label
    background rectangles for a cleaner feel.
  - **Widget CSS refresh**: new design tokens (typography, motion, elevation,
    shape), Inter + JetBrains Mono stacks, smooth cubic-bezier transitions,
    refined hover/active/focus states, subtle gradient toolbar/sidebar surfaces,
    larger radii on modals/command palette, animated `connected` status pulse,
    refined scrollbars, reduced-motion support.
  - New `Viewport.scalePriceRange(factor)` and `AxisDragHandler` exports for
    consumers building custom axis interactions.
  - **Measure tool**: hold <kbd>Shift</kbd> and drag on the chart to draw a
    transient ruler showing bar count, time span, price Δ, and %. Exported as
    `MeasureOverlay` from `@tradecanvas/core` (lives next to the existing
    click-anchored `MeasureTool` drawing — they coexist).
  - **Symbol search modal**: clicking the toolbar symbol (or pressing
    <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>P</kbd>) opens a fuzzy-search picker over
    the configured `symbols[]`. Replaces the previous click-to-cycle behavior,
    which broke down past 3-4 symbols. New `widget.setSymbols(string[])` API
    updates the catalog at runtime.
  - **Strategy library**: four reference strategies under
    `@tradecanvas/analytics` — `smaCrossStrategy`, `rsiReversionStrategy`,
    `donchianBreakoutStrategy`, `bollingerReversionStrategy`. All return a
    `StrategyFn` ready to feed `Backtester.run()`.
  - **Hotkey sheet**: press <kbd>?</kbd> in the widget to open a categorized
    keyboard-shortcut reference (search, chart manipulation, drawing, keyboard
    navigation).
  - **Replay scrubber UI**: toolbar play button toggles a floating bottom
    scrubber bar with play/pause, step-back/step-forward, draggable progress
    scrubber, and a speed select (0.5×–100× bars/sec). Drives the existing
    `chart.replay*()` API and restores the original data series on exit.
    `ReplayManager.seekTo` now emits a synchronous `bar` event so seeking while
    paused immediately repaints the chart slice.
  - **Monte Carlo simulation** (`runMonteCarlo`): shuffles realised trade order
    N times to expose path-dependence. Returns per-step P5/P25/P50/P75/P95
    equity bands, final-equity percentiles, probability-of-profit, and
    worst-case max drawdown across the runs. Deterministic with a seed.
  - **Saved layouts**: opt-in widget option `persistLayouts: true` snapshots
    per-symbol chart type + indicators + drawings + alerts into localStorage
    and re-applies them when the user switches back. `widget.clearSavedLayout()`
    resets a saved entry. Default key prefix `tcw:layout:{symbol}`.
  - **Pinned tooltip**: Alt/Option-click the chart to anchor an OHLC tooltip
    at the hovered bar. The live crosshair tooltip then shows the price / %
    / bar-count delta to the pinned bar. Esc unpins. New `PinnedTooltip`
    export from `@tradecanvas/core`.
  - **Hover axis labels**: Pill badges follow the crosshair
    on the right axis (current price under cursor) and the bottom axis
    (current time). Rendered with inverted theme colors + a triangular notch
    pointing at the crosshair line. Painted on the UI layer so they always
    sit on top of the static axis labels.
  - **Bar hover highlight**: a subtle translucent column behind the crosshair
    marks which bar the cursor is on — much easier to read in dense candle
    charts.
  - **Volume Profile**: optional horizontal histogram of traded volume
    bucketed by price over the visible range, with point-of-control
    highlighting. Toggleable via the new `chart.setVolumeProfileVisible()`
    API and the widget settings sheet (off by default).
  - **CSV / JSON drag-and-drop**: drop an OHLCV file onto the chart and it
    loads instantly. Parser auto-detects delimiter (`,` `;` tab `|`), header
    vs. headerless, ISO timestamps vs. unix s/ms, object-of-rows vs.
    array-of-arrays JSON, sorts ascending, and de-dups same-timestamp rows.
    Exported as `parseOHLCV` + `DragDropImporter` from `@tradecanvas/chart`.
    Enabled by default in the widget — opt out with `dragDropImport: false`.
  - **Watchlist sidebar**: opt-in right-side panel listing the widget's
    symbols with last price, % change, and a mini sparkline. Click a row to
    switch symbol. Active symbol updates from the live stream; other rows
    can be fed from your own WebSocket via `widget.setWatchlistEntry()`.
    Enable with `watchlist: true`.
  - **Day-separator dividers**: time-axis-area faint vertical lines at day
    boundaries, heavier at week/month/year boundaries with inline date
    labels. Auto-suppressed on daily-or-coarser timeframes so weekly charts
    don't paint a wall of lines.
  - **Toasts**: widget now has a `toast(msg, kind?)` helper for transient
    feedback (used by the drag-drop importer; available to apps).

### Patch Changes

- Updated dependencies
  - @tradecanvas/commons@0.9.0
  - @tradecanvas/core@0.9.0

## 0.8.2

### Patch Changes

- @tradecanvas/commons@0.8.2
- @tradecanvas/core@0.8.2

## 0.8.1

### Patch Changes

- Fix: `features.tradingContextMenu` flag is now wired through to the actual contextmenu handler.

  Previously the flag existed in `FeaturesConfig` but the right-click handler in `InteractionManager` always called `preventDefault()` and routed to the trading manager, regardless of whether the custom menu would render. The result: setting `tradingContextMenu: false` (or any config that keeps the trading subsystem on but the menu off) suppressed the native browser context menu without showing a replacement, leaving users with no right-click affordance at all.

  The fix:

  - `Chart.ts` now passes `features.tradingContextMenu` into the `TradingManager` config (`contextMenu.enabled`).
  - `InteractionManager.onContextMenu` only calls `preventDefault()` when the trading context menu actually opens.

  Projects that don't use trading can now opt out cleanly:

  ```ts
  new Chart(host, { features: { trading: false } }); // no trading at all
  new Chart(host, { features: { tradingContextMenu: false } }); // keep orders/positions, drop the menu
  ```

  In both cases, native browser right-click works on the chart as expected.

- Updated dependencies
  - @tradecanvas/core@0.8.1
  - @tradecanvas/commons@0.8.1

## 0.8.0

### Minor Changes

- 1a9fce1: Strategy & pro charting release.

  **New package**: `@tradecanvas/analytics` (private, source-only for now) — `Backtester`, `Portfolio`, `computeRiskMetrics`, plus configurable `Commission` and `Slippage` models. Bar-by-bar execution model where strategies place orders on bar N that fill on bar N+1; emits a typed `BacktestResult` with fills, closed trades, an equity curve, and summary metrics (Sharpe, Sortino, Calmar, CAGR, max drawdown, win rate, profit factor, expectancy).

  **Replay mode**: new `ReplayController` in `@tradecanvas/core` plays a historical `DataSeries` forward at controlled speed with start / pause / resume / step / seek / setSpeed. Decoupled from `Chart` so it can drive both UI replay and headless backtests.

  **Pro charting**:

  - New `equivolume` chart type (full-range boxes with width proportional to volume share, colored by close vs prior close).
  - New `fibTimeZones` drawing tool (vertical Fibonacci interval projections from a two-anchor time span).

  **API additions**:

  - `ReplayController(opts)` with `ReplayEventMap` (`bar`, `finished`, `stateChange`)
  - `EquivolumeRenderer` exported from `@tradecanvas/core`
  - `FibTimeZonesTool` exported and registered by `registerBuiltInDrawingTools`
  - `'equivolume'` added to `ChartType`; `'fibTimeZones'` added to `DrawingToolType`
  - Widget catalog (`CHART_TYPES`) lists Equivolume

### Patch Changes

- Updated dependencies [1a9fce1]
  - @tradecanvas/commons@0.8.0
  - @tradecanvas/core@0.8.0

## 0.7.1

### Patch Changes

- Fix: drawings drift after timeframe / symbol switch

  Drawings now store anchors as real timestamps instead of fragile bar indices,
  so they keep pointing at the same wall-clock time when the bar series changes
  (timeframe switch, symbol switch, etc.) — the behaviour traders expect.

  **Implementation**

  - `ViewportState` gained an optional `data?: ReadonlyArray<{ time: number }>`
    field. When set, `anchor.time` is interpreted as a real timestamp; otherwise
    it falls back to bar-index semantics for backward compatibility with custom
    callers / plugins that don't inject data.
  - New helpers in `@tradecanvas/core`: `timeToX`, `xToTime`, `resolveBarIndex`.
    Drawing base + tools use these instead of the raw `barIndexToX` / `xToBarIndex`.
  - `Chart` injects `data` into the viewport for both render and interaction
    paths (drawing creation, drag, resize, hit-test), so all flows agree on the
    same anchor format.
  - `DrawingManager.setDrawings()` auto-migrates legacy bar-index anchors to
    timestamps on load (heuristic: `time < 1e9` → bar index, upgraded via
    `data[idx].time`). Existing persisted drawings keep working.
  - `duplicateDrawing()` offsets by 3 × median bar interval (in time units)
    instead of `+3` literal — copies remain visually distinct on any timeframe.
  - `Measure` and `DateRange` tools compute the "X bars" label via resolved
    bar indices so the count reflects the active timeframe.

  **No public API breaks** — the change is additive (new optional field, new
  helpers). Custom drawing plugins that read `state.anchors[i].time` directly
  should call `resolveBarIndex(time, viewport)` to convert to a bar index.

- Updated dependencies
  - @tradecanvas/core@0.7.1
  - @tradecanvas/commons@0.7.1

## 0.6.0

### Minor Changes

- 1333b7d: Expand indicators, chart types, trading overlay customization, and harden type safety.

  **New indicators (7)**

  - `HullMAIndicator` (overlay) — low-lag WMA-of-WMA-diff
  - `PivotPointsIndicator` (overlay) — Classic S3/S2/S1/PP/R1/R2/R3, configurable lookback
  - `AnchoredVWAPIndicator` (overlay) — VWAP that resets at a chosen `anchorTime`
  - `ZigZagIndicator` (overlay) — swing-pivot connector with deviation threshold
  - `LinearRegressionChannelIndicator` (overlay) — least-squares fit + std-dev bands
  - `AwesomeOscillatorIndicator` (panel) — momentum histogram with up/down coloring
  - `ChaikinOscillatorIndicator` (panel) — EMA(ADL, fast) − EMA(ADL, slow), exposes ADL

  **New chart type**

  - `'rangeBars'` and `toRangeBars` transform — fixed price-range bars (each bar's high − low equals a configured range)

  **Trading overlay customization (additive, no breaking changes)**

  - `TradingPosition.closedQuantity` — partial-close visualization on the position zone
  - `TradingConfig.pnlThresholds: PnLThreshold[]` — multi-stop color gradient driven by live P&L
  - `TradingConfig.positionLabel: string | (ctx) => string` — token templating (`{side}`, `{qty}`, `{openQty}`, `{closedQty}`, `{entry}`, `{price}`, `{pnl}`, `{pnlPct}`, `{pnlSign}`)

  **Web Worker indicator pipeline**

  - New `IndicatorWorkerHost` (main-thread façade) + bundled `indicator.worker.js` entry that registers all 33 built-in indicators
  - Promise-based `host.calculate(indicatorId, config, data)` offloads heavy compute off the render loop
  - Pass `null` instead of a worker for the synchronous fallback path (SSR, tests, safety net)
  - Per-request timeout, `ping()` health check, `terminate()` rejects pending requests cleanly

  **Type safety**

  - New `getNumberParam` / `getIntParam` helpers exported from `@tradecanvas/core`
  - All 25 existing indicators migrated to the helpers — invalid params (NaN, Infinity, missing keys, non-numeric strings) now fall back to documented defaults instead of silently propagating to calculations
  - `BinanceAdapter` REST and WS payloads now flow through typed `parseRestKline` / `parseWsKline` validators; `any[]` and `any` casts are gone
  - `TextAnnotationTool` text resolution moved to a pure `resolveAnnotationText` helper (no more `as string` cast)
  - `ChartStateManager.deserialize` validates the parsed shape — malformed drawings/orders/positions/indicators are filtered, missing or wrong-typed viewport fields fall back to defaults

  **Internal refactor**

  - `WidgetStyles.ts` (764 LOC of CSS-in-string) extracted into a sibling `WidgetStyles.css` file, imported via Vite's `?raw` query and inlined at build time. The TS shim is now 31 LOC; CSS is editable as CSS (syntax highlighting, linting). Public API (`injectWidgetStyles` / `removeWidgetStyles`) unchanged.
  - Chart-type dispatch (`createChartRenderer` and `getDisplayData`) extracted from `Chart.ts` into a new `ChartTypeStrategy` module with `createRendererFor`, `transformDisplayData`, and `isTransformedChartType` helpers. `Chart.ts` shrinks by ~60 LOC; adding a new chart type now means editing one focused module.
  - Removed duplicate `timeframeToMs` private method from `Chart.ts`; uses the shared helper from `@tradecanvas/commons`.

  **Test coverage**

  - 141 tests across 21 files (Vitest scaffolded in `@tradecanvas/core`)
  - New coverage for: 9 indicators, range-bar transform, trading position formatting, drawing-tool hit-test geometry, `DrawingManager` CRUD, Binance kline parsers, `ReconnectManager` backoff/cap/give-up, `TickAggregator` (tick + pre-formed-bar paths, ring buffer), `ChartState` JSON + localStorage round-trip
  - CI workflow added under `.github/workflows/test.yml` (Node 20.19, pnpm 9.15, builds commons, runs `pnpm test`)

### Patch Changes

- Updated dependencies [1333b7d]
  - @tradecanvas/commons@0.6.0
  - @tradecanvas/core@0.6.0

## 0.5.0

### Minor Changes

- Broker integration API improvements — typed events, timestamp normalization, setTimeframe, DARK_TERMINAL theme.

  ## Features

  **Typed event payloads** — `chart.on('orderModify', e => e.payload.orderId)` now infers the correct payload type via `ChartEventMap`. No more runtime guards or `as any` casts.

  **Timestamp normalization** — `normalizeBar()` converts wire format `{ t, o, h, l, c, v }` to `OHLCBar`. `normalizeBarTime()` auto-detects seconds vs milliseconds (`time > 1e12`).

  **`chart.setTimeframe(tf)`** — switch timeframes on an active stream without destroy/rebuild. Internally delegates to `switchStream()` with the stored symbol.

  **`chart.appendBars(bars)`** — bulk-append for reconnect catch-up. Recalculates indicators once instead of per-bar.

  **`chart.setStatusText("LIVE · 8ms")`** — display custom status in the chart legend area.

  **`chart.setCurrentPrice(price, pulseColor?)`** — optional pulse color parameter.

  **`DARK_TERMINAL` theme** — fintech terminal palette (#0E0E0E bg, #00FF87 bull, #FF3B4D bear, monospace font).

  **`DataAdapterEventType` exported** — adapters can now `implements DataAdapter` against the real contract.

  ## Documentation

  - JSDoc on `DataAdapter` interface clarifying observer pattern
  - `OHLCBar.time` documented as milliseconds

### Patch Changes

- Updated dependencies
  - @tradecanvas/commons@0.5.0
  - @tradecanvas/core@0.5.0

## 0.4.0

### Minor Changes

- Locale-aware number formatting + 4 critical bug fixes + 2 performance optimizations.

  ## Features

  **Locale-aware number formatting** — new `numberLocale` option on Chart (BCP 47 format):

  ```typescript
  const chart = new Chart(el, {
    chartType: "candlestick",
    numberLocale: "de-DE", // 65.234,00 instead of 65,234.00
  });

  // Change at runtime
  chart.setNumberLocale("vi-VN");
  ```

  Affects price axis, crosshair tooltip, indicator legend, and trading overlay values. Supports any valid BCP 47 locale (`en-US`, `de-DE`, `fr-FR`, `vi-VN`, `en-IN`, `ja-JP`, etc.).

  ## Bug Fixes

  - **Keyboard shortcuts were broken** — `KeyboardHandler` was constructed then discarded, so arrow keys, +/-, Home/End, and Space did nothing. Now properly wired to `window` with focus-aware handling (ignores input/textarea/contentEditable elements).
  - **Streaming indicators froze until bar close** — Moving averages, Bollinger Bands, RSI, etc. now update in real-time on every tick instead of only at bar close.
  - **StreamManager listener leak** — Adapter listeners accumulated across connect/disconnect cycles because unsubscribers weren't tracked. Now properly cleaned up.
  - **Price formatting lacked thousand separators** — `formatPrice()` now uses `toLocaleString` for readability (`65,234.00` vs `65234.00`).

  ## Performance

  - **Cached `getBoundingClientRect`** in `InteractionManager` — was called on every mousemove event. Now invalidated only on pointerdown, resize, and scroll. Significant reduction in layout flushes during pan and crosshair movement.
  - **Replaced `structuredClone`** in drag/resize hot paths with hand-rolled shallow clone (5-10x faster for the `DrawingState` shape).

### Patch Changes

- Updated dependencies
  - @tradecanvas/commons@0.4.0
  - @tradecanvas/core@0.4.0

## 0.3.0

### Minor Changes

- Add WaterfallChart and GaugeChart — two new finance-specific chart components.

  **WaterfallChart** — Visualize running totals with positive/negative contributions. Perfect for P&L attribution, revenue bridges, and cash flow analysis.

  ```typescript
  import { WaterfallChart } from "@tradecanvas/chart";

  new WaterfallChart(container, {
    data: [
      { label: "Start", value: 10000, type: "total" },
      { label: "Gain", value: 1850 },
      { label: "Loss", value: -620 },
      { label: "End", value: 11230, type: "total" },
    ],
    showValues: true,
    crosshair: true,
  });
  ```

  **GaugeChart** — Speedometer-style gauge for KPIs, risk scores, and sentiment indicators with colored zones and smooth value animation.

  ```typescript
  import { GaugeChart } from "@tradecanvas/chart";

  const gauge = new GaugeChart(container, {
    value: 72,
    min: 0,
    max: 100,
    label: "Fear & Greed",
    zones: [
      { from: 0, to: 25, color: "#ef4444" },
      { from: 75, to: 100, color: "#10b981" },
    ],
    animate: true,
  });

  gauge.setValue(85); // smooth animation to new value
  ```

  Both charts share the performant `BaseFinanceChart` infrastructure: DPR-aware canvas, auto-resize, theme switching, and batched path operations for efficient rendering.

### Patch Changes

- Updated dependencies
  - @tradecanvas/commons@0.3.0
  - @tradecanvas/core@0.3.0

## 0.2.0

### Minor Changes

- Add 4 finance chart components (SparklineChart, DepthChart, EquityCurveChart, HeatmapChart), client-side order matching engine with trade history, and comprehensive developer documentation.

  Features:

  - SparklineChart: tiny inline line/area chart for dashboards
  - DepthChart: bid/ask order book visualization with crosshair
  - EquityCurveChart: portfolio equity with drawdown shading and benchmark
  - HeatmapChart: colored cell grid with treemap layout
  - Order matching engine: auto-fills limit/stop orders with spread and commission
  - Trade history with win rate and PnL stats
  - Toast notifications for order fills and SL/TP triggers
  - Trade-on-chart via built-in right-click context menu
  - TC prefix on all generated IDs
  - Auto-scale includes overlay indicator values
  - StackBlitz interactive sandboxes (Vanilla JS, React, Svelte, Vue)
  - Panel indicators now render immediately (no interaction needed)

  Bug fixes:

  - Stop orders show correct STOP label
  - Fix workspace:\* deps in published packages

### Patch Changes

- Updated dependencies
  - @tradecanvas/commons@0.2.0
  - @tradecanvas/core@0.2.0
