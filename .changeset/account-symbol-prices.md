---
'@tradecanvas/chart': patch
---

The account panel writes another symbol's prices in that symbol's decimals: its own (`pricePrecision`) where the symbol's information has them, else as many as its prices have, where the chart's decimals wrote a coin's 0.00000382 as 0.00 on a BTCUSDT chart. Positions, orders, fills and the log alike. ChartWidget saves the chart as an image at once with Alt+S (switch `hotkeys.screenshot`), written beside Save image in the camera's menu, in the command palette and on the shortcut sheet.
