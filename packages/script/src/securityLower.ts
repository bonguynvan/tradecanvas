import type { OHLCBar, TimeFrame } from '@tradecanvas/commons';
import { timeframeToMs } from '@tradecanvas/commons';
import { periodKeyer } from '@tradecanvas/core';
import type { ScriptBar } from './defineScript.js';
import { higherRunOf, inSeconds, SECONDS_BELOW, spacingOf, type SecurityContext, type SecuritySetup } from './security.js';

export interface LowerOptions {
  /**
   * Another symbol's bars at the interval, which the app gives the chart
   * (`chart.setIntervalSeries(interval, bars, symbol)`). Unset: the chart's
   * own symbol's.
   */
  symbol?: string;
}

/** What the lower run is cut against: the chart's interval, when the run knows it. */
export interface LowerContext extends SecurityContext {
  interval?: TimeFrame;
}

const msOf = (time: number): number => (time < SECONDS_BELOW ? time * 1000 : time);

/** Units of an interval cut by the calendar, whose bars are not all one length. */
const CALENDAR_UNITS = new Set(['d', 'w', 'M']);

/** `bars` in time order, one a time (of two with one time, the later given), with their starts in ms. */
function lowerBarsOf(bars: readonly OHLCBar[]): { bars: OHLCBar[]; starts: number[] } {
  const sorted = bars.filter((b) => Number.isFinite(b.time)).sort((a, b) => a.time - b.time);
  const kept: OHLCBar[] = [];
  for (const b of sorted) {
    if (kept.length > 0 && kept[kept.length - 1].time === b.time) kept[kept.length - 1] = b;
    else kept.push(b);
  }
  return { bars: kept, starts: kept.map((b) => msOf(b.time)) };
}

/** The first place in `values` (ascending, read through `at`) at or past `least`. */
function firstFrom(count: number, at: (i: number) => number, least: number): number {
  let lo = 0;
  let hi = count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (at(mid) < least) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * The values of the bars at a lower interval inside each chart bar: the
 * bars given (`bars`) run through `setup`'s sums one after another in a run
 * of their own, and each chart bar given those that start inside it, in
 * time order. A chart bar of days or longer holds those of its period (the
 * chart's interval, on the exchange's clock); a shorter one those that start
 * before its length is up. None while there are none.
 */
export function lowerSecurityOf<T = number>(
  context: LowerContext,
  label: string,
  bars: readonly OHLCBar[] | undefined,
  interval: TimeFrame,
  setup: SecuritySetup<T>,
): (bar: ScriptBar) => readonly T[] {
  const span = timeframeToMs(interval);
  if (!(span > 0) || !Number.isFinite(span)) {
    throw new Error(`${label}: '${String(interval)}' is no interval it can read: a count and a unit, as '1m', '5m', '1h' (case matters)`);
  }
  const lower = lowerBarsOf(bars ?? []);
  const run = higherRunOf(context, label, label, setup);
  /** The chart bar's length, ms: known from its first bar. */
  let length = Number.NaN;
  /**
   * For days and longer, the period of a chart bar (by its own time) and of
   * a lower bar (by its start, ms): each keyed on what its own bars are, a
   * dated day's bar by its date, a lower bar on the exchange's clock.
   */
  let periods: { chart: (time: number) => number; lower: (ms: number) => number } | null = null;
  let known = false;
  /** The lower bars run, each closed, without a failure: one that threw is run again. */
  let done = 0;

  const learn = () => {
    if (known) return;
    const chartInterval = context.interval;
    const timeline = context.timeline();
    const measured = timeline.length > 1 ? (inSeconds(timeline) ? spacingOf(timeline) * 1000 : spacingOf(timeline)) : Number.NaN;
    const stated = chartInterval ? timeframeToMs(chartInterval) : Number.NaN;
    length = Number.isFinite(stated) ? stated : measured;
    if (!Number.isFinite(length)) return;
    known = true;
    if (span > length) throw new Error(`${label} reads a lower interval than the chart's bars: they are ${length / 60_000} minutes apart`);
    if (chartInterval && CALENDAR_UNITS.has(chartInterval.slice(-1)) && lower.starts.length > 0 && timeline.length > 0) {
      periods = {
        chart: periodKeyer(timeline, chartInterval, context.exchangeTimeZone, context.sessionStart),
        lower: periodKeyer(lower.starts.map((time) => ({ time })), chartInterval, context.exchangeTimeZone, context.sessionStart),
      };
    }
  };

  /** The lower bars up to `last` run, each closed; a failure is thrown, and its bar runs again on the next call. */
  const runTo = (last: number) => {
    while (done <= last) {
      const b = lower.bars[done];
      run.run({ open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume ?? 0 }, b.time, true);
      run.keep();
      done++;
    }
  };

  return (bar) => {
    const start = msOf(bar.time);
    learn();
    const { starts } = lower;
    let first: number;
    let end: number;
    if (periods) {
      // A day's bar is dated: its period, on the exchange's clock, may start before its time does.
      const periodOf = periods.lower;
      const key = periods.chart(bar.time);
      first = firstFrom(starts.length, (i) => periodOf(starts[i]), key);
      end = first;
      while (end < starts.length && periodOf(starts[end]) === key) end++;
    } else {
      first = firstFrom(starts.length, (i) => starts[i], start);
      end = first;
      // Till the chart's length is known (one bar, no interval), a bar holds what starts from it on.
      const until = Number.isFinite(length) ? start + length : Number.POSITIVE_INFINITY;
      while (end < starts.length && starts[end] < until) end++;
    }
    if (end === first) return [];
    runTo(end - 1);
    return run.results.slice(first, end);
  };
}
