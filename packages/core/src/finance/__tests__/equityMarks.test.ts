import { describe, it, expect } from 'vitest';
import { DARK_THEME } from '@tradecanvas/commons';
import type { EquityCurveOptions } from '@tradecanvas/commons';
import { computeEquityLayout, equityPointAt, renderEquityCurve } from '../EquityCurveRenderer.js';

interface Call { name: string; args: number[]; fillStyle: unknown; strokeStyle: unknown }

/** A canvas stand-in that keeps every call with the fill and stroke it was made with. */
function recorder(): { ctx: CanvasRenderingContext2D; calls: Call[] } {
  const calls: Call[] = [];
  const state: Record<string | symbol, unknown> = { font: '10px sans-serif' };
  const ctx = new Proxy(state, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      if (prop === 'measureText') return (t: string) => ({ width: String(t).length * 6 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop: () => undefined });
      return (...args: number[]) => {
        calls.push({ name: String(prop), args, fillStyle: target.fillStyle, strokeStyle: target.strokeStyle });
      };
    },
    set: (target, prop, value) => {
      target[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

const measure = (text: string) => text.length * 6;
const data = [{ time: 0, value: 100 }, { time: 1000, value: 140 }, { time: 2000, value: 110 }, { time: 4000, value: 130 }];
const WIDTH = 600;
const HEIGHT = 300;
const { plot } = computeEquityLayout({ data }, WIDTH, HEIGHT, measure);
const xOf = (time: number) => plot.x + (time / 4000) * plot.width;

const draw = (options: Partial<EquityCurveOptions>, pointer: { x: number; y: number } | null = null): Call[] => {
  const { ctx, calls } = recorder();
  renderEquityCurve(ctx, WIDTH, HEIGHT, { data, ...options }, DARK_THEME, pointer);
  return calls;
};
const written = (calls: Call[]) => calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0]));
/** The lines drawn from the plot's top to its bottom, by where they stand. */
const uprights = (calls: Call[], color: string) => calls.filter((c) => c.name === 'lineTo' && c.strokeStyle === color && c.args[1] === plot.y + plot.height).map((c) => c.args[0]);
const tints = (calls: Call[], color: string) => calls.filter((c) => c.name === 'fillRect' && c.fillStyle === color).map((c) => c.args);

describe('marks on an equity curve', () => {
  it('draws a line up the plot at the time, with its name beside it', () => {
    const calls = draw({ marks: [{ time: 1000, label: 'Rebalance', color: '#e0a030' }] });
    const [x] = uprights(calls, '#e0a030');
    expect(Math.abs(x - xOf(1000))).toBeLessThanOrEqual(1);
    const name = calls.find((c) => c.name === 'fillText' && String(c.args[0]) === 'Rebalance')!;
    expect(name.args[1]).toBeGreaterThan(x);
    expect(name.args[2]).toBeGreaterThanOrEqual(plot.y);
  });

  it('leaves out a mark before the curve, after it, or at no time', () => {
    const calls = draw({ marks: [-1, 4001, NaN].map((time) => ({ time, label: `at ${time}`, color: '#e0a030' })) });
    expect(uprights(calls, '#e0a030')).toEqual([]);
    expect(written(calls).some((t) => t.startsWith('at '))).toBe(false);
  });

  it('writes the name on the other side of a mark at the right end', () => {
    const calls = draw({ marks: [{ time: 4000, label: 'Rebalance' }] });
    const name = calls.find((c) => c.name === 'fillText' && String(c.args[0]) === 'Rebalance')!;
    expect(name.args[1]).toBeLessThan(plot.x + plot.width);
  });

  it('keeps every line but leaves out names that have no room', () => {
    const marks = Array.from({ length: 200 }, (_, i) => ({ time: i * 20, label: `Rebalance ${i}`, color: '#e0a030' }));
    const calls = draw({ marks });
    expect(uprights(calls, '#e0a030')).toHaveLength(200);
    const names = written(calls).filter((t) => t.startsWith('Rebalance'));
    expect(names.length).toBeGreaterThan(0);
    expect(names.length).toBeLessThan(200);
  });

  it('names the mark at the point read out', () => {
    const marks = [{ time: 1000, label: 'Rebalance' }];
    const count = (pointer: { x: number; y: number }) => written(draw({ marks }, pointer)).filter((t) => t === 'Rebalance').length;
    expect(count({ x: xOf(1000), y: 100 })).toBe(2);
    expect(count({ x: xOf(2000), y: 100 })).toBe(1);
  });

  it('names a mark between two points far apart as the pointer comes to it', () => {
    const calls = draw({ marks: [{ time: 3100, label: 'Deposit' }] }, { x: xOf(3100) + 1, y: 100 });
    expect(written(calls).filter((t) => t === 'Deposit')).toHaveLength(2);
  });
});

describe('spans on an equity curve', () => {
  it('tints the plot between two times, either way round, with its name', () => {
    for (const [from, to] of [[1000, 2000], [2000, 1000]]) {
      const calls = draw({ spans: [{ from, to, color: 'rgba(1, 2, 3, 0.2)', label: 'Fall' }] });
      const [[x, y, width, height]] = tints(calls, 'rgba(1, 2, 3, 0.2)');
      expect(x).toBeCloseTo(xOf(1000), 5);
      expect(x + width).toBeCloseTo(xOf(2000), 5);
      expect([y, height]).toEqual([plot.y, plot.height]);
      expect(written(calls)).toContain('Fall');
    }
  });

  it('runs to the end of the curve with no `to`, and is cut at the plot', () => {
    const [open] = tints(draw({ spans: [{ from: 2000, color: '#111' }] }), '#111');
    expect(open[0] + open[2]).toBeCloseTo(plot.x + plot.width, 5);
    const [wide] = tints(draw({ spans: [{ from: -5000, to: 9000, color: '#111' }] }), '#111');
    expect(wide[0]).toBeCloseTo(plot.x, 5);
    expect(wide[2]).toBeCloseTo(plot.width, 5);
  });

  it('draws none for a span outside the curve or with an edge that is no number', () => {
    const spans = [{ from: 5000, to: 6000 }, { from: NaN, to: 1000 }, { from: 0, to: NaN }, { from: 6000 }].map((s) => ({ ...s, color: '#111', label: 'Gone' }));
    const calls = draw({ spans });
    expect(tints(calls, '#111')).toEqual([]);
    expect(written(calls)).not.toContain('Gone');
  });

  it('leaves out a name wider than its span', () => {
    expect(written(draw({ spans: [{ from: 1000, to: 1100, label: 'A long fall of the account' }] })).join()).not.toContain('A long');
  });
});

describe('equityPointAt', () => {
  const layout = computeEquityLayout({ data }, WIDTH, HEIGHT, measure);

  it('is the point nearest in time, whatever order they come in', () => {
    expect(equityPointAt(data, layout, xOf(1100))).toBe(data[1]);
    expect(equityPointAt([...data].reverse(), layout, xOf(1100))).toBe(data[1]);
  });

  it('is none beside the plot', () => {
    expect(equityPointAt(data, layout, plot.x - 1)).toBeNull();
    expect(equityPointAt(data, layout, plot.x + plot.width + 1)).toBeNull();
  });
});
