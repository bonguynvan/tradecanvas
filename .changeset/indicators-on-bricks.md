---
"@tradecanvas/core": patch
"@tradecanvas/chart": patch
---

On Renko, Kagi and the like, indicators stay on the bricks drawn when the exchange's zone changes, a streamed bar comes or a bar is corrected: they were computed on the bars under them, until the next frame or, for the zone, until the next bar.
