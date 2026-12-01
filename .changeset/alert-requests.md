---
"@tradecanvas/commons": minor
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
---

`chart.createAlert(request)` sets an alert by name: on the price, an indicator's line or a moment it says, against a value, another line or a drawing, with how often it fires (`trigger`: `'once'`, `'oncePerBar'`, `'oncePerBarClose'`, `'everyTime'`), an end and a message; `chart.updateAlert(id, patch)` changes one. An indicator's line can cross a drawing, in the price pane or in its own. `alertTriggered` also says `value`, `time`, `symbol` and `timeframe`. In the widget, `Add alert` in an indicator's or a drawing's menu opens the alerts panel on its form, filled for it, and `widget.openAlertForm(request)` does it from code; a drawing's alert is no longer added at once. `AlertManager.checkChannels` also checks the alerts on drawings that watch the channels it is given.
