import { describe, expect, it } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { RelativeVolumeAtTimeIndicator } from '../panel/RelativeVolumeAtTime.js';
import { timeOfDay } from '../periods.js';
import { indicatorConfig } from './fixtures.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A Monday. */
const MONDAY = Date.UTC(2026, 9, 5);

const bar = (time: number, volume: number): OHLCBar => ({ time, open: 1, high: 1, low: 1, close: 1, volume });
/** A day's bars an hour apart from `start`, with these volumes; null where nothing traded. */
const day = (start: number, volumes: (number | null)[]): OHLCBar[] => volumes.flatMap((v, k) => (v === null ? [] : [bar(start + k * HOUR, v)]));
const config = (params = {}, more = {}) => ({ ...indicatorConfig('rvol', params), ...more });
const rvol = (bars: OHLCBar[], params = {}, more = {}) => new RelativeVolumeAtTimeIndicator().calculate(bars, config(params, more)).series!;
const values = (series: ReturnType<typeof rvol>) => series.map((p) => p?.value ?? null);

/** Four days of 10:00 to 12:00: the first is only there to be left out. */
const DAYS = [
  ...day(MONDAY + 10 * HOUR, [900, 900, 900]),
  ...day(MONDAY + DAY + 10 * HOUR, [100, 50, 50]),
  ...day(MONDAY + 2 * DAY + 10 * HOUR, [300, 150, 50]),
  ...day(MONDAY + 3 * DAY + 10 * HOUR, [400, 100, 200]),
];

describe('Relative Volume by Time of Day', () => {
  it('weighs the day so far against the days before by the same time', () => {
    const out = values(rvol(DAYS));

    // Nothing to compare with on the first day, which may be part of one, and the second.
    expect(out.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(out.slice(6, 9)).toEqual([300 / 100, 450 / 150, 500 / 200]);
    expect(out.slice(9)).toEqual([400 / 200, 500 / 300, 700 / 350]);
  });

  it('weighs each bar against those of its own time when it is not cumulative', () => {
    expect(values(rvol(DAYS, { mode: 0 })).slice(9)).toEqual([400 / 200, 100 / 100, 200 / 50]);
  });

  it('keeps to the last days asked for', () => {
    expect(values(rvol(DAYS, { days: 1 })).slice(9)).toEqual([400 / 300, 500 / 450, 700 / 500]);
  });

  it('counts a day with nothing traded by then, or at that time, as none', () => {
    const late = [
      ...day(MONDAY + 10 * HOUR, [1, 1, 1]),
      ...day(MONDAY + DAY + 10 * HOUR, [null, 80, 20]),
      ...day(MONDAY + 2 * DAY + 10 * HOUR, [60, null, 40]),
      ...day(MONDAY + 3 * DAY + 10 * HOUR, [30, 30, 30]),
    ];

    // By 10:00 (0 + 60) / 2, by 11:00 (80 + 60) / 2, by 12:00 (100 + 100) / 2.
    expect(values(rvol(late)).slice(7)).toEqual([30 / 30, 60 / 70, 90 / 100]);
    expect(values(rvol(late, { mode: 0 })).slice(7)).toEqual([30 / 30, 30 / 40, 30 / 30]);
  });

  it('says whether a bar is busier than usual', () => {
    const series = rvol([...DAYS, ...day(MONDAY + 4 * DAY + 10 * HOUR, [10])]);

    expect(series[9]!.busy).toBe(1);
    expect(series[12]!.busy).toBe(0);
  });

  it('keeps to the clock of the exchange across a change of the clocks', () => {
    // 09:30 in New York is 13:30 UTC on Friday 30 October 2026 and 14:30 on Monday 2 November.
    const friday = Date.UTC(2026, 9, 30, 13) + HOUR / 2;
    const monday = Date.UTC(2026, 10, 2, 14) + HOUR / 2;
    const bars = [...day(friday - DAY, [5, 5]), ...day(friday, [100, 100]), ...day(monday, [200, 50])];

    expect(values(rvol(bars, {}, { exchangeTimeZone: 'America/New_York' })).slice(4)).toEqual([2, 1.25]);
  });

  it('finds the bars of an hour the clocks take twice', () => {
    // New York's clocks go back at 06:00 UTC on 1 November 2026: 01:00 comes again. Half-hour bars, all alike.
    const start = Date.UTC(2026, 9, 29, 4);
    const bars = Array.from({ length: 2 * 80 }, (_, k) => bar(start + (k * HOUR) / 2, 100));

    const out = values(rvol(bars, { mode: 0 }, { exchangeTimeZone: 'America/New_York' }));

    expect(out.slice(2 * 48)).toEqual(new Array(2 * 32).fill(1));
  });

  it('starts its day where the trading day does', () => {
    // A day from 17:00: what trades in the evening is of the day after.
    const evening = (d: number) => MONDAY + d * DAY + 22 * HOUR;
    const bars = [0, 1, 2, 3].flatMap((d) => day(evening(d), [10 * (d + 1), 10, 10, 10]));

    const out = values(rvol(bars, { days: 1 }, { sessionStart: 17 * 60 }));

    expect(out.slice(12)).toEqual([40 / 30, 50 / 40, 60 / 50, 70 / 60]);
  });

  it('reads bars of a day against the days before them, the first one too', () => {
    const daily = [100, 200, 300, 400].map((v, d) => bar(MONDAY + d * DAY, v));

    expect(values(rvol(daily, { days: 2 }))).toEqual([null, 2, 2, 400 / 250]);
  });

  it('gives on a tick what all the bars give, reading the last ones alone', () => {
    const plugin = new RelativeVolumeAtTimeIndicator();
    const all = Array.from({ length: 12 }, (_, d) => day(MONDAY + d * DAY + 2 * HOUR, Array.from({ length: 20 }, (_, k) => 10 + ((d * 7 + k * 13) % 50)))).flat();
    for (const params of [{}, { mode: 0 }, { days: 3 }]) {
      const out = plugin.calculate(all.slice(0, 100), config(params));
      for (let n = 101; n <= all.length; n++) {
        // The new bar as it comes, with little traded yet, then as it closes.
        const forming = [...all.slice(0, n - 1), { ...all[n - 1], volume: 1 }];
        expect(plugin.update(forming, config(params), out, n - 1)).toBe(out);
        expect(plugin.update(all.slice(0, n), config(params), out, n - 1)).toBe(out);
      }
      expect(out.series).toEqual(plugin.calculate(all, config(params)).series);
    }
  });
});

describe('timeOfDay', () => {
  it('reads seconds as it reads milliseconds, and a zone the browser does not know as UTC', () => {
    const at = MONDAY + 10 * HOUR;

    expect(timeOfDay([bar(at, 1)])(at)).toBe(10 * HOUR);
    expect(timeOfDay([bar(at / 1000, 1)])(at / 1000)).toBe(10 * HOUR);
    expect(timeOfDay([bar(at, 1)], 'Nowhere/None')(at)).toBe(10 * HOUR);
  });
});
