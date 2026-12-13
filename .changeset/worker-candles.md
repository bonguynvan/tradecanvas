---
'@tradecanvas/script': patch
---

A script's candles are drawn from a worker: a script that draws `candles()` and is run in a worker (`scriptWorkerIndicator`) drew nothing, because the page took the worker's first answer for one that broke the protocol (it did not know a candle's keys among a bar's values) and stopped the script. It reads them now and draws the candles as the same script does on the page.
