import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IndicatorConfig, IndicatorOutput } from '@tradecanvas/commons';
import { defineScript, ScriptRun, scriptIndicator, ta } from '../index.js';
import { seededBars } from './bars.js';

const BARS = seededBars(60);

/** A script whose bar `i` takes `steps(i)` loop steps. */
const looping = (steps: (bar: number) => number) => defineScript({
  id: 'loops',
  name: 'Loops',
  setup({ plot, loop }) {
    const line = plot('Steps');
    return (bar) => {
      let n = 0;
      for (let k = 0; k < steps(bar.index); k++) {
        loop();
        n++;
      }
      line.set(n);
    };
  },
});

describe('a script’s loop steps', () => {
  it('stops a bar past its steps, with the limit named', () => {
    const run = new ScriptRun(looping((i) => (i === 7 ? 1001 : 10)), {}, { limits: { loopSteps: 1000 } });
    run.load(BARS);
    expect(run.errors).toHaveLength(1);
    expect(run.errors[0]).toMatchObject({ bar: 7, limit: 'loop' });
    expect(run.errors[0].message).toMatch(/1000 loop steps/);
    expect(run.output.plots[0].values[6]).toBe(10);
    expect(Number.isNaN(run.output.plots[0].values[8])).toBe(true);
  });

  it('counts each bar’s steps afresh', () => {
    const run = new ScriptRun(looping(() => 900), {}, { limits: { loopSteps: 1000 } });
    run.load(BARS);
    expect(run.errors).toEqual([]);
  });

  it('allows a million steps a bar unless told otherwise', () => {
    const run = new ScriptRun(looping((i) => (i === 0 ? 1_000_000 : i === 1 ? 1_000_001 : 0)));
    run.load(BARS.slice(0, 2));
    expect(run.errors[0]).toMatchObject({ bar: 1, limit: 'loop' });
  });

  it('stops the bar even when the script catches the limit and goes on', () => {
    const stubborn = defineScript({
      id: 'stubborn',
      name: 'Stubborn',
      setup({ loop, plot }) {
        const line = plot('x');
        return (bar) => {
          try {
            for (let k = 0; k < 20; k++) loop();
          } catch {
            // carries on as if nothing happened
          }
          line.set(bar.close);
        };
      },
    });
    const run = new ScriptRun(stubborn, {}, { limits: { loopSteps: 10 } });
    run.load(BARS.slice(0, 5));
    expect(run.errors[0]).toMatchObject({ bar: 0, limit: 'loop' });
  });

  it('lets a tick run the live bar again after it went past', () => {
    let steps = 50;
    const run = new ScriptRun(looping(() => steps), {}, { limits: { loopSteps: 40 } });
    run.load(BARS.slice(0, 3));
    expect(run.errors[0]).toMatchObject({ bar: 0, limit: 'loop' });
    steps = 5;
    const fresh = new ScriptRun(looping(() => steps), {}, { limits: { loopSteps: 40 } });
    fresh.load(BARS.slice(0, 1));
    fresh.tick(BARS[0]);
    expect(fresh.errors).toEqual([]);
    steps = 50;
    fresh.tick(BARS[0]);
    expect(fresh.errors[0]).toMatchObject({ bar: 0, limit: 'loop' });
    steps = 5;
    fresh.tick(BARS[0]);
    expect(fresh.errors).toEqual([]);
    expect(fresh.output.plots[0].values[0]).toBe(5);
  });

  it('takes a limit left undefined as unset', () => {
    const run = new ScriptRun(looping(() => 5), {}, { limits: { loopSteps: undefined, runMs: undefined } });
    run.load(BARS.slice(0, 3));
    expect(run.errors).toEqual([]);
  });

  it('refuses a limit that is not a positive number', () => {
    expect(() => new ScriptRun(looping(() => 1), {}, { limits: { loopSteps: 0 } })).toThrow(/loopSteps/);
    expect(() => new ScriptRun(looping(() => 1), {}, { limits: { arraySize: -1 } })).toThrow(/arraySize/);
    expect(() => new ScriptRun(looping(() => 1), {}, { limits: { runMs: Number.NaN } })).toThrow(/runMs/);
  });
});

/** A script that pushes `per` numbers a bar onto one list. */
const growing = (per: number) => defineScript({
  id: 'grow',
  name: 'Grow',
  setup({ state, plot }) {
    const list = state.array();
    const line = plot('Size');
    return (bar) => {
      for (let k = 0; k < per; k++) list.push(bar.close);
      line.set(list.size());
    };
  },
});

describe('a script’s lists', () => {
  it('stops at the bar a list grows past its size', () => {
    const run = new ScriptRun(growing(10), {}, { limits: { arraySize: 95 } });
    run.load(BARS);
    expect(run.errors[0]).toMatchObject({ bar: 9, limit: 'array' });
    expect(run.errors[0].message).toMatch(/95/);
    expect(run.output.plots[0].values[8]).toBe(90);
  });

  it('holds a hundred thousand numbers unless told otherwise', () => {
    const run = new ScriptRun(growing(50_000), {});
    run.load(BARS.slice(0, 3));
    expect(run.errors[0]).toMatchObject({ bar: 2, limit: 'array' });
  });

  it('counts an unshift as a push', () => {
    const front = defineScript({
      id: 'front',
      name: 'Front',
      setup({ state }) {
        const list = state.array();
        return (bar) => { list.unshift(bar.close); };
      },
    });
    const run = new ScriptRun(front, {}, { limits: { arraySize: 3 } });
    run.load(BARS.slice(0, 5));
    expect(run.errors[0]).toMatchObject({ bar: 3, limit: 'array' });
  });

  it('holds the lists a higher interval keeps to the same size', () => {
    const hourly = defineScript({
      id: 'hourList',
      name: 'Hour list',
      setup({ request, plot }) {
        const hour = request.security('1h', ({ state }) => {
          const list = state.array();
          return (bar) => {
            list.push(bar.close);
            return list.size();
          };
        }, { live: true });
        const line = plot('Hours');
        return (bar) => { line.set(hour(bar)); };
      },
    });
    const run = new ScriptRun(hourly, {}, { limits: { arraySize: 2 } });
    run.load(seededBars(60));
    expect(run.errors[0]?.message).toMatch(/2 numbers/);
    expect(run.errors[0]?.limit).toBe('array');
  });

  it('stops the script when it catches a higher interval’s limit and goes on', () => {
    const hiding = defineScript({
      id: 'hiding',
      name: 'Hiding',
      setup({ request, plot }) {
        const hour = request.security('1h', ({ state }) => {
          const list = state.array();
          return (bar) => {
            list.push(bar.close);
            return list.size();
          };
        }, { live: true });
        const line = plot('Close');
        return (bar) => {
          try {
            hour(bar);
          } catch {
            // as if the hour were not there
          }
          line.set(bar.close);
        };
      },
    });
    const run = new ScriptRun(hiding, {}, { limits: { arraySize: 2 } });
    run.load(seededBars(60));
    expect(run.errors).toHaveLength(1);
    expect(run.errors[0].limit).toBe('array');
  });
});

describe('a run’s time', () => {
  afterEach(() => vi.restoreAllMocks());

  /** A clock that moves 10 ms each time it is read. */
  const slowClock = () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 10));
  };

  it('stops a load at the bar that ends past its time', () => {
    slowClock();
    const run = new ScriptRun(looping(() => 1), {}, { limits: { runMs: 45 } });
    run.load(BARS);
    expect(run.errors).toHaveLength(1);
    expect(run.errors[0].limit).toBe('time');
    expect(run.errors[0].message).toMatch(/45 ms/);
    expect(run.errors[0].bar).toBeLessThan(10);
  });

  it('gives each tick its own time', () => {
    const run = new ScriptRun(looping(() => 1), {}, { limits: { runMs: 45 } });
    run.load(BARS.slice(0, 10));
    slowClock();
    for (let t = 0; t < 20; t++) run.tick(BARS[9]);
    expect(run.errors).toEqual([]);
  });

  it('lets a tick that runs within the time mend the live bar that went past', () => {
    const run = new ScriptRun(looping(() => 1), {}, { limits: { runMs: 45 } });
    run.load(BARS.slice(0, 10));
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 50));
    run.tick(BARS[9]);
    expect(run.errors[0]).toMatchObject({ bar: 9, limit: 'time' });
    clock.mockImplementation(() => (now += 10));
    run.tick(BARS[9]);
    expect(run.errors).toEqual([]);
  });

  it('keeps no time unless told to', () => {
    slowClock();
    const run = new ScriptRun(looping(() => 1));
    run.load(BARS);
    expect(run.errors).toEqual([]);
  });
});

describe('limits through the indicator', () => {
  it('refuses a bad limit as the indicator is made, not on its first run', () => {
    expect(() => scriptIndicator(looping(() => 1), { limits: { loopSteps: -5 } })).toThrow(/loopSteps/);
  });

  it('stops the indicator’s script past its limits, and says so in meta.errors', () => {
    const plugin = scriptIndicator(looping((i) => (i === 4 ? 30 : 1)), { limits: { loopSteps: 20 } });
    const config = { id: 'x', instanceId: 'x', params: {} } as unknown as IndicatorConfig;
    const out: IndicatorOutput = plugin.calculate(BARS, config);
    expect((out.meta as { errors: { bar: number; limit?: string }[] }).errors[0]).toMatchObject({ bar: 4, limit: 'loop' });
  });
});

// A script made of a source someone else wrote may ask the runtime for work no loop of its own counts.
describe('work the runtime does for a script, counted as loop steps', () => {
  it('counts what loop(n) is told, for work done at once', () => {
    const big = defineScript({
      id: 'big', name: 'Big',
      setup({ plot, loop }) {
        const line = plot('x');
        return (bar) => {
          loop(bar.index === 3 ? 1001 : 10);
          line.set(1);
        };
      },
    });
    const run = new ScriptRun(big, {}, { limits: { loopSteps: 1000 } });
    run.load(BARS);
    expect(run.errors[0]).toMatchObject({ bar: 3, limit: 'loop' });
  });

  it('takes loop(Infinity) as past any limit, and a step for one of no number', () => {
    const odd = defineScript({
      id: 'odd', name: 'Odd',
      setup({ plot, loop }) {
        const line = plot('x');
        return (bar) => {
          loop(bar.index === 2 ? Number.POSITIVE_INFINITY : Number.NaN);
          line.set(1);
        };
      },
    });
    const run = new ScriptRun(odd, {}, { limits: { loopSteps: 5 } });
    run.load(BARS);
    expect(run.errors[0]).toMatchObject({ bar: 2, limit: 'loop' });
  });

  it('counts a window of values a sum reads each bar', () => {
    const medians = defineScript({
      id: 'medians', name: 'Medians',
      setup({ plot }) {
        const a = ta.median(40);
        const b = ta.median(40);
        const line = plot('x');
        return (bar) => {
          line.set(a(bar.close) + b(bar.close));
        };
      },
    });
    const run = new ScriptRun(medians, {}, { limits: { loopSteps: 70 } });
    run.load(BARS);
    expect(run.errors[0]).toMatchObject({ bar: 39, limit: 'loop' });
  });

  it('counts the values a highest and a pivot read each bar', () => {
    const reads = defineScript({
      id: 'reads', name: 'Reads',
      setup({ plot }) {
        const high = ta.highest(30);
        const top = ta.pivothigh(20, 20);
        const line = plot('x');
        return (bar) => {
          line.set(high(bar.high) + top(bar.high));
        };
      },
    });
    const run = new ScriptRun(reads, {}, { limits: { loopSteps: 60 } });
    run.load(BARS);
    expect(run.errors[0]).toMatchObject({ bar: 40, limit: 'loop' });
  });

  it('refuses a length no chart has bars for, before it takes the memory', () => {
    const huge = defineScript({
      id: 'huge', name: 'Huge',
      setup({ plot }) {
        const avg = ta.sma(1e9);
        const line = plot('x');
        return (bar) => {
          line.set(avg(bar.close));
        };
      },
    });
    expect(() => new ScriptRun(huge, {}).load(BARS)).toThrow(/at most 5000 bars/);
  });

  it('refuses an occurrence of a value further back than a window', () => {
    const far = defineScript({
      id: 'far', name: 'Far',
      setup({ plot }) {
        const when = ta.valuewhen(3e8);
        const line = plot('x');
        return (bar) => {
          line.set(when(bar.close > bar.open, bar.close));
        };
      },
    });
    expect(() => new ScriptRun(far, {}).load(BARS)).toThrow(/at most 5000 back/);
  });

  it('takes any length for a sum that keeps no window', () => {
    const long = defineScript({
      id: 'long', name: 'Long',
      setup({ plot }) {
        const avg = ta.ema(10_000);
        const line = plot('x');
        return (bar) => {
          line.set(avg(bar.close));
        };
      },
    });
    const run = new ScriptRun(long, {});
    run.load(BARS);
    expect(run.errors).toEqual([]);
  });
});

