---
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

The wheel and the trackpad. A sideways wheel, two fingers swiped sideways on a trackpad, or Shift + wheel moves the chart by as far as it went: it did nothing before. A swipe that is plainly sideways does not zoom on the little it strays up or down. One wheel event zooms a notch at most (a tenth of the bars' width), so a free-spinning wheel zooms in steps and not in one jump, and a browser that tells the wheel in lines zooms a notch for a notch. Over the price axis the wheel scales the price, a notch as a drag of 15 px along it, where it zoomed the time scale. A double-click on the time axis puts the bars back at the width the chart opened at, at the newest ones (`resetTimeScale()`), where it showed every bar loaded; `fitContent()` still does that.
