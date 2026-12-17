---
'@tradecanvas/chart': patch
---

Compare lines follow a change of the price scale: rebased on a percentage or indexed-to-100 scale, at their own prices on a regular or logarithmic one. Turning % off after a percent compare in ChartWidget no longer leaves the other symbol's line at its change put onto this symbol's price, which read on the axis as a price it never had.
