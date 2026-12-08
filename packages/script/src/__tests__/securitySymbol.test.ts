import { describe, expect, it } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import type { IndicatorConfig, TimeFrame } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ScriptRun, ta, type SecurityOptions } from '../index.js';
import { seededBars } from './bars.js';

/** The chart's 5-minute bars, and another symbol's at the same times. */
const BARS = seededBars(300);
const OTHER = seededBars(300, 99);

/** A script that plots another symbol's value: its close, or its SMA 3 on `interval`. */
const reading = (options: SecurityOptions, interval: TimeFrame | null = null, sum = false) => defineScript({
  id: 'other',
  name: 'Other',
  setup({ plot, request }) {
    const other = request.security(interval, () => {
      const avg = ta.sma(3);
      return (bar) => (sum ? avg(bar.close) : bar.close);
    }, { symbol: 'ETH', ...options });
    const line = plot('Other');
    return (bar) => { line.set(other(bar)); };
  },
});

const values = (script: ReturnType<typeof reading>, bars: readonly OHLCBar[], other: readonly OHLCBar[] | null) => {
  const run = new ScriptRun(script, {}, other ? { symbolSeries: { ETH: other } } : {});
  run.load(bars);
  return { run, got: Array.from(run.output.plots[0].values) };
};

describe('request.security on another symbol', () => {
  it('says the symbols it reads, from its setup', () => {
    const run = new ScriptRun(reading({}));
    expect(run.symbols).toEqual(['ETH']);
    expect(new ScriptRun(defineScript({ id: 'none', name: 'None', setup: () => () => {} })).symbols).toEqual([]);
  });

  it('reads, at the bar that closes it, the other symbol’s bar of the same time', () => {
    const { got } = values(reading({ atClose: true }), BARS, OTHER);
    for (const i of [0, 1, 150, 298]) expect(got[i]).toBe(OTHER[i].close);
    // The last bar is live: it has not closed the other's yet.
    expect(got[299]).toBe(OTHER[298].close);
  });

  it('reads by default the other symbol’s last bar closed before the chart’s own', () => {
    const { got } = values(reading({}), BARS, OTHER);
    expect(Number.isNaN(got[0])).toBe(true);
    for (const i of [1, 150, 299]) expect(got[i]).toBe(OTHER[i - 1].close);
  });

  it('reads, live, the other symbol’s bar as it is', () => {
    const { got } = values(reading({ live: true }), BARS, OTHER);
    for (const i of [0, 150, 299]) expect(got[i]).toBe(OTHER[i].close);
  });

  it('reads across a gap in the other symbol’s bars its last bar before it', () => {
    const gapped = OTHER.filter((_, i) => i < 100 || i > 104);
    for (const options of [{}, { atClose: true }]) {
      const { got } = values(reading(options), BARS, gapped);
      for (const i of [100, 102, 104]) expect(got[i]).toBe(OTHER[99].close);
      expect(got[105]).toBe(options.atClose ? OTHER[105].close : OTHER[99].close);
    }
  });

  it('reads nothing before the other symbol’s first bar', () => {
    const { got } = values(reading({ atClose: true }), BARS, OTHER.slice(50));
    expect(got.slice(0, 50).every(Number.isNaN)).toBe(true);
    expect(got[50]).toBe(OTHER[50].close);
  });

  it('gives NaN on every bar while the other symbol’s bars are not there, with no error', () => {
    const { run, got } = values(reading({ atClose: true }), BARS, null);
    expect(got.every(Number.isNaN)).toBe(true);
    expect(run.errors).toEqual([]);
  });

  it('reads the other symbol’s bars in seconds as those in ms', () => {
    const seconds = OTHER.map((bar) => ({ ...bar, time: bar.time / 1000 }));
    expect(values(reading({ atClose: true }), BARS, seconds).got).toEqual(values(reading({ atClose: true }), BARS, OTHER).got);
  });

  it('runs its sums on a higher interval of the other symbol as on that symbol’s own chart', () => {
    for (const options of [{}, { live: true }, { atClose: true }]) {
      const onOther = values(reading(options, '1h', true), OTHER, OTHER).got;
      const own = new ScriptRun(defineScript({
        id: 'own',
        name: 'Own',
        setup({ plot, request }) {
          const hour = request.security('1h', () => {
            const avg = ta.sma(3);
            return (bar) => avg(bar.close);
          }, options);
          const line = plot('Own');
          return (bar) => { line.set(hour(bar)); };
        },
      }));
      own.load(OTHER);
      const want = Array.from(own.output.plots[0].values);
      expect(onOther).toEqual(want);
      expect(values(reading(options, '1h', true), BARS, OTHER).got).toEqual(want);
    }
  });

  it('keeps its value on a tick of the live bar, and goes on with a new bar', () => {
    const run = new ScriptRun(reading({ atClose: true }), {}, { symbolSeries: { ETH: OTHER } });
    run.load(BARS.slice(0, 200));
    run.tick({ ...BARS[199], close: BARS[199].close + 1 });
    run.next(BARS[200]);
    const got = Array.from(run.output.plots[0].values);
    // Bar 199 closed with the other's bar of its time; the live bar 200 has not closed its own yet.
    expect(got[199]).toBe(OTHER[199].close);
    expect(got[200]).toBe(OTHER[199].close);
  });

  it('never reads a bar of the other’s that runs on past the chart’s own: an hour’s bar only once the hour is over', () => {
    const hours = OTHER.filter((_, i) => i % 12 === 0).map((bar, k) => ({ ...bar, close: 1000 + k }));
    for (const options of [{}, { live: true }, { atClose: true }]) {
      const { got } = values(reading(options), BARS, hours);
      // 5-minute bars 0 to 10 are inside the first hour: nothing of it yet, even live.
      expect(got.slice(0, 11).every(Number.isNaN)).toBe(true);
      // The bar that ends the hour takes it in: at its close, or live.
      expect(Number.isNaN(got[11])).toBe(!options.live && !options.atClose);
      expect(got[12]).toBe(1000);
      expect(got[23]).toBe(options.live || options.atClose ? 1001 : 1000);
    }
  });

  it('takes, of two bars with one time, the later given', () => {
    const twice = [...OTHER.slice(0, 51), { ...OTHER[50], close: 1, volume: 5 }, ...OTHER.slice(51)];
    const volume = defineScript({
      id: 'volume',
      name: 'Volume',
      setup({ plot, request }) {
        const other = request.security(null, () => (bar) => bar.volume, { symbol: 'ETH', atClose: true });
        const line = plot('Volume');
        return (bar) => { line.set(other(bar)); };
      },
    });
    const run = new ScriptRun(volume, {}, { symbolSeries: { ETH: twice } });
    run.load(BARS);
    expect(run.output.plots[0].values[50]).toBe(5);
  });

  it('learns the chart’s spacing from its first two bars when loaded with one', () => {
    const run = new ScriptRun(reading({ atClose: true }), {}, { symbolSeries: { ETH: OTHER } });
    run.load([BARS[0]]);
    for (let i = 1; i < 20; i++) run.next(BARS[i]);
    const got = Array.from(run.output.plots[0].values);
    for (const i of [1, 10, 18]) expect(got[i]).toBe(OTHER[i].close);
  });

  it('runs the other’s bars that closed within one chart bar as closed, the last as the chart bar is', () => {
    const lives: boolean[] = [];
    const seen = defineScript({
      id: 'seen',
      name: 'Seen',
      setup({ plot, request }) {
        const other = request.security(null, () => (bar) => { lives[bar.index] = bar.live; return bar.close; }, { symbol: 'ETH', live: true });
        const line = plot('Seen');
        return (bar) => { line.set(other(bar)); };
      },
    });
    // One-minute bars of the other under the chart's five-minute ones.
    const minutes = Array.from({ length: 50 }, (_, i) => ({ ...OTHER[0], time: OTHER[0].time + i * 60_000, close: i }));
    const run = new ScriptRun(seen, {}, { symbolSeries: { ETH: minutes } });
    run.load(BARS.slice(0, 3));
    expect(lives.slice(0, 10).every((live) => !live)).toBe(true);
    expect(lives.slice(10, 15)).toEqual([false, false, false, false, true]);
    expect(run.output.plots[0].values[2]).toBe(14);
  });

  it('needs a symbol when it names no interval', () => {
    const script = defineScript({
      id: 'bad',
      name: 'Bad',
      setup({ request }) {
        request.security(null, () => (bar) => bar.close);
        return () => {};
      },
    });
    expect(() => new ScriptRun(script)).toThrow(/names a higher interval, or another symbol/);
  });

  it('reads at most 40 other symbols', () => {
    const script = defineScript({
      id: 'many',
      name: 'Many',
      setup({ request }) {
        for (let i = 0; i < 41; i++) request.security(null, () => (bar) => bar.close, { symbol: `S${i}` });
        return () => {};
      },
    });
    expect(() => new ScriptRun(script)).toThrow(/at most 40 other symbols/);
  });
});

describe('a script reading another symbol, as an indicator', () => {
  const ratio = defineScript({
    id: 'ratio',
    name: 'Ratio',
    inputs: { other: { default: 'ETH' } },
    setup({ inputs, plot, request }) {
      const other = request.security(null, () => (bar) => bar.close, { symbol: inputs.other, atClose: true });
      const line = plot('Ratio');
      return (bar) => { line.set(bar.close / other(bar)); };
    },
  });
  const config = (other: string): IndicatorConfig => ({ id: 'ratio', instanceId: 'r', params: { other } });
  const context = (held: Record<string, OHLCBar[]>) => ({ symbolSeries: (symbol: string) => held[symbol] });
  const valueAt = (output: { series?: ({ [key: string]: number } | null)[] }, i: number) => output.series?.[i]?.p0;

  it('names the symbol its inputs read', () => {
    const plugin = scriptIndicator(ratio);
    expect(plugin.symbolsOf?.(config('SOL'))).toEqual(['SOL']);
    expect(plugin.symbolsOf?.(config('ETH'))).toEqual(['ETH']);
  });

  it('reads the symbol’s bars the chart gives it', () => {
    const plugin = scriptIndicator(ratio);
    const bars = BARS.slice(0, 100);
    expect(valueAt(plugin.calculate(bars, config('ETH'), context({})), 50)).toBeUndefined();
    expect(valueAt(plugin.calculate(bars, config('ETH'), context({ ETH: OTHER })), 50)).toBeCloseTo(BARS[50].close / OTHER[50].close, 12);
  });

  it('runs again in full, not bar by bar, once the other symbol’s bars changed', () => {
    const plugin = scriptIndicator(ratio);
    const c = config('ETH');
    const first = plugin.calculate(BARS.slice(0, 100), c, context({ ETH: OTHER }));
    const more = BARS.slice(0, 101);
    expect(plugin.update?.(more, c, first, 100, context({ ETH: OTHER }))).toBe(first);
    expect(plugin.update?.(more, c, first, 100, context({ ETH: OTHER.slice(0, 50) }))).toBeNull();
  });
});
