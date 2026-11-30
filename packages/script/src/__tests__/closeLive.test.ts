import { describe, it, expect } from 'vitest';
import { defineScript, type Script } from '../defineScript.js';
import { ScriptRun } from '../ScriptRun.js';
import { scriptIndicator } from '../scriptIndicator.js';
import { ta } from '../ta/index.js';
import { createScriptHandler } from '../worker/serveScripts.js';
import type { PatchResponse, ScriptWorkerResponse } from '../worker/messages.js';

const BARS = Array.from({ length: 40 }, (_, i) => {
  const close = 100 + 6 * Math.sin(i / 2);
  const open = close - Math.cos(i);
  return { time: Date.UTC(2026, 0, 1) + i * 900_000, open, high: Math.max(open, close) + 1, low: Math.min(open, close) - 1, close, volume: 10 };
});

/** Reads `bar.live` for everything a script keeps or draws. */
const closedOnly = defineScript({
  id: 'closedOnly',
  name: 'Closed only',
  overlay: true,
  setup({ plot, shape, state, drawings, request, barcolor, alertCondition }) {
    const count = plot('count');
    const average = plot('average');
    const list = plot('list');
    const back = plot('back');
    const hour = plot('hour');
    const mark = shape('mark');
    const paint = barcolor();
    const closed = alertCondition('closed');
    const n = state.var(0);
    const kept = state.array();
    const series = state.series();
    const ema = ta.ema(5);
    const draw = drawings({ maxLabels: 4 });
    const hourly = request.security('1h', () => {
      let seen = 0;
      return (bar) => (bar.live ? -1 : ++seen && bar.close);
    }, { live: true });
    return (bar) => {
      if (!bar.live) {
        n.value += 1;
        kept.push(bar.close);
        draw.label({ at: { bar: bar.index, value: bar.close }, text: String(n.value) });
      }
      count.set(n.value);
      average.set(ema(bar.live ? bar.open : bar.close));
      list.set(kept.length);
      series.set(bar.live ? 1 : 0);
      back.set(series.at(1));
      hour.set(hourly(bar));
      mark.set(!bar.live);
      closed.set(!bar.live);
      if (!bar.live) paint.set('#ff0000');
    };
  },
});

const read = (run: ScriptRun) => {
  const out = run.output;
  return {
    plots: out.plots.map((p) => [...p.values]),
    shapes: out.shapes.map((s) => [...s.on]),
    alerts: out.alertConditions.map((a) => [...a.on]),
    bars: out.barColors.map((c) => Array.from(c, (i) => (i ? out.palette[i - 1] : null))),
    drawings: out.drawings,
    errors: out.errors,
  };
};

describe('a live bar that closes', () => {
  it('is run as a closed bar: a feed ends, at every bar, where loading the bars does', () => {
    const live = new ScriptRun(closedOnly);
    live.load(BARS.slice(0, 3));
    for (let i = 3; i < BARS.length; i++) {
      live.next({ ...BARS[i], high: 120, close: 119 });
      live.tick({ ...BARS[i], low: 80, close: 81 });
      live.tick(BARS[i]);
      const loaded = new ScriptRun(closedOnly);
      loaded.load(BARS.slice(0, i + 1));
      expect(read(live), `bar ${i}`).toEqual(read(loaded));
    }
    expect(live.output.plots[0].values[39]).toBe(39);
    expect(live.output.drawings).toHaveLength(4);
  });

  it('closes a higher interval\'s bar as a closed one, read live or once closed', () => {
    const higher = defineScript({
      id: 'higher',
      name: 'Higher',
      setup({ plot, request }) {
        const closed = plot('closed');
        const live = plot('live');
        const seen = (options: { live?: boolean }) => request.security('1h', ({ state }) => {
          const n = state.var(0);
          return (bar) => {
            if (!bar.live) n.value += 1;
            return n.value * 10 + (bar.live ? 1 : 0);
          };
        }, options);
        const a = seen({});
        const b = seen({ live: true });
        return (bar) => {
          closed.set(a(bar));
          live.set(b(bar));
        };
      },
    });
    const live = new ScriptRun(higher);
    live.load(BARS.slice(0, 2));
    for (let i = 2; i < 20; i++) {
      live.next({ ...BARS[i], close: 119, high: 120 });
      live.tick(BARS[i]);
      const loaded = new ScriptRun(higher);
      loaded.load(BARS.slice(0, i + 1));
      expect(read(live), `bar ${i}`).toEqual(read(loaded));
      // The hour before has closed, so it was never read live: 10 for each hour closed.
      expect(live.output.plots[0].values[i]).toBe(i < 4 ? Number.NaN : Math.floor(i / 4) * 10);
    }
  });

  it('runs on from no bar, from one, and over several at once with a tick', () => {
    for (const start of [0, 1]) {
      const run = new ScriptRun(closedOnly);
      run.load(BARS.slice(0, start));
      for (const bar of BARS.slice(start, 6)) run.next(bar);
      const loaded = new ScriptRun(closedOnly);
      loaded.load(BARS.slice(0, 6));
      expect(read(run), `from ${start}`).toEqual(read(loaded));
    }
    const plugin = scriptIndicator(closedOnly);
    const config = { id: 'closedOnly', instanceId: 'a', params: {} };
    const before = [...BARS.slice(0, 9), { ...BARS[9], close: 200, high: 201 }];
    const out = plugin.update!(BARS.slice(0, 14), config, plugin.calculate(before, config), 9);
    expect(out!.series).toEqual(plugin.calculate(BARS.slice(0, 14), config).series);
  });

  it('is run once more, as it last was, and no other bar is', () => {
    const seen: [number, boolean, number][] = [];
    const watch = defineScript({ id: 'watch', name: 'Watch', setup: () => (bar) => void seen.push([bar.index, bar.live, bar.close]) });
    const run = new ScriptRun(watch);
    run.load(BARS.slice(0, 2));
    run.tick({ ...BARS[1], close: 7 });
    seen.length = 0;
    run.next(BARS[2]);
    expect(seen).toEqual([[1, false, 7], [2, true, BARS[2].close]]);
  });

  it('stops where a script throws on the closed bar, and the live one does not run', () => {
    const script = defineScript({
      id: 'throws',
      name: 'Throws',
      setup({ plot }) {
        const line = plot('x');
        return (bar) => {
          if (!bar.live && bar.index === 3) throw new Error('closed three');
          line.set(1);
        };
      },
    });
    const run = new ScriptRun(script);
    run.load(BARS.slice(0, 4));
    expect(run.output.errors).toEqual([]);
    run.next(BARS[4]);
    expect(run.output.errors).toEqual([{ bar: 3, message: 'closed three' }]);
    run.next(BARS[5]);
    run.tick(BARS[5]);
    expect(run.output.errors).toHaveLength(1);
    const values = [...run.output.plots[0].values];
    expect(values.slice(3).every(Number.isNaN)).toBe(true);
  });

  it('keeps what a bar that threw while live left, and runs nothing after', () => {
    const script = defineScript({
      id: 'threw',
      name: 'Threw',
      setup({ plot }) {
        const line = plot('x');
        return (bar) => {
          line.set(bar.close);
          if (bar.live && bar.close < 0) throw new Error('below zero');
        };
      },
    });
    const run = new ScriptRun(script);
    run.load(BARS.slice(0, 3));
    run.tick({ ...BARS[2], close: -1 });
    run.next(BARS[3]);
    expect(run.output.errors).toEqual([{ bar: 2, message: 'below zero' }]);
    expect(run.output.plots[0].values[2]).toBe(-1);
    expect(run.output.plots[0].values[3]).toBeNaN();
  });

  it('is written again in the indicator when a new bar comes, and says it may be', () => {
    const plugin = scriptIndicator(closedOnly);
    const config = { id: 'closedOnly', instanceId: 'a', params: {} };
    const prev = plugin.calculate(BARS.slice(0, 10), config);
    expect(prev.series![9]?.s0).toBeUndefined();
    const next = plugin.update!(BARS.slice(0, 11), config, prev, 10);
    expect(next!.series).toEqual(plugin.calculate(BARS.slice(0, 11), config).series);
    expect(next!.values.get(BARS[9].time)).toEqual(next!.series![9]);
    expect(next!.series![9]?.s0).toBe(1);
    const more = plugin.update!(BARS.slice(0, 15), config, next!, 10);
    expect(more!.series).toEqual(plugin.calculate(BARS.slice(0, 15), config).series);
    expect(plugin.revisesBefore!(config)).toBe(1);
  });

  it('is sent again by a worker when a new bar comes, and alone on a tick', () => {
    const posted: ScriptWorkerResponse[] = [];
    const handle = createScriptHandler([closedOnly as unknown as Script], (message) => posted.push(message));
    handle({ type: 'load', run: 1, seq: 1, script: 'closedOnly', params: {}, options: {}, bars: BARS.slice(0, 10) });
    handle({ type: 'next', run: 1, seq: 2, bar: BARS[10] });
    handle({ type: 'tick', run: 1, seq: 3, bar: BARS[10] });
    const [, next, tick] = posted as PatchResponse[];
    const whole = scriptIndicator(closedOnly).calculate(BARS.slice(0, 11), { id: 'closedOnly', instanceId: 'a', params: {} });
    expect([next.from, next.points]).toEqual([9, whole.series!.slice(9)]);
    expect([tick.from, tick.points]).toEqual([10, whole.series!.slice(10)]);
  });
});
