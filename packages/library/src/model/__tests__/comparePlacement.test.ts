import { describe, it, expect } from 'vitest';
import { ComparePlacement, SHARE_JOIN, SHARE_LEAVE, sharedFill } from '../comparePlacement.js';

const BARS = { min: 100, max: 200 };
/** A line whose span is the bars' moved up by `shift`. */
const shifted = (shift: number) => ({ min: 100 + shift, max: 200 + shift });

describe('sharedFill', () => {
  it('is 1 for the same span and 0 for spans far apart', () => {
    expect(sharedFill(BARS, BARS)).toBe(1);
    expect(sharedFill(BARS, { min: 10_000, max: 10_100 })).toBeLessThan(0.02);
  });

  it('is the share of one scale fit to both that the bars keep', () => {
    // Fit to both: 100 to 250, of which the bars keep 100.
    expect(sharedFill(BARS, shifted(50))).toBeCloseTo(100 / 150);
    // A line much wider than the bars would squeeze them.
    expect(sharedFill(BARS, { min: 0, max: 1_000 })).toBeCloseTo(0.1);
  });

  it('is 1 for a quiet line within the bars\' prices, flat or nearly: beside them it squeezes nothing', () => {
    expect(sharedFill(BARS, { min: 150, max: 150 })).toBe(1);
    // Bars at 44,000 to 46,000 and a line at 45,000 to 45,100: it stays the quiet line it is.
    expect(sharedFill({ min: 44_000, max: 46_000 }, { min: 45_000, max: 45_100 })).toBe(1);
    // Far off, flat or not, it squeezes the bars.
    expect(sharedFill(BARS, { min: 1_100, max: 1_100 })).toBeCloseTo(0.1);
  });

  it('weighs flat bars by the line: they have no height to keep', () => {
    expect(sharedFill({ min: 5, max: 5 }, { min: 5, max: 5 })).toBe(1);
    expect(sharedFill({ min: 150, max: 150 }, BARS)).toBe(1);
    expect(sharedFill({ min: 5, max: 5 }, { min: 500, max: 500 })).toBe(0);
    expect(sharedFill({ min: 1_000, max: 1_000 }, BARS)).toBeCloseTo(100 / 900);
  });

  it('takes the shares in log terms on a log scale, as the scale draws them', () => {
    // 10 to 100 and 100 to 1,000: apart in prices, side by side in log terms.
    const low = { min: 10, max: 100 };
    const high = { min: 100, max: 1_000 };
    expect(sharedFill(low, high)).toBeCloseTo(90 / 990);
    expect(sharedFill(low, high, true)).toBeCloseTo(0.5);
  });
});

describe('ComparePlacement', () => {
  it('puts a line near the bars on the price scale, one far from them on the left', () => {
    const place = new ComparePlacement();
    expect(place.place('auto', BARS, [{ id: 'near', span: shifted(5) }, { id: 'far', span: shifted(5_000) }])).toEqual(['far']);
  });

  it('puts every line on the left under \'left\' and none under \'right\'', () => {
    const place = new ComparePlacement();
    const lines = [{ id: 'a', span: shifted(0) }, { id: 'b', span: shifted(5_000) }];
    expect(place.place('left', BARS, lines)).toEqual(['a', 'b']);
    expect(place.place('right', BARS, lines)).toEqual([]);
  });

  it('starts a line on the left, joins the price scale at SHARE_JOIN, and leaves it only under SHARE_LEAVE', () => {
    const place = new ComparePlacement();
    // A shift that leaves each a share between the two thresholds.
    const between = (SHARE_JOIN + SHARE_LEAVE) / 2;
    const shift = 100 / between - 100;
    expect(sharedFill(BARS, shifted(shift))).toBeCloseTo(between);
    // Not seen before: it starts on the left and stays there in between.
    expect(place.place('auto', BARS, [{ id: 'a', span: shifted(shift) }])).toEqual(['a']);
    // Near the bars it joins the price scale…
    expect(place.place('auto', BARS, [{ id: 'a', span: shifted(10) }])).toEqual([]);
    // …and keeps it in between, as a scroll that brushes the threshold should.
    expect(place.place('auto', BARS, [{ id: 'a', span: shifted(shift) }])).toEqual([]);
    // Far off, it leaves.
    expect(place.place('auto', BARS, [{ id: 'a', span: shifted(1_000) }])).toEqual(['a']);
  });

  it('keeps a line where it was while it has no point on screen, or there are no bars to weigh it against', () => {
    const place = new ComparePlacement();
    expect(place.place('auto', BARS, [{ id: 'a', span: shifted(0) }])).toEqual([]);
    expect(place.place('auto', BARS, [{ id: 'a', span: null }])).toEqual([]);
    expect(place.place('auto', null, [{ id: 'a', span: shifted(5_000) }])).toEqual([]);
  });

  it('gives a copy the memory and keeps its own when the copy places lines elsewhere; forget starts afresh', () => {
    const place = new ComparePlacement();
    const between = shifted(100 / ((SHARE_JOIN + SHARE_LEAVE) / 2) - 100);
    expect(place.place('auto', BARS, [{ id: 'a', span: shifted(0) }])).toEqual([]);
    const copy = place.clone();
    expect(copy.place('auto', BARS, [{ id: 'a', span: between }])).toEqual([]);
    expect(copy.place('auto', BARS, [{ id: 'a', span: shifted(1_000) }])).toEqual(['a']);
    // The original still has the line on the price scale.
    expect(place.place('auto', BARS, [{ id: 'a', span: between }])).toEqual([]);
    place.forget();
    expect(place.place('auto', BARS, [{ id: 'a', span: between }])).toEqual(['a']);
  });

  it('forgets a line taken off: added again, it starts afresh', () => {
    const place = new ComparePlacement();
    const between = shifted(100 / ((SHARE_JOIN + SHARE_LEAVE) / 2) - 100);
    expect(place.place('auto', BARS, [{ id: 'a', span: shifted(0) }])).toEqual([]);
    expect(place.place('auto', BARS, [])).toEqual([]);
    expect(place.place('auto', BARS, [{ id: 'a', span: between }])).toEqual(['a']);
  });
});
