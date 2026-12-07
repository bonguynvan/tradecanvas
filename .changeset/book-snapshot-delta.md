---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

A book from snapshots and numbered deltas: `chart.setBookSnapshot` takes the whole book and `chart.applyBookDelta` each change, as an exchange's depth stream sends them (also on `ChartWidget`); another symbol shown forgets the book. The book is drawn on the overlay, the ladder and the heatmap once a frame (`bookUpdate`). Changes that come while the book waits for a snapshot are held and put in after it; a change after a gap is not put in, and `bookGap` is told. A snapshot or change naming another `symbol` than the one shown is refused. While the book waits, or `chart.setDepthStale(true)` says its feed is quiet or reconnecting, the book and the heatmap's newest column are drawn faint and the ladder dimmed with a note (`bookStale`, `getBookState()`); the widget says so from its feed's health by itself.
