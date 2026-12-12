---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

A plot's base, its joined dots and a line at its last value. A script's `plot(title, { kind: 'histogram', base: 50 })` grows its columns from 50, up from it and down from it, in place of zero, and its pane keeps 50 in view where it kept zero; an `'area'` with a `base` is shaded to it. `plot(title, { kind: 'dots', join: true })` draws a line through the dots too, broken where a bar has no value; the widget's indicator settings give that line a dash, as any line. `plot(title, { trackPrice: true })` draws a dotted line across the pane at the plot's last value, in the colour it has there: the last that has one among the last 500 places it draws, those past the last bar counted, and none when that value is off the pane.

An indicator of your own declares them on a plot the same way: `IndicatorPlot` gains `base`, `join` and `trackPrice`. `paneValueRange` and `paneLogRange` take `keep`, values kept in view as zero is, and `plotBases(plots)` names what a list's histograms grow from.
