---
'@tradecanvas/core': patch
---

A gradient fill with a colour that is no colour is drawn on WebGL as on Canvas 2D. With `renderer: 'webgl'` a stop in a colour that could not be read was kept and painted as nothing, so a band whose one colour was a misspelt name, or one a script's worker refused, faded out to nothing where Canvas 2D fills it in the colour that can be read. A gradient between places that are not on the canvas is refused as a browser refuses it too.
