import { describe, expect, it } from 'vitest';
import type { OHLCBar, TimeFrame } from '@tradecanvas/commons';
import { intervalReadKey } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ScriptRun, ta, type LowerOptions } from '../index.js';

const MINUTE = 60_000;
const T0 = Date.UTC(2026, 0, 5);
const bar = (time: number, close: number, volume: number): OHLCBar => ({ time, open: close, high: close + 1, low: close - 1, close, volume });
/** Ten five-minute bars, and the fifty minutes inside them: minute `i` has volume `i`. */
const CHART = Array.from({ length: 10 }, (_, i) => bar(T0 + i * 5 * MINUTE, 100 + i, 1));
const MINUTES = Array.from({ length: 50 }, (_, i) => bar(T0 + i * MINUTE, 100 + i, i));

/** Plots how many lower bars each bar holds and the largest of their values. */
const reading = (interval: TimeFrame, options: LowerOptions = {}, sum = false) => defineScript({
  id: 'lower',
  name: 'Lower',
  setup({ plot, request }) {
    const inside = request.lower(interval, () => {
      const avg = ta.sma(2);
      return (b) => (sum ? avg(b.close) : b.volume);
    }, options);
    const count = plot('Count');
    const most = plot('Most');
    return (b) => {
      const values = inside(b);
      count.set(values.length);
      most.set(values.length > 0 ? Math.max(...values) : Number.NaN);
    };
  },
});

const run = (script: ReturnType<typeof reading>, given: Record<string, readonly OHLCBar[]>, interval: TimeFrame = '5m', bars = CHART) => {
  const r = new ScriptRun(script, {}, { interval, intervalSeries: given });
  r.load(bars);
  return r;
};
const plotted = (r: ScriptRun, i: number) => Array.from(r.output.plots[i].values);
const own = (bars: readonly OHLCBar[]) => ({ [intervalReadKey('1m')]: bars });

describe('request.lower', () => {
  it('says the bars at other intervals it reads, from its setup', () => {
    expect(new ScriptRun(reading('1m')).intervals).toEqual([{ interval: '1m' }]);
    expect(new ScriptRun(reading('1m', { symbol: ' ETH ' })).intervals).toEqual([{ interval: '1m', symbol: 'ETH' }]);
  });

  it('gives each bar the values of the lower bars inside it, in time order', () => {
    const r = run(reading('1m'), own(MINUTES));
    expect(plotted(r, 0)).toEqual(Array(10).fill(5));
    expect(plotted(r, 1)).toEqual([4, 9, 14, 19, 24, 29, 34, 39, 44, 49]);
  });

  it('runs its sums over the lower bars one after another, across the chart’s bars', () => {
    const r = run(reading('1m', {}, true), own(MINUTES));
    // The SMA 2 of the minutes' closes: the last minute of bar 1 is minute 9.
    expect(plotted(r, 1)[1]).toBe((MINUTES[8].close + MINUTES[9].close) / 2);
  });

  it('gives a bar with no lower bars inside it none, and every bar none while there are none', () => {
    const gapped = MINUTES.filter((_, i) => i < 10 || i >= 15);
    expect(plotted(run(reading('1m'), own(gapped)), 0)).toEqual([5, 5, 0, 5, 5, 5, 5, 5, 5, 5]);
    expect(plotted(run(reading('1m'), {}), 0)).toEqual(Array(10).fill(0));
  });

  it("reads another symbol's bars apart from the chart's own", () => {
    const r = run(reading('1m', { symbol: 'ETH' }), { [intervalReadKey('1m', 'ETH')]: MINUTES.slice(0, 5) });
    expect(plotted(r, 0)).toEqual([5, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('cuts days and longer by the chart’s periods', () => {
    const DAY = 24 * 60 * MINUTE;
    const days = Array.from({ length: 3 }, (_, i) => bar(T0 + i * DAY, 100, 1));
    const hours = Array.from({ length: 72 }, (_, i) => bar(T0 + i * 60 * MINUTE, 100, i));
    const r = run(reading('1h'), { [intervalReadKey('1h')]: hours }, '1d', days);
    expect(plotted(r, 0)).toEqual([24, 24, 24]);
    expect(plotted(r, 1)).toEqual([23, 47, 71]);
  });

  it("cuts a dated day's bar on the exchange's clock, its own day's lower bars in it", () => {
    const DAY = 24 * 60 * MINUTE;
    // Daily bars dated at midnight UTC; New York's sessions run 14:30 to 21:00 UTC.
    const days = Array.from({ length: 3 }, (_, i) => bar(T0 + i * DAY, 100, 1));
    const hours = days.flatMap((d, day) => Array.from({ length: 7 }, (_, h) => bar(d.time + (14 + h) * 60 * MINUTE + 30 * MINUTE, 100, day * 10 + h)));
    const r = new ScriptRun(reading('1h'), {}, { interval: '1d', exchangeTimeZone: 'America/New_York', intervalSeries: { [intervalReadKey('1h')]: hours } });
    r.load(days);
    expect(plotted(r, 0)).toEqual([7, 7, 7]);
    expect(plotted(r, 1)).toEqual([6, 16, 26]);
  });

  it('says again what the lower run threw when the live bar runs again', () => {
    const throwing = defineScript({
      id: 'throwing',
      name: 'Throwing',
      setup({ plot, request }) {
        const inside = request.lower('1m', () => (b) => {
          if (b.volume === 42) throw new Error('minute 42');
          return b.volume;
        });
        const line = plot('Count');
        return (b) => { line.set(inside(b).length); };
      },
    });
    const r = run(throwing as never, own(MINUTES), '5m', CHART.slice(0, 9));
    expect(r.errors[0]?.message).toMatch(/minute 42/);
    r.tick({ ...CHART[8], close: 1 });
    expect(r.errors[0]?.message).toMatch(/minute 42/);
  });

  it('follows the live bar as it is run again, and a new bar', () => {
    const r = run(reading('1m'), own(MINUTES), '5m', CHART.slice(0, 9));
    expect(plotted(r, 0)[8]).toBe(5);
    r.tick({ ...CHART[8], close: 1 });
    expect(plotted(r, 1)[8]).toBe(44);
    r.next(CHART[9]);
    expect(plotted(r, 1)[9]).toBe(49);
  });

  it('takes the live bar’s new lower bars as they come, without running those before again', () => {
    let runs = 0;
    const counting = defineScript({
      id: 'counting',
      name: 'Counting',
      setup({ plot, request }) {
        const inside = request.lower('1m', () => (b) => {
          runs++;
          return b.volume;
        });
        const most = plot('Most');
        return (b) => {
          const values = inside(b);
          most.set(values.length > 0 ? Math.max(...values) : Number.NaN);
        };
      },
    });
    const r = run(counting as never, own(MINUTES.slice(0, 47)));
    expect(plotted(r, 0)[9]).toBe(46);
    const before = runs;
    expect(r.followIntervals(own(MINUTES.slice(0, 49)))).toBe(true);
    r.tick(CHART[9]);
    expect(plotted(r, 0)[9]).toBe(48);
    // The two new minutes, each closing the one before it as a run's next bar does.
    expect(runs - before).toBe(4);
  });

  it('runs the lower bar still forming again with its new values, its sums from the bar before it', () => {
    const r = run(reading('1m', {}, true), own(MINUTES.slice(0, 47)));
    const forming = (close: number) => [...MINUTES.slice(0, 46), { ...MINUTES[46], close }];
    expect(r.followIntervals(own(forming(1000)))).toBe(true);
    r.tick(CHART[9]);
    expect(r.followIntervals(own(forming(2000)))).toBe(true);
    r.tick(CHART[9]);
    expect(plotted(r, 1)[9]).toBe((MINUTES[45].close + 2000) / 2);
  });

  it('cannot follow bars that changed before the last lower bar it ran, or went', () => {
    const changed = MINUTES.map((b, i) => (i === 10 ? { ...b, volume: 99 } : b));
    expect(run(reading('1m'), own(MINUTES)).followIntervals(own(changed))).toBe(false);
    expect(run(reading('1m'), own(MINUTES)).followIntervals(own(MINUTES.slice(0, 49)))).toBe(false);
    expect(run(reading('1m'), own(MINUTES)).followIntervals({})).toBe(false);
    expect(run(reading('1m'), own(MINUTES)).followIntervals(own(MINUTES))).toBe(true);
  });

  it('cannot follow bars that change or come in a chart bar before the live one', () => {
    // Bar 8 holds minutes 40 to 44; the live bar 9 none yet.
    expect(run(reading('1m'), own(MINUTES.slice(0, 44))).followIntervals(own(MINUTES.slice(0, 47)))).toBe(false);
    expect(run(reading('1m'), own(MINUTES.slice(0, 45))).followIntervals(own(MINUTES.slice(0, 47)))).toBe(true);
    // Bars given for the first time, the chart's bars run without them.
    expect(run(reading('1m'), {}).followIntervals(own(MINUTES))).toBe(false);
  });

  it('refuses an interval higher than the chart’s, and one it cannot read', () => {
    expect(run(reading('15m'), {}).errors[0]?.message).toMatch(/request\.lower\('15m'\) reads a lower interval than the chart's/);
    expect(() => new ScriptRun(reading('7x' as TimeFrame))).toThrow(/'7x' is no interval/);
  });

  it('is an indicator that names what it reads, and is computed with them', () => {
    const indicator = scriptIndicator(reading('1m'));
    const config = { id: 'lower', instanceId: 'l', params: {}, interval: '5m' };
    expect(indicator.intervalsOf?.(config)).toEqual([{ interval: '1m' }]);
    const context = { symbolSeries: () => undefined, intervalSeries: (interval: TimeFrame, symbol?: string) => (interval === '1m' && !symbol ? MINUTES : undefined) };
    const series = indicator.calculate(CHART, config, context).series ?? [];
    expect(series.map((p) => p?.p1)).toEqual([4, 9, 14, 19, 24, 29, 34, 39, 44, 49]);
    // New bars at the interval: the run starts again with them.
    const output = indicator.calculate(CHART, config, context);
    const fewer = { ...context, intervalSeries: () => MINUTES.slice(0, 5) };
    expect(indicator.update?.(CHART, config, output, 9, fewer)).toBeNull();
  });

  it('is computed again on its live bar, not from the start, when its lower bars go on', () => {
    const indicator = scriptIndicator(reading('1m'));
    const config = { id: 'lower', instanceId: 'l', params: {}, interval: '5m' };
    const given = (bars: readonly OHLCBar[]) => ({ symbolSeries: () => undefined, intervalSeries: () => bars });
    const output = indicator.calculate(CHART, config, given(MINUTES.slice(0, 47)));
    expect(output.series?.[9]?.p1).toBe(46);
    const next = indicator.update?.(CHART, config, output, 9, given(MINUTES));
    expect(next).toBe(output);
    expect(next?.series?.[9]?.p1).toBe(49);
  });
});
