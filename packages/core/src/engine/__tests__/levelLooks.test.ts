import { describe, it, expect } from 'vitest';
import { DARK_THEME } from '@tradecanvas/commons';
import { levelStrokes } from '../levelLooks.js';

describe('levelStrokes: the pane levels, by look', () => {
  it('draws a level with no look of its own faint and dashed, in the axis colour, as before', () => {
    expect(levelStrokes([30, 70], undefined, DARK_THEME)).toEqual([
      { color: DARK_THEME.axisLabel, alpha: 0.45, dash: [4, 4], prices: [30, 70] },
    ]);
  });

  it('draws a level the indicator gave a look in its colour and dash, whole', () => {
    const strokes = levelStrokes([30, 50, 70], [{ price: 70, color: '#ef4444', lineStyle: 'solid' }, { price: 30, color: '#22c55e' }], DARK_THEME);
    expect(strokes).toEqual([
      { color: DARK_THEME.axisLabel, alpha: 0.45, dash: [4, 4], prices: [50] },
      { color: '#22c55e', alpha: 1, dash: [4, 4], prices: [30] },
      { color: '#ef4444', alpha: 1, dash: [], prices: [70] },
    ]);
  });

  it('keeps a level the viewer moved off its look plain', () => {
    expect(levelStrokes([72], [{ price: 70, color: '#ef4444' }], DARK_THEME)).toEqual([
      { color: DARK_THEME.axisLabel, alpha: 0.45, dash: [4, 4], prices: [72] },
    ]);
  });

  it('draws a dash given with no colour in the plain colour, faint', () => {
    expect(levelStrokes([70], [{ price: 70, lineStyle: 'dotted' }], DARK_THEME)).toEqual([
      { color: DARK_THEME.axisLabel, alpha: 0.45, dash: [1, 2], prices: [70] },
    ]);
  });

  it('draws two levels of one look in one stroke, and takes the first look of a price', () => {
    const looks = [{ price: 80, color: '#ef4444' }, { price: 20, color: '#ef4444' }, { price: 80, color: '#22c55e' }];
    expect(levelStrokes([20, 80], looks, DARK_THEME)).toEqual([
      { color: '#ef4444', alpha: 1, dash: [4, 4], prices: [20, 80] },
    ]);
  });

  it('keeps a name alone plain: it is not drawn', () => {
    expect(levelStrokes([70], [{ price: 70, title: 'Overbought' }], DARK_THEME)[0].alpha).toBe(0.45);
  });
});
