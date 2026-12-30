---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

A filled shape no longer stops the chart being dragged: a mouse's press inside a filled rectangle, circle, ellipse, polyline or price and date range goes on to the chart, and the shape is taken by its border, its lines, its handles or a text written in it. A finger still takes it by its inside. A drawing also shows its handles under the pointer, before it is selected, and one drag from a handle reshapes it. A drawing tool of your own can tell its lines from its fill with `hitTestOutline`, and draw its handles alone in `renderHandles`.
