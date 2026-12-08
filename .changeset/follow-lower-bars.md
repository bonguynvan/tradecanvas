---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
---

The live bar's lower bars as they form: `chart.updateIntervalSeries(interval, bars, symbol?)` gives the bar at a lower interval still forming with its latest values and those after it, which take the place of the bars held from the first one's time on, and a script's `request.lower` runs only the chart's live bar again, its lower run going on from the last lower bar it ran (from the start when a bar before it changed, or bars of a chart bar before the live one changed or came). A script run in a worker is sent only those bars, with its tick. `ChartWidget` fetches the live bar's lower bars again while it moves, at most every 5 seconds, and not in a quiet market or a replay. `run.followIntervals(series)` does it for a run of your own.
