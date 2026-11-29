import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlot, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { drawnKeys, plotColor, renderPlots, valuePlots } from '../plots.js';
import { defineIndicator } from '../defineIndicator.js';
import { IndicatorEngine } from '../IndicatorEngine.js';

const out = (series: (IndicatorValue | null)[]): IndicatorOutput => ({
  values: new Map(series.flatMap((v, i) => (v ? [[i, v] as [number, IndicatorValue]] : []))),
  series,
});

interface Shape { kind: 'fill' | 'stroke'; color: string; points: { x: number; y: number }[]; rects: { x: number; y: number; w: number; h: number }[] }

/** Records each fill and stroke: its colour, the points and the rectangles of its path. */
function recorder() {
  const shapes: Shape[] = [];
  let points: Shape['points'] = [];
  let rects: Shape['rects'] = [];
  let fill = '';
  let stroke = '';
  const ctx = {
    set fillStyle(c: string) { fill = c; }, get fillStyle() { return fill; },
    set strokeStyle(c: string) { stroke = c; }, get strokeStyle() { return stroke; },
    lineWidth: 1, globalAlpha: 1, lineCap: 'butt', lineJoin: 'miter',
    beginPath() { points = []; rects = []; },
    moveTo(x: number, y: number) { points.push({ x, y }); },
    lineTo(x: number, y: number) { points.push({ x, y }); },
    arc(x: number, y: number) { points.push({ x, y }); },
    rect(x: number, y: number, w: number, h: number) { rects.push({ x, y, w, h }); },
    fillRect(x: number, y: number, w: number, h: number) { shapes.push({ kind: 'fill', color: fill, points: [], rects: [{ x, y, w, h }] }); },
    closePath() {},
    fill() { shapes.push({ kind: 'fill', color: fill, points, rects }); points = []; rects = []; },
    stroke() { shapes.push({ kind: 'stroke', color: stroke, points, rects }); points = []; },
    setLineDash() {},
    save() {}, restore() {},
  } as unknown as CanvasRenderingContext2D;
  return { ctx, shapes };
}

// 10 px per bar; prices 0..100 over y 0..100; a pane 100 px high from y 0.
const BARS = [0, 1, 2, 3].map((time) => ({ time, open: 50, high: 60, low: 40, close: 55, volume: 1 }));
const viewport = {
  visibleRange: { from: 0, to: 3 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 40, height: 100 }, data: BARS,
} as ViewportState;
const style = { colors: ['#base', '#red', '#green'], lineWidths: [1.5], opacity: 1 };

describe('a plot coloured bar by bar (colorBy)', () => {
  const plot: IndicatorPlot = { key: 'v', title: 'V', color: 0, kind: 'histogram', colorBy: 'vc' };

  it('draws each bar in the colour its field names, a bar without one in its own', () => {
    const { ctx, shapes } = recorder();
    renderPlots(ctx, out([{ v: 10, vc: 1 }, { v: 20, vc: 2 }, { v: 30 }, { v: 40, vc: 1 }]), viewport, style, [plot]);
    const barsIn = (color: string) => shapes.filter((s) => s.color === color).reduce((n, s) => n + s.rects.length, 0);
    expect(barsIn('#red')).toBe(2);
    expect(barsIn('#green')).toBe(1);
    expect(barsIn('#base')).toBe(1);
  });

  it('reads a field that names no colour as its own colour', () => {
    const { ctx, shapes } = recorder();
    renderPlots(ctx, out([{ v: 10, vc: 7 }, { v: 20, vc: -1 }, { v: 30, vc: 0.5 }, null]), viewport, style, [plot]);
    expect(new Set(shapes.filter((s) => s.rects.length > 0).map((s) => s.color))).toEqual(new Set(['#base']));
  });

  it('gives a line segment the colour of the bar it ends on', () => {
    const { ctx, shapes } = recorder();
    const line: IndicatorPlot = { key: 'v', title: 'V', color: 0, colorBy: 'vc' };
    renderPlots(ctx, out([{ v: 10 }, { v: 20, vc: 1 }, { v: 30, vc: 1 }, { v: 40, vc: 2 }]), viewport, style, [line]);
    const colors = shapes.filter((s) => s.kind === 'stroke' && s.points.length > 0).map((s) => s.color);
    expect(colors).toContain('#red');
    expect(colors).toContain('#green');
    expect(colors).not.toContain('#base');
  });

  it('names the colour of the bar asked for, for legends', () => {
    expect(plotColor(plot, style, { v: 1, vc: 2 })).toBe('#green');
    expect(plotColor(plot, style, { v: 1 })).toBe('#base');
    expect(plotColor(plot, style, null)).toBe('#base');
  });
});

describe('a fill coloured bar by bar', () => {
  it('shades each stretch between two bars in the colour of the bar it ends on', () => {
    const { ctx, shapes } = recorder();
    const plots: IndicatorPlot[] = [{ key: 'a', title: 'A', color: 0 }, { key: 'b', title: 'B', color: 0 }];
    const series = out([{ a: 60, b: 40 }, { a: 60, b: 40, fc: 1 }, { a: 60, b: 40, fc: 2 }, { a: 60, b: 40, fc: 2 }]);
    renderPlots(ctx, series, viewport, style, plots, [{ between: ['a', 'b'], color: 0, colorBy: 'fc', opacity: 1 }]);
    const fills = shapes.filter((s) => s.kind === 'fill' && s.points.length > 0);
    const red = fills.filter((s) => s.color.startsWith('#red') || s.color.includes('red'));
    const green = fills.filter((s) => s.color.includes('green'));
    expect(red).toHaveLength(1);
    expect(green).toHaveLength(1);
    // Red covers bars 0 to 1, green bars 1 to 3: they meet at bar 1, no gap between.
    const xs = (s: Shape) => s.points.map((p) => p.x);
    expect(Math.max(...xs(red[0]))).toBe(Math.min(...xs(green[0])));
  });
});

describe('the strength of a background plot', () => {
  const shade = (plot: IndicatorPlot, colors: string[]) => {
    const { ctx, shapes } = recorder();
    renderPlots(ctx, out([{ bg: 1 }, null, null, null]), viewport, { ...style, colors }, [plot]);
    return shapes.find((s) => s.rects.length > 0)?.color;
  };
  const plot: IndicatorPlot = { key: 'bg', title: 'Background', color: 0, kind: 'background' };

  it('is faint for a plain colour, its own for a see-through one, times its opacity', () => {
    expect(shade(plot, ['#22c55e'])).toBe('rgba(34, 197, 94, 0.1)');
    expect(shade({ ...plot, opacity: 1 }, ['#22c55e1f'])).toBe('rgba(34, 197, 94, 0.122)');
    expect(shade(plot, ['#22c55e80'])).toBe('rgba(34, 197, 94, 0.05)');
    expect(shade({ ...plot, opacity: 1 }, ['#22c55e'])).toBe('rgba(34, 197, 94, 1)');
  });
});

describe('a background plot', () => {
  const plot: IndicatorPlot = { key: 'bg', title: 'Background', color: 0, kind: 'background', colorBy: 'bgc' };

  it('shades the whole height of the pane behind each bar with a value', () => {
    const { ctx, shapes } = recorder();
    renderPlots(ctx, out([{ bg: 1, bgc: 1 }, null, { bg: 1, bgc: 2 }, { bg: 1, bgc: 2 }]), viewport, style, [plot]);
    const rects = shapes.flatMap((s) => s.rects.map((r) => ({ ...r, color: s.color })));
    expect(rects).toHaveLength(3);
    expect(rects.every((r) => r.y === 0 && r.h === 100)).toBe(true);
    // Each bar's whole slot, so neighbours meet.
    expect(rects.every((r) => r.w === 10)).toBe(true);
    expect(rects.filter((r) => r.color === '#red')).toHaveLength(1);
  });

  it('is no value: not on the scale, not in the legend', () => {
    expect(drawnKeys({ plots: [plot, { key: 'v', title: 'V', color: 0 }] })).toEqual(['v']);
    expect(valuePlots([plot]).map((p) => p.key)).toEqual([]);
  });
});

describe('marks at the top or the bottom of a pane', () => {
  it('sit at the pane\'s edge, in a pane of its own as on the prices, and are not on the scale', () => {
    const top: IndicatorPlot = { key: 't', title: 'T', color: 0, kind: 'markers', position: 'top', shape: 'square' };
    const bottom: IndicatorPlot = { key: 'b', title: 'B', color: 0, kind: 'markers', position: 'bottom', shape: 'square' };
    for (const pricePane of [true, false]) {
      const { ctx, shapes } = recorder();
      renderPlots(ctx, out([{ t: 1, b: 1 }, null, null, null]), viewport, style, [top, bottom], [], pricePane);
      const ys = shapes.map((s) => s.points.reduce((sum, p) => sum + p.y, 0) / s.points.length);
      expect(ys[0]).toBeLessThan(15);
      expect(ys[1]).toBeGreaterThan(85);
      expect(drawnKeys({ plots: [top, bottom] }, pricePane)).toEqual([]);
    }
  });

  it('take true from defineIndicator in a pane of its own', () => {
    const plugin = defineIndicator({
      id: 'edges',
      name: 'Edges',
      plots: [{ key: 'x', title: 'X', color: 0, kind: 'markers', position: 'top' }],
      calculate: ({ bars }) => ({ x: bars.close.map((_, i) => i % 2 === 0) }),
    });
    const output = plugin.calculate(BARS, { id: 'edges', instanceId: 'e', params: {} });
    expect(output.series?.[0]?.x).toBe(1);
    expect(output.series?.[1]).toBeNull();
  });
});

describe('a fill in a colour that is see-through of its own', () => {
  it('keeps that colour\'s strength, times the fill\'s', () => {
    const { ctx, shapes } = recorder();
    const plots: IndicatorPlot[] = [{ key: 'a', title: 'A', color: 0 }, { key: 'b', title: 'B', color: 0 }];
    const series = out([{ a: 60, b: 40 }, { a: 60, b: 40 }, null, null]);
    renderPlots(ctx, series, viewport, { ...style, colors: ['#ff000080'] }, plots, [{ between: ['a', 'b'], color: 0, opacity: 0.5 }]);
    const fill = shapes.find((s) => s.kind === 'fill' && s.points.length > 0);
    expect(fill?.color).toBe('rgba(255, 0, 0, 0.251)');
  });
});

describe('colours an output names by itself (paletteBy)', () => {
  it('draw each bar in the palette colour its field names, over colorBy, else as colorBy says', () => {
    const { ctx, shapes } = recorder();
    const plot: IndicatorPlot = { key: 'v', title: 'V', color: 0, kind: 'histogram', colorBy: 'vc', paletteBy: 'vp' };
    const series = out([{ v: 1, vp: 0, vc: 1 }, { v: 2, vp: 1 }, { v: 3, vp: 9, vc: 2 }, { v: 4 }]);
    renderPlots(ctx, { ...series, palette: ['#00ffaa', '#aa00ff'] }, viewport, style, [plot]);
    const barsIn = (color: string) => shapes.filter((s) => s.color === color).reduce((n, s) => n + s.rects.length, 0);
    expect(barsIn('#00ffaa')).toBe(1);
    expect(barsIn('#aa00ff')).toBe(1);
    expect(barsIn('#green')).toBe(1);
    expect(barsIn('#base')).toBe(1);
    expect(plotColor(plot, style, { v: 1, vp: 1 }, ['#00ffaa', '#aa00ff'])).toBe('#aa00ff');
    expect(plotColor(plot, style, { v: 1, vp: 1 })).toBe('#base');
  });
});

describe('backgrounds are drawn behind', () => {
  const shaded = (id: string, placement: 'overlay' | 'panel') => defineIndicator({
    id,
    name: id,
    placement,
    plots: [
      { key: 'bg', title: 'Background', color: 1, kind: 'background' },
      { key: 'v', title: 'V', color: 0 },
    ],
    calculate: ({ bars }) => ({ bg: bars.close.map(() => 1), v: bars.close }),
  });

  it('on the prices: the backgrounds in a pass of their own, the rest without them', () => {
    const engine = new IndicatorEngine();
    engine.register(shaded('over', 'overlay'));
    engine.addIndicator('over', {}, BARS);
    const behind = recorder();
    for (const draw of engine.overlayDraws(viewport, undefined, 'background')) draw(behind.ctx);
    expect(behind.shapes.some((s) => s.rects.length > 0)).toBe(true);
    expect(behind.shapes.some((s) => s.kind === 'stroke' && s.points.length > 0)).toBe(false);
    const front = recorder();
    for (const draw of engine.overlayDraws(viewport)) draw(front.ctx);
    expect(front.shapes.some((s) => s.rects.length > 0)).toBe(false);
    expect(front.shapes.some((s) => s.kind === 'stroke' && s.points.length > 0)).toBe(true);
  });

  it('in a pane: the backgrounds asked for apart', () => {
    const engine = new IndicatorEngine();
    engine.register(shaded('pane', 'panel'));
    const id = engine.addIndicator('pane', {}, BARS);
    const behind = recorder();
    engine.renderPanel(behind.ctx, id, viewport, 'background');
    expect(behind.shapes.some((s) => s.rects.length > 0)).toBe(true);
    expect(behind.shapes.some((s) => s.kind === 'stroke' && s.points.length > 0)).toBe(false);
    const front = recorder();
    engine.renderPanel(front.ctx, id, viewport);
    expect(front.shapes.some((s) => s.rects.length > 0)).toBe(false);
  });

  it('an indicator with no background is drawn whole in the front pass, and not in the one behind', () => {
    const engine = new IndicatorEngine();
    engine.register(defineIndicator({ id: 'plain', name: 'Plain', placement: 'overlay', plots: [{ key: 'v', title: 'V', color: 0 }], calculate: ({ bars }) => ({ v: bars.close }) }));
    engine.addIndicator('plain', {}, BARS);
    expect(engine.overlayDraws(viewport, undefined, 'background')).toHaveLength(0);
    expect(engine.overlayDraws(viewport)).toHaveLength(1);
  });
});


describe('a fill coloured bar by bar, panned', () => {
  it('shades the stretch that ends on the first bar in view, from the bar before it', () => {
    const { ctx, shapes } = recorder();
    const plots: IndicatorPlot[] = [{ key: 'a', title: 'A', color: 0 }, { key: 'b', title: 'B', color: 0 }];
    const series = out([{ a: 60, b: 40, fc: 1 }, { a: 60, b: 40, fc: 1 }, { a: 60, b: 40, fc: 1 }, { a: 60, b: 40, fc: 1 }]);
    const panned = { ...viewport, visibleRange: { from: 1, to: 3 } } as ViewportState;
    renderPlots(ctx, series, panned, style, plots, [{ between: ['a', 'b'], color: 0, colorBy: 'fc', opacity: 1 }]);
    const fill = shapes.find((s) => s.kind === 'fill' && s.points.length > 0)!;
    // Its left edge is bar 0's x, off the view's left: no gap at the edge.
    expect(Math.min(...fill.points.map((p) => p.x))).toBe(4);
  });
});

describe('an area plot', () => {
  const plot: IndicatorPlot = { key: 'v', title: 'V', color: 0, kind: 'area' };

  it('draws its line and shades down to zero under it, faintly', () => {
    const { ctx, shapes } = recorder();
    renderPlots(ctx, out([{ v: 60 }, { v: 70 }, { v: 65 }, null]), viewport, { ...style, colors: ['#2962ff'] }, [plot]);
    const line = shapes.find((s) => s.kind === 'stroke' && s.points.length > 0)!;
    expect(line.color).toBe('#2962ff');
    const shade = shapes.find((s) => s.kind === 'fill' && s.points.length > 0)!;
    // From the line down to zero (y 100), the base colour faint.
    expect(Math.max(...shade.points.map((p) => p.y))).toBe(100);
    expect(Math.min(...shade.points.map((p) => p.y))).toBe(30);
    expect(shade.color).toBe('rgba(41, 98, 255, 0.2)');
  });

  it('is a value: on the scale and in the legend', () => {
    expect(drawnKeys({ plots: [plot] })).toEqual(['v']);
    expect(valuePlots([plot]).map((p) => p.key)).toEqual(['v']);
  });
});

describe('a barColor plot', () => {
  const plot: IndicatorPlot = { key: 'bc', title: 'Bars', color: 0, kind: 'barColor', colorBy: 'bcc' };
  const ohlc = [
    { time: 0, open: 50, high: 60, low: 40, close: 55, volume: 1 },
    { time: 1, open: 55, high: 70, low: 45, close: 50, volume: 1 },
    { time: 2, open: 50, high: 80, low: 30, close: 70, volume: 1 },
    { time: 3, open: 70, high: 75, low: 65, close: 72, volume: 1 },
  ];
  const onBars = { ...viewport, data: ohlc } as ViewportState;
  const identity = (ctx: CanvasRenderingContext2D) =>
    Object.assign(ctx, { getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), setTransform: () => {} });

  it('paints over the candles it has a value at, wick and body, in their colours', () => {
    const { ctx, shapes } = recorder();
    renderPlots(identity(ctx), out([{ bc: 1, bcc: 1 }, null, { bc: 1, bcc: 2 }, null]), onBars, style, [plot], [], true, undefined, 'candle');
    const painted = shapes.filter((s) => s.rects.length > 0);
    expect(painted.map((s) => s.color).sort()).toEqual(['#green', '#red']);
    // Bar 2: its wick from the high (y 20) to the low (y 70), its body from the close (30) to the open (50).
    const bar2 = painted.find((s) => s.color === '#green')!.rects;
    expect(bar2.some((r) => r.y === 20 && r.h === 50)).toBe(true);
    expect(bar2.some((r) => r.y === 30 && r.h === 20 && r.w === 7)).toBe(true);
  });

  it('paints an OHLC bar as a stem and its two ticks', () => {
    const { ctx, shapes } = recorder();
    renderPlots(identity(ctx), out([{ bc: 1 }, null, null, null]), onBars, style, [plot], [], true, undefined, 'bar');
    expect(shapes.find((s) => s.rects.length > 0)!.rects).toHaveLength(3);
  });

  it('paints nothing where the chart draws no bars of its own (a line, Renko), and is no value', () => {
    const { ctx, shapes } = recorder();
    renderPlots(identity(ctx), out([{ bc: 1 }, null, null, null]), onBars, style, [plot], [], true);
    expect(shapes).toEqual([]);
    expect(drawnKeys({ plots: [plot] })).toEqual([]);
    expect(valuePlots([plot])).toEqual([]);
  });
});

describe('bars painted and areas, at their edges', () => {
  const identity = (ctx: CanvasRenderingContext2D) =>
    Object.assign(ctx, { getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), setTransform: () => {} });
  const ohlc = [0, 1, 2, 3].map((time) => ({ time, open: 50, high: 60, low: 40, close: 55, volume: 1 }));

  it('paints nothing zoomed out below a pixel a bar, where a column holds several bars', () => {
    const { ctx, shapes } = recorder();
    const dense = { ...viewport, barWidth: 0.4, barSpacing: 0.1, data: ohlc } as ViewportState;
    renderPlots(identity(ctx), out([{ bc: 1 }, { bc: 1 }, null, null]), dense, style, [{ key: 'bc', title: 'B', color: 0, kind: 'barColor' }], [], true, undefined, 'candle');
    expect(shapes).toEqual([]);
  });

  it('draws the bars painted in a pass of their own, after the bars and before every line', () => {
    const engine = new IndicatorEngine();
    engine.register(defineIndicator({ id: 'painted', name: 'Painted', placement: 'overlay', plots: [{ key: 'v', title: 'V', color: 0 }, { key: 'bc', title: 'B', color: 1, kind: 'barColor' }], calculate: ({ bars }) => ({ v: bars.close, bc: bars.close.map(() => 1) }) }));
    engine.register(defineIndicator({ id: 'plain', name: 'Plain', placement: 'overlay', plots: [{ key: 'v', title: 'V', color: 0 }], calculate: ({ bars }) => ({ v: bars.close }) }));
    engine.addIndicator('plain', {}, BARS);
    engine.addIndicator('painted', {}, BARS);
    expect(engine.overlayDraws(viewport, undefined, 'bars')).toHaveLength(1);
    expect(engine.overlayDraws(viewport)).toHaveLength(2);
  });

  it('shades an area to the pane\u2019s edge when zero is off the pane, and breaks it where its line breaks', () => {
    const { ctx, shapes } = recorder();
    const high = { ...viewport, priceRange: { min: 50, max: 100 } } as ViewportState;
    const series = out([{ v: 60, s: 1 }, { v: 70, s: 1 }, { v: 65, s: 2 }, { v: 80, s: 2 }]);
    renderPlots(ctx, series, high, { ...style, colors: ['#2962ff'] }, [{ key: 'v', title: 'V', color: 0, kind: 'area', breakOn: 's' }]);
    const shades = shapes.filter((s) => s.kind === 'fill' && s.points.length > 0);
    expect(shades).toHaveLength(2);
    expect(Math.max(...shades.flatMap((s) => s.points.map((p) => p.y)))).toBe(100);
  });
});
