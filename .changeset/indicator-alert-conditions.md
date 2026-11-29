---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

Indicators can say moments a viewer can set an alert on: a descriptor's `alertConditions` names output fields that are 1 where a condition holds. The widget's alert form lists each as "<name>: <title>", asks nothing more of it, and the alert fires as the condition turns true, with its own message unless one is typed. `defineIndicator` takes `alertConditions` too.
