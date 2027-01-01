---
'@tradecanvas/script': patch
---

A script that starts with one bar and is fed the rest reads a higher interval as one loaded whole does. It never learned how far apart the bars are, so `request.security(…, { atClose: true })` took every bar for the one that closes the higher interval's, and a week or a month read on an exchange's clock could start a dated day late. A gap between the first two bars, a weekend say, no longer stands for the spacing of the rest.
