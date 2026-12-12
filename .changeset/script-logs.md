---
'@tradecanvas/script': minor
---

`log` in a script's `setup` writes lines for whoever is writing it: `log.info(message)`, `log.warning(message)` and `log.error(message)`, on a bar or in the setup itself. A run keeps each bar's lines as its last run wrote them, so the live bar's are replaced on each tick, not added to; the bars loaded write theirs too, and a bar that threw keeps what it wrote on the way. A run holds its latest 1,000 lines, each cut at 4,096 characters.

Read them in `run.logs` (`ScriptRun`), each `{ bar, time, level, message }`, oldest first; a line of the setup has `bar: -1` (`SETUP_BAR`). On a chart they are in the indicator's output, `meta.logs`, beside `meta.errors`, from `scriptWorkerIndicator` too, where a tick is sent its bar's lines and not every line again. Nothing is drawn of them.
