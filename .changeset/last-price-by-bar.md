---
'@tradecanvas/commons': patch
'@tradecanvas/core': patch
'@tradecanvas/chart': patch
---

The last price is in its bar's colour. Its line and tag take the up or the down colour as the chart type in use draws its newest bar, so the tag and the bar beside it are one colour: from the bar's own open on candles, bars, Heikin Ashi and Renko, from the close before on hollow candles, columns, HLC bars and equivolume. They were measured from the close before on every type: a candle that opened on a gap and sold off had a green tag beside it, and a chart's first bars always a green one. A line or an area is measured from the close before as it was, and so is a price no bar shown closed at (a trade in hours that are hidden, a `setCurrentPrice` away from the newest bar's close).
