---
'@tradecanvas/chart': patch
'@tradecanvas/core': patch
---

A live tick no longer recomputes every bar of 22 more built-in indicators. Twenty-one carry a smoothed average, a trailing stop or the last values of a line from each bar to the next: Alligator, Average Directional Index, Binary Wave, Chaikin Volatility, Chandelier Exit, Chop Zone, Connors RSI, Fisher Transform, Guppy Multiple Moving Average, Klinger Oscillator, Mass Index, MTF Moving Average, Pretty Good Oscillator, Relative Momentum Index, Relative Volatility Index, Schaff Trend Cycle, SMI Ergodic, Sonar, Stochastic Momentum Index, Stochastic RSI and Volatility Index. Each keeps its state as it was before the last bar, and a tick takes that bar again from there: the steps all the bars take, so the same values to the last digit. Ichimoku Cloud computes the end of the series alone, the lagging span of the bar the displacement back with it.

On 100,000 bars a tick of one of them took 1 to 40 ms and takes 0.001 to 0.005 ms now (Ichimoku 0.03 ms); the saving grows with the history. What all the bars compute is unchanged. Computed in full on those bars, the 22 take 239 ms between them where they took 281: Average Directional Index, Alligator, Relative Volatility Index, Binary Wave and Guppy are faster, and six are slower by 0.4 to 3.4 ms (Stochastic RSI the most, 12.2 to 15.6 ms). A bar corrected before the last one is computed in full, as before.

ZigZag and Volume Profile are the two built-in indicators that still go through every bar on a tick: one pass each, under a millisecond on 100,000 bars.
