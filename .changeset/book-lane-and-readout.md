---
"@tradecanvas/commons": minor
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
---

The order book on the plot keeps its own lane by the price axis: the newest bars rest left of it (`depthOverlay.room: false` keeps the old layout) and the volume profile ends left of it. A card under the pointer reads the book's level there (side, price, size, total) and the liquidity heatmap's cell there (side, price, size, time); `depthOverlay.readout` and `readoutLabels` set it. The widget's heatmap switch says the heatmap builds from the moment the chart opens.
