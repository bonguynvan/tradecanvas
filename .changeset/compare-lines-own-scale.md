---
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
---

Compare lines at their own prices go on the left price scale. On a regular or logarithmic scale a compare line (`chart.addCompareSymbol`) is now read on the left price scale, which shows by itself, is fit to the compare lines alone and tags each one's latest close, and the price scale is left to the chart's own bars. A symbol far from the chart's price (ETH at 1,600 beside BTC at 45,000) was drawn on the one scale with the bars, as a flat line under them, with the bars squeezed into the top and the scale padded under zero. `chart.setCompareScale('right')` keeps them on the price scale with the bars, for symbols at the same prices; `getCompareScale()` says which. Rebased lines on a percentage or indexed-to-100 scale stay on that scale. The left scale takes no room under zero when nothing on it is under zero, for left-scale overlays too, and, with only compare lines on it, reads on a log scale or upside down when the price scale does. In `@tradecanvas/core`, `CompareRenderer.render` takes the scale its lines are read on, and `RenderContext.compareViewport` gives it.
