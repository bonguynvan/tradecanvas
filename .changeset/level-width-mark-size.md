---
'@tradecanvas/script': minor
'@tradecanvas/chart': minor
'@tradecanvas/core': minor
'@tradecanvas/commons': minor
---

An indicator sets how wide a level is drawn and how large a markers plot's marks are. In a script, `hline(70, { width: 2 })` draws the level 2 px wide (1 to 10) and `shape(title, { size: 16 })` draws each mark 16 px across (2 to 40). An indicator of your own says the same in its descriptor: `levelLooks: [{ price: 70, width: 2 }]`, and `size` on a plot of `kind: 'markers'`. A size the viewer sets in the indicator's settings is over the one declared; `'auto'` there is the declared one, or as wide as the bars allow with none.
