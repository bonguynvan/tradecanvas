---
"@tradecanvas/commons": minor
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
---

`chart.replaceIndicator(plugin)` puts a new version of an indicator in the place of the old in every instance, as one edited and run again: the instance keeps its id, pane, size, order, style, levels, visibility and the inputs the new version takes, and the alerts and indicators on its lines follow each line by its title. An output that comes later (`IndicatorOutput.pending`) takes the place once it is in; the old one is drawn till then. `indicatorChange` says `'plugin'`, with the lines that are gone in `lostLines`. A plugin registered over while an indicator is still drawn by it stays connected until nothing draws it.
