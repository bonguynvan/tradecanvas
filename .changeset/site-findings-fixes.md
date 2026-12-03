---
"@tradecanvas/core": patch
"@tradecanvas/chart": patch
---

An indicator that paints the bars draws its own labels, boxes and fills once a frame, not twice. With the newest bar on view, a plot that changes width (a panel opened beside it, a window resized) keeps its right edge, so the newest bars stay in view. Ichimoku's cloud past the latest bar is in its output's `ahead`, as any indicator's; `meta.ahead` still holds it.
