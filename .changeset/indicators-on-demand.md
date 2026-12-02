---
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
---

A chart loads each built-in indicator's code the first time one is added, a layout's included: a page that shows two indicators downloads those two, and `new ChartWidget()` brings in 436 kB gzipped where it was 458. The indicator is listed, added and named at once, and its output is `pending` till its code is in. `await chart.whenIndicatorsReady()` waits for it, and `indicatorUpdate` fires as its values come. `Chart.preloadIndicators(ids?)` loads the code up front for every chart on the page; a chart made after it has the values as they are added. In `@tradecanvas/core`, `registerBuiltInIndicatorsOnDemand(engine)` registers them this way, `preloadBuiltInIndicators(ids?)` loads their code, and `IndicatorEngine.whenPluginsLoaded()` waits for it. `registerBuiltInIndicators` and `renderPriceChart` still have every built-in in at once.
