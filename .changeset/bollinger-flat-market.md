---
"@tradecanvas/analytics": patch
---

**The Bollinger strategy no longer trades a flat market** (`@tradecanvas/analytics`): `bollingerReversionStrategy` does not enter while the bands have no width. On a flat window the lower band, the middle and the close are one price, so it bought and sold on alternate bars, losing the commission on every round trip.
