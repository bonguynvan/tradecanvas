---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

The price axis is clear of orders and positions at rest: the tag on an order's, a position's, a stop's or a target's line says its price when it is pointed at or tapped, and the price is on the axis while the line is dragged. `setTradingConfig({ axisPrices: 'always' })` keeps every one of them on the axis, as before.
