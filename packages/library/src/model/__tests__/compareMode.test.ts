import { describe, it, expect } from 'vitest';
import { compareModeForScale } from '../compareMode.js';

describe('compareModeForScale', () => {
  it('rebases on a scale of change and keeps prices on a scale of prices', () => {
    expect(compareModeForScale('percentage')).toBe('percent');
    expect(compareModeForScale('indexedTo100')).toBe('percent');
    expect(compareModeForScale('regular')).toBe('absolute');
    expect(compareModeForScale('logarithmic')).toBe('absolute');
  });
});
