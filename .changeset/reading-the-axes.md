---
'@tradecanvas/commons': patch
'@tradecanvas/core': patch
'@tradecanvas/chart': patch
---

Reading the axes. On the time axis only the largest step on view is strong (a year among months, a month among days, a day among times), where every new day, month and year was: a daily chart's axis is no longer a row of bold day numbers. The time left in the bar has two digits of minutes (`04:25`), so its width holds as it counts down. A percent scale writes a fall with a minus sign (U+2212), as wide as the plus, and `formatPriceScaleLabel` returns it so. The crosshair's time writes the seconds of bars less than a minute apart, which read the same before, and the year of a bar that is not of the newest bar's year.
