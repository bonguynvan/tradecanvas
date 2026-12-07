import { describe, it, expect } from 'vitest';
import type { ViewportState } from '@tradecanvas/commons';
import { DARK_THEME } from '@tradecanvas/commons';
import { DepthHeatmapRenderer } from '../DepthHeatmapRenderer.js';
import { DepthOverlayLayer } from '../../trading/DepthOverlay.js';
import { STALE_BOOK_ALPHA } from '../../style/staleBook.js';

const viewport: ViewportState = {
  visibleRange: { from: 0, to: 20 },
  priceRange: { min: 90, max: 110 },
  barWidth: 10,
  barSpacing: 2,
  offset: 0,
  chartRect: { x: 0, y: 0, width: 240, height: 200 },
};
const book = { bids: [{ price: 99, volume: 5 }, { price: 98, volume: 2 }], asks: [{ price: 101, volume: 3 }, { price: 102, volume: 4 }] };

/** The alpha each rect was filled at. */
function alphas(draw: (ctx: CanvasRenderingContext2D) => void): number[] {
  const seen: number[] = [];
  const state = { globalAlpha: 1 };
  const stack: number[] = [];
  const ctx = new Proxy(state as Record<string, unknown>, {
    get: (target, key: string) => {
      if (key in target) return target[key];
      if (key === 'measureText') return () => ({ width: 10 });
      if (key === 'save') return () => stack.push(state.globalAlpha);
      if (key === 'restore') return () => { state.globalAlpha = stack.pop() ?? 1; };
      if (key === 'fillRect') return () => seen.push(state.globalAlpha);
      return () => {};
    },
    set: (target, key: string, value) => {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  draw(ctx);
  return seen;
}

// A book the feed stopped telling, or that missed a change, is drawn faint: it may not be the market's now.
describe('a book out of date', () => {
  it('draws the overlay faint, and whole again once it is current', () => {
    const layer = new DepthOverlayLayer();
    layer.setConfig({ enabled: true });
    layer.setData(book);
    const live = alphas((c) => layer.render(c, viewport, DARK_THEME));
    layer.setStale(true);
    const stale = alphas((c) => layer.render(c, viewport, DARK_THEME));
    expect(stale.length).toBe(live.length);
    stale.forEach((a, i) => expect(a).toBeCloseTo(live[i] * STALE_BOOK_ALPHA, 6));
    layer.setStale(false);
    expect(alphas((c) => layer.render(c, viewport, DARK_THEME))).toEqual(live);
  });

  // The older columns are books recorded at their time, and stay true: only the newest claims to be the book now.
  it('draws the heatmap’s newest column faint, and the columns before it as they were', () => {
    const heat = new DepthHeatmapRenderer();
    heat.setVisible(true);
    heat.push(0, book);
    heat.push(5, book);
    const live = alphas((c) => heat.render(c, viewport, DARK_THEME));
    heat.setStale(true);
    const stale = alphas((c) => heat.render(c, viewport, DARK_THEME));
    expect(live.length).toBe(8);
    stale.slice(0, 4).forEach((a, i) => expect(a).toBeCloseTo(live[i], 6));
    stale.slice(4).forEach((a, i) => expect(a).toBeCloseTo(live[i + 4] * STALE_BOOK_ALPHA, 6));
    expect(heat.isStale()).toBe(true);
  });
});
