---
'@tradecanvas/core': patch
'@tradecanvas/chart': patch
---

A drawing's handles and its toolbar. Over a handle of the selected drawing the cursor says which way it goes: up and down or across for one that goes one way (the middle of a rectangle's side, a horizontal or a vertical line), the move cursor for one that goes anywhere; a tool of your own is read the same way, from its `moveHandle`. In the widget the toolbar over a selected drawing goes while a press on the chart is dragged and comes back when it ends, so it is never over what is dragged, and the place it was dragged to by its grip is kept in this browser for the next visit (a double-click on the grip forgets it).
