---
'@tradecanvas/chart': patch
'@tradecanvas/core': patch
---

ZigZag and Volume Profile no longer go through every bar on a live tick. They were the last two: each of the 138 built-in indicators now has a tick of its own. What still computes all the bars again is a setting or a tick that leaves no other way: a moving-average set given exponential averages, a Moving Average Channel drawn some bars back, a Volume Profile when the tick moves the highest or the lowest price, any of them when a bar before the last one was corrected.

ZigZag keeps the swing as it was before the last bar and takes that bar again from there; the swing points the bar settled or left open are taken back and made again, wherever they are. Volume Profile keeps the rows of the bars before the last and adds the last bar to them. Its rows are cut between the lowest and the highest price of all the bars, so a tick that moves either computes all the bars again, as before.

On 100,000 bars a tick of ZigZag took 0.4 ms and one of Volume Profile 0.7 ms; each takes 0.0006 ms now. The values are the same to the last digit.
