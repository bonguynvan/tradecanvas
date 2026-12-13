---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

A mark's words in a colour of their own on each bar. A script's shape takes a third value on a bar, `.set(true, color, textColor)`: the words by that bar's mark, or in its label, are written in it, over the shape's `textColor`; a bar given none keeps that one. Words given a colour are written by a mark that is not seen too, so a `'transparent'` mark leaves its words alone on the bar. An indicator of one's own says the same on a markers plot of its descriptor: `textPaletteBy` names the output field that holds, on each bar, the place in the output's `palette` of its words' colour.

`ShapeOutput` gains `textColors`, each bar's words' colour.
