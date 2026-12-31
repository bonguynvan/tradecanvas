---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

The price axis is as wide as its figures and no wider (68 px from 76 for 66,885.14), its labels stand out more in the default look, and they have no tick beside them. The crosshair's lines are dashed (`crosshair.horizontal.style` and `crosshair.vertical.style`: `'solid'` for the old ones), and on a light chart its price and time are white on a dark tag. The last price's tag is white on a deeper shade of its bar's colour in the dark theme too. An indicator's tag on the price axis has as many decimals as the price (1.0834, not 1.08).
