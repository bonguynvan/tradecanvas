import { describe, it, expect } from 'vitest';
import type { IndicatorMarkerShape, IndicatorOutput, IndicatorPlot, ViewportState } from '@tradecanvas/commons';
import { renderPlots } from '../plots.js';

interface Drawn { points: { x: number; y: number }[]; color: string }
interface Word { text: string; x: number; y: number; color: string; font: string }

function recorder() {
  const shapes: Drawn[] = [];
  const words: Word[] = [];
  let current: { x: number; y: number }[] = [];
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
    beginPath() { current = []; },
    moveTo(x: number, y: number) { current.push({ x, y }); },
    lineTo(x: number, y: number) { current.push({ x, y }); },
    arc(x: number, y: number) { current.push({ x, y }); },
    rect(x: number, y: number, w: number, h: number) { current.push({ x, y }, { x: x + w, y: y + h }); },
    closePath() {}, stroke() {}, setLineDash() {}, save() {}, restore() {},
    fill() { shapes.push({ points: current, color: this.fillStyle }); },
    measureText: (text: string) => ({ width: text.length * 6 }),
    fillText(text: string, x: number, y: number) { words.push({ text, x, y, color: this.fillStyle, font: this.font }); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, shapes, words };
}

const BARS = [
  { time: 0, open: 50, high: 60, low: 40, close: 55, volume: 1 },
  { time: 1, open: 50, high: 60, low: 40, close: 55, volume: 1 },
];
// 20 px a bar, the first centred at 8; prices 0..100 over y 0..100 (the bar's high at 40, its low at 60, the mark's value at 30).
const viewport = {
  visibleRange: { from: 0, to: 1 }, priceRange: { min: 0, max: 100 },
  barWidth: 16, barSpacing: 4, offset: 0, chartRect: { x: 0, y: 0, width: 40, height: 100 }, data: BARS,
} as unknown as ViewportState;
const style = { colors: ['#ffffff', '#b'], lineWidths: [1.5], opacity: 1 };
const output: IndicatorOutput = { values: new Map([[0, { m: 70 }]]), series: [{ m: 70 }, null] };
const face = { fontSize: 11, fontFamily: 'Face', ink: '#ink' };
function draw(plot: Partial<IndicatorPlot>, view: Partial<ViewportState> = {}) {
  const got = recorder();
  renderPlots(got.ctx, output, { ...viewport, ...view } as ViewportState, style, [{ key: 'm', title: 'M', color: 0, kind: 'markers', shape: 'square', ...plot }], [], true, undefined, undefined, face);
  return got;
}
const ys = (shapes: Drawn[]) => shapes.flatMap((s) => s.points.map((p) => p.y));
const xsOf = (shapes: Drawn[]) => shapes.flatMap((s) => s.points.map((p) => p.x));

describe('the words by a mark', () => {
  it('are over a mark above its bar and under one below, in the chart face and ink', () => {
    const above = draw({ position: 'aboveBar', text: 'Sell' });
    expect(above.words).toEqual([expect.objectContaining({ text: 'Sell', x: 8, color: '#ink', font: '11px Face' })]);
    expect(above.words[0].y).toBeLessThan(Math.min(...ys(above.shapes)));
    const below = draw({ position: 'belowBar', text: 'Buy', textColor: '#f00' });
    expect(below.words[0].color).toBe('#f00');
    expect(below.words[0].y).toBeGreaterThan(Math.max(...ys(below.shapes)));
  });

  it('stay in the pane at its top and its bottom, and go over a mark at its value', () => {
    const top = draw({ position: 'top', text: 'x' });
    expect(top.words[0].y).toBeGreaterThan(Math.max(...ys(top.shapes)));
    const bottom = draw({ position: 'bottom', text: 'x' });
    expect(bottom.words[0].y).toBeLessThan(Math.min(...ys(bottom.shapes)));
    const value = draw({ position: 'value', text: 'x' });
    expect(value.words[0].y).toBeLessThan(Math.min(...ys(value.shapes)));
  });

  it('follow the screen on an inverted scale', () => {
    const inverted = draw({ position: 'aboveBar', text: 'x' }, { invertScale: true });
    expect(inverted.words[0].y).toBeGreaterThan(Math.max(...ys(inverted.shapes)));
  });

  it('are a row each, and are left out zoomed out and when there are none', () => {
    const two = draw({ position: 'aboveBar', text: 'Buy\n+2' });
    expect(two.words.map((w) => w.text)).toEqual(['Buy', '+2']);
    expect(two.words[0].y).toBeLessThan(two.words[1].y);
    expect(two.words[1].y).toBeLessThan(Math.min(...ys(two.shapes)));
    expect(draw({ text: 'x' }, { barWidth: 0.4, barSpacing: 0.1 }).words).toEqual([]);
    expect(draw({ text: '' }).words).toEqual([]);
  });

  it('leave the context as it was', () => {
    const calls: string[] = [];
    const got = recorder();
    Object.assign(got.ctx, { save: () => calls.push('save'), restore: () => calls.push('restore') });
    renderPlots(got.ctx, output, viewport, style, [{ key: 'm', title: 'M', color: 0, kind: 'markers', text: 'x' }], [], true, undefined, undefined, face);
    expect(calls).toEqual(['save', 'restore']);
  });
});

describe('a mark that is a label', () => {
  it('holds its words in a bubble that points at the bar, in an ink that reads on it', () => {
    const down = draw({ shape: 'labelDown', position: 'aboveBar', text: 'SELL' });
    const across = xsOf(down.shapes);
    expect(Math.max(...across) - Math.min(...across)).toBeGreaterThanOrEqual(24);
    expect(down.words[0].color).not.toBe('#ffffff');
    expect(Math.max(...ys(down.shapes))).toBeLessThan(40);
    const up = draw({ shape: 'labelUp', position: 'belowBar', text: 'BUY' });
    expect(Math.min(...ys(up.shapes))).toBeGreaterThan(60);
    expect(up.words[0].y).toBeGreaterThan(Math.min(...ys(up.shapes)));
  });

  it('has its tip on a value, and stays in the pane at its edges', () => {
    expect(Math.max(...ys(draw({ shape: 'labelDown', position: 'value', text: 'A' }).shapes))).toBeCloseTo(30);
    expect(Math.min(...ys(draw({ shape: 'labelUp', position: 'value', text: 'A' }).shapes))).toBeCloseTo(30);
    expect(Math.min(...ys(draw({ shape: 'labelDown', position: 'top', text: 'A' }).shapes))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys(draw({ shape: 'labelUp', position: 'bottom', text: 'A' }).shapes))).toBeLessThanOrEqual(100);
  });

  it('is drawn with no words too, and takes the colour given for them', () => {
    const bare = draw({ shape: 'labelDown', position: 'aboveBar' });
    expect(ys(bare.shapes).length).toBeGreaterThan(0);
    expect(bare.words).toEqual([]);
    expect(draw({ shape: 'labelDown', text: 'x', textColor: '#0f0' }).words[0].color).toBe('#0f0');
  });
});

describe('the crosses', () => {
  it('are drawn around the middle of the mark, one upright and one turned', () => {
    const outline = (shape: IndicatorMarkerShape) => draw({ shape, position: 'value' }).shapes[0].points;
    const plus = outline('cross');
    const turned = outline('xCross');
    expect(plus).toHaveLength(12);
    expect(turned).toHaveLength(12);
    const middle = (points: { x: number; y: number }[]) => [points.reduce((s, p) => s + p.x, 0) / 12, points.reduce((s, p) => s + p.y, 0) / 12];
    for (const shape of [plus, turned]) {
      expect(middle(shape)[0]).toBeCloseTo(8);
      expect(middle(shape)[1]).toBeCloseTo(30);
    }
    expect(plus).not.toEqual(turned);
  });
});
