import { describe, expect, it } from 'vitest';
import type { IndicatorDescriptor, IndicatorDrawing, IndicatorOutput, IndicatorTableDrawing, Rect, ViewportState } from '@tradecanvas/commons';
import { renderIndicatorTables } from '../indicatorTables.js';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorEngine } from '../IndicatorEngine.js';

interface Mark { op: 'stroke' | 'fill' | 'text' | 'halo'; color: string; font: string; points: { x: number; y: number }[]; rects: Rect[]; text?: string; at?: { x: number; y: number }; align?: string }

function recorder() {
  const marks: Mark[] = [];
  let points: Mark['points'] = [];
  let rects: Rect[] = [];
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: 'left', textBaseline: 'top',
    beginPath() { points = []; rects = []; },
    moveTo(x: number, y: number) { points.push({ x, y }); },
    lineTo(x: number, y: number) { points.push({ x, y }); },
    rect(x: number, y: number, width: number, height: number) { rects.push({ x, y, width, height }); },
    roundRect(x: number, y: number, width: number, height: number) { rects.push({ x, y, width, height }); },
    closePath() {},
    fill() { marks.push({ op: 'fill', color: this.fillStyle, font: this.font, points, rects }); },
    stroke() { marks.push({ op: 'stroke', color: this.strokeStyle, font: this.font, points, rects }); },
    fillText(text: string, x: number, y: number) { marks.push({ op: 'text', color: this.fillStyle, font: this.font, points: [], rects: [], text, at: { x, y }, align: this.textAlign }); },
    strokeText(text: string, x: number, y: number) { marks.push({ op: 'halo', color: this.strokeStyle, font: this.font, points: [], rects: [], text, at: { x, y }, align: this.textAlign }); },
    measureText(text: string) { return { width: text.length * Number.parseFloat(this.font) * 0.6 }; },
    setLineDash() {}, save() {}, restore() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, marks };
}

// The pane 400 by 300 px at 10, 20; 10 px a bar; values 0..100.
const viewport = {
  visibleRange: { from: 0, to: 39 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 10, y: 20, width: 400, height: 300 },
} as ViewportState;
const style = { colors: ['#first'], lineWidths: [1], opacity: 1 };
let boxes: readonly Rect[] = [];
const draw = (drawings: IndicatorDrawing[], taken?: readonly Rect[], onChart?: string) => {
  const r = recorder();
  boxes = renderIndicatorTables(r.ctx, drawings, viewport, style, { fontSize: 10, fontFamily: 'sans-serif', ink: '#ink', ground: onChart }, taken);
  return r.marks;
};
const table = (over: Partial<IndicatorTableDrawing> = {}): IndicatorTableDrawing => ({
  kind: 'table', position: 'top-right', columns: 2, rows: 2,
  cells: [
    { column: 0, row: 0, text: 'Trend' }, { column: 1, row: 0, text: 'Up', color: '#00ff00' },
    { column: 0, row: 1, text: 'RSI' }, { column: 1, row: 1, text: '55' },
  ],
  ...over,
});
const texts = (marks: Mark[]) => marks.filter((m) => m.op === 'text');
const ground = (marks: Mark[], color = '#bg') => marks.find((m) => m.color === color)!.rects[0];

describe('a table an indicator draws', () => {
  it('stands in its corner of the pane, its columns as wide as their widest text', () => {
    const marks = draw([table({ background: '#bg' })]);
    const r = ground(marks);
    expect(r.x + r.width).toBeLessThanOrEqual(410);
    expect(r.x + r.width).toBeGreaterThan(395);
    expect(r.y).toBeGreaterThanOrEqual(20);
    const [trend, up, rsi, n] = texts(marks);
    expect([trend.text, up.text, rsi.text, n.text]).toEqual(['Trend', 'Up', 'RSI', '55']);
    expect(up.at!.x).toBe(n.at!.x);
    expect(trend.at!.y).toBe(up.at!.y);
    expect(rsi.at!.y).toBeGreaterThan(trend.at!.y);
    expect(up.at!.x - trend.at!.x).toBeGreaterThan(20);
  });

  it('stands in any of the nine places', () => {
    const at = (position: IndicatorTableDrawing['position']) => ground(draw([table({ position, background: '#bg' })]));
    const middle = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
    expect(middle(at('middle-center')).x).toBeCloseTo(210, 0);
    expect(middle(at('middle-center')).y).toBeCloseTo(170, 0);
    expect(at('bottom-left').x).toBeLessThan(30);
    expect(at('bottom-left').y + at('bottom-left').height).toBeGreaterThan(305);
    expect(middle(at('top-center')).x).toBeCloseTo(210, 0);
    expect(middle(at('middle-right')).y).toBeCloseTo(170, 0);
  });

  it('paints a cell, and writes on it in a colour that reads, in the pane’s ink where there is none', () => {
    const marks = draw([table()]);
    expect(marks.some((m) => m.op === 'fill' && m.color === '#00ff00')).toBe(true);
    expect(texts(marks)[0].color).toBe('#ink');
    expect(texts(marks)[1].color).toBe('#131722');
    // What the chart shows through is read as the chart is.
    for (const color of ['#00000000', 'transparent', 'rgba(0, 0, 0, 0.2)']) {
      expect(texts(draw([table({ cells: [{ column: 0, row: 0, text: 'x', color }] })]))[0].color).toBe('#ink');
      expect(texts(draw([table({ background: '#ffffff', cells: [{ column: 0, row: 0, text: 'x', color: '#00000000' }] })]))[0].color).toBe('#131722');
    }
  });

  it('reads a tinted cell over what is behind it: the table, and the chart', () => {
    const ink = (over: Partial<IndicatorTableDrawing>, color: string | undefined, chart: string) => {
      const marks = draw([table({ ...over, cells: [{ column: 0, row: 0, text: 'x', ...(color ? { color } : {}) }] })], [], chart);
      return { ink: texts(marks)[0].color, halo: marks.find((m) => m.op === 'halo')?.color };
    };
    expect(ink({ background: '#f0f3fa' }, 'rgba(242, 54, 69, 0.2)', '#131722')).toEqual({ ink: '#131722', halo: undefined });
    expect(ink({ background: '#101418' }, 'rgba(242, 54, 69, 0.2)', '#ffffff')).toEqual({ ink: '#ffffff', halo: undefined });
    expect(ink({}, 'rgba(242, 54, 69, 0.2)', '#131722').ink).toBe('#ffffff');
    expect(ink({ background: 'rgba(0, 0, 0, 0.1)' }, undefined, '#ffffff').ink).toBe('#131722');
    // With nothing painted, or a colour that cannot be read: the chart's ink, its ground about it.
    expect(ink({}, undefined, '#131722')).toEqual({ ink: '#ink', halo: '#131722' });
    expect(ink({}, '#00000000', '#131722')).toEqual({ ink: '#ink', halo: '#131722' });
    expect(ink({}, 'yellow', '#131722')).toEqual({ ink: '#ink', halo: '#131722' });
  });

  it('writes a cell as asked: its size, its colour, its side, its lines', () => {
    const marks = draw([table({ cells: [{ column: 0, row: 0, text: 'a\nbbbb', size: 20, textColor: '#t', align: 'right' }, { column: 1, row: 1, text: 'x' }] })]);
    const [a, b] = texts(marks);
    expect([a.text, b.text]).toEqual(['a', 'bbbb']);
    expect(a.font).toContain('20px');
    expect(a.align).toBe('right');
    expect(a.color).toBe('#t');
    expect(b.at!.y).toBeGreaterThan(a.at!.y);
  });

  it('gives a column or a row the part of the pane it asks for', () => {
    const marks = draw([table({ background: '#bg', columns: 1, rows: 1, cells: [{ column: 0, row: 0, text: 'a', width: 25, height: 10 }] })]);
    expect(ground(marks)).toMatchObject({ width: 100, height: 30 });
  });

  it('spans columns and rows, what is under a span not drawn', () => {
    const marks = draw([table({ cells: [{ column: 0, row: 0, text: 'Title', columnSpan: 2, color: '#head' }, { column: 1, row: 0, text: 'under' }, { column: 0, row: 1, text: 'left' }, { column: 1, row: 1, text: 'right' }] })]);
    expect(texts(marks).map((m) => m.text)).toEqual(['Title', 'left', 'right']);
    const rows = draw([table({ cells: [{ column: 0, row: 1, text: 'left', color: '#l' }, { column: 1, row: 1, text: 'right', color: '#r' }, { column: 0, row: 0, text: 'T', columnSpan: 2, color: '#head' }] })]);
    expect(ground(rows, '#head').width).toBe(ground(rows, '#l').width + ground(rows, '#r').width);
  });

  it('is as wide as a span that says more than its columns', () => {
    const marks = draw([table({ background: '#bg', cells: [{ column: 0, row: 0, text: 'x'.repeat(30), columnSpan: 2 }, { column: 0, row: 1, text: 'a' }, { column: 1, row: 1, text: 'b' }] })]);
    expect(ground(marks).width).toBeGreaterThan(180);
  });

  it('draws its frame and the lines between its cells when asked', () => {
    const marks = draw([table({ frameColor: '#f', frameWidth: 2, borderColor: '#b', borderWidth: 1 })]);
    expect(marks.some((m) => m.op === 'stroke' && m.color === '#f')).toBe(true);
    expect(marks.some((m) => m.op === 'stroke' && m.color === '#b')).toBe(true);
    expect(draw([table()]).some((m) => m.op === 'stroke')).toBe(false);
  });

  it('has its edges on whole pixels, one line where two cells meet', () => {
    const marks = draw([table({ borderColor: '#b', cells: [{ column: 0, row: 0, text: 'abc', size: 9.3 }, { column: 1, row: 0, text: 'x', size: Infinity }] })]);
    const lines = marks.filter((m) => m.color === '#b');
    expect(lines).toHaveLength(1);
    for (const r of lines[0].rects) for (const at of [r.x - 0.5, r.y - 0.5, r.width, r.height]) expect(Number.isInteger(at)).toBe(true);
  });

  it('is made smaller to fit a narrow pane', () => {
    const marks = draw([table({ columns: 1, rows: 1, background: '#bg', cells: [{ column: 0, row: 0, text: 'x'.repeat(80) }] })]);
    expect(ground(marks).width).toBeLessThanOrEqual(400);
  });

  it('shows the last of two in one place, and nothing of one with no cells', () => {
    expect(texts(draw([table(), table({ cells: [{ column: 0, row: 0, text: 'new' }] })])).map((m) => m.text)).toEqual(['new']);
    expect(draw([table({ cells: [] })])).toEqual([]);
  });

  it('keeps clear of what is in its corner already', () => {
    const taken = [{ x: 10, y: 20, width: 200, height: 40 }];
    const marks = draw([table({ position: 'top-left', background: '#bg' })], taken);
    expect(ground(marks).y).toBeGreaterThanOrEqual(60);
    expect(boxes).toEqual([...taken, ground(marks)]);
    // A table beside it stays where it is.
    expect(ground(draw([table({ background: '#bg' })], taken)).y).toBeLessThan(60);
  });

  it('goes up from the bottom, and stays in its place when there is no room', () => {
    const r = ground(draw([table({ position: 'bottom-left', background: '#bg' })], [{ x: 10, y: 290, width: 100, height: 30 }]));
    expect(r.y + r.height).toBeLessThanOrEqual(290);
    const full = draw([table({ position: 'top-left', background: '#bg' })], [{ x: 10, y: 20, width: 400, height: 290 }]);
    expect(ground(full).y).toBeLessThan(40);
  });

  it('goes to the nearest place that is clear in the middle too, over or under what is there', () => {
    const at = (taken: Rect[]) => ground(draw([table({ position: 'middle-center', background: '#bg' })], taken));
    const free = at([]);
    const under = at([{ x: 150, y: free.y - 60, width: 120, height: 80 }]);
    expect(under.y).toBeGreaterThanOrEqual(free.y + 20);
    const over = at([{ x: 150, y: free.y + 10, width: 120, height: 100 }]);
    expect(over.y + over.height).toBeLessThanOrEqual(free.y + 10);
    // One indicator's own, too.
    const marks = draw([table({ position: 'top-left', background: '#a', rows: 12, cells: Array.from({ length: 12 }, (_, row) => ({ column: 0, row, text: 'row' })) }), table({ position: 'middle-left', background: '#b' })]);
    const [a, b] = [ground(marks, '#a'), ground(marks, '#b')];
    expect(b.y >= a.y + a.height || b.y + b.height <= a.y).toBe(true);
  });

  it('is made smaller where that fits it in the room that is left', () => {
    const rows = Array.from({ length: 10 }, (_, row) => ({ column: 0, row, text: 'row' }));
    const of = (taken: Rect[]) => ground(draw([table({ position: 'top-left', columns: 1, rows: 10, cells: rows, background: '#bg' })], taken));
    const whole = of([]);
    const left = of([{ x: 10, y: 20, width: 400, height: 300 - whole.height + 20 }]);
    expect(left.height).toBeLessThan(whole.height);
    expect(left.y + left.height).toBeLessThanOrEqual(320);
    expect(left.y).toBeGreaterThanOrEqual(20 + 300 - whole.height + 20);
  });

  it('keeps its head on the pane when it is too high for it', () => {
    const rows = Array.from({ length: 100 }, (_, row) => ({ column: 0, row, text: 'row' }));
    for (const position of ['top-right', 'middle-right', 'bottom-right'] as const) {
      const r = ground(draw([table({ position, columns: 1, rows: 100, cells: rows, background: '#bg' })]));
      expect(r.y).toBeGreaterThanOrEqual(20);
      expect(r.y).toBeLessThan(30);
    }
  });

  it('passes over cells that are not in it, or not cells', () => {
    const cells = [{ column: 5, row: 0, text: 'x' }, { column: 0, row: -1, text: 'y' }, null, { column: 0, row: 0, text: 5 }, { column: 1, row: 1, text: 'ok' }] as never;
    expect(texts(draw([table({ cells })])).map((m) => m.text)).toEqual(['ok']);
  });
});

describe('tables of a chart’s indicators', () => {
  class Tables extends IndicatorBase {
    descriptor: IndicatorDescriptor;

    constructor(id: string, placement: 'overlay' | 'panel' = 'overlay') {
      super();
      this.descriptor = { id, name: id, placement, defaultConfig: {}, plots: [{ key: 'v', title: 'V', color: 0 }] };
    }

    calculate(): IndicatorOutput {
      return {
        values: new Map(), series: [],
        drawings: [
          table({ position: 'top-left', background: `#${this.descriptor.id}` }),
          { kind: 'line', from: { bar: 0, value: 1 }, to: { bar: 5, value: 2 }, color: `#line-${this.descriptor.id}` },
        ],
      };
    }
  }
  const engineOf = (placement?: 'overlay' | 'panel') => {
    const engine = new IndicatorEngine();
    const ids = ['one', 'two'].map((id) => {
      engine.register(new Tables(id, placement));
      return engine.addIndicator(id, {}, []);
    });
    return { engine, ids };
  };

  it('stand one under another, under the legend, the same on every draw', () => {
    const { engine } = engineOf();
    engine.setKeepOut(() => [{ x: 10, y: 20, width: 200, height: 40 }]);
    for (let pass = 0; pass < 2; pass++) {
      const r = recorder();
      engine.renderOverlayTables(r.ctx, viewport);
      const [one, two] = ['#one', '#two'].map((color) => ground(r.marks, color));
      expect(one.y).toBeGreaterThanOrEqual(60);
      expect(one.y).toBeLessThan(70);
      expect(two.y).toBeGreaterThanOrEqual(one.y + one.height);
    }
  });

  it('are over every indicator’s lines, and apart from them, as the GPU draws words over all it draws', () => {
    const { engine } = engineOf();
    const r = recorder();
    engine.renderOverlays(r.ctx, viewport);
    const at = (color: string) => r.marks.findIndex((m) => m.color === color);
    expect(at('#one')).toBeGreaterThan(at('#line-two'));
    const lines = recorder();
    for (const step of engine.overlayDraws(viewport)) step(lines.ctx);
    expect(lines.marks.map((m) => m.color)).toEqual(['#line-one', '#line-two']);
  });

  it('go with an indicator that is hidden', () => {
    const { engine, ids } = engineOf();
    engine.setVisible(ids[0], false);
    const r = recorder();
    engine.renderOverlayTables(r.ctx, viewport);
    expect(r.marks.some((m) => m.color === '#one')).toBe(false);
    expect(r.marks.some((m) => m.color === '#two')).toBe(true);
  });

  it('are drawn in a pane of their own too, clear of one another', () => {
    const { engine, ids } = engineOf('panel');
    const r = recorder();
    engine.renderPanelTables(r.ctx, ids, viewport);
    expect(ground(r.marks, '#two').y).toBeGreaterThanOrEqual(ground(r.marks, '#one').y + ground(r.marks, '#one').height);
    // With its lines there are none of its tables: they come after.
    const lines = recorder();
    engine.renderPanel(lines.ctx, ids[0], viewport);
    expect(lines.marks.map((m) => m.color)).toEqual(['#line-one']);
  });
});
