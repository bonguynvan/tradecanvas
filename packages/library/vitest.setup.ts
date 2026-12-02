import { preloadBuiltInIndicators } from '@tradecanvas/core';

// Every built-in indicator's code in up front, as `Chart.preloadIndicators()` has it: the tests
// read an indicator's values as it is added. Chart.indicatorCode.test.ts sees the code load.
await preloadBuiltInIndicators();
