import type { SymbolInfo, SymbolSession } from '../types/symbol.js';

/**
 * The longest symbol kept, in a watchlist, a list of symbols or a quote: room
 * for a venue, a DEX pool's address (a Uniswap v4 pool's is 66 characters)
 * and its pair. 64 dropped such pools unseen.
 */
export const MAX_SYMBOL_LENGTH = 160;

/**
 * A symbol as a trader says it: without the venue before its last colon
 * ("HYPERLIQUID:xyz:NVDA" is NVDA, "KBS:VCB" is VCB). A symbol that starts or
 * ends with a colon has no venue to leave out, and is given whole.
 */
export function tickerOf(symbol: string): string {
  const at = symbol.lastIndexOf(':');
  return at <= 0 || at === symbol.length - 1 ? symbol : symbol.slice(at + 1);
}

/**
 * Whether two symbols name one instrument: the same letters in any case, and, where one alone
 * names its venue ("BINANCE:BTCUSDT" and "BTCUSDT"), the same ticker. Two that each name a venue
 * are the same only whole: "BINANCE:BTCUSDT" is not "SIM:BTCUSDT". An account's orders and a
 * chart's symbol are matched by it, so that one named the other way is not taken for another's.
 */
export function sameSymbol(a: string, b: string): boolean {
  const one = a.toUpperCase();
  const other = b.toUpperCase();
  if (one === other) return true;
  const ticker = tickerOf(one);
  // A venue on one alone: the other is taken for the same market's.
  return (ticker === one) !== (tickerOf(other) === other) && ticker === tickerOf(other);
}

/** How well `query` (upper case) matches `text` (upper case): 0 when it doesn't. */
function score(text: string, query: string): number {
  if (!text) return 0;
  if (text === query) return 1000;
  if (text.startsWith(query)) return 600 - Math.min(100, text.length - query.length);
  const at = text.indexOf(query);
  return at >= 0 ? 300 - Math.min(100, at) : 0;
}

/**
 * Symbols matching `query`, best first: an exact ticker, then tickers that
 * start with it, then names that contain it. `boost` adds to a match's score
 * (say, for the quote currencies most traded). An empty query keeps the order
 * given. At most `limit` results.
 */
export function rankSymbols(
  symbols: readonly SymbolInfo[],
  query: string,
  limit = 50,
  boost?: (info: SymbolInfo) => number,
): SymbolInfo[] {
  const q = query.trim().toUpperCase();
  if (!q) return symbols.slice(0, limit);
  const scored: { info: SymbolInfo; score: number }[] = [];
  for (const info of symbols) {
    const s = Math.max(
      score(info.symbol.toUpperCase(), q),
      score((info.description ?? '').toUpperCase(), q) * 0.8,
    );
    if (s > 0) scored.push({ info, score: s + (boost?.(info) ?? 0) });
  }
  scored.sort((a, b) => b.score - a.score || a.info.symbol.localeCompare(b.info.symbol));
  return scored.slice(0, limit).map((s) => s.info);
}

/** Decimals in a price step: `'0.01000000'` → 2, `'1'` → 0, `1e-8` → 8. */
export function stepDecimals(step: number | string): number {
  const value = typeof step === 'number' ? step : Number(step);
  if (!Number.isFinite(value) || value <= 0) return 0;
  for (let decimals = 0; decimals <= 12; decimals++) {
    const scaled = value * 10 ** decimals;
    // A step that is not nothing has no fewer decimals than its first digit: 1e-10 is within the tolerance of 0, and has ten.
    if (Math.round(scaled) === 0) continue;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9 * Math.max(1, scaled)) return decimals;
  }
  return 12;
}

/** The zone a symbol keeps its hours in. */
export function symbolTimeZone(info: Pick<SymbolInfo, 'timeZone'> | null | undefined): string | undefined {
  return info?.timeZone;
}

/** Minutes in a day: `'24:00'` is its end. */
const MINUTES_A_DAY = 1440;

/** `'09:30'` → 570 (`'24:00'`, a day's end, → 1440), or null for anything that isn't a time of day. */
export function sessionMinute(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours === 24 && minutes === 0) return 1440;
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

/**
 * When a symbol's trading day starts, in minutes after midnight on its
 * exchange's clock: the open of a session that runs past midnight (CME's
 * 17:00 to 16:00 in Chicago, 1020), the trading day then running from it to
 * the next day's, and named by the date it ends on. Null when every session
 * is inside a day, or none is given: the day starts at midnight.
 */
export function tradingDayStart(sessions: readonly SymbolSession[] | null | undefined): number | null {
  const minutes = (sessions ?? []).flatMap((session) => {
    const start = sessionMinute(session.start);
    const end = sessionMinute(session.end);
    return start === null || end === null ? [] : [{ start, end }];
  });
  // One session past midnight (17:00 to 16:00), or around the clock from its open (17:00 to 17:00).
  const wrapping = minutes.find(({ start, end }) => start > 0 && end <= start);
  if (wrapping) return wrapping.start;
  // The same day cut at midnight: one session up to 24:00 and another from 00:00.
  const toMidnight = minutes.find(({ start, end }) => start > 0 && end === MINUTES_A_DAY);
  return toMidnight && minutes.some(({ start }) => start === 0) ? toMidnight.start : null;
}

/**
 * The name a read of bars at another interval is kept under (`setIntervalSeries`,
 * `intervalSeriesRequest`): one for each symbol and interval, the chart's own
 * symbol apart from any named.
 */
export function intervalReadKey(interval: string, symbol?: string): string {
  return JSON.stringify([symbol?.trim() || null, interval]);
}
