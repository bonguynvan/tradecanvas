// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { ChartWidget } from '../ChartWidget.js';
import { preloadDialogs } from '../widgetDialogs.js';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2025, 0, 1);
const BARS: OHLCBar[] = Array.from({ length: 60 }, (_, i) => ({ time: T0 + i * HOUR, open: 100, high: 101, low: 99, close: 100, volume: 10 }));

beforeAll(preloadDialogs);

let host: HTMLDivElement;
let widget: ChartWidget;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  widget = new ChartWidget(host, { symbol: 'ZECUSDT', timeframe: '1h', timeframes: ['1h'] });
  widget.getChart().setData(BARS);
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const $ = <T extends Element>(sel: string) => host.querySelector<T>(sel)!;
const form = () => $<HTMLFormElement>('.tcw-alerts-form');
const value = (sel: string) => $<HTMLSelectElement>(sel).value;
const options = (sel: string) => [...$<HTMLSelectElement>(sel).options].map((o) => o.textContent);
const choose = (sel: string, to: string) => {
  const select = $<HTMLSelectElement>(sel);
  select.value = to;
  select.dispatchEvent(new Event('change'));
};
const submit = () => form().dispatchEvent(new Event('submit', { cancelable: true }));
const trend = (paneId?: string) => widget.getChart().addDrawing({ type: 'ray', anchors: [{ time: T0 + 10 * HOUR, price: 105 }, { time: T0 + 40 * HOUR, price: 105 }], ...(paneId ? { paneId } : {}) })!;

describe('the alert form, opened for something', () => {
  it('opens on an indicator, its main line chosen and the value it has now', () => {
    const ema = widget.getChart().addIndicator('ema', { period: 9 })!;
    widget.openAlertForm({ on: { indicator: ema } });
    expect($<HTMLElement>('.tcw-alerts-panel').hidden).toBe(false);
    expect(form().hidden).toBe(false);
    expect(value('.tcw-alerts-source')).toBe(`${ema}:value`);
    expect($<HTMLInputElement>('.tcw-alerts-price').value).toBe('100');
    choose('.tcw-alerts-trigger', 'oncePerBarClose');
    submit();
    expect(widget.getChart().getAlerts()).toMatchObject([{ channel: `${ema}:value`, price: 100, trigger: 'oncePerBarClose', onBarClose: true }]);
  });

  it('opens on a drawing, with crossings to choose from, and lists what it added', () => {
    const line = trend();
    widget.openAlertForm({ with: { drawing: line } });
    expect(value('.tcw-alerts-source')).toBe('price');
    expect(value('.tcw-alerts-target')).toBe(`drawing:${line}`);
    expect($<HTMLInputElement>('.tcw-alerts-price').hidden).toBe(true);
    expect([...$<HTMLSelectElement>('.tcw-alerts-condition').options].filter((o) => !o.hidden).map((o) => o.value)).toEqual(['crossing', 'crossingUp', 'crossingDown']);
    choose('.tcw-alerts-condition', 'crossingUp');
    choose('.tcw-alerts-trigger', 'oncePerBar');
    submit();
    expect(widget.getChart().getAlerts()).toMatchObject([{ channel: 'price', drawingId: line, condition: 'crossingUp', trigger: 'oncePerBar' }]);
    expect($('.tcw-alerts-row-main').textContent).toContain('Ray');
    expect($('.tcw-alerts-row-meta').textContent).toBe('once per bar');
  });

  it('offers the drawings on the scale of what is watched', () => {
    const chart = widget.getChart();
    const rsi = chart.addIndicator('rsi')!;
    const onPrice = trend();
    const inPane = trend(rsi);
    widget.openAlertForm();
    const targets = () => [...$<HTMLSelectElement>('.tcw-alerts-target').options].map((o) => o.value);
    expect(targets()).toContain(`drawing:${onPrice}`);
    expect(targets()).not.toContain(`drawing:${inPane}`);
    choose('.tcw-alerts-source', `${rsi}:value`);
    expect(targets()).toContain(`drawing:${inPane}`);
    expect(targets()).not.toContain(`drawing:${onPrice}`);
    // A drawing in a pane is crossed by the indicator of the pane.
    widget.openAlertForm({ with: { drawing: inPane } });
    expect([value('.tcw-alerts-source'), value('.tcw-alerts-target')]).toEqual([`${rsi}:value`, `drawing:${inPane}`]);
    submit();
    expect(chart.getAlerts()).toMatchObject([{ channel: `${rsi}:value`, drawingId: inPane }]);
    expect($('.tcw-alerts-row-main').textContent).toBe('RSI 14 Crossing Ray 2');
  });

  it('offers a drawing drawn while it is open, and keeps what was chosen', () => {
    widget.openAlertForm({ value: 120, condition: 'greaterThan' });
    const line = trend();
    expect([...$<HTMLSelectElement>('.tcw-alerts-target').options].map((o) => o.value)).toContain(`drawing:${line}`);
    expect([value('.tcw-alerts-condition'), $<HTMLInputElement>('.tcw-alerts-price').value]).toEqual(['greaterThan', '120']);
    choose('.tcw-alerts-target', `drawing:${line}`);
    widget.getChart().removeDrawing(line);
    expect(value('.tcw-alerts-target')).toBe('');
  });

  it('offers a line on the left scale no drawing of the prices', () => {
    const ema = widget.getChart().addIndicator('ema', { period: 9 }, 'bottom', { scale: 'left' })!;
    const line = trend();
    widget.openAlertForm({ on: { indicator: ema } });
    expect([...$<HTMLSelectElement>('.tcw-alerts-target').options].map((o) => o.value)).not.toContain(`drawing:${line}`);
  });

  it('fills a move, and bar closes', () => {
    widget.openAlertForm({ condition: 'movesUp', percent: 3, bars: 20, onBarClose: true });
    expect([$<HTMLInputElement>('.tcw-alerts-percent').value, $<HTMLInputElement>('.tcw-alerts-bars').value]).toEqual(['3', '20']);
    expect($<HTMLInputElement>('.tcw-alerts-check input').checked).toBe(true);
  });

  it('gives the conditions back for what is no drawing', () => {
    const line = trend();
    widget.openAlertForm({ with: { drawing: line } });
    choose('.tcw-alerts-target', '');
    expect([...$<HTMLSelectElement>('.tcw-alerts-condition').options].filter((o) => !o.hidden)).toHaveLength(7);
    choose('.tcw-alerts-condition', 'greaterThan');
    choose('.tcw-alerts-target', `drawing:${line}`);
    expect(value('.tcw-alerts-condition')).toBe('crossing');
  });

  it('fills what a request gives: a value, a condition, how often, the words', () => {
    widget.openAlertForm({ value: 123.5, condition: 'greaterThan', trigger: 'everyTime', message: 'hi' });
    expect([$<HTMLInputElement>('.tcw-alerts-price').value, value('.tcw-alerts-condition'), value('.tcw-alerts-trigger'), $<HTMLInputElement>('.tcw-alerts-message').value]).toEqual(['123.5', 'greaterThan', 'everyTime', 'hi']);
    // Opened again for nothing in particular: as it starts.
    widget.openAlertForm();
    expect([$<HTMLInputElement>('.tcw-alerts-price').value, value('.tcw-alerts-condition'), value('.tcw-alerts-trigger'), $<HTMLInputElement>('.tcw-alerts-message').value]).toEqual(['100', 'crossing', 'once', '']);
  });

  it('asks for bar closes only where the trigger leaves it open', () => {
    widget.openAlertForm();
    const check = () => $<HTMLElement>('.tcw-alerts-check');
    expect(check().hidden).toBe(false);
    expect(options('.tcw-alerts-trigger')).toEqual(['Only once', 'Once per bar', 'Once per bar close', 'Every time']);
    for (const [trigger, hidden] of [['oncePerBar', true], ['oncePerBarClose', true], ['everyTime', true], ['once', false]] as const) {
      choose('.tcw-alerts-trigger', trigger);
      expect(check().hidden).toBe(hidden);
    }
  });

  it('is not there with alerts off', () => {
    widget.destroy();
    widget = new ChartWidget(host, { symbol: 'ZECUSDT', timeframe: '1h', timeframes: ['1h'], features: { alerts: false } });
    expect(() => widget.openAlertForm({ value: 1 })).not.toThrow();
    expect(host.querySelector('.tcw-alerts-panel:not([hidden])')).toBeNull();
  });
});

describe('what the list and the form say', () => {
  const row = () => $('.tcw-alerts-row-main').textContent;

  it('is an indicator as it is now, its inputs changed', () => {
    const chart = widget.getChart();
    const ema = chart.addIndicator('ema', { period: 9 })!;
    widget.openAlertForm({ on: { indicator: ema }, value: 60000 });
    submit();
    chart.createAlert({ on: { indicator: ema }, value: 1, label: 'Mine' });
    expect(row()).toBe('Mine Crossing 1.00');
    chart.updateIndicator(ema, { period: 50 });
    const rows = [...host.querySelectorAll('.tcw-alerts-row-main')].map((el) => el.textContent);
    expect(rows).toEqual(['Mine Crossing 1.00', 'EMA 50 Crossing 60,000.00']);
    const fired: string[] = [];
    chart.on('alertTriggered', (e) => fired.push((e.payload as { label?: string }).label ?? ''));
    chart.createAlert({ on: { indicator: ema }, condition: 'lessThan', value: 1e6 });
    chart.setCurrentPrice(100);
    chart.setCurrentPrice(101);
    expect(fired).toContain('EMA 50');
    // Gone from the chart, it keeps the name it had.
    chart.removeIndicator(ema);
    expect([...host.querySelectorAll('.tcw-alerts-row-main')].at(-1)!.textContent).toMatch(/^EMA (9|50) Crossing 60000.00$/);
  });

  it('is kept so in a layout', () => {
    const chart = widget.getChart();
    const ema = chart.addIndicator('ema', { period: 9 })!;
    chart.createAlert({ on: { indicator: ema }, value: 1 });
    chart.loadState(chart.saveState()!);
    const again = chart.getActiveIndicators()[0].instanceId;
    widget.openAlertForm();
    chart.updateIndicator(again, { period: 21 });
    expect(row()).toBe('EMA 21 Crossing 1.00');
  });

  it('is the value picked, so that typing takes its place, and written as it is read', () => {
    const rsi = widget.getChart().addIndicator('rsi')!;
    const select = vi.spyOn(HTMLInputElement.prototype, 'select');
    widget.getChart().setData(BARS.map((b, i) => ({ ...b, close: 100 + Math.sin(i) })));
    widget.openAlertForm({ on: { indicator: rsi } });
    const input = $<HTMLInputElement>('.tcw-alerts-price');
    expect(select.mock.contexts).toContain(input);
    expect(input.value).toMatch(/^\d+(\.\d{1,2})?$/);
  });

  it('tells drawings of a kind apart by number', () => {
    const first = trend();
    const second = trend();
    widget.openAlertForm({ with: { drawing: second } });
    expect(options('.tcw-alerts-target')).toEqual(['A value', 'Ray', 'Ray 2']);
    submit();
    expect(row()).toBe('Price Crossing Ray 2');
    expect(first).not.toBe(second);
  });

  it('reads an overlay on the prices as a price', () => {
    const chart = widget.getChart();
    const ema = chart.addIndicator('ema', { period: 9 })!;
    widget.openAlertForm();
    chart.createAlert({ on: { indicator: ema }, value: 65000 });
    expect(row()).toBe('EMA 9 Crossing 65,000.00');
    const rsi = chart.addIndicator('rsi')!;
    chart.createAlert({ on: { indicator: rsi }, value: 70 });
    expect(row()).toBe('RSI 14 Crossing 70.00');
  });

  it('follows the indicators while it is open', () => {
    const chart = widget.getChart();
    const rsi = chart.addIndicator('rsi')!;
    widget.openAlertForm({ on: { indicator: rsi }, value: 70 });
    const ema = chart.addIndicator('ema', { period: 9 })!;
    expect([...$<HTMLSelectElement>('.tcw-alerts-source').options].map((o) => o.value)).toContain(`${ema}:value`);
    expect([value('.tcw-alerts-source'), $<HTMLInputElement>('.tcw-alerts-price').value]).toEqual([`${rsi}:value`, '70']);
    chart.removeIndicator(rsi);
    expect([value('.tcw-alerts-source'), $<HTMLInputElement>('.tcw-alerts-price').value]).toEqual(['price', '100']);
  });

  it('starts clean from the plus', () => {
    const line = trend();
    widget.openAlertForm({ with: { drawing: line }, condition: 'crossingUp', trigger: 'oncePerBar' });
    submit();
    $<HTMLButtonElement>('.tcw-alerts-new').click();
    expect([value('.tcw-alerts-target'), value('.tcw-alerts-condition'), value('.tcw-alerts-trigger')]).toEqual(['', 'crossing', 'once']);
    expect(document.activeElement).toBe($('.tcw-alerts-price'));
  });

  it('says nothing in a toast: the list has the alert on top', () => {
    const say = vi.spyOn(widget as unknown as { say: (text: string) => void }, 'say');
    widget.openAlertForm({ with: { drawing: trend() } });
    submit();
    widget.openAlertForm({ value: 120 });
    submit();
    expect(say).not.toHaveBeenCalled();
  });
});

describe('the menus that open it', () => {
  it('are an indicator’s, for its main line', () => {
    const ema = widget.getChart().addIndicator('ema', { period: 9 })!;
    const anchor = document.createElement('button');
    host.appendChild(anchor);
    (widget as unknown as { legend: { openLegendMenu(id: string, anchor: HTMLElement): void } }).legend.openLegendMenu(ema, anchor);
    const entry = [...host.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((el) => el.textContent?.includes('Add alert'))!;
    entry.click();
    expect(form().hidden).toBe(false);
    expect(value('.tcw-alerts-source')).toBe(`${ema}:value`);
  });

  it('are none for an indicator with no line to watch', () => {
    const fractals = widget.getChart().addIndicator('fractals')!;
    const anchor = document.createElement('button');
    host.appendChild(anchor);
    (widget as unknown as { legend: { openLegendMenu(id: string, anchor: HTMLElement): void } }).legend.openLegendMenu(fractals, anchor);
    expect([...host.querySelectorAll<HTMLElement>('[role="menuitem"]')].map((el) => el.textContent)).not.toContain('Add alert');
  });

  it('are a drawing’s', () => {
    const line = trend();
    (widget as unknown as { menus: { runDrawingMenuAction(id: string, ids: string[], action: string): void } }).menus.runDrawingMenuAction(line, [line], 'alert');
    expect(value('.tcw-alerts-target')).toBe(`drawing:${line}`);
    expect(widget.getChart().getAlerts()).toEqual([]);
  });
});
