# Frequently asked questions

## What is tradecanvas?

tradecanvas is an open source chart library for trading apps. It covers common chart types, indicators, drawing tools, and trading focused user interface features.

## Which frameworks can I use it with?

The project provides packages for React, Vue, and Svelte, and the core library can be used from TypeScript. Check the packages folder and the README for the package that matches your stack.

## Does it need a charting service or API key?

No. The library renders charts in your own app. You still need to supply your own market data from a source you are allowed to use.

## Canvas 2D or WebGL?

Use Canvas 2D for broad compatibility and simpler setups. Consider WebGL when you render many series, large data sets, or frequent updates and your target browsers support it well.

## Why does my chart look empty?

Check that your data is sorted by time, that timestamps use the format the examples expect, and that the chart container has a non zero width and height when the chart is created.

## Where can I find examples?

Start with the README and the demo folder. The skills folder also contains guidance that may help when integrating the library.

## Where can I get help?

Search existing issues first. When reporting a problem, include your framework, package version, browser, a small data sample, and the smallest code example that shows the issue.
