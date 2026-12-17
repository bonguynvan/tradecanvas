---
'@tradecanvas/chart': patch
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

A percent price scale keeps its baseline while the chart is dragged. The baseline was the first bar on screen at every frame, so each time a bar crossed the left edge the percent labels, the percent compare lines and a pane in percent stepped to a new start, and the compare lines jumped about against the bars. It now stays at the bar it was on until the drag is over, a flick's coasting included, and then moves to the first bar on screen once. `PanHandler` takes an `onEnd` hook and gives `isPanning()`; `ViewportState.scaleBaseIndex` and `Viewport.setScaleBaseline(price, index)` name the bar the baseline is at, which `CompareRenderer` rebases on.
