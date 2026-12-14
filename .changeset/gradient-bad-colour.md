---
'@tradecanvas/core': patch
---

A fill shaded from one colour to another no longer throws while the chart is drawn when one of its colours is no colour, such as a name misspelt in a script or one a worker refused: the stretch is filled in the colour that can be read, and in nothing when neither can, as a plain fill leaves a bad colour out.
