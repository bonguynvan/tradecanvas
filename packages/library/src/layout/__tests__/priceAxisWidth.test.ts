import { describe, it, expect } from 'vitest';
import { PRICE_AXIS_WIDTH, autoPricePrecision } from '@tradecanvas/commons';
import { requiredPriceAxisWidth, nextPriceAxisWidth, AXIS_SHRINK_SLACK } from '../priceAxisWidth.js';

/** 6px per character, regardless of font. */
const measure = (text: string) => text.length * 6;
const base = { lastPrice: null, tagPrecision: null, locale: 'en-US', fontFamily: 'sans-serif', fontSizeSmall: 11, measure };

describe('autoPricePrecision', () => {
  it('matches the axis: 2 for normal assets, more for sub-dollar and sub-cent ones', () => {
    expect(autoPricePrecision(82_000, 86_000)).toBe(2);
    expect(autoPricePrecision(0.335, 0.342)).toBe(4);
    expect(autoPricePrecision(0.0000042, 0.0000045)).toBe(9); // four figures of the price: its step alone needs 8
    expect(autoPricePrecision(5, 5)).toBe(2); // degenerate range
  });
});

describe('requiredPriceAxisWidth', () => {
  // The axis draws its figures plain: measured bold, as they were drawn before, it kept room nothing took.
  it('measures every figure in the plain font the axis draws it in', () => {
    const fonts = new Set<string>();
    const seeing = (text: string, font: string) => { fonts.add(font); return text.length * 6; };
    requiredPriceAxisWidth({ ...base, min: 100, max: 200, lastPrice: 150, measure: seeing, crosshairChange: true, paneLabels: ['70.00'], paneTags: ['55.10'] });
    expect([...fonts]).toEqual(['11px sans-serif']);
    fonts.clear();
    // A theme whose small size is 10: the last price's tag, and a pane's, are no smaller than 11.
    requiredPriceAxisWidth({ ...base, fontSizeSmall: 10, min: 100, max: 200, lastPrice: 150, measure: seeing, paneTags: ['55.10'] });
    expect([...fonts].sort()).toEqual(['10px sans-serif', '11px sans-serif']);
  });

  it('measures the scale’s labels in the market’s decimals too', () => {
    // With 0 decimals every label is "123,456,789": 11 chars → 66px + 14px tag chrome = 80.
    // ("123,456,789.00" on the scale would need 14 chars: 84px + 14px label chrome = 98 → 100.)
    expect(requiredPriceAxisWidth({ ...base, min: 123_456_000, max: 123_456_789, tagPrecision: 0 })).toBe(80);
  });

  it('makes room for the crosshair’s percentage where it writes one', () => {
    // Prices of three figures: "9.5" at most. The percentage is the wider line: "+00.00%" is 7 chars, and 14 px of chrome.
    const narrow = { ...base, min: 1, max: 9.5, tagPrecision: 1, measure: (text: string) => text.length * 6 + 20 };
    const plain = requiredPriceAxisWidth(narrow);
    const withChange = requiredPriceAxisWidth({ ...narrow, crosshairChange: true });
    expect(withChange).toBeGreaterThan(plain);
    expect(withChange).toBeGreaterThanOrEqual(7 * 6 + 20 + 14);
  });

  it('measures the scale’s labels as the axis writes them, in percent too', () => {
    const w = requiredPriceAxisWidth({ ...base, min: 25_000, max: 26_000, tagPrecision: 0, scaleLabel: () => '+1,234.56%' });
    // "+1,234.56%" = 10 chars → 60px + 14px label chrome = 74 → 76.
    expect(w).toBeGreaterThanOrEqual(74);
  });

  it('makes room for what the indicator panes write on the same axis', () => {
    // Prices of 110 fit the default; a CVD pane's tag "-1,766,028.9" is 12 chars → 72px + 14px tag chrome = 86 → 88.
    expect(requiredPriceAxisWidth({ ...base, min: 100, max: 120, paneTags: ['-1,766,028.9'] })).toBe(88);
    // Its scale's "-1,750,000" is 10 chars → 60px + 14px label chrome = 74 → 76.
    expect(requiredPriceAxisWidth({ ...base, min: 100, max: 120, paneLabels: ['-1,750,000'] })).toBe(76);
    expect(requiredPriceAxisWidth({ ...base, min: 100, max: 120, paneLabels: [], paneTags: [] })).toBe(PRICE_AXIS_WIDTH);
  });

  it('makes room for what the last price’s tag says on a percent scale', () => {
    // "+12.34%" is 7 chars → 42px + 14px = 56, though the price itself is two figures.
    expect(requiredPriceAxisWidth({ ...base, min: 10, max: 20, lastPrice: 12, scaleLabel: () => '+12%', lastTag: '+12.34%' })).toBe(56);
  });

  it('makes room for the countdown under the last price', () => {
    // A day's bar: "00:00:00" is 8 chars → 48px + 14px tag chrome = 62 → 64.
    expect(requiredPriceAxisWidth({ ...base, min: 10, max: 20, countdown: '00:00:00' })).toBe(64);
    expect(requiredPriceAxisWidth({ ...base, min: 10, max: 20, countdown: null })).toBe(PRICE_AXIS_WIDTH);
  });

  it('is no wider than its figures need: a price of six figures and a point leaves nothing spare', () => {
    // "66,885.14" is 9 chars → 54px + 14px = 68, where a tag's old notch kept 8px more.
    expect(requiredPriceAxisWidth({ ...base, min: 65_000, max: 67_000, lastPrice: 66_885.14 })).toBe(68);
  });

  it('keeps the default width when labels are short', () => {
    expect(requiredPriceAxisWidth({ ...base, min: 10, max: 20 })).toBe(PRICE_AXIS_WIDTH);
  });

  it('widens for sub-cent labels so the price tag is not clipped', () => {
    const w = requiredPriceAxisWidth({ ...base, min: 0.0000042, max: 0.0000045, lastPrice: 0.000004349 });
    // "0.000004349" = 11 chars → 66px + 14px tag chrome = 80.
    expect(w).toBe(80);
  });

  it('accounts for a longer explicit market precision', () => {
    const auto = requiredPriceAxisWidth({ ...base, min: 0.0000042, max: 0.0000045 });
    const fixed = requiredPriceAxisWidth({ ...base, min: 0.0000042, max: 0.0000045, tagPrecision: 12 });
    expect(fixed).toBeGreaterThan(auto);
  });
});

describe('nextPriceAxisWidth', () => {
  it('grows immediately', () => {
    expect(nextPriceAxisWidth(70, 88)).toBe(88);
  });

  it('only shrinks once enough room is spare, so panning does not twitch the axis', () => {
    expect(nextPriceAxisWidth(88, 88 - AXIS_SHRINK_SLACK + 4)).toBe(88);
    expect(nextPriceAxisWidth(88, 88 - AXIS_SHRINK_SLACK)).toBe(88 - AXIS_SHRINK_SLACK);
  });
});
