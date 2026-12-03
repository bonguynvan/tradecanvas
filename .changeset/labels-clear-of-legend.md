---
"@tradecanvas/commons": patch
"@tradecanvas/core": patch
"@tradecanvas/chart": patch
---

An indicator's labels on the price pane keep clear of the legend, as its tables do: a label the legend would cover goes to its point's other side, else beside it, else under the legend. A plugin's `render` is told the boxes to keep clear of (`context.keepOut`) and the labels moved under them (`context.labelsUnder`).
