import { describe, expect, it } from 'vitest';
import { DARK_THEME } from '@tradecanvas/commons';
import { drawTooltip, groundInk, layoutLegend, zeroInk } from '../chartKit.js';
import { fade, fillBar, traceRingPart, webInk } from '../marks.js';

interface Call {
  name: string;
  args: unknown[];
}

/** A canvas stand-in that keeps every call; without `roundRect` when asked, as an older browser is. */
function recorder(rounds = true): { ctx: CanvasRenderingContext2D; calls: Call[] } {
  const calls: Call[] = [];
  const ctx = new Proxy({ font: '' } as Record<string | symbol, unknown>, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      if (prop === 'roundRect' && !rounds) return undefined;
      if (prop === 'measureText') return (t: string) => ({ width: t.length * 6 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop: (...args: unknown[]) => calls.push({ name: 'stop', args }) });
      return (...args: unknown[]) => void calls.push({ name: String(prop), args });
    },
    set: (target, prop, value) => {
      target[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

const bar = { x: 10, y: 20, width: 30, height: 40 };

describe('a bar', () => {
  it('is rounded at the end its value is at, and square at its foot', () => {
    const cornersOf = (end: Parameters<typeof fillBar>[2]) => {
      const { ctx, calls } = recorder();
      fillBar(ctx, bar, end);
      return calls.find((c) => c.name === 'roundRect')!.args[4];
    };
    expect(cornersOf('top')).toEqual([3, 3, 0, 0]);
    expect(cornersOf('bottom')).toEqual([0, 0, 3, 3]);
    expect(cornersOf('left')).toEqual([3, 0, 0, 3]);
    expect(cornersOf('right')).toEqual([0, 3, 3, 0]);
    expect(cornersOf('all')).toEqual([3, 3, 3, 3]);
  });

  it('is a plain rectangle when it is a sliver, and where the canvas rounds none', () => {
    const sliver = recorder();
    fillBar(sliver.ctx, { ...bar, width: 1 }, 'top');
    expect(sliver.calls).toEqual([{ name: 'fillRect', args: [10, 20, 1, 40] }]);
    const old = recorder(false);
    fillBar(old.ctx, bar, 'top');
    expect(old.calls).toEqual([{ name: 'fillRect', args: [10, 20, 30, 40] }]);
  });
});

describe('an area’s colour', () => {
  it('fades to itself at no strength, whichever way it is written', () => {
    for (const color of ['#0af', 'rgb(0, 170, 255)']) {
      const { ctx, calls } = recorder();
      fade(ctx, 0, 100, color, 0.3);
      expect(calls.map((c) => c.args)).toEqual([[0, 'rgba(0, 170, 255, 0.3)'], [1, 'rgba(0, 170, 255, 0)']]);
    }
  });

  it('comes to nothing for a colour it cannot read', () => {
    const { ctx, calls } = recorder();
    fade(ctx, 0, 100, 'rebeccapurple', 0.3);
    expect(calls.at(-1)!.args).toEqual([1, 'transparent']);
  });
});

describe('an area on both sides of its foot', () => {
  it('is as strong at either edge, and comes to nothing at the foot', () => {
    const { ctx, calls } = recorder();
    fade(ctx, 0, 100, '#0af', 0.3, 40);
    expect(calls.map((c) => c.args)).toEqual([[0, 'rgba(0, 170, 255, 0.3)'], [0.4, 'rgba(0, 170, 255, 0)'], [1, 'rgba(0, 170, 255, 0.3)']]);
  });

  it('is left out, not the chart with it, for a colour the canvas does not know', () => {
    const throwing = { createLinearGradient: () => ({ addColorStop: () => { throw new SyntaxError('no colour'); } }) } as unknown as CanvasRenderingContext2D;
    expect(fade(throwing, 0, 100, 'var(--up)')).toBe('transparent');
  });
});

describe('an ink between the ground and the text', () => {
  it('is the theme’s own where the ground can’t be mixed, so the mark still shows', () => {
    for (const background of ['transparent', 'white', 'hsl(220 10% 8%)', 'rgba(0, 0, 0, 0.2)']) {
      const theme = { ...DARK_THEME, background };
      expect(groundInk(theme, 0.36, theme.textSecondary)).toBe(theme.textSecondary);
      expect(zeroInk(theme)).toBe(theme.axisLine);
      expect(webInk(theme)).toBe(theme.grid);
    }
    expect(zeroInk(DARK_THEME)).not.toBe(DARK_THEME.background);
  });
});

describe('a ring’s part', () => {
  const ring = { cx: 100, cy: 100, inner: 50, outer: 80 };
  const arcs = (calls: Call[]) => calls.filter((c) => c.name === 'arc').map((c) => c.args as number[]);

  it('stands as far in from its angle at its inner rim as at its outer', () => {
    const { ctx, calls } = recorder();
    traceRingPart(ctx, { ...ring, start: 0, end: 1 }, 2, 3);
    const [first, outer, , , inner] = arcs(calls);
    // The part starts along the x axis: the corners' centres are half the gap and a corner off it.
    expect(first[1] - 100).toBeCloseTo(4);
    expect(outer[2]).toBe(80);
    expect(inner[2]).toBe(50);
    const last = arcs(calls).at(-1)!;
    expect(last[1] - 100).toBeCloseTo(4);
  });

  it('is cut straight when it is too thin, and is whole when it is the whole ring', () => {
    for (const [start, end] of [[0, 0.02], [0, Math.PI * 2]]) {
      const { ctx, calls } = recorder();
      expect(traceRingPart(ctx, { ...ring, start, end })).toBe(false);
      expect(arcs(calls)).toEqual([[100, 100, 80, start, end], [100, 100, 50, end, start, true]]);
    }
  });
});

describe('the card by the pointer', () => {
  it('writes a name at its left and the figure at its right, in line with the others', () => {
    const { ctx, calls } = recorder();
    drawTooltip(ctx, [{ text: 'May', bold: true }, { label: 'Stocks', text: '48', color: '#0af' }, { label: '', text: '100' }], { x: 20, y: 20 }, { x: 0, y: 0, width: 400, height: 300 }, DARK_THEME);
    const at = new Map(calls.filter((c) => c.name === 'fillText').map((c) => [c.args[0], c.args[1] as number]));
    expect(at.get('48')).toBe(at.get('100'));
    expect(at.get('48')!).toBeGreaterThan(at.get('Stocks')!);
    // The heading starts at the card's edge, over the swatch.
    expect(at.get('May')!).toBeLessThan(at.get('Stocks')!);
    expect(at.has('Stocks: 48')).toBe(false);
  });
});

describe('a legend with figures', () => {
  const measure = (text: string) => text.length * 6;
  const items = [{ label: 'Stocks', color: '#0af', figure: '52%' }, { label: 'Gold', color: '#fa0', figure: '7%' }];

  it('cuts a name too long for its column before the figure', () => {
    const long = [{ label: 'Real estate fund of the north', color: '#0af', figure: '52%' }, { label: 'Gold', color: '#fa0', figure: '7%' }];
    const [name, short] = layoutLegend(long, 120, measure, true).items;
    expect(name.label.endsWith('…')).toBe(true);
    expect(measure(name.label)).toBeLessThan(name.figureX! - measure('52%'));
    expect(name.figureX).toBe(120);
    expect(short.label).toBe('Gold');
  });

  it('gives a figure room after its name, and in a column ends them in line', () => {
    const row = layoutLegend(items, 1000, measure);
    const bare = layoutLegend(items.map(({ label, color }) => ({ label, color })), 1000, measure);
    expect(row.items[1].x).toBeGreaterThan(bare.items[1].x);
    const column = layoutLegend(items, 1000, measure, true);
    expect(column.items.map((i) => i.x)).toEqual([0, 0]);
    expect(column.items[0].figureX).toBe(column.items[1].figureX);
    expect(column.items[0].figureX!).toBeGreaterThan(measure('Stocks') + measure('52%'));
  });
});
