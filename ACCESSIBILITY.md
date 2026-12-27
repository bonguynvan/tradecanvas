# Accessibility checklist for TradeCanvas integrations

TradeCanvas renders charts that people may use to make time sensitive decisions. This checklist helps integrators check the surrounding application, because the canvas alone cannot convey every value or control to assistive technology.

## Provide a text alternative

- Give each chart a visible heading and a short summary of the selected symbol, interval and latest values.
- Offer the plotted series in a table or downloadable format when users need exact values.
- Describe important changes in text instead of relying only on colour, line style or position.
- Keep the summary updated at a sensible rate. Announcing every tick can make a screen reader unusable.

## Make controls operable

- Ensure every toolbar, drawing and order control can be reached and used with a keyboard.
- Keep a visible focus indicator and a logical focus order when panels open or close.
- Provide keyboard alternatives for drag based actions such as resizing a range or moving a drawing.
- Do not require precise pointer movement for essential actions.

## Check visual presentation

- Test text, axes, grid lines and focus indicators against the background at normal and high zoom levels.
- Do not encode gains, losses, alerts or order states with colour alone. Pair colour with labels, icons or patterns.
- Respect reduced motion preferences for replay, transitions and animated indicators.
- Check that labels remain readable when the chart is narrow and when browser text is enlarged.

## Test before release

1. Navigate the full chart workflow using only a keyboard.
2. Read the page with a screen reader and confirm the heading, summary and controls make sense without the canvas.
3. Test at 200 percent browser zoom and on a narrow viewport.
4. Test with colour vision simulations and with animations reduced.
5. Record any remaining limitation in the application help so users know where to find the same data in another form.

Accessibility issues in TradeCanvas itself can be reported through the repository issue tracker. Please include the browser, assistive technology, chart type and steps needed to reproduce the problem. Do not include account credentials or private trading data in a public report.
