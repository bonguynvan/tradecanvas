---
'@tradecanvas/chart': minor
---

A fill has an id and is kept once, and a fill the exchange made to restate a position is told apart.

- `FillEvent.id`: the fill's own id as the broker gives it. A fill that comes again with an id the account was told already, of the same `symbol`, is left out (an execution adapter's `fill`, and `chart.addFill`): one read from the broker's history after its stream told of it is marked, logged and counted once, and no second `executionFill` follows. A fill with no id is a fill of its own, as before.
- `reason: 'adjustment'`: a fill an exchange makes of its own after a stock split or a reverse split. It is kept and logged, the widget's History and Log name it "Adjustment" where an unknown reason read "Order", and the chart puts no mark on its bar. `FillReason` has one member more: a map over every reason needs an entry for it.
