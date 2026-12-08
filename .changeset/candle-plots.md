---
'@tradecanvas/script': minor
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

Candles an indicator draws of its own: a plot of `kind: 'candles'` draws a candle a bar from four fields, `key` the close and `candle: { open, high, low }` the rest (Heikin-Ashi of the prices in a pane, a spread's candles), coloured as any plot is; its pane is fitted to the highs and lows and its value is the close. A script draws them with `candles(title)` and `.set(open, high, low, close, color)`, with `offset` and `last` as a plot takes them.
