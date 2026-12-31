import { describe, expect, it } from 'vitest';
import { contrastRatio } from '@tradecanvas/commons';
import { sideTagColors, tagColors } from '../tagColors.js';

describe('the colours of a tag', () => {
  it('are white on a full colour, a shade deeper where white would not read on it', () => {
    for (const color of ['#4c8dff', '#1fa874', '#e8505b', '#8b5cf6']) {
      const { fill, ink } = tagColors(color);
      expect(ink, color).toBe('#ffffff');
      expect(fill, color).not.toBe(color);
      expect(contrastRatio(fill, ink)!, color).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('leave a colour white already reads on as it is', () => {
    expect(tagColors('#0a5c46')).toEqual({ fill: '#0a5c46', ink: '#ffffff' });
  });

  it('are dark on a light colour, which stays itself', () => {
    for (const color of ['#f2a93b', '#f5d90a', '#ffffff']) {
      const { fill, ink } = tagColors(color);
      expect(fill).toBe(color);
      expect(contrastRatio(fill, ink)!, color).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('write a dark chart’s rise in white as its fall is, where they say a side', () => {
    for (const color of ['#2fc29a', '#f2665c']) {
      const { fill, ink } = sideTagColors(color);
      expect(ink, color).toBe('#ffffff');
      expect(contrastRatio(fill, ink)!, color).toBeGreaterThanOrEqual(4.5);
    }
    expect(sideTagColors('#ffd700').fill).toBe('#ffd700');
  });

  it('take white on a colour that cannot be read', () => {
    expect(tagColors('rebeccapurple')).toEqual({ fill: 'rebeccapurple', ink: '#ffffff' });
  });
});
