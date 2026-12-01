import { describe, it, expect, beforeEach } from 'vitest';
import { AlertManager, type AlertOptions, type PriceAlert } from '../AlertManager.js';

let manager: AlertManager;
let fired: PriceAlert[];
/** The line of each drawing: at a time, or wherever it is now. */
let lines: Record<string, (time?: number) => number[] | null>;

beforeEach(() => {
  manager = new AlertManager();
  fired = [];
  lines = {};
  manager.on('triggered', (a) => fired.push(a));
  manager.setDrawingLevels((id, time) => lines[id]?.(time) ?? null);
});

const add = (options: AlertOptions, condition: PriceAlert['condition'] = 'greaterThan', channel = 'price') => manager.addAlert(100, condition, undefined, false, channel, undefined, options);
/** Values of a bar, one after another. */
const bar = (time: number, ...values: number[]) => {
  manager.setBarTime(time);
  for (const value of values) manager.checkChannel('price', value);
};

describe('how often an alert fires', () => {
  it('is once, unless told', () => {
    add({});
    add({ trigger: 'once' });
    bar(1, 99, 101, 99, 101);
    bar(2, 99, 101);
    expect(fired).toHaveLength(2);
    expect(manager.getAlerts().map((a) => [a.repeating, a.triggered])).toEqual([[false, true], [false, true]]);
  });

  it('is each time its condition comes to hold', () => {
    add({ trigger: 'everyTime' });
    bar(1, 99, 101, 102, 99, 101);
    bar(2, 102, 99, 101);
    expect(fired).toHaveLength(3);
  });

  it('is once on each bar it holds on', () => {
    add({ trigger: 'oncePerBar' });
    bar(1, 99, 101, 99, 102);
    expect(fired).toHaveLength(1);
    // It held as the bar before closed, and holds on this one.
    bar(2, 103, 99, 104);
    expect(fired).toHaveLength(2);
    bar(3, 99, 98);
    expect(fired).toHaveLength(2);
    bar(4, 101);
    expect(fired).toHaveLength(3);
  });

  it('is once on each bar that crosses', () => {
    add({ trigger: 'oncePerBar' }, 'crossingUp');
    bar(1, 99, 101, 99, 101);
    bar(2, 102, 103);
    bar(3, 99, 101);
    expect(fired).toHaveLength(2);
  });

  it('is as each bar it holds on closes', () => {
    add({ trigger: 'oncePerBarClose' });
    expect(manager.getAlerts()[0]).toMatchObject({ onBarClose: true, repeating: true, trigger: 'oncePerBarClose' });
    bar(1, 99, 105, 99);
    bar(2, 101);
    bar(3, 102);
    expect(fired).toHaveLength(1);
    bar(4, 99);
    expect(fired).toHaveLength(2);
    bar(5, 103);
    expect(fired).toHaveLength(2);
  });

  it('is a trigger of its own, and the ends of the others hold', () => {
    expect(() => add({ trigger: 'often' as never })).toThrow(RangeError);
    add({ trigger: 'oncePerBar', expiresAt: 1 });
    bar(1, 99, 101);
    expect(fired).toEqual([]);
    expect(manager.getAlerts()[0].expired).toBe(true);
  });

  it('is kept in storage', () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = { setItem: (k: string, v: string) => store.set(k, v), getItem: (k: string) => store.get(k) ?? null };
    add({ trigger: 'oncePerBarClose' });
    manager.addAlert(Number.NaN, 'crossing', 'm', false, 'ema:value', 'EMA', { drawing: 'line', trigger: 'everyTime' });
    manager.saveToStorage('a');
    const other = new AlertManager();
    other.loadFromStorage('a');
    expect(other.getAlerts()).toMatchObject([
      { trigger: 'oncePerBarClose', onBarClose: true, repeating: true },
      { trigger: 'everyTime', drawingId: 'line', channel: 'ema:value', label: 'EMA', message: 'm', repeating: true },
    ]);
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});

describe('an alert on a drawing', () => {
  it('watches an indicator line as it does the price', () => {
    lines.trend = () => [100];
    manager.addAlert(Number.NaN, 'crossingUp', undefined, false, 'ema:value', 'EMA', { drawing: 'trend' });
    manager.checkChannels({ price: 90, 'ema:value': 99 });
    manager.checkChannels({ price: 120, 'ema:value': 99.5 });
    expect(fired).toEqual([]);
    manager.checkChannels({ price: 120, 'ema:value': 100.5 });
    expect(fired).toMatchObject([{ drawingId: 'trend', channel: 'ema:value', price: 100 }]);
  });

  it('looks at closed bars alone, with the drawing where it was on them', () => {
    // It rises a point a bar: 101 on bar 1, 102 on bar 2…
    lines.trend = (time) => [100 + (time ?? 9)];
    manager.addAlert(Number.NaN, 'crossingUp', undefined, false, 'price', undefined, { drawing: 'trend', onBarClose: true });
    bar(1, 100);
    bar(2, 101, 110, 101.5);
    bar(3, 104);
    // Bar 2 closed under its 102, whatever it did before.
    expect(fired).toEqual([]);
    bar(4, 104);
    // Bar 3 closed at 104, over its 103; bar 2 was under.
    expect(fired).toHaveLength(1);
    expect(fired[0].price).toBe(103);
  });

  it('fires once on each bar that crosses it, and none where the drawing is not', () => {
    lines.trend = () => [100];
    manager.addAlert(Number.NaN, 'crossing', undefined, false, 'price', undefined, { drawing: 'trend', trigger: 'oncePerBar' });
    bar(1, 99, 101, 99);
    expect(fired).toHaveLength(1);
    bar(2, 101, 99);
    expect(fired).toHaveLength(2);
    lines.trend = () => null;
    bar(3, 101, 99);
    expect(fired).toHaveLength(2);
  });

  it('fires on any line of a channel as a bar closes', () => {
    lines.channel = () => [100, 110];
    manager.addAlert(Number.NaN, 'crossing', undefined, false, 'price', undefined, { drawing: 'channel', trigger: 'oncePerBarClose' });
    bar(1, 105);
    bar(2, 111);
    bar(3, 112);
    bar(4, 99);
    bar(5, 99);
    expect(fired.map((a) => a.price)).toEqual([110, 100]);
  });

  it('takes a crossing, and no other line or move', () => {
    const make = (condition: PriceAlert['condition'], options: AlertOptions) => () => manager.addAlert(Number.NaN, condition, undefined, false, 'price', undefined, { drawing: 'line', ...options });
    expect(make('greaterThan', {})).toThrow(RangeError);
    expect(make('movesUp', { percent: 1, bars: 3 })).toThrow(RangeError);
    expect(make('crossing', { target: 'ema:value' })).toThrow(RangeError);
    expect(make('crossing', { whenTrue: true })).toThrow(RangeError);
  });

  it('is the same asked the older way, with its options', () => {
    lines.trend = () => [100];
    const id = manager.addDrawingAlert('trend', 'crossingUp', 'm', true, 'Trend line', { expiresAt: 9e12, trigger: 'oncePerBar' });
    expect(manager.getAlerts()[0]).toMatchObject({ id, drawingId: 'trend', price: 100, channel: 'price', message: 'm', label: 'Trend line', repeating: true, expiresAt: 9e12, trigger: 'oncePerBar' });
    expect(() => manager.addDrawingAlert('trend', 'lessThan')).toThrow(RangeError);
    // The price checked twice in a moment (`checkDrawings`) crosses once.
    bar(1, 99, 101);
    manager.checkDrawings(101);
    expect(fired).toHaveLength(1);
  });

  it('is armed again by the price checked on drawings alone', () => {
    lines.trend = () => [100];
    manager.addDrawingAlert('trend', 'crossingUp', undefined, true);
    for (const price of [99, 101, 99, 101]) manager.checkDrawings(price);
    expect(fired).toHaveLength(2);
  });
});

describe('an alert changed', () => {
  it('keeps its id and place, is armed again, and crosses nothing by what it saw before', () => {
    const id = add({}, 'crossingUp');
    manager.addAlert(50, 'lessThan');
    bar(1, 99, 101);
    const updated: PriceAlert[] = [];
    manager.on('updated', (a) => updated.push(a));
    manager.replaceAlert(id, { price: 110, condition: 'crossingDown', message: 'down', channel: 'price', label: 'Price', options: { trigger: 'everyTime' } });
    expect(manager.getAlerts().map((a) => a.price)).toEqual([110, 50]);
    expect(manager.getAlerts()[0]).toMatchObject({ id, condition: 'crossingDown', message: 'down', triggered: false, repeating: true });
    expect(updated).toMatchObject([{ id, price: 110 }]);
    bar(1, 111, 109);
    expect(fired.map((a) => a.condition)).toEqual(['crossingUp', 'crossingDown']);
    expect(manager.replaceAlert('none', { price: 1, condition: 'crossing', channel: 'price', options: {} })).toBe(false);
    expect(() => manager.replaceAlert(id, { price: 1, condition: 'movesUp', channel: 'price', options: {} })).toThrow(RangeError);
    expect(manager.getAlerts()[0].condition).toBe('crossingDown');
  });

  it('moves its end with it', () => {
    const id = add({ expiresAt: 1 });
    bar(1, 99);
    expect(manager.getAlerts()[0].expired).toBe(true);
    manager.replaceAlert(id, { price: 100, condition: 'greaterThan', channel: 'price', options: { expiresAt: Date.now() + 1e6 } });
    expect(manager.getAlerts()[0].expired).toBeUndefined();
    manager.dispose();
  });
});
