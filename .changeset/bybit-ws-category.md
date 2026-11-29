---
'@tradecanvas/core': patch
---

`BybitAdapter` opens the public stream of its `category` (`linear`, `inverse`), where it always opened the spot one.
