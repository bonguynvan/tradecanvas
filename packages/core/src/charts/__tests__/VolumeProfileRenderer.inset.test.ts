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

  it('ends them that far left of it when given an inset', () => {
    const profile = new VolumeProfileRenderer();
    profile.setVisible(true);
    profile.setRightInset(104);
    const ends = rightEnds(profile);
    expect(ends.length).toBeGreaterThan(0);
    expect(Math.max(...ends)).toBeCloseTo(896, 6);
  });
});
