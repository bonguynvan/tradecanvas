---
"@tradecanvas/analytics": patch
---

A break-even trade is no longer counted as a loss in `expectancy`: a trade that closed at 0 is neither a win nor a loss, so closed trades of +10, -10 and 0 average 0 per trade instead of -3.33. `winRate`, `averageWin` and `averageLoss` are unchanged.
