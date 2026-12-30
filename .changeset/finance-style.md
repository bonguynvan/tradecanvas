---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

The finance charts and `PerformanceDashboard` have one new look: a slim gauge needle with its figure clear of it, rounded bars and rings with even gaps, areas that fade, parts that step back from the one under the pointer, and a readout and a legend with the figures in line. Some defaults change with it: a gauge's `thickness` is 0.1, a donut's `innerRadius` 0.66, a scatter's `maxRadius` 16, a waterfall's totals are grey and its connectors solid. `EquityCurveChart` takes `label`, the curve's own name, and `fillBase`, the value its area fills to (`0` for a drawdown).
