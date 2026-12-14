---
'@tradecanvas/mcp': patch
---

The `custom_indicator` guide covers indicators written bar by bar with `@tradecanvas/script` (`defineScript`, `scriptIndicator`, `scriptWorkerIndicator`), and no longer offers a gradient, a candle's wick and border colours or a mark's word colours to `defineIndicator`, which gives no `palette`: they are shown on an `IndicatorBase` that returns one. It also names the descriptor's reads (`readsSymbol`, `symbolsOf`, `intervalsOf`, `readsChartColors`, `readsVisibleRange`), `ahead` and `host.alert`. A custom study being moved over (`custom_indicators_getter`) maps to a `defineScript` script, or an indicator plugin. The server's instructions mention `@tradecanvas/script`, and `list_finance_charts` names the counter-clockwise chart.
