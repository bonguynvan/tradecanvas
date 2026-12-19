---
'@tradecanvas/chart': patch
'@tradecanvas/core': patch
---

Reset chart view (Alt+R) goes back to the view the chart opened on, the newest bars at the opening width, where it zoomed out to every bar loaded; `chart.resetTimeScale()` does it on a `Chart`, and `Viewport.getOpeningSlot()` gives that width. On a plot under 480 px the order book's lane takes a fifth, and with the book on, the volume profile and the book together take at most a third, so the newest candles stay in view on a phone. No axis label shows half covered: the crosshair's, a drawing's and the time zone's tags clear the time labels under them, a pane's scale writes no label over its border, and the widget's notes stand clear of the time axis. The toolbar's camera opens a menu (save, copy, print, PDF), names the image after the symbol and interval and says it was saved. The replay's status dot is a play mark.
