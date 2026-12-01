import { describe, expect, it } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { resampleBars } from '@tradecanvas/commons';
import { defineScript, ScriptRun, ta } from '../index.js';
import { seededBars } from './bars.js';

/** 5-minute bars from a whole hour: twelve to an hour. */
const BARS = seededBars(600);
const HOURS = resampleBars(BARS, '1h');
/** Bar `i`'s hour, by its place among the hours. */
const hourOf = (i: number) => HOURS.findIndex((h, k) => BARS[i].time >= h.time && (k === HOURS.length - 1 || BARS[i].time < HOURS[k + 1].time));

/** The simple average of the last three of `closes`, NaN with fewer. */
const sma3 = (closes: number[]) => (closes.length < 3 ? Number.NaN : (closes.at(-1)! + closes.at(-2)! + closes.at(-3)!) / 3);

/** A script with an hourly SMA 3, the closed hour's or the forming one's. */
const hourly = (live: boolean) => defineScript({
  id: live ? 'hourLive' : 'hourClosed',
  name: 'Hourly',
  overlay: true,
  setup({ plot, request }) {
    const hour = request.security('1h', () => {
      const avg = ta.sma(3);
      return (bar) => avg(bar.close);
    }, { live });
    const line = plot('SMA 3, 1h');
    return (bar) => { line.set(hour(bar)); };
  },
});

const values = (script: ReturnType<typeof hourly>, bars: readonly OHLCBar[]) => {
  const run = new ScriptRun(script);
  run.load(bars);
  return Array.from(run.output.plots[0].values);
};

describe('request.security on a higher interval of the same symbol', () => {
  it('gives, by default, the value of the last hour that closed before the bar’s own', () => {
    const got = values(hourly(false), BARS);
    for (const i of [11, 12, 47, 48, 300, 599]) {
      const k = hourOf(i);
      const want = sma3(HOURS.slice(0, k).map((h) => h.close));
      if (Number.isNaN(want)) expect(Number.isNaN(got[i])).toBe(true);
      else expect(got[i]).toBeCloseTo(want, 9);
    }
  });

  it('gives, live, the hour forming as it was at the bar: its bars so far', () => {
    const got = values(hourly(true), BARS);
    for (const i of [36, 40, 47, 300, 599]) {
      const k = hourOf(i);
      const closes = [...HOURS.slice(0, k).map((h) => h.close), BARS[i].close];
      expect(got[i]).toBeCloseTo(sma3(closes), 9);
    }
  });

  it('never reads a bar after its own: a bar’s value is the one it had when it was the last', () => {
    for (const live of [false, true]) {
      const full = values(hourly(live), BARS);
      for (const i of [40, 47, 48, 211]) {
        const sofar = values(hourly(live), BARS.slice(0, i + 1));
        expect(sofar[i]).toBeCloseTo(full[i], 9);
      }
    }
  });

  it('ends where a fresh run ends, whatever ticks came on the live bar', () => {
    let seed = 5;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const live of [false, true]) {
      const run = new ScriptRun(hourly(live));
      run.load(BARS.slice(0, 400));
      const final = BARS.slice(0, 400);
      for (let i = 400; i < BARS.length; i++) {
        for (let t = 0; t < 3; t++) {
          const last = final.at(-1)!;
          const close = last.low + (last.high - last.low) * rand();
          run.tick({ ...last, close });
        }
        run.tick(final.at(-1)!);
        run.next(BARS[i]);
        final.push(BARS[i]);
      }
      const fresh = new ScriptRun(hourly(live));
      fresh.load(final);
      expect(Array.from(run.output.plots[0].values)).toEqual(Array.from(fresh.output.plots[0].values));
    }
  });

  it('gives, at the close, the hour on the bar that closes it too, once that bar has closed', () => {
    const atClose = defineScript({
      id: 'atClose',
      name: 'At close',
      setup({ plot, request }) {
        const hour = request.security('1h', () => (bar) => bar.close, { atClose: true });
        const line = plot('Close, 1h');
        return (bar) => void line.set(hour(bar));
      },
    });
    const run = new ScriptRun(atClose);
    // Bar 47 is the last of its hour, and the live one: its hour is not closed.
    run.load(BARS.slice(0, 48));
    expect(run.output.plots[0].values[47]).toBe(HOURS[2].close);
    expect(run.output.plots[0].values[35]).toBe(HOURS[2].close);
    expect(run.output.plots[0].values[34]).toBe(HOURS[1].close);
    expect(run.output.plots[0].values[10]).toBeNaN();
    run.next(BARS[48]);
    expect(run.output.plots[0].values[47]).toBe(HOURS[3].close);
    for (let i = 49; i < BARS.length; i++) run.next(BARS[i]);
    const fresh = new ScriptRun(atClose);
    fresh.load(BARS);
    expect(Array.from(run.output.plots[0].values)).toEqual(Array.from(fresh.output.plots[0].values));
  });

  it('gives more than a number, NaN before the first', () => {
    const pairs: unknown[] = [];
    const run = new ScriptRun(defineScript({
      id: 'pairs',
      name: 'Pairs',
      setup({ request }) {
        const hour = request.security('1h', () => (bar) => ({ high: bar.high, up: bar.close > bar.open }));
        return (bar) => void pairs.push(hour(bar));
      },
    }));
    run.load(BARS.slice(0, 30));
    expect(pairs[5]).toBeNaN();
    expect(pairs[25]).toEqual({ high: HOURS[1].high, up: HOURS[1].close > HOURS[1].open });
  });

  it('is refused on a bar, and for an interval it cannot read', () => {
    const late = defineScript({
      id: 'late',
      name: 'Late',
      setup({ request, plot }) {
        const line = plot('x');
        return (bar) => { line.set(request.security('1h', () => (b) => b.close)(bar)); };
      },
    });
    const run = new ScriptRun(late);
    run.load(BARS.slice(0, 3));
    expect(run.output.errors[0]?.message).toMatch(/setup/);
    const bad = defineScript({ id: 'bad', name: 'Bad', setup({ request }) { request.security('soon' as never, () => (b) => b.close); return () => {}; } });
    expect(() => new ScriptRun(bad)).toThrow(/interval/);
  });
});

describe('request.security on days, on the exchange’s clock', () => {
  it('cuts a day at the exchange’s midnight, not UTC’s', () => {
    const HOUR = 3_600_000;
    const start = Date.UTC(2026, 0, 5);
    const hourly = Array.from({ length: 48 }, (_, i) => ({ time: start + i * HOUR, open: i, high: i, low: i, close: i, volume: 1 }));
    const daily = defineScript({
      id: 'daily',
      name: 'Daily',
      setup({ plot, request }) {
        const day = request.security('1d', () => (bar) => bar.close);
        const line = plot('Yesterday');
        return (bar) => { line.set(day(bar)); };
      },
    });
    const run = new ScriptRun(daily, {}, { exchangeTimeZone: 'Asia/Tokyo' });
    run.load(hourly);
    const values = run.output.plots[0].values;
    // 15:00 UTC is 00:00 in Tokyo: a new day there, whose yesterday closed with the 14:00 UTC bar.
    expect(values[15]).toBe(14);
    expect(values[14]).not.toBe(14);
  });
});

describe('request.security at its edges', () => {
  /** The hour's volume so far, live: a bar merged twice would show. */
  const volume = defineScript({
    id: 'volume',
    name: 'Volume',
    setup({ plot, request }) {
      const hour = request.security('1h', () => (bar) => {
        if (bar.close < 0) throw new Error('below zero');
        return bar.volume;
      }, { live: true });
      const line = plot('Volume');
      return (bar) => { line.set(hour(bar)); };
    },
  });

  it('takes the bar again after a throw, not into itself: a tick that mends it is a fresh run', () => {
    const first = BARS.findIndex((b, i) => i > 30 && hourOf(i) !== hourOf(i - 1));
    const run = new ScriptRun(volume);
    run.load([...BARS.slice(0, first), { ...BARS[first], close: -1 }]);
    expect(run.output.errors[0]?.message).toMatch(/below zero/);
    run.tick(BARS[first]);
    run.next(BARS[first + 1]);
    const fresh = new ScriptRun(volume);
    fresh.load(BARS.slice(0, first + 2));
    expect(run.output.plots[0].values[first + 1]).toBe(fresh.output.plots[0].values[first + 1]);
    expect(run.output.plots[0].values[first + 1]).toBe(BARS[first].volume + BARS[first + 1].volume);
  });

  it('closes the bar before as it stood, when a tick did not call it', () => {
    const skipping = defineScript({
      id: 'skip',
      name: 'Skip',
      setup({ plot, request }) {
        const hour = request.security('1h', () => (bar) => bar.volume, { live: true });
        const line = plot('Volume');
        // Not called on a bar whose close is a round 1000: a tick can skip it.
        return (bar) => { if (bar.close !== 1000) line.set(hour(bar)); };
      },
    });
    const run = new ScriptRun(skipping);
    run.load(BARS.slice(0, 40));
    run.tick({ ...BARS[39], close: 1000, volume: 99_999 });
    run.tick(BARS[39]);
    run.next(BARS[40]);
    const fresh = new ScriptRun(skipping);
    fresh.load(BARS.slice(0, 41));
    expect(run.output.plots[0].values[40]).toBe(fresh.output.plots[0].values[40]);
  });

  it('refuses an interval under the chart’s own, and a live bar moved into another period', () => {
    const minute = defineScript({ id: 'm', name: 'M', setup({ request }) { const f = request.security('1m', () => (b) => b.close); return (bar) => { f(bar); }; } });
    const run = new ScriptRun(minute);
    run.load(BARS.slice(0, 5));
    expect(run.output.errors[0]?.message).toMatch(/higher interval/);
    const hourly = new ScriptRun(volume);
    hourly.load(BARS.slice(0, 5));
    hourly.tick({ ...BARS[4], time: BARS[4].time + 3_600_000 });
    expect(hourly.output.errors[0]?.message).toMatch(/another period/);
  });

  it('reads bars stamped in seconds as it reads them in ms', () => {
    const inSeconds = BARS.map((b) => ({ ...b, time: b.time / 1000 }));
    expect(values(hourly(false), inSeconds)).toEqual(values(hourly(false), BARS));
  });
});

