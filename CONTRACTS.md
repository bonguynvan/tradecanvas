# What stays stable in 3.x

Code you write against the parts below keeps working through every 3.x release.
Each part may grow. Nothing in it is renamed, removed or made to mean something
else before the next major version.

The published types are the exact contract, and the docs say how to use them.
Where this page and the types differ, the types are right.

| Part | What is promised | Types | Docs |
|---|---|---|---|
| `DataAdapter` | A feed you wrote keeps connecting to the chart. | [`realtime.ts`](packages/commons/src/types/realtime.ts) | [Realtime data](https://tradecanvas.dev/docs/realtime/) |
| `ExecutionAdapter` | A broker connection you wrote keeps taking the chart's orders and feeding it orders and positions. | [`execution.ts`](packages/commons/src/types/execution.ts) | [Trading](https://tradecanvas.dev/docs/trading/) |
| `IndicatorPlugin`, `DrawingPlugin`, `ChartTypePlugin`, `OverlayPlugin` | A plugin you wrote keeps registering, computing and drawing. | [`indicator.ts`](packages/commons/src/types/indicator.ts), [`drawing.ts`](packages/commons/src/types/drawing.ts), [`contracts.ts`](packages/library/src/plugins/contracts.ts) | [Plugins](https://tradecanvas.dev/docs/plugins/) |
| Style keys, the names in `CHART_STYLE_KEYS` | A key you set keeps its name and the kind of value it takes. | [`style.ts`](packages/commons/src/types/style.ts) | [Styling](https://tradecanvas.dev/docs/styling/#overrides) |
| Widget switches, the names in `WIDGET_FEATURES` | A switch you set keeps its name and what it turns off. | [`widgetFeatures.ts`](packages/library/src/widget/widgetFeatures.ts) | [Customization](https://tradecanvas.dev/docs/customization/#switches) |
| Chart events, the names in `ChartEventType` | An event you listen to keeps its name and keeps being sent for what it says. | [`events.ts`](packages/commons/src/types/events.ts) | [API](https://tradecanvas.dev/docs/api/) |
| The widget's CSS hooks: the `--tcw-*` variables on `.tcw-root`, `data-tcw-part`, `data-tcw-off`, `data-host-button` and `data-host-item` | The hooks keep their names, so a rule of yours keeps finding its part. Other class names are internal and may change. | | [Customization](https://tradecanvas.dev/docs/customization/#css) |

## What may be added

- **Interfaces**: optional members, and optional arguments at the end of a
  method. An adapter or a plugin that leaves them out works as before.
- **Events**: new names.
- **CSS hooks**: new variables and new part names.
- **Style keys and switches**: new names. A new switch is on unless you set it
  to `false`, like the others.

The default look is not part of the promise: a minor release may change what a
style key or a CSS variable you have not set resolves to.

## When something has to go

It is marked deprecated in a 3.x release, keeps working until 4.0, and is listed
in the [changelog](CHANGELOG.md) with what to use instead.

`@tradecanvas/script` has its own version line, still before 1.0, and is not
covered here.
