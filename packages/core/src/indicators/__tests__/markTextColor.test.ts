import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlot, IndicatorStyle, ViewportState } from '@tradecanvas/commons';
import { renderPlots } from '../plots.js';

interface Word { text: string; x: number; color: string }

function recorder() {
  const words: Word[] = [];
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '', lineJoin: '',
    beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, rect() {}, closePath() {}, setLineDash() {}, stroke() {}, strokeText() {}, fill() {},
    save() {}, restore() {},
    measureText: (text: string) => ({ width: text.length * 6 }),
    fillText(text: string, x: number) { words.push({ text, x, color: this.fillStyle }); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, words };
}

const BARS = [0, 1, 2].map((time) => ({ time, open: 50, high: 60, low: 40, close: 55, volume: 1 }));
// 20 px a bar, the first centred at 8: words 12 px wide are whole in the pane there.
const viewport = {
  visibleRange: { from: 0, to: 2 }, priceRange: { min: 0, max: 100 },
  barWidth: 16, barSpacing: 4, offset: 0, chartRect: { x: 0, y: 0, width: 600, height: 100 }, data: BARS,
} as unknown as ViewportState;
const STYLE: IndicatorStyle = { colors: ['#ffffff'], lineWidths: [1.5], opacity: 1 };
const face = { fontSize: 11, fontFamily: 'Face', ink: '#ink', ground: '#101010' };
const PALETTE = ['#00aa00', '#aa0000', '#00000000'];

/** Three marked bars, each given the fields of `points`. */
function output(points: Record<string, number>[]): IndicatorOutput {
  const series = points.map((point) => ({ m: 70, ...point }));
  return { values: new Map(series.map((point, i) => [i, point])), series, palette: PALETTE };
}

function draw(plot: Partial<IndicatorPlot>, points: Record<string, number>[]) {
  const got = recorder();
  renderPlots(got.ctx, output(points), viewport, STYLE, [{ key: 'm', title: 'M', color: 0, kind: 'markers', shape: 'square', text: 'Hi', ...plot }], [], true, undefined, undefined, face);
  return got.words.map((w) => [w.x, w.color]);
}

describe("a mark's words coloured bar by bar", () => {
  it("are written in their bar's own colour", () => {
    expect(draw({ textPaletteBy: 't' }, [{ t: 0 }, { t: 1 }, { t: 0 }])).toEqual([[8, '#00aa00'], [28, '#aa0000'], [48, '#00aa00']]);
  });

  it("are in the plot's text colour on a bar given none, or with none in the chart's ink", () => {
    expect(draw({ textPaletteBy: 't', textColor: '#abcdef' }, [{ t: 1 }, {}, {}])).toEqual([[8, '#aa0000'], [28, '#abcdef'], [48, '#abcdef']]);
    expect(draw({ textPaletteBy: 't' }, [{}, { t: 1 }, {}])).toEqual([[8, '#ink'], [28, '#aa0000'], [48, '#ink']]);
  });

  it('pass over a place that names no colour', () => {
    expect(draw({ textPaletteBy: 't', textColor: '#abcdef' }, [{ t: 7 }, { t: 1 }, { t: 0.5 }])).toEqual([[8, '#abcdef'], [28, '#aa0000'], [48, '#abcdef']]);
    expect(draw({ textPaletteBy: 't', textColor: '#abcdef' }, [{ t: -1 }, { t: 0 }, { t: Number.NaN }])).toEqual([[8, '#abcdef'], [28, '#00aa00'], [48, '#abcdef']]);
  });

  it('are by a character too', () => {
    const got = draw({ char: 'B', textPaletteBy: 't' }, [{ t: 0 }, { t: 1 }, {}]);
    // The character in the mark's colour, then its words.
    expect(got.filter(([, color]) => color === '#ffffff')).toHaveLength(3);
    expect(got.slice(3)).toEqual([[8, '#00aa00'], [28, '#aa0000'], [48, '#ink']]);
  });

  it("are in a label's bubble, over the ink picked for it", () => {
    // A white bubble takes dark words, but for the bar given its own.
    const got = draw({ shape: 'labelUp', textPaletteBy: 't' }, [{ t: 1 }, {}, {}]);
    expect(got[0][1]).toBe('#aa0000');
    expect(got[1][1]).toBe(got[2][1]);
    expect(got[1][1]).not.toBe('#aa0000');
  });

  it('are written by a mark that is not seen only on the bars given a colour', () => {
    // The marks clear on every bar: words with no colour of their own go with them.
    const clear = { c: 2 };
    expect(draw({ paletteBy: 'c', textPaletteBy: 't' }, [{ ...clear, t: 0 }, clear, { ...clear, t: 1 }])).toEqual([[8, '#00aa00'], [48, '#aa0000']]);
    expect(draw({ paletteBy: 'c', textPaletteBy: 't', shape: 'labelDown' }, [clear, { ...clear, t: 1 }, clear])).toEqual([[28, '#aa0000']]);
  });

  it('are not written in a colour that is not seen', () => {
    expect(draw({ textPaletteBy: 't' }, [{ t: 2 }, { t: 0 }, { t: 2 }])).toEqual([[28, '#00aa00']]);
    // The plot's own too, but on the bar given one that is.
    expect(draw({ textPaletteBy: 't', textColor: 'transparent' }, [{}, { t: 1 }, {}])).toEqual([[28, '#aa0000']]);
    expect(draw({ textColor: '#12345600' }, [{}, {}, {}])).toEqual([]);
  });
});
