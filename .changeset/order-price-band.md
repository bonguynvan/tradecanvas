---
'@tradecanvas/chart': minor
---

The band an exchange takes limit orders in. A futures exchange takes a buy limit at a price or under and a sell limit at a price or over, both counted from the mark price and sent with its ticker: `chart.setOrderPriceBand({ maxBuy, minSell })` takes them (one side alone too; `null` takes them away), `getOrderPriceBand()` reads them back and `orderPriceBandChange` tells each change, each side as a price an order may be at (on the market's grid, from inside). The band is the symbol's: another symbol starts with none.

- A limit order dragged on the chart stops at its side's price, a stop-limit's limit with it; a stop order's own price is not held. With a ceiling and a floor for the day too, an order is held by whichever is nearer.
- `ChartWidget`'s order ticket shows both over its price (a press on one is the order's price), names a limit past its side's before the order goes, and follows the band as it moves without being drawn anew. A limit asked for from the chart's menu or the depth ladder past its side's is not sent, with a note.
- Fixed: with the order ticket in a dock shorter than its form, the line that says why the order cannot be placed sat beneath the ticket's foot; it stays in sight over it.
