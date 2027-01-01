import type { OHLCBar, TimeFrame } from '@tradecanvas/commons';
import { timeframeToMs } from '@tradecanvas/commons';
import { periodKeyer } from '@tradecanvas/core';
import type { ScriptBar } from './defineScript.js';
import { chartSpacingOf, higherRunOf, merged, SECONDS_BELOW, smaller, spacingOf, type Bucket, type SecurityContext, type SecurityOptions, type SecuritySetup } from './security.js';

const msOf = (time: number): number => (time < SECONDS_BELOW ? time * 1000 : time);

const bucketOf = (bar: OHLCBar): Bucket => ({ open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: bar.volume ?? 0 });

/** Another symbol's bars in time order, one a time, with their starts in ms and their spacing. */
interface OtherBars {
  bars: readonly OHLCBar[];
  starts: readonly number[];
  /** The smallest spacing between them, ms; NaN with one bar. */
  spacing: number;
}

/** Each set of bars the app gave, made ready once however many reads of it a script makes. */
const prepared = new WeakMap<readonly OHLCBar[], OtherBars>();

/** `bars` in time order; of two with one time, the later given (a bar again as it closed). */
function otherBarsOf(bars: readonly OHLCBar[]): OtherBars {
  const known = prepared.get(bars);
  if (known) return known;
  const sorted = bars.filter((bar) => Number.isFinite(bar.time)).sort((a, b) => a.time - b.time);
  const kept: OHLCBar[] = [];
  for (const bar of sorted) {
    if (kept.length > 0 && kept[kept.length - 1].time === bar.time) kept[kept.length - 1] = bar;
    else kept.push(bar);
  }
  const starts = kept.map((bar) => msOf(bar.time));
  const other = { bars: kept, starts, spacing: spacingOf(starts.map((time) => ({ time }))) };
  prepared.set(bars, other);
  return other;
}

/** The other's bar forming: where it started and what it holds. */
interface Formed {
  /** The time of its first bar, in the other's own unit. */
  time: number;
  /** Its start, ms. */
  start: number;
  /** Its period's key (`interval`), or its start. */
  key: number;
  bucket: Bucket;
}

/**
 * A value of another symbol, a chart bar at a time: its bars (`bars`, as
 * the app gave them) cut into `interval`, or each its own when null, and
 * `setup`'s sums run over them in a run of their own. A chart bar takes in
 * the other's bars that ended by the time it ends (one of its spacings
 * after it starts), so it never reads a bar of the other's that runs on
 * past its own; and it reads them as a higher interval is read: by
 * default the value of the other's last bar closed before its own;
 * `atClose`, or with it; `live`, the forming one's. A bar of the other's
 * closes with its period (`interval`), else as it ends. NaN before the
 * other's first bar, and on every bar while there are none. With
 * `anyBar` it may be called first on any bar, and skip bars: it reads on
 * from the other's bars it took in (a symbol named as the script runs).
 */
export function symbolSecurityOf<T = number>(
  context: SecurityContext,
  symbol: string,
  bars: readonly OHLCBar[] | undefined,
  interval: TimeFrame | null,
  setup: SecuritySetup<T>,
  options: SecurityOptions = {},
  anyBar = false,
): (bar: ScriptBar) => T | number {
  const label = interval === null ? `request.security('${symbol}')` : `request.security('${symbol}', '${interval}')`;
  const span = interval === null ? Number.NaN : timeframeToMs(interval);
  if (interval !== null && !Number.isFinite(span)) {
    throw new Error(`${label}: '${String(interval)}' is no interval it can read: a count and a unit, as '15m', '1h', '4h', '1d', '1w', '1M' (case matters)`);
  }
  if (!bars || bars.length === 0) return () => Number.NaN;
  const other = otherBarsOf(bars);
  const higher = higherRunOf(context, interval === null ? symbol : `${symbol}:${interval}`, label, setup);
  let keyOf: ((ms: number) => number) | null = null;
  /** The chart's bar spacing, ms: NaN till its interval or two of its bars say, smaller as bars closer together come. */
  let chartSpacing = Number.NaN;
  /** How long a bar of the other's lasts, ms: its spacing, else the chart's. */
  let spacing = Number.NaN;
  let lastIndex = -1;
  let lastStart = Number.NaN;
  /** Whether the interval was held against the chart's spacing. */
  let compared = false;
  /** The other's next bar not taken in yet. */
  let next = 0;
  let formed: Formed | null = null;
  /** The forming bar as it stands, not yet run so: `fresh` when it is a new one. Left set by a run that threw, to run again. */
  let pending: { fresh: boolean } | null = null;
  /** Whether the forming bar was last run for the live chart bar: it runs again, closed, as that bar closes. */
  let ranLive = false;

  /** The spacings, from the chart's interval and its bars loaded, else from the first two seen. */
  const spaceOut = (start: number) => {
    const gap = start > lastStart ? start - lastStart : Number.NaN;
    const known = smaller(Number.isFinite(chartSpacing) ? chartSpacing : chartSpacingOf(context), gap);
    // Two bars say the interval is no higher one; the chart's interval alone does not.
    if (!compared && (context.timeline().length > 1 || Number.isFinite(gap))) {
      if (span < known) throw new Error(`${label} reads a higher interval than the chart's bars: they are ${known / 60_000} minutes apart`);
      compared = true;
    }
    if (!Number.isFinite(known) || known === chartSpacing) return;
    chartSpacing = known;
    if (interval !== null && !keyOf) {
      keyOf = periodKeyer(other.starts.map((time) => ({ time })), interval, context.exchangeTimeZone, context.sessionStart);
    }
    spacing = Number.isFinite(other.spacing) ? other.spacing : chartSpacing;
  };

  /** Whether the forming bar has closed by `ms`. */
  const closedBy = (ms: number): boolean => {
    if (!formed) return false;
    if (keyOf) return ms >= formed.start && keyOf(ms) !== formed.key;
    return ms >= formed.start + spacing;
  };

  /** Run the forming bar as it stands; `live` only for the live chart bar's last. */
  const runPending = (live: boolean) => {
    if (!formed || !pending) return;
    higher.chartLive = live;
    higher.run(formed.bucket, formed.time, pending.fresh);
    higher.keep();
    pending = null;
    ranLive = live;
  };

  /** The other's bars that ended by `end`, merged into the bars they form; each formed bar runs once, as it stands. */
  const takeBefore = (end: number, live: boolean) => {
    while (next < other.bars.length && other.starts[next] + spacing <= end) {
      const start = other.starts[next];
      const key = keyOf ? keyOf(start) : start;
      if (formed && key === formed.key) {
        formed = { ...formed, bucket: merged(formed.bucket, bucketOf(other.bars[next])) };
        pending = { fresh: pending?.fresh ?? false };
      } else {
        // The bar before is done: it runs, closed, before the new one does.
        runPending(false);
        formed = { time: other.bars[next].time, start, key, bucket: bucketOf(other.bars[next]) };
        pending = { fresh: true };
      }
      next++;
    }
    runPending(live);
  };

  return (bar) => {
    const start = msOf(bar.time);
    spaceOut(start);
    // Until the chart's spacing is known, a bar is taken to end as it starts.
    const end = start + (Number.isFinite(chartSpacing) ? chartSpacing : 0);
    if (bar.index === lastIndex) {
      // The live bar closed: the other's forming bar runs again, closed.
      if (ranLive && !bar.live && formed) {
        pending ??= { fresh: false };
        runPending(false);
      }
    } else if (bar.index === lastIndex + 1 || (anyBar && bar.index > lastIndex)) {
      // A live bar that closed without this call: its forming bar, closed, first.
      if (ranLive && formed) {
        pending ??= { fresh: false };
        runPending(false);
      }
      if (Number.isFinite(spacing)) takeBefore(end, bar.live);
      lastIndex = bar.index;
      lastStart = start;
    } else {
      throw new Error(`${label} is called on every bar: it was not on bar ${lastIndex + 1}`);
    }
    const forming = higher.length - 1;
    if (forming < 0) return Number.NaN;
    const closes = closedBy(start) || options.live === true || (options.atClose === true && !bar.live && closedBy(end));
    const value = closes ? higher.results[forming] : higher.results[forming - 1];
    return value === undefined ? Number.NaN : value;
  };
}
