---
'@tradecanvas/chart': patch
---

A watchlist with sparklines (`watchlist: { sparkline: true }`) draws each row's sparkline once a frame. It was drawn on every quote, and read its canvas's size right after the row's figures were written, so the browser laid the widget out again for each quote: with a hundred rows given a quote each a frame, 94 ms of every frame in Chrome, which held the chart to about ten frames a second. It takes 0.6 ms a frame now, and the chart keeps the screen's rate. A sparkline's canvas is also no longer made again on every draw where the screen's pixel ratio is not a whole number.
