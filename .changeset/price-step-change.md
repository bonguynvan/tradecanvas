---
'@tradecanvas/chart': minor
---

A price step that changes while the chart runs. An exchange changes a contract's price step with orders resting on the step before; given the symbol's details again (`setSymbolInfo`, or a feed's `symbolInfo` event), the chart followed in its grid and its scale, and now also in what it writes:

- A symbol that gives a `minTick` and no `pricePrecision` has its prices written in its step's decimals (a step of 0.000001 writes six), where they were written in the decimals of the range on view. That is every price the chart writes, as a `pricePrecision` would be; a step of 1 or 5 writes none, so give a `pricePrecision` where more are wanted.
- An order placed before the step grew rests off the new grid: its tag beside the price axis, its row in the widget's account panel and a fill's row write it whole, where the scale's decimals wrote a price it is not at (0.241375 as 0.24138). `chart.formatOrderPrice(price)` writes a price that way for a list of your own.
- The widget's account panel writes its rows again when the symbol's details or the market change, where it kept the old decimals until a bar or an order came.
- The widget's order ticket holds a price to the symbol's own step (`minTick`) as it does to a market's: a price typed off it, or left in an open ticket when the step changes, is named before the order goes, where it went out as it was.
- A price step of 1e-10 or less was read as having no decimals (`stepDecimals`), and `roundPrice` gave 0 for every price of such a symbol.
