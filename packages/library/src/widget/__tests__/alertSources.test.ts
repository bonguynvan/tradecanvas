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

  it('reads the sources while the indicator is on the chart', () => {
    expect(isConditionAlert({ channel: 'x:up', condition: 'crossingUp', price: 0.5 }, sources)).toBe(true);
    expect(isConditionAlert({ channel: 'x:v', condition: 'crossingUp', price: 0.5 }, sources)).toBe(false);
  });

  it('reads the alert itself once its indicator is gone, so its words stay the condition\u2019s name', () => {
    expect(isConditionAlert({ channel: 'gone:up', condition: 'crossingUp', price: 0.5 }, sources)).toBe(true);
    expect(isConditionAlert({ channel: 'gone:v', condition: 'crossing', price: 55 }, sources)).toBe(false);
    expect(isConditionAlert({ channel: 'price', condition: 'crossingUp', price: 0.5 }, sources)).toBe(false);
  });
});
