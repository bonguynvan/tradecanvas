---
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
'@tradecanvas/script': minor
---

A chart tells the alerts its indicators send themselves. The `indicatorAlert` event comes for each alert a script on the chart sends with `alert()`: `{ instanceId, id, name, time, message, title?, symbol?, timeframe? }`, once the bars that sent it have run, from a script run in a worker too. `ChartWidget` says each in a toast, and with its alert sound or notification when those are on.

- None comes with the `alerts` feature off, in a replay, or on a chart type whose bars are not the market's own (Renko and the like). When many bars come at once (a reconnect's, a backfill's), only the last two tell theirs, and of many told at once the widget's first three sound or notify.
- A script calculated again (a new theme, other inputs, bars that came late) does not send once a bar twice for the live bar. A run of your own made in another's place is told when that one sent: `new ScriptRun(script, params, { alertsSentAt: before.alertsSentAt })`.
- An indicator of your own sends them through its host: keep the host `connect(host)` gives, and call `host.alert?.(config, [{ time, message, title? }])`.
