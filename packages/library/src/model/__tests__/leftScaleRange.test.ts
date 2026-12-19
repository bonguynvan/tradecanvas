import { describe, it, expect } from 'vitest';
import { LEFT_SCALE_STRETCH_LIMIT, clampLeftStretch, joinSpans, padLeftSpan, stretchSpan } from '../leftScaleRange.js';

describe('the left scale’s range', () => {
  it('joins what is on it, either part missing', () => {
    expect(joinSpans({ min: 5, max: 10 }, { min: 1, max: 7 })).toEqual({ min: 1, max: 10 });
    expect(joinSpans(null, { min: 1, max: 7 })).toEqual({ min: 1, max: 7 });
    expect(joinSpans({ min: 5, max: 10 }, null)).toEqual({ min: 5, max: 10 });
    expect(joinSpans(null, null)).toBeNull();
  });

  it('leaves room of 8% of its span above and below', () => {
    expect(padLeftSpan({ min: 100, max: 200 }, false)).toEqual({ min: 92, max: 208 });
  });

  it('takes no room under zero for values that are none of them under it', () => {
    expect(padLeftSpan({ min: 10, max: 2_000 }, false).min).toBe(0);
    // Values under zero already: room under them as before.
    expect(padLeftSpan({ min: -10, max: 90 }, false).min).toBeCloseTo(-18, 9);
  });

  it('takes its room in log terms on a log scale, the same on screen at both ends', () => {
    const { min, max } = padLeftSpan({ min: 100, max: 10_000 }, true);
    expect(Math.log(100) - Math.log(min)).toBeCloseTo(Math.log(max) - Math.log(10_000), 9);
    expect(min).toBeGreaterThan(0);
  });

  it('gives a flat range room around it', () => {
    const { min, max } = padLeftSpan({ min: 50, max: 50 }, false);
    expect(min).toBeLessThan(50);
    expect(max).toBeGreaterThan(50);
  });
});

describe('the left scale stretched by a drag', () => {
  it('is the same range unstretched', () => {
    expect(stretchSpan({ min: 100, max: 200 }, 1, false)).toEqual({ min: 100, max: 200 });
  });

  it('grows or shrinks about its middle', () => {
    expect(stretchSpan({ min: 100, max: 200 }, 2, false)).toEqual({ min: 50, max: 250 });
    expect(stretchSpan({ min: 100, max: 200 }, 0.5, false)).toEqual({ min: 125, max: 175 });
  });

  it('takes a range of prices no lower than zero', () => {
    expect(stretchSpan({ min: 10, max: 30 }, 4, false)).toEqual({ min: 0, max: 60 });
    // A range that was under zero already may go further under.
    expect(stretchSpan({ min: -10, max: 10 }, 2, false)).toEqual({ min: -20, max: 20 });
  });

  it('grows in log terms on a log scale, so its middle stays where it was on screen', () => {
    const { min, max } = stretchSpan({ min: 10, max: 1000 }, 2, true);
    expect(min).toBeCloseTo(1);
    expect(max).toBeCloseTo(10_000);
  });

  it('is stretched within its limit, either way', () => {
    expect(clampLeftStretch(1e6)).toBe(LEFT_SCALE_STRETCH_LIMIT);
    expect(clampLeftStretch(1e-6)).toBe(1 / LEFT_SCALE_STRETCH_LIMIT);
    expect(clampLeftStretch(Number.NaN)).toBe(1);
    expect(clampLeftStretch(3)).toBe(3);
  });
});
