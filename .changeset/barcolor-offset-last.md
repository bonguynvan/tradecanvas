---
'@tradecanvas/script': minor
---

`barcolor()` takes `offset` and `last`, as a plot, a shape and a background do: `barcolor({ offset: -2 })` paints the bar two bars back of the one that says so, and `barcolor({ last: 20 })` only what the last 20 bars say. A bar past the last has no candle, and is not painted.

`ScriptDeclarations` and `ScriptOutput` gain `barColorShifts`, which says which bars each `barcolor()` paints.
