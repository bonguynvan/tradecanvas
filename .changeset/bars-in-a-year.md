---
'@tradecanvas/analytics': patch
---

Sharpe and Sortino are annualized by the bars a year really has when `periodsPerYear` is left out. On a market open around the clock, 5m, 15m and 4h bars were taken for 15m, hourly and daily ones, which gave 0.58, 0.50 and 0.34 of the right value. Any intraday length is read from the times now, and a stock's nights and weekends are left out: its bars count the market's usual day on 252 days. Daily, weekly and monthly bars are as they were.
