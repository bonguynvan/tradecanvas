---
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
---

The legend's open, high, low and close are all in the bar's colour, a rise's or a fall's (`legend.upColor`, `legend.downColor`), where the close alone was. On a touch screen, where the four prices have no room beside the symbol's name, the legend shows the close and the change alone on one line (the volume after them where it fits), and everything while a bar is under the crosshair; `setLegend({ briefOnTouch: false })` wraps all four there as before. `coarsePointer()` is exported from `@tradecanvas/core`.
