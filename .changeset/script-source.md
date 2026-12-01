---
"@tradecanvas/script": minor
---

Scripts made of a source in a worker: `serveScripts([], { resolve })`, `scriptFromWorker({ id, source, spawn })`, and `scriptFromWorkerNow` with a descriptor kept from before. Nothing of such a script runs on the page. `errorAtLine` says which line of the source an error stopped on (`ScriptError.line`, `ScriptSourceError.line`). The second argument of `serveScripts` is options now: a scope given there goes in `options.scope`. A script in a worker read from a price other than the close, or from another indicator's line, no longer loads its bars again after each answer, and one on Renko and the like is drawn on a busy feed: a load on its way is answered before the bars are sent again.
