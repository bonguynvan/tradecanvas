import type { IndicatorSymbol, MarketConfig, SymbolInfo } from '@tradecanvas/commons';

/** `value` without the fields that say nothing. */
function said<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

/**
 * What the indicators are told of the chart's symbol: its name (the
 * stream's or the host's, else its info's), and what is known of it, its
 * market's where its info says nothing; the market's decimals over its own.
 * Its smallest step, where none is named, is its decimals'.
 * Null when nothing is known.
 */
export function indicatorSymbolOf(name: string, info: SymbolInfo | null, market: MarketConfig | null): IndicatorSymbol | null {
  if (!name && !info && !market) return null;
  const pricePrecision = market?.pricePrecision ?? info?.pricePrecision;
  const multiplier = market?.contractMultiplier;
  return said({
    symbol: name || info?.symbol || '',
    description: info?.description,
    exchange: info?.exchange ?? market?.exchange,
    type: info?.type ?? market?.type,
    currency: info?.currency ?? market?.currency,
    pricePrecision,
    minTick: info?.minTick ?? market?.priceStep ?? (pricePrecision !== undefined ? Number(`1e-${pricePrecision}`) : undefined),
    pointValue: multiplier === 1 ? undefined : multiplier,
  });
}
