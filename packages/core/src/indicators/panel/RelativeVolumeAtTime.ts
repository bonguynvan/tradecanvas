import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { barsAreDaily } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { periodKeyer, periodsAreSettled, timeOfDay, type PeriodKeyer } from '../periods.js';

/** A day gone by: its bars, `from` up to `end`, those before `next` counted as the day now on reaches their time. */
interface PastDay {
  from: number;
  end: number;
  next: number;
  /** The volume of the bars counted. */
  sum: number;
}

/** The day the bars are in (none before the first), where it began, its volume so far, and the days before it. */
interface Days {
  day: number | null;
  from: number;
  sum: number;
  past: PastDay[];
}

interface Settings {
  days: number;
  cumulative: boolean;
  /** Bars of a day or more: each is a day whole. */
  daily: boolean;
  dayOf: PeriodKeyer;
  timeOf: (time: number) => number;
}

/** Counts the bars of `past` up to the time of day `at`. */
function countTo(past: PastDay, data: DataSeries, at: number, timeOf: (time: number) => number): void {
  while (past.next < past.end && timeOf(data[past.next].time) <= at) past.sum += data[past.next++].volume;
}

/** The volume of the bar of `past` at the time of day `at`, once counted to it; 0 where nothing traded. */
function volumeAt(past: PastDay, data: DataSeries, at: number, timeOf: (time: number) => number): number {
  let k = past.next - 1;
  // Further back only in the hour the clocks take twice, when the time of day goes back.
  while (k >= past.from && timeOf(data[k].time) > at) k--;
  return k >= past.from && timeOf(data[k].time) === at ? data[k].volume : 0;
}

/**
 * Relative volume by time of day: what has traded so far today against what
 * had traded by the same time, on average, over the last `days` days. 2 is
 * twice as busy as usual for the hour, which a plain average of volume can't
 * say: every open is busy and every lunch is quiet. `mode: 0` compares each
 * bar with the bars of the same time alone.
 *
 * Days are the exchange's (`config.exchangeTimeZone`, `config.sessionStart`).
 * The first day loaded may begin part way, so it is not compared with;
 * before there are `days` others, those there are make the average. On bars
 * of a day or more it is each bar's volume against the average of the last
 * `days`.
 */
export class RelativeVolumeAtTimeIndicator extends RunningIndicator<Days, Settings> {
  descriptor: IndicatorDescriptor = {
    readsExchangeTimeZone: true,
    id: 'rvol',
    name: 'Relative Volume by Time of Day',
    placement: 'panel',
    defaultConfig: { days: 10, mode: 1 },
    inputs: { days: { kind: 'int', min: 1 }, mode: { kind: 'int', min: 0, max: 1, label: 'Cumulative' } },
    shortName: 'RVOL',
    plots: [{ key: 'value', title: 'RVOL', color: 0, kind: 'histogram', tone: { field: 'busy' }, downColor: 1 }],
    scale: { zero: true },
    levels: [1],
  };

  protected settings(config: IndicatorConfig, data: DataSeries): Settings {
    const daily = barsAreDaily(data) === true;
    return {
      days: getIntParam(config, 'days', 10, 1),
      cumulative: getIntParam(config, 'mode', 1, 0) >= 1,
      daily,
      dayOf: periodKeyer(data, 'session', config.exchangeTimeZone, config.sessionStart),
      timeOf: daily ? () => 0 : timeOfDay(data, config.exchangeTimeZone, config.sessionStart),
    };
  }

  protected begin(): Days {
    return { day: null, from: 0, sum: 0, past: [] };
  }

  protected step(state: Days, data: DataSeries, i: number, settings: Settings): IndicatorValue | null {
    const bar = data[i];
    const day = settings.dayOf(bar.time);
    if (day !== state.day) this.startDay(state, day, i, settings);
    state.sum += bar.volume;
    const at = settings.timeOf(bar.time);
    let usual = 0;
    for (const past of state.past) {
      countTo(past, data, at, settings.timeOf);
      usual += settings.cumulative ? past.sum : volumeAt(past, data, at, settings.timeOf);
    }
    usual /= state.past.length;
    const value = (settings.cumulative ? state.sum : bar.volume) / usual;
    return usual > 0 && Number.isFinite(value) ? { value, busy: value >= 1 ? 1 : 0 } : null;
  }

  /** The day before is one to compare with from here on, and each of those is read from its start again. */
  private startDay(state: Days, day: number, i: number, { days, daily }: Settings): void {
    const isWhole = daily || state.from > 0;
    if (state.day !== null && isWhole) state.past.push({ from: state.from, end: i, next: 0, sum: 0 });
    if (state.past.length > days) state.past.shift();
    for (const past of state.past) {
      past.next = past.from;
      past.sum = 0;
    }
    state.day = day;
    state.from = i;
    state.sum = 0;
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    // As Volume Delta: what it was last computed from, for the bar that fills the spacing's bars may be the one that changes it.
    return periodsAreSettled(prev.series?.length ?? 0) ? super.update(data, config, prev, from) : null;
  }
}
