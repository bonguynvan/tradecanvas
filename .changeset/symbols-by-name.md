---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
---

Symbols named as a script runs: `request.bySymbol(interval, setup, options)` gives `read(bar, symbol)`, which reads a symbol named on the bar (a list an input gives, gone through on each bar) as `request.security` with `{ symbol }` does. The chart asks for each symbol once the script has named it, on any bar, and runs the script again when its bars come; bars it already holds are read at once.
