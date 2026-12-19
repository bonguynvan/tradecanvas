import { formatPrice } from '@tradecanvas/commons';
import { indicatorValuePrecision, type CompareValue } from '@tradecanvas/core';
import type { IndicatorLegendRow } from './WidgetIndicatorLegend.js';
import { signed } from './signedFigure.js';

/** A price shows no fewer decimals than this, as the chart's prices do. */
const PRICE_DECIMALS = 2;
/** A change shows this many, as the percent scale's labels do. */
const CHANGE_DECIMALS = 2;

/**
 * A compared symbol's price, in decimals of its own by its size (65,432.10,
 * 0.1002): the chart's decimals are the main symbol's, which would write a
 * 0.1002 coin as 0.10.
 */
export function formatComparePrice(price: number, locale = 'en-US'): string {
  return formatPrice(price, Math.max(PRICE_DECIMALS, indicatorValuePrecision(price)), locale);
}

/** Indicators whose value is another symbol's price: written as a compare's price is. */
const PRICE_READS: ReadonlySet<string> = new Set(['compareSymbol', 'compareSymbolPane']);

/**
 * Whether an indicator's value reads as a compared symbol's price does: a
 * compare on its own scale or pane, and a spread (a difference of prices),
 * so the legend gives them the decimals of a compare in percent and of their tag.
 */
export function readsComparePrice(ind: { id: string; params: Readonly<Record<string, unknown>> }): boolean {
  return PRICE_READS.has(ind.id) || (ind.id === 'spread' && ind.params.mode !== 'ratio');
}

/** A change in percent with its sign (+8.45%, -7.69%), none when it reads as nothing. */
export function formatChangePercent(change: number, locale = 'en-US'): string {
  const text = signed(formatPrice(Math.abs(change), CHANGE_DECIMALS, locale), change, formatPrice(0, CHANGE_DECIMALS, locale));
  return `${text}%`;
}

/**
 * The legend's rows for the symbols compared in percent (`chart.getCompareValues`):
 * each one marked in its line's colour, its price and its change since its
 * first bar on screen, as the percent scale reads it, in the legend's text
 * colour: no one colour reads as text on both the dark and the light theme. Where the chart draws
 * no compare lines (`drawn` false: Renko, Kagi and the like), each row is
 * dimmed, without values, as an indicator off its intervals is.
 */
export function compareLegendRows(values: readonly CompareValue[], locale = 'en-US', drawn = true): IndicatorLegendRow[] {
  return values.map((v) => ({
    instanceId: v.id,
    kind: 'compare',
    label: v.label,
    swatch: v.color,
    visible: v.visible,
    ...(drawn ? { values: compareFigures(v, locale) } : { values: [], offChartType: true }),
    pane: null,
  }));
}

/** A compare's price, then its change; each left out while it has none. */
function compareFigures(v: CompareValue, locale: string): IndicatorLegendRow['values'] {
  return [
    ...(v.close !== null ? [{ text: formatComparePrice(v.close, locale), color: null }] : []),
    ...(v.change !== null ? [{ text: formatChangePercent(v.change, locale), color: null }] : []),
  ];
}
