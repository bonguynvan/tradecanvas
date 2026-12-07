---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

Where an order stands with its broker: `TradingOrder.state` (`'submitted'`, `'working'`, `'triggered'` or `'rejected'`) and `rejectReason`. The order's tag says "Sent", "Triggered" or "Rejected" with the start of the reason, and the widget's account panel writes the state beside its type, with the whole reason. The widget's Log writes a refusal once, with the reason. An order sent or refused is drawn faint, its price on the axis too, cannot be dragged, and is not marked on the depth ladder (`isOffBook`). The paper account marks a stop-limit `'triggered'` once its stop is reached.
