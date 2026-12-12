---
'@tradecanvas/chart': patch
'@tradecanvas/core': patch
---

A live tick no longer recomputes every bar of 33 more built-in indicators. Each is made of a fixed number of bars before a bar (a highest high, a sum, a simple or weighted average), so a tick now computes the end of the series alone, and gives the values all the bars give: Accelerator Oscillator, Aroon, Awesome Oscillator, Balance of Power, Chaikin Money Flow, Chande Momentum, Choppiness Index, Commodity Channel Index, Coppock Curve, Detrended Price Oscillator, Disparity Index, Donchian Channel, Ease of Movement, Hull Moving Average, Know Sure Thing, Linear Regression Channel, Money Flow Index, Moving Average Channel, Moving Average Double, Triple, Rainbow and Ribbon, Pivot Points, Price Oscillator, Qstick, Rate of Change, Relative Vigor Index, Standard Deviation, Standard Error Bands, Ultimate Oscillator, Volume Rate of Change, Vortex Indicator and Williams %R.

On 100,000 bars a tick of one of them took 2 to 35 ms and takes 0.002 to 0.025 ms now; the saving grows with the history, and is small on a few thousand bars. The moving-average sets, ribbon and rainbow set to exponential averages, and a Moving Average Channel drawn some bars back, are computed in full on a tick as before.
