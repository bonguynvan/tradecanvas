---
'@tradecanvas/script': minor
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

A script reads inside each bar: `request.lower('1m', setup, { symbol? })` gives each chart bar a list of the values of the lower interval's bars that start in it, in time order, `setup`'s sums run over them one after another; a bar of days or longer holds those of its period. The chart asks the app for those bars with `intervalSeriesRequest` (`{ interval, symbol? }`) and computes the script again when `chart.setIntervalSeries(interval, bars, symbol?)` gives them; `ChartWidget` fetches them from its adapter. An indicator of your own names what it reads with `intervalsOf(config)` and is given it as `context.intervalSeries(interval, symbol?)`; `renderPriceChart` takes them as `intervalSeries`.
