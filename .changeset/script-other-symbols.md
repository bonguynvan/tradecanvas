---
'@tradecanvas/script': minor
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

A script reads another symbol: `request.security(interval, setup, { symbol: 'ETHUSDT' })`, its bars cut into `interval`, or as they come with `null`, lined up with the chart's bars by time and read as a higher interval is (`atClose`, `live`); NaN while its bars are not there. The chart asks the app for them (`symbolSeriesRequest`) from the symbols the script's setup names, at most 40, and runs it again when `setSymbolSeries` gives them, also in a worker. An indicator of your own does the same with `symbolsOf(config)` and reads the bars in `calculate(data, config, context)` (`context.symbolSeries(symbol)`).
