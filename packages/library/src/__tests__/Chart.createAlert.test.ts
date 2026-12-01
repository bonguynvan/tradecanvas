// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AlertPayload, OHLCBar } from '@tradecanvas/commons';
import { defineIndicator } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2025, 0, 1);
const bar = (i: number, close: number): OHLCBar => ({ time: T0 + i * HOUR, open: close, high: close + 1, low: close - 1, close, volume: 10 });

let host: HTMLDivElement;
let chart: Chart;
let fired: AlertPayload[];

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { chartType: 'candlestick' });
  chart.setData(Array.from({ length: 60 }, (_, i) => bar(i, 100)));
  fired = [];
  chart.on('alertTriggered', (e) => fired.push(e.payload as AlertPayload));
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A trend line over the last bars, level at `price`, carried on to the right. */
const trend = (price: number, paneId?: string): string =>
  chart.addDrawing({ type: 'ray', anchors: [{ time: T0 + 10 * HOUR, price }, { time: T0 + 40 * HOUR, price }], ...(paneId ? { paneId } : {}) })!;

describe('createAlert', () => {
  it('watches the price at a level, and says what it fired at', () => {
    chart.setDataTimeframe('1h');
    chart.setSymbol('ZECUSDT');
    const id = chart.createAlert({ value: 105, condition: 'crossingUp', message: 'out' });
    chart.setCurrentPrice(104);
    chart.setCurrentPrice(106);
    expect(fired).toMatchObject([{ id, price: 105, condition: 'crossingUp', message: 'out', channel: 'price', value: 106, time: T0 + 59 * HOUR, symbol: 'ZECUSDT', timeframe: '1h' }]);
  });

  it('watches a line of an indicator at a value, its first line unless told', () => {
    const ema = chart.addIndicator('ema', { period: 9 })!;
    const macd = chart.addIndicator('macd')!;
    chart.createAlert({ on: { indicator: ema }, condition: 'crossing', value: 0, trigger: 'oncePerBarClose', expiresAt: new Date(9e12) });
    chart.createAlert({ on: { indicator: macd, line: 'signal' }, condition: 'greaterThan', value: 1 });
    expect(chart.getAlerts()).toMatchObject([
      { channel: `${ema}:value`, price: 0, trigger: 'oncePerBarClose', onBarClose: true, expiresAt: 9e12, label: 'EMA 9' },
      { channel: `${macd}:signal`, price: 1, label: expect.stringMatching(/^MACD.* signal$/) },
    ]);
  });

  it('watches one line against another', () => {
    const fast = chart.addIndicator('sma', { period: 3 })!;
    const slow = chart.addIndicator('sma', { period: 9 })!;
    chart.createAlert({ on: { indicator: fast }, with: { indicator: slow }, condition: 'crossingUp' });
    chart.createAlert({ with: { indicator: slow }, condition: 'crossingUp', message: 'price' });
    chart.createAlert({ on: { indicator: slow }, with: 'price' });
    expect(chart.getAlerts().map((a) => [a.channel, a.target])).toEqual([[`${fast}:value`, `${slow}:value`], ['price', `${slow}:value`], [`${slow}:value`, 'price']]);
    chart.setCurrentPrice(99);
    chart.setCurrentPrice(101);
    expect(fired.map((a) => a.message)).toContain('price');
  });

  it('watches the price, or a line on its scale, against a drawing', () => {
    const line = trend(105);
    const ema = chart.addIndicator('ema', { period: 3 })!;
    chart.createAlert({ with: { drawing: line }, condition: 'crossingUp', message: 'price' });
    chart.createAlert({ on: { indicator: ema }, with: { drawing: line }, condition: 'crossingUp', message: 'ema' });
    chart.setCurrentPrice(104);
    chart.setCurrentPrice(106);
    expect(fired).toMatchObject([{ message: 'price', drawingId: line, price: 105 }]);
    chart.updateLastBar({ ...bar(59, 120), high: 121 });
    chart.setCurrentPrice(120);
    expect(fired.map((a) => a.message)).toEqual(['price', 'ema']);
  });

  it('watches an indicator against a drawing in its pane', () => {
    chart.registerIndicator(defineIndicator({ id: 'own', name: 'Own', calculate: ({ bars }) => ({ value: bars.close.map((c) => c - 100) }) }));
    const own = chart.addIndicator('own')!;
    const rsi = chart.addIndicator('rsi')!;
    const line = trend(3, own);
    chart.createAlert({ on: { indicator: own }, with: { drawing: line }, condition: 'crossingUp', message: 'pane' });
    expect(() => chart.createAlert({ with: { drawing: line } })).toThrow(/pane/);
    expect(() => chart.createAlert({ on: { indicator: rsi }, with: { drawing: line } })).toThrow(/pane/);
    chart.updateLastBar(bar(59, 102));
    chart.setCurrentPrice(102);
    chart.updateLastBar(bar(59, 104));
    chart.setCurrentPrice(104);
    expect(fired.map((a) => a.message)).toEqual(['pane']);
    // The older way: the pane's own indicator is what crosses a drawing there.
    expect(chart.canAddDrawingAlert(line)).toBe(true);
    chart.addDrawingAlert(line, { condition: 'crossingDown', message: 'down', trigger: 'oncePerBar', expiresAt: 9e12 });
    expect(chart.getAlerts().at(-1)).toMatchObject({ channel: `${own}:value`, drawingId: line, trigger: 'oncePerBar', expiresAt: 9e12 });
  });

  it('is told of a moment an indicator says', () => {
    chart.registerIndicator(defineIndicator({ id: 'says', name: 'Says', alertConditions: [{ key: 'up', title: 'Cross up', message: 'It crossed' }], plots: [{ key: 'v', title: 'V', color: 0 }], calculate: ({ bars }) => ({ v: bars.close, up: bars.close.map((c) => c > 110) }) }));
    const says = chart.addIndicator('says')!;
    chart.createAlert({ on: { indicator: says, condition: 'up' }, trigger: 'oncePerBar' });
    expect(chart.getAlerts()[0]).toMatchObject({ channel: `${says}:up`, whenTrue: true, condition: 'crossingUp', label: 'Says: Cross up', message: 'It crossed' });
    chart.setCurrentPrice(100);
    chart.updateLastBar(bar(59, 112));
    chart.setCurrentPrice(112);
    expect(fired.map((a) => a.message)).toEqual(['It crossed']);
    expect(() => chart.createAlert({ on: { indicator: says, condition: 'none' } })).toThrow(/none/);
    expect(() => chart.createAlert({ on: { indicator: says, condition: 'up' }, value: 3 })).toThrow(RangeError);
  });

  it('measures a move', () => {
    chart.createAlert({ condition: 'movesUp', percent: 5, bars: 3 });
    expect(chart.getAlerts()[0]).toMatchObject({ condition: 'movesUp', percent: 5, bars: 3 });
    expect(() => chart.createAlert({ condition: 'movesUp', percent: 5, bars: 3, value: 3 })).toThrow(RangeError);
  });

  it('says what is wrong with a request, and makes nothing', () => {
    const line = trend(105);
    const words = chart.addDrawing({ type: 'text', anchors: [{ time: T0, price: 100 }] })!;
    const wrong: [Parameters<Chart['createAlert']>[0], RegExp][] = [
      [{}, /value/],
      [{ value: Number.NaN }, /value/],
      [{ value: 1, with: 'price' }, /value/],
      [{ with: 'price' }, /itself/],
      [{ on: { indicator: 'nope' }, value: 1 }, /nope/],
      [{ on: { indicator: chart.addIndicator('macd')!, line: 'nope' }, value: 1 }, /nope/],
      [{ with: { drawing: 'nope' } }, /nope/],
      [{ with: { drawing: words } }, /line/],
      [{ with: { drawing: line }, condition: 'greaterThan' }, /crossing/],
      [{ value: 1, trigger: 'often' as never }, /often/],
      [{ value: 1, expiresAt: Number.NaN }, /expiresAt/],
      [{ value: 1, condition: 'near' as never }, /near/],
      [{ on: 5 as never, value: 1 }, /watches/],
      [{ with: 5 as never }, /compared/],
      [{ on: { indicator: 'x', line: 'y', condition: 'z' } as never, value: 1 }, /line or/],
    ];
    for (const [request, message] of wrong) expect(() => chart.createAlert(request), JSON.stringify(request)).toThrow(message);
    expect(chart.getAlerts()).toEqual([]);
  });

  it('takes null as nothing said', () => {
    chart.createAlert({ on: null as never, with: null as never, value: 1, condition: null as never, trigger: null as never, expiresAt: null, message: null, label: null });
    expect(chart.getAlerts()).toMatchObject([{ channel: 'price', price: 1, condition: 'crossing' }]);
  });

  it('keeps its drawing by one name in a saved layout', () => {
    chart.createAlert({ with: { drawing: trend(105) } });
    chart.loadState(chart.saveState()!);
    expect(chart.getAlerts()[0]).not.toHaveProperty('drawing');
    expect(chart.saveState()).not.toContain('"drawing":');
  });

  it('crosses a drawing of a folded pane', () => {
    const rsi = chart.addIndicator('rsi')!;
    const line = trend(30, rsi);
    chart.createAlert({ on: { indicator: rsi }, with: { drawing: line } });
    chart.setPaneCollapsed(rsi, true);
    expect(chart.canAddDrawingAlert(line)).toBe(true);
  });

  it('makes none with alerts off', () => {
    chart.destroy();
    chart = new Chart(host, { chartType: 'candlestick', features: { alerts: false } });
    expect(chart.createAlert({ value: 1 })).toBeNull();
    expect(chart.updateAlert('x', { value: 1 })).toBe(false);
  });
});

describe('updateAlert', () => {
  it('changes what is given and keeps the rest, armed anew', () => {
    const ema = chart.addIndicator('ema', { period: 9 })!;
    const id = chart.createAlert({ value: 105, condition: 'crossingUp', message: 'm', trigger: 'everyTime', expiresAt: 9e12 })!;
    chart.setCurrentPrice(104);
    chart.setCurrentPrice(106);
    expect(chart.updateAlert(id, { value: 110 })).toBe(true);
    expect(chart.getAlerts()).toMatchObject([{ id, price: 110, condition: 'crossingUp', message: 'm', trigger: 'everyTime', expiresAt: 9e12, triggered: false }]);
    chart.updateAlert(id, { with: { indicator: ema }, expiresAt: null, message: null });
    expect(chart.getAlerts()).toMatchObject([{ id, target: `${ema}:value`, condition: 'crossingUp' }]);
    expect(chart.getAlerts()[0].expiresAt).toBeUndefined();
    expect(chart.getAlerts()[0].message).toBeUndefined();
    chart.updateAlert(id, { value: 90, on: { indicator: ema } });
    expect(chart.getAlerts()[0]).toMatchObject({ channel: `${ema}:value`, price: 90, label: 'EMA 9' });
    expect(chart.getAlerts()[0].target).toBeUndefined();
    chart.updateAlert(id, { condition: 'movesDown', percent: 2, bars: 4 });
    expect(chart.getAlerts()[0]).toMatchObject({ condition: 'movesDown', percent: 2, bars: 4 });
    chart.updateAlert(id, { condition: 'lessThan', value: 80 });
    expect(chart.getAlerts()[0]).toMatchObject({ condition: 'lessThan', price: 80 });
    expect(chart.getAlerts()[0].percent).toBeUndefined();
    expect(() => chart.updateAlert(id, { with: { drawing: 'nope' } })).toThrow(/nope/);
    expect(chart.getAlerts()[0]).toMatchObject({ condition: 'lessThan', price: 80 });
    expect(chart.updateAlert('none', { value: 1 })).toBe(false);
  });

  it('leaves alone what is given as undefined, and takes back what null takes back', () => {
    const ema = chart.addIndicator('ema', { period: 9 })!;
    const id = chart.createAlert({ on: { indicator: ema }, value: 105, condition: 'greaterThan', message: 'm', expiresAt: 9e12 })!;
    chart.updateAlert(id, { on: undefined, condition: undefined, value: undefined, with: undefined, expiresAt: undefined, trigger: undefined, message: 'n' });
    expect(chart.getAlerts()[0]).toMatchObject({ channel: `${ema}:value`, condition: 'greaterThan', price: 105, message: 'n', expiresAt: 9e12 });
    chart.updateAlert(id, { expiresAt: null });
    expect(chart.getAlerts()[0].expiresAt).toBeUndefined();
  });

  it('looks at every price again once it fires otherwise than as bars close', () => {
    const id = chart.createAlert({ value: 105, trigger: 'oncePerBarClose' })!;
    chart.updateAlert(id, { trigger: 'everyTime' });
    expect(chart.getAlerts()[0].onBarClose).toBeUndefined();
    const closes = chart.createAlert({ value: 105, onBarClose: true })!;
    chart.updateAlert(closes, { trigger: 'everyTime' });
    expect(chart.getAlerts()[1].onBarClose).toBe(true);
  });

  it('changes an alert on a drawing, and one made the older way', () => {
    const line = trend(105);
    const id = chart.addDrawingAlert(line, { condition: 'crossing', message: 'm', label: 'Trend line' })!;
    chart.updateAlert(id, { trigger: 'oncePerBarClose' });
    expect(chart.getAlerts()[0]).toMatchObject({ id, drawingId: line, condition: 'crossing', trigger: 'oncePerBarClose', label: 'Trend line', message: 'm' });
    const other = chart.addAlert(100, 'crossing', 'x')!;
    chart.updateAlert(other, { message: 'y' });
    expect(chart.getAlerts()[1]).toMatchObject({ id: other, price: 100, message: 'y' });
  });

  it('is saved with a layout', () => {
    const line = trend(105);
    chart.createAlert({ with: { drawing: line }, trigger: 'oncePerBarClose', expiresAt: 9e12 });
    chart.loadState(chart.saveState()!);
    expect(chart.getAlerts()).toMatchObject([{ drawingId: line, trigger: 'oncePerBarClose', onBarClose: true, expiresAt: 9e12 }]);
  });
});
