---
'@tradecanvas/script': minor
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

A script reads the chart's colours (`chart.colors`: its theme's background and text) and the bars in view (`chart.visibleRange`: the times of the first and the last), and `bar.lastTime`. A script that reads the colours is run again in a new theme; one that reads the bars in view is told of them when it is added and a moment after the view stops moving, and run again then. An indicator of your own says `readsChartColors` or `readsVisibleRange` and reads `config.chartColors` or `config.visibleRange`.
