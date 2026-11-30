import { describe, expect, it } from 'vitest';
import { ta as series } from '@tradecanvas/core';
import type { OHLCBar } from '@tradecanvas/commons';
import { defineScript, ScriptRun, ta } from '../index.js';
import type { ScriptBar } from '../index.js';
import { difference, seededBars } from './bars.js';

const BARS = seededBars(1200);
const closes = BARS.map((b) => b.close);
const opens = BARS.map((b) => b.open);
/** The bars as the columns the core's `ta.indicator` reads. */
const COLUMNS = {
  time: BARS.map((b) => b.time),
  open: opens,
  high: BARS.map((b) => b.high),
  low: BARS.map((b) => b.low),
  close: closes,
  volume: BARS.map((b) => b.volume ?? 0),
};
/** The closes with gaps: a run of missing values early, single ones later. */
const gappy = closes.map((c, i) => ((i >= 40 && i < 46) || i % 97 === 0 ? Number.NaN : c));
const TOLERANCE = 1e-9;

/** One line, made in setup by `make` and fed each bar. */
function runLine(bars: readonly OHLCBar[], make: () => (bar: ScriptBar) => number): Float64Array {
  const script = defineScript({
    id: 'line',
    name: 'Line',
    setup({ plot }) {
      const fn = make();
      const line = plot('value');
      return (bar) => line.set(fn(bar));
    },
  });
  const run = new ScriptRun(script);
  run.load(bars);
  return run.output.plots[0].values;
}

function expectSame(got: ArrayLike<number>, want: readonly (number | undefined)[]): void {
  const { worst, mismatched } = difference(got, want);
  expect(mismatched.slice(0, 5)).toEqual([]);
  expect(worst).toBeLessThan(TOLERANCE);
}

/** `f` over the last `p` values at each bar, or none until there are `p` numbers in a row. */
function windowed(values: readonly number[], p: number, f: (w: number[]) => number): (number | undefined)[] {
  return values.map((_, i) => {
    if (i < p - 1) return undefined;
    const w = values.slice(i - p + 1, i + 1);
    return w.some(Number.isNaN) ? undefined : f(w);
  });
}

const mean = (w: number[]) => w.reduce((a, b) => a + b, 0) / w.length;
const sorted = (w: number[]) => [...w].sort((a, b) => a - b);
const onCloses = (fn: (v: number) => number) => (bar: ScriptBar) => fn(bar.close);
const onGaps = (fn: (v: number) => number) => (bar: ScriptBar) => fn(gappy[bar.index]);

describe('more ta sums, a bar at a time, as the built-in indicators give them', () => {
  it('alma', () => {
    expectSame(runLine(BARS, () => onCloses(ta.alma(9, 0.85, 6))), series.indicator('alma', COLUMNS, { period: 9, offset: 0.85, sigma: 6 }).value);
    expectSame(runLine(BARS, () => onCloses(ta.alma(20, 0.5, 3))), series.indicator('alma', COLUMNS, { period: 20, offset: 0.5, sigma: 3 }).value);
  });

  it('linreg, at the window\'s end or `offset` bars before it', () => {
    expectSame(runLine(BARS, () => onCloses(ta.linreg(25))), series.indicator('lsma', COLUMNS, { period: 25 }).value);
    expectSame(runLine(BARS, () => onCloses(ta.linreg(10, 3))), series.indicator('lsma', COLUMNS, { period: 10, offset: 3 }).value);
  });

  it('stoch, the raw %K', () => {
    const want = series.indicator('stochastic', COLUMNS, { kPeriod: 14, smooth: 1, dPeriod: 1 }).k;
    expectSame(runLine(BARS, () => { const f = ta.stoch(14); return (bar) => f(bar.close, bar.high, bar.low); }), want);
  });

  it('mfi, on the typical price', () => {
    const want = series.indicator('mfi', COLUMNS, { period: 14 }).value;
    expectSame(runLine(BARS, () => { const f = ta.mfi(14); return (bar) => f((bar.high + bar.low + bar.close) / 3, bar.volume); }), want);
  });

  it('obv', () => {
    expectSame(runLine(BARS, () => { const f = ta.obv(); return (bar) => f(bar.close, bar.volume); }), series.indicator('obv', COLUMNS, {}).value);
  });

  it('sar, from the second bar: the first trend is read from the first two closes', () => {
    const want = series.indicator('psar', COLUMNS, { step: 0.02, max: 0.2 }).value.map((v, i) => (i === 0 ? undefined : v));
    expectSame(runLine(BARS, () => { const f = ta.sar(0.02, 0.02, 0.2); return (bar) => f(bar); }), want);
  });
});

describe('more ta sums, a bar at a time, against the sum over each window', () => {
  it('sum, median, dev and variance', () => {
    expectSame(runLine(BARS, () => onCloses(ta.sum(10))), windowed(closes, 10, (w) => w.reduce((a, b) => a + b, 0)));
    expectSame(runLine(BARS, () => onCloses(ta.median(9))), windowed(closes, 9, (w) => sorted(w)[4]));
    expectSame(runLine(BARS, () => onCloses(ta.median(10))), windowed(closes, 10, (w) => (sorted(w)[4] + sorted(w)[5]) / 2));
    expectSame(runLine(BARS, () => onCloses(ta.dev(14))), windowed(closes, 14, (w) => mean(w.map((v) => Math.abs(v - mean(w))))));
    expectSame(runLine(BARS, () => onCloses(ta.variance(14))), windowed(closes, 14, (w) => mean(w.map((v) => (v - mean(w)) ** 2))));
  });

  it('the same across gaps: a window with a missing value has none', () => {
    expectSame(runLine(BARS, () => onGaps(ta.sum(5))), windowed(gappy, 5, (w) => w.reduce((a, b) => a + b, 0)));
    expectSame(runLine(BARS, () => onGaps(ta.median(5))), windowed(gappy, 5, (w) => sorted(w)[2]));
  });

  it('percentiles, by the nearest rank and between ranks', () => {
    expectSame(runLine(BARS, () => onCloses(ta.percentileNearestRank(20, 30))), windowed(closes, 20, (w) => sorted(w)[Math.ceil(0.3 * 20) - 1]));
    expectSame(runLine(BARS, () => onCloses(ta.percentileNearestRank(20, 0))), windowed(closes, 20, (w) => sorted(w)[0]));
    expectSame(runLine(BARS, () => onCloses(ta.percentileLinearInterpolation(20, 30))), windowed(closes, 20, (w) => {
      const s = sorted(w);
      const x = 0.3 * 19;
      return s[Math.floor(x)] + (s[Math.ceil(x)] - s[Math.floor(x)]) * (x - Math.floor(x));
    }));
  });

  it('percentrank: the share of the bars before that are at or under this one', () => {
    const want = closes.map((c, i) => (i < 10 ? undefined : (closes.slice(i - 10, i).filter((v) => v <= c).length / 10) * 100));
    expectSame(runLine(BARS, () => onCloses(ta.percentrank(10))), want);
  });

  it('correlation of two values', () => {
    const want = closes.map((_, i) => {
      if (i < 19) return undefined;
      const a = closes.slice(i - 19, i + 1);
      const b = opens.slice(i - 19, i + 1);
      const ma = mean(a);
      const mb = mean(b);
      let ab = 0, aa = 0, bb = 0;
      for (let k = 0; k < 20; k++) {
        ab += (a[k] - ma) * (b[k] - mb);
        aa += (a[k] - ma) ** 2;
        bb += (b[k] - mb) ** 2;
      }
      return ab / Math.sqrt(aa * bb);
    });
    expectSame(runLine(BARS, () => { const f = ta.correlation(20); return (bar) => f(bar.close, bar.open); }), want);
  });

  it('swma, weighted 1, 2, 2, 1 over four values', () => {
    expectSame(runLine(BARS, () => onCloses(ta.swma())), windowed(closes, 4, (w) => (w[0] + 2 * w[1] + 2 * w[2] + w[3]) / 6));
  });

  it('cum, a running total that passes over missing values', () => {
    let total = 0;
    let seen = false;
    const want = gappy.map((v) => {
      if (!Number.isNaN(v)) {
        total += v;
        seen = true;
      }
      return seen ? total : undefined;
    });
    expectSame(runLine(BARS, () => onGaps(ta.cum())), want);
  });

  it('highestbars and lowestbars: how many bars back the highest and lowest are, as an offset at or under 0', () => {
    const at = (w: number[], best: (a: number, b: number) => boolean) => {
      let k = w.length - 1;
      for (let j = w.length - 2; j >= 0; j--) if (best(w[j], w[k])) k = j;
      return k - (w.length - 1);
    };
    expectSame(runLine(BARS, () => onCloses(ta.highestbars(10))), windowed(closes, 10, (w) => at(w, (a, b) => a > b)));
    expectSame(runLine(BARS, () => onCloses(ta.lowestbars(10))), windowed(closes, 10, (w) => at(w, (a, b) => a < b)));
  });

  it('rising and falling: over every one of the bars before', () => {
    const want = (up: boolean) => closes.map((c, i) => (i < 3 ? 0 : closes.slice(i - 3, i).every((v) => (up ? c > v : c < v)) ? 1 : 0));
    expectSame(runLine(BARS, () => { const f = ta.rising(3); return (bar) => (f(bar.close) ? 1 : 0); }), want(true));
    expectSame(runLine(BARS, () => { const f = ta.falling(3); return (bar) => (f(bar.close) ? 1 : 0); }), want(false));
  });
});

describe('the edges', () => {
  /** A line over values given by bar, on as many bars. */
  const over = (values: number[], make: () => (v: number, bar: ScriptBar) => number) =>
    [...runLine(BARS.slice(0, values.length), () => { const f = make(); return (bar) => f(values[bar.index], bar); })];

  it('percentiles by the nearest rank at shares a float multiplies a hair over', () => {
    for (const [p, pct] of [[100, 7], [50, 14], [100, 29], [20, 35]]) {
      const want = windowed(closes, p, (w) => sorted(w)[Math.ceil((pct * p) / 100) - 1]);
      expectSame(runLine(BARS, () => onCloses(ta.percentileNearestRank(p, pct))), want);
    }
    expect(over([1, 2, 3], () => { const f = ta.percentileNearestRank(2, Number.NaN); return (v) => f(v); }).every(Number.isNaN)).toBe(true);
  });

  it('variance is stdev squared, to the last digit', () => {
    const v = runLine(BARS, () => onCloses(ta.variance(14)));
    const sd = runLine(BARS, () => onCloses(ta.stdev(14)));
    for (let i = 13; i < BARS.length; i++) expect(Math.sqrt(v[i])).toBe(sd[i]);
  });

  it('linreg and alma take their settings as the built-ins do', () => {
    expectSame(runLine(BARS, () => onCloses(ta.linreg(1))), [...runLine(BARS, () => onCloses(ta.linreg(2)))]);
    expectSame(runLine(BARS, () => onCloses(ta.alma(9, Number.NaN, Number.NaN))), [...runLine(BARS, () => onCloses(ta.alma(9)))]);
  });

  it('obv across missing closes: none on the bar, and the next compared with the last close, as the built-in reads them', () => {
    // Gaps after the first close: the built-in reads a first close that is missing as 0.
    const gaps = gappy.map((v, i) => (i === 0 ? closes[0] : v));
    const want = series.indicator('obv', { ...COLUMNS, close: gaps }, {}).value.map((v, i) => (Number.isNaN(gaps[i]) ? undefined : v));
    expectSame(runLine(BARS, () => { const f = ta.obv(); return (bar) => f(gaps[bar.index], bar.volume); }), want);
  });

  it('ties: the newest extreme, a flat stochastic at 50, no correlation of a flat line, MFI at 100 when it never fell', () => {
    expect(over([1, 3, 3, 2], () => { const f = ta.highestbars(4); return (v) => f(v); })[3]).toBe(-1);
    expect(over([2, 1, 1, 3], () => { const f = ta.lowestbars(4); return (v) => f(v); })[3]).toBe(-1);
    expect(over([5, 5, 5], () => { const f = ta.stoch(3); return (v) => f(v, v, v); })[2]).toBe(50);
    expect(over([5, 5, 5, 5], () => { const f = ta.correlation(3); return (v, bar) => f(v, bar.close); })[3]).toBeNaN();
    expect(over([1, 2, 3, 4], () => { const f = ta.mfi(3); return (v) => f(v, 10); })[3]).toBe(100);
    expect(over([3, 3, 3, 3], () => { const f = ta.rising(2); return (v) => (f(v) ? 1 : 0); })[3]).toBe(0);
  });
});

describe('the live bar', () => {
  it('is put back on each tick: the new sums give, tick after tick, what one run over the closed bars gives', () => {
    const make = () => {
      const cum = ta.cum();
      const sar = ta.sar(0.02, 0.02, 0.2);
      const obv = ta.obv();
      const med = ta.median(7);
      const k = ta.stoch(14);
      const flow = ta.mfi(14);
      const rank = ta.percentrank(10);
      const up = ta.rising(3);
      const top = ta.highestbars(10);
      const corr = ta.correlation(20);
      return (bar: ScriptBar) =>
        cum(bar.close) + sar(bar) + obv(bar.close, bar.volume) + med(bar.close) + k(bar.close, bar.high, bar.low) +
        flow((bar.high + bar.low + bar.close) / 3, bar.volume) + rank(bar.close) + (up(bar.close) ? 1 : 0) + top(bar.close) +
        corr(bar.close, bar.open);
    };
    const script = defineScript({
      id: 'ticks',
      name: 'Ticks',
      setup({ plot }) {
        const fn = make();
        const line = plot('value');
        return (bar) => line.set(fn(bar));
      },
    });
    const run = new ScriptRun(script);
    run.load(BARS.slice(0, 300));
    for (let i = 300; i < 400; i++) {
      const bar = BARS[i];
      run.next({ ...bar, high: bar.open, low: bar.open, close: bar.open });
      // Up past the close, back down under the open, then as it closes: each tick from the bar before's state.
      run.tick({ ...bar, high: bar.high + 5, close: bar.high + 5 });
      run.tick({ ...bar, low: bar.low - 5, close: bar.low - 5 });
      run.tick(bar);
    }
    expectSame(run.output.plots[0].values, [...runLine(BARS.slice(0, 400), make)]);
  });

  it('is marked live, and the bars before it are not', () => {
    const seen: boolean[] = [];
    const script = defineScript({
      id: 'live',
      name: 'Live',
      setup() {
        return (bar) => {
          seen[bar.index] = bar.live;
        };
      },
    });
    const run = new ScriptRun(script);
    run.load(BARS.slice(0, 5));
    expect(seen).toEqual([false, false, false, false, true]);
    run.next(BARS[5]);
    expect(seen).toEqual([false, false, false, false, false, true]);
    run.tick(BARS[5]);
    expect(seen[5]).toBe(true);
  });

  it('is live in a higher interval only on the chart\'s live bar', () => {
    const script = defineScript({
      id: 'higher',
      name: 'Higher',
      setup({ plot, request }) {
        const line = plot('live');
        const live = request.security('1h', () => (bar) => (bar.live ? 1 : 0), { live: true });
        return (bar) => line.set(live(bar));
      },
    });
    const run = new ScriptRun(script);
    run.load(BARS.slice(0, 30));
    const values = [...run.output.plots[0].values];
    expect(values.slice(0, 29).every((v) => v === 0)).toBe(true);
    expect(values[29]).toBe(1);
  });
});
