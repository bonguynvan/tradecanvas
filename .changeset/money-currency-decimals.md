---
'@tradecanvas/chart': patch
---

The widget's money (the order ticket's value, risk, reward and what the account has free, and the account panel's figures) is written in no more decimals than its currency has. The order's value, risk and reward take the market's currency (`setMarket`), else the account's; what the account has free and the account panel's figures take the account's, whatever the chart shows. A HOSE order read "2,640,000.00" where dong have no cents; it reads "2,640,000", as it did with prices written in dong. The order's money in a currency with cents keeps the price step's decimals, two at most; the account's money in a named currency takes that currency's, so a USD account reads "500.00" where an integer price step wrote "500".
