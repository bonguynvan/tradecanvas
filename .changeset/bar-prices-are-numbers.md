---
'@tradecanvas/chart': patch
---

A bar whose prices are not numbers is no bar. Prices given as text (`"101.5"`, as a feed's JSON often has them) or as `null` passed for prices: the bars loaded, and no chart type drew them, a plot with no bars and no price axis. They are left out now by every write (`setData`, `appendBar`, `updateBar`…), like a bar with a price that is `NaN`. When `setData` leaves bars out it says so in the console: how many of how many, and what a bar needs. Convert a feed's text to numbers before giving the bars.
