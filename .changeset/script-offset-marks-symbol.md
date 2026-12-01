---
"@tradecanvas/script": minor
---

`plot`, `shape` and `bgcolor` take `offset` (drawn so many bars on or back, past the last bar too) and `last` (only what the last so many bars set is drawn). Marks take `text`, `textColor` and a colour a bar (`mark.set(true, color)`), and the shapes `'cross'`, `'xCross'`, `'labelUp'` and `'labelDown'`. A script reads what is known of the symbol (`chart.symbol`), when the trading day starts (`chart.dayStart`) and the place of the last bar (`bar.lastIndex`). `request.security(interval, setup, { atClose: true })` gives a higher interval's value on the chart's bar that closes it, once that bar has closed, and its value may be more than a number.
