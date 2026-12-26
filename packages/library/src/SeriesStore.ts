import type { DataSeries, OHLCBar } from '@tradecanvas/commons';
import { normalizeBarTime } from '@tradecanvas/commons';
import { DataManager, isValidBar, lastIndexOfTime, sameBar, sanitizeBar, timeInUnitOf, withTimeOf } from './DataManager.js';

/** Which bar times the chart shows, for bars like these; null: all of them. */
export type HoursFilter = (bars: readonly { time: number }[]) => ((time: number) => boolean) | null;

/** What a write did with a bar. */
export interface SeriesWrite {
  /**
   * Where the bar went: kept aside during a replay, into the whole series
   * only (outside the hours shown), onto the bars shown, or nowhere (older
   * than the last).
   */
  readonly to: 'aside' | 'hidden' | 'shown' | 'none';
  /** The number of bars shown before it went on, after any filtering it set off. */
  readonly before: number;
  /** Whether the bars shown were filtered again first: any copy of them is stale. */
  readonly refiltered: boolean;
}

/** What a correction did with a bar (`replace`). */
export interface SeriesCorrection {
  /**
   * Where the bar was: in the live series kept aside during a replay, in the
   * whole series only (outside the hours shown), among the bars shown, or
   * nowhere (no loaded bar has its time, or the chart can't take it).
   */
  readonly to: 'aside' | 'hidden' | 'shown' | 'none';
  /** Its index among the bars shown; -1 when it isn't one of them. */
  readonly index: number;
  /** Whether its values changed: false for the bar loaded sent again, after the repairs every write makes. */
  readonly changed: boolean;
}

const NOWHERE: SeriesCorrection = { to: 'none', index: -1, changed: false };

/** What a batch of new bars did: how many the chart shows, from how many before. */
export interface SeriesBatch {
  /** Bars that went onto the bars shown (none during a replay). */
  readonly shown: number;
  /** The number of bars shown before them, after any filtering they set off. */
  readonly before: number;
  readonly refiltered: boolean;
  /** Whether they were kept aside, a replay running. */
  readonly aside: boolean;
  /** The last of them taken anywhere (shown, hidden or aside), or null when each was older than the one before. */
  readonly last: OHLCBar | null;
}

/** What a page of older bars did: the bars it added to those shown, and all it took, hidden ones too. */
export interface SeriesPage {
  readonly added: number;
  readonly taken: number;
}

/**
 * How the live series changed during a replay, other than at its end: a
 * new one (`series`: `load`, a disjoint reconnect), a continuous reconnect
 * snapshot (`reconnect`), older bars in front (`older`, with how many it
 * took), the hours shown (`hours`), or a bar corrected (`bar`, at its time).
 * A replay follows each by time.
 */
export type LiveChange =
  | { readonly kind: 'series' }
  | { readonly kind: 'reconnect' }
  | { readonly kind: 'older'; readonly taken: number }
  | { readonly kind: 'hours' }
  | { readonly kind: 'bar'; readonly time: number };

/** A bar onto a series by its time: the last one again, a new one after it, or an older one. */
export function barPlacement(series: readonly OHLCBar[], bar: OHLCBar): 'append' | 'update' | 'stale' {
  const last = series[series.length - 1];
  if (!last) return 'append';
  // Live bars are recent, so each time's own size tells its unit (a stream
  // in ms may feed a series in seconds).
  const at = normalizeBarTime(bar.time);
  const lastAt = normalizeBarTime(last.time);
  return at > lastAt ? 'append' : at === lastAt ? 'update' : 'stale';
}

/** A bar onto `series` by its time: the last bar again, a new one after it, or none when it is older. Whether it went on. */
function placeOn(series: Pick<DataManager, 'getData' | 'appendBar' | 'updateLastBar'>, bar: OHLCBar): boolean {
  const how = barPlacement(series.getData(), bar);
  if (how === 'append') series.appendBar(bar);
  else if (how === 'update') series.updateLastBar(bar);
  return how !== 'stale';
}

/** Whether a bar's time and prices are all numbers. */
export function isWholeBar(b: OHLCBar): boolean {
  return [b.time, b.open, b.high, b.low, b.close].every(Number.isFinite);
}

/**
 * The chart's bars, and every way they change. It holds the bars the chart
 * shows; while the hours outside the symbol's regular ones are hidden, the
 * whole series beside them; and during a replay the live series, which every
 * live write goes to until the replay ends. Writes that take a bar say what
 * they did with it, for the chart to follow.
 */
export class SeriesStore {
  private readonly shown = new DataManager();
  /** Every bar, while some are hidden; null while all are shown. */
  private whole: OHLCBar[] | null = null;
  /** The live series during a replay, which the bars shown no longer follow. */
  private aside: DataManager | null = null;
  /** Bumped by every bar shown replaced in place (`replace`): what keeps a copy of the bars by their array writes them again. */
  private shownRevision = 0;

  /**
   * `onLiveChange` hears every change to the live series during a replay
   * other than at its end, whoever wrote it, so the replay can follow.
   */
  constructor(
    private readonly hoursFilter: HoursFilter,
    private readonly onLiveChange: (change: LiveChange) => void = () => {},
  ) {}

  /** How many bars the last `load` could not take: bars that are no bar (a price that is not a number…). */
  leftOut(): number {
    return (this.aside ?? this.shown).leftOut();
  }

  /** The bars the chart shows. */
  bars(): DataSeries {
    return this.shown.getData();
  }

  length(): number {
    return this.shown.getLength();
  }

  /**
   * Moves when a bar shown was replaced in place, the array the same: a copy
   * kept by the array and a few bars it samples (the GPU's) is stale.
   */
  revision(): number {
    return this.shownRevision;
  }

  /** Moves on every write to the bars shown: see `DataManager.version`. */
  version(): number {
    return this.shown.version();
  }

  /** The live series: kept aside during a replay, else every bar, hidden ones too. */
  liveBars(): DataSeries {
    return this.aside?.getData() ?? this.whole ?? this.shown.getData();
  }

  // --- A whole series ---

  /**
   * A new series: the bars shown are those of `bars` in the hours shown.
   * During a replay it is the live series kept aside.
   */
  load(bars: DataSeries): void {
    if (this.aside) {
      this.aside.setData(bars);
      this.onLiveChange({ kind: 'series' });
      return;
    }
    this.shown.setData(this.regularOnly(bars));
  }

  /**
   * Older bars in front of the series held: those before its first, once
   * each. Returns how many the chart shows (`added`) and how many it took,
   * hidden ones too (`taken`).
   */
  prepend(bars: readonly OHLCBar[]): SeriesPage {
    if (this.aside) {
      const taken = this.aside.prependBars(bars);
      if (taken > 0) this.onLiveChange({ kind: 'older', taken });
      return { added: 0, taken };
    }
    let taken: number | null = null;
    let onShown: readonly OHLCBar[] = bars;
    if (this.whole) {
      const first = this.whole[0]?.time;
      const seen = new Set<number>();
      const older = bars
        .filter(isWholeBar)
        .map((b) => this.inSeriesUnit(b))
        .filter((b) => (first === undefined || b.time < first) && !seen.has(b.time) && seen.add(b.time))
        .sort((a, b) => a.time - b.time);
      this.whole = [...older, ...this.whole];
      const keep = this.hoursFilter(this.whole);
      taken = older.length;
      onShown = keep ? older.filter((b) => keep(b.time)) : older;
    }
    const added = this.shown.prependBars(onShown);
    return { added, taken: taken ?? added };
  }

  /**
   * A stream's snapshot for the series held (a reconnect): the older bars
   * paged in before it are kept. False when it doesn't reach back over them
   * (after a longer outage it starts later, and joining them would hide a
   * gap): load it instead.
   */
  mergeSnapshot(bars: DataSeries): boolean {
    if (this.aside) {
      // During a replay the live series kept aside takes it, merged the same way.
      const before = this.aside.getData();
      const merged = mergedSnapshot(before, bars);
      this.aside.setData(merged ?? bars);
      // Same-start or overlapping reconnects stay on the same series; a disjoint
      // snapshot after a long outage is treated as a new series.
      const continuous = merged !== null || (before.length > 0 && bars.length > 0 && bars[0].time <= before[before.length - 1].time);
      this.onLiveChange({ kind: continuous ? 'reconnect' : 'series' });
      return true;
    }
    const merged = mergedSnapshot(this.whole ?? this.shown.getData(), bars);
    if (!merged) return false;
    this.shown.setData(this.regularOnly(merged));
    return true;
  }

  /** The bars shown again after the extended hours or the symbol's hours changed: whether they did. */
  refilter(): boolean {
    if (this.aside) {
      // The replay filters the live series again itself; its end brings the series back through the filter.
      this.onLiveChange({ kind: 'hours' });
      return false;
    }
    const all = this.whole ?? this.shown.getData().slice();
    if (!this.whole && !this.hoursFilter(all)) return false; // nothing hidden before or now
    this.shown.setData(this.regularOnly(all));
    return true;
  }

  // --- Live bars ---

  /**
   * A new bar after the last, from the host: placed by its time, as a
   * stream's bar is. One at the last bar's time is that bar again; an older
   * one goes nowhere, where it would have broken the series' order.
   */
  append(given: OHLCBar): SeriesWrite {
    return this.placeBar(given);
  }

  /**
   * New bars after the last, from the host: the ones shown and what the
   * first write set off. Each is placed by its time, as `append` places one.
   */
  appendMany(bars: readonly OHLCBar[]): SeriesBatch {
    if (this.aside) {
      let taken: OHLCBar | null = null;
      for (const bar of bars) if (placeOn(this.aside, bar)) taken = bar;
      return { shown: 0, before: this.shown.getLength(), refiltered: false, aside: true, last: taken };
    }
    let refiltered = false;
    const series = this.whole ?? this.shown.getData();
    let last: OHLCBar | undefined = series[series.length - 1];
    let taken: OHLCBar | null = null;
    const onShown: OHLCBar[] = [];
    for (const given of bars) {
      const bar = this.inSeriesUnit(given);
      const how = barPlacement(last ? [last] : [], bar);
      if (how === 'stale') continue;
      last = taken = bar;
      refiltered = this.startWholeSeries(bar, how) || refiltered;
      if (this.take(bar, how)) onShown.push(bar);
    }
    const before = this.shown.getLength();
    for (const bar of onShown) placeOn(this.shown, bar);
    return { shown: onShown.length, before, refiltered, aside: false, last: taken };
  }

  /**
   * The forming bar again, from the host, placed by its time: one after
   * the last is a new bar, an older one goes nowhere.
   */
  updateLast(given: OHLCBar): SeriesWrite {
    return this.placeBar(given);
  }

  /** A trade into the forming bar. One outside the hours shown moves no bar. */
  mergeTick(tick: { price: number; volume?: number; time: number; side?: 'buy' | 'sell' }): SeriesWrite {
    if (this.aside) {
      this.aside.updateLastBarFromTick(tick);
      return this.wrote('aside', false);
    }
    const keep = this.whole ? this.hoursFilter(this.whole) : null;
    if (keep && this.whole && !keep(timeInUnitOf(this.whole, tick.time))) return this.wrote('hidden', false);
    const before = this.shown.getLength();
    this.shown.updateLastBarFromTick(tick);
    // While extended hours are hidden, the whole series keeps the same bar.
    const whole = this.whole;
    const merged = this.shown.getData()[this.shown.getLength() - 1];
    if (whole && merged && whole.length > 0 && whole[whole.length - 1].time === merged.time) whole[whole.length - 1] = merged;
    return { to: 'shown', before, refiltered: false };
  }

  /**
   * A bar from a stream or the host, placed by its time: the last bar
   * again, a new one after it, or none when it is older. During a replay it
   * goes onto the live series kept aside the same way.
   */
  placeBar(given: OHLCBar): SeriesWrite {
    if (this.aside) {
      const how = barPlacement(this.aside.getData(), given);
      placeOn(this.aside, given);
      return this.wrote(how === 'stale' ? 'none' : 'aside', false);
    }
    const bar = this.inSeriesUnit(given);
    const how = barPlacement(this.whole ?? this.shown.getData(), bar);
    if (how === 'stale') return this.wrote('none', false);
    const refiltered = this.startWholeSeries(bar, how);
    if (!this.take(bar, how)) return this.wrote('hidden', refiltered);
    const before = this.shown.getLength();
    const onShown = barPlacement(this.shown.getData(), bar);
    if (onShown === 'stale') return { to: 'none', before, refiltered };
    if (onShown === 'append') this.shown.appendBar(bar);
    else this.shown.updateLastBar(bar);
    return { to: 'shown', before, refiltered };
  }

  /**
   * A loaded bar again, with new values: the bar with the same time,
   * wherever it is, repaired as every write repairs a bar. During a replay
   * it is the live series kept aside; outside the hours shown, the whole
   * series only. Nowhere when no loaded bar has its time: a bar the chart
   * left out (it couldn't take it) isn't loaded either. Bar times don't
   * change, so the hours shown need no filtering again.
   */
  replace(given: OHLCBar): SeriesCorrection {
    if (this.aside) {
      const { index, changed } = this.aside.replaceBar(given);
      if (index < 0) return NOWHERE;
      if (changed) this.onLiveChange({ kind: 'bar', time: this.aside.getData()[index].time });
      return { to: 'aside', index: -1, changed };
    }
    if (!isValidBar(given)) return NOWHERE;
    const bar = this.inSeriesUnit(given);
    const whole = this.whole;
    const at = whole ? lastIndexOfTime(whole, bar.time) : -1;
    if (whole) {
      if (at < 0 || !isValidBar(whole[at])) return NOWHERE;
      const keep = this.hoursFilter(whole);
      if (keep && !keep(bar.time)) return this.replaceHidden(whole, at, bar);
    }
    const { index, changed } = this.shown.replaceBar(bar);
    if (index < 0) return NOWHERE;
    if (changed) {
      // The whole series holds the same bar as the one shown, as a tick leaves it.
      if (whole) whole[at] = this.shown.getData()[index];
      this.shownRevision++;
    }
    return { to: 'shown', index, changed };
  }

  // --- A replay ---

  /** A replay begins: the live series is kept aside, and the bars shown are the replay's. */
  beginReplay(): void {
    if (this.aside) return;
    this.aside = new DataManager();
    this.aside.setData(this.whole ?? this.shown.getData());
  }

  /** The replay ends: the live series kept aside, to load again; null without a replay. */
  endReplay(): DataSeries | null {
    const aside = this.aside;
    this.aside = null;
    return aside ? aside.getData() : null;
  }

  /** The bars of `all` the chart would show in the hours shown (no state kept). */
  inHoursShown(all: DataSeries): OHLCBar[] {
    const keep = this.hoursFilter(all);
    return keep ? all.filter((b) => keep(b.time)) : all.slice();
  }

  /** The replay's bars as far as it has come. */
  showReplayed(bars: DataSeries): void {
    this.shown.setData(bars);
  }

  /** The replay steps on: a bar after the last. */
  appendReplayed(bar: OHLCBar): void {
    this.shown.appendBar(bar);
  }

  /** The replay's forming bar again. */
  updateReplayed(bar: OHLCBar): void {
    this.shown.updateLastBar(bar);
  }

  // --- Hidden hours ---

  /**
   * A bar in the unit of the series held (the whole one while some bars are
   * hidden), so the whole series never mixes seconds and milliseconds.
   */
  private inSeriesUnit(bar: OHLCBar): OHLCBar {
    return withTimeOf(this.whole ?? this.shown.getData(), bar);
  }

  /** A bar outside the hours shown, corrected in the whole series only: it shows with the hours. */
  private replaceHidden(whole: OHLCBar[], at: number, bar: OHLCBar): SeriesCorrection {
    const repaired = sanitizeBar(bar);
    const changed = !sameBar(whole[at], repaired);
    if (changed) whole[at] = repaired;
    return { to: 'hidden', index: -1, changed };
  }

  private wrote(to: SeriesWrite['to'], refiltered: boolean): SeriesWrite {
    return { to, before: this.shown.getLength(), refiltered };
  }

  /** The bars of `all` shown; while some are hidden, `all` is kept as the whole series. */
  private regularOnly(all: DataSeries): DataSeries {
    const keep = this.hoursFilter(all);
    this.whole = keep ? all.slice() : null;
    return keep ? all.filter((b) => keep(b.time)) : all;
  }

  /**
   * Hidden hours with no whole series yet (too few bars to tell the
   * interval): start one now if the bar tells it. Whether that filtered the
   * bars shown.
   */
  private startWholeSeries(bar: OHLCBar, how: 'append' | 'update'): boolean {
    if (this.whole) return false;
    const data = this.shown.getData();
    // The interval is told by the last bars: no need to copy the rest.
    const tail = data.slice(-12);
    const all = how === 'append' || tail.length === 0 ? [...tail, bar] : [...tail.slice(0, -1), bar];
    if (!this.hoursFilter(all)) return false;
    this.whole = data.slice();
    const keep = this.hoursFilter(this.whole.length > 1 ? this.whole : all);
    if (!keep || !data.some((b) => !keep(b.time))) return false;
    this.shown.setData(data.filter((b) => keep(b.time)));
    return true;
  }

  /** A new or updated bar into the whole series (while one is kept): whether the chart shows it. */
  private take(bar: OHLCBar, how: 'append' | 'update'): boolean {
    const whole = this.whole;
    if (!whole) return true;
    if (how === 'append' || whole.length === 0) whole.push(bar);
    else whole[whole.length - 1] = bar;
    const keep = this.hoursFilter(whole);
    return !keep || keep(bar.time);
  }
}

/**
 * A reconnect's snapshot onto `data`: the bars before its first kept, the
 * rest its own. Null when it doesn't reach back over them (after a longer
 * outage it starts later, and joining them would hide a gap).
 */
function mergedSnapshot(data: DataSeries, bars: DataSeries): DataSeries | null {
  const first = bars[0]?.time;
  let keep = 0;
  while (first !== undefined && keep < data.length && data[keep].time < first) keep++;
  if (keep === 0 || keep === data.length) return null;
  return data.slice(0, keep).concat(bars);
}
