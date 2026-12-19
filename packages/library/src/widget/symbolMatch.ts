import { tickerOf } from '@tradecanvas/commons';
import { escapeHtml } from './escapeHtml.js';

/** A name that starts with what was typed, and one that holds it further in: below a ticker's own match. */
const NAME_START_SCORE = 180;
const NAME_HOLDS_SCORE = 150;
const NAME_DEPTH_PENALTY_MAX = 50;
/** A ticker's own match that starts with what was typed: the least it scores (`scoreMatch`). */
const PREFIX_SCORE = 500;

/** What was typed, as it is matched: in upper case for a ticker, without its marks for a name. */
export interface SymbolQuery {
  readonly upper: string;
  readonly folded: string;
}

/** What was typed, made ready once for every symbol it is matched with. */
export function symbolQuery(typed: string): SymbolQuery {
  return { upper: typed.toUpperCase(), folded: foldMarks(typed) };
}

/**
 * How well a given symbol matches what was typed, by its ticker or its name
 * (`name`, as `foldMarks` gives it), when there is no feed to search: a
 * ticker that starts with it ranks first, then one that holds it, then a
 * name, then the ticker's letters in order. 0 for no match.
 */
export function scoreSymbol(symbol: string, name: string, query: SymbolQuery): number {
  return Math.max(scoreMatch(symbol.toUpperCase(), query.upper), nameScore(name, query.folded));
}

/**
 * Cheap fuzzy score:
 *   exact match              → 1000
 *   starts-with              → 500 + tighter-prefix bonus
 *   holds it                 → 200 + tighter bonus
 *   subsequence match        → 100 − gap penalty
 *   no match                 → 0
 */
export function scoreMatch(symbol: string, query: string): number {
  if (symbol === query) return 1000;
  if (symbol.startsWith(query)) return PREFIX_SCORE + (50 - Math.min(50, symbol.length - query.length));
  if (symbol.includes(query)) return 200 + (50 - Math.min(50, symbol.length - query.length));

  let qi = 0;
  let lastIdx = -1;
  let gapPenalty = 0;
  for (let i = 0; i < symbol.length && qi < query.length; i++) {
    if (symbol[i] === query[qi]) {
      if (lastIdx >= 0) gapPenalty += i - lastIdx - 1;
      lastIdx = i;
      qi++;
    }
  }
  if (qi < query.length) return 0;
  return 100 - Math.min(99, gapPenalty);
}

/** A name that holds what was typed, the nearer its start the better; both without their marks. */
function nameScore(name: string, typed: string): number {
  if (!name || !typed) return 0;
  if (name.startsWith(typed)) return NAME_START_SCORE;
  const at = name.indexOf(typed);
  return at < 0 ? 0 : NAME_HOLDS_SCORE - Math.min(NAME_DEPTH_PENALTY_MAX, at);
}

/**
 * Words without their marks, in upper case: a Vietnamese name ("Ngân hàng")
 * is often typed without them ("ngan hang"). Đ has no mark to take off; it
 * reads as D.
 */
export function foldMarks(text: string): string {
  return text.normalize('NFD').replace(/\p{M}+/gu, '').replace(/[đĐ]/g, 'D').toUpperCase();
}

/**
 * The symbol from `from` to `to` (all of it by default) as markup, with the
 * letters the query matched marked: the run of them where the symbol holds
 * the query whole, else each in order; nothing when the symbol doesn't hold
 * them all (a match on the name). The match is found in the whole symbol, so
 * a part of it is marked as it would be in the whole.
 */
export function highlight(symbol: string, query: string, from = 0, to = symbol.length): string {
  const marked = query ? matchedLetters(symbol.toUpperCase(), query) : new Set<number>();
  let out = '';
  for (let i = from; i < to; i++) {
    out += marked.has(i) ? `<mark>${escapeHtml(symbol[i])}</mark>` : escapeHtml(symbol[i]);
  }
  return out;
}

function matchedLetters(upper: string, query: string): Set<number> {
  const marked = new Set<number>();
  const run = upper.indexOf(query);
  if (run >= 0) {
    for (let i = run; i < run + query.length; i++) marked.add(i);
    return marked;
  }
  let qi = 0;
  for (let i = 0; i < upper.length && qi < query.length; i++) {
    if (upper[i] === query[qi]) {
      marked.add(i);
      qi++;
    }
  }
  return qi < query.length ? new Set() : marked;
}

/** A row of the symbol search, as the exchange it is on is read. */
interface ExchangeRow {
  readonly symbol: string;
  readonly info?: { readonly exchange?: string };
}

/** The chart's own symbol, as the search ranks by it: its ticker, its exchange, the currency it is quoted in. */
export interface ChartSymbolRef {
  readonly symbol: string;
  readonly exchange?: string;
  readonly currency?: string;
}

/** A quote this short is no quote: a ticker's last letter shared by chance (ETHU on a BTCUSDT chart). */
const MIN_QUOTE_LENGTH = 2;
/** The mark some tickers put between a pair's parts, before its quote. */
const PAIR_MARK = /^[/\-:_.]/;

/**
 * The rows on the chart's exchange whose ticker starts with what was typed
 * first, then the rest in the order they had. Among those first: the ones
 * quoted as the chart's symbol is (ETHUSDT on a BTCUSDT chart, by its
 * `currency` or, with none told, the end of its ticker), then the one that is
 * what was typed, then the others in the order they had. "ETH" typed on a
 * Binance BTCUSDT chart lists ETHUSDT before ETHU, ETHFIUSDT and an ETH
 * perpetual elsewhere, so Enter keeps the chart on its exchange and its
 * quote. The order is kept as it was with no exchange known or nothing typed.
 */
export function preferExchange<T extends ExchangeRow>(rows: readonly T[], query: SymbolQuery, chart: ChartSymbolRef | undefined): T[] {
  if (!chart?.exchange || !query.upper) return [...rows];
  const venue = chart.exchange.toUpperCase();
  const chartTicker = tickerOf(chart.symbol).toUpperCase();
  const currency = chart.currency?.toUpperCase();
  // By the ticker: "BINANCE:ETHUSDT" starts with ETH as ETHUSDT does.
  const rest = (row: T): string | null => {
    if (row.info?.exchange?.toUpperCase() !== venue) return null;
    const ticker = tickerOf(row.symbol).toUpperCase();
    return ticker.startsWith(query.upper) ? ticker.slice(query.upper.length) : null;
  };
  const quoted = (rest: string) => {
    // A pair written with a mark between its parts ("ETH/USDC", "XBT-USD") is quoted in what follows it.
    const tail = rest.replace(PAIR_MARK, '');
    return currency
      ? tail === currency
      : tail.length >= MIN_QUOTE_LENGTH && chartTicker.length > tail.length && chartTicker.endsWith(tail);
  };
  // The longest quote shared first (USDT over a stray SDT), then the ticker typed whole.
  const rank = (tail: string) => (quoted(tail) ? 2 + tail.length : tail === '' ? 1 : 0);
  const here = rows
    .map((row, i) => ({ row, i, tail: rest(row) }))
    .filter((r): r is { row: T; i: number; tail: string } => r.tail !== null)
    .sort((a, b) => rank(b.tail) - rank(a.tail) || a.i - b.i)
    .map((r) => r.row);
  return [...here, ...rows.filter((row) => rest(row) === null)];
}
