---
'@tradecanvas/script': minor
---

Alerts a script sends itself: `alert({ title, frequency })` in `setup` gives a handle whose `.send(message)` on a bar sends an alert in the script's own words, once a bar (`'bar'`, unless set), only as the bar closes (`'close'`), or on each tick that asks (`'all'`). The bars loaded send none. `run.alerts` of a `ScriptRun` is what its last `tick`, `next` or `update` sent, each `{ bar, time, message, title? }`, so a script that draws on a chart sends from a server too. A chart does not send them on yet: there, `alertCondition` names a moment a viewer sets an alert on.
