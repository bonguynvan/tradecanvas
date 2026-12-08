---
'@tradecanvas/chart': patch
---

Keep a panned viewport in place when a stream reconnect snapshot or a bar correction lands during bar replay, instead of jumping back to the right edge. A view already resting at the right edge still follows it.
