# @tradecanvas/script

## 0.1.1

### Patch Changes

- 91685e3: The live bar runs once more as a closed bar (`bar.live` false) when a new bar comes, so a script that reads `bar.live` ends the same on a live feed as on loading the bars. Before, a bar that closed on a feed had never run as a closed one.
- 1ce0716: The README says how to install the package; it no longer says it is not published.

## 0.1.0

The first release on npm: indicators written bar by bar (`defineScript`, `scriptIndicator`, `ScriptRun`, `ta`), and scripts run in a worker.
