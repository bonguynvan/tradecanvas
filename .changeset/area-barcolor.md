---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

Two plot kinds: `'area'`, a line with the space down to zero shaded under it, and `'barColor'`, which paints the price bars it has a value at in its colour (one a bar with `colorBy` or `paletteBy`), over candles and OHLC bars, right after them and under every indicator's lines. An overlay's render context carries the bars' shape (`barShape`), and `IndicatorLayer` gains `'bars'`.
