import { describe, it, expect } from 'vitest';
import { alertSources, isConditionAlert } from '../alertSources.js';

describe('alertSources: what an alert can watch', () => {
  it('lists the price, each line of each indicator, and each condition it says, by name', () => {
    const sources = alertSources('Price', [
      { instanceId: 'rsi1', descriptor: { name: 'RSI' }, point: { value: 55 } },
      {
        instanceId: 'cross1',
        descriptor: { name: 'EMA Cross', alertConditions: [{ key: 'up', title: 'Cross up', message: 'Fast over slow' }, { key: 'down', title: 'Cross down' }] },
        point: { fast: 101, slow: 100, up: 0, down: 1 },
      },
    ]);
    expect(sources).toEqual([
      { channel: 'price', label: 'Price' },
      { channel: 'rsi1:value', label: 'RSI' },
      { channel: 'cross1:fast', label: 'EMA Cross fast' },
      { channel: 'cross1:slow', label: 'EMA Cross slow' },
      { channel: 'cross1:up', label: 'EMA Cross: Cross up', kind: 'condition', message: 'Fast over slow' },
      { channel: 'cross1:down', label: 'EMA Cross: Cross down', kind: 'condition' },
    ]);
  });

  it('offers a condition before the indicator has any value', () => {
    const sources = alertSources('Price', [{ instanceId: 'x', descriptor: { name: 'X', alertConditions: [{ key: 'a', title: 'A' }] }, point: null }]);
    expect(sources.map((s) => s.channel)).toEqual(['price', 'x:a']);
  });
});

describe('isConditionAlert', () => {
  const sources = alertSources('Price', [{ instanceId: 'x', descriptor: { name: 'X', alertConditions: [{ key: 'up', title: 'Up' }] }, point: { v: 1, up: 0 } }]);

  it('reads the alert itself: made on a condition, it says so, its indicator there or gone', () => {
    expect(isConditionAlert({ channel: 'gone:up', whenTrue: true }, sources)).toBe(true);
    // A line alert crossing up 0.5 on a 0..1 line is a line alert still.
    expect(isConditionAlert({ channel: 'gone:v' }, sources)).toBe(false);
  });

  it('reads the sources for an alert set on a condition field by code', () => {
    expect(isConditionAlert({ channel: 'x:up' }, sources)).toBe(true);
    expect(isConditionAlert({ channel: 'x:v' }, sources)).toBe(false);
  });
});
