---
'@tradecanvas/chart': minor
---

The legend shows the symbol's logo before its name, on a disc, when the symbol has one (`SymbolInfo.logo`: from the feed, `chart.setSymbolInfo`, or the `symbols` given to `ChartWidget`). A symbol without a logo looks as before.

- `chart.setSymbolLogo(address)` gives the logo yourself until the symbol changes, `null` for none. On a `ChartWidget`'s chart it stands over the one the widget's `symbols` give.
- `chart.setLegend({ showLogo: false })` leaves it out.
- A logo from another site has to be served with CORS headers, as one in a heatmap's cell does; without them it is not drawn, and the chart can still be saved as a picture.
