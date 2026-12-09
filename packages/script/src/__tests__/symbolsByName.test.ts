import { describe, expect, it } from 'vitest';
import type { IndicatorConfig, OHLCBar } from '@tradecanvas/commons';
import { createScriptHandler, defineScript, scriptIndicator, ScriptRun, ta, type PatchResponse, type Script, type SecurityOptions } from '../index.js';
import { seededBars } from './bars.js';

/** The chart's 5-minute bars, and two other symbols' at the same times. */
const BARS = seededBars(300);
const ETH = seededBars(300, 99);
const SOL = seededBars(300, 7);

/** Each other symbol's SMA 3, named on each bar: those its input lists, from bar `from` on. */
const byName = (options: SecurityOptions = {}, from = 0) => defineScript({
  id: 'names',
  name: 'Names',
  inputs: { names: { default: 'ETH,SOL' } },
  setup({ inputs, plot, request }) {
    const read = request.bySymbol(null, () => {
      const avg = ta.sma(3);
      return (bar) => avg(bar.close);
    }, options);
    const names = String(inputs.names).split(',');
    const lines = names.map((name) => plot(name));
    return (bar) => {
      if (bar.index < from) return;
      names.forEach((name, k) => lines[k].set(read(bar, name)));
    };
  },
});

/** The same, each symbol named before the first bar. */
const named = (name: string, options: SecurityOptions = {}) => defineScript({
  id: `one-${name}`,
  name,
  setup({ plot, request }) {
    const read = request.security(null, () => {
      const avg = ta.sma(3);
      return (bar) => avg(bar.close);
    }, { ...options, symbol: name });
    const line = plot(name);
    return (bar) => { line.set(read(bar)); };
  },
});

const HELD = { ETH, SOL };

const plotted = (run: ScriptRun, k = 0) => Array.from(run.output.plots[k].values);

const runOf = (script: ReturnType<typeof byName>, bars: readonly OHLCBar[] = BARS, held: Record<string, readonly OHLCBar[]> = HELD) => {
  const run = new ScriptRun(script, {}, { symbolSeries: held });
  run.load(bars);
  return run;
};

describe('request.bySymbol: other symbols named as the script runs', () => {
  it('reads each symbol named as request.security of that symbol reads it', () => {
    for (const options of [{}, { atClose: true }, { live: true }]) {
      const run = runOf(byName(options));
      expect(plotted(run, 0)).toEqual(plotted(runOf(named('ETH', options))));
      expect(plotted(run, 1)).toEqual(plotted(runOf(named('SOL', options))));
    }
  });

  it('says the symbols it named once it has run, in the order named, and none before', () => {
    expect(new ScriptRun(byName()).symbols).toEqual([]);
    expect(runOf(byName(), BARS, {}).symbols).toEqual(['ETH', 'SOL']);
  });

  it('reads a symbol first named on a later bar from that symbol’s first bar', () => {
    const late = plotted(runOf(byName({ atClose: true }, 200)), 0);
    const all = plotted(runOf(named('ETH', { atClose: true })));
    expect(late.slice(0, 200).every(Number.isNaN)).toBe(true);
    expect(late.slice(200)).toEqual(all.slice(200));
  });

  it('reads on from where it was when a symbol is not named on some bars', () => {
    const skipping = defineScript({
      id: 'skips',
      name: 'Skips',
      setup({ plot, request }) {
        const read = request.bySymbol(null, () => (bar) => bar.close, { atClose: true });
        const line = plot('ETH');
        return (bar) => { if (bar.index % 3 === 0) line.set(read(bar, 'ETH')); };
      },
    });
    const got = plotted(runOf(skipping));
    for (const i of [0, 3, 150, 297]) expect(got[i]).toBe(ETH[i].close);
  });

  it('keeps its value on a tick of the live bar, and goes on with a new bar', () => {
    const run = runOf(byName({ atClose: true }), BARS.slice(0, 200));
    const before = plotted(run, 0)[198];
    run.tick({ ...BARS[199], close: BARS[199].close + 1 });
    run.next(BARS[200]);
    const want = plotted(runOf(named('ETH', { atClose: true }), BARS.slice(0, 201)));
    expect(plotted(run, 0)[198]).toBe(before);
    expect(plotted(run, 0).slice(0, 201)).toEqual(want);
  });

  it('gives NaN, with no error, while a symbol’s bars are not there, and for a name that is empty', () => {
    const run = runOf(byName(), BARS, { ETH });
    expect(plotted(run, 1).every(Number.isNaN)).toBe(true);
    expect(run.errors).toEqual([]);
    const blank = defineScript({
      id: 'blank',
      name: 'Blank',
      setup({ plot, request }) {
        const read = request.bySymbol(null, () => (bar) => bar.close);
        const line = plot('Blank');
        return (bar) => { line.set(read(bar, ' ')); };
      },
    });
    const none = runOf(blank);
    expect(plotted(none).every(Number.isNaN)).toBe(true);
    expect(none.symbols).toEqual([]);
  });

  it('counts the symbols it names with those named before the first bar: at most 40', () => {
    const many = defineScript({
      id: 'many',
      name: 'Many',
      setup({ request }) {
        for (let i = 0; i < 30; i++) request.security(null, () => (bar) => bar.close, { symbol: `S${i}` });
        const read = request.bySymbol(null, () => (bar) => bar.close);
        return (bar) => { for (let i = 25; i < 45; i++) read(bar, `S${i}`); };
      },
    });
    const run = runOf(many as ReturnType<typeof byName>, BARS.slice(0, 5), {});
    expect(run.errors[0]?.message).toMatch(/at most 40 other symbols/);
    expect(run.symbols).toHaveLength(40);
  });

  it('is made in setup, not on a bar', () => {
    const onBar = defineScript({
      id: 'late',
      name: 'Late',
      setup({ request }) {
        return (bar) => { request.bySymbol(null, () => (b) => b.close)(bar, 'ETH'); };
      },
    });
    const run = new ScriptRun(onBar);
    run.load(BARS.slice(0, 2));
    expect(run.errors[0]?.message).toMatch(/made in a script's setup/);
  });

  it('says a name made of the bars that can name no symbol, and does not ask for it', () => {
    const named = (name: string) => defineScript({
      id: 'odd',
      name: 'Odd',
      setup({ request }) {
        const read = request.bySymbol(null, () => (b) => b.close);
        return (bar) => { read(bar, name); };
      },
    });
    for (const name of ['ETH\tUSD', 'X'.repeat(201)]) {
      const run = runOf(named(name) as ReturnType<typeof byName>, BARS.slice(0, 3), {});
      expect(run.errors[0]?.message).toMatch(/is no symbol's name/);
      expect(run.symbols).toEqual([]);
    }
  });

  it('does not list a symbol whose reader could not be made', () => {
    const badInterval = defineScript({
      id: 'bad',
      name: 'Bad',
      setup({ request }) {
        const read = request.bySymbol('5 minutes' as never, () => (b) => b.close);
        return (bar) => { read(bar, 'ETH'); };
      },
    });
    const run = runOf(badInterval as ReturnType<typeof byName>, BARS.slice(0, 3), {});
    expect(run.errors[0]?.message).toMatch(/is no interval it can read/);
    expect(run.symbols).toEqual([]);
  });
});

describe('a script naming symbols as it runs, as an indicator', () => {
  const config: IndicatorConfig = { id: 'names', instanceId: 'n', params: { names: 'ETH,SOL' } };
  const context = (held: Record<string, readonly OHLCBar[]>) => ({ symbolSeries: (symbol: string) => held[symbol] });
  const lineAt = (output: { series?: ({ [key: string]: number } | null)[] }, key: string, i: number) => output.series?.[i]?.[key];

  it('names the symbols it read once it has been computed, for the chart to ask for', () => {
    const plugin = scriptIndicator(byName());
    expect(plugin.symbolsOf?.(config)).toEqual([]);
    plugin.calculate(BARS.slice(0, 50), config, context({}));
    expect(plugin.symbolsOf?.(config)).toEqual(['ETH', 'SOL']);
    // Other inputs name others: known once computed with them.
    expect(plugin.symbolsOf?.({ ...config, params: { names: 'BTC' } })).toEqual([]);
  });

  it('reads at once the bars the chart already holds of the symbols it names', () => {
    const plugin = scriptIndicator(byName({ atClose: true }));
    const output = plugin.calculate(BARS.slice(0, 100), config, context(HELD));
    const want = plotted(runOf(named('SOL', { atClose: true }), BARS.slice(0, 100)));
    expect(lineAt(output, 'p1', 50)).toBe(want[50]);
  });

  it('names a symbol first named on a bar that came after it was computed', () => {
    const plugin = scriptIndicator(byName({}, 100));
    const first = plugin.calculate(BARS.slice(0, 100), config, context({}));
    expect(plugin.symbolsOf?.(config)).toEqual([]);
    expect(plugin.update?.(BARS.slice(0, 101), config, first, 100, context({}))).toBe(first);
    expect(plugin.symbolsOf?.(config)).toEqual(['ETH', 'SOL']);
  });

  it('runs again in full when a symbol first named on a new bar has bars the chart holds', () => {
    const plugin = scriptIndicator(byName({}, 100));
    const first = plugin.calculate(BARS.slice(0, 100), config, context(HELD));
    // Not drawn as NaN for a tick: the run is made again, with them.
    expect(plugin.update?.(BARS.slice(0, 101), config, first, 100, context(HELD))).toBeNull();
    const again = plugin.calculate(BARS.slice(0, 101), config, context(HELD));
    const want = plotted(runOf(named('ETH'), BARS.slice(0, 101)));
    expect(lineAt(again, 'p0', 100)).toBe(want[100]);
  });

  it('says from a worker, with the bar it was first named on, a symbol named as the script runs', () => {
    const posted: unknown[] = [];
    const handle = createScriptHandler([byName({}, 10) as unknown as Script], (message) => posted.push(message));
    handle({ type: 'load', run: 1, seq: 1, script: 'names', params: {}, options: {}, bars: BARS.slice(0, 10) });
    handle({ type: 'next', run: 1, seq: 2, bar: BARS[10] });
    handle({ type: 'next', run: 1, seq: 3, bar: BARS[11] });
    const [load, named, after] = posted as PatchResponse[];
    expect(load.symbols).toEqual([]);
    expect(named.symbols).toEqual(['ETH', 'SOL']);
    expect(after.symbols).toBeUndefined();
  });

  it('runs again in full once the bars of a symbol it named come', () => {
    const plugin = scriptIndicator(byName());
    const first = plugin.calculate(BARS.slice(0, 100), config, context({}));
    const more = BARS.slice(0, 101);
    expect(plugin.update?.(more, config, first, 100, context({}))).toBe(first);
    expect(plugin.update?.(more, config, first, 100, context(HELD))).toBeNull();
  });
});
