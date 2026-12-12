---
'@tradecanvas/chart': patch
'@tradecanvas/core': patch
'@tradecanvas/commons': patch
---

A live tick no longer recomputes every bar of 20 more built-in indicators, the ones that carry a total or an average from each bar to the next: Accumulation/Distribution, Accumulative Swing Index, Anchored VWAP, Chaikin Oscillator, Elder Ray, Force Index, Keltner Channel, Negative and Positive Volume Index, Parabolic SAR, Percentage Price Oscillator, Price Volume Trend, Session VWAP, Smoothed Rate of Change, Supertrend, Triple EMA, TRIX, True Strength Index, Volume Delta and Williams A/D. Each keeps its state as it was before the last bar, and a tick takes that bar again from there: the steps all the bars take, so the same values to the last digit.

On 100,000 bars a tick of one of them took 1.6 to 8 ms and takes 0.0005 to 0.004 ms now; the saving grows with the history. What all the bars compute is unchanged, and takes as long as it did. A bar corrected before the last one is computed in full, as before.

`@tradecanvas/commons` exports `DAILY_SPACING_BARS`, the count of a series' first bars that `barsAreDaily` reads.
