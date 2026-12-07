---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

Where an order stands with its broker: `TradingOrder.state` (`'submitted'`, `'working'`, `'triggered'` or `'rejected'`) and `rejectReason`. The order's tag says "Sent", "Triggered" or "Rejected" with the start of the reason, and the widget's account panel writes the state beside its type, with the whole reason. The widget's Log writes a refusal once, with the reason, also when the adapter raises an `executionError` for it as well (named by the new `orderId`, or by `clientOrderId`, now on `TradingOrder` too). An order sent or refused waits at no price: its lines and its price on the axis are drawn faint while its tag stays readable, it cannot be dragged, and the depth ladder does not mark it (`isOffBook`). The paper account marks a stop-limit `'triggered'` once its stop is reached.
