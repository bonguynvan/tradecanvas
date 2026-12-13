---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

A candle's wick and border in colours of their own. A script's candles take `wickColor` and `borderColor`, for every candle (`candles(title, { wickColor, borderColor })`) or for one bar (`.set(open, high, low, close, color, wickColor, borderColor)`): the wick is drawn over and under the body in its colour, and the border a pixel wide round the body, so a clear body with a border is a hollow candle. An indicator of one's own says the same in its plot's `candle` fields: `wickColor` and `borderColor` name the output fields that hold, on each bar, the place in the output's `palette` of each colour. A bar with neither is drawn as before.

`CandleOutput` gains `wickColors` and `borderColors`, once a bar has one.
