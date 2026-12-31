import { describe, expect, it } from 'vitest';
import type { DrawingPlugin, DrawingState, DrawingToolType, OHLCBar, ScreenArea, ViewportState } from '@tradecanvas/commons';
import { DrawingManager } from '../DrawingManager.js';
import { registerBuiltInDrawingTools } from '../tools/index.js';
import { isOffPlot, textRoom } from '../drawnArea.js';
import { setDrawingPlot } from '../drawingLook.js';
import { drawing } from './fixtures.js';

const PLOT = { x: 0, y: 0, width: 600, height: 300 };
/** A bar every 6 px, the plot in the middle of them: 250 bars off to the left of it, and more to the right. */
const viewport: ViewportState = {
  visibleRange: { from: 250, to: 350 },
  priceRange: { min: 100, max: 200 },
  barWidth: 5,
  barSpacing: 1,
  offset: 250 * 6,
  chartRect: PLOT,
};
const bars: OHLCBar[] = Array.from({ length: 700 }, (_, i) => ({ time: i, open: 150, high: 152, low: 148, close: 151, volume: 10 }));

/** The plot less its last pixels: a line that begins past its edge may still leave its round end there. */
const INNER = { x: 4, y: 4, width: PLOT.width - 8, height: PLOT.height - 8 };

/** The tools whose own label is kept on the plot: it goes with the shape, so the label is not held against them; their lines are. */
const PINNED: ReadonlySet<DrawingToolType> = new Set(['dateRange', 'priceRange', 'dateAndPriceRange', 'measure', 'infoLine', 'forecast', 'projection', 'trendLine', 'riskReward', 'fibRetracement', 'fibExtension', 'horizontalRay']);

/** The tools that stay by their points, or their lines, on one side at least: what a long-kept chart is full of. */
const BOUND: DrawingToolType[] = [
  'trendLine', 'arrow', 'infoLine', 'trendAngle', 'rectangle', 'rotatedRectangle', 'triangle', 'circle', 'ellipse', 'path', 'polyline', 'brush', 'highlighter',
  'parallelChannel', 'disjointChannel', 'flatTopBottom', 'verticalLine',
  'fibRetracement', 'fibExtension', 'fibChannel', 'fibCircles', 'fibArcs', 'fibWedge', 'gannBox', 'gannSquare',
  'xabcdPattern', 'abcdPattern', 'headAndShoulders', 'threeDrives', 'cypherPattern', 'elliottWave', 'elliottImpulse', 'elliottCorrection', 'elliottTriangle', 'elliottDoubleCombo', 'elliottTripleCombo',
  'dateRange', 'priceRange', 'dateAndPriceRange', 'measure', 'forecast', 'projection', 'riskReward',
  'text', 'note', 'callout', 'balloon', 'signpost', 'priceLabel', 'flag', 'arrowMark', 'icon',
];

function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** A context that keeps the box of each fill, stroke and text, and which were labels (a text, or the rounded box under one). */
function boxes(): { ctx: CanvasRenderingContext2D; painted: { area: ScreenArea; label: boolean }[] } {
  const painted: { area: ScreenArea; label: boolean }[] = [];
  let path: [number, number][] = [];
  let rounded = false;
  let shift = { x: 0, y: 0, turn: 0 };
  const stack: (typeof shift & { width: number; font: string; align: string })[] = [];
  const state: Record<string, unknown> = { lineWidth: 1, font: '12px sans', textAlign: 'left' };
  const at = (x: number, y: number): [number, number] => [shift.x + x * Math.cos(shift.turn) - y * Math.sin(shift.turn), shift.y + x * Math.sin(shift.turn) + y * Math.cos(shift.turn)];
  const note = (points: [number, number][], room: number, label = rounded) => {
    if (points.length === 0) return;
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    painted.push({ label, area: { left: Math.min(...xs) - room, right: Math.max(...xs) + room, top: Math.min(...ys) - room, bottom: Math.max(...ys) + room } });
  };
  const box = (x: number, y: number, w: number, h: number): [number, number][] => [at(x, y), at(x + w, y), at(x, y + h), at(x + w, y + h)];
  const words = (text: string, x: number, y: number) => {
    const size = Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? 12);
    const w = text.length * size * 0.6;
    const left = state.textAlign === 'center' ? x - w / 2 : state.textAlign === 'right' ? x - w : x;
    note(box(left, y - size, w, size * 2), 0, true);
  };
  const calls: Record<string, unknown> = {
    save: () => stack.push({ ...shift, width: Number(state.lineWidth), font: String(state.font), align: String(state.textAlign) }),
    restore: () => {
      const last = stack.pop();
      if (last) { shift = last; Object.assign(state, { lineWidth: last.width, font: last.font, textAlign: last.align }); }
    },
    translate: (x: number, y: number) => { const [a, b] = at(x, y); shift = { ...shift, x: a, y: b }; },
    rotate: (turn: number) => { shift = { ...shift, turn: shift.turn + turn }; },
    beginPath: () => { path = []; rounded = false; },
    moveTo: (x: number, y: number) => path.push(at(x, y)),
    lineTo: (x: number, y: number) => path.push(at(x, y)),
    quadraticCurveTo: (a: number, b: number, x: number, y: number) => path.push(at(a, b), at(x, y)),
    bezierCurveTo: (a: number, b: number, c: number, d: number, x: number, y: number) => path.push(at(a, b), at(c, d), at(x, y)),
    arcTo: (a: number, b: number, x: number, y: number) => path.push(at(a, b), at(x, y)),
    arc: (x: number, y: number, r: number) => path.push(...box(x - r, y - r, 2 * r, 2 * r)),
    ellipse: (x: number, y: number, a: number, b: number) => path.push(...box(x - a, y - b, 2 * a, 2 * b)),
    rect: (x: number, y: number, w: number, h: number) => path.push(...box(x, y, w, h)),
    roundRect: (x: number, y: number, w: number, h: number) => { rounded = true; path.push(...box(x, y, w, h)); },
    fill: () => note(path, 0),
    stroke: () => note(path, Number(state.lineWidth) / 2),
    fillRect: (x: number, y: number, w: number, h: number) => note(box(x, y, w, h), 0, false),
    strokeRect: (x: number, y: number, w: number, h: number) => note(box(x, y, w, h), Number(state.lineWidth) / 2, false),
    fillText: words,
    strokeText: words,
    measureText: (text: string) => ({ width: text.length * Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? 12) * 0.6 }),
    getTransform: () => ({ a: 1, d: 1, e: 0, f: 0 }),
    createLinearGradient: () => ({ addColorStop: () => undefined }),
  };
  const ctx = new Proxy(state, { get: (t, key) => (key in calls ? calls[key as string] : key in t ? t[key as string] : () => undefined), set: (t, key, value) => { t[key as string] = value; return true; } });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, painted };
}

function tools(): Map<DrawingToolType, DrawingPlugin> {
  const manager = new DrawingManager();
  registerBuiltInDrawingTools(manager);
  manager.setDataGetter(() => bars);
  return (manager as unknown as { registry: Map<DrawingToolType, DrawingPlugin> }).registry;
}

/** A drawing of `plugin`'s somewhere on or about the plot, its options and its look drawn by lot. */
function anyDrawing(plugin: DrawingPlugin, random: () => number): DrawingState {
  const { descriptor } = plugin;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const time = 5 + random() * 640;
  const price = -350 + random() * 1000;
  const wide = pick([4, 20, 60]);
  const tall = pick([3, 20, 80]);
  const options = Object.fromEntries(Object.entries(descriptor.options ?? {}).flatMap(([key, def]) => {
    if (def.kind === 'boolean') return [[key, random() < 0.5]];
    if (def.kind === 'choice') return [[key, pick(def.choices).value]];
    if (def.kind === 'levels') return [[key, def.default.map((level) => ({ ...level, visible: random() < 0.7 }))]];
    return [];
  }));
  return drawing(descriptor.type, Array.from({ length: descriptor.creation === 'freehand' ? 20 : Math.max(1, descriptor.requiredAnchors) }, () => ({ time: Math.round(time + random() * wide), price: price + random() * tall })), {
    options,
    style: {
      color: '#4c8dff', lineWidth: pick([1, 2, 6]), lineStyle: pick(['solid', 'dashed']), fillColor: '#4c8dff22',
      ...(descriptor.text && random() < 0.6 ? { text: pick(['Buy here', 'A long line of words about this price\nand another under it', 'x\n'.repeat(12)]), fontSize: pick([10, 24]), textAlign: pick(['left', 'center', 'right']), textVAlign: pick(['top', 'middle', 'bottom']) } : {}),
    } as DrawingState['style'],
  });
}

describe('what a tool says it can draw on', () => {
  const registry = tools();

  it('is told by every tool that keeps by its points', () => {
    const silent = BOUND.filter((type) => !registry.get(type)?.area?.(drawing(type, Array.from({ length: Math.max(2, registry.get(type)!.descriptor.requiredAnchors) }, (_, i) => ({ time: 300 + i, price: 150 + i }))), viewport));
    expect(silent).toEqual([]);
  });

  it.each([...registry.keys()])('%s: off the plot, it would have drawn nothing on it', (type) => {
    const plugin = registry.get(type)!;
    const random = seeded(type.length * 7919 + type.charCodeAt(0));
    let off = 0;
    for (let i = 0; i < 400; i++) {
      const state = anyDrawing(plugin, random);
      const area = plugin.area?.(state, viewport);
      if (!area || !isOffPlot(area, PLOT)) continue;
      off++;
      const { ctx, painted } = boxes();
      setDrawingPlot(null);
      plugin.render(ctx, state, viewport, true);
      const seen = painted.filter((p) => !isOffPlot(p.area, INNER) && !(p.label && PINNED.has(type)));
      expect(seen, JSON.stringify({ state, area })).toEqual([]);
    }
    if (BOUND.includes(type)) expect(off).toBeGreaterThan(20);
  });

  it('is never told by a drawing kept to the screen', () => {
    for (const type of ['anchoredText', 'anchoredNote'] as const) {
      expect(registry.get(type)!.area!(drawing(type, [{ time: 0.5, price: 0.5 }]), viewport)).toBeNull();
    }
  });

  it('keeps a drawing with no place on the scale', () => {
    const area = registry.get('trendLine')!.area!(drawing('trendLine', [{ time: 300, price: NaN }, { time: 310, price: NaN }]), viewport)!;
    expect(isOffPlot(area, PLOT)).toBe(false);
  });

  it('gives a text the room of its longest line', () => {
    const with_ = (text: string) => textRoom(drawing('text', [], { style: { color: '#fff', lineWidth: 1, lineStyle: 'solid', text, fontSize: 10 } as DrawingState['style'] }));
    expect(with_('')).toBe(0);
    expect(with_('ab\nabcdef\nabc')).toBeCloseTo(with_('abcdef'));
    expect(with_('a\nb\nc\nd')).toBeCloseTo(with_('abcd'));
  });
});
