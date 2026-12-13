---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

The text an indicator draws can be monospaced, bold or italic, and a box's text can wrap. A label and a table's cell take `font: 'monospace'` (figures line up from one line to the next), `bold` and `italic`; a box takes `textFont`, `textBold` and `textItalic`, and with `textWrap: true` breaks its text into lines no wider than itself, at the spaces, and again as a zoom changes its width. In a script they go to `draw.label`, `draw.box` and a table's `cell`, and come from a worker as they do on the page.
