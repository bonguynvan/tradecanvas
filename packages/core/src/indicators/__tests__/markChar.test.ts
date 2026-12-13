import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlot, IndicatorStyle, ViewportState } from '@tradecanvas/commons';
import { renderPlots } from '../plots.js';
import { markCharacter } from '../marks.js';

interface Word { text: string; x: number; y: number; color: string; font: string; align: string; baseline: string }

function recorder() {
  const words: Word[] = [];
  const fills: string[] = [];
  const calls: string[] = [];
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '', lineJoin: '',
    beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, rect() {}, closePath() {}, setLineDash() {}, stroke() {}, strokeText() {},
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    // A shape drawn: a path filled.
    fill() { fills.push(this.fillStyle); },
    measureText: (text: string) => ({ width: text.length * 6 }),
    fillText(text: string, x: number, y: number) { words.push({ text, x, y, color: this.fillStyle, font: this.font, align: this.textAlign, baseline: this.textBaseline }); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, words, fills, calls };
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
const STYLE: IndicatorStyle = { colors: ['#ffffff', '#b'], lineWidths: [1.5], opacity: 1 };
const ONE: IndicatorOutput = { values: new Map([[0, { m: 70 }]]), series: [{ m: 70 }, null] };
const face = { fontSize: 11, fontFamily: 'Face', ink: '#ink', ground: '#101010' };
function draw(plot: Partial<IndicatorPlot>, view: Partial<ViewportState> = {}, output: IndicatorOutput = ONE, style: IndicatorStyle = STYLE) {
  const got = recorder();
  renderPlots(got.ctx, output, { ...viewport, ...view } as ViewportState, style, [{ key: 'm', title: 'M', color: 0, kind: 'markers', shape: 'square', ...plot }], [], true, undefined, undefined, face);
  return got;
}

describe('a mark that is a character', () => {
  it('is written on its bar in place of the shape, in the mark\'s colour and the chart\'s face', () => {
    const got = draw({ char: 'B', position: 'value' });
    expect(got.fills).toEqual([]);
    expect(got.words).toEqual([{ text: 'B', x: 8, y: 30, color: '#ffffff', font: '11px Face', align: 'center', baseline: 'middle' }]);
  });

  it('is as high as the plot\'s size, within what a mark may be', () => {
    expect(draw({ char: 'B', size: 20 }).words[0].font).toBe('20px Face');
    expect(draw({ char: 'B', size: 400 }).words[0].font).toBe('40px Face');
    expect(draw({ char: 'B', size: 0.5 }).words[0].font).toBe('2px Face');
  });

  it('is as high as the viewer\'s size over the plot\'s', () => {
    const got = draw({ char: 'B', size: 20 }, {}, ONE, { ...STYLE, plots: { m: { size: 14 } } });
    expect(got.words[0].font).toBe('14px Face');
  });

  it('stands clear of its bar by its own height', () => {
    const small = draw({ char: 'B', position: 'aboveBar', size: 10 }).words[0].y;
    const large = draw({ char: 'B', position: 'aboveBar', size: 30 }).words[0].y;
    // Over the bar's high at 40, the larger one further up.
    expect(small).toBeLessThan(40);
    expect(large).toBe(small - 10);
  });

  it('takes its bar\'s own colour', () => {
    const output: IndicatorOutput = { values: new Map([[0, { m: 70, c: 0 }], [1, { m: 70, c: 1 }]]), series: [{ m: 70, c: 0 }, { m: 70, c: 1 }], palette: ['#00aa00', '#aa0000'] };
    const got = draw({ char: 'B', paletteBy: 'c' }, {}, output);
    expect(got.words.map((w) => [w.x, w.color])).toEqual([[8, '#00aa00'], [28, '#aa0000']]);
  });

  it('is not written in a colour that is not seen', () => {
    const output: IndicatorOutput = { values: new Map([[0, { m: 70, c: 0 }]]), series: [{ m: 70, c: 0 }, null], palette: ['#00000000'] };
    expect(draw({ char: 'B', paletteBy: 'c' }, {}, output).words).toEqual([]);
  });

  it('has the plot\'s words beyond it, in their own face and ink', () => {
    const got = draw({ char: 'B', size: 20, position: 'belowBar', text: 'Buy' });
    const [char, words] = got.words;
    expect(char).toEqual(expect.objectContaining({ text: 'B', font: '20px Face', color: '#ffffff' }));
    expect(words).toEqual(expect.objectContaining({ text: 'Buy', font: '11px Face', color: '#ink' }));
    // Under the bar's low at 60: the character, then the words under its whole height.
    expect(char.y).toBeGreaterThan(60);
    expect(words.y).toBeGreaterThan(char.y + 10);
  });

  it('is the first of several, a pair of units kept whole', () => {
    expect(draw({ char: 'Buy' }).words.map((w) => w.text)).toEqual(['B']);
    expect(draw({ char: '\u{1D7D9}\u{1D7DA}' }).words.map((w) => w.text)).toEqual(['\u{1D7D9}']);
  });

  it('gives way to another shape the viewer picked', () => {
    const got = draw({ char: 'B' }, {}, ONE, { ...STYLE, plots: { m: { shape: 'diamond' } } });
    expect(got.words).toEqual([]);
    expect(got.fills).toEqual(['#ffffff']);
  });

  it('stays under a style that holds the plot\'s own shape, as the settings leave one they put back', () => {
    const got = draw({ char: 'B' }, {}, ONE, { ...STYLE, plots: { m: { visible: true, shape: 'square', size: 'auto' } } });
    expect(got.words.map((w) => w.text)).toEqual(['B']);
    expect(got.fills).toEqual([]);
    // A plot that declares no shape is a dot's.
    const dotted = recorder();
    renderPlots(dotted.ctx, ONE, viewport, { ...STYLE, plots: { m: { shape: 'dot' } } }, [{ key: 'm', title: 'M', color: 0, kind: 'markers', char: 'B' }], [], true, undefined, undefined, face);
    expect(dotted.words.map((w) => w.text)).toEqual(['B']);
  });

  it('is over a label the plot declares', () => {
    const got = draw({ char: 'B', shape: 'labelUp', text: 'Buy' });
    expect(got.fills).toEqual([]);
    expect(got.words.map((w) => w.text)).toEqual(['B', 'Buy']);
  });

  it('is the plot\'s shape zoomed out, where a character is a smear', () => {
    const got = draw({ char: 'B' }, { barWidth: 0.4, barSpacing: 0.1 });
    expect(got.words).toEqual([]);
    expect(got.fills).toEqual(['#ffffff']);
  });

  it('is the plot\'s shape when it is none, or a blank', () => {
    for (const char of ['', ' ']) {
      const got = draw({ char });
      expect(got.words).toEqual([]);
      expect(got.fills).toEqual(['#ffffff']);
    }
  });

  it('leaves the context as it was', () => {
    expect(draw({ char: 'B' }).calls).toEqual(['save', 'restore']);
    expect(draw({ char: 'B', text: 'Buy' }).calls).toEqual(['save', 'restore']);
  });
});

describe('the character a plot draws', () => {
  it('is its first, as a reader sees it', () => {
    expect(markCharacter({ char: 'Buy' })).toBe('B');
    expect(markCharacter({ char: 'e\u0301x' })).toBe('e\u0301');
    expect(markCharacter({ char: '' })).toBeUndefined();
    expect(markCharacter({})).toBeUndefined();
  });

  it('is none of blanks alone, which would hide the mark, and the first after blanks before it', () => {
    expect(markCharacter({ char: ' ' })).toBeUndefined();
    expect(markCharacter({ char: '\n\t ' })).toBeUndefined();
    expect(markCharacter({ char: ' B' })).toBe('B');
  });

  it('is none once the viewer has another shape than the plot\'s', () => {
    expect(markCharacter({ char: 'B', shape: 'square' }, { shape: 'diamond' })).toBeUndefined();
    expect(markCharacter({ char: 'B', shape: 'square' }, { shape: 'square' })).toBe('B');
    expect(markCharacter({ char: 'B' }, { shape: 'dot' })).toBe('B');
    expect(markCharacter({ char: 'B' }, {})).toBe('B');
  });
});
