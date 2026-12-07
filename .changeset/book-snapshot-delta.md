---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

A book from snapshots and numbered deltas: `chart.setBookSnapshot` takes the whole book and `chart.applyBookDelta` each change, as an exchange's depth stream sends them (also on `ChartWidget`); another symbol shown forgets the book. The book is drawn on the overlay, the ladder and the heatmap once a frame (`bookUpdate`). A change after a gap is not put in: `bookGap` is told and the book waits for a new snapshot. While it waits, or `chart.setDepthStale(true)` says its feed is quiet or reconnecting, the book, the heatmap and the ladder are drawn faint (`bookStale`, `getBookState()`); the widget says so from its feed's health by itself.
