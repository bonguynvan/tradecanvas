---
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

Three more built-in indicators. `addIndicator('squeeze')` marks the bars whose Bollinger Bands lie inside the Keltner Channel and draws the momentum beside them. `addIndicator('wavetrend')` is the WaveTrend oscillator with its signal line. `addIndicator('rvol')` weighs the day's volume so far against the average by the same time of day over the last days; `mode: 0` weighs each bar against those of its own time.
