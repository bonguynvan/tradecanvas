---
'@tradecanvas/chart': patch
'@tradecanvas/core': patch
'@tradecanvas/commons': patch
---

Bars stay in time order, and a few states no longer outlive what they belong to:

- `appendBar`, `appendBars` and `updateLastBar` place a bar by its time, as a stream's bar is placed. A bar at the last bar's time is that bar again, a later one is a new bar, and an older one is left out, price and all. Correct an older bar with `updateBar`. Give `updateLastBar` the forming bar at its own time, the time it opened: one stamped with each trade's time is now a new bar each time (a trade goes in with `updateLastBarFromTick`).
- `setData` given bars out of order puts them in time order, one per time; of two at the same time it keeps the one given last.
- A stream switched to another symbol or interval takes no bar or trade until the new series' history is in. Before, one the old series sent meanwhile was put on the end of the new one.
- `setSymbol` takes back the session phase that was said for the last symbol, as a stream's symbol change does.
- An alert that fired once, or ran out, stays done when its indicator is replaced and the alert moves to the new one; it keeps its id.
- A `pricePrecision` that is not a whole number of decimals from 0 to 16 (from a symbol or a market) is rounded into that range, where it threw from every price written.
- A script that names a symbol first on a bar a stream started (`request.bySymbol`) has that symbol asked for (`symbolSeriesRequest`).
- An equity curve with a time no date can be draws, with no date written for it.
