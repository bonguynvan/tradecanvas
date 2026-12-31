---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

Moving the chart. New bars leave the newest one where it is on screen, wherever it was dragged to, where a chart more than two bars from its rest stood still. While the newest bar is off the plot, the widget has a button in the corner that glides back to it, on a phone too; `chart.isLatestBarVisible()` and `chart.scrollToEnd({ animate: true })` are for one of your own. `scalePriceOnly` (an option, `chart.setScalePriceOnly`, and "Scale to the price only" in the widget's settings and price axis menu) fits the price scale to the bars alone, so an average far from the price no longer presses them flat.
