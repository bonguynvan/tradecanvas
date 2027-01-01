# @tradecanvas/analytics

## 3.19.0

### Patch Changes

- aea9cbf: A closed trade's `pnl` is after commission: its share of what opening the position cost, and what closing it cost. Before, a trade that lost money to its commission counted as a win, so `winRate`, `profitFactor`, `expectancy` and `runMonteCarlo` read too well beside `totalReturn`. `pnlPct` and the portfolio's realised P&L follow `pnl`, and `commission` holds both sides, where it held the closing fill's alone. Without a commission nothing changes. If you took `commission` off `pnl` yourself, stop: it is off already.
- Updated dependencies [8066256]
- Updated dependencies [c232e11]
- Updated dependencies [7137261]
- Updated dependencies [d28c90a]
- Updated dependencies [fcb5361]
- Updated dependencies [e9b6aa2]
- Updated dependencies [2e25b2b]
- Updated dependencies [e5355c9]
- Updated dependencies [ab250ab]
- Updated dependencies [e64dcb7]
- Updated dependencies [7a10488]
- Updated dependencies [1dc8a46]
- Updated dependencies [195343f]
- Updated dependencies [4bc00ca]
  - @tradecanvas/commons@3.19.0

## 3.18.0

### Patch Changes

- @tradecanvas/commons@3.18.0

## 3.17.1

### Patch Changes

- @tradecanvas/commons@3.17.1

## 3.17.0

### Patch Changes

- Updated dependencies [67d1e25]
- Updated dependencies [91f0e58]
  - @tradecanvas/commons@3.17.0

## 3.16.0

### Patch Changes

- @tradecanvas/commons@3.16.0

## 3.15.0

### Patch Changes

- Updated dependencies [4336908]
  - @tradecanvas/commons@3.15.0

## 3.14.1

### Patch Changes

- @tradecanvas/commons@3.14.1

## 3.14.0

### Patch Changes

- Updated dependencies [e0e98d6]
- Updated dependencies [7d9dcfd]
- Updated dependencies [fbbdefe]
- Updated dependencies [701fcc1]
- Updated dependencies [a112318]
- Updated dependencies [c56117f]
- Updated dependencies [8d7292e]
- Updated dependencies [a8bad54]
- Updated dependencies [5cf688c]
- Updated dependencies [3d30b36]
- Updated dependencies [9915de9]
- Updated dependencies [8222fc2]
- Updated dependencies [89227f1]
  - @tradecanvas/commons@3.14.0

## 3.13.0

### Patch Changes

- @tradecanvas/commons@3.13.0

## 3.12.0

### Patch Changes

- Updated dependencies [35af249]
  - @tradecanvas/commons@3.12.0

## 3.11.0

### Patch Changes

- Updated dependencies [f9013ab]
  - @tradecanvas/commons@3.11.0

## 3.10.0

### Patch Changes

- Updated dependencies [e9131d1]
  - @tradecanvas/commons@3.10.0

## 3.9.0

### Patch Changes

- Updated dependencies [2b686e3]
  - @tradecanvas/commons@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [d94e029]
  - @tradecanvas/commons@3.8.0

## 3.7.0

### Patch Changes

- Updated dependencies [2d38490]
- Updated dependencies [abe1ad8]
- Updated dependencies [320664b]
- Updated dependencies [1c85480]
- Updated dependencies [298110a]
  - @tradecanvas/commons@3.7.0

## 3.6.0

### Patch Changes

- @tradecanvas/commons@3.6.0

## 3.5.0

### Patch Changes

- Updated dependencies [6789360]
  - @tradecanvas/commons@3.5.0

## 3.4.0

### Patch Changes

- Updated dependencies [b7a6b5f]
- Updated dependencies [8cfb54c]
  - @tradecanvas/commons@3.4.0

## 3.3.0

### Patch Changes

- Updated dependencies [7505f51]
  - @tradecanvas/commons@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [8ec6426]
  - @tradecanvas/commons@3.2.0

## 3.1.0

### Patch Changes

- Updated dependencies [f7ba33c]
- Updated dependencies [f0cb2dd]
- Updated dependencies [82d6c2c]
- Updated dependencies [7357738]
- Updated dependencies [599f3ed]
- Updated dependencies [a99383e]
- Updated dependencies [6d44790]
  - @tradecanvas/commons@3.1.0

## 3.0.0

### Patch Changes

- Updated dependencies [911facf]
- Updated dependencies [2c9573d]
- Updated dependencies [c2ca355]
- Updated dependencies [97b23f2]
- Updated dependencies [aa3d83e]
- Updated dependencies [0255b1c]
- Updated dependencies [ff55699]
- Updated dependencies [a02e56c]
- Updated dependencies [155c3c2]
- Updated dependencies [a20d034]
- Updated dependencies [bc8c0ad]
- Updated dependencies [7794c09]
- Updated dependencies [3424cac]
- Updated dependencies [4b0db09]
- Updated dependencies [c831304]
- Updated dependencies [17e2036]
- Updated dependencies [15f357d]
- Updated dependencies [64ee76c]
- Updated dependencies [421cf22]
- Updated dependencies [4577047]
- Updated dependencies [a710c22]
- Updated dependencies [6b21eed]
- Updated dependencies [8f4964c]
- Updated dependencies [f8890a4]
- Updated dependencies [99ce483]
- Updated dependencies [6d0d6c8]
- Updated dependencies [4ea3014]
- Updated dependencies [63f07fd]
- Updated dependencies [093d887]
- Updated dependencies [8c7206e]
- Updated dependencies [db1febf]
- Updated dependencies [ce79cad]
- Updated dependencies [6dbd99c]
- Updated dependencies [4a7c3e0]
- Updated dependencies [d6dbb34]
- Updated dependencies [a3ba736]
- Updated dependencies [7d320ac]
  - @tradecanvas/commons@3.0.0

## 3.0.0-beta.2

### Patch Changes

- Updated dependencies [093d887]
  - @tradecanvas/commons@3.0.0-beta.2

## 3.0.0-beta.1

### Patch Changes

- @tradecanvas/commons@3.0.0-beta.1

## 3.0.0-beta.0

### Patch Changes

- Updated dependencies [911facf]
- Updated dependencies [2c9573d]
- Updated dependencies [c2ca355]
- Updated dependencies [97b23f2]
- Updated dependencies [aa3d83e]
- Updated dependencies [0255b1c]
- Updated dependencies [ff55699]
- Updated dependencies [a02e56c]
- Updated dependencies [155c3c2]
- Updated dependencies [a20d034]
- Updated dependencies [bc8c0ad]
- Updated dependencies [7794c09]
- Updated dependencies [3424cac]
- Updated dependencies [4b0db09]
- Updated dependencies [c831304]
- Updated dependencies [17e2036]
- Updated dependencies [15f357d]
- Updated dependencies [64ee76c]
- Updated dependencies [421cf22]
- Updated dependencies [4577047]
- Updated dependencies [a710c22]
- Updated dependencies [6b21eed]
- Updated dependencies [8f4964c]
- Updated dependencies [f8890a4]
- Updated dependencies [99ce483]
- Updated dependencies [6d0d6c8]
- Updated dependencies [4ea3014]
- Updated dependencies [63f07fd]
- Updated dependencies [8c7206e]
- Updated dependencies [db1febf]
- Updated dependencies [ce79cad]
- Updated dependencies [6dbd99c]
- Updated dependencies [4a7c3e0]
- Updated dependencies [d6dbb34]
- Updated dependencies [a3ba736]
- Updated dependencies [7d320ac]
  - @tradecanvas/commons@3.0.0-beta.0

## 2.17.1

### Patch Changes

- @tradecanvas/commons@2.17.1

## 2.17.0

### Patch Changes

- Updated dependencies [d7c1844]
- Updated dependencies [a6e24ea]
- Updated dependencies [9dc652e]
- Updated dependencies [c0a3049]
  - @tradecanvas/commons@2.17.0

## 2.16.0

### Patch Changes

- Updated dependencies [d494334]
- Updated dependencies [7b396bc]
- Updated dependencies [bfde7a3]
  - @tradecanvas/commons@2.16.0

## 2.15.0

### Patch Changes

- Updated dependencies [1d30fff]
- Updated dependencies [df27329]
- Updated dependencies [c105460]
  - @tradecanvas/commons@2.15.0

## 2.14.0

### Patch Changes

- Updated dependencies [94a5466]
- Updated dependencies [fe4a897]
- Updated dependencies [433f450]
  - @tradecanvas/commons@2.14.0

## 2.13.1

### Patch Changes

- @tradecanvas/commons@2.13.1

## 2.13.0

### Patch Changes

- @tradecanvas/commons@2.13.0

## 2.12.1

### Patch Changes

- Updated dependencies [e299da1]
  - @tradecanvas/commons@2.12.1

## 2.12.0

### Patch Changes

- Updated dependencies [a515c66]
  - @tradecanvas/commons@2.12.0

## 2.11.2

### Patch Changes

- @tradecanvas/commons@2.11.2

## 2.11.1

### Patch Changes

- @tradecanvas/commons@2.11.1

## 2.11.0

### Patch Changes

- Updated dependencies [24ce531]
  - @tradecanvas/commons@2.11.0

## 2.10.0

### Patch Changes

- Updated dependencies [26562df]
  - @tradecanvas/commons@2.10.0

## 2.9.0

### Patch Changes

- Updated dependencies [819f3f7]
  - @tradecanvas/commons@2.9.0

## 2.8.1

### Patch Changes

- @tradecanvas/commons@2.8.1

## 2.8.0

### Patch Changes

- Updated dependencies [f106063]
  - @tradecanvas/commons@2.8.0

## 2.7.0

### Patch Changes

- Updated dependencies [8d16916]
  - @tradecanvas/commons@2.7.0

## 2.6.0

### Patch Changes

- Updated dependencies [787f14e]
  - @tradecanvas/commons@2.6.0

## 2.5.0

### Patch Changes

- Updated dependencies [67d58ce]
  - @tradecanvas/commons@2.5.0

## 2.4.0

### Patch Changes

- Updated dependencies [00fcfb0]
  - @tradecanvas/commons@2.4.0

## 2.3.0

### Patch Changes

- Updated dependencies [12f7164]
  - @tradecanvas/commons@2.3.0

## 2.2.2

### Patch Changes

- @tradecanvas/commons@2.2.2

## 2.2.1

### Patch Changes

- @tradecanvas/commons@2.2.1

## 2.2.0

### Patch Changes

- Updated dependencies [182207a]
  - @tradecanvas/commons@2.2.0

## 2.1.2

### Patch Changes

- Updated dependencies [7cfaaae]
  - @tradecanvas/commons@2.1.2

## 2.1.1

### Patch Changes

- Updated dependencies [289d839]
  - @tradecanvas/commons@2.1.1

## 2.1.0

### Patch Changes

- Updated dependencies [a77d4d1]
  - @tradecanvas/commons@2.1.0

## 2.0.5

### Patch Changes

- Updated dependencies [b1876ad]
  - @tradecanvas/commons@2.0.5

## 2.0.4

### Patch Changes

- @tradecanvas/commons@2.0.4

## 2.0.3

### Patch Changes

- @tradecanvas/commons@2.0.3

## 2.0.2

### Patch Changes

- @tradecanvas/commons@2.0.2

## 2.0.1

### Patch Changes

- @tradecanvas/commons@2.0.1

## 2.0.0

### Patch Changes

- Updated dependencies [6dd0f76]
- Updated dependencies [1d4a78c]
- Updated dependencies [1e4f8f9]
- Updated dependencies [31f5c88]
- Updated dependencies [90149cc]
  - @tradecanvas/commons@2.0.0

## 2.0.0-beta.7

### Patch Changes

- Updated dependencies [90149cc]
  - @tradecanvas/commons@2.0.0-beta.7

## 2.0.0-beta.6

### Patch Changes

- Updated dependencies [1e4f8f9]
  - @tradecanvas/commons@2.0.0-beta.6

## 2.0.0-beta.5

### Patch Changes

- Updated dependencies [1d4a78c]
  - @tradecanvas/commons@2.0.0-beta.5

## 2.0.0-beta.4

### Patch Changes

- @tradecanvas/commons@2.0.0-beta.4

## 2.0.0-beta.3

### Patch Changes

- @tradecanvas/commons@2.0.0-beta.3

## 2.0.0-beta.2

### Patch Changes

- @tradecanvas/commons@2.0.0-beta.2

## 2.0.0-beta.1

### Patch Changes

- Updated dependencies [31f5c88]
  - @tradecanvas/commons@2.0.0-beta.1

## 2.0.0-beta.0

### Patch Changes

- Updated dependencies [6dd0f76]
  - @tradecanvas/commons@2.0.0-beta.0

## 1.84.1

### Patch Changes

- @tradecanvas/commons@1.84.1

## 1.84.0

### Patch Changes

- Updated dependencies [9996a0f]
  - @tradecanvas/commons@1.84.0

## 1.83.1

### Patch Changes

- @tradecanvas/commons@1.83.1

## 1.83.0

### Patch Changes

- @tradecanvas/commons@1.83.0

## 1.82.0

### Patch Changes

- Updated dependencies [640f0f2]
  - @tradecanvas/commons@1.82.0

## 1.81.0

### Patch Changes

- Updated dependencies [d6bc169]
  - @tradecanvas/commons@1.81.0

## 1.80.0

### Patch Changes

- Updated dependencies [6157cb6]
  - @tradecanvas/commons@1.80.0

## 1.79.2

### Patch Changes

- @tradecanvas/commons@1.79.2

## 1.79.1

### Patch Changes

- @tradecanvas/commons@1.79.1

## 1.79.0

### Patch Changes

- @tradecanvas/commons@1.79.0

## 1.78.0

### Patch Changes

- @tradecanvas/commons@1.78.0

## 1.77.0

### Patch Changes

- @tradecanvas/commons@1.77.0

## 1.76.0

### Patch Changes

- @tradecanvas/commons@1.76.0

## 1.75.0

### Patch Changes

- Updated dependencies [db3cedc]
  - @tradecanvas/commons@1.75.0

## 1.74.0

### Patch Changes

- Updated dependencies [6e60085]
  - @tradecanvas/commons@1.74.0

## 1.73.2

### Patch Changes

- @tradecanvas/commons@1.73.2

## 1.73.1

### Patch Changes

- @tradecanvas/commons@1.73.1

## 1.73.0

### Patch Changes

- @tradecanvas/commons@1.73.0

## 1.72.2

### Patch Changes

- @tradecanvas/commons@1.72.2

## 1.72.1

### Patch Changes

- @tradecanvas/commons@1.72.1

## 1.72.0

### Patch Changes

- Updated dependencies [5c5d273]
  - @tradecanvas/commons@1.72.0

## 1.71.0

### Patch Changes

- Updated dependencies [0c85f24]
  - @tradecanvas/commons@1.71.0

## 1.70.0

### Patch Changes

- @tradecanvas/commons@1.70.0

## 1.69.0

### Patch Changes

- Updated dependencies [c2ed723]
  - @tradecanvas/commons@1.69.0

## 1.68.1

### Patch Changes

- @tradecanvas/commons@1.68.1

## 1.68.0

### Patch Changes

- @tradecanvas/commons@1.68.0

## 1.67.0

### Patch Changes

- Updated dependencies [ecd7b39]
  - @tradecanvas/commons@1.67.0

## 1.66.0

### Patch Changes

- Updated dependencies [cef38f3]
  - @tradecanvas/commons@1.66.0

## 1.65.0

### Patch Changes

- Updated dependencies [7131683]
  - @tradecanvas/commons@1.65.0

## 1.64.0

### Patch Changes

- Updated dependencies [f62b54f]
  - @tradecanvas/commons@1.64.0

## 1.63.0

### Patch Changes

- @tradecanvas/commons@1.63.0

## 1.62.0

### Patch Changes

- Updated dependencies [8c55a7b]
  - @tradecanvas/commons@1.62.0

## 1.61.0

### Patch Changes

- Updated dependencies [e180585]
- Updated dependencies [45e18a3]
  - @tradecanvas/commons@1.61.0

## 1.60.0

### Patch Changes

- Updated dependencies [db2340e]
  - @tradecanvas/commons@1.60.0

## 1.59.3

### Patch Changes

- @tradecanvas/commons@1.59.3

## 1.59.2

### Patch Changes

- Updated dependencies [f408fa6]
  - @tradecanvas/commons@1.59.2

## 1.59.1

### Patch Changes

- @tradecanvas/commons@1.59.1

## 1.59.0

### Patch Changes

- @tradecanvas/commons@1.59.0

## 1.58.0

### Patch Changes

- Updated dependencies [c95fdca]
  - @tradecanvas/commons@1.58.0

## 1.57.0

### Patch Changes

- Updated dependencies [aab008d]
  - @tradecanvas/commons@1.57.0

## 1.56.1

### Patch Changes

- @tradecanvas/commons@1.56.1

## 1.56.0

### Patch Changes

- @tradecanvas/commons@1.56.0

## 1.55.0

### Patch Changes

- Updated dependencies [3342605]
  - @tradecanvas/commons@1.55.0

## 1.54.4

### Patch Changes

- @tradecanvas/commons@1.54.4

## 1.54.3

### Patch Changes

- @tradecanvas/commons@1.54.3

## 1.54.2

### Patch Changes

- @tradecanvas/commons@1.54.2

## 1.54.1

### Patch Changes

- Updated dependencies [656f663]
  - @tradecanvas/commons@1.54.1

## 1.54.0

### Patch Changes

- Updated dependencies [2f662ea]
- Updated dependencies [4363ad6]
- Updated dependencies [b355fb9]
- Updated dependencies [4363ad6]
- Updated dependencies [243d105]
- Updated dependencies [4c475f7]
- Updated dependencies [58aa1c8]
  - @tradecanvas/commons@1.54.0

## 1.53.1

### Patch Changes

- @tradecanvas/commons@1.53.1

## 1.53.0

### Patch Changes

- Updated dependencies [5d0aa7c]
- Updated dependencies [0d4c66b]
- Updated dependencies [4e44074]
- Updated dependencies [9c18140]
  - @tradecanvas/commons@1.53.0

## 1.52.0

### Patch Changes

- Updated dependencies [eb38de1]
- Updated dependencies [84a263b]
- Updated dependencies [41bbc39]
- Updated dependencies [d9920d2]
- Updated dependencies [26f9fc2]
- Updated dependencies [f7ac032]
  - @tradecanvas/commons@1.52.0

## 1.51.0

### Patch Changes

- 1a69ed4: `maxDrawdownPct` from `computeRiskMetrics` and the `Backtester` is now the deepest fall from a running peak. It was the percent of the largest fall in money, which on a growing account can be a later, shallower fall: an equity curve of 100, 50, 100, 400, 1000, 800, 1200 gave 0.2 (20%) instead of 0.5 (50%). It only ever gets larger, so a strategy filtered by a drawdown limit can now fail it. `calmar` divides by it and moves toward zero with it: smaller for a strategy that gains, less negative for one that loses. `maxDrawdown` is still the largest fall in money, so the two can now come from different falls. The `RiskMetrics` fields say their units: the percentages are fractions (0.12 is 12%). `PerformanceDashboard` shows the total return and the max drawdown of a `Backtester` result in percent: they read 100 times too small, and for the curve above the Max Drawdown card showed `+0.20%`. It now reads as a fall, `-50.00%`, as the Drawdown panel under it plots it, whichever sign the drawdown is given with. Metrics you build by hand for it take fractions too (0.12 for 12%), as `RiskMetricsLike` now says: given in percent, as it used to show them, they now read 100 times too large. The `RiskMetrics` notes also give the units of `sharpe` and `sortino` (annualised ratios) and of `expectancy`, `averageWin` and `averageLoss` (money).
- Updated dependencies [9193d11]
- Updated dependencies [d4ca85b]
  - @tradecanvas/commons@1.51.0

## 1.50.0

### Patch Changes

- Updated dependencies [0c72b8d]
  - @tradecanvas/commons@1.50.0

## 1.49.1

### Patch Changes

- Updated dependencies [9764d44]
  - @tradecanvas/commons@1.49.1

## 1.49.0

### Patch Changes

- Updated dependencies [b890f07]
  - @tradecanvas/commons@1.49.0

## 1.48.0

### Patch Changes

- @tradecanvas/commons@1.48.0

## 1.47.0

### Patch Changes

- Updated dependencies [5f9b252]
  - @tradecanvas/commons@1.47.0

## 1.46.0

### Patch Changes

- @tradecanvas/commons@1.46.0

## 1.45.0

### Patch Changes

- @tradecanvas/commons@1.45.0

## 1.44.0

### Patch Changes

- @tradecanvas/commons@1.44.0

## 1.43.0

### Patch Changes

- @tradecanvas/commons@1.43.0

## 1.42.0

### Patch Changes

- Updated dependencies [b1b49f5]
  - @tradecanvas/commons@1.42.0

## 1.41.0

### Patch Changes

- @tradecanvas/commons@1.41.0

## 1.40.0

### Patch Changes

- Updated dependencies [ce7bc71]
  - @tradecanvas/commons@1.40.0

## 1.39.0

### Patch Changes

- @tradecanvas/commons@1.39.0

## 1.38.0

### Patch Changes

- Updated dependencies [126328a]
  - @tradecanvas/commons@1.38.0

## 1.37.0

### Patch Changes

- @tradecanvas/commons@1.37.0

## 1.36.0

### Patch Changes

- @tradecanvas/commons@1.36.0

## 1.35.0

### Patch Changes

- @tradecanvas/commons@1.35.0

## 1.34.0

### Patch Changes

- Updated dependencies [9a3f221]
  - @tradecanvas/commons@1.34.0

## 1.33.0

### Patch Changes

- Updated dependencies [08724a2]
  - @tradecanvas/commons@1.33.0

## 1.32.0

### Patch Changes

- @tradecanvas/commons@1.32.0

## 1.31.0

### Patch Changes

- @tradecanvas/commons@1.31.0

## 1.30.0

### Patch Changes

- @tradecanvas/commons@1.30.0

## 1.29.0

### Patch Changes

- Updated dependencies [951d365]
  - @tradecanvas/commons@1.29.0

## 1.28.0

### Patch Changes

- Updated dependencies [29acbdb]
  - @tradecanvas/commons@1.28.0

## 1.27.0

### Patch Changes

- Updated dependencies [49d0da6]
- Updated dependencies [e429018]
  - @tradecanvas/commons@1.27.0

## 1.26.0

### Patch Changes

- Updated dependencies [05c304f]
  - @tradecanvas/commons@1.26.0

## 1.25.0

### Patch Changes

- Updated dependencies [f7357c1]
  - @tradecanvas/commons@1.25.0

## 1.24.0

### Patch Changes

- @tradecanvas/commons@1.24.0

## 1.23.0

### Patch Changes

- Updated dependencies [f020b7a]
  - @tradecanvas/commons@1.23.0

## 1.22.0

### Patch Changes

- Updated dependencies [e0886bf]
  - @tradecanvas/commons@1.22.0

## 1.21.0

### Patch Changes

- Updated dependencies [9e03ead]
  - @tradecanvas/commons@1.21.0

## 1.20.0

### Patch Changes

- Updated dependencies [db15f5e]
  - @tradecanvas/commons@1.20.0

## 1.19.1

### Patch Changes

- @tradecanvas/commons@1.19.1

## 1.19.0

### Patch Changes

- @tradecanvas/commons@1.19.0

## 1.18.1

### Patch Changes

- @tradecanvas/commons@1.18.1

## 1.18.0

### Patch Changes

- @tradecanvas/commons@1.18.0

## 1.17.0

### Patch Changes

- Updated dependencies [5fc5782]
  - @tradecanvas/commons@1.17.0

## 1.16.1

### Patch Changes

- @tradecanvas/commons@1.16.1

## 1.16.0

### Patch Changes

- @tradecanvas/commons@1.16.0

## 1.15.0

### Patch Changes

- Updated dependencies [ccc6b17]
  - @tradecanvas/commons@1.15.0

## 1.14.0

### Patch Changes

- Updated dependencies [becff24]
  - @tradecanvas/commons@1.14.0

## 1.13.0

### Patch Changes

- Updated dependencies [23c001e]
  - @tradecanvas/commons@1.13.0

## 1.12.0

### Patch Changes

- Updated dependencies [f914d01]
  - @tradecanvas/commons@1.12.0

## 1.11.0

### Patch Changes

- @tradecanvas/commons@1.11.0

## 1.10.0

### Patch Changes

- @tradecanvas/commons@1.10.0

## 1.9.0

### Patch Changes

- Updated dependencies [bdab23b]
  - @tradecanvas/commons@1.9.0

## 1.8.0

### Patch Changes

- Updated dependencies [6fceef2]
  - @tradecanvas/commons@1.8.0

## 1.7.0

### Patch Changes

- Updated dependencies [da9cb37]
- Updated dependencies [c063f30]
- Updated dependencies [e2516f1]
- Updated dependencies [6b9a936]
- Updated dependencies [e4fa579]
- Updated dependencies [b92e2fc]
- Updated dependencies [6d844ad]
  - @tradecanvas/commons@1.7.0

## 1.6.0

### Patch Changes

- Updated dependencies [f7a5202]
  - @tradecanvas/commons@1.6.0

## 1.5.0

### Patch Changes

- Updated dependencies [ad695c2]
  - @tradecanvas/commons@1.5.0

## 1.4.0

### Patch Changes

- Updated dependencies [0149807]
- Updated dependencies [debf905]
  - @tradecanvas/commons@1.4.0

## 1.3.0

### Patch Changes

- Updated dependencies [03c0581]
- Updated dependencies [a8b6e4f]
  - @tradecanvas/commons@1.3.0

## 1.2.0

### Patch Changes

- Updated dependencies
- Updated dependencies [43b4ff5]
  - @tradecanvas/commons@1.2.0

## 1.1.1

### Patch Changes

- @tradecanvas/commons@1.1.1

## 1.1.0

### Patch Changes

- @tradecanvas/commons@1.1.0

## 1.0.3

### Patch Changes

- @tradecanvas/commons@1.0.3

## 1.0.2

### Patch Changes

- @tradecanvas/commons@1.0.2

## 1.0.1

### Patch Changes

- @tradecanvas/commons@1.0.1

## 1.0.0

### Major Changes

- 96946ac: TradeCanvas 1.0 — first stable release. The public API is now semver-stable.

  Everything an open-source trading chart needs, batteries-included and zero-dependency:

  - **Charting** — 17 chart types, 60+ technical indicators, 24 drawing tools, multi-chart grid, and finance charts (sparkline, depth, equity, heatmap, waterfall, gauge).
  - **Data** — built-in Binance, Coinbase, Bybit, and Kraken adapters, plus generic `WebSocketAdapter` / `PollingAdapter` bases so any feed plugs in with ~20 lines.
  - **Trading** — a real execution surface: connect an `ExecutionAdapter` to route the chart's order/position intents to a broker/OMS and render the fills it reports; drag on the chart to create orders; ships a `PaperExecutionAdapter` sandbox.
  - **Extensibility** — a stable Plugin SDK for custom indicators, drawing tools, chart types, and overlays, registered globally or per-chart.
  - **Layout** — resizable indicator panes with independent price scales.
  - **Performance** — LTTB downsampling keeps 100k+ bar line charts smooth.

  **Frozen 1.0 contracts** (semver-stable for the 1.x line): `DataAdapter`, `ExecutionAdapter`, the Plugin SDK (`IndicatorPlugin` / `DrawingPlugin` / `ChartTypePlugin` / `OverlayPlugin`), and the chart event names + payloads.

  **Breaking from 0.x:** `chart.replay()` is renamed to `chart.replayStart()`, for consistency with `replayPause` / `replayResume` / `replayStop` / `replaySeek`.

### Patch Changes

- Updated dependencies [96946ac]
  - @tradecanvas/commons@1.0.0

## 0.15.0

### Minor Changes

- b06c803: Add the v1 extension contracts — the frozen foundation for a real trading surface and a plugin ecosystem.

  - **`ExecutionAdapter`** — a strategy interface (mirroring `DataAdapter`) that turns the display-only trading overlay into a trading surface. The chart routes its emitted order/position intents into the adapter; the adapter is the single source of truth and emits authoritative `orders` / `positions` back for the chart to render. Fully backward-compatible: with no adapter connected, intents remain plain events.
  - **`PaperExecutionAdapter`** — reference in-memory implementation: virtual fills, hedging-style positions, pending limit/stop triggering via `setMarkPrice`, and SL/TP auto-close. The safe sandbox for demos and tests.
  - **Plugin SDK** — `PluginManager` is now a real registry over four plugin kinds (`IndicatorPlugin`, `DrawingPlugin`, plus new `ChartTypePlugin` and `OverlayPlugin`), unified by a `ChartPlugin` union. Adds a global `registerPlugin()` (inherited by every chart created afterward), a constructor `plugins: []` option, and `chart.plugins.register/unregister/list`. The legacy `registerIndicator` still works.

  Also fixes `Chart.version`, which was hardcoded to a stale `0.7.0`; it is now injected from `package.json` at build time so it can never drift again.

### Patch Changes

- c79be24: Fix widget popups that could not be closed (Price Alerts panel, bracket bar). Their `display: flex` rule silently overrode the `hidden` attribute's `display: none`, so calling `el.hidden = true` left them on screen. Added a namespaced normalize rule that forces `hidden` to win for every `tcw-`-prefixed widget element, fixing the current cases and future-proofing the rest.

  Also fix the Price Alerts form overflowing the panel: its grid inputs/selects now get `width: 100%; min-width: 0; box-sizing: border-box` so they shrink to their column instead of spilling past the panel edge.

- Updated dependencies [b06c803]
- Updated dependencies [b06c803]
- Updated dependencies [c79be24]
  - @tradecanvas/commons@0.15.0

## 0.14.0

### Minor Changes

- 794b707: Indicator-depth release: 12 new panel indicators across four batches, bringing the built-in library to 66.

  - Volume flow: Ease of Movement (`emv`), Price Volume Trend (`pvt`), Williams A/D (`wad`)
  - Volatility & momentum: Chaikin Volatility (`chaikinvol`), Relative Vigor Index (`rvi`), Stochastic RSI (`stochrsi`)
  - Oscillators: Percentage Price Oscillator (`ppo`), Accelerator Oscillator (`ac`), Relative Momentum Index (`rmi`)
  - Deviation & sentiment: Disparity Index (`disparity`), Qstick (`qstick`), Pretty Good Oscillator (`pgo`)

  Also fixes an unused import in the Accelerator Oscillator that broke the type-declaration build.

### Patch Changes

- 69b45d8: Add three more panel indicators: Chaikin Volatility (`chaikinvol`), Relative Vigor Index (`rvi`), and Stochastic RSI (`stochrsi`).
- 54cf6fd: Add three more panel indicators: Percentage Price Oscillator (`ppo`), Accelerator Oscillator (`ac`), and Relative Momentum Index (`rmi`).
- Updated dependencies [69b45d8]
- Updated dependencies [794b707]
- Updated dependencies [54cf6fd]
  - @tradecanvas/commons@0.14.0

## 0.13.0

### Minor Changes

- d904d59: feat: Fisher Transform, Detrended Price Oscillator, and Balance of Power indicators

  - `fisher` — Fisher Transform (John Ehlers): Gaussian-normalizes price so
    turning points appear as sharp peaks, plotted with a one-bar lagged trigger
    line (the log singularity is clamped). Zero-centered.
  - `dpo` — Detrended Price Oscillator: removes the longer trend
    (`close[i − period/2 − 1] − SMA(close, period)`) to expose price cycles.
  - `bop` — Balance of Power: per-bar buyer/seller strength
    `(close − open)/(high − low)`, SMA-smoothed, bounded to [−1, 1].

  All three registered in the indicator menu and unit-tested.

### Patch Changes

- Updated dependencies [d904d59]
  - @tradecanvas/commons@0.13.0

## 0.12.0

### Minor Changes

- f3072ed: feat: more indicators — Know Sure Thing, Elder Ray, Schaff Trend Cycle, Klinger Oscillator, Williams Alligator

  Know Sure Thing (KST)

  - New `kst` panel indicator (Martin Pring) — a momentum oscillator from four
    smoothed rates of change weighted 1:2:3:4 toward the longer cycles, plus an
    SMA signal line. KST crossing its signal (and the zero line) flags momentum
    shifts. Zero-centered, auto-scaled, fully configurable ROC/SMA/signal periods.
    Registered in the indicator menu; tested.

### Patch Changes

- Updated dependencies [f3072ed]
  - @tradecanvas/commons@0.12.0

## 0.11.0

### Minor Changes

- a2279b6: feat: indicator expansion — Vortex, Choppiness, Ultimate Oscillator, Force Index, Connors RSI, Coppock, Chandelier Exit, Session VWAP bands

  Vortex Indicator (VI+ / VI−)

  - New `vortex` panel indicator plots VI+ and VI− from consecutive highs/lows
    normalised by true range (configurable `period`, default 14). VI+ crossing
    above VI− signals an up-trend (and vice-versa); a 1.0 reference line marks the
    pivot. Auto-scales to the visible range. Registered in the indicator menu;
    tested.

### Patch Changes

- Updated dependencies [a2279b6]
  - @tradecanvas/commons@0.11.0

## 0.10.0

### Minor Changes

- d7d777f: feat: draggable bracket order entry

  - **Place an entry + stop-loss + take-profit bracket by dragging.**
    `chart.startBracket('buy' | 'sell', entry?)` opens a live preview — an entry
    line plus shaded red (risk) and green (reward) zones with price and R:R
    labels. Drag any of the three lines to retune (entry translates the whole
    bracket; SL/TP clamp to the correct side). Confirm with <kbd>Enter</kbd> /
    `confirmBracket()`, cancel with <kbd>Esc</kbd> / `cancelBracket()`.
  - Emits a single typed **`bracketPlace`** event
    (`{ side, entry, stopLoss, takeProfit, riskReward }`) — the chart never places
    orders itself, matching the host-owned trading model.
  - Widget: green/red **Long/Short toolbar buttons** start a bracket at the
    latest price; a floating **Place / Cancel** bar appears while placing.
  - Core: new `BracketTool` with pure, tested helpers (`computeBracketDefaults`,
    `bracketRiskReward`) housed in the `TradingManager` pointer/render pipeline;
    `InteractionManager` gains an Enter-to-confirm hook.

### Patch Changes

- a160c43: feat: mobile / touch pass

  - **Long-press tooltip pin** — press-and-hold (~500 ms with < 8px movement) on
    the chart pins an OHLC tooltip at the bar under your finger, the mobile
    equivalent of Alt+click on desktop. Cancelled by movement, by a second
    finger landing, or by `Esc`.
  - **Touch axis-drag scaling** — single-finger drag inside the price-axis
    strip (right) or time-axis strip (bottom) scales that axis exactly like
    the desktop mouse-drag gesture. No more "I can only zoom with pinch."
  - **Bottom-sheet modals** — under 640 px viewports, settings / hotkey sheet /
    command palette / symbol search slide up from the bottom with a grab handle
    and `env(safe-area-inset-bottom)` padding for the iPhone home indicator.
    Hotkey sheet collapses to a single column. Sheet width is full-viewport,
    border-radius only on the top corners.
  - **Bigger touch targets** under 768 px — toolbar height 40→44 px, buttons
    pad up to 40 px square. Apple HIG-compliant.
  - **Hotkey sheet** now documents the touch gestures alongside keyboard
    shortcuts.

- Updated dependencies [6646fa0]
- Updated dependencies [053ef97]
- Updated dependencies [d7d777f]
- Updated dependencies [a160c43]
- Updated dependencies [bf54565]
- Updated dependencies [226e12c]
- Updated dependencies [a160c43]
- Updated dependencies [8f69419]
  - @tradecanvas/commons@0.10.0

## 0.9.0

### Minor Changes

- feat: axis-drag scaling, measure tool, symbol search + premium CSS

  - **Axis-drag scaling**: drag the price axis vertically to compress/expand the
    price scale (disables auto-scale); drag the time axis horizontally to zoom.
    Double-click the price axis to re-enable auto-scale; double-click the time
    axis to fit all data. Cursor changes to `ns-resize` / `ew-resize` over the
    respective strips.
  - **In-canvas axis polish**: price + time axes now render with subtle dividers,
    thin tick notches, and refined typography weight — drops the heavy per-label
    background rectangles for a cleaner feel.
  - **Widget CSS refresh**: new design tokens (typography, motion, elevation,
    shape), Inter + JetBrains Mono stacks, smooth cubic-bezier transitions,
    refined hover/active/focus states, subtle gradient toolbar/sidebar surfaces,
    larger radii on modals/command palette, animated `connected` status pulse,
    refined scrollbars, reduced-motion support.
  - New `Viewport.scalePriceRange(factor)` and `AxisDragHandler` exports for
    consumers building custom axis interactions.
  - **Measure tool**: hold <kbd>Shift</kbd> and drag on the chart to draw a
    transient ruler showing bar count, time span, price Δ, and %. Exported as
    `MeasureOverlay` from `@tradecanvas/core` (lives next to the existing
    click-anchored `MeasureTool` drawing — they coexist).
  - **Symbol search modal**: clicking the toolbar symbol (or pressing
    <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>P</kbd>) opens a fuzzy-search picker over
    the configured `symbols[]`. Replaces the previous click-to-cycle behavior,
    which broke down past 3-4 symbols. New `widget.setSymbols(string[])` API
    updates the catalog at runtime.
  - **Strategy library**: four reference strategies under
    `@tradecanvas/analytics` — `smaCrossStrategy`, `rsiReversionStrategy`,
    `donchianBreakoutStrategy`, `bollingerReversionStrategy`. All return a
    `StrategyFn` ready to feed `Backtester.run()`.
  - **Hotkey sheet**: press <kbd>?</kbd> in the widget to open a categorized
    keyboard-shortcut reference (search, chart manipulation, drawing, keyboard
    navigation).
  - **Replay scrubber UI**: toolbar play button toggles a floating bottom
    scrubber bar with play/pause, step-back/step-forward, draggable progress
    scrubber, and a speed select (0.5×–100× bars/sec). Drives the existing
    `chart.replay*()` API and restores the original data series on exit.
    `ReplayManager.seekTo` now emits a synchronous `bar` event so seeking while
    paused immediately repaints the chart slice.
  - **Monte Carlo simulation** (`runMonteCarlo`): shuffles realised trade order
    N times to expose path-dependence. Returns per-step P5/P25/P50/P75/P95
    equity bands, final-equity percentiles, probability-of-profit, and
    worst-case max drawdown across the runs. Deterministic with a seed.
  - **Saved layouts**: opt-in widget option `persistLayouts: true` snapshots
    per-symbol chart type + indicators + drawings + alerts into localStorage
    and re-applies them when the user switches back. `widget.clearSavedLayout()`
    resets a saved entry. Default key prefix `tcw:layout:{symbol}`.
  - **Pinned tooltip**: Alt/Option-click the chart to anchor an OHLC tooltip
    at the hovered bar. The live crosshair tooltip then shows the price / %
    / bar-count delta to the pinned bar. Esc unpins. New `PinnedTooltip`
    export from `@tradecanvas/core`.
  - **Hover axis labels**: Pill badges follow the crosshair
    on the right axis (current price under cursor) and the bottom axis
    (current time). Rendered with inverted theme colors + a triangular notch
    pointing at the crosshair line. Painted on the UI layer so they always
    sit on top of the static axis labels.
  - **Bar hover highlight**: a subtle translucent column behind the crosshair
    marks which bar the cursor is on — much easier to read in dense candle
    charts.
  - **Volume Profile**: optional horizontal histogram of traded volume
    bucketed by price over the visible range, with point-of-control
    highlighting. Toggleable via the new `chart.setVolumeProfileVisible()`
    API and the widget settings sheet (off by default).
  - **CSV / JSON drag-and-drop**: drop an OHLCV file onto the chart and it
    loads instantly. Parser auto-detects delimiter (`,` `;` tab `|`), header
    vs. headerless, ISO timestamps vs. unix s/ms, object-of-rows vs.
    array-of-arrays JSON, sorts ascending, and de-dups same-timestamp rows.
    Exported as `parseOHLCV` + `DragDropImporter` from `@tradecanvas/chart`.
    Enabled by default in the widget — opt out with `dragDropImport: false`.
  - **Watchlist sidebar**: opt-in right-side panel listing the widget's
    symbols with last price, % change, and a mini sparkline. Click a row to
    switch symbol. Active symbol updates from the live stream; other rows
    can be fed from your own WebSocket via `widget.setWatchlistEntry()`.
    Enable with `watchlist: true`.
  - **Day-separator dividers**: time-axis-area faint vertical lines at day
    boundaries, heavier at week/month/year boundaries with inline date
    labels. Auto-suppressed on daily-or-coarser timeframes so weekly charts
    don't paint a wall of lines.
  - **Toasts**: widget now has a `toast(msg, kind?)` helper for transient
    feedback (used by the drag-drop importer; available to apps).

### Patch Changes

- Updated dependencies
  - @tradecanvas/commons@0.9.0

## 0.8.2

### Patch Changes

- 7e5c9e1: Fix: `allowShort: false` no longer blocks closing or partially closing an existing long position.

  Previously the Backtester rejected **any** sell-side order when `allowShort` was disabled, including the sell that flattens a long. This made `ctx.close()` throw `Error: shorting is disabled` for long-only strategies — exactly the case `allowShort: false` is supposed to support.

  The semantics now match expectation: `allowShort: false` means _don't go net short_. A sell order is allowed when:

  - The current position is long, AND
  - The sell quantity ≤ the long quantity

  Sells that would flip net short (e.g. selling 10 when the position is +5) still throw.

  ```ts
  const bt = new Backtester({ initialCash: 10_000, allowShort: false });

  bt.run(bars, (ctx) => {
    if (!ctx.position)
      ctx.placeOrder({ side: "long", type: "market", quantity: 5 });
    else ctx.close(); // ← now works
  });
  ```

  - @tradecanvas/commons@0.8.2

## 0.8.1

### Patch Changes

- @tradecanvas/commons@0.8.1

## 0.8.0

### Minor Changes

- 1a9fce1: Strategy & pro charting release.

  **New package**: `@tradecanvas/analytics` (private, source-only for now) — `Backtester`, `Portfolio`, `computeRiskMetrics`, plus configurable `Commission` and `Slippage` models. Bar-by-bar execution model where strategies place orders on bar N that fill on bar N+1; emits a typed `BacktestResult` with fills, closed trades, an equity curve, and summary metrics (Sharpe, Sortino, Calmar, CAGR, max drawdown, win rate, profit factor, expectancy).

  **Replay mode**: new `ReplayController` in `@tradecanvas/core` plays a historical `DataSeries` forward at controlled speed with start / pause / resume / step / seek / setSpeed. Decoupled from `Chart` so it can drive both UI replay and headless backtests.

  **Pro charting**:

  - New `equivolume` chart type (full-range boxes with width proportional to volume share, colored by close vs prior close).
  - New `fibTimeZones` drawing tool (vertical Fibonacci interval projections from a two-anchor time span).

  **API additions**:

  - `ReplayController(opts)` with `ReplayEventMap` (`bar`, `finished`, `stateChange`)
  - `EquivolumeRenderer` exported from `@tradecanvas/core`
  - `FibTimeZonesTool` exported and registered by `registerBuiltInDrawingTools`
  - `'equivolume'` added to `ChartType`; `'fibTimeZones'` added to `DrawingToolType`
  - Widget catalog (`CHART_TYPES`) lists Equivolume

### Patch Changes

- Updated dependencies [1a9fce1]
  - @tradecanvas/commons@0.8.0
