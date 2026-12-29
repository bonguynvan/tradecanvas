---
'@tradecanvas/analytics': patch
---

A closed trade's `pnl` is after commission: its share of what opening the position cost, and what closing it cost. Before, a trade that lost money to its commission counted as a win, so `winRate`, `profitFactor`, `expectancy` and `runMonteCarlo` read too well beside `totalReturn`. `pnlPct` and the portfolio's realised P&L follow `pnl`, and `commission` holds both sides, where it held the closing fill's alone. Without a commission nothing changes. If you took `commission` off `pnl` yourself, stop: it is off already.
