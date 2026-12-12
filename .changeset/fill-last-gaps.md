---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

A fill on the last bars only, and across the bars without a value. A script's `fill(a, b, { last: 20 })` shades the last twenty bars only and moves on as bars come; `fill(a, b, { acrossGaps: true })` goes on across the bars where one of its plots has no value, straight from the last bar that has both to the next one that does, in that bar's colour. An indicator of one's own says the same on a fill of its descriptor: `where` names an output field, and the fill is shaded only on the stretches that end on a bar with a number under it; `acrossGaps: true` shades across the gaps.
