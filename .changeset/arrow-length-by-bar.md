---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

Arrows as long as a value. A script's `arrows(title, { upColor, downColor, minLength, maxLength })` draws an arrow on each bar it is set on, `.set(value, color)`: up under the bar where the value is over 0, down over it where it is under, none at 0. The longest among the bars in view is `maxLength` px long (60 unless set) and the others in proportion, none under `minLength` (5 unless set), so the lengths change as the view moves. An indicator of one's own says the same on a markers plot of arrows in its descriptor: `length: { by, min, max }`, where `by` names the output field that holds each bar's measure; two plots that name one field are on one scale.

`ScriptOutput` and `ScriptDeclarations` gain `arrows`.
