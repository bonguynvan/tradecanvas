---
"@tradecanvas/commons": minor
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
---

Indicators may draw past the last bar (`IndicatorOutput.ahead`, values at the bars after it), write by their marks (`text` and `textColor` on a markers plot) and mark with four more shapes: `'cross'`, `'xCross'`, and the labels `'labelUp'` and `'labelDown'`, which hold the words. They are told the chart's symbol (`config.symbol`: ticker, smallest step, currency and what else `setSymbolInfo`, the stream or `setMarket` says); one that says `readsSymbol: true` is computed again when it changes.
