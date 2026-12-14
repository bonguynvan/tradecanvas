/** Formatters kept at most: a widget writes in one locale, in a handful of decimals. */
const KEPT_AT_MOST = 64;
const kept = new Map<string, Intl.NumberFormat>();

/**
 * `value.toLocaleString(locale, { minimumFractionDigits, maximumFractionDigits })`, letter for
 * letter, with its formatter kept. That call makes an `Intl.NumberFormat` every time, some 10 µs
 * against a third of one to use one again, and a watchlist's row writes three numbers a tick, a
 * tape a row a trade. `minDecimals` left out is left out there too. Decimals or a locale `Intl`
 * refuses throw as they do there, each time.
 */
export function numberText(value: number, locale: string | undefined, maxDecimals: number, minDecimals?: number): string {
  const key = `${locale}|${minDecimals}|${maxDecimals}`;
  let format = kept.get(key);
  if (!format) {
    format = new Intl.NumberFormat(
      locale,
      minDecimals === undefined ? { maximumFractionDigits: maxDecimals } : { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals },
    );
    if (kept.size >= KEPT_AT_MOST) kept.clear();
    kept.set(key, format);
  }
  return format.format(value);
}

/** A number at `decimals`, no fewer and no more, in `locale` (the browser's when left out). */
export function fixedText(value: number, locale: string | undefined, decimals: number): string {
  return numberText(value, locale, decimals, decimals);
}
