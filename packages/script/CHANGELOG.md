# @tradecanvas/script

## 0.3.0

### Minor Changes

- 7505f51: Scripts made of a source in a worker: `serveScripts([], { resolve })`, `scriptFromWorker({ id, source, spawn })`, and `scriptFromWorkerNow` with a descriptor kept from before. Nothing of such a script runs on the page. `errorAtLine` says which line of the source an error stopped on (`ScriptError.line`, `ScriptSourceError.line`). The second argument of `serveScripts` is options now: a scope given there goes in `options.scope`. A script in a worker read from a price other than the close, or from another indicator's line, no longer loads its bars again after each answer, and one on Renko and the like is drawn on a busy feed: a load on its way is answered before the bars are sent again.

### Patch Changes

- Updated dependencies [d3112fc]
- Updated dependencies [7505f51]
  - @tradecanvas/core@3.3.0
  - @tradecanvas/commons@3.3.0

## 0.2.0

### Minor Changes

- 8ec6426: Indicators are told the chart's interval (`config.interval`), and one whose descriptor says `readsInterval: true` is computed again when it changes. Scripts read it, and the exchange's zone, from `chart` in `setup` (`chart.interval`, `chart.timeZone`).

### Patch Changes

- Updated dependencies [8ec6426]
  - @tradecanvas/commons@3.2.0
  - @tradecanvas/core@3.2.0

## 0.1.1

### Patch Changes

- 91685e3: The live bar runs once more as a closed bar (`bar.live` false) when a new bar comes, so a script that reads `bar.live` ends the same on a live feed as on loading the bars. Before, a bar that closed on a feed had never run as a closed one.
- 1ce0716: The README says how to install the package; it no longer says it is not published.

## 0.1.0

The first release on npm: indicators written bar by bar (`defineScript`, `scriptIndicator`, `ScriptRun`, `ta`), and scripts run in a worker.
