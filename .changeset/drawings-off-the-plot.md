---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

Drawings off the plot are not drawn, so a chart with hundreds of drawings in its past stays quick: with 1,000 of them, nine in ten off screen, they take 9 ms of a frame where they took 21. The labels of ranges, measures, info lines, forecasts and projections no longer stay at the plot's edge once their drawing has been scrolled away, and a text off the plot is no longer pressed where it was last seen. A drawing tool of your own says how far it draws with `area` (`DrawingPlugin`; `areaBy` in `DrawingBase`); without it, it is always drawn.
