---
'@tradecanvas/chart': patch
'@tradecanvas/core': patch
---

Nothing is left running when a chart, a widget or a grid is used after `destroy()`:

- `ChartWidgetGrid.setLayout` builds no charts, and `setActive`, `setTheme`, `setUI`, `setSync`, `setFeatures` and `restoreLayout` do nothing.
- `ChartWidget.setSymbol` and `setTimeframe` open no connection.
- `Chart.connect` and `Chart.connectExecution` connect to nothing.

A `ChartWidget` given no container throws before it adds its stylesheet to the page. An adapter connected again without a disconnect closes its first socket: this covers `WebSocketAdapter` and the adapters built on it, and `BinanceAdapter`.
