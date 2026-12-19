import { describe, it, expect } from 'vitest';
import type { DepthData, ViewportState } from '@tradecanvas/commons';
import { DARK_THEME } from '@tradecanvas/commons';
import { DepthOverlayLayer } from '../DepthOverlay.js';
import { DepthHeatmapRenderer } from '../../charts/DepthHeatmapRenderer.js';
import { DepthReadout, bookSizeText } from '../DepthReadout.js';
import { recordingCtx, unitViewport } from '../../drawings/__tests__/fixtures.js';

// The unit viewport: price p is at y = 100 - p, the plot is 1000 px wide, bar i's middle at 10 i + 5.
const book: DepthData = {
  bids: [{ price: 50, volume: 2 }, { price: 48, volume: 6 }, { price: 46, volume: 2 }],
  asks: [{ price: 52, volume: 1 }, { price: 54, volume: 3 }, { price: 56, volume: 6 }],
};

function layer(config = {}): DepthOverlayLayer {
  const l = new DepthOverlayLayer();
  l.setConfig({ enabled: true, ...config });
  l.setData(book);
  return l;
}

// Over the book or the heatmap, the pointer was told nothing: no price, no size, the crosshair's price alone.
describe('the order book under the pointer', () => {
  it('is as wide as its longest bar may be, and nothing when off or with no book', () => {
    expect(layer().laneWidth(unitViewport)).toBe(100);
    expect(layer({ maxWidth: 60 }).laneWidth(unitViewport)).toBe(60);
    expect(layer({ enabled: false }).laneWidth(unitViewport)).toBe(0);
    const empty = new DepthOverlayLayer();
    empty.setConfig({ enabled: true });
    expect(empty.laneWidth(unitViewport)).toBe(0);
  });

  // On a phone, 100 px of book was nearly half the plot, and with the volume profile beside it more.
  it('takes three tenths of a plot, a fifth of a phone’s, with no maxWidth given, and a maxWidth given as it is', () => {
    const at = (width: number) => ({ ...unitViewport, chartRect: { ...unitViewport.chartRect, width } });
    expect(layer().laneWidth(at(300))).toBeCloseTo(60, 6);
    expect(layer().laneWidth(at(200))).toBeCloseTo(40, 6);
    expect(layer().laneWidth(at(600))).toBe(100);
    expect(layer({ maxWidth: 150 }).laneWidth(at(200))).toBe(150);
  });

  it('reads the level at the pointer: its side, its price, its size and the size up to it', () => {
    // y 52: price 48, the second bid.
    expect(layer().levelAt(52, unitViewport)).toEqual({ side: 'bid', price: 48, size: 6, total: 8 });
    // y 44.4: price 55.6, inside the bar drawn for 56.
    expect(layer().levelAt(44.4, unitViewport)).toEqual({ side: 'ask', price: 56, size: 6, total: 10 });
  });

  it('reads the same in either mode', () => {
    expect(layer({ mode: 'level' }).levelAt(52, unitViewport)).toEqual({ side: 'bid', price: 48, size: 6, total: 8 });
  });

  it('reads a row with a row size: the levels added up in it', () => {
    // Rows 4 apart centred on multiples of 4: 48 holds the bids at 50 and 48 (46 is half a row off: away from the market).
    expect(layer({ rowSize: 4 }).levelAt(52, unitViewport)).toEqual({ side: 'bid', price: 48, size: 8, total: 8 });
  });

  it('reads nothing away from every level, or with the book off', () => {
    expect(layer().levelAt(20, unitViewport)).toBeNull();
    expect(layer({ enabled: false }).levelAt(52, unitViewport)).toBeNull();
  });
});

const heatViewport: ViewportState = { ...unitViewport };

describe('the heatmap cell under the pointer', () => {
  function heat(): DepthHeatmapRenderer {
    const h = new DepthHeatmapRenderer();
    h.setVisible(true);
    h.push(3, book);
    h.push(4, { bids: [{ price: 50, volume: 9 }], asks: [] });
    return h;
  }

  it('reads the book of the bar under it at the price under it', () => {
    // Bar 3's column is x 30 to 40; y 52 is price 48.
    expect(heat().cellAt({ x: 34, y: 52 }, heatViewport)).toEqual({ side: 'bid', price: 48, size: 6, time: 3 });
    expect(heat().cellAt({ x: 45, y: 50 }, heatViewport)).toEqual({ side: 'bid', price: 50, size: 9, time: 4 });
  });

  it('reads nothing off every cell, hidden, or past the time a replay has shown', () => {
    expect(heat().cellAt({ x: 34, y: 20 }, heatViewport)).toBeNull();
    expect(heat().cellAt({ x: 95, y: 52 }, heatViewport)).toBeNull();
    const hidden = heat();
    hidden.setVisible(false);
    expect(hidden.cellAt({ x: 34, y: 52 }, heatViewport)).toBeNull();
    const replay = heat();
    replay.setShownUntil(3);
    expect(replay.cellAt({ x: 34, y: 52 }, heatViewport)).toBeNull();
  });

  // The asks are drawn over the bids: a cell of both reads as the one that shows.
  it('reads the ask where an ask and a bid share a row', () => {
    const h = new DepthHeatmapRenderer();
    h.setVisible(true);
    h.push(3, { bids: [{ price: 50, volume: 5 }], asks: [{ price: 50, volume: 2 }] });
    expect(h.cellAt({ x: 34, y: 50 }, heatViewport)).toEqual({ side: 'ask', price: 50, size: 2, time: 3 });
  });

  // A level with nothing at it is drawn with no colour: there is nothing there to read.
  it('reads nothing at a level with no size', () => {
    const h = new DepthHeatmapRenderer();
    h.setVisible(true);
    h.push(3, { bids: [{ price: 48, volume: 0 }, { price: 40, volume: 4 }], asks: [] });
    expect(h.cellAt({ x: 34, y: 52 }, heatViewport)).toBeNull();
  });
});

describe('bookSizeText', () => {
  it('writes a fraction of a coin as a fraction, and a thousand on shortened', () => {
    expect(bookSizeText(0.5321)).toBe('0.5321');
    expect(bookSizeText(12.3456)).toBe('12.35');
    expect(bookSizeText(12_345)).toBe('12.35K');
    expect(bookSizeText(1.5, 'de-DE')).toBe('1,5');
  });
});

describe('DepthReadout', () => {
  const format = { price: (p: number) => p.toFixed(2), size: (v: number) => `${v} lots`, time: (t: number) => `t${t}` };

  it('writes the side, the price, the size and the total beside the pointer', () => {
    const readout = new DepthReadout(() => ({ side: 'ask', price: 54, size: 3, total: 4 }));
    readout.setFormat(format);
    const { ctx, texts } = recordingCtx();
    readout.render(ctx, unitViewport, DARK_THEME, { x: 950, y: 46 });
    expect(texts.join(' ')).toContain('Ask');
    expect(texts).toContain('54.00');
    expect(texts).toContain('3 lots');
    expect(texts).toContain('4 lots');
  });

  it('writes the time of a heatmap cell, in its own words when given them', () => {
    const readout = new DepthReadout(() => ({ side: 'bid', price: 48, size: 6, time: 3 }));
    readout.setFormat(format);
    readout.setLabels({ bid: 'Mua', size: 'KL' });
    const { ctx, texts } = recordingCtx();
    readout.render(ctx, unitViewport, DARK_THEME, { x: 34, y: 52 });
    expect(texts).toContain('Mua');
    expect(texts).toContain('KL');
    expect(texts).toContain('t3');
  });

  // The floating tooltip sits beside the pointer too: the card keeps off it.
  it('keeps clear of a box it is told to avoid', () => {
    const tall = { ...unitViewport, chartRect: { x: 0, y: 0, width: 1000, height: 600 } };
    const readout = new DepthReadout(() => ({ side: 'ask', price: 54, size: 3, total: 4 }));
    readout.setFormat(format);
    const point = { x: 950, y: 300 };
    const plain = recordingCtx();
    readout.render(plain.ctx, tall, DARK_THEME, point);
    const at = (calls: { name: string; args: unknown[] }[]) =>
      calls.filter((c) => c.name === 'fillText').map((c) => ({ x: Number(c.args[1]), y: Number(c.args[2]) }));
    // Where the tooltip goes when the pointer is by the right edge: to its left, level with it.
    const tooltip = { x: 950 - 16 - 176, y: 300 - 56, width: 176, height: 112 };
    const inside = (p: { x: number; y: number }) =>
      p.x >= tooltip.x && p.x <= tooltip.x + tooltip.width && p.y >= tooltip.y && p.y <= tooltip.y + tooltip.height;
    expect(at(plain.calls).some(inside)).toBe(true);
    readout.setAvoid(() => tooltip);
    const kept = recordingCtx();
    readout.render(kept.ctx, tall, DARK_THEME, point);
    expect(at(kept.calls).length).toBeGreaterThan(0);
    expect(at(kept.calls).some(inside)).toBe(false);
  });

  it('draws nothing with nothing under the pointer, or no pointer', () => {
    const readout = new DepthReadout(() => null);
    const { ctx, calls } = recordingCtx();
    readout.render(ctx, unitViewport, DARK_THEME, { x: 34, y: 52 });
    const some = new DepthReadout(() => ({ side: 'bid', price: 48, size: 6 }));
    some.render(ctx, unitViewport, DARK_THEME, null);
    expect(calls.filter((c) => c.name === 'fillText')).toHaveLength(0);
  });
});
