---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

A drawing, a signal marker, a mark or a trade is on its bar whether its time is in seconds or milliseconds, whichever the bars are in, and so is a time given to `goToTime`, `scrollTo`, `setVisibleRange`, `setCrosshairTime` and `replaySeekToTime`. One in the other unit than the bars was not drawn, with no word of why. The chart keeps a drawing's times in the bars' unit; markers, marks and trades are given back as they came. `timeInSeriesUnit(time, bars)` does the same for times of your own.
