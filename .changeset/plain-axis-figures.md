---
'@tradecanvas/core': patch
'@tradecanvas/chart': patch
---

The figures on the chart's axes are plain. The last price's tag, an indicator's, an order's and a pane's were written bold, the crosshair's price and time at 600, the scales' own labels at 500 and the figures of the card beside the crosshair at 500 and 600: a column of heavy type, each tag wider than the labels around it. They are all at 400 now; a tag's fill, its outline or a figure's colour says what it is. On the time axis a new day, month or year alone stays strong. The price axis is measured in the same plain font, so it is a few pixels narrower where a tag set its width. The card names the volume "Vol", as the legend does. `axisFigureFont` and `axisTagSize` are exported from `@tradecanvas/core` for what draws on an axis of its own.
