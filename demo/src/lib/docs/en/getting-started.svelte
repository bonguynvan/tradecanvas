<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Getting Started — TradeCanvas docs</title>
  <meta name="description" content="Install TradeCanvas, the MIT trading chart with 138 indicators, 76 drawing tools and no logo on the chart, and render a chart in a minute." />
</svelte:head>

<h1>Getting started</h1>
<p>Install TradeCanvas and render a chart in under a minute.</p>
<p>
  TradeCanvas is MIT licensed and draws no logo on the chart. It has
  25 chart types, 138 indicators and 76 drawing tools built in.
</p>

<h2>Installation</h2>
<p>Use whichever package manager you prefer:</p>
<pre><code>npm install @tradecanvas/chart
# or
pnpm add @tradecanvas/chart
# or
yarn add @tradecanvas/chart</code></pre>

<h2>Drop-in widget</h2>
<p>
  <code>ChartWidget</code> is the fastest path to a working chart. It renders a full
  trading UI inside any host element — toolbar, drawing sidebar, settings
  dialog, status bar — with zero framework dependency.
</p>

<pre><code>{`import { ChartWidget } from '@tradecanvas/chart/widget'
import { BinanceAdapter } from '@tradecanvas/chart'

const widget = new ChartWidget(document.getElementById('chart')!, {
  symbol: 'BTCUSDT',
  timeframe: '5m',
  theme: 'dark',
  adapter: new BinanceAdapter(),
  historyLimit: 500,
  trading: true,
  // Optional features
  watchlist: true,         // a watchlist in the dock; widget.openPanel('watchlist') opens it
  persistLayouts: true,    // remember per-symbol indicators / drawings
  // dragDropImport defaults to true — drop a CSV / JSON onto the chart
})`}</code></pre>

<p>
  Out of the box, the widget supports a full set of pro-trader gestures:
  drag past the last bar into empty future space, drag the price/time axes to scale,
  <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+drag to select several drawings, <kbd>Shift</kbd>+drag to measure,
  <kbd>Alt</kbd>+click to pin a tooltip, <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd>
  for the command palette, <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>P</kbd> for symbol search,
  and <kbd>?</kbd> to see the full shortcut sheet.
</p>

<h2>Headless Chart</h2>
<p>
  For full control over the surrounding UI, use the lower-level <code>Chart</code>
  class directly. You bring your own toolbar; you keep all features:
</p>

<pre><code>{`import { Chart } from '@tradecanvas/chart'

const chart = new Chart(host, {
  chartType: 'candlestick',
  theme: 'dark',
})

chart.setData(bars)
chart.addIndicator('sma', { period: 20 })`}</code></pre>

<h3>If the chart is empty</h3>
<p>
  The host element may have no height, or the chart may have no bars. To tell which, add this
  line after <code>setData</code> (if you fetch the bars, after they arrive) and read the
  browser console:
</p>
<pre><code>{`console.log(host.clientHeight, chart.getData().length)`}</code></pre>
<ul>
  <li>
    <strong>The first number is <code>0</code>: the host has no height.</strong> Nothing shows,
    not even the chart's background. The canvases are positioned over the host and do not
    stretch it, so give it a height in CSS, such as <code>height: 400px</code>. A percentage
    height needs a parent with a height of its own. The chart follows the new size by itself.
  </li>
  <li>
    <strong>The second number is <code>0</code>: the chart has no bars.</strong> Check that
    <code>setData</code> was given an array with bars in it. Their times and prices must be
    numbers: a bar with a price as text (<code>"101.5"</code>) is left out, and
    <code>setData</code> warns in the console how many bars it left out. Convert such values
    with <code>Number(text)</code> first.
  </li>
</ul>
<p>Both can be true at once, so read both numbers.</p>

<h2>Framework wrappers</h2>
<p>
  React, Vue, and Svelte wrappers are available in the
  <a href={href('/docs/frameworks')}>frameworks</a> section.
</p>

<h2 id="ai">With a coding agent</h2>
<p>The quickest way: ask your agent, in any tool, to set it all up. It reads the install steps in <code>llms.txt</code>, tells you what each command runs, asks whether the skill goes in this project or every one, and adds the package, the skill and, if you want it, the MCP server, without touching your code:</p>
<pre><code>{`Install TradeCanvas for me by reading https://tradecanvas.dev/llms.txt`}</code></pre>
<p>Coding agents can learn TradeCanvas instead of guessing it. The <strong>agent skill</strong> teaches the API with examples that are type-checked; in Claude Code it installs with two commands:</p>
<pre><code>{`/plugin marketplace add bonguynvan/tradecanvas
/plugin install tradecanvas@tradecanvas`}</code></pre>
<p>The <strong>MCP server</strong>, <code>@tradecanvas/mcp</code>, answers from the library's own catalog: indicator ids, their params and the keys of their lines; drawing tools and the points each takes; the options of <code>ChartWidget</code>, <code>Chart</code> and <code>ChartWidgetGrid</code>, and of the finance charts; feature switches and style keys. Its <code>validate_options</code> tool checks an options object before it is used and names the option that was meant. In Claude Code:</p>
<pre><code>{`claude mcp add tradecanvas -- npx -y @tradecanvas/mcp`}</code></pre>
<p>Cursor, Claude Desktop and most other clients take the same command in their MCP settings:</p>
<pre><code>{`{
  "mcpServers": {
    "tradecanvas": { "command": "npx", "args": ["-y", "@tradecanvas/mcp"] }
  }
}`}</code></pre>
<p>Codex adds it with <code>codex mcp add tradecanvas -- npx -y @tradecanvas/mcp</code>, or reads it from <code>~/.codex/config.toml</code>, where the key is <code>mcp_servers</code>:</p>
<pre><code>{`[mcp_servers.tradecanvas]
command = "npx"
args = ["-y", "@tradecanvas/mcp"]`}</code></pre>
<p>On Windows outside WSL, npx starts through <code>cmd</code>: <code>claude mcp add tradecanvas -- cmd /c npx -y @tradecanvas/mcp</code>, or in the settings <code>"command": "cmd", "args": ["/c", "npx", "-y", "@tradecanvas/mcp"]</code>. In Git Bash, which runs the <code>!</code> commands of Claude Code on Windows, write <code>//c</code>: Git Bash turns <code>/c</code> into a path.</p>
<p>Or with nothing to install: tradecanvas.dev runs the same server at <code>https://tradecanvas.dev/mcp</code>, at the library's latest version. In Claude Code:</p>
<pre><code>{`claude mcp add --transport http tradecanvas https://tradecanvas.dev/mcp`}</code></pre>
<p>Clients that connect by URL take it as it is: a custom connector in claude.ai, or <code>"url": "https://tradecanvas.dev/mcp"</code> in place of <code>"command"</code> in Cursor's settings. The package above answers for the version you installed; the URL, for the latest.</p>
<p>Without either, <a href="https://tradecanvas.dev/llms.txt">llms.txt</a> and <a href="https://tradecanvas.dev/llms-full.txt">llms-full.txt</a> hand an assistant the docs in one file.</p>

<h2>Next steps</h2>
<ul>
  <li><a href={href('/docs/api')}>API reference</a> — full surface of <code>Chart</code> and <code>ChartWidget</code></li>
  <li><a href={href('/docs/chart-types')}>Chart types</a> — 25 built-in chart types</li>
  <li><a href={href('/docs/indicators')}>Indicators</a> — catalog of 138 indicators</li>
  <li><a href={href('/docs/realtime')}>Realtime &amp; replay</a> — streaming adapters and replay mode</li>
  <li><a href={href('/docs/analytics')}>Analytics</a> — strategy backtester and risk metrics</li>
</ul>
