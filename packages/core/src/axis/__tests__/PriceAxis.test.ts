import { describe, it, expect, vi } from 'vitest';
import type { ViewportState } from '@tradecanvas/commons';
import { DARK_THEME } from '@tradecanvas/commons';
import { PriceAxis } from '../PriceAxis.js';

const viewport: ViewportState = {
  visibleRange: { from: 0, to: 10 },
  priceRange: { min: 83_000, max: 85_000 },
  barWidth: 8,
  barSpacing: 2,
  offset: 0,
  chartRect: { x: 0, y: 0, width: 500, height: 400 },
};

function labels(axis: PriceAxis): string[] {
  const texts: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, key) => (key === 'fillText' ? (t: string) => texts.push(t) : vi.fn()),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  axis.render(ctx, viewport, DARK_THEME);
  return texts;
}

describe('PriceAxis — last-price tag clearance', () => {
  it('hides the tick label the last-price tag would cover', () => {
    const axis = new PriceAxis();
    const all = labels(axis);
    expect(all).toContain('84,000');

    axis.setReservedPriceProvider(() => 83_954.43); // ~9 px from the 84,000 tick
    const withTag = labels(axis);
    expect(withTag).not.toContain('84,000');
    expect(withTag.length).toBe(all.length - 1);
  });

  it('keeps every label when no tag is shown', () => {
    const axis = new PriceAxis();
    axis.setReservedPriceProvider(() => null);
    expect(labels(axis)).toContain('84,000');
  });
});

describe('PriceAxis — other tags on the axis', () => {
  it('skips the tick labels any tag would cover, and only those', () => {
    const texts: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, key) => (key === 'fillText' ? (t: string) => texts.push(t) : vi.fn()),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    // 84,000 sits at y 200 on this 83,000..85,000 scale over 400 px.
    new PriceAxis().render(ctx, viewport, DARK_THEME, 'right', [205]);
    expect(texts).not.toContain('84,000');
    expect(texts).toContain('84,600');
  });

  it('skips the labels a tag covers by its whole height, as the last price with the countdown under it', () => {
    const texts: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, key) => (key === 'fillText' ? (t: string) => texts.push(t) : vi.fn()),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    // The last price at y 210: its tag from 200 to 220 and the countdown's strip to 236, so a span centred
    // at 218, 18 each way. 83,800 at y 240 sits 22 px from that centre, its text reaching up into the strip.
    new PriceAxis().render(ctx, viewport, DARK_THEME, 'right', [{ y: 218, half: 18 }]);
    expect(texts).not.toContain('84,000');
    expect(texts).not.toContain('83,800');
    expect(texts).toContain('83,600');
    expect(texts).toContain('84,200');
  });
});

function labelsOn(axis: PriceAxis, priceRange: { min: number; max: number }): string[] {
  const texts: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, key) => (key === 'fillText' ? (t: string) => texts.push(t) : vi.fn()),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  axis.render(ctx, { ...viewport, priceRange }, DARK_THEME);
  return texts;
}

describe('PriceAxis — the symbol’s precision and price step', () => {
  it('writes the labels in the symbol’s decimals', () => {
    const axis = new PriceAxis();
    axis.setPricePrecision(0);
    const texts = labelsOn(axis, { min: 21_200, max: 22_100 });
    expect(texts).toContain('22,000');
    expect(texts.every((t) => !t.includes('.'))).toBe(true);
    axis.setPricePrecision(null);
    expect(labelsOn(axis, { min: 21_200, max: 22_100 })).toContain('22,000');
  });

  it('puts the labels on the price step, never between two prices that can trade', () => {
    const axis = new PriceAxis();
    axis.setPricePrecision(0);
    axis.setPriceTick(10);
    // 8 ticks over 30 dong would be every 5: a price this stock never trades at.
    const texts = labelsOn(axis, { min: 21_700, max: 21_730 });
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(Number(t.replace(/,/g, '')) % 10).toBe(0);
  });

  it('still labels a range narrower than the price step (flat bars, a deep zoom)', () => {
    const axis = new PriceAxis();
    axis.setPricePrecision(0);
    axis.setPriceTick(10);
    const texts = labelsOn(axis, { min: 25_003, max: 25_003.16 });
    expect(texts.length).toBeGreaterThan(1);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('keeps a fraction’s steps with a fraction format', () => {
    const axis = new PriceAxis();
    axis.setPriceTick(0.01);
    const texts: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, key) => (key === 'fillText' ? (t: string) => texts.push(t) : vi.fn()),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    axis.render(ctx, { ...viewport, priceRange: { min: 100, max: 101 }, priceUnit: 1 / 32, formatPrice: (p) => String(p) }, DARK_THEME);
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(Number.isInteger(Number(t) * 32)).toBe(true);
  });

  it('keeps the top tick a sum of steps would pass by a hair', () => {
    // Its grid line is drawn; its label, at the pane's very top, is not.
    const ticks = new PriceAxis().ticks({ ...viewport, priceRange: { min: 0.1, max: 0.3 } });
    expect(ticks[ticks.length - 1]).toBeCloseTo(0.3, 10);
  });

  it('writes a price as the scale does, for measuring it', () => {
    const axis = new PriceAxis();
    axis.setPricePrecision(0);
    expect(axis.labelText(21_700, { ...viewport, priceRange: { min: 21_200, max: 22_100 } })).toBe('21,700');
  });

  it('writes the ticks in the decimals their step needs, all alike, and a price in full', () => {
    const axis = new PriceAxis();
    expect(labelsOn(axis, { min: 83_000, max: 85_000 }).every((t) => !t.includes('.'))).toBe(true);
    const tenths = labelsOn(axis, { min: 1.02, max: 2.04 });
    expect(tenths.length).toBeGreaterThan(2);
    for (const t of tenths) expect(t, t).toMatch(/^\d\.\d$/);
    // Ticks at 2.25 and 2.5 both take two decimals: a column of alike figures.
    const quarters = labelsOn(axis, { min: 2.01, max: 3.3 });
    expect(new Set(quarters.map((t) => t.split('.')[1]?.length ?? 0)).size).toBe(1);
    // The last price, the crosshair, the axis width: every decimal.
    expect(axis.labelText(84_000, { ...viewport, priceRange: { min: 83_000, max: 85_000 } })).toBe('84,000.00');
  });

  it('keeps the decimals a fine step needs on a large price', () => {
    const axis = new PriceAxis();
    axis.setPricePrecision(2);
    const texts = labelsOn(axis, { min: 100_000, max: 100_000.16 });
    expect(texts.length).toBeGreaterThan(2);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('writes each label once when the range is finer than the decimals', () => {
    const axis = new PriceAxis();
    axis.setPricePrecision(0);
    const texts = labelsOn(axis, { min: 100.1, max: 103.9 });
    expect(new Set(texts).size).toBe(texts.length);
    expect(texts).toEqual(['101', '102', '103']);
  });
});

describe('PriceAxis — labels at the pane’s edges', () => {
  it('leaves out a label the top or the bottom of the pane would cut', () => {
    // 85,000 is at the very top and 83,000 at the very bottom: half of each would be outside.
    const all = labels(new PriceAxis());
    expect(all).not.toContain('85,000');
    expect(all).not.toContain('83,000');
    expect(all).toContain('84,000');
  });
});
