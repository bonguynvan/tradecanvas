---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

A fill shaded from one colour to another. A script's fill takes a gradient on a bar, `fill(a, b).gradient(top, bottom, topColor, bottomColor)`: that bar's stretch is shaded up and down from `topColor` at the value `top` to `bottomColor` at the value `bottom`, and in each colour beyond its value. The two values need not be the plots', so a band can take the part of a wider gradient it stands in (an RSI's shade that fades out from 100 down to 70). A bar that asks for none is shaded plain, as before. An indicator of one's own says the same on a fill of its descriptor: `gradient: { top, bottom, topColor, bottomColor }` names the output fields that hold, on each bar, the two values and the places in the output's `palette` of the two colours.

`FillOutput` gains `gradient`, once a bar asks for one.
