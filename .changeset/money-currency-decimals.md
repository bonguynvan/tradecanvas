---
'@tradecanvas/chart': patch
---

The widget's money (the order ticket's value, risk, reward and what the account has free, and the account panel's figures) is written in no more decimals than its currency has: the market's (`setMarket`), else the account's. A HOSE order read "2,640,000.00" where dong have no cents; it reads "2,640,000", as it did with prices written in dong. Money in a currency with cents keeps the price step's decimals, two at most.
