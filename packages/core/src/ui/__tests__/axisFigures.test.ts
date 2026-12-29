import { describe, it, expect, vi } from 'vitest';
import type { OHLCBar, Theme, ViewportState } from '@tradecanvas/commons';
import { DARK_THEME, GRAPHITE_DARK_THEME } from '@tradecanvas/commons';
import { PriceAxis } from '../../axis/PriceAxis.js';
import { TimeAxis } from '../../axis/TimeAxis.js';
import { CurrentPriceLine } from '../../realtime/CurrentPriceLine.js';
import { CrosshairHandler } from '../../interaction/CrosshairHandler.js';
import { renderAxisValueLabels } from '../axisValueLabels.js';
import { axisFigureFont, axisTagSize } from '../chartType.js';

// The last price's tag, a value's tag and the crosshair's pills were written bold, and the axis's
// own labels at 500: a column of heavy figures, each tag wider than the labels it sat among.

const viewport: ViewportState = {
  visibleRange: { from: 0, to: 49 },
  priceRange: { min: 83_000, max: 85_000 },
  barWidth: 8,
  barSpacing: 2,
  offset: 0,
  chartRect: { x: 0, y: 0, width: 500, height: 300 },
};

const bars: OHLCBar[] = Array.from({ length: 50 }, (_, i) => ({
  time: Date.UTC(2026, 0, 5, 9) + i * 300_000, open: 84_000, high: 84_100, low: 83_900, close: 84_000, volume: 1,
}));

/** A canvas that records the font each text was written in. */
function recordingCtx(): { ctx: CanvasRenderingContext2D; fonts: () => string[] } {
  const written: { text: string; font: string }[] = [];
  const state: Record<string, unknown> = { font: '' };
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'measureText') return (text: string) => ({ width: text.length * 7 });
      if (key === 'fillText') return (text: string) => { written.push({ text, font: String(target.font) }); };
      return key in target ? target[key] : vi.fn();
    },
    set(target, key: string, value) { target[key] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, fonts: () => written.map((w) => w.font) };
}

/** Whether a canvas font names a weight ("bold 12px …", "600 12px …"). */
const weighted = (font: string) => /^(bold|[1-9]00)\s/.test(font);

describe('the font of a figure on an axis', () => {
  it('is plain, in the size and the face given', () => {
    expect(axisFigureFont(12, 'system-ui')).toBe('12px system-ui');
  });

  it('is no smaller than 11 px on the last price’s tag', () => {
    expect(axisTagSize(10)).toBe(11);
    expect(axisTagSize(12)).toBe(12);
  });
});

describe.each([['the default theme', DARK_THEME as Theme], ['Graphite', GRAPHITE_DARK_THEME as Theme]])('figures on the axes, in %s', (_name, theme) => {
  const plain = `${theme.font.sizeSmall}px ${theme.font.family}`;

  it('writes the price axis’s labels plain', () => {
    const { ctx, fonts } = recordingCtx();
    new PriceAxis().render(ctx, viewport, theme);
    expect(fonts().length).toBeGreaterThan(2);
    expect([...new Set(fonts())]).toEqual([plain]);
  });

  it('writes the last price’s tag plain', () => {
    const line = new CurrentPriceLine();
    line.setPrice(84_210.5);
    const { ctx, fonts } = recordingCtx();
    line.render(ctx, viewport, theme);
    expect(fonts().length).toBeGreaterThan(0);
    expect(fonts().filter(weighted)).toEqual([]);
  });

  it('writes a value’s tag plain', () => {
    const { ctx, fonts } = recordingCtx();
    renderAxisValueLabels(ctx, [{ y: 50, text: '84,101.5', color: '#2a5bd7' }], 500, 70, { top: 0, bottom: 300 }, theme);
    expect(fonts()).toEqual([plain]);
  });

  it('writes the crosshair’s price and time plain', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.onPointerMove({ x: 204, y: 150 });
    const { ctx, fonts } = recordingCtx();
    handler.renderAxisLabels(ctx, viewport, theme, bars);
    expect(fonts().length).toBeGreaterThanOrEqual(2);
    expect(fonts().filter(weighted)).toEqual([]);
  });

  it('writes the time axis’s hours plain, a day’s first label still strong', () => {
    const axis = new TimeAxis();
    axis.setTimezoneOffset(0);
    const { ctx, fonts } = recordingCtx();
    axis.render(ctx, viewport, theme, bars);
    expect(fonts()).toContain(plain);
    expect(fonts().filter((font) => /^500\s/.test(font))).toEqual([]);
  });
});
