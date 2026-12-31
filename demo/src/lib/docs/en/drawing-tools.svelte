<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';

  const { href } = useI18n();
</script>

<svelte:head>
  <title>Drawing tools — TradeCanvas docs</title>
  <meta name="description" content="76 built-in drawing tools with their own settings: Fibonacci and Gann tools, Elliott waves, harmonic patterns, notes, brushes, Long/Short Position with sizing, alerts on drawings, groups and layers." />
</svelte:head>

<h1>Drawing tools</h1>
<p>
  76 built-in drawing tools. Each one snaps to the bars with the magnet, takes
  undo and redo, keeps its own settings, and is saved with the layout.
</p>

<h2>Drawing with the pointer</h2>
<pre><code>{`chart.setDrawingTool('trendLine')   // the next clicks draw a trend line
chart.setDrawingTool(null)          // back to the cursor
chart.setStayInDrawingMode(true)    // keep the tool after each drawing`}</code></pre>
<p>A tool is drawn one of three ways:</p>
<ul>
  <li><b>Clicks</b> — one click per point (two for a trend line, five for an XABCD pattern).</li>
  <li><b>Freehand</b> — press and drag; <code>brush</code> and <code>highlighter</code>.</li>
  <li><b>Path</b> — one click per point, then a double-click, <kbd>Enter</kbd>, or a click on the last point ends it; <code>path</code> and <code>polyline</code>.</li>
</ul>
<p><kbd>Escape</kbd> drops a drawing that is not finished yet.</p>

<h2>Adding drawings from code</h2>
<pre><code>{`const id = chart.addDrawing({
  type: 'fibRetracement',
  anchors: [{ time: t1, price: 101.2 }, { time: t2, price: 96.4 }],
  style: { color: '#f2a93b' },
  options: { reversed: true, extendRight: true },
})

chart.autoFib()   // a retracement over the dominant swing in view, or null`}</code></pre>

<h2 id="panes">On indicator panes</h2>
<p>
  A drawing begun on an indicator pane (RSI, MACD…) is made on that pane: its anchors’ prices are the pane’s values, the magnet snaps to the pane’s lines, and it follows the pane’s scale. It stays inside its pane. Side panes and folded ones take no drawings, and the tools that read the bars’ prices (Anchored VWAP, Volume Profile, Long/Short Position) stay on the price pane. A pane’s drawing takes no price alert.
</p>
<pre><code>{`const rsi = chart.addIndicator('rsi')
chart.addDrawing({
  type: 'horizontalLine',
  anchors: [{ time: t1, price: 70 }],   // 70 on the RSI scale
  paneId: rsi,                          // a pane’s id, as getIndicatorPanes() lists them
})`}</code></pre>
<p>
  When the indicator that owns the pane is removed and another in the pane takes it over, its drawings go with the pane. When the pane goes, its drawings are hidden and come back with it on undo. A saved layout puts them back on their panes.
</p>

<h2 id="text">Text</h2>
<p>
  The text tools (Text, Note, Callout, Price Label, Arrow Mark) share one text style: size, bold, italics and a colour of their own. A Text, a Note and a Callout also line their lines up left, centre or right, can have a background and a border, and wrap at a width. A Text keeps its own line breaks and runs on unless it is given one; a Note and a Callout wrap at 240 px. A Note, a Callout, a Signpost and a Balloon write in a bubble filled with their colour, in the ink that reads on it, so the bars under them do not show through the words; a <code>fillColor</code> or a <code>textColor</code> of their own is kept. A Callout's pointer is its bubble's tail: it leaves the side facing the point.
</p>
<p>
  Without a size of their own, words are set at 14 px and figures (a level's price, a ratio, a stats box) at 12 px, both a step or more over the axis type and growing with it (<code>chart.setFont</code>, and the widget on a wide screen). A size of 12 saved by an earlier version reads as none. Words people write are set in the system's sans face, figures in the chart's face; <code>font: {'{'} textFamily {'}'}</code> (or <code>chart.setFont({'{'} textFamily {'}'})</code>) gives the words a face of your own, and the widget gives them its look's.
</p>
<pre><code>{`chart.addDrawing({
  type: 'text',
  anchors: [{ time: t1, price: 101.2 }],
  style: {
    text: 'Breakout\\nretest here',     // its own line breaks are kept
    fontSize: 14, bold: true, italic: false,
    textAlign: 'center',              // 'left' | 'center' | 'right'
    textColor: '#f2a93b',
    textBackground: true, fillColor: '#1e222d', fillOpacity: 0.8,
    textBorder: true, borderColor: '#f2a93b',
    textWrap: 200,                    // px; 0: only where the text breaks
  },
})`}</code></pre>
<p>
  In the widget, a text, a note, a callout, a signpost, a balloon or an anchored text or note opens a box over its words as soon as it is drawn and on a double-click: type over them, Enter or a click away keeps them, Shift+Enter starts a new line, and Escape puts them back (a text just drawn goes, with no words too). One undo takes a text just drawn and its words away. Its settings stay a click away, on the toolbar over it or its menu. The toolbar over a selection sets the fill and the text colour of the tools that have them. <code>chart.getDrawingTextRect(id)</code> says where a text's box is, to lay an editor of your own over it.
</p>

<h3 id="line-text">Text on lines and boxes</h3>
<p>
  A trend line, a ray, an extended, info or angle line, an arrow, a horizontal or vertical line and a rectangle take a text too, in the same style. <code>textAlign</code> puts it at the line's left end, its middle or its right end, and <code>textVAlign</code> above the line, on it or under it; in a rectangle they place it inside, at its top, middle or bottom. The text follows the line's slope and always reads left to right, and bottom to top along a vertical line. In the widget the Text tab has the two rows. Its words are typed in place too: the Text button on the toolbar over the selected drawing, Text in its menu, or a double-click on the words opens the box (a double-click on the line itself opens its settings). Enter or a click away keeps them, Escape puts them back, and a line left with no words is a line again.
</p>
<pre><code>{`chart.addDrawing({
  type: 'trendLine',
  anchors: [{ time: t1, price: 98 }, { time: t2, price: 104 }],
  style: { color: '#4c8dff', lineWidth: 2, lineStyle: 'solid',
    text: 'Breakout', textAlign: 'right', textVAlign: 'top' },  // 'top' | 'middle' | 'bottom'
})
chart.addDrawing({ type: 'verticalLine', anchors: [{ time: t3, price: 0 }], options: { showTime: true } })
chart.addDrawing({ type: 'fibRetracement', anchors: [a, b], options: { trendLine: false, oneColor: true } })`}</code></pre>
<p>
  A horizontal line's and a horizontal ray's price is tagged on the price axis, and beside the line only where the axis has no tags (<code>features.drawingAxisSpans: false</code>, or no price axis); <code>showPrice: false</code> hides it in both. A vertical line shows its bar's time with <code>showTime: true</code>, written as the crosshair writes it. A rectangle has eight handles: one at each corner and one in the middle of each side, which moves that side alone. A Fibonacci retracement and extension draw a dashed line through their points (<code>trendLine</code>, on by default) and draw all their levels in the drawing's colour with <code>oneColor</code>. A click on the words picks the line or the box too. A retracement puts 0 where the move ends, at its second point, so 38.2% is the price that gives back 38.2% of it; <code>reversed: true</code> measures from the first point. Its levels and an extension's stay between their points unless <code>extendLeft</code> or <code>extendRight</code> is set, each label beside its line's end. A parallel channel has its middle line unless <code>middleLine: false</code>. A horizontal line's price and a vertical line's time are tagged on the axes, selected or not. A drawing saved before these were the defaults is loaded as it was drawn.
</p>

<h2 id="look">How drawings look</h2>
<p>
  Every tool is drawn the same way:
</p>
<ul>
  <li>A selected drawing's handles are rings in its colour, filled with the chart's background (the <code>drawings.handleColor</code> style key fills them with a colour of yours), a size over its line: 9 px across on a 1 px line, more on a thicker one. The handle under the pointer grows, and the one in hand fills with the colour. Only the drawing a drag would reshape shows rings; the others of a selection, and a locked drawing, show small dots.</li>
  <li>A drawing under the pointer glows a little and shows its handles, so it is plain which one a click takes and where it can be reshaped.</li>
  <li>While a drawing is made, the points placed show as handles.</li>
  <li>Dashes and dots grow with the line, dots are round, and a solid line's ends are round. Arrowheads grow with the line too.</li>
  <li>A fill is the line's colour, tinted, unless it was set on its own: a drawing turned red fills red. A label on a coloured tag is written in black or white, whichever reads; a stats box is the chart's own surface and text colour, in both themes; words in a drawing's colour are deepened where they would not read on a light background.</li>
  <li>A tool's own lines follow its line style; its grids, guides and secondary angles are 1 px and lighter. A level, an angle or a division whose label would cover another's is left unlabelled, never the 0 and 1 levels. Percentages are written whole when they are (50%, not 50.0%), and each Fibonacci ratio drawn with others has a colour of its own.</li>
  <li>Rises and falls (a price range, a Long/Short position's target and stop, a forecast's outcome) take the theme's profit and loss colours (the <code>trading.profitColor</code> and <code>trading.lossColor</code> style keys), green and red without them.</li>
  <li>A text, an icon or an arrow mark shows no handle, which would sit on its letters or its glyph: selected, it is framed, and a press anywhere on it moves it.</li>
</ul>

<h2>Settings</h2>
<p>
  Besides its style (colour, width, line style, fill, text), a tool can offer
  settings of its own: Fibonacci levels, extending a line left or right,
  labels, a background, an icon, a wave degree. The settings dialog of the
  widget is built from them.
</p>
<pre><code>{`chart.getDrawingOptionDefs('fibRetracement')  // what the tool offers
chart.getDrawingOptions(id)                   // its values, defaults filled in
chart.setDrawingOptions(id, {
  levels: [{ value: 0.5, visible: true }, { value: 0.618, visible: true, color: '#e8505b' }],
})

// several changes as one undo step
chart.updateDrawing(id, { style: { lineWidth: 2 }, options: { extendLeft: true } })

// a dialog previewing changes: one undo step, or put back on cancel
chart.beginDrawingEdit(id)
chart.updateDrawing(id, { style: { color: '#26a69a' } })
chart.endDrawingEdit(id, { cancel: false })

// what every new Fibonacci retracement starts with
chart.setDrawingToolDefaults('fibRetracement', { showPrices: false })`}</code></pre>
<p>Settings from a saved layout or a pasted drawing are checked against the tool; values it does not take are dropped.</p>

<h3 id="settings-dialog">The settings dialog</h3>
<p>
  In the widget, a double-click on a drawing (or Settings on its toolbar, its menu or the object tree) opens its
  settings in tabs. <strong>Style</strong>: the line (colour, width, dash) in one row, its ends, the fill, then the
  tool's switches and choices, and its levels. <strong>Text</strong>, for the tools that write: the text and its
  size. <strong>Coordinates</strong>: each point's price, date and time, in the chart's time zone.
  <strong>Visibility</strong>: the intervals it shows on. Every change shows at once; <strong>OK</strong> keeps them
  as one undo step, <strong>Cancel</strong> (or Escape) puts the drawing back. The <strong>Template</strong> menu
  applies or deletes a saved template, saves the drawing's look as one, keeps the options as the tool's default,
  and resets them.
</p>

<h3 id="drawing-intervals">Shown on some intervals</h3>
<p>
  A drawing can be kept to some intervals, with the rules an indicator takes: a unit off
  (<code>minutes: false</code>), or a range of it (<code>hours: [1, 4]</code>). On the other intervals it is not
  drawn, not hit and not selected. The rules are saved with the layout.
</p>
<pre><code>{`chart.updateDrawing(id, { intervals: { minutes: false } })  // not on minute charts
chart.isDrawingShown(id)                                    // false on a 5m chart
chart.updateDrawing(id, { intervals: null })                // every interval again

chart.addDrawing({ type: 'horizontalLine', anchors: [{ time: t, price: 100 }], intervals: { days: false, weeks: false } })`}</code></pre>
<p>On a bare Chart without a stream, give the interval of your bars with <code>chart.setDataTimeframe('5m')</code>.</p>

<h3 id="line-stats">A line's ends, middle and stats</h3>
<p>
  Trend lines, rays and extended lines can show their middle point, and stats between their two points: the
  price's change and its percentage, the bars and the time between them, the angle. The stats show while the line
  is selected, or all the time, by its right end, its middle or its left end. A trend line's ends can be arrows.
  All of it is off until asked for.
</p>
<pre><code>{`chart.setDrawingOptions(id, {
  showPriceRange: true, showBarsRange: true, showDateRange: true, showAngle: true,
  alwaysShowStats: true, statsPosition: 'right',   // 'left' | 'center' | 'right'
  showMiddlePoint: true,
  rightEnd: 'arrow',                                // trend lines: leftEnd, rightEnd
})`}</code></pre>

<h2 id="selection-toolbar">The toolbar over a selection</h2>
<p>
  In the widget, clicking a drawing shows a small toolbar right over it: colour, line width and line style, then settings, an alert on its line, lock, the full drawing menu (the same as a right-click) and delete. With several drawings selected it sits over all of them, and its changes go to each. It follows the drawing through zooms, undo and new bars, goes while a press on the chart is dragged (a drawing moved or reshaped, the chart panned) so it is never over what is dragged, and comes back when the press ends. It steps aside while a drawing tool, the eraser or the zoom area is on, and is one tab stop that the arrow keys move along.
</p>
<p>
  On a chart too narrow for all of its buttons (a phone) it stays on one line and gives up buttons instead: first those the drawing's menu holds too (the alert, the lock, the words, the settings, each only while the menu has its entry), then the figure beside the line width, then the colours the settings hold. The line's colour, width and style, the menu and delete stay. On a phone it waits at the foot of the plot, beside the drawing tools' button. Menus and panels open over it.
</p>
<pre><code>{`new ChartWidget(host, { features: { selectionToolbar: false } })  // turn it off
widget.setFeatures({ selectionToolbar: true })

// Your own controls over a drawing, on a bare Chart:
chart.on('drawingSelect', ({ payload }) => {
  const rect = payload.primary ? chart.getDrawingRect(payload.primary) : null
  // { x, y, width, height } in px from the chart container's top-left, or null
})`}</code></pre>

<h2>Long/Short Position</h2>
<p>
  <code>riskReward</code>: drag from the entry to the stop. The target sits the
  reward:risk ratio away. From the account size and the risk (a percent of the
  account, or an amount) it works out the quantity, and shows each line's
  price, distance and profit or loss.
</p>
<p>
  Selected, it has four handles: the entry, the stop and the target on the
  entry's edge, and its other edge on the entry line. The entry moves in time
  and price, the stop changes its price, the target the reward:risk ratio, and
  the other edge how long the trade runs.
</p>
<p>
  At rest its tag says the side and the R:R. The quantity, the target, the stop and how the trade
  closed show while it is selected or under the pointer; <code>alwaysShowStats: true</code> keeps
  them on the chart, and <code>showLabels: false</code> leaves every tag out.
</p>
<p>
  Over the bars in that span it plays the trade out. The trade is entered on the
  first bar at or after the entry. Each bar after it is checked for the stop and
  the target; one that reaches both is taken as the stop, since which came first
  is not in the bar, and one that opens past a level closes the trade at its
  open. The part the trade went through is tinted in the colour of what it made,
  with a dashed line from the entry to where it closed and a tag there:
  <code>Target hit</code>, <code>Stop hit</code>, <code>Closed</code> at the
  right edge, or <code>Open</code> at the last bar, with the profit or loss.
  It is played on the series' own prices (under Heikin Ashi too), and left out
  for a box drawn back from its entry and on chart types whose bars are not the
  series' (Renko, Kagi, line break, point &amp; figure). <code>showOutcome: false</code>
  turns it off.
</p>
<pre><code>{`chart.setDrawingOptions(id, { accountSize: 25_000, riskMode: 'percent', risk: 1, rewardRatio: 3 })
chart.setDrawingOptions(id, { showOutcome: false })   // the zones and their tags only
chart.setDrawingOptions(id, { alwaysShowStats: true }) // every tag at rest too`}</code></pre>
<p>
  <code>positionLevels(drawing)</code> reads one as a trade, for an app that
  places an order from it: its side (<code>'buy'</code> for a long), entry,
  stop-loss, take-profit and the quantity its risk buys, unrounded, with the
  decimals the drawing writes it in. It gives <code>null</code> for any other
  drawing, for a position whose stop is still on its entry, for one with no
  risk set (no quantity), and for prices that are not finite numbers.
</p>
<p>
  In the widget, a selected Long/Short Position shows <b>Create order</b>
  in its toolbar while trading is on: it opens the order ticket filled with these
  levels (side, entry as the price, stop-loss, take-profit and the quantity its
  risk buys), which you adjust and place. An order is never one click away.
</p>
<p>
  Round the quantity down to what your broker takes, so the order risks no
  more than the drawing says. Whether the entry is a limit or a stop order
  depends on where it is against the price now. <code>placeOrderIntent</code>
  needs the <code>trading</code> feature on: it emits <code>orderPlace</code>,
  which a connected execution adapter places (see Trading).
</p>
<pre><code>{`import { positionLevels } from '@tradecanvas/chart'

const levels = positionLevels(chart.getDrawings().find((d) => d.id === id))
if (levels) {
  const { side, entry, stopLoss, takeProfit, quantity, quantityDecimals } = levels
  const step = 10 ** quantityDecimals
  const last = chart.getData().at(-1)?.close ?? entry
  // A buy below the price now waits as a limit, one above it as a stop; a sell the other way round.
  const type = (side === 'buy') === (entry <= last) ? 'limit' : 'stop'
  chart.placeOrderIntent({
    side, type, price: entry, stopPrice: type === 'stop' ? entry : undefined,
    quantity: Math.floor(quantity * step) / step, stopLoss, takeProfit,
  })
}`}</code></pre>

<h2>Alerts on drawings</h2>
<p>
  An alert can follow a trend line, ray, extended or horizontal line, or the
  lines of a parallel channel: it fires when the price crosses the line where
  it is at the latest bar, as drawn on the chart (straight across bars, and in
  log price on a log scale).
</p>
<pre><code>{`if (chart.canAddDrawingAlert(id)) {
  chart.createAlert({ with: { drawing: id }, condition: 'crossingUp', trigger: 'oncePerBarClose', message: 'Broke the trend line' })
}`}</code></pre>
<p>The alert goes with its drawing, comes back with it on undo, and is saved with the layout.</p>

<h2>Order and groups</h2>
<pre><code>{`chart.moveDrawing(id, 'front')       // 'front' | 'forward' | 'backward' | 'back'
chart.moveDrawing(id, 0)              // or a place in the order: 0 the bottom, as getDrawings() lists them
chart.updateDrawing(id, { name: 'Weekly support' })  // its name in the object tree; null: its tool's
const group = chart.groupDrawings([a, b, c], 'Weekly levels')
chart.setDrawingGroupVisible(group, false)
chart.setDrawingGroupLocked(group, true)
chart.ungroupDrawings(group)

chart.getSelectedDrawingIds()
chart.removeDrawings(ids)            // one undo step
chart.removeAll('drawings')         // every drawing; 'indicators', or 'all' for both: one undo step, locked drawings stay
chart.setDrawingsVisible(ids, false)
chart.setDrawingsLocked(ids, true)

chart.copyDrawings()                 // the selected ones (Ctrl+C)
chart.pasteDrawings()                // Ctrl+V, here or on another chart of the page
chart.canPasteDrawings()             // whether there is something to paste`}</code></pre>
<p>Clicking one drawing of a group selects the whole group.</p>
<p>In the widget's object tree the drawings are listed as they stack, the one on top first. A click on a drawing's name selects it and a double-click renames it. Its row clones it, and its grip drags it onto another row's place; the arrow keys on the grip move it one row up or down the list and the stack together.</p>

<h2>Eraser, zoom and magnet</h2>
<pre><code>{`chart.setEraserMode(true)          // each click on a drawing removes it, until Escape
chart.setZoomAreaMode(true)        // the next drag zooms to the bars in its box
chart.setDrawingMagnetMode('strong') // 'off' | 'weak' | 'strong'`}</code></pre>
<p>The weak magnet snaps a point to the bar's open, high, low or close when the pointer is near one; the strong magnet always does. In the widget the magnet starts off: a drawing goes where it is placed until the magnet button turns it on.</p>

<h2 id="cursors">Cursors, and a drawing's span on the axes</h2>
<pre><code>{`new Chart(el, { crosshair: { mode: 'magnet', cursor: 'dot' } })
chart.setCrosshairCursor('arrow')        // 'cross' | 'dot' | 'arrow'
chart.on('crosshairCursorChange', (e) => e.payload)  // { cursor }
widget.setCrosshairCursor('dot')         // the widget's, a Chart Setting
chart.setDrawingAxisSpansVisible(false)  // or features: { drawingAxisSpans: false }`}</code></pre>
<p><strong>Cross</strong> draws the crosshair's lines with a crosshair cursor. <strong>Dot</strong> draws the same lines with a small dot in the crosshair's colour for a cursor. <strong>Arrow</strong> draws no lines and keeps the arrow cursor, while the price and the time still follow the pointer on the axes. In the widget, the cursor button at the top of the drawing tools opens a menu of the three, and the Chart Settings have the row. The kind is the viewer's own: <code>persistSettings</code> keeps it, and a layout or a shared link never carries it.</p>
<p>While a drawing is selected, moved or being drawn, the price axis is tinted from its lowest to its highest price and the time axis from its first to its last time, and each end is labelled in the drawing's colour. A horizontal line marks only its price and a vertical line only its time; a drawing kept to the screen marks neither. The eraser glows the drawing a click would remove.</p>

<h2 id="editing">Editing with the pointer and the keys</h2>
<ul>
  <li>A drawing need not be selected first: press one of the handles it shows under the pointer and drag, and it is selected and reshaped in one go. A finger, which has no pointer to rest on it, selects a drawing before it takes a handle.</li>
  <li>A mouse takes a filled shape (a rectangle, a circle, an ellipse, a polyline, a price or date range) by its border, its lines, its handles or a text written in it. A press inside its fill goes on to the chart, so a large box never stops you dragging the chart under it; a click there lets go of the selection, and a right-click opens the chart's menu. A finger takes the shape by its inside too, and so does the eraser. A Long/Short position and a range's volume profile are taken anywhere in them.</li>
  <li>Over a handle the cursor says which way it goes: up and down or across for one that goes one way (the middle of a rectangle's side, a horizontal or a vertical line, a tool that only sets times such as a date range), the move cursor for one that goes anywhere. A tool of your own is read the same way, from its <code>moveHandle</code>.</li>
  <li>The magnet works on a dragged handle and on a moved drawing too: the point nearest where it was grabbed lands on a price, and the rest keep their place to it. The weak magnet reaches 50 px.</li>
  <li>Hold <kbd>Ctrl</kbd>/<kbd>⌘</kbd> while drawing or dragging to turn the magnet over for that moment: on when it is off, off when it is on.</li>
  <li>Hold <kbd>Shift</kbd> while drawing or dragging a handle to keep the line flat, upright or at 45° on screen. On empty chart, <kbd>Shift</kbd> + drag still measures. It holds for lines and paths; a channel's width or a pitchfork's point stays free.</li>
  <li>Hold <kbd>Shift</kbd> while drawing a rectangle, or dragging one of its corners, to keep it square on screen, as wide as the pointer went the further way. A side's handle moves that side alone.</li>
  <li>Hold <kbd>Shift</kbd> while moving a drawing to keep it level or on its bars: once the pointer is 10 px away, it goes only the way the pointer went further, across or up and down, and the magnet leaves it alone.</li>
  <li><kbd>←</kbd> <kbd>→</kbd> move the selected drawings a bar across, <kbd>↑</kbd> <kbd>↓</kbd> up or down by the price step (<code>getPriceStep</code>), so a price on the market's grid stays on it: as many whole steps as come nearest a pixel, and one at least. On a pane of indicators, and for a drawing kept to the screen, it is a pixel. With <kbd>Shift</kbd>, ten. A run of presses is one undo step, and locked drawings stay.</li>
  <li>A right-click with a drawing tool or the eraser in hand puts it away, as <kbd>Escape</kbd> does, and a line half drawn goes with it; no menu opens for that click.</li>
  <li><kbd>Ctrl</kbd>/<kbd>⌘</kbd> + drag on a drawing drags out a copy (of the whole selection when the drawing is in it), one undo step. A <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + click still adds it to the selection or takes it out, and <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + drag on empty chart draws a selection box. On a handle of the selected drawing, <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + drag reshapes it with the magnet turned over instead.</li>
  <li><kbd>Escape</kbd> while a drawing is dragged calls the drag off: a moved or reshaped drawing goes back where it was, and a copy being dragged out goes, with nothing left to undo.</li>
</ul>

<h2>Keyboard</h2>
<ul>
  <li><kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Z</kbd> undo, <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd> or <kbd>Ctrl</kbd> + <kbd>Y</kbd> redo.</li>
  <li><kbd>Ctrl</kbd> + <kbd>C</kbd> / <kbd>V</kbd> copy and paste drawings, <kbd>Ctrl</kbd> + <kbd>D</kbd> duplicate, <kbd>Delete</kbd> remove.</li>
  <li><kbd>Ctrl</kbd> + <kbd>G</kbd> group the selection, <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>G</kbd> ungroup.</li>
  <li><kbd>Ctrl</kbd> + <kbd>]</kbd> / <kbd>[</kbd> bring forward / send backward; with <kbd>Shift</kbd>, to the front / back.</li>
  <li><kbd>Enter</kbd> ends a path; <kbd>Escape</kbd> drops the tool, the eraser, or the selection.</li>
</ul>

<h2>Events</h2>
<pre><code>{`chart.on('drawingCreate', (e) => e.payload)       // { id, type, drawing }
chart.on('drawingUpdate', (e) => e.payload)       // { id }
chart.on('drawingRemove', (e) => e.payload)       // { id }
chart.on('drawingDoubleClick', (e) => e.payload)  // { id, x, y }: where on the chart it was
chart.on('drawingContextMenu', (e) => e.payload)  // { id, x, y }
chart.on('toolModeChange', (e) => e.payload)      // { eraser } or { zoomArea }`}</code></pre>
<p>Undo and redo send <code>drawingCreate</code>, <code>drawingRemove</code> and <code>drawingUpdate</code> for the drawings they bring back, take away or change.</p>

<h2>Catalog</h2>

<h3>Lines</h3>
<ul>
  <li><code>trendLine</code> — extends left or right when asked.</li>
  <li><code>ray</code>, <code>extendedLine</code></li>
  <li><code>horizontalLine</code>, <code>horizontalRay</code> (forward in time from its point), <code>verticalLine</code>, <code>crossLine</code></li>
  <li><code>infoLine</code> — with a box of price change, bars, time and angle.</li>
  <li><code>trendAngle</code> — with its on-screen angle.</li>
</ul>

<h3>Channels</h3>
<ul>
  <li><code>parallelChannel</code> — the line through its first two points moved straight up or down to its third (as its alerts read it), with an optional middle line, extending either way.</li>
  <li><code>regressionChannel</code> — the least-squares line through the closes between its two points, with bands two standard deviations either side; its points set the bars, and its handles sit on the line.</li>
  <li><code>disjointChannel</code> — two lines over the same bars that lean opposite ways: the first through its two points, the second through the third point's price halfway along. A wedge that narrows or widens; it extends either way and gives both prices to alerts.</li>
  <li><code>flatTopBottom</code> — a sloping line through two points and a level one at the third point's price, over the same bars: a flat top over rising lows, or a flat bottom under falling highs.</li>
</ul>

<h3>Fibonacci</h3>
<ul>
  <li><code>fibRetracement</code>, <code>fibExtension</code> — editable levels, prices and percentages, labels left or right, background, reversed.</li>
  <li><code>fibChannel</code>, <code>fibSpeedResistanceFan</code> — the fan's rays in their levels' colours, the time rays dashed, both labelled.</li>
  <li><code>fibTimeZones</code> — from the zone's start (0) on; its handles, and those of <code>cyclicLines</code>, sit on their lines halfway up the plot.</li>
  <li><code>fibArcs</code> — arcs around the start of a move, half or full circles.</li>
  <li><code>fibCircles</code> — circles at Fibonacci multiples of a radius.</li>
  <li><code>fibSpiral</code> — a golden spiral from its centre.</li>
  <li><code>fibWedge</code> — arcs between two lines from an apex.</li>
</ul>

<h3>Gann and pitchforks</h3>
<ul>
  <li><code>pitchfork</code>, <code>schiffPitchfork</code>, <code>modifiedSchiffPitchfork</code> — the B–C line joins the tines, and the fork is tinted between them to the plot's edge.</li>
  <li><code>pitchfan</code> — rays from a pivot through levels between two points.</li>
  <li><code>gannFan</code> — each angle labelled where it leaves the plot; <code>gannBox</code> — its divisions labelled in price and in time; <code>gannSquare</code></li>
</ul>

<h3>Shapes</h3>
<ul>
  <li><code>rectangle</code>, <code>circle</code>, <code>ellipse</code>, <code>triangle</code> — an ellipse's handles sit on its curve, each moving one side.</li>
  <li><code>rotatedRectangle</code> — a rectangle at any angle: one side through its first two points, as deep as the third point is far from that side. It is square on the screen, so its far side follows the scale as the chart is zoomed.</li>
  <li><code>polyline</code> — a closed shape, a point per click.</li>
  <li><code>curve</code> — bent through a third point; <code>arc</code> — a circle arc through three points.</li>
</ul>

<h3>Brushes</h3>
<ul>
  <li><code>brush</code>, <code>highlighter</code> — freehand; selected, a stroke is framed as a text is, and moved by a press anywhere on it.</li>
  <li><code>path</code> — a line through points, with an arrow at the end.</li>
</ul>

<h3>Patterns</h3>
<ul>
  <li><code>xabcdPattern</code>, <code>cypherPattern</code>, <code>abcdPattern</code>, <code>threeDrives</code> — with their ratios. Point names sit outside their points, clear of the handles; each ratio sits on its guide, or just off it where the line is taken, never over a name, a handle or another ratio.</li>
  <li><code>headAndShoulders</code> — with the neckline, its peaks named over them, shortened to LS, H and RS where the full names would meet.</li>
</ul>

<h3>Elliott waves</h3>
<ul>
  <li><code>elliottWave</code> (1–5, A–C), <code>elliottImpulse</code>, <code>elliottCorrection</code>, <code>elliottTriangle</code>, <code>elliottDoubleCombo</code>, <code>elliottTripleCombo</code> — labels in the style of the wave degree: a figure in a ring, (1), 1 or i, outside their points.</li>
</ul>

<h3>Cycles</h3>
<ul>
  <li><code>cyclicLines</code>, <code>timeCycles</code>, <code>sineLine</code></li>
</ul>

<h3>Measuring</h3>
<ul>
  <li><code>priceRange</code> — a box in the rise or fall colour (or the colour you pick for it) with an arrow up or down it and the change on a tag past its end.</li>
  <li><code>dateRange</code> — the bars between two times, an arrow across and the bars and time on a tag; its handles at the ends of its arrow, halfway up the plot.</li>
  <li><code>dateAndPriceRange</code> — both at once, with an arrow on each measure and the volume inside; <code>measure</code> — the change and the bars between two points.</li>
</ul>

<h3>Notes and marks</h3>
<ul>
  <li><code>text</code>, <code>note</code> (a pin with its text), <code>callout</code>, <code>priceLabel</code></li>
  <li><code>arrow</code>, <code>arrowMark</code> (up, down, left or right, with a label), <code>flag</code>, <code>icon</code> (star, heart, tick, cross, circle, triangles, bolt)</li>
  <li><code>signpost</code> (its text on a board atop a post on a bar), <code>balloon</code> (its text in a bubble pointing at a bar)</li>
  <li><code>anchoredText</code>, <code>anchoredNote</code>: kept to a place on the screen, they stay put as the chart scrolls, zooms or changes symbol. Their points are shares of the plot (<code>{'{'} time: 0.5, price: 0.25 {'}'}</code> is halfway across, a quarter down), and the settings have no Coordinates tab.</li>
</ul>

<h3>Forecasting</h3>
<ul>
  <li><code>riskReward</code> — Long/Short Position (above).</li>
  <li><code>forecast</code> — in the rise colour once the price reaches the target, the fall colour when its time runs out first.</li>
  <li><code>projection</code> — a move carried over from a third point.</li>
  <li><code>barsPattern</code> — a copy of some bars, as bars, a line or high-low, mirrored or flipped; the bars it copies under a light band.</li>
  <li><code>anchoredVWAP</code> — its handle on the VWAP where it starts; <code>volumeProfileRange</code> — the volume at each price as a histogram inside the range's box, the value area (70% of the volume) shaded, the point of control across; its handles on the box's corners.</li>
</ul>

<h2>Saving</h2>
<pre><code>{`const json = chart.saveState()   // drawings, their settings and groups, indicators, alerts…
chart.loadState(json)            // checks every drawing; malformed ones are left out`}</code></pre>

<h2>Your own tools</h2>
<p>
  A tool is a <code>DrawingPlugin</code> registered with
  <code>chart.registerDrawingTool(plugin)</code>. Its descriptor lists its
  settings (<code>options</code>), how it is drawn (<code>creation</code>), and
  whether it has a fill or text; it may give the prices of its lines
  (<code>priceAt</code>, for alerts), move handles that are not anchors
  (<code>moveHandle</code>), and receive the chart's bars
  (<code>setDataGetter</code>). See <a href={href('/docs/plugins')}>Plugins</a>.
</p>
