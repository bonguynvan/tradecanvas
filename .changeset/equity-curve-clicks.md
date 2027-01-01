---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

`EquityCurveChart` answers a click and shows moments and stretches of time: `onPointClick` gives the curve's point nearest the click, `marks` are named lines up the plot (a rebalance, a deposit), and `spans` tint stretches of time (a drawdown picked out). `findDrawdowns(curve, { minDepthPct })` lists a curve's falls, each with its peak, its low, its depth in percent and when it was made good.
