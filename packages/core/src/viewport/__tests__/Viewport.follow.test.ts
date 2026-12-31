import { describe, it, expect } from 'vitest';
import type { DataSeries } from '@tradecanvas/commons';
import { Viewport } from '../Viewport.js';

const bars = (n: number): DataSeries => Array.from({ length: n }, (_, i) => ({ time: i, open: 1, high: 2, low: 0, close: 1, volume: 1 }));

/** 500 bars of 10 px on a plot about 940 px wide, resting at the newest with 5 slots past it. */
function resting(): Viewport {
  const vp = new Viewport(1000, 600, 2, 30, 5);
  vp.updateData(bars(500), false);
  vp.scrollToEnd();
  return vp;
}
const slot = (vp: Viewport) => vp.getState().barWidth + vp.getState().barSpacing;
/** Where bar `i` begins in the plot, px. */
const xOf = (vp: Viewport, i: number) => i * slot(vp) - vp.getState().offset;

describe('Viewport: following the newest bar', () => {
  it('says whether the newest bar is on view', () => {
    const vp = resting();
    expect(vp.isNewestInView()).toBe(true);
    vp.scrollBy(-4 * slot(vp));
    expect(vp.isNewestInView()).toBe(true);
    vp.scrollBy(-20 * slot(vp));
    expect(vp.isNewestInView()).toBe(false);
  });

  it('has none on view with no bars, or no room for them', () => {
    expect(new Viewport(1000, 600).isNewestInView()).toBe(false);
    const flat = new Viewport(0, 0);
    flat.updateData(bars(10), false);
    expect(flat.isNewestInView()).toBe(false);
  });

  it('keeps the newest bar where it was on screen as others come, when the view is off its rest', () => {
    const vp = resting();
    // Dragged on, into the room for what comes.
    vp.scrollBy(30 * slot(vp));
    const x = xOf(vp, 499);
    const distance = vp.followDistance();
    expect(distance).toBeCloseTo(30 * slot(vp), 6);
    vp.updateData(bars(502), false);
    vp.scrollToEnd(distance!);
    expect(xOf(vp, 501)).toBeCloseTo(x, 6);
  });

  it('follows nothing with the newest bar off screen', () => {
    const vp = resting();
    vp.scrollBy(-200 * slot(vp));
    expect(vp.followDistance()).toBeNull();
    expect(vp.getEndDistance()).toBeCloseTo(-200 * slot(vp), 6);
  });

  it('comes to rest where the newest bar is just past the edge of a chart with no margin', () => {
    const vp = new Viewport(1000, 600, 2, 30, 0);
    vp.updateData(bars(500), false);
    vp.scrollToEnd();
    vp.scrollBy(-1.5 * slot(vp));
    expect(vp.isNewestInView()).toBe(false);
    // Within two bars of its rest: as it always followed.
    expect(vp.followDistance()).toBe(0);
  });
});
