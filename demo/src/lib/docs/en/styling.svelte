<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Styling — TradeCanvas docs</title>
  <meta name="description" content="The widget's look as tokens, with seven presets — Graphite, Modern, Print, Studio, Terminal, Capsule, Desk — on even pixels, and the chart's look by key: the grid, crosshair, axes, panes, legend, last price, volume and each chart type, indicator plots and panes." />
</svelte:head>

<h1>Styling the widget</h1>
<p>
  The widget's look is a set of tokens: the corners of each kind of part, control and bar sizes, type, borders,
  shadows, how a chosen button shows, and whether the toolbar and drawing tools sit along the edges or float.
  Start from a preset and change what you like. Colours stay with the theme (<code>dark</code> / <code>light</code>,
  see <a href={href('/docs/api')}>the API</a>); a look works with either. Graphite, the default, and Modern each
  bring a dark and a light of their own; the other looks share the colours that were the widget's before them.
</p>

<h2>Presets</h2>
<table>
  <thead><tr><th>Preset</th><th>Look</th></tr></thead>
  <tbody>
    <tr><td><code>graphite</code> (default)</td><td>
      A trading desk's chrome with no hue of its own: grounds a shade apart (<code>#131416</code> /
      <code>#ffffff</code>) with hairlines between. Few sizes on purpose: controls 20, 24, 28, 36 or 40 px tall,
      every corner 3 px, one shadow for what floats and none elsewhere. What is picked (an interval, a tool, a tab)
      shows on a lighter ground in the text's own colour; amber is kept for what you act on. Switches are boxes
      that are ticked, and the account table's columns are as wide as their figures. Its face is IBM Plex Sans
      where your page loads it, the system's own otherwise. On the chart, without a theme object of yours, its
      colours are <code>GRAPHITE_DARK_THEME</code> and <code>GRAPHITE_LIGHT_THEME</code>.
    </td></tr>
    <tr><td><code>modern</code></td><td>
      A code editor's window, in its Dark Modern and Light Modern colours. The chart on the editor's ground
      (<code>#1f1f1f</code> / <code>#ffffff</code>) with the bars around it a shade off it and hairlines between;
      16 px icons in 28 px buttons on a 38 px toolbar; 4 px controls, 6 px menus and 8 px dialogs. The logo's amber
      (<code>#e8961e</code>) only for what you act on and what you picked, with dark ink on it, and a deeper or
      lighter amber for links and focus. Candles in teal
      (<code>#089981</code>) and red (<code>#f23645</code>), shaded deeper or lighter where they are text, so a
      change reads at 5:1 or more. Its face is Geist where your page loads it, the system's own otherwise; its
      figures are Print's. On the chart, without a theme object of yours, its colours are
      <code>MODERN_DARK_THEME</code> and <code>MODERN_LIGHT_THEME</code>, which a chart of your own can take too.
      A chosen button and tool are the accent's fill (<code>--tcw-accent-fill</code>) with its ink, so a page that sets
      the accent tokens sets those too.
    </td></tr>
    <tr><td><code>print</code></td><td>
      The default before Modern and Graphite, colours and all. Paper and ink. An off-white and an off-black ground, grey for everything that is normal and colour only where
      it means something; hairlines, 3 px controls, 5 px menus and 8 px dialogs; large icons drawn in fine lines;
      labels as written and a medium weight for emphasis; the system's own face (Segoe UI Variable on Windows 11);
      every figure, on the chart too, in a sans face whose digits are one width (Segoe UI on Windows, Helvetica Neue on
      Apple systems, Roboto on Android), so prices line up in columns. A chosen button is solid ink, a chosen tool ink blue.
    </td></tr>
    <tr><td><code>studio</code></td><td>
      Rounded 7 px controls, 11 px menus and 16 px dialogs. Groups are spaced instead of ruled, menus float on soft
      shadows, the interval buttons sit in a segmented track, and a chosen button is a tinted fill.
    </td></tr>
    <tr><td><code>terminal</code></td><td>
      Dense and square: 2 px corners, 26 px controls, rules between groups, capital labels, and a line under the
      chosen button. Price tags on the chart are square.
    </td></tr>
    <tr><td><code>capsule</code></td><td>
      Pills everywhere, pill price tags included. The toolbar and the drawing tools float as islands, menus are
      frosted glass, and a chosen button is a solid pill.
    </td></tr>
    <tr><td><code>desk</code></td><td>
      A desktop trading platform's window: Tahoma at 12 px for the labels and the chart's figures alike, square
      corners and price tags, bars a step tighter (24 px controls), rules between groups, and a tinted chosen button.
      Where there is no Tahoma it falls back to Verdana, Segoe UI or DejaVu Sans.
    </td></tr>
  </tbody>
</table>

<h2>Picking a look</h2>
<pre><code>{`import { ChartWidget, ChartWidgetGrid } from '@tradecanvas/chart/widget'

const widget = new ChartWidget(host, { ui: 'terminal' })
widget.setUI('capsule')        // in place: nothing is rebuilt
widget.getUI()                 // every token, resolved

// A grid: every chart and the grid's bar, and the charts it adds later
const grid = new ChartWidgetGrid(host, { layout: '2x2', widget: { ui: 'terminal' } })
grid.setUI('studio')
grid.getUI()`}</code></pre>

<h2 id="density">Density</h2>
<p>
  The chart and the widget open with room around what they draw. A candle's body is the slot × φ⁻¹ (62%) at every
  zoom, the rest a gap, and the chart opens at φ⁴ ≈ 6.85 px a slot (<code>barLayout: 'golden'</code>), about 250
  bars across a 1920 px screen. The newest bar rests 8 slots from the price axis. The prices keep φ⁻⁴·⁵ (11.5%)
  of the plot's height free above the highest high and below the lowest low; with volume on, the volume band is
  under the candles with a gap of φ⁻⁶ (5.6%) between, so the two never overlap. The legend stands 12 px in from the
  plot's corner. In the widget every size and gap is an even number of pixels, and buttons, bars and menu rows
  have 12 px beside their text.
</p>
<p>
  <code>density</code> sets all of it at once, for the widget in <code>ui</code> and for a chart of your own in its
  options:
</p>
<table>
  <thead><tr><th><code>ui.density</code></th><th>The widget</th><th>Its chart</th></tr></thead>
  <tbody>
    <tr><td><code>'comfortable'</code></td><td>The default: even sizes (in Modern a 28 px button and a 16 px icon, in Print 34 and 20), spacing 2 · 4 · 6 · 8 · 12 · 20 · 32, 12 px of padding in a control.</td><td>Comfortable, golden bars.</td></tr>
    <tr><td><code>'classic'</code></td><td>The look's sizes on the spacing before 2.0: 2 · 3 · 5 · 8 · 13 · 21 · 34, 8 px of padding in a control. With Print (<code>{'{'} preset: 'print', density: 'classic' {'}'}</code>) the widget as it was before 2.0 (at a screen scale of 100% the same pixels, but for the price axis's tick marks, which are sharper), a 33 px button.</td><td>Compact, with the golden bars the widget had.</td></tr>
    <tr><td><code>'compact'</code></td><td>Smaller controls (in Modern a 24 px button, in Print 26, a 16 px icon) on the classic spacing.</td><td>Compact, classic bars.</td></tr>
    <tr><td><code>'spacious'</code></td><td>Bigger controls (in Modern a 34 px button and a 20 px icon, in Print 42 and 26).</td><td>Comfortable, golden bars.</td></tr>
    <tr><td><code>'airy'</code></td><td>Spacious, with the figures on the axes and in the legend in the look's sans face.</td><td>Comfortable, golden bars.</td></tr>
  </tbody>
</table>
<table>
  <thead><tr><th>A chart's <code>density</code></th><th>Bars</th><th>Room past the newest bar</th><th>Above and below the prices</th><th>Over the volume band</th><th>Legend from the corner</th></tr></thead>
  <tbody>
    <tr><td><code>'comfortable'</code> (default)</td><td>golden</td><td>8 slots</td><td>φ⁻⁴·⁵ (11.5%)</td><td>φ⁻⁶ (5.6%)</td><td>12 px in, 8 px down</td></tr>
    <tr><td><code>'compact'</code> (as before 2.0)</td><td>classic: a 2 px gap, 10 px a slot to open</td><td>5 slots</td><td>φ⁻⁵ (9%)</td><td>φ⁻⁷ (3.4%)</td><td>8 px in, 6 px down</td></tr>
  </tbody>
</table>
<pre><code>{`// The widget as it was before 2.0
new ChartWidget(host, { ui: { preset: 'print', density: 'classic' } })
widget.setUI({ preset: 'print', density: 'classic' })

// A chart of your own as it was before 2.0
import { Chart, CHART_SPACING, MONO_FONT_FAMILY } from '@tradecanvas/chart'
const chart = new Chart(host, { density: 'compact', font: { family: MONO_FONT_FAMILY } })
chart.setDensity('comfortable')  // and back
chart.getDensity()               // 'comfortable'
CHART_SPACING.comfortable        // the numbers each density sets

// One part of it
new Chart(host, { barLayout: 'classic' })   // a 2 px gap between bars, the rest comfortable
new Chart(host, { rightMargin: 5 })         // 5 slots past the newest bar
chart.setBarLayout('golden')
chart.setFont({ family: MONO_FONT_FAMILY, sizeSmall: 12 }) // the axes' and tags' face and size
chart.setFont(null)                         // the theme's own font again`}</code></pre>
<p>
  The <code>barLayout</code> and <code>rightMargin</code> a chart is made with stay through a change of density.
  In the widget, <code>chartOptions.density</code>, <code>chartOptions.barLayout</code> and a <code>family</code> in
  <code>chartOptions.font</code> win over the look's; sizes alone in <code>chartOptions.font</code> keep the look's
  face. Over bars on screen a new layout keeps the zoom and only splits each slot again.
</p>

<h3 id="whole-pixels">On whole pixels</h3>
<p>
  At a screen scale of 125% or 150% a CSS pixel is 1.25 or 1.5 device pixels, and a line drawn 1 px wide between
  two of them goes soft. The chart sizes its canvases by the browser's own count of device pixels and puts its
  hairlines on them: the grid, the axes' lines and ticks, the crosshair, the last price's line, order, alert and
  level lines, wicks, a pane's divider and the edges of price tags. A 1 px line is one device pixel wide at 125%
  and at 150%, as the browser draws a 1 px border. In the widget, sizes are even so that an icon sits a whole
  number of pixels from its button's edge and a button from its bar's, and the toolbar's text buttons are a
  whole number of pixels wide where the browser can round a box sized by its content (Chrome and Edge 129 and
  later), so the icons after them stay sharp too.
</p>

<h2 id="entrance">The first bars coming in</h2>
<p>
  With <code>entrance: true</code> the chart's first bars come in from left to right, over half a
  second, with the axes and the price legend there from the start. The widget does it by default;
  a <code>Chart</code> of your own does when you ask. Where charts are opened and closed all day, a
  trading desk say, <code>entrance: false</code> has the bars there at once.
</p>
<pre><code>{`new Chart(host, { entrance: true })
new ChartWidget(host, { symbol: 'BTCUSDT', chartOptions: { entrance: false } })`}</code></pre>
<p>
  It plays once in a chart's life, when its first bars are drawn (a chart below the fold waits until
  it is scrolled to): not on a change of symbol or timeframe, a tick or a page of older bars. A reader who
  asked the system for less motion (<code>prefers-reduced-motion</code>) sees the bars at once. The
  chart draws its frames as it would without it, and the browser moves a clip over them, so it
  costs no frame of the chart's own, and a picture taken meanwhile is of the whole chart.
  The finance charts take <code>entrance</code> too, each <a href={href('/docs/finance#entrance')}>in its own way</a>.
</p>

<h2>The golden ratio</h2>
<p>
  Print keeps its proportions to the golden ratio, φ ≈ 1.618, so sizes that sit together relate the same way
  everywhere:
</p>
<table>
  <thead><tr><th>What</th><th>Rule</th><th>Values (px)</th></tr></thead>
  <tbody>
    <tr><td>Sizes</td><td>Half steps of φ, each the even number nearest its step (20.4, 25.9, 32.9, 41.9): an icon, its small button, its button, the bar, and the drawing tools' column on the bar's step; a menu row is as tall as a button. The button departs from the rule: 32 is nearer its step, and it is 34, the size the 33 of 1.x read as, which leaves a 20 px icon 7 px a side. The drawing tools' icons are a half step over the others' (26 against 20), their buttons a little short of it, to keep 3 px either side in the column.</td><td>20 · 26 · 34 · 42</td></tr>
    <tr><td>Spacing</td><td>Fibonacci numbers on a 4 px grid (1, 2, 3, 5, 8 times 4), with 2 and 6, the halves of 4 and 12, under them. From 8 up neighbours stand at 1.5, 1.67 and 1.6, near φ; the small steps climb by 2 px, where a ratio of φ has no even numbers to land on. The classic and compact densities keep the plain Fibonacci numbers, 2 · 3 · 5 · 8 · 13 · 21 · 34.</td><td>2 · 4 · 6 · 8 · 12 · 20 · 32</td></tr>
    <tr><td>Corners</td><td>
      Fibonacci numbers. A nested corner is the one around it less the padding between, so the curves run
      parallel: a menu's 5 is its rows' 1 and its 4 of padding.
    </td><td>1 · 2 · 3 · 5 · 8</td></tr>
    <tr><td>Type</td><td>
      Steps of the cube root of φ, so every third size is φ larger: a dialog's title is φ times its text. Never
      under 10 px, where letters with two marks (Vietnamese ế, ộ) stop reading.
    </td><td>10 · 11 · 13 · 15 · 18 · 21</td></tr>
  </tbody>
</table>
<p>
  The type steps follow the body size you set (<code>font.size</code>); a line of body text is an even height
  (18 px at 13 px). <code>density</code> moves the sizes a half step down or up. <code>PHI</code>,
  <code>FIBONACCI</code>, <code>phiStep(base, steps, perPhi)</code> and <code>evenPx(n)</code> come from
  <code>@tradecanvas/commons</code> for a look of your own.
</p>

<h3 id="wide-screens">On wide screens</h3>
<p>
  The widget draws its bars, buttons, icons and type bigger as it widens, so a 4K screen is not all small print:
  as set up to full HD, then a sixth of φ bigger from 1800 px wide, a third from 2560 (4K at 150%) and a half from
  3400 (4K at 100%), each size to the even number nearest. The chart's axis type grows with it, and so do the dialogs; the symbol search,
  the indicators and the shortcuts are taller too on a tall screen, for more rows. <code>ui.scale</code> sets a scale of your own at every
  width; <code>1</code> keeps the sizes as they are.
</p>

<h2>Your own look</h2>
<p>
  A theme starts from a preset (Graphite when you name none) and changes what it names. Corners set on the scale
  reach every part that follows it, unless you set that part's own.
</p>
<pre><code>{`widget.setUI({
  preset: 'studio',
  radius: { xs: 3, sm: 5, md: 10, lg: 12, xl: 18 },  // the scale, px (999: pills)
  components: { dialog: 20, tag: 0 },                // a part's own corners
  density: 'compact',                                // compact · classic · comfortable · spacious · airy
  sizes: { toolbar: 40 },                            // px; wins over density
  scale: 'auto',                                     // or a number; 'auto' grows with the widget's width
  font: {
    family: "'Manrope', system-ui, sans-serif",
    mono: "'JetBrains Mono', monospace",
    size: 13, smallSize: 12,                          // body; figures in tables, field names (set, nothing to read is smaller)
    weight: 500, strongWeight: 600,
    labelCase: 'uppercase', labelTracking: 0.06,      // small labels
  },
  borders: { width: 1, separators: true },           // rules between toolbar groups
  shadows: { menu: '0 12px 30px rgba(0, 0, 0, 0.4)' },
  blur: 12,                                          // frosted floating surfaces, px
  active: 'solid',                                   // tint · solid · underline
  toolbar: 'floating',                               // docked · floating
  sidebar: 'floating',
  intervals: 'segmented',                            // plain · segmented
  tagRadius: 999,                                    // the chart's price tags and pills
  iconStroke: 1,                                     // icon lines, CSS px at every size (0: as drawn)
})`}</code></pre>

<table>
  <thead><tr><th>Field</th><th>What it sets</th></tr></thead>
  <tbody>
    <tr><td><code>radius</code></td><td>The corner scale <code>xs</code>, <code>sm</code>, <code>md</code>, <code>lg</code>, <code>xl</code>, px (0–999).</td></tr>
    <tr><td><code>components</code></td><td>
      A part's own corners: <code>control</code> (buttons), <code>input</code>, <code>menu</code>, <code>dialog</code>,
      <code>panel</code> (alerts, data window, order ticket), <code>tooltip</code>, <code>tag</code>, <code>toast</code>,
      <code>toolbar</code> and <code>sidebar</code> (their own box, seen when they float). By default controls and
      fields take <code>md</code>, menus and panels <code>lg</code>, dialogs <code>xl</code>, tooltips and tags <code>sm</code>.
    </td></tr>
    <tr><td><code>density</code> / <code>sizes</code></td><td>
      <code>toolbar</code> height, <code>control</code> and <code>controlSmall</code> heights, <code>icon</code>,
      <code>sidebar</code> width and <code>menuItem</code> height, px. <code>compact</code> and
      <code>spacious</code> are a look's smaller and bigger sizes (Print's a half step of φ down or up), and
      <code>classic</code> its sizes on the spacing before 2.0 (see <a href="#density">Density</a>, which also sets the spacing and the chart's room). The drawing tools' buttons and icons are a
      half step of φ over <code>control</code> and <code>icon</code> (the same size in <code>compact</code>). They keep
      room either side in the <code>sidebar</code> column, and where the column is too short for them all they shrink,
      down to the <code>icon</code> size and 2 px a side, before it scrolls.
    </td></tr>
    <tr><td><code>font</code></td><td>
      Families (CSS lists), body <code>size</code> (11–20 px; the other sizes follow it a third of φ apart), weights,
      and the case and letter spacing (em) of small labels such as section titles.
    </td></tr>
    <tr><td><code>borders</code></td><td>Border width, and whether rules separate the toolbar's groups and the drawing tools.</td></tr>
    <tr><td><code>shadows</code></td><td>CSS shadows of menus, dialogs and tooltips.</td></tr>
    <tr><td><code>blur</code></td><td>Frosted menus, px: above 0, menus let some of the chart through, blurred.</td></tr>
    <tr><td><code>active</code></td><td>How a chosen button shows: a tinted fill, a solid pill, or an underline.</td></tr>
    <tr><td><code>toolbar</code> / <code>sidebar</code></td><td>Along the edge, or floating as an island.</td></tr>
    <tr><td><code>intervals</code></td><td>The interval buttons as they are, or in a segmented track.</td></tr>
    <tr><td><code>tagRadius</code></td><td>Corners of the price tags, axis pills and order badges the chart draws.</td></tr>
    <tr><td><code>iconStroke</code></td><td>
      The icons' lines, CSS px from 0.5 to 3, the same width at every icon size (at most 1 px on icons under 14 px). <code>0</code> draws them as the
      icon set does, thicker as the icon grows. Modern's are 1.5 and Print's 1; the other looks draw them as they are.
    </td></tr>
  </tbody>
</table>
<p>Values it can't use (out of range, or CSS that could leave its declaration) are ignored and keep the preset's.</p>

<h2>Fonts</h2>
<p>
  The widget loads no fonts: it names them, and the browser falls back along each list. Modern names Geist, then
  Print's faces, so it needs nothing loaded either. Print names the faces every
  system has: Segoe UI, San Francisco or Roboto for labels, and for figures Segoe UI, Roboto, Helvetica Neue or Arial,
  whose digits are all one width, so it needs nothing loaded; Desk names Tahoma, then Verdana, which also come with
  the system. Studio names Manrope, then Inter; Terminal IBM Plex Sans Condensed and IBM Plex Mono; Capsule Sora.
  Load the ones you want:
</p>
<pre><code>{`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap">`}</code></pre>

<h2>CSS variables</h2>
<p>
  The tokens are CSS variables on the widget's root (and on its dialogs). Without the <code>ui</code> option they
  stay the stylesheet's — Graphite's — so your own CSS can set them: the widget puts its stylesheet first in the
  page, so a rule of yours on <code>.tcw-root</code> wins. With <code>ui</code>, the widget writes them on the
  element, and they win.
</p>
<pre><code>{`.tcw-root {
  --tcw-radius: 4px;            /* the md corner: buttons and fields follow it */
  --tcw-dialog-radius: 12px;
  --tcw-control-h: 28px;
  --tcw-font: 'Inter', system-ui, sans-serif;
}`}</code></pre>
<table>
  <thead><tr><th>Variables</th><th>From</th></tr></thead>
  <tbody>
    <tr><td><code>--tcw-radius-xs</code>, <code>-sm</code>, <code>--tcw-radius</code>, <code>-lg</code>, <code>-xl</code></td><td><code>radius</code></td></tr>
    <tr><td><code>--tcw-control-radius</code>, <code>--tcw-input-radius</code>, <code>--tcw-menu-radius</code>, <code>--tcw-dialog-radius</code>, <code>--tcw-panel-radius</code>, <code>--tcw-tooltip-radius</code>, <code>--tcw-tag-radius</code>, <code>--tcw-toast-radius</code>, <code>--tcw-toolbar-radius</code>, <code>--tcw-sidebar-radius</code></td><td><code>components</code></td></tr>
    <tr><td><code>--tcw-toolbar-h</code>, <code>--tcw-control-h</code>, <code>--tcw-control-h-sm</code>, <code>--tcw-icon</code>, <code>--tcw-sidebar-w</code>, <code>--tcw-menu-item-h</code></td><td><code>sizes</code></td></tr>
    <tr><td><code>--tcw-font</code>, <code>--tcw-font-mono</code>, <code>--tcw-font-size</code> (and <code>-xs</code>, <code>-sm</code>, <code>-lg</code>, <code>-xl</code>, <code>-display</code>), <code>--tcw-weight</code>, <code>--tcw-weight-strong</code>, <code>--tcw-label-case</code>, <code>--tcw-label-tracking</code></td><td><code>font</code></td></tr>
    <tr><td><code>--tcw-border-w</code>, <code>--tcw-sep-w</code></td><td><code>borders</code></td></tr>
    <tr><td><code>--tcw-menu-shadow</code>, <code>--tcw-dialog-shadow</code>, <code>--tcw-tooltip-shadow</code></td><td><code>shadows</code></td></tr>
    <tr><td><code>--tcw-blur</code>, <code>--tcw-surface-opacity</code></td><td><code>blur</code></td></tr>
    <tr><td><code>--tcw-space-1</code> … <code>--tcw-space-7</code></td><td><code>density</code>: spacing, 2 to 32 px (2 to 34 in <code>classic</code> and <code>compact</code>)</td></tr>
    <tr><td><code>--tcw-control-pad</code>, <code>--tcw-bar-pad</code>, <code>--tcw-menu-row-pad</code></td><td><code>density</code>: the room beside a button's label, a bar's first button and a menu row's text</td></tr>
    <tr><td><code>--tcw-line-height</code>, <code>--tcw-line-xs</code>, <code>--tcw-legend-line</code>, <code>--tcw-legend-line-pane</code></td><td><code>density</code>: a line of body text, of the smallest type, and of an indicator's row on the chart and in a pane</td></tr>
    <tr><td><code>--tcw-text-w</code></td><td><code>density</code>: the bars' text buttons a whole number of pixels wide (<code>auto</code>: as wide as their text)</td></tr>
    <tr><td><code>--tcw-kind-1</code> … <code>--tcw-kind-5</code></td><td>The stylesheet: the symbol search’s colours for the kinds of symbol (stock, futures, index, crypto, forex), set for the dark and the light theme. Set them in a palette of your own, or the badges keep these hues.</td></tr>
    <tr><td><code>--tcw-font-features</code></td><td>The stylesheet: <code>normal</code>, the faces as drawn. The <code>ui</code> option never sets it, so a rule of yours on <code>.tcw-root</code> turns on your face's OpenType features (Inter's one-storey a and open digits: <code>'cv11', 'ss01'</code>). They reach the widget's text, its buttons and fields too; the chart's text (its canvases and its tooltips) never takes them.</td></tr>
  </tbody>
</table>
<p>
  The layout switches are data attributes on the same elements, for CSS of your own:
  <code>data-tcw-ui</code> (the preset), <code>data-tcw-active</code>, <code>data-tcw-toolbar</code>,
  <code>data-tcw-sidebar</code>, <code>data-tcw-intervals</code> and <code>data-tcw-separators</code> (<code>on</code> / <code>off</code>).
</p>

<h2 id="controls">Fields, lists and the calendar</h2>
<p>
  Every field in the widget (alerts, settings, the order ticket, go to date, an indicator's inputs) has one look: a faint fill and a hairline, a firmer line on hover, and on focus the line takes the accent, with no ring around it. A select opens the widget's own list, with a check on the chosen row, groups as headings, the arrow keys, Enter, Escape and typing a letter; a date field opens the widget's calendar, weeks from the day the language starts them, today underlined, days outside a field's <code>min</code> and <code>max</code> greyed out. Checkboxes, radios, sliders and switches follow the same tokens, and so do the scrollbars: thin and rounded, a thumb on no track.
</p>
<p>
  The fields stay the browser's own <code>&lt;select&gt;</code> and <code>&lt;input&gt;</code>: values, events and forms work as before, and on a touch screen the phone's own wheel and calendar open, which suit a thumb better.
</p>
<p>The look comes from these variables, set for the dark and the light theme:</p>
<p><code>--tcw-field-bg</code>, <code>--tcw-field-bg-hover</code>, <code>--tcw-field-bg-focus</code>, <code>--tcw-field-line</code>, <code>--tcw-field-line-hover</code>, <code>--tcw-field-line-focus</code>, <code>--tcw-field-placeholder</code>, <code>--tcw-check-line</code>, <code>--tcw-scroll-thumb</code>, <code>--tcw-scroll-thumb-hover</code>.</p>
<pre><code>{`.tcw-root {
  --tcw-field-bg: transparent;            /* fields as lines, no fill */
  --tcw-field-line: rgba(255, 255, 255, 0.12);
  --tcw-field-line-focus: #5b8cff;        /* focus in your brand colour */
}`}</code></pre>

<h2 id="overrides">The chart's look: style overrides</h2>
<p>
  The theme sets the chart's colours as a whole. Any one part of what the chart draws can be set apart from it, by
  key: the grid's lines each way, the crosshair, the axes, the panes, the legend, the last price, the volume, the
  session breaks and the main series as each chart type draws it. A key left alone follows the theme, so a theme
  switch still recolours everything you didn't set.
</p>
<pre><code>{`import { Chart } from '@tradecanvas/chart'

const chart = new Chart(host, {
  overrides: { 'grid.vertical.visible': false },       // to start with
})

chart.applyOverrides({
  'series.candlestick.upColor': '#26a69a',              // every up/down type falls back to it
  'series.candlestick.downColor': '#ef5350',
  'grid.horizontal.style': 'dotted',
  'crosshair.vertical.style': 'solid',
  'crosshair.labelBackground': '#2962ff',
  'lastPrice.style': 'solid',
  'panes.background': '#0d1117',
  'legend.textColor': '#c9d1d9',
})
chart.applyOverrides({ 'legend.textColor': null })      // null takes a key away
chart.resetOverrides(['grid.horizontal.style'])         // or name the keys
chart.setOverrides({ 'background.color': '#000' })      // all of a layer at once

chart.getStyleValue('series.bar.upColor')               // '#26a69a': what a key resolves to
chart.getStyle().grid.vertical                          // { visible: false, color, style, width }
chart.on('styleChange', (e) => e.payload.layer)         // 'host' or 'user'`}</code></pre>

<h3>Keys</h3>
<table>
  <thead><tr><th>Keys</th><th>What they set</th></tr></thead>
  <tbody>
    <tr><td><code>background.color</code></td><td>The chart's background (and the panes', unless they have their own).</td></tr>
    <tr><td><code>panes.background</code>, <code>.separatorColor</code>, <code>.titleColor</code></td><td>Indicator panes: background, the bar at their top, their name.</td></tr>
    <tr><td><code>grid.horizontal.*</code>, <code>grid.vertical.*</code></td><td><code>visible</code>, <code>color</code>, <code>style</code> (<code>solid</code> · <code>dashed</code> · <code>dotted</code>), <code>width</code> — each way apart.</td></tr>
    <tr><td><code>grid.vertical.periodsOnly</code></td><td><code>true</code> rules the vertical grid where a period begins, not at the time axis's labels: at each day's first bar on an intraday chart, each month's on a chart of days, each year's on a chart of weeks or months, in the zone the axis shows. Where those would be closer than 40 px (a chart of days zoomed out to years) the next coarser period is ruled, and no line is drawn where no such period begins on view. It needs the time axis: with that switched off the lines are as without the key.</td></tr>
    <tr><td><code>crosshair.horizontal.*</code>, <code>crosshair.vertical.*</code></td><td>The same four for the crosshair's lines (dashed hairlines by default).</td></tr>
    <tr><td><code>crosshair.labelBackground</code>, <code>.labelTextColor</code></td><td>The price and time pills on the axes, and on the panes' scales.</td></tr>
    <tr><td><code>axis.price.lineColor</code>, <code>.textColor</code>, <code>axis.time.*</code></td><td>Each axis's line and labels (the panes' scales take the price axis's).</td></tr>
    <tr><td><code>lastPrice.limitColors</code></td><td><code>true</code> draws the last price's line and tag in a day's limit's colour while the price is at that limit: the ceiling's at or over the ceiling, the floor's at or under the floor, the reference's at the reference price. Between them, and with no limits known, they keep the day's colour. At a limit its colour is over <code>lastPrice.labelBackground</code>, and the legend keeps the day's colours; the limit's own tag gives way to the last price's while the two would lie against each other. For a market with a day's limits whose boards colour prices by them; off unless you set it.</td></tr>
    <tr><td><code>crosshair.labelChange</code></td><td><code>true</code> writes, under the price the crosshair names on the price axis, how far that price is from the last one, in percent (<code>+1.25%</code>), in the chart's locale. None is written with no last price, with the last price hidden, or on a scale that is in percent or indexed already. The axis is given room for it. The Graphite themes have it on (a theme's own <code>crosshairChange</code>); the others off.</td></tr>
    <tr><td><code>axis.price.valueTagsOutlined</code></td><td><code>true</code> draws an indicator's value tags on the price axis outlined (the chart's background, or a pane's own, inside an edge of the line's colour, its text in that colour) instead of filled with the line's colour: in the price pane, the indicator panes and on the left scale. A line too close to the background to be read on it has its value written in a deeper shade of its own colour, until it reads at 4.5:1. The Graphite themes draw them outlined unless this is <code>false</code>. The bid's, the ask's and the high's and low's tags, and an order's and a position's, are outlined with them.</td></tr>
    <tr><td><code>legend.textColor</code>, <code>.labelColor</code></td><td>The legend's values, and its labels (O, H, L, Vol).</td></tr>
    <tr><td><code>legend.upColor</code>, <code>.downColor</code></td><td>A rise and a fall where a bar's values are read: the legend's close and change, the crosshair and pinned tooltips, the measure tool. They follow the series' unless set, so a chart that hides its candles (an overlay drawing its own) sets these and keeps them.</td></tr>
    <tr><td><code>lastPrice.visible</code>, <code>.upColor</code>, <code>.downColor</code>, <code>.style</code>, <code>.width</code></td><td>The last-price line and tag; their colours follow the series' unless set. The time left in the bar (<code>features.barCountdown</code>) hangs under the tag.</td></tr>
    <tr><td><code>lastPrice.labelBackground</code>, <code>.labelTextColor</code></td><td>The last price's tag in one colour whichever way the newest bar went, and its text. Unset, the tag is the up or the down colour, as the chart type draws its newest bar, a shade deeper where white words would not read on it (a candle from its own open, a hollow candle or a column from the close before; a line or an area, with no such bars, from the close before), and its text white, or dark on a very light colour; the line keeps <code>upColor</code> and <code>downColor</code> either way. The countdown under the tag takes both.</td></tr>
    <tr><td><code>volume.upColor</code>, <code>.downColor</code></td><td>The volume bars.</td></tr>
    <tr><td><code>sessionBreaks.color</code>, <code>.style</code>, <code>.width</code></td><td>The day, week and month breaks.</td></tr>
    <tr><td><code>highLow.color</code>, <code>watermark.color</code></td><td>The high and low lines, the watermark.</td></tr>
    <tr><td><code>trading.buyColor</code>, <code>.sellColor</code>, <code>.profitColor</code>, <code>.lossColor</code>, <code>.entryColor</code></td><td>Orders (buy, sell) and positions (profit, loss, entry), on the chart and on the price axis, over the trading config's colours.</td></tr>
    <tr><td><code>markers.longColor</code>, <code>.shortColor</code>, <code>.neutralColor</code></td><td>Signal markers, over their own style.</td></tr>
    <tr><td><code>tradeZones.profitColor</code>, <code>.lossColor</code>, <code>.activeColor</code></td><td>Trade zones: won, lost and still open.</td></tr>
    <tr><td><code>drawings.handleColor</code></td><td>A selected drawing's handles (white without it).</td></tr>
    <tr><td><code>series.&lt;type&gt;.*</code></td><td>
      The main series while it is drawn as that type: <code>upColor</code>, <code>downColor</code>, <code>wickUpColor</code>,
      <code>wickDownColor</code> (candles, Heikin-Ashi, volume candles, equivolume), <code>color</code> / <code>lineColor</code>
      and <code>lineWidth</code> (line, step line, line with markers, area, HLC area, baseline), <code>topColor</code> and
      <code>bottomColor</code> (area, HLC area).
    </td></tr>
  </tbody>
</table>
<p>
  <code>CHART_STYLE_KEYS</code> lists every key with the kind of value it takes, and TypeScript checks keys and
  values as you write them. Up and down colours fall back to <code>series.candlestick.*</code>, line colours and widths
  to <code>series.line.*</code>, area fills to <code>series.area.*</code>, then to the theme; a wick takes its body's
  colour once that is set. Unknown keys and values are left out with a warning.
</p>

<h3>Your app's and the user's</h3>
<p>
  Overrides come in two layers. Yours (<code>layer: 'host'</code>, the default) stay through theme switches and are
  never saved. The user's (<code>layer: 'user'</code>) win over yours, are kept with the theme they were made on —
  colours picked on the dark theme come back with the dark theme — and are saved with <code>saveState()</code>. The
  widget's Settings write the user's layer. Their tabs down the side set every part of the chart's look by these
  keys: <strong>Symbol</strong> (the chart type on view, the last price, the volume), <strong>Status line</strong>,
  <strong>Scales</strong>, <strong>Appearance</strong> (background, grid, crosshair, session breaks),
  <strong>Layers</strong> and <strong>Trading</strong> (orders, positions, signal markers, trade zones). Every change
  shows at once; <strong>Cancel</strong> puts them all back and <strong>OK</strong> keeps them as one undo step. The
  <strong>Template</strong> menu saves the look under a name, applies or deletes a saved one, and resets to the
  theme's colours, whichever theme it is. A colour left to the part itself shows as Auto, and Auto takes one back there.
</p>
<pre><code>{`chart.applyOverrides({ 'background.color': '#0b0b0f' }, { layer: 'user' })
chart.getOverrides({ layer: 'user' })                 // the user's, for the current theme
chart.getTheme()                           // the theme as set: the overrides go on it apart`}</code></pre>
<p>
  The grid and crosshair options (<code>grid.hLineColor</code>, <code>crosshair.vLine.style</code>…) are shorthand
  for their keys. A grid of charts takes overrides for all of its charts: <code>grid.applyOverrides(patch)</code>. The
  React, Vue and Svelte components take them as an <code>overrides</code> prop.
</p>

<h3>Indicator plots and panes</h3>
<pre><code>{`// Each plot's own dash and visibility, by its key (colours and widths stay in colors / lineWidths)
chart.updateIndicatorStyle(macdId, { plots: { signal: { lineStyle: 'dashed' }, histogram: { visible: false } } })

// What every indicator of a kind starts with from now on
chart.setIndicatorDefaults('ema', { colors: ['#f5a623'], lineWidths: [2] })

// A pane's own background and separator, saved with its indicator
chart.setPaneStyle(rsiId, { background: '#101418', separator: '#f5a623' })`}</code></pre>
<p>
  A hidden plot shows no value tag and no legend value. Every indicator leaves a hidden plot out, and nearly every
  one takes its plots' dash; a few that draw shapes of their own (Zig Zag, the volume profiles, the candle
  pattern marks) keep their own stroke. Lines an indicator dashes itself (Chandelier Exit, the pivot levels,
  Session VWAP's bands) stay dashed until their plot style says otherwise.
</p>

<h2>The chart's tags</h2>
<p>
  The widget hands <code>tagRadius</code> to its chart (a shape in <code>chartOptions.shapes</code> stays until
  you call <code>setUI</code>). On a bare <code>Chart</code>, set the shape yourself; it lasts across theme
  switches. Price tags, axis and crosshair pills, order, position and bracket tags and period-level tags take it.
</p>
<pre><code>{`const chart = new Chart(host, { shapes: { tagRadius: 4 } })
chart.setShapes({ tagRadius: 999 })   // pill price tags, axis pills and order badges
chart.getShapes()`}</code></pre>

<h2 id="legend">The OHLCV legend</h2>
<p>
  The legend at the top of the chart opens with a title line: the symbol, the interval and the exchange, then the bar under the pointer (the last bar otherwise) on the same line, open, high, low, close and the change. The volume follows on a line of its own. The four prices are in the bar's colour, a rise's or a fall's (<code>legend.upColor</code>, <code>legend.downColor</code>), and the change in its own. Where the plot is too narrow for the title line it wraps, and the volume ends the last line when it fits there. On a touch screen it does not wrap for the prices: the close and the change stay alone on the title's line, the volume after them where it fits, and all four prices and the volume show while a bar is under the crosshair; <code>briefOnTouch: false</code> wraps them there as under a mouse. The chart names the symbol and interval from its stream and the exchange from the symbol's details; <code>setSymbolName('Bitcoin')</code> names it yourself until the symbol changes, and <code>showSymbol: false</code> leaves the title out. A symbol whose details have a <code>logo</code> shows it before its name, and one without stays as it was; <code>setSymbolLogo('/logos/btc.svg')</code> gives one yourself until the symbol changes (on a widget's chart, <code>widget.getChart()</code>, over the one its <code>symbols</code> give), and <code>showLogo: false</code> leaves it out. A logo from another site has to be served with CORS headers: without them it is not drawn, as the chart could then not be saved as a picture. Each value keeps its place while its digits change, so it doesn't jitter on live ticks. It can be turned off, or trimmed to the rows you want. In the widget it takes the look's figures face, at the size of the indicator rows listed under it; <code>setUI</code> sets that again, after a <code>setLegend</code> of your own.
</p>
<pre><code>{`new Chart(host, { features: { legend: false } })   // no legend at all
chart.setLegend({ visible: false })                  // or at any time
chart.setLegend({
  showSymbol: true, showLogo: false,                 // the title without the symbol's logo
  showOHLC: true, showChange: true, showVolume: false,
  briefOnTouch: false,                               // all four prices on a phone, wrapped
  position: 'top-right',
  fontSize: 11,
  fontFamily: 'Inter, sans-serif',                   // null: the theme's font
  ground: false,                                     // no see-through ground under the rows
})

// The widget: no legend, and no switch for it in its Settings
new ChartWidget(host, { chartOptions: { features: { legend: false } } })
// Off to start, for the user to turn on in Settings
new ChartWidget(host).setSettings({ legendVisible: false })`}</code></pre>

<p>
  Each row of the legend sits on a see-through ground of the chart's background, so lines drawn across the top of the plot (moving averages, a VWAP) run behind its text rather than through it. <code>ground: false</code> leaves it out. The widget's indicator rows under it have the same ground, the CSS variable <code>--tcw-legend-ground</code> (<code>transparent</code> for none).
</p>

<h2 id="volume">The price scale and the volume band</h2>
<p>
  The volume bars keep to a band along the bottom of the plot, φ^-4.5 (about 11.5%) of its height, and the
  fitted price scale keeps the candles above it, with a gap of φ^-7 (3%). Above the highest high it leaves φ^-5
  (9%). With no volume on view (turned off, or bars that carry none) the candles take the band back. The scale
  also fits the overlay indicators and compare lines on view.
</p>

<h2>Volume colours</h2>
<p>
  Volume bars take the theme's <code>volumeUp</code> and <code>volumeDown</code> (or the <code>volume.*</code> keys). The built-in themes draw them in one neutral ink, lighter under falling bars: the candles above already show which way the price went, so the bars stay a backdrop. They stay neutral when you or the widget's settings change the candle colours. For bars in the candles' colours, <code>volumeColor(candleColor)</code> gives a candle colour at the volume's opacity:
</p>
<pre><code>{`import { DARK_THEME, volumeColor } from '@tradecanvas/chart'

chart.setTheme({
  ...DARK_THEME,
  candleUp: '#26a17b',
  candleDown: '#e0525f',
  volumeUp: volumeColor('#26a17b'),
  volumeDown: volumeColor('#e0525f'),
})`}</code></pre>
