---
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
---

`chart.whenIndicatorsReady()` and `Chart.preloadIndicators(ids?)`: in 3.x a chart has every built-in indicator's code at once and both resolve at once. From 4.0 a chart will load each built-in's code the first time one is added, its output `pending` till then: awaiting `whenIndicatorsReady()` before reading an indicator's values keeps the read right through it. In `@tradecanvas/core`, `registerBuiltInIndicatorsOnDemand(engine)` registers the built-ins that way already, for an engine of your own, `preloadBuiltInIndicators(ids?)` loads their code, and `IndicatorEngine.whenPluginsLoaded()` waits for it. `@tradecanvas/core` is published a file per module, so that a bundler leaves out more of what a page never uses.
