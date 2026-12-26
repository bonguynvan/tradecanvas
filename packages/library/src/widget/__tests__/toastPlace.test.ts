import { describe, it, expect } from 'vitest';
import { toastBottom } from '../toastPlace.js';

describe('where a toast stands', () => {
  it('stands over the plot, clear of the time axis', () => {
    // The widget's foot at 520, the chart's at 490 (a status bar under it), an axis of 28.
    expect(toastBottom(520, 490, 28, null)).toBe(30 + 28 + 12);
  });

  it('stands over the bar of a bracket being placed, where it was behind it', () => {
    // The bar's top at 397: the toast's foot is 8 above it.
    expect(toastBottom(520, 490, 28, 397)).toBe(520 - 397 + 8);
  });

  it('keeps its place over the axis under a bar that is lower still', () => {
    expect(toastBottom(520, 490, 28, 500)).toBe(70);
  });
});
