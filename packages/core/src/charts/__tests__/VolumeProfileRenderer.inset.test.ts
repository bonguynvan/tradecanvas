import { describe, it, expect } from 'vitest';
import type { OHLCBar, ViewportState } from '@tradecanvas/commons';
import { DARK_THEME } from '@tradecanvas/commons';
import { VolumeProfileRenderer } from '../VolumeProfileRenderer.js';
import { recordingCtx } from '../../drawings/__tests__/fixtures.js';

const viewport: ViewportState = {
  visibleRange: { from: 0, to: 9 },
  priceRange: { min: 90, max: 110 },
  barWidth: 8,
  barSpacing: 2,
  offset: 0,
  chartRect: { x: 0, y: 0, width: 1000, height: 200 },
};
const data: OHLCBar[] = Array.from({ length: 10 }, (_, i) => ({ time: i, open: 99 + (i % 3), high: 104, low: 96, close: 100 + (i % 2), volume: 10 + i }));

/** Where the profile's rows end on the right, px. */
function rightEnds(profile: VolumeProfileRenderer): number[] {
  const { ctx, calls } = recordingCtx();
  profile.render(ctx, data, viewport, DARK_THEME);
  return calls.filter((c) => c.name === 'fillRect').map((c) => (c.args[0] as number) + (c.args[2] as number));
}

// The profile and the order book were both drawn from the plot's right edge, the one's rows
// over the other's bars: their colours ran together into one grey band.
describe('VolumeProfileRenderer: giving way to something at the right edge', () => {
  it('ends its rows at the right edge with nothing there', () => {
    const profile = new VolumeProfileRenderer();
    profile.setVisible(true);
    expect(Math.max(...rightEnds(profile))).toBeCloseTo(1000, 6);
  });

  // On a phone the profile and the book took near half the plot over the newest bars.
  it('with an inset, takes no more than leaves the two of them a third of the plot', () => {
    const narrow: ViewportState = { ...viewport, chartRect: { ...viewport.chartRect, width: 300 } };
    const widths = (inset: number, ratio = 0.18) => {
      const profile = new VolumeProfileRenderer();
      profile.setVisible(true);
      profile.setWidthRatio(ratio);
      profile.setRightInset(inset);
      const { ctx, calls } = recordingCtx();
      profile.render(ctx, data, narrow, DARK_THEME);
      // A row is drawn in parts (bought, sold): the profile spans from its leftmost part to its right edge.
      const rows = calls.filter((c) => c.name === 'fillRect');
      const left = Math.min(...rows.map((c) => c.args[0] as number));
      const right = Math.max(...rows.map((c) => (c.args[0] as number) + (c.args[2] as number)));
      return right - left;
    };
    // 18% of 300 is 54; with 64 px of book the two keep to 100, so 36.
    expect(widths(64)).toBeCloseTo(36, 6);
    // With no book, the ratio as given.
    expect(widths(0)).toBeCloseTo(54, 6);
    // Never thinner than a twelfth of the plot: a profile too thin to read is no profile.
    expect(widths(95)).toBeCloseTo(25, 6);
  });

  it('ends them that far left of it when given an inset', () => {
    const profile = new VolumeProfileRenderer();
    profile.setVisible(true);
    profile.setRightInset(104);
    const ends = rightEnds(profile);
    expect(ends.length).toBeGreaterThan(0);
    expect(Math.max(...ends)).toBeCloseTo(896, 6);
  });
});

/** The colour of each row the profile fills. */
function fills(profile: VolumeProfileRenderer, neutral: boolean): string[] {
  const colours: string[] = [];
  let colour = '';
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, key: string) => (key === 'fillRect' ? () => colours.push(colour) : () => {}),
    set: (_t, key: string, value) => {
      if (key === 'fillStyle') colour = String(value);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  profile.render(ctx, data, viewport, DARK_THEME, { neutral });
  return colours;
}

// Over the liquidity heatmap, whose bid and ask cells are the candles' colours, rows in the
// same two read as more of the book.
describe('VolumeProfileRenderer: over the liquidity heatmap', () => {
  it('fills its rows in the candles’ colours by default', () => {
    const profile = new VolumeProfileRenderer();
    profile.setVisible(true);
    expect(new Set(fills(profile, false))).toEqual(new Set([DARK_THEME.candleUp, DARK_THEME.candleDown]));
  });

  it('fills each row once, in the theme’s secondary text colour, when told it is neutral', () => {
    const profile = new VolumeProfileRenderer();
    profile.setVisible(true);
    const neutral = fills(profile, true);
    const rows = fills(profile, false).length;
    expect(new Set(neutral)).toEqual(new Set([DARK_THEME.textSecondary]));
    expect(neutral.length).toBeLessThan(rows);
  });
});
