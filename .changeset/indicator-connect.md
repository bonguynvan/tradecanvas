---
'@tradecanvas/commons': minor
'@tradecanvas/core': minor
'@tradecanvas/chart': minor
---

An indicator computed somewhere else (a worker, a server) can say when its output is in: `connect(host)` on the plugin is called once for each chart it is registered with, and `host.recompute(config)` has that chart calculate the instance again, with the indicators that read it, and draw them. `release(config)` tells it an instance is gone.
