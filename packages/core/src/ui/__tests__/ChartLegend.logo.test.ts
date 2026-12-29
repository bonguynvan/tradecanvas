import { describe, it, expect } from 'vitest';
import type { ViewportState, OHLCBar } from '@tradecanvas/commons';
import { DARK_THEME } from '@tradecanvas/commons';
import type { CellImage } from '../../finance/ImageStore.js';
import { ChartLegend } from '../ChartLegend.js';

const viewport: ViewportState = {
  visibleRange: { from: 0, to: 10 },
  priceRange: { min: 90, max: 120 },
  barWidth: 6,
  barSpacing: 2,
  offset: 0,
  chartRect: { x: 0, y: 0, width: 900, height: 200 },
};
const bars: OHLCBar[] = [105, 106].map((close) => ({ time: 0, open: 100, high: 111, low: 99, close, volume: 1500 }));
const logo: CellImage = { source: {} as CanvasImageSource, width: 64, height: 32 };

/** What was written where, and the pictures drawn: x, y, width and height. */
function recordingCtx() {
  const texts: { text: string; x: number; y: number }[] = [];
  const images: { source: unknown; box: number[] }[] = [];
  const state: Record<string | symbol, unknown> = {};
  const ctx = new Proxy(state, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      if (prop === 'measureText') return (t: string) => ({ width: t.length * 6 });
      if (prop === 'fillText') return (text: string, x: number, y: number) => { texts.push({ text, x, y }); };
      if (prop === 'drawImage') return (source: unknown, ...box: number[]) => { images.push({ source, box }); };
      return () => {};
    },
    set: (target, prop, value) => Reflect.set(target, prop, value),
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, texts, images };
}

function legendOf(symbol = 'NQ'): ChartLegend {
  const legend = new ChartLegend();
  legend.setSymbol(symbol);
  legend.setTimeframe('5m');
  return legend;
}

const titleOf = (texts: { text: string; x: number; y: number }[]) => texts.find((t) => t.text.startsWith('NQ'))!;

describe('ChartLegend: the symbol’s logo', () => {
  it('draws it before the name, which makes room for it', () => {
    const legend = legendOf();
    const plain = recordingCtx();
    legend.render(plain.ctx, viewport, DARK_THEME, bars);
    legend.setLogo(logo);
    const { ctx, texts, images } = recordingCtx();
    legend.render(ctx, viewport, DARK_THEME, bars);

    expect(plain.images).toEqual([]);
    expect(images.map((i) => i.source)).toEqual([logo.source]);
    const [x, y, width, height] = images[0].box;
    // Whole inside its disc: twice as wide as it is tall, as the picture is.
    expect(width).toBe(height * 2);
    const title = titleOf(texts);
    expect(x).toBe(titleOf(plain.texts).x);
    expect(title.x).toBeGreaterThan(x + width);
    // About the middle of the text, 12 px tall from its top.
    expect(y + height / 2).toBe(title.y + 6);
    // The prices move along with the name, and stay on its line.
    const open = (list: typeof texts) => list.find((t) => t.text === 'O')!;
    expect(open(texts).x - open(plain.texts).x).toBe(title.x - x);
    expect(open(texts).y).toBe(title.y);
  });

  it('is left out with showLogo off, or with no name to go before', () => {
    const legend = legendOf();
    legend.setLogo(logo);
    for (const config of [{ showLogo: false }, { showLogo: true, showSymbol: false }]) {
      legend.setConfig(config);
      const { ctx, images } = recordingCtx();
      legend.render(ctx, viewport, DARK_THEME, bars);
      expect(images).toEqual([]);
    }
  });

  it('takes no line of its own, and counts in the width drawings keep clear of', () => {
    const legend = legendOf();
    legend.render(recordingCtx().ctx, viewport, DARK_THEME, bars);
    const { height, width } = { height: legend.getHeight(), width: legend.getWidth() };
    legend.setLogo(logo);
    legend.render(recordingCtx().ctx, viewport, DARK_THEME, bars);
    expect(legend.getHeight()).toBe(height);
    expect(legend.getWidth()).toBeGreaterThan(width);
  });
});
