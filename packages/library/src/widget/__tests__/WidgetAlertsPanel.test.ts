// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WidgetAlertsPanel, describeAlert, type AlertSpec } from '../WidgetAlertsPanel.js';
import { EN_TRANSLATOR } from '../i18n.js';

let host: HTMLDivElement;
let panel: WidgetAlertsPanel;
let added: AlertSpec[];

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  added = [];
  panel = new WidgetAlertsPanel(host, {
    onAdd: (spec) => { added.push(spec); return true; },
    onRemove: vi.fn(),
    onClear: vi.fn(),
    getChannelValue: () => 100,
    formatPrice: (p) => p.toFixed(2),
    formatTime: () => '2026-10-10 12:00',
    now: () => 1_000,
  });
  panel.setSources([
    { channel: 'price', label: 'Price' },
    { channel: 'ema:value', label: 'EMA 20' },
    { channel: 'rsi:value', label: 'RSI 14' },
  ]);
  panel.openPanel();
});

afterEach(() => {
  panel.destroy();
  host.remove();
});

const $ = <T extends Element>(sel: string) => host.querySelector<T>(sel)!;
const choose = (sel: string, value: string) => {
  const select = $<HTMLSelectElement>(sel);
  select.value = value;
  select.dispatchEvent(new Event('change'));
};
const submit = () => $('form').dispatchEvent(new Event('submit', { cancelable: true }));

describe('alerts panel form', () => {
  it('adds a level alert with the value typed', () => {
    $<HTMLInputElement>('.tcw-alerts-price').value = '105';
    submit();
    expect(added).toEqual([{ price: 105, condition: 'crossing', message: undefined, channel: 'price', label: 'Price', options: {} }]);
  });

  it('compares with another line instead of a value', () => {
    choose('.tcw-alerts-target', 'ema:value');
    expect($<HTMLInputElement>('.tcw-alerts-price').hidden).toBe(true);
    choose('.tcw-alerts-condition', 'crossingUp');
    submit();
    expect(added[0]).toMatchObject({ condition: 'crossingUp', channel: 'price', options: { target: 'ema:value' } });
    expect(Number.isNaN(added[0].price)).toBe(true);
  });

  it('offers every line but the one watched to compare with', () => {
    choose('.tcw-alerts-source', 'rsi:value');
    const options = [...$<HTMLSelectElement>('.tcw-alerts-target').options].map((o) => o.textContent);
    expect(options).toEqual(['A value', 'Price', 'EMA 20']);
  });

  it('asks a move for percent and bars, and checks them', () => {
    choose('.tcw-alerts-condition', 'movesDown');
    expect($<HTMLElement>('.tcw-alerts-percent').closest('div')!.hidden).toBe(false);
    $<HTMLInputElement>('.tcw-alerts-percent').value = '0';
    submit();
    expect(added).toEqual([]);
    expect($('.tcw-alerts-percent').getAttribute('aria-invalid')).toBe('true');
    $<HTMLInputElement>('.tcw-alerts-percent').value = '3';
    // A move is between two bars at least.
    $<HTMLInputElement>('.tcw-alerts-bars').value = '1';
    submit();
    expect(added).toEqual([]);
    expect($('.tcw-alerts-bars').getAttribute('aria-invalid')).toBe('true');
    expect($<HTMLInputElement>('.tcw-alerts-bars').min).toBe('2');
    $<HTMLInputElement>('.tcw-alerts-bars').value = '12';
    submit();
    expect(added[0]).toMatchObject({ condition: 'movesDown', options: { percent: 3, bars: 12 } });
  });

  it('adds bar close and an expiry', () => {
    $<HTMLInputElement>('.tcw-alerts-price').value = '105';
    $<HTMLInputElement>('.tcw-alerts-options input[type=checkbox]').checked = true;
    choose('.tcw-alerts-expiry', 'day');
    submit();
    expect(added[0].options).toEqual({ onBarClose: true, expiresAt: 1_000 + 86_400_000 });
  });

  it('keeps the form when the chart turns the alert down', () => {
    panel.destroy();
    panel = new WidgetAlertsPanel(host, {
      onAdd: () => false, onRemove: vi.fn(), onClear: vi.fn(), getChannelValue: () => 100, formatPrice: String,
    });
    panel.openPanel();
    $<HTMLInputElement>('.tcw-alerts-price').value = '105';
    $<HTMLInputElement>('.tcw-alerts-message').value = 'keep me';
    submit();
    expect($<HTMLInputElement>('.tcw-alerts-message').value).toBe('keep me');
  });
});

describe('alerts panel: the conditions of an indicator', () => {
  beforeEach(() => {
    panel.setSources([
      { channel: 'price', label: 'Price' },
      { channel: 'cross:p0', label: 'EMA Cross' },
      { channel: 'cross:a0', label: 'EMA Cross: Cross up', kind: 'condition', message: 'Fast crossed over slow' },
    ]);
  });

  it('asks nothing more of a condition: no comparison, no value, no move', () => {
    choose('.tcw-alerts-source', 'cross:a0');
    expect($<HTMLSelectElement>('.tcw-alerts-condition').hidden).toBe(true);
    expect($<HTMLElement>('.tcw-alerts-price').closest('[hidden]')).not.toBeNull();
    expect($<HTMLInputElement>('.tcw-alerts-message').placeholder).toBe('Fast crossed over slow');
    choose('.tcw-alerts-source', 'price');
    expect($<HTMLSelectElement>('.tcw-alerts-condition').hidden).toBe(false);
  });

  it('adds an alert that fires as the condition turns true, with its own message unless one is typed', () => {
    choose('.tcw-alerts-source', 'cross:a0');
    submit();
    expect(added[0]).toEqual({ price: 0.5, condition: 'crossingUp', message: 'Fast crossed over slow', channel: 'cross:a0', label: 'EMA Cross: Cross up', options: { whenTrue: true } });
    choose('.tcw-alerts-source', 'cross:a0');
    $<HTMLInputElement>('.tcw-alerts-message').value = 'Mine';
    submit();
    expect(added[1].message).toBe('Mine');
  });

  it('is no line to compare with: the targets leave conditions out', () => {
    const targets = [...$<HTMLSelectElement>('.tcw-alerts-target').options].map((o) => o.value);
    expect(targets).toContain('cross:p0');
    expect(targets).not.toContain('cross:a0');
  });

  it('is told in the list by its name alone', () => {
    const words = describeAlert({ id: 'a', price: 0.5, condition: 'crossingUp', triggered: false, channel: 'cross:a0', label: 'EMA Cross: Cross up', whenTrue: true }, EN_TRANSLATOR, (p) => p.toFixed(2));
    expect(words).toBe('EMA Cross: Cross up');
  });
});

describe('alerts panel list', () => {
  it('says what each alert watches, when it looks, until when', () => {
    panel.setAlerts([
      { id: 'a', price: Number.NaN, condition: 'crossingUp', triggered: false, channel: 'price', label: 'Price', target: 'ema:value', targetLabel: 'EMA 20', onBarClose: true },
      { id: 'b', price: Number.NaN, condition: 'movesUp', triggered: false, channel: 'price', label: 'Price', percent: 5, bars: 10, expiresAt: 9e12 },
      { id: 'c', price: 105, condition: 'greaterThan', triggered: false, channel: 'price', expired: true },
    ]);
    const rows = [...host.querySelectorAll('.tcw-alerts-row')];
    const text = (row: Element) => row.querySelector('.tcw-alerts-row-main')!.firstChild!.textContent;
    // Newest first.
    expect(text(rows[2])).toBe('Price Crossing up EMA 20');
    expect(rows[2].querySelector('.tcw-alerts-row-meta')!.textContent).toBe('on bar close');
    expect(text(rows[1])).toBe('Price Moves up 5% within 10 bars');
    expect(rows[1].querySelector('.tcw-alerts-row-meta')!.textContent).toBe('until 2026-10-10 12:00');
    expect(rows[0].querySelector('.tcw-alerts-badge')!.textContent).toBe('Expired');
  });
});

describe('describeAlert', () => {
  const say = (alert: Parameters<typeof describeAlert>[0]) => describeAlert(alert, EN_TRANSLATOR, (p) => p.toFixed(2));

  it('names the line compared with, and a move, instead of a price', () => {
    expect(say({ id: 'a', price: 101.3, condition: 'crossingUp', triggered: true, channel: 'price', label: 'Price', target: 'ema:value', targetLabel: 'EMA 20' }))
      .toBe('Price Crossing up EMA 20');
    expect(say({ id: 'b', price: Number.NaN, condition: 'movesUp', triggered: true, channel: 'price', percent: 5, bars: 10 }))
      .toBe('Price Moves up 5% within 10 bars');
    expect(say({ id: 'c', price: 105, condition: 'crossing', triggered: true, channel: 'price' })).toBe('Crossing 105.00');
    // Read away from the list (a toast): the price is named.
    expect(describeAlert({ id: 'c', price: 105, condition: 'crossing', triggered: true, channel: 'price' }, EN_TRANSLATOR, (p) => p.toFixed(2), true))
      .toBe('Price Crossing 105.00');
  });
});

describe('an alert on a drawing, in words', () => {
  const say = (alert: Partial<Parameters<typeof describeAlert>[0]>) =>
    describeAlert({ id: 'a', price: 105, condition: 'crossing', triggered: false, channel: 'price', drawingId: 'd', targetLabel: 'Trend line', ...alert }, EN_TRANSLATOR, (p) => p.toFixed(2));

  it('says what crosses it, or, named after it, where it is now', () => {
    expect(say({})).toBe('Price Crossing Trend line');
    expect(say({ label: 'Price' })).toBe('Price Crossing Trend line');
    expect(say({ channel: 'rsi:value', label: 'RSI 14' })).toBe('RSI 14 Crossing Trend line');
    expect(say({ label: 'Trend line' })).toBe('Trend line Crossing 105.00');
    expect(say({ label: 'Resistance', targetLabel: undefined })).toBe('Resistance Crossing 105.00');
  });
});

describe('how often, in the list', () => {
  it('is said for what is not once', () => {
    const at = (id: string, more: object) => ({ id, price: 1, condition: 'crossing', triggered: false, channel: 'price', ...more });
    panel.setAlerts([at('a', {}), at('b', { trigger: 'oncePerBar' }), at('c', { trigger: 'oncePerBarClose', onBarClose: true }), at('d', { trigger: 'everyTime', onBarClose: true }), at('e', { repeating: true })]);
    const notes = [...host.querySelectorAll('.tcw-alerts-row')].reverse().map((row) => row.querySelector('.tcw-alerts-row-meta')?.textContent ?? '');
    expect(notes).toEqual(['', 'once per bar', 'once per bar close', 'every time · on bar close', 'every time']);
  });
});

describe('alerts panel: the list first', () => {
  const ONE = [{ id: 'a', price: 105, condition: 'greaterThan' as const, triggered: false, channel: 'price' }];
  const form = () => $<HTMLFormElement>('form');
  const toggle = () => $<HTMLButtonElement>('.tcw-alerts-new');

  it('opens on the form while there is no alert: that is the next thing to do', () => {
    expect(form().hidden).toBe(false);
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
  });

  it('folds the form away once there are alerts, so they are what the panel shows', () => {
    panel.setAlerts(ONE);
    expect(form().hidden).toBe(true);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelectorAll('.tcw-alerts-row')).toHaveLength(1);
  });

  it('brings the form back from the header\u2019s button, at the price now, and folds it again', () => {
    panel.setAlerts(ONE);
    toggle().click();
    expect(form().hidden).toBe(false);
    expect($<HTMLInputElement>('.tcw-alerts-price').value).toBe('100');
    expect(document.activeElement).toBe($('.tcw-alerts-price'));
    toggle().click();
    expect(form().hidden).toBe(true);
  });

  it('folds the form after an alert is added, and keeps it for one turned down', () => {
    panel.setAlerts(ONE);
    toggle().click();
    $<HTMLInputElement>('.tcw-alerts-price').value = '110';
    submit();
    expect(added).toHaveLength(1);
    expect(form().hidden).toBe(true);
    // The keyboard stays in the panel, on the button that brings the form back.
    expect(document.activeElement).toBe(toggle());
  });

  it('keeps the form a reader opened when the list changes under it', () => {
    panel.setAlerts(ONE);
    toggle().click();
    panel.setAlerts([...ONE, { ...ONE[0], id: 'b' }]);
    expect(form().hidden).toBe(false);
  });

  it('shows the form again when the last alert goes', () => {
    panel.setAlerts(ONE);
    panel.setAlerts([]);
    expect(form().hidden).toBe(false);
  });
});
