---
"@tradecanvas/core": patch
"@tradecanvas/chart": patch
---

With the liquidity heatmap on, the volume profile's rows are drawn whole in the theme's secondary text colour instead of the rising and falling candles' colours, which are the heatmap's bids and asks: the rows no longer read as more of the book. Before the heatmap has a book to draw, the profile keeps its colours. The pointer's layer is no longer painted again on each new bar when the book's card is off (`depthOverlay.readout: false`).
