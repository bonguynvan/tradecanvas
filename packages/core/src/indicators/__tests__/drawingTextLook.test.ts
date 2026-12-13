import { describe, it, expect } from 'vitest';
import type { IndicatorDrawing, IndicatorTableDrawing, ViewportState } from '@tradecanvas/commons';
import { MONO_FONT_FAMILY } from '@tradecanvas/commons';
import { renderIndicatorDrawings } from '../indicatorDrawings.js';
import { renderIndicatorTables } from '../indicatorTables.js';

interface Written { text: string; font: string; x: number; y: number }

/** A glyph is 6 px wide, 8 in a monospaced face and 7 in bold: a text measured in another face than it is written in shows. */
const glyph = (font: string) => (font.includes('monospace') ? 8 : font.includes('bold') ? 7 : 6);

/** Records each text with the font it is written in, each rectangle filled, and each text measured. */
function recorder() {
  const written: Written[] = [];
  const filled: { x: number; y: number; w: number; h: number }[] = [];
  const measured: string[] = [];
  let rects: typeof filled = [];
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: 'left', textBaseline: 'top', lineCap: 'butt', lineJoin: 'miter',
    beginPath() { rects = []; },
    moveTo() {}, lineTo() {}, arc() {}, closePath() {}, stroke() {}, setLineDash() {}, save() {}, restore() {}, strokeText() {},
    getTransform: () => ({ a: 1, d: 1, e: 0, f: 0 }),
    rect(x: number, y: number, w: number, h: number) { rects.push({ x, y, w, h }); },
    roundRect(x: number, y: number, w: number, h: number) { rects.push({ x, y, w, h }); },
    fill() { filled.push(...rects); },
    fillText(text: string, x: number, y: number) { written.push({ text, font: (this as { font: string }).font, x, y }); },
    measureText(text: string) { measured.push(text); return { width: text.length * glyph((this as { font: string }).font) }; },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, written, filled, measured };
}

// 10 px per bar from x 4 (bar 0's middle); values 0..100 over y 100..0.
const viewportOf = (width = 400): ViewportState => ({
  visibleRange: { from: 0, to: width / 10 - 1 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width, height: 100 },
} as ViewportState);
const style = { colors: ['#first'], lineWidths: [1.5], opacity: 1 };
const SIZE = 10;

const draw = (drawings: IndicatorDrawing[], r = recorder(), viewport = viewportOf()) => {
  renderIndicatorDrawings(r.ctx, drawings, viewport, style, SIZE, 'Chart Face');
  return r;
};

const label = (over: Record<string, unknown> = {}) => ({ kind: 'label', at: { bar: 20, value: 50 }, text: 'abcd', ...over }) as IndicatorDrawing;

describe("a label's text", () => {
  it("is written in the chart's face, upright and plain, when it says nothing", () => {
    expect(draw([label()]).written).toMatchObject([{ text: 'abcd', font: `${SIZE}px Chart Face` }]);
    expect(draw([label({ font: 'default', bold: false, italic: false })]).written[0].font).toBe(`${SIZE}px Chart Face`);
  });

  it('is written in a monospaced face, bold or italic as it asks, at its own size', () => {
    expect(draw([label({ font: 'monospace' })]).written[0].font).toBe(`${SIZE}px ${MONO_FONT_FAMILY}`);
    expect(draw([label({ bold: true })]).written[0].font).toBe(`bold ${SIZE}px Chart Face`);
    expect(draw([label({ italic: true })]).written[0].font).toBe(`italic ${SIZE}px Chart Face`);
    expect(draw([label({ font: 'monospace', bold: true, italic: true, size: 14 })]).written[0].font).toBe(`italic bold 14px ${MONO_FONT_FAMILY}`);
  });

  it('has a bubble as wide as its words in the face they are written in', () => {
    const plain = draw([label()]).filled[0];
    const mono = draw([label({ font: 'monospace' })]).filled[0];
    const bold = draw([label({ bold: true })]).filled[0];
    // Four glyphs: 6, 8 and 7 px each, and 5 px of room on either side.
    expect([plain.w, mono.w, bold.w]).toEqual([34, 42, 38]);
  });

  it('is looked for further off the bars in view in bold, its words being wider', () => {
    // Forty glyphs of 10 px: 15 bars to either side of its point at 0.7 of its size a glyph, 17 at 0.8.
    const far = (over: Record<string, unknown>) => label({ at: { bar: -17, value: 50 }, text: 'W'.repeat(40), ...over });
    expect(draw([far({})]).written).toHaveLength(0);
    expect(draw([far({ bold: true })]).written).toHaveLength(1);
  });

  it('takes no look that is not one of them', () => {
    const odd = draw([label({ font: 'Comic Sans MS, url(x)', bold: 'yes', italic: 1 })]).written[0];
    expect(odd.font).toBe(`${SIZE}px Chart Face`);
  });
});

const box = (over: Record<string, unknown> = {}) =>
  ({ kind: 'box', from: { bar: 10, value: 90 }, to: { bar: 16, value: 10 }, text: 'aaaa bbbb cccc', ...over }) as IndicatorDrawing;

describe("a box's text", () => {
  it('is written in a monospaced face, bold or italic as it asks', () => {
    expect(draw([box()]).written[0].font).toBe(`${SIZE}px Chart Face`);
    expect(draw([box({ textFont: 'monospace', textBold: true, textItalic: true, textSize: 12 })]).written[0].font).toBe(`italic bold 12px ${MONO_FONT_FAMILY}`);
  });

  it('is on one line however long, unless it is to wrap', () => {
    expect(draw([box()]).written.map((w) => w.text)).toEqual(['aaaa bbbb cccc']);
    expect(draw([box({ textWrap: false })]).written.map((w) => w.text)).toEqual(['aaaa bbbb cccc']);
  });

  it('wraps at its spaces to the room between its sides', () => {
    // 60 px between its corners, 4 px of room on either side: 52 px, eight glyphs of 6 px.
    const { written } = draw([box({ textWrap: true })]);
    expect(written.map((w) => w.text)).toEqual(['aaaa', 'bbbb', 'cccc']);
    // One under another about the box's middle, a line 1.25 of its size under the last.
    expect(written.map((w) => w.y)).toEqual([37.5, 50, 62.5]);
  });

  it('keeps on a line the words that fit on it together', () => {
    const { written } = draw([box({ textWrap: true, text: 'aa bb cc dd ee' })]);
    expect(written.map((w) => w.text)).toEqual(['aa bb cc', 'dd ee']);
  });

  it('wraps a line as wide as the face it is written in makes it', () => {
    // Eight glyphs fit at 6 px each, six at 8.
    const { written } = draw([box({ textWrap: true, text: 'aa bb cc dd ee', textFont: 'monospace' })]);
    expect(written.map((w) => w.text)).toEqual(['aa bb', 'cc dd', 'ee']);
  });

  it('breaks a word longer than the room, and keeps the lines the text has', () => {
    const { written } = draw([box({ textWrap: true, text: 'abcdefghijkl\nx y' })]);
    expect(written.map((w) => w.text)).toEqual(['abcdefgh', 'ijkl', 'x y']);
  });

  it('keeps an empty line, and writes every glyph when the room is less than one', () => {
    expect(draw([box({ textWrap: true, text: 'a\n\nb' })]).written.map((w) => w.text)).toEqual(['a', '', 'b']);
    const narrow = box({ textWrap: true, text: 'abc', from: { bar: 10, value: 90 }, to: { bar: 10.5, value: 10 } });
    expect(draw([narrow]).written.map((w) => w.text)).toEqual(['a', 'b', 'c']);
  });

  it('wraps to the whole box, the part of it past the pane too: its lines do not change as it is scrolled', () => {
    // 34 px of it are on the pane, room for four glyphs; the whole of it has room for eight.
    const wide = box({ textWrap: true, text: 'aa bb cc dd', from: { bar: -3, value: 90 }, to: { bar: 3, value: 10 } });
    expect(draw([wide]).written.map((w) => w.text)).toEqual(['aa bb cc', 'dd']);
  });

  it('is not broken again as the chart is scrolled, where its sides are not to the last digit as far apart', () => {
    const one = box({ textWrap: true });
    const r = recorder();
    draw([one], r);
    let before = r.measured.length;
    const each: number[] = [];
    for (let i = 1; i <= 40; i++) {
      draw([one], r, { ...viewportOf(), offset: i * 0.37 } as ViewportState);
      each.push(r.measured.length - before);
      before = r.measured.length;
    }
    // No word of it is measured again for its lines.
    expect(new Set(each)).toEqual(new Set([0]));
  });

  it('is broken again when its text, its size, its face or the chart\'s face changes under it', () => {
    const one = box({ textWrap: true, text: 'aa bb cc dd ee' }) as unknown as Record<string, unknown>;
    const lines = (family = 'Chart Face') => {
      const r = recorder();
      renderIndicatorDrawings(r.ctx, [one as unknown as IndicatorDrawing], viewportOf(), style, SIZE, family);
      return r.written.map((w) => w.text);
    };
    expect(lines()).toEqual(['aa bb cc', 'dd ee']);
    one.text = 'aa bb';
    expect(lines()).toEqual(['aa bb']);
    one.text = 'aa bb cc dd ee';
    one.textFont = 'monospace';
    expect(lines()).toEqual(['aa bb', 'cc dd', 'ee']);
    one.textFont = undefined;
    one.textBold = true;
    expect(lines()).toEqual(['aa bb', 'cc dd', 'ee']);
    one.textBold = false;
    expect(lines()).toEqual(['aa bb cc', 'dd ee']);
    // A chart in a monospaced face of its own: the same box, other lines.
    expect(lines('Chart monospace')).toEqual(['aa bb', 'cc dd', 'ee']);
  });

  it('is on a hundred lines at the most, in a box too narrow for its words', () => {
    const sliver = box({ textWrap: true, text: 'x'.repeat(4096), from: { bar: 10, value: 90 }, to: { bar: 10, value: 10 } });
    const r = draw([sliver]);
    expect(r.written).toHaveLength(100);
    expect(r.measured.length).toBeLessThan(1000);
  });

  it('is measured once while the box is as wide and its text the same, and again when either changes', () => {
    const one = box({ textWrap: true });
    const r = recorder();
    draw([one], r);
    const first = r.measured.length;
    expect(first).toBeGreaterThan(0);
    draw([one], r);
    const second = r.measured.length - first;
    // Drawn again it is still measured for its place, but its words are not gone through again.
    expect(second).toBeLessThan(first);
    draw([one], r);
    expect(r.measured.length - first - second).toBe(second);
    // Twice as many px a bar: twice as wide, and all on one line.
    const zoomed = { ...viewportOf(), barWidth: 18, visibleRange: { from: 0, to: 19 } } as ViewportState;
    expect(draw([one], recorder(), zoomed).written.map((w) => w.text)).toEqual(['aaaa bbbb cccc']);
    expect(draw([one]).written.map((w) => w.text)).toEqual(['aaaa', 'bbbb', 'cccc']);
  });
});

const table = (cells: IndicatorTableDrawing['cells']): IndicatorDrawing => ({ kind: 'table', position: 'top-left', columns: 2, rows: 1, cells });
const drawTable = (cells: IndicatorTableDrawing['cells'], viewport = viewportOf()) => {
  const r = recorder();
  const boxes = renderIndicatorTables(r.ctx, [table(cells)], viewport, style, { fontSize: SIZE, fontFamily: 'Chart Face' });
  return { ...r, box: boxes[boxes.length - 1] };
};

describe("a table cell's text", () => {
  it('is written in a monospaced face, bold or italic as it asks, each cell its own', () => {
    const { written } = drawTable([
      { column: 0, row: 0, text: 'plain' },
      { column: 1, row: 0, text: 'fig', font: 'monospace', bold: true, italic: true, size: 12 },
    ]);
    expect(written).toMatchObject([
      { text: 'plain', font: `${SIZE}px Chart Face` },
      { text: 'fig', font: `italic bold 12px ${MONO_FONT_FAMILY}` },
    ]);
  });

  it('is as wide as its words in the face they are written in', () => {
    const plain = drawTable([{ column: 0, row: 0, text: 'abcd' }]).box;
    const mono = drawTable([{ column: 0, row: 0, text: 'abcd', font: 'monospace' }]).box;
    // Four glyphs of 6 px, or of 8, and 6 px of room on either side.
    expect([plain.width, mono.width]).toEqual([36, 44]);
  });

  it('keeps its look when the table is made smaller to fit its pane', () => {
    const { written } = drawTable([{ column: 0, row: 0, text: 'x'.repeat(30), bold: true }], viewportOf(120));
    expect(written[0].font).toMatch(/^bold [\d.]+px Chart Face$/);
    expect(written[0].font).not.toBe(`bold ${SIZE}px Chart Face`);
  });
});
