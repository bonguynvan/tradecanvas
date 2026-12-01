import type { OHLCBar, TimeFrame } from '@tradecanvas/commons';
import { timeframeToMs } from '@tradecanvas/commons';
import { periodKeyer } from '@tradecanvas/core';
import { defineScript, type ScriptBar, type ScriptPrices } from './defineScript.js';
import { ScriptLimitError, type ScriptLimits } from './limits.js';
import { ScriptRun } from './ScriptRun.js';
import type { ScriptArray, ScriptSeries, Var } from './state.js';

/** What a higher interval's setup is given: its own bars' prices and state. */
export interface SecuritySetupApi {
  /** The higher interval's bars, read back from the one being run. Their time is their first chart bar's. */
  readonly prices: ScriptPrices;
  readonly state: {
    var<T>(init: T): Var<T>;
    array(): ScriptArray;
    series(): ScriptSeries;
  };
}

/** Run once, before the first bar of the higher interval: makes its sums, returns its value a bar. */
export type SecuritySetup<T = number> = (api: SecuritySetupApi) => (bar: ScriptBar) => T;

export interface SecurityOptions {
  /**
   * Also the bar of the higher interval still forming, as it was at each
   * bar: its bars so far. It changes on the chart's bars as they come, as
   * the forming bar does (it repaints). Unset: only bars that closed.
   */
  live?: boolean;
  /**
   * Also on the chart's bar that closes the bar of the higher interval, once
   * that bar has closed: the hour's value at 11:55 on five-minute bars, not
   * from 12:00. A bar closes the higher interval's when the next would be
   * past its end; a session that ends before it does not say so.
   */
  atClose?: boolean;
}

/** Where the chart's bars are read and the higher interval is cut. */
export interface SecurityContext {
  /** The bars loaded, for the keyer to read their clock (seconds or ms, daily) and their spacing. */
  timeline(): readonly { time: number }[];
  /** The chart's bar `index` as it now is (the bar before, closed, when a new one comes). */
  barAt(index: number): ScriptBar;
  /** The exchange's zone and the trading day's start, for days and longer. */
  exchangeTimeZone?: string;
  sessionStart?: number;
  /** The script's limits, which the higher interval's run keeps to as well (its loops and lists; the time is the script's). */
  limits?: ScriptLimits;
  /** Told of a limit the higher interval went past, so the script stops even if it catches the error. */
  onLimit?(error: ScriptLimitError): void;
}

interface Bucket {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** Times under this are seconds since the epoch, not ms (one in 1973 is past it in ms). */
const SECONDS_BELOW = 1e11;

const merged = (before: Bucket | null, bar: ScriptBar): Bucket =>
  before
    ? { open: before.open, high: Math.max(before.high, bar.high), low: Math.min(before.low, bar.low), close: bar.close, volume: before.volume + bar.volume }
    : { open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: bar.volume };

const same = (a: Bucket | null, b: Bucket): boolean =>
  !!a && a.open === b.open && a.high === b.high && a.low === b.low && a.close === b.close && a.volume === b.volume;

/** The chart's bar spacing in the bars' own unit, the smallest between them; NaN with fewer than two. */
function spacingOf(timeline: readonly { time: number }[]): number {
  let least = Infinity;
  for (let i = 1; i < timeline.length; i++) least = Math.min(least, timeline[i].time - timeline[i - 1].time);
  return Number.isFinite(least) && least > 0 ? least : Number.NaN;
}

const inSeconds = (timeline: readonly { time: number }[]): boolean => timeline[timeline.length - 1].time < SECONDS_BELOW;

/**
 * A value of a higher interval of the same symbol, a chart bar at a time:
 * the higher interval's bars are made of the chart's own (as a resample
 * cuts them), and `setup`'s sums run over them in a run of their own, the
 * forming bar run again as a tick is. Each chart bar reads, by default, the
 * value of the last bar of the higher interval that closed before its own
 * (it never changes after; `atClose`: or with it); with `live`, the forming bar's as it was then.
 * Neither reads a bar after the chart's own. Called on every bar, as a `ta`
 * sum is.
 */
export function securityOf<T = number>(
  context: SecurityContext,
  interval: TimeFrame,
  setup: SecuritySetup<T>,
  options: SecurityOptions = {},
): (bar: ScriptBar) => T | number {
  const span = typeof interval === 'string' ? timeframeToMs(interval) : Number.NaN;
  if (!Number.isFinite(span)) {
    throw new Error(`request.security: '${String(interval)}' is no interval it can read: a count and a unit, as '15m', '1h', '4h', '1d', '1w', '1M' (case matters)`);
  }
  const results: T[] = [];
  /** Whether the chart bar the higher bar is run for is the live one: the higher bar is live only then. */
  let chartLive = false;
  const sub = new ScriptRun(defineScript({
    id: `security:${interval}`,
    name: interval,
    setup(api) {
      const onBar = setup({ prices: api.prices, state: api.state });
      return (bar) => {
        // The higher bar that closes as a new one opens is closed, whatever the chart's bar is.
        results[bar.index] = onBar(bar.live && !chartLive ? { ...bar, live: false } : bar);
      };
    },
  }), {}, context.limits ? { limits: { loopSteps: context.limits.loopSteps, arraySize: context.limits.arraySize } } : {});
  let keyOf: ((time: number) => number) | null = null;
  let spacing = Number.NaN;
  let lastIndex = -1;
  let key = Number.NaN;
  /** The forming bucket's time: its first chart bar's, in the chart's unit. */
  let time = Number.NaN;
  /** The forming bar of the higher interval before the chart's last bar, and with it as last run. */
  let before: Bucket | null = null;
  let now: Bucket | null = null;
  /** The higher bars kept: one the nested run has past these was added by a call that then threw. */
  let buckets = 0;

  const run = (bucket: Bucket, at: number, fresh: boolean) => {
    const higher: OHLCBar = { time: at, ...bucket };
    if (sub.length === 0) sub.load([higher]);
    else if (fresh && sub.length === buckets) sub.next(higher);
    // Not fresh, or added already by the call that threw: the bar again, as a tick.
    else sub.tick(higher);
    const error = sub.errors[0];
    if (!error) return;
    const message = `request.security('${interval}'), on its bar ${error.bar}: ${error.message}`;
    if (!error.limit) throw new Error(message);
    const breach = new ScriptLimitError(error.limit, message);
    context.onLimit?.(breach);
    throw breach;
  };

  /** The keyer, made at the first bar, once the chart's spacing says the interval is higher. */
  const keyer = () => {
    if (keyOf) return keyOf;
    const timeline = context.timeline();
    spacing = spacingOf(timeline);
    const apart = inSeconds(timeline) ? spacing * 1000 : spacing;
    if (span < apart) throw new Error(`request.security('${interval}') reads a higher interval than the chart's bars: they are ${apart / 60_000} minutes apart`);
    keyOf = periodKeyer(timeline, interval, context.exchangeTimeZone, context.sessionStart);
    return keyOf;
  };

  return (bar) => {
    const keyOfTime = keyer();
    chartLive = bar.live;
    if (bar.index === lastIndex) {
      // The live bar again (a tick): the forming bar rebuilt from what came before it.
      if (keyOfTime(bar.time) !== key) throw new Error(`request.security('${interval}'): the live bar's time moved to another period; load the bars again`);
      const bucket = merged(before, bar);
      run(bucket, time, false);
      now = bucket;
    } else if (bar.index === lastIndex + 1) {
      if (lastIndex >= 0) {
        // The bar before as it closed: a tick that skipped this call, or threw before it, left `now` behind.
        const closed = merged(before, context.barAt(lastIndex));
        chartLive = false;
        if (!same(now, closed)) run(closed, time, false);
        chartLive = bar.live;
        now = closed;
      }
      const barKey = keyOfTime(bar.time);
      const fresh = barKey !== key || now === null;
      const nextBefore = fresh ? null : now;
      const bucket = merged(nextBefore, bar);
      const at = fresh ? bar.time : time;
      run(bucket, at, fresh);
      // Kept once it ran: a bar that throws is met again as the same bar, not merged into itself.
      key = barKey;
      time = at;
      before = nextBefore;
      now = bucket;
      lastIndex = bar.index;
      buckets = sub.length;
    } else {
      throw new Error(`request.security('${interval}') is called on every bar: it was not on bar ${lastIndex + 1}`);
    }
    const forming = sub.length - 1;
    // Closed, with no bar of its period to come: what it formed is closed with it.
    const closes = options.atClose === true && !bar.live && keyOfTime(bar.time + spacing) !== key;
    const value = options.live || closes ? results[forming] : results[forming - 1];
    return value === undefined ? Number.NaN : value;
  };
}
