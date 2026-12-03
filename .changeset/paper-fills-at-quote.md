---
"@tradecanvas/commons": minor
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
---

A paper account fills a market order at the quote: a buy at the ask, a sell at the bid, as the chart's buttons and the order ticket show it, where it filled at the last trade. A position closed or reversed by hand goes at the side that takes it out (a long at the bid). `PaperExecutionAdapter.setQuote({ bid, ask }, symbol?)` gives it the quote, and `null` takes it back; without both sides, or with a bid over its ask, a market order fills at the last price, as before. Limit orders, stops and what positions are worth stay on the last price. A chart tells the account connected to it the quote it shows, of the symbol it shows (`ExecutionAdapter.setQuote`, optional), and takes it back when another symbol is shown, when its stream is disconnected and during a replay.
