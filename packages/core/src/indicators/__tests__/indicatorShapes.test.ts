import { describe, expect, it } from 'vitest';
import type { IndicatorDrawing, IndicatorLineDrawing, ViewportState } from '@tradecanvas/commons';
import { renderIndicatorDrawings } from '../indicatorDrawings.js';

interface Mark { op: 'stroke' | 'fill' | 'text' | 'halo'; color: string; points: { x: number; y: number }[]; rects: { x: number; y: number; w: number; h: number }[]; text?: string; at?: { x: number; y: number }; align?: string; font?: string; closed?: boolean }

function recorder() {
  const marks: Mark[] = [];
  let points: Mark['points'] = [];
  let rects: Mark['rects'] = [];
  let closed = false;
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: 'left', textBaseline: 'top',
    beginPath() { points = []; rects = []; closed = false; },
    moveTo(x: number, y: number) { points.push({ x, y }); },
    lineTo(x: number, y: number) { points.push({ x, y }); },
    rect(x: number, y: number, w: number, h: number) { rects.push({ x, y, w, h }); },
    roundRect(x: number, y: number, w: number, h: number) { rects.push({ x, y, w, h }); },
    closePath() { closed = true; },
    fill() { marks.push({ op: 'fill', color: this.fillStyle, points, rects }); },
    stroke() { marks.push({ op: 'stroke', color: this.strokeStyle, points, rects, closed }); },
    fillText(text: string, x: number, y: number) { marks.push({ op: 'text', color: this.fillStyle, points: [], rects: [], text, at: { x, y }, align: this.textAlign, font: this.font }); },
    strokeText(text: string, x: number, y: number) { marks.push({ op: 'halo', color: this.strokeStyle, points: [], rects: [], text, at: { x, y } }); },
    measureText(text: string) { return { width: text.length * 6 }; },
    setLineDash() {}, save() {}, restore() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, marks };
}

// 10 px per bar from x 4 (bar 0's middle); values 0..100 over y 100..0; the pane 100 px wide.
const viewport = {
  visibleRange: { from: 0, to: 9 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 100, height: 100 },
} as ViewportState;
const style = { colors: ['#first'], lineWidths: [1.5], opacity: 1 };
const draw = (drawings: IndicatorDrawing[]) => {
  const r = recorder();
  renderIndicatorDrawings(r.ctx, drawings, viewport, style, 11);
  return r.marks;
};

describe('a line through many points', () => {
  const points = [{ bar: 0, value: 50 }, { bar: 2, value: 70 }, { bar: 4, value: 60 }];

  it('runs through them in order, back to the first when closed, filled when asked', () => {
    const [mark] = draw([{ kind: 'polyline', points, color: '#p' }]);
    expect(mark).toMatchObject({ op: 'stroke', color: '#p' });
    expect(mark.points).toEqual([{ x: 4, y: 50 }, { x: 24, y: 30 }, { x: 44, y: 40 }]);
    const closed = draw([{ kind: 'polyline', points, closed: true, fill: '#f' }]);
    expect(closed.map((m) => [m.op, m.color])).toEqual([['fill', '#f'], ['stroke', '#first']]);
    expect(closed[1].points.at(-1)).toEqual({ x: 4, y: 50 });
    expect(closed[1].closed).toBe(true);
  });

  it('has no line of its own in "transparent"', () => {
    expect(draw([{ kind: 'polyline', points, color: 'transparent', fill: '#f' }]).map((m) => m.op)).toEqual(['fill']);
  });

  it('curves through its points when asked', () => {
    const [mark] = draw([{ kind: 'polyline', points, curved: true }]);
    expect(mark.points.length).toBeGreaterThan(6);
    for (const at of [{ x: 4, y: 50 }, { x: 24, y: 30 }, { x: 44, y: 40 }]) expect(mark.points).toContainEqual(at);
  });

  it('breaks at a point that is none, and is left out with fewer than two or off the bars in view', () => {
    const [mark] = draw([{ kind: 'polyline', points: [points[0], points[1], { bar: 3, value: NaN }, points[2], { bar: 6, value: 10 }] }]);
    expect(mark.points).toHaveLength(4);
    expect(draw([{ kind: 'polyline', points: [points[0]] }])).toEqual([]);
    expect(draw([{ kind: 'polyline', points: points.map((p) => ({ ...p, bar: p.bar + 100 })) }])).toEqual([]);
    expect(draw([{ kind: 'polyline', points: undefined as never }])).toEqual([]);
  });

  it('draws only the part of a long one near the bars in view', () => {
    const long = Array.from({ length: 5000 }, (_, i) => ({ bar: i - 2500, value: 50 }));
    expect(draw([{ kind: 'polyline', points: long }])[0].points.length).toBeLessThan(30);
  });

  it('is filled as far as about the pane, though its points are far off it', () => {
    const far = [{ bar: -1e6, value: 20 }, { bar: 1e6, value: 20 }, { bar: 1e6, value: 60 }, { bar: -1e6, value: 60 }];
    const [filled, line] = draw([{ kind: 'polyline', points: far, closed: true, fill: '#f' }]);
    expect(filled.points.every((p) => p.x >= -50 && p.x <= 150)).toBe(true);
    expect(new Set(filled.points.map((p) => Math.round(p.y)))).toEqual(new Set([80, 40]));
    expect(line.closed).toBe(false);
  });

  it('is drawn where it crosses the view with no point in it', () => {
    expect(draw([{ kind: 'polyline', points: [{ bar: -50, value: 10 }, { bar: 50, value: 90 }] }])[0].points).toHaveLength(2);
  });
});

describe('the space between two lines', () => {
  const a: IndicatorLineDrawing = { kind: 'line', from: { bar: 0, value: 80 }, to: { bar: 4, value: 80 } };
  const b: IndicatorLineDrawing = { kind: 'line', from: { bar: 0, value: 60 }, to: { bar: 4, value: 60 } };
  const between = [{ x: 4, y: 20 }, { x: 44, y: 20 }, { x: 44, y: 40 }, { x: 4, y: 40 }];

  it('is filled, under the shapes whatever its place among them', () => {
    const marks = draw([a, b, { kind: 'lineFill', lines: [a, b], color: '#f' }]);
    expect(marks.map((m) => m.op)).toEqual(['fill', 'stroke', 'stroke']);
    expect(marks[0].color).toBe('#f');
    expect(marks[0].points).toEqual(between);
  });

  it('follows lines that run the other way, and lines carried on', () => {
    const back: IndicatorLineDrawing = { ...b, from: b.to, to: b.from };
    expect(draw([{ kind: 'lineFill', lines: [a, back], color: '#f' }])[0].points).toEqual(between);
    const carried = draw([{ kind: 'lineFill', lines: [{ ...a, extend: 'right' }, { ...b, extend: 'right' }], color: '#f' }])[0];
    expect(Math.max(...carried.points.map((p) => p.x))).toBe(100);
  });

  it('is there while its area is in view, though a line of it is not', () => {
    const gone: IndicatorLineDrawing = { kind: 'line', from: { bar: -20, value: 80 }, to: { bar: -10, value: 80 } };
    const long: IndicatorLineDrawing = { kind: 'line', from: { bar: -20, value: 60 }, to: { bar: 8, value: 60 } };
    const [fill] = draw([{ kind: 'lineFill', lines: [gone, long], color: '#f' }]);
    expect(Math.max(...fill.points.map((p) => p.x))).toBe(84);
    expect(Math.min(...fill.points.map((p) => p.x))).toBe(-50);
    expect(draw([{ kind: 'lineFill', lines: [gone, { ...long, to: { bar: -9, value: 60 } }], color: '#f' }])).toEqual([]);
  });

  it('is left out where a line lacks a point, or there are not two', () => {
    expect(draw([{ kind: 'lineFill', lines: [a, { ...b, to: undefined as never }], color: '#f' }])).toEqual([]);
    expect(draw([{ kind: 'lineFill', lines: [a] as never, color: '#f' }])).toEqual([]);
  });
});

describe('words of an indicator’s shapes', () => {
  it('are written a line under another', () => {
    const label = draw([{ kind: 'label', at: { bar: 5, value: 50 }, text: 'one\ntwo' }]);
    const words = label.filter((m) => m.op === 'text');
    expect(words.map((m) => m.text)).toEqual(['one', 'two']);
    expect(words[1].at!.y - words[0].at!.y).toBeGreaterThan(10);
    // The bubble holds both.
    expect(label[0].rects[0].h).toBeGreaterThan(24);
    const box = draw([{ kind: 'box', from: { bar: 1, value: 90 }, to: { bar: 8, value: 10 }, text: 'a\nb' }]);
    expect(box.filter((m) => m.op === 'text').map((m) => m.text)).toEqual(['a', 'b']);
  });

  it('stand beside the point, pointing at it, when the label is to its left or right', () => {
    const right = draw([{ kind: 'label', at: { bar: 2, value: 50 }, text: 'x', position: 'right' }]);
    expect(right[0].rects[0].x).toBeGreaterThan(24);
    expect(right[1].points).toContainEqual({ x: 24, y: 50 });
    const left = draw([{ kind: 'label', at: { bar: 8, value: 50 }, text: 'x', position: 'left' }]);
    expect(left[0].rects[0].x + left[0].rects[0].w).toBeLessThan(84);
    expect(left[1].points).toContainEqual({ x: 84, y: 50 });
  });

  it('turn to the other side of the point when there is no room on the one asked', () => {
    const [bubble] = draw([{ kind: 'label', at: { bar: 9, value: 50 }, text: 'wide', position: 'right' }]);
    expect(bubble.rects[0].x + bubble.rects[0].w).toBeLessThan(94);
  });

  it('are lined up in a bubble, and placed in a box, as asked', () => {
    const label = draw([{ kind: 'label', at: { bar: 5, value: 50 }, text: 'one\nthree', align: 'left' }]).filter((m) => m.op === 'text');
    expect(label[0].at!.x).toBe(label[1].at!.x);
    expect(label[0].align).toBe('left');
    const box = (over: object) => draw([{ kind: 'box', from: { bar: 1, value: 90 }, to: { bar: 8, value: 10 }, text: 'x', ...over }]).find((m) => m.op === 'text')!.at!;
    expect(box({ align: 'left' }).x).toBeLessThan(box({}).x);
    expect(box({ align: 'right' }).x).toBeGreaterThan(box({}).x);
    expect(box({ verticalAlign: 'top' }).y).toBeLessThan(box({}).y);
    expect(box({ verticalAlign: 'bottom' }).y).toBeGreaterThan(box({}).y);
  });

  it('are written in a box at the size asked', () => {
    const words = draw([{ kind: 'box', from: { bar: 1, value: 90 }, to: { bar: 8, value: 10 }, text: 'x', textSize: 18 }]).find((m) => m.op === 'text')!;
    expect(words.font).toContain('18px');
  });
});

describe('a label in a colour that cannot be read', () => {
  it('has the chart’s ink, its ground about it', () => {
    const r = recorder();
    renderIndicatorDrawings(r.ctx, [{ kind: 'label', at: { bar: 5, value: 50 }, text: 'x', color: 'yellow' }], viewport, style, 11, 'sans-serif', '#ink', '#ground');
    expect(r.marks.find((m) => m.op === 'halo')?.color).toBe('#ground');
    expect(r.marks.find((m) => m.op === 'text')?.color).toBe('#ink');
  });
});

describe('a box carried on', () => {
  it('reaches the pane’s edges', () => {
    const at = (extend: 'left' | 'right' | 'both') => draw([{ kind: 'box', from: { bar: 2, value: 80 }, to: { bar: 5, value: 20 }, extend, fill: '#f' }])[0].rects[0];
    expect(at('right')).toMatchObject({ x: 24, w: 76 });
    expect(at('left')).toMatchObject({ x: 0, w: 54 });
    expect(at('both')).toMatchObject({ x: 0, w: 100 });
  });

  it('shows though its own bars are out of view', () => {
    expect(draw([{ kind: 'box', from: { bar: -20, value: 80 }, to: { bar: -10, value: 20 }, extend: 'right' }])).toHaveLength(1);
    expect(draw([{ kind: 'box', from: { bar: -20, value: 80 }, to: { bar: -10, value: 20 }, extend: 'left' }])).toHaveLength(0);
  });
});
