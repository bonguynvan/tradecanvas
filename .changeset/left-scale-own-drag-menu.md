---
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

The left price scale is dragged and right-clicked on its own. While it reads lines of its own (compare lines, overlays on it), a drag on it stretches it and leaves the price scale as it is, where it did nothing; a double-click on it, or the new `chart.resetLeftPriceScale()`, fits it again. The stretch stays while its lines scroll off screen and back; other lines on it start as fit. A right-click there gives `chartContextMenu` the area `'priceAxis'` with `side: 'left'` and no price, and `ChartWidget` opens the left scale's own menu: its reset, where the compare lines go (by their prices, all on the left scale or all on the price scale, offered on the price axis's menu too) and the settings. The left scale's labels give way to its tags, as the price scale's do, and a compare added on a scale of its own is tagged there as a compare line is, with the indicators' value tags off. On a percent or indexed scale the last price's tag reads as the scale does, not in price. In core, `AxisScaleCallback` and the axis double-click are given where the drag or click was, `IndicatorEngine.getLatestOverlayValues` takes `otherSymbolsOnly`, and `AxisStrips.left.scales` is true when the strip scales its own range.
