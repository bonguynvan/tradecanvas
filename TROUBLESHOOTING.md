# Troubleshooting

This guide covers common install, rendering, data, framework integration, and build problems in TradeCanvas.

## Before you start

1. Confirm that Node.js and pnpm are available, then install workspace dependencies from the repository root with `pnpm install`.
2. Run the demo or example closest to your use case before debugging your own integration.
3. Check the browser console for errors and note the package, chart type, renderer, and framework you use.
4. Reduce the problem to the smallest dataset and chart configuration that still reproduces it.

## The chart does not render

- Confirm that the container has a non-zero width and height when the chart is created.
- Check that the chart is created after the container exists in the DOM.
- Look for browser console errors from Canvas, WebGL, or framework lifecycle code.
- Try the Canvas 2D renderer if WebGL is unavailable or blocked in the browser.
- Destroy the chart instance when the component unmounts, then create a fresh instance on remount.

## Candles or indicators look wrong

- Check that timestamps are sorted, unique, and in the unit expected by the API.
- Confirm that open, high, low, close, and volume values are numbers, not strings.
- Remove null, undefined, and NaN values before passing data to the chart.
- For indicators, confirm that enough warm up candles are supplied for the indicator period.
- Compare the same dataset in the demo to separate data problems from integration problems.

## Drawing tools or interactions do not respond

- Check whether another element overlays the chart and intercepts pointer events.
- Confirm that interaction options are enabled in the chart configuration.
- Test in a desktop browser if the problem was first seen on touch input.
- Check whether a framework re-render recreates the chart and resets tool state.

## Framework integration problems

- Use the package for your framework, such as React, Vue, or Svelte, if one is available.
- Keep chart creation and destruction in the component lifecycle hooks recommended by the framework package.
- Avoid storing the chart instance in reactive state if the framework wraps objects in proxies.
- Update data through the chart API instead of recreating the whole chart for every tick.

## Build or test failures

- Install dependencies with pnpm from the workspace root so package links resolve correctly.
- Run the failing package test or build command on its own.
- Check the Node.js and pnpm versions against `package.json`.
- Run the same command from a clean checkout to see whether the failure exists without your changes.

## Reporting a problem

Open an issue with the TradeCanvas package and version, framework, browser, renderer, chart type, a small data sample, configuration, console errors, and steps to reproduce the problem. Do not include private trading account data or API keys.
