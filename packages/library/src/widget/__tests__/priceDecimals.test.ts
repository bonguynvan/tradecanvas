import { describe, expect, it } from 'vitest';
import { decimalsOf, decimalsOfPrices } from '../priceDecimals.js';

describe('priceDecimals', () => {
  it('reads the decimals a price is written with', () => {
    expect(decimalsOf(60.21)).toBe(2);
    expect(decimalsOf(2000)).toBe(0);
    expect(decimalsOf(0.00000382)).toBe(8);
    // Float noise is read through (0.1 + 0.2 is 0.3); a value worked out past eight decimals is no price.
    expect(decimalsOf(0.1 + 0.2)).toBe(1);
    expect(decimalsOf(1 / 3)).toBeNull();
  });

  // A coin under a millionth read as having no decimals, and was written "0".
  it('never reads a price that is not nothing as a whole number', () => {
    expect(decimalsOf(0.0000004)).toBe(7);
    expect(decimalsOf(0)).toBe(0);
  });

  it('takes the most decimals of a symbol’s prices, two at the least where one is 1 or more', () => {
    expect(decimalsOfPrices([50, 60.215])).toBe(3);
    expect(decimalsOfPrices([50])).toBe(2);
    expect(decimalsOfPrices([0.5])).toBe(1);
    expect(decimalsOfPrices([Number.NaN, 1 / 3])).toBeUndefined();
  });
});
