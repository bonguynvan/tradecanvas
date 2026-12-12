import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlot, IndicatorValue, OHLCBar, ViewportState } from '@tradecanvas/commons';
import { paneLogRange, paneValueRange, plotBases, renderPlots } from '../plots.js';
import { defineIndicator } from '../defineIndicator.js';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { strokeRecorder } from '../../__tests__/strokeRecorder.js';

const out = (series: (IndicatorValue | null)[], ahead?: (IndicatorValue | null)[]): IndicatorOutput => ({ values: new Map(), series, ...(ahead ? { ahead } : {}) });

// 10 px a bar, its middle 4 px in; values 0 to 100 over y 100 to 0.
const viewport = {
  visibleRange: { from: 0, to: 3 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 40, height: 100 },
} as ViewportState;
const style = { colors: ['#first', '#second'], lineWidths: [1.5], opacity: 1 };

interface FilledRect { x: number; y: number; w: number; h: number; color: string }
interface FilledOutline { points: [number, number][]; color: string }

/** Records the rectangles and the outlines of each path as it is filled; the rest is taken and left. */
function fillRecorder() {
  const rects: FilledRect[] = [];
  const outlines: FilledOutline[] = [];
  const state: Record<string | symbol, unknown> = { fillStyle: '', globalAlpha: 1 };
  let pending: Omit<FilledRect, 'color'>[] = [];
  let path: [number, number][] = [];
  const methods: Record<string, (...args: never[]) => unknown> = {
    beginPath: () => { pending = []; path = []; },
    rect: (x: number, y: number, w: number, h: number) => { pending.push({ x, y, w, h }); },
    moveTo: (x: number, y: number) => { path.push([x, y]); },
    lineTo: (x: number, y: number) => { path.push([x, y]); },
    fill: () => {
      for (const rect of pending) rects.push({ ...rect, color: state.fillStyle as string });
      if (path.length > 0) outlines.push({ points: [...path], color: state.fillStyle as string });
    },
    getLineDash: () => [],
  };
  const ctx = new Proxy(state, {
    get: (target, key) => (typeof key === 'string' && key in methods ? methods[key] : key in target ? target[key] : () => {}),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, rects, outlines };
}

describe('a histogram and an area from a base of their own', () => {
  const columns = (plot: IndicatorPlot, series: (IndicatorValue | null)[], view = viewport) => {
    const { ctx, rects } = fillRecorder();
    renderPlots(ctx, out(series), view, style, [plot]);
    return rects.map((r) => [r.y, r.h]);
  };

  it('grows its columns from zero when no base is set', () => {
    expect(columns({ key: 'h', title: 'H', color: 0, kind: 'histogram' }, [{ h: 60 }, { h: 30 }])).toEqual([[40, 60], [70, 30]]);
  });

  it('grows its columns from the base, up from it and down from it', () => {
    expect(columns({ key: 'h', title: 'H', color: 0, kind: 'histogram', base: 50 }, [{ h: 60 }, { h: 30 }, { h: 50 }])).toEqual([[40, 10], [50, 20], [50, 1]]);
  });

  it('takes a base that is not a number as zero', () => {
    for (const base of [NaN, Infinity, -Infinity, '50' as unknown as number, null as unknown as number]) {
      expect(columns({ key: 'h', title: 'H', color: 0, kind: 'histogram', base }, [{ h: 60 }])).toEqual([[40, 60]]);
      expect(plotBases([{ key: 'h', title: 'H', color: 0, kind: 'histogram', base }])).toEqual([0]);
    }
  });

  it('zoomed out, draws in each pixel column the value furthest from the base', () => {
    // Four bars a pixel: 55 is the largest of the first four, 10 the furthest from 50.
    const dense = { ...viewport, barWidth: 0.2, barSpacing: 0.05, visibleRange: { from: 0, to: 7 } } as ViewportState;
    const series = [{ h: 55 }, { h: 10 }, { h: 52 }, { h: 49 }, { h: 51 }, { h: 70 }, { h: 45 }, { h: 50 }];
    expect(columns({ key: 'h', title: 'H', color: 0, kind: 'histogram', base: 50 }, series, dense)).toEqual([[50, 40], [30, 20]]);
  });

  it('shades an area down, or up, to the base', () => {
    const shade = (plot: IndicatorPlot) => {
      const { ctx, outlines } = fillRecorder();
      renderPlots(ctx, out([{ a: 60 }, { a: 80 }]), viewport, style, [plot]);
      return outlines[0].points;
    };
    expect(shade({ key: 'a', title: 'A', color: 0, kind: 'area' })).toEqual([[4, 100], [4, 40], [14, 20], [14, 100]]);
    expect(shade({ key: 'a', title: 'A', color: 0, kind: 'area', base: 70 })).toEqual([[4, 30], [4, 40], [14, 20], [14, 30]]);
    // A base off the pane: to the pane's edge nearer it.
    expect(shade({ key: 'a', title: 'A', color: 0, kind: 'area', base: 500 })).toEqual([[4, 0], [4, 40], [14, 20], [14, 0]]);
    expect(shade({ key: 'a', title: 'A', color: 0, kind: 'area', base: -500 })).toEqual([[4, 100], [4, 40], [14, 20], [14, 100]]);
  });

  it('names what the histograms among the plots grow from, each once', () => {
    const histogram = (base?: number): IndicatorPlot => ({ key: `h${base}`, title: 'H', color: 0, kind: 'histogram', ...(base === undefined ? {} : { base }) });
    expect(plotBases(undefined)).toEqual([]);
    expect(plotBases([{ key: 'l', title: 'L', color: 0 }, { key: 'a', title: 'A', color: 0, kind: 'area', base: 30 }])).toEqual([]);
    expect(plotBases([histogram(), histogram(50), histogram(50), histogram(0)])).toEqual([0, 50]);
  });

  it('keeps in view what a pane is told to keep, in place of zero', () => {
    const series = out([{ h: 60 }, { h: 80 }]);
    const kept = paneValueRange(series, 0, 1, { keys: ['h'], keep: [50] })!;
    expect(kept.min).toBe(50);
    expect(kept.max).toBeCloseTo(82);
    const above = paneValueRange(series, 0, 1, { keys: ['h'], keep: [100, 0] })!;
    expect([above.min, above.max]).toEqual([0, 100]);
    // Fixed bounds are over it, as over a level.
    expect(paneValueRange(series, 0, 1, { keys: ['h'], keep: [0], scale: { min: 40, max: 90 } })).toEqual({ min: 40, max: 90 });
  });

  it('keeps on a log scale only a base above zero', () => {
    const series = out([{ h: 100 }, { h: 1000 }]);
    const zero = paneLogRange(series, 0, 1, { keys: ['h'], keep: [0, -5] }) as { min: number; max: number };
    expect(zero.min).toBeGreaterThan(50);
    const ten = paneLogRange(series, 0, 1, { keys: ['h'], keep: [10] }) as { min: number; max: number };
    expect(ten.min).toBe(10);
  });
});

describe('the pane of a histogram with a base', () => {
  const bars: OHLCBar[] = Array.from({ length: 40 }, (_, i) => ({ time: i * 60_000, open: 60 + i, high: 61 + i, low: 59 + i, close: 60 + i, volume: 5 }));
  const rangeOf = (plot: Partial<IndicatorPlot>, log = false) => {
    const engine = new IndicatorEngine();
    engine.register(defineIndicator({
      id: 'columns', name: 'Columns',
      plots: [{ key: 'value', title: 'Value', color: 0, kind: 'histogram', ...plot }],
      calculate: ({ bars: b }) => ({ value: b.close }),
    }));
    const id = engine.addIndicator('columns', {}, bars);
    return engine.getPaneValueRange(id, 0, 39, log)!;
  };

  it('keeps zero in view when the histogram has no base', () => {
    expect(rangeOf({}).min).toBe(0);
  });

  it('keeps the base in view in place of zero, under the columns or over them', () => {
    const under = rangeOf({ base: 50 });
    expect(under.min).toBe(50);
    expect(under.max).toBeGreaterThan(99);
    const over = rangeOf({ base: 200 });
    expect(over.max).toBe(200);
    expect(over.min).toBeGreaterThan(50);
  });

  it('on a log scale keeps a base above zero, and leaves zero out', () => {
    expect(rangeOf({ base: 10 }, true).min).toBe(10);
    expect(rangeOf({}, true).min).toBeGreaterThan(50);
  });
});

describe('dots joined by a line', () => {
  const dots: IndicatorPlot = { key: 'd', title: 'D', color: 0, kind: 'dots' };
  const series = [{ d: 20 }, { d: 40 }, null, { d: 90 }, { d: 70 }];
  const wide = { ...viewport, visibleRange: { from: 0, to: 4 } } as ViewportState;

  it('draws no line through dots unless asked', () => {
    const rec = strokeRecorder();
    renderPlots(rec.ctx, out(series), wide, style, [dots]);
    expect(rec.strokes).toHaveLength(0);
    expect(rec.pathFills).toHaveLength(1);
  });

  it('draws a line through them, broken where a bar has none, under the dots', () => {
    const rec = strokeRecorder();
    const order: string[] = [];
    const ctx = new Proxy(rec.ctx, {
      get: (target, key) => {
        const value = Reflect.get(target, key);
        if (key !== 'stroke' && key !== 'fill') return value;
        return (...args: unknown[]) => {
          order.push(key);
          return (value as (...a: unknown[]) => unknown)(...args);
        };
      },
    });
    renderPlots(ctx, out(series), wide, { ...style, lineWidths: [2] }, [{ ...dots, join: true }]);
    expect(order).toEqual(['stroke', 'fill']);
    expect(rec.strokes).toHaveLength(1);
    expect(rec.strokes[0]).toMatchObject({ color: '#first', width: 2 });
    expect(rec.strokes[0].segments).toEqual([[4, 80, 14, 60], [34, 10, 44, 30]]);
  });

  it('draws the line as a line of the plot is drawn: in the colour of the bar each stretch ends on, dashed, broken between periods', () => {
    const toned = strokeRecorder();
    renderPlots(toned.ctx, out([{ d: 20 }, { d: -40 }, { d: 30 }]), { ...wide, priceRange: { min: -50, max: 50 } }, style, [{ ...dots, join: true, tone: 'sign', downColor: 1 }]);
    expect(toned.strokes.map((s) => [s.color, s.segments.length])).toEqual([['#first', 1], ['#second', 1]]);

    const dashed = strokeRecorder();
    renderPlots(dashed.ctx, out(series), wide, style, [{ ...dots, join: true, lineStyle: 'dashed' }]);
    expect(dashed.strokes[0].dash.length).toBeGreaterThan(0);

    const periods = strokeRecorder();
    const byDay = [{ d: 20, day: 1 }, { d: 40, day: 1 }, { d: 60, day: 2 }, { d: 80, day: 2 }];
    renderPlots(periods.ctx, out(byDay), wide, style, [{ ...dots, join: true, breakOn: 'day' }]);
    expect(periods.strokes[0].segments).toEqual([[4, 80, 14, 60], [24, 40, 34, 20]]);
  });

  it('joins only dots: a histogram asked to join is columns alone', () => {
    const rec = strokeRecorder();
    renderPlots(rec.ctx, out([{ h: 20 }, { h: 40 }]), viewport, style, [{ key: 'h', title: 'H', color: 0, kind: 'histogram', join: true }]);
    expect(rec.strokes).toHaveLength(0);
  });
});

describe('a line across the pane at a plot’s last value', () => {
  const line: IndicatorPlot = { key: 'v', title: 'V', color: 0, trackPrice: true };
  /** The strokes that go from the pane's left edge to its right at one height. */
  const across = (strokes: ReturnType<typeof strokeRecorder>['strokes']) =>
    strokes.filter((s) => s.segments.length === 1 && s.segments[0][0] === 0 && s.segments[0][2] === 40 && s.segments[0][1] === s.segments[0][3]);
  const tracked = (plots: IndicatorPlot[], output: IndicatorOutput, look: Parameters<typeof renderPlots>[3] = style, view = viewport) => {
    const rec = strokeRecorder();
    renderPlots(rec.ctx, output, view, look, plots);
    return across(rec.strokes);
  };

  it('draws none unless asked', () => {
    expect(tracked([{ key: 'v', title: 'V', color: 0 }], out([{ v: 20 }, { v: 40 }]))).toHaveLength(0);
  });

  it('draws it dotted, a pixel wide, in the plot’s colour, on the pixel row of the last value', () => {
    const lines = tracked([line], out([{ v: 20 }, { v: 40 }, { v: 62.3 }]));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ color: '#first', width: 1, dash: [1, 2] });
    expect(lines[0].segments[0]).toEqual([0, 38.5, 40, 38.5]);
  });

  it('is at the last value even when that bar is out of view', () => {
    const view = { ...viewport, visibleRange: { from: 0, to: 1 } } as ViewportState;
    const lines = tracked([line], out([{ v: 20 }, { v: 40 }, { v: 90 }, { v: 70 }]), style, view);
    expect(lines.map((s) => s.segments[0][1])).toEqual([30.5]);
  });

  it('takes the last bar that has a value, and what is drawn past the last bar', () => {
    expect(tracked([line], out([{ v: 20 }, { v: 40 }, null, { v: NaN }])).map((s) => s.segments[0][1])).toEqual([60.5]);
    // Drawn two bars on: the last value is past the last bar, in view or not.
    // One place past the last bar, empty: the last bar's own.
    expect(tracked([line], out([{ v: 20 }, { v: 40 }], [null])).map((s) => s.segments[0][1])).toEqual([60.5]);
    const shifted = out([null, null, { v: 20 }], [{ v: 40 }, { v: 75 }]);
    expect(tracked([line], shifted).map((s) => s.segments[0][1])).toEqual([25.5]);
    const scrolledBack = { ...viewport, visibleRange: { from: 0, to: 1 }, chartRect: { x: 0, y: 0, width: 20, height: 100 } } as ViewportState;
    const rec = strokeRecorder();
    renderPlots(rec.ctx, shifted, scrolledBack, style, [line]);
    expect(rec.strokes.some((s) => s.segments.length === 1 && s.segments[0][1] === 25.5 && s.segments[0][0] === 0 && s.segments[0][2] === 20)).toBe(true);
  });

  it('draws none for a plot with no value among its last 500 bars', () => {
    const far: (IndicatorValue | null)[] = [{ v: 50 }, ...Array.from({ length: 500 }, () => null)];
    const view = { ...viewport, visibleRange: { from: 0, to: 3 } } as ViewportState;
    expect(tracked([line], out(far), style, view)).toHaveLength(0);
    expect(tracked([line], out(far.slice(0, 500)), style, view)).toHaveLength(1);
  });

  it('draws none off the pane, for a hidden plot, or for one that draws no value', () => {
    expect(tracked([line], out([{ v: 20 }, { v: 140 }]))).toHaveLength(0);
    expect(tracked([line], out([{ v: 20 }, { v: -40 }]))).toHaveLength(0);
    expect(tracked([line], out([{ v: 20 }, { v: 40 }]), { ...style, plots: { v: { visible: false } } })).toHaveLength(0);
    for (const kind of ['markers', 'background', 'barColor'] as const) {
      expect(tracked([{ ...line, kind }], out([{ v: 20 }, { v: 40 }]))).toHaveLength(0);
    }
  });

  it('takes the colour and the strength the plot has on that bar', () => {
    const toned: IndicatorPlot = { ...line, kind: 'histogram', tone: 'sign', downColor: 1 };
    const zeroCentred = { ...viewport, priceRange: { min: -50, max: 50 } } as ViewportState;
    expect(tracked([toned], out([{ v: 10 }, { v: -20 }]), style, zeroCentred).map((s) => s.color)).toEqual(['#second']);
    const own = tracked([{ ...line, paletteBy: 'c', opacity: 0.5 }], { ...out([{ v: 10, c: 0 }, { v: 20, c: 1 }]), palette: ['#aaa', '#bbb'] });
    expect(own.map((s) => [s.color, s.alpha])).toEqual([['#bbb', 0.5]]);
  });

  it('is as strong as the plot’s own line: times what the context has, and whole for an area, whose strength is its shade’s', () => {
    const faint = strokeRecorder();
    faint.ctx.globalAlpha = 0.5;
    renderPlots(faint.ctx, out([{ v: 20 }, { v: 40 }]), viewport, style, [{ ...line, opacity: 0.5 }]);
    expect(across(faint.strokes).map((s) => s.alpha)).toEqual([0.25]);
    expect(faint.ctx.globalAlpha).toBe(0.5);
    expect(tracked([{ ...line, kind: 'area', opacity: 0.2 }], out([{ v: 20 }, { v: 40 }])).map((s) => s.alpha)).toEqual([1]);
  });

  it('is at the value’s place on a log scale', () => {
    const log = { ...viewport, logScale: true, priceRange: { min: 1, max: 100 } } as ViewportState;
    expect(tracked([line], out([{ v: 50 }, { v: 10 }]), style, log).map((s) => s.segments[0][1])).toEqual([50.5]);
  });

  it('is dotted whatever end the context’s lines were left with', () => {
    const rec = strokeRecorder();
    const caps: unknown[] = [];
    const ctx = new Proxy(rec.ctx, {
      get: (target, key) => {
        const value = Reflect.get(target, key);
        if (key !== 'stroke') return value;
        return () => {
          caps.push(target.lineCap);
          return (value as () => void)();
        };
      },
    });
    ctx.lineCap = 'round';
    renderPlots(ctx, out([{ v: 20 }, { v: 40 }]), viewport, style, [line]);
    // The plot's own line, then the line at its last value.
    expect(caps).toEqual(['round', 'butt']);
    expect(ctx.lineCap).toBe('round');
  });

  it('is drawn with the lines, not with the backgrounds or the painted bars, and leaves the context as it found it', () => {
    const rec = strokeRecorder();
    renderPlots(rec.ctx, out([{ v: 20 }, { v: 40 }]), viewport, style, [line], [], true, 'background');
    renderPlots(rec.ctx, out([{ v: 20 }, { v: 40 }]), viewport, style, [line], [], true, 'bars');
    expect(across(rec.strokes)).toHaveLength(0);
    renderPlots(rec.ctx, out([{ v: 20 }, { v: 40 }]), viewport, style, [line], [], true, 'front');
    expect(across(rec.strokes)).toHaveLength(1);
    expect(rec.ctx.getLineDash()).toEqual([]);
    expect(rec.ctx.globalAlpha).toBe(1);
  });
});
