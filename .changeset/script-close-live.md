---
"@tradecanvas/script": patch
---

The live bar runs once more as a closed bar (`bar.live` false) when a new bar comes, so a script that reads `bar.live` ends the same on a live feed as on loading the bars. Before, a bar that closed on a feed had never run as a closed one.
