import { describe, it, expect } from 'vitest';
import { joinSpans, padLeftSpan } from '../leftScaleRange.js';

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
