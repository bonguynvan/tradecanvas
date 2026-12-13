---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

Candles of an indicator's own drawn as OHLC bars. A script's `candles(title, { shape: 'bar' })` draws a bar on each bar in place of a candle: a line from the low to the high, a tick to its left at the open and one to its right at the close, as the chart draws its own bars. An indicator of one's own says the same on a candles plot of its descriptor (`candleShape: 'bar'`). Colours, a bar's own colour, `offset` and `last` are as a candle's.
