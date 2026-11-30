---
"@tradecanvas/commons": minor
"@tradecanvas/core": minor
"@tradecanvas/chart": minor
"@tradecanvas/script": minor
---

Indicators are told the chart's interval (`config.interval`), and one whose descriptor says `readsInterval: true` is computed again when it changes. Scripts read it, and the exchange's zone, from `chart` in `setup` (`chart.interval`, `chart.timeZone`).
