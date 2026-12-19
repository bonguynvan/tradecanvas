---
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

A compare is changed from the legend: a compare line's row has a settings button with a menu to show it another way and to draw its line in another colour, and a compare that is an indicator offers the other ways in its more menu. `chart.setCompareColor(id, color)` redraws a compare line in another colour, told as `compareChange` with `change: 'color'`. Where the compare lines at their prices go is the widget setting `compareScale`, in the Settings and kept with the others. Compares are named alike in the legend: a symbol on its own scale or pane by its ticker, its price in a percent compare's decimals; a spread and a ratio by what they take from what ("BTCUSDT − ETHUSDT", "BTCUSDT / ETHUSDT"); a correlation of returns as the compare dialog names it.

A legend name too long for its row ends in an ellipsis before the row's buttons.
