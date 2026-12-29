---
'@tradecanvas/chart': patch
---

A widget in a narrow column (a chart among five or six across `ChartWidgetGrid`, or four across on a tablet) keeps its symbol's name on its toolbar. The chart's own controls took the bar and left the symbol's button 16 px wide, with no letter in it. A bar out of room now lets its dividers go and keeps room for a ticker, then puts Compare, the symbol's info and Indicators under "More", one at a time; the symbol's button goes as narrow as a button only when that is not enough. Under a finger, Indicators and Compare are a finger's press wide with their icon alone (they were 30 px). The status bar there keeps "More" whole: the clock shows its time alone when "More" has no room beside it, its zone left to the zones' menu and to screen readers.
