---
"@tradecanvas/chart": minor
---

`ChartWidget` loads less as a page opens: its stylesheet comes written short (the widget's own CSS, a third of its code before), and the dock's alerts, objects, symbol info, tape and depth ladder, the order ticket and the account panel load their code the first time they open, as the larger dialogs do, or once the page is idle. `new ChartWidget()` brings in 458 kB gzipped where it was 504. `ChartWidget.preload()` loads that code at once, for a page that opens a panel from code as it starts.
