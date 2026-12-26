---
'@tradecanvas/chart': minor
'@tradecanvas/core': patch
'@tradecanvas/mcp': patch
---

A review of `ChartWidget` and `ChartWidgetGrid`, and what it fixed.

- Enter places a bracket only on the chart in use: not from a text field elsewhere on the page, not on two charts at once, and not from the bracket bar's Cancel or its − and + buttons, where it sent the order.
- In a grid with **Drawings** synced, a chart that joins a symbol another chart shows (added by a larger layout, by a change of symbol, or reading a layout kept for the symbol) keeps both charts' drawings. The first drawing made after it wiped the other chart's.
- A grid's shortcuts go to its active chart after a press on the grid's own bar, before any chart was pressed, and in a chart added by a larger layout. The drawing shortcuts (undo, delete, copy, paste) follow the chart whose toolbar or menu was pressed, not the one whose plot was pressed last.
- Charts a grid adds later open in the theme it was given, and a switch between dark and light on one chart keeps the others' own `Theme`.
- A grid opening a saved layout of fewer charts no longer keeps the charts the previous layout had beyond them.
- A grid's **Time** sync led by a Renko, Kagi or other chart that draws bars of its own sends the times on screen.
- With `persistLayouts`, each chart of a grid keeps a symbol's indicators and drawings under a prefix of its own (`tcw:layout:1:`…): two charts on one symbol wrote over each other's. The first chart keeps the prefix given, and the others read it until they have kept something. New `persistLayouts.readFrom` does the same for a widget moved to another `keyPrefix`.
- A grid taken off the page gives no picture (`toCanvas`, `screenshotDataURL`, `print`, `toPdf` return null or false) where it threw.
- A menu as tall as the room beside its button no longer passes the window's edge by its padding and border.
- The drawing toolbar's colour, width and style choices open inside the chart: above the toolbar when there is no room under it, and moved in from the right edge. In a narrow chart or a grid's cell they were cut.
- A toast stands above the bar of a bracket being placed, where it was behind it, and the docked watchlist's column names stay under the page's header when the list is scrolled.
- With a part of the host's page round the widget in fullscreen (a panel, a grid of charts), the widget's dialogs and menus open inside it; they opened on the page's body, unseen. A grid saving an unnamed layout with Ctrl+S while one of its charts is fullscreen leaves the fullscreen before it asks for the name.
- A symbol or an interval picked on one chart while a grid opens a layout reaches the charts linked to it once the layout has opened; it stayed on that chart.
- An interval being typed shows over the dock's sheet in a narrow widget, and a tool group's list opens over the drawing style panel; each was cut off by the other.
- A tooltip shows over a dialog or a menu its control is in.
- The keyboard's focus ring is whole on the account panel's tabs, the watchlist's sort buttons, the Buy and Sell quote buttons, the symbol search's kind tabs on a phone, and the first row of the indicators dialog, which also no longer scrolls under its heading.

`@tradecanvas/mcp`: the catalog knows `persistLayouts.readFrom`.
- Less work as the crosshair is followed: the Sell and Buy buttons on the chart no longer lay the page out again at each frame of the legend, and the Data Window keeps its rows and writes only the figures that changed.
