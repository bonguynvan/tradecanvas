---
'@tradecanvas/commons': minor
'@tradecanvas/chart': minor
---

Say where the market's day stands with `chart.setSessionPhase`: `'regular'`, `'premarket'`, `'postmarket'`, `'overnight'`, `'auction'`, `'closed'`, `'halted'` or `'maintenance'`, with a `reason` and an `until` if known. It wins over the symbol's hours: `ChartWidget`'s status bar and symbol info say it, a feed quiet in an auction, a halt or maintenance is not called stalled, and while trading is halted or in maintenance the order ticket sends no market order and a position is not closed or reversed, each with a note. Orders at a price still go. The phase is the symbol's: another symbol starts with none. `getSessionPhase()`, the `sessionPhaseChange` event, and `readSessionPhase` and `stopsMarketOrders` in `@tradecanvas/commons` come with it.
