---
'@tradecanvas/chart': minor
'@tradecanvas/mcp': patch
---

Instant orders from Sell and Buy on the chart.

With instant orders on, a quantity field takes the spread's place between the widget's Sell and Buy buttons, and a press on either asks for an order at the market for that quantity, where it otherwise opens the order ticket. The buttons are filled while they do.

- Off until asked for: `instantOrders: true` starts with them on, the trader turns them on and off in the toolbar's Trade menu, and `widget.setInstantOrders(on)` and `widget.isInstantOrders()` do from code.
- Confirmed first, like any trade one press would make: it takes `confirmOrders: false` as well for one press to send the order.
- Held back as the ticket's market order is, with a note that says why: with no live price, while trading is halted, without a quantity or off the market's lot, and where the broker's rules take no order at the market. Under those rules the order goes by the exchange's name (`exchangeType`).
- The quantity starts on the market's lot (else 1), moves by it, and starts over with the symbol.
- After an order goes, the buttons take no press until the broker answers it and for half a second at least, so a double press is one order. With no answer in ten seconds they take a press again and say to check the orders first.
- The widget does not keep the choice between visits: `onInstantOrdersChange` tells the app when it changes.
- A new switch, `instantOrders`, takes the entry out of the Trade menu and keeps them off.

`@tradecanvas/mcp`: the catalog knows the `instantOrders` option and switch and `onInstantOrdersChange`.
