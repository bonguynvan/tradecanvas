---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

`entrance: true` brings a chart's first bars in from left to right over half a second, with the axes and the legend there from the start. It plays once, when the chart is first drawn, and not for a reader who asked for less motion; the chart draws no frame more than without it. Off by default in `Chart`, on in `ChartWidget`: `chartOptions: { entrance: false }` turns it off there.
