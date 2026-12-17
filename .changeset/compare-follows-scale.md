---
'@tradecanvas/chart': minor
'@tradecanvas/mcp': patch
---

Compare lines follow the price scale: at their own prices on a regular or logarithmic scale, the chart's first, and rebased on a percentage or indexed-to-100 scale. A line added with `chart.addCompareSymbol` on a regular scale was rebased onto the chart's own price, and turning % off after a percent compare in ChartWidget left it so, which read on the price axis as a price the other symbol never had. `setCompareMode('percent')` keeps the rebased line on a price scale, until the scale changes. The MCP server's migration note for an extra line says so.
