// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { IndicatorDescriptor } from '@tradecanvas/commons';
import { TC_SERIES_COLORS } from '@tradecanvas/commons';
import { IndicatorEngine, registerBuiltInIndicators } from '@tradecanvas/core';
import { WidgetIndicatorSettings, type IndicatorSettingsTarget } from '../WidgetIndicatorSettings.js';
import { lineSourcesFor } from '../ChartWidget.js';
import { createTranslator, resolveMessages, type MessageKey } from '../i18n.js';
import { JA_MESSAGES } from '../locales/ja.js';

const engine = new IndicatorEngine();
registerBuiltInIndicators(engine);
const descriptor = (id: string): IndicatorDescriptor => engine.getAvailableIndicators().find((d) => d.id === id)!;

let host: HTMLDivElement;
let dialog: WidgetIndicatorSettings;
const onApply = vi.fn();
const onStyle = vi.fn();
const onLevels = vi.fn();
const onIntervals = vi.fn();
const onSaveDefault = vi.fn();
const onClose = vi.fn();

const macdTarget = (): IndicatorSettingsTarget => {
  const d = descriptor('macd');
  return {
    instanceId: 'm1', indicatorId: 'macd', name: d.name, defaults: d.defaultConfig, params: { ...d.defaultConfig },
    inputs: d.inputs, plots: d.plots, colors: ['#4c8dff', '#ff9f43', '#2ecc71', '#e74c3c'], lineWidth: 1.5,
    levels: [0], defaultLevels: [],
    lineSources: [{ value: 'ind:r1:value', label: 'RSI 14: RSI' }],
  };
};
const rsiTarget = (): IndicatorSettingsTarget => {
  const d = descriptor('rsi');
  return {
    instanceId: 'r1', indicatorId: 'rsi', name: d.name, defaults: d.defaultConfig, params: { ...d.defaultConfig },
    inputs: d.inputs, plots: d.plots, colors: ['#7e57c2'], lineWidth: 1.5, levels: [30, 70], defaultLevels: [30, 70],
  };
};
const tabs = () => [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
const tab = (name: string) => tabs().find((b) => b.dataset.tab === name)!.click();
const labels = () => [...host.querySelectorAll('.tcw-modal-body .tcw-settings-label')].map((l) => l.textContent);
const footer = (name: string) => host.querySelector<HTMLButtonElement>(`.tcw-modal-footer [data-act="${name}"]`)!;
const change = (el: HTMLInputElement | HTMLSelectElement, value: string) => {
  el.value = value;
  el.dispatchEvent(new Event(el instanceof HTMLInputElement && el.type === 'color' ? 'input' : 'change'));
};
const menuItem = (text: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((b) => b.textContent?.includes(text))!;

beforeEach(() => {
  host = document.createElement('div');
  host.className = 'tcw-root';
  document.body.appendChild(host);
  for (const fn of [onApply, onStyle, onLevels, onIntervals, onSaveDefault, onClose]) fn.mockReset();
  dialog = new WidgetIndicatorSettings(host, { onApply, onStyle, onLevels, onIntervals, onSaveDefault, onClose });
});

afterEach(() => {
  dialog.destroy();
  host.remove();
});

describe('WidgetIndicatorSettings', () => {
  it('has the inputs, the style and the intervals it shows on', () => {
    dialog.open(macdTarget());
    expect(tabs().map((b) => b.textContent)).toEqual(['Inputs', 'Style', 'Visibility']);
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
    expect(labels()).toEqual(['Fast', 'Slow', 'Signal', 'Source']);
  });

  it('picks a source among prices and other indicators’ lines', () => {
    dialog.open(macdTarget());
    const select = host.querySelector<HTMLSelectElement>('select')!;
    expect([...select.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Price', 'Indicators']);
    expect([...select.options].map((o) => o.value)).toContain('hlc3');
    change(select, 'ind:r1:value');
    expect(onApply).toHaveBeenLastCalledWith('m1', { source: 'ind:r1:value' });
  });

  it('keeps a number within its declared bounds', () => {
    const d = descriptor('rsi');
    dialog.open({ instanceId: 'r1', indicatorId: 'rsi', name: d.name, defaults: { period: 14 }, params: { period: 14 }, inputs: { period: { min: 2, max: 50 } } });
    const input = host.querySelector<HTMLInputElement>('input[type="number"]')!;
    change(input, '500');
    expect(onApply).toHaveBeenLastCalledWith('r1', { period: 50 });
  });

  it('steps and bounds each number as its indicator declares it', () => {
    const d = descriptor('psar');
    dialog.open({ instanceId: 'p1', indicatorId: 'psar', name: d.name, defaults: d.defaultConfig, params: { ...d.defaultConfig }, inputs: d.inputs });
    const [step, max] = [...host.querySelectorAll<HTMLInputElement>('input[type="number"]')];
    expect([step.step, step.min, max.step, max.min]).toEqual(['0.01', '0.01', '0.01', '0.01']);
    change(step, '0');
    expect(onApply).toHaveBeenLastCalledWith('p1', { step: 0.01 });
  });

  it('takes a whole number for a period, as the indicator reads it', () => {
    dialog.open(rsiTarget());
    const input = host.querySelector<HTMLInputElement>('input[type="number"]')!;
    expect(input.min).toBe('1');
    change(input, '14.6');
    expect(input.value).toBe('15');
    expect(onApply).toHaveBeenLastCalledWith('r1', { period: 15 });
    change(input, '0');
    expect(onApply).toHaveBeenLastCalledWith('r1', { period: 1 });
  });

  it('picks where VWAP starts again', () => {
    const d = descriptor('vwap');
    dialog.open({ instanceId: 'v1', indicatorId: 'vwap', name: d.name, defaults: d.defaultConfig, params: { ...d.defaultConfig }, inputs: d.inputs, plots: d.plots });
    expect(labels()).toEqual(['Anchor']);
    const select = host.querySelector<HTMLSelectElement>('.tcw-modal-body select')!;
    expect([...select.options].map((o) => o.value)).toEqual(['session', 'week', 'month', 'all']);
    expect(select.value).toBe('session');
    change(select, 'all');
    expect(onApply).toHaveBeenLastCalledWith('v1', { anchor: 'all' });
  });

  it('names VWAP’s anchor and its choices in the widget’s language', () => {
    const d = descriptor('vwap');
    const target = { instanceId: 'v1', indicatorId: 'vwap', name: d.name, defaults: d.defaultConfig, params: { ...d.defaultConfig }, inputs: d.inputs, plots: d.plots };
    dialog.open(target);
    const choices = () => [...host.querySelectorAll<HTMLOptionElement>('.tcw-modal-body select option')].map((o) => o.textContent);
    expect(choices()).toEqual(['Session', 'Week', 'Month', 'All bars']);
    dialog.destroy();
    const ja = createTranslator(resolveMessages('ja', JA_MESSAGES));
    dialog = new WidgetIndicatorSettings(host, { onApply, onStyle, onLevels, onIntervals, onSaveDefault, onClose }, ja);
    dialog.open(target);
    expect(labels()).toEqual([JA_MESSAGES['indicatorInput.anchor']]);
    expect(choices()).toEqual(['session', 'week', 'month', 'all'].map((a) => JA_MESSAGES[`indicatorInput.anchor.${a}` as MessageKey]));
    expect(choices()).not.toContain('session');
  });

  it("shows a choice's own labels, and gives back its value", () => {
    dialog.open({
      instanceId: 't1', indicatorId: 'tdk-ma', name: 'TDK MA',
      defaults: { type: 'ema', anchor: 'week' }, params: { type: 'ema', anchor: 'week' },
      inputs: {
        type: { options: [{ value: 'ema', label: 'Trung bình mũ' }, { value: 'sma', label: 'Trung bình đơn' }, 'wma'] },
        // A label of the app's own over the widget's name for a value it knows.
        anchor: { options: [{ value: 'week', label: 'Tuần' }, 'month'] },
      },
    });
    const selects = [...host.querySelectorAll<HTMLSelectElement>('.tcw-modal-body select')];
    expect([...selects[0].options].map((o) => [o.value, o.textContent])).toEqual([['ema', 'Trung bình mũ'], ['sma', 'Trung bình đơn'], ['wma', 'wma']]);
    expect([...selects[1].options].map((o) => o.textContent)).toEqual(['Tuần', 'Month']);
    change(selects[0], 'sma');
    expect(onApply).toHaveBeenLastCalledWith('t1', { type: 'sma' });
  });
});

describe('WidgetIndicatorSettings style', () => {
  it('has a row per line: shown or not, its colours (up and down for two-tone ones), its dash', () => {
    dialog.open(macdTarget());
    tab('style');
    expect(labels()).toEqual(['MACD', 'Signal', 'Histogram', 'Line width', 'Level 1']);
    const histogram = host.querySelector<HTMLElement>('[data-plot="histogram"]')!;
    expect(histogram.querySelectorAll('input[type="color"]')).toHaveLength(2);
    expect(histogram.querySelector('select')).toBeNull(); // bars have no dash
    change(histogram.querySelectorAll<HTMLInputElement>('input[type="color"]')[1], '#aa0000');
    expect(onStyle).toHaveBeenLastCalledWith('m1', { colors: ['#4c8dff', '#ff9f43', '#2ecc71', '#aa0000'] });
    const shown = histogram.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    shown.checked = false;
    shown.dispatchEvent(new Event('change'));
    expect(onStyle).toHaveBeenLastCalledWith('m1', { plots: { histogram: { visible: false } } });
    change(host.querySelector<HTMLSelectElement>('[data-plot="signal"] select')!, 'dashed');
    expect(onStyle).toHaveBeenLastCalledWith('m1', { plots: { signal: { lineStyle: 'dashed' } } });
  });

  it('sets the line width', () => {
    dialog.open(macdTarget());
    tab('style');
    change(host.querySelector<HTMLSelectElement>('[data-role="line-width"]')!, '3');
    expect(onStyle).toHaveBeenLastCalledWith('m1', { lineWidths: [3] });
  });

  it('edits, adds and removes the levels under the lines', () => {
    dialog.open(rsiTarget());
    tab('style');
    expect(host.querySelector('.tcw-settings-section-title')?.textContent).toBe('Levels');
    const inputs = () => [...host.querySelectorAll<HTMLInputElement>('.tcw-indi-level input')];
    change(inputs()[1], '80');
    expect(onLevels).toHaveBeenLastCalledWith('r1', [30, 80]);
    host.querySelector<HTMLButtonElement>('.tcw-indi-add')!.click();
    expect(onLevels).toHaveBeenLastCalledWith('r1', [30, 80, 90]);
    expect(document.activeElement).toBe(inputs()[2]);
    host.querySelector<HTMLButtonElement>('.tcw-indi-remove')!.click();
    expect(onLevels).toHaveBeenLastCalledWith('r1', [80, 90]);
    expect(document.activeElement).toBe(host.querySelector('.tcw-indi-remove'));
  });

  it('moves an overlay to the left price scale, and offers no scale to a pane indicator', () => {
    const onScale = vi.fn();
    dialog.destroy();
    dialog = new WidgetIndicatorSettings(host, { onApply, onStyle, onLevels, onScale, onClose });
    const d = descriptor('ema');
    dialog.open({
      instanceId: 'e1', indicatorId: 'ema', name: d.name, defaults: d.defaultConfig, params: { ...d.defaultConfig },
      inputs: d.inputs, plots: d.plots, colors: ['#4c8dff'], lineWidth: 1.5, scale: 'right',
    });
    tab('style');
    expect(labels()).toContain('Price scale');
    change(host.querySelector<HTMLSelectElement>('[data-role="scale"]')!, 'left');
    expect(onScale).toHaveBeenCalledWith('e1', 'left');
    dialog.open(macdTarget());
    tab('style');
    expect(labels()).not.toContain('Price scale');
  });
});

describe('WidgetIndicatorSettings marks', () => {
  const fractalsTarget = (): IndicatorSettingsTarget => {
    const d = descriptor('fractals');
    return {
      instanceId: 'f1', indicatorId: 'fractals', name: d.name, defaults: d.defaultConfig, params: { ...d.defaultConfig },
      inputs: d.inputs, plots: d.plots, colors: ['#2ecc71', '#e74c3c'], lineWidth: 1.5,
    };
  };

  it('offers a dash for the line through joined dots, and none for dots alone', () => {
    dialog.open({
      instanceId: 'd1', indicatorId: 'dots', name: 'Dots', defaults: {}, params: {},
      plots: [{ key: 'joined', title: 'Joined', color: 0, kind: 'dots', join: true }, { key: 'alone', title: 'Alone', color: 1, kind: 'dots' }],
      colors: ['#4c8dff', '#ff9f43'], lineWidth: 1.5, levels: [], defaultLevels: [],
    });
    tab('style');
    const dash = host.querySelector<HTMLSelectElement>('[data-plot="joined"] select')!;
    expect(host.querySelector('[data-plot="alone"] select')).toBeNull();
    change(dash, 'dashed');
    expect(onStyle).toHaveBeenLastCalledWith('d1', { plots: { joined: { lineStyle: 'dashed' } } });
  });

  it('picks each mark’s shape and size, and offers marks no dash or line width', () => {
    dialog.open(fractalsTarget());
    tab('style');
    expect(labels()).toEqual(['Up', 'Down']);
    const up = host.querySelector<HTMLElement>('[data-plot="up"]')!;
    const shape = up.querySelector<HTMLSelectElement>('[data-role="mark-shape"]')!;
    const size = up.querySelector<HTMLSelectElement>('[data-role="mark-size"]')!;
    expect(shape.value).toBe('triangleUp');
    expect(size.value).toBe('auto');
    change(shape, 'diamond');
    expect(onStyle).toHaveBeenLastCalledWith('f1', { plots: { up: { shape: 'diamond' } } });
    change(size, '16');
    expect(onStyle).toHaveBeenLastCalledWith('f1', { plots: { up: { size: 16 } } });
    change(size, 'auto');
    expect(onStyle).toHaveBeenLastCalledWith('f1', { plots: { up: { size: 'auto' } } });
    expect(host.querySelector('[data-role="line-width"]')).toBeNull();
  });

  it('offers no size for a label with words, which is as large as they are', () => {
    const target = fractalsTarget();
    dialog.open({ ...target, plots: target.plots!.map((plot) => ({ ...plot, text: 'Turn' })) });
    tab('style');
    const up = host.querySelector<HTMLElement>('[data-plot="up"]')!;
    const shape = up.querySelector<HTMLSelectElement>('[data-role="mark-shape"]')!;
    const size = () => up.querySelector<HTMLSelectElement>('[data-role="mark-size"]')!.disabled;
    expect(size()).toBe(false);
    change(shape, 'labelUp');
    expect(size()).toBe(true);
    change(shape, 'cross');
    expect(size()).toBe(false);
  });

  it('names a plot’s own shape by the character it draws in its place', () => {
    const target = fractalsTarget();
    dialog.open({ ...target, plots: target.plots!.map((plot) => (plot.key === 'up' ? { ...plot, char: 'Buy', text: 'Turn', shape: 'labelUp' as const } : plot)) });
    tab('style');
    const options = (key: string) => [...host.querySelectorAll<HTMLOptionElement>(`[data-plot="${key}"] [data-role="mark-shape"] option`)];
    const up = host.querySelector<HTMLElement>('[data-plot="up"]')!;
    const shape = up.querySelector<HTMLSelectElement>('[data-role="mark-shape"]')!;
    const size = up.querySelector<HTMLSelectElement>('[data-role="mark-size"]')!;
    // The first of its characters, where the other plot has its shape's name.
    expect(options('up').find((o) => o.value === 'labelUp')!.textContent).toBe('B');
    expect(options('down').find((o) => o.value === 'triangleDown')!.textContent).toBe('Triangle down');
    expect(options('up').length).toBe(options('down').length);
    expect(shape.value).toBe('labelUp');
    // A character is as high as its size, also where the shape under it is a label with words.
    expect(size.disabled).toBe(false);
    change(shape, 'labelDown');
    expect(onStyle).toHaveBeenLastCalledWith('f1', { plots: { up: { shape: 'labelDown' } } });
    expect(size.disabled).toBe(true);
    change(shape, 'labelUp');
    expect(onStyle).toHaveBeenLastCalledWith('f1', { plots: { up: { shape: 'labelUp' } } });
    expect(size.disabled).toBe(false);
  });

  it('puts a mark back as its indicator draws it on Cancel', () => {
    dialog.open(fractalsTarget());
    tab('style');
    change(host.querySelector<HTMLSelectElement>('[data-plot="down"] [data-role="mark-shape"]')!, 'square');
    change(host.querySelector<HTMLSelectElement>('[data-plot="down"] [data-role="mark-size"]')!, '20');
    onStyle.mockClear();
    footer('cancel').click();
    expect(onStyle).toHaveBeenCalledWith('f1', expect.objectContaining({
      plots: { down: { visible: true, lineStyle: 'solid', shape: 'triangleDown', size: 'auto' } },
    }));
  });
});

describe('WidgetIndicatorSettings visibility', () => {
  const unit = (name: string) => host.querySelector<HTMLElement>(`[data-unit="${name}"]`)!;
  const box = (name: string) => unit(name).querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  const range = (name: string) => [...unit(name).querySelectorAll<HTMLInputElement>('input[type="number"]')];
  const tick = (name: string, on: boolean) => {
    box(name).checked = on;
    box(name).dispatchEvent(new Event('change'));
  };

  it('ticks every interval it shows on, with the range of each', () => {
    dialog.open({ ...macdTarget(), intervals: { minutes: false, hours: [1, 4] } });
    tab('visibility');
    expect([...host.querySelectorAll<HTMLElement>('[data-unit]')].map((u) => u.dataset.unit))
      .toEqual(['ticks', 'seconds', 'minutes', 'hours', 'days', 'weeks', 'months']);
    expect(box('minutes').checked).toBe(false);
    expect(range('minutes').every((i) => i.disabled)).toBe(true);
    expect(range('hours').map((i) => i.value)).toEqual(['1', '4']);
    expect(range('days').map((i) => i.value)).toEqual(['1', '366']);
    expect(range('ticks')).toHaveLength(0);
  });

  it('keeps it off a unit, to a range, and on all of them again', () => {
    dialog.open(macdTarget());
    tab('visibility');
    tick('seconds', false);
    expect(onIntervals).toHaveBeenLastCalledWith('m1', { seconds: false });
    change(range('days')[1], '7');
    expect(onIntervals).toHaveBeenLastCalledWith('m1', { seconds: false, days: [1, 7] });
    tick('seconds', true);
    change(range('days')[1], '366');
    expect(onIntervals).toHaveBeenLastCalledWith('m1', null);
  });
});

describe('WidgetIndicatorSettings Cancel, Ok and the defaults', () => {
  it('undoes every change on Cancel, and closes', () => {
    dialog.open({ ...macdTarget(), intervals: { weeks: false } });
    change(host.querySelector<HTMLInputElement>('input[type="number"]')!, '8');
    tab('style');
    change(host.querySelectorAll<HTMLInputElement>('input[type="color"]')[0], '#000000');
    change(host.querySelector<HTMLSelectElement>('[data-role="line-width"]')!, '3');
    tab('visibility');
    host.querySelector<HTMLInputElement>('[data-unit="days"] input[type="checkbox"]')!.click();
    for (const fn of [onApply, onStyle, onIntervals]) fn.mockClear();
    footer('cancel').click();
    expect(onApply).toHaveBeenCalledWith('m1', { fast: 12, slow: 26, signal: 9, source: 'close' });
    expect(onStyle).toHaveBeenCalledWith('m1', { colors: ['#4c8dff', '#ff9f43', '#2ecc71', '#e74c3c'], lineWidths: [1.5] });
    expect(onIntervals).toHaveBeenCalledWith('m1', { weeks: false });
    expect(dialog.isOpen()).toBe(false);
  });

  it('shows a line declared dashed as dashed, and puts it back dashed on Cancel and Reset', () => {
    const d = descriptor('chandelier');
    const target: IndicatorSettingsTarget = {
      instanceId: 'c1', indicatorId: 'chandelier', name: d.name, defaults: d.defaultConfig, params: { ...d.defaultConfig },
      inputs: d.inputs, plots: d.plots, colors: ['#1fa874', '#e8505b'], lineWidth: 1.5, levels: [], defaultLevels: [],
    };
    dialog.open(target);
    tab('style');
    const dash = host.querySelector<HTMLSelectElement>('[data-plot="long"] select')!;
    expect(dash.value).toBe('dashed');
    change(dash, 'solid');
    footer('cancel').click();
    expect(onStyle).toHaveBeenLastCalledWith('c1', { plots: { long: { visible: true, lineStyle: 'dashed' } } });

    dialog.open({ ...target, plotStyles: { short: { lineStyle: 'dotted' } } });
    footer('defaults').click();
    menuItem('Reset settings').click();
    expect(onStyle).toHaveBeenLastCalledWith('c1', { plots: { short: { visible: true, lineStyle: 'dashed' } } });
  });

  it('undoes nothing that was not changed', () => {
    dialog.open(macdTarget());
    footer('cancel').click();
    expect(onApply).not.toHaveBeenCalled();
    expect(onStyle).not.toHaveBeenCalled();
    expect(onLevels).not.toHaveBeenCalled();
    expect(onIntervals).not.toHaveBeenCalled();
  });

  it('keeps the changes on Ok, a value still being typed included', () => {
    dialog.open(macdTarget());
    const fast = host.querySelector<HTMLInputElement>('input[type="number"]')!;
    fast.focus();
    fast.value = '8';
    footer('ok').click();
    expect(onApply).toHaveBeenLastCalledWith('m1', { fast: 8 });
    expect(dialog.isOpen()).toBe(false);
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it('resets the inputs, lines, levels and intervals from the Defaults menu', () => {
    dialog.open({ ...rsiTarget(), params: { period: 21, source: 'close' }, levels: [20, 80], intervals: { days: false } });
    footer('defaults').click();
    menuItem('Reset settings').click();
    expect(onApply).toHaveBeenLastCalledWith('r1', { period: 14, source: 'close' });
    expect(onLevels).toHaveBeenLastCalledWith('r1', null);
    expect(onIntervals).toHaveBeenLastCalledWith('r1', null);
    expect(host.querySelector<HTMLInputElement>('input[type="number"]')!.value).toBe('14');
  });

  it('saves what was chosen as the default for new ones of its kind', () => {
    dialog.open({ ...rsiTarget(), params: { period: 21, source: 'close' }, plotStyles: { value: { lineStyle: 'dotted' } } });
    footer('defaults').click();
    menuItem('Save as default').click();
    // The source and the width are the indicator's own: nothing to keep of them.
    expect(onSaveDefault).toHaveBeenCalledWith('rsi', {
      params: { period: 21 },
      style: { colors: ['#7e57c2'], plots: { value: { lineStyle: 'dotted' } } },
    });
  });

  it('leaves out the colours the chart gave, and a line of another indicator', () => {
    const palette = [...TC_SERIES_COLORS.slice(2), ...TC_SERIES_COLORS.slice(0, 2)];
    dialog.open({ ...rsiTarget(), params: { period: 14, source: 'ind:e1:value' }, colors: palette, lineWidth: 2 });
    footer('defaults').click();
    menuItem('Save as default').click();
    const saved = onSaveDefault.mock.calls[0][1];
    expect(saved.params).toEqual({});
    expect(saved.style.lineWidths).toEqual([2]);
  });

  it('leaves the colours the theme gave to the theme, but keeps ones picked over them', () => {
    dialog.open({ ...rsiTarget(), colors: ['#111111'], colorsFromTheme: true, lineWidth: 2 });
    footer('defaults').click();
    menuItem('Save as default').click();
    expect(onSaveDefault.mock.calls[0][1].style).toEqual({ lineWidths: [2] });

    dialog.open({ ...rsiTarget(), colors: ['#222222'], colorsFromTheme: false });
    footer('defaults').click();
    menuItem('Save as default').click();
    expect(onSaveDefault.mock.calls[1][1].style.colors).toEqual(['#222222']);
  });

  it('puts the levels back on the indicator’s own defaults when it had no levels of its own', () => {
    dialog.open(rsiTarget());
    tab('style');
    change(host.querySelector<HTMLInputElement>('.tcw-indi-level input')!, '25');
    footer('cancel').click();
    expect(onLevels).toHaveBeenLastCalledWith('r1', null);
    dialog.open({ ...rsiTarget(), ownLevels: true });
    tab('style');
    change(host.querySelector<HTMLInputElement>('.tcw-indi-level input')!, '25');
    footer('cancel').click();
    expect(onLevels).toHaveBeenLastCalledWith('r1', [30, 70]);
  });

  it('ignores a level still being typed when Escape cancels', () => {
    dialog.open(rsiTarget());
    tab('style');
    const level = host.querySelector<HTMLInputElement>('.tcw-indi-level input')!;
    level.focus();
    level.value = '55';
    level.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    level.dispatchEvent(new Event('change')); // its blur, on the way out
    expect(onLevels).not.toHaveBeenCalled();
  });
});

describe('WidgetIndicatorSettings keyboard and screen readers', () => {
  const key = (el: Element, k: string, init: KeyboardEventInit = {}) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));

  it('names the dialog by its title and starts on the first input', () => {
    dialog.open(macdTarget());
    const modal = host.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(document.getElementById(modal.getAttribute('aria-labelledby')!)!.textContent).toBe('MACD settings');
    expect(document.activeElement).toBe(host.querySelector('.tcw-modal-body input'));
  });

  it('moves between tabs with the arrow keys, keeping focus on the tabs', () => {
    dialog.open(macdTarget());
    tabs()[0].focus();
    key(tabs()[0], 'ArrowRight');
    expect(document.activeElement).toBe(tabs()[1]);
    expect(tabs().map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
    expect(host.querySelector('[role="tabpanel"]')!.getAttribute('aria-labelledby')).toBe(tabs()[1].id);
    key(tabs()[1], 'End');
    expect(document.activeElement).toBe(tabs()[2]);
    const first = tabs()[0];
    first.click();
    expect(tabs()[0]).toBe(first); // marked in place, not rebuilt
  });

  it('cancels on Escape, a value still being typed included, and gives focus back', () => {
    const opener = document.createElement('button');
    host.appendChild(opener);
    opener.focus();
    dialog.open(macdTarget());
    const fast = host.querySelector<HTMLInputElement>('.tcw-modal-body input')!;
    fast.focus();
    fast.value = '8';
    key(fast, 'Escape');
    expect(onApply).not.toHaveBeenCalled();
    expect(dialog.isOpen()).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
});

describe('lineSourcesFor', () => {
  const active = (id: string, instanceId: string, params: Record<string, unknown> = {}) => {
    const d = descriptor(id);
    return { instanceId, id, params: { ...d.defaultConfig, ...params }, descriptor: d, visible: true };
  };

  const en = createTranslator(resolveMessages('en', undefined));

  it('offers every drawn line of the other indicators', () => {
    const list = lineSourcesFor('s1', [active('sma', 's1'), active('macd', 'm1')], en);
    expect(list.map((l) => l.label)).toEqual(['MACD 12 26 9: Histogram', 'MACD 12 26 9: MACD', 'MACD 12 26 9: Signal']);
    expect(list[1].value).toBe('ind:m1:macd');
  });

  it('leaves out itself and whatever already reads from it', () => {
    const list = lineSourcesFor('r1', [
      active('rsi', 'r1'),
      active('sma', 's1', { source: 'ind:r1:value' }),
      active('ema', 'e1', { source: 'ind:s1:value' }),
      active('obv', 'o1'),
    ], en);
    expect(list.map((l) => l.value)).toEqual(['ind:o1:value']);
  });

  it('offers no marks, but keeps one the indicator already reads (Fractals were a line before)', () => {
    const fractals = active('fractals', 'f1');
    expect(lineSourcesFor('s1', [active('sma', 's1'), fractals], en)).toEqual([]);
    const reading = lineSourcesFor('s1', [active('sma', 's1', { source: 'ind:f1:up' }), fractals], en);
    expect(reading).toEqual([{ value: 'ind:f1:up', label: 'Fractals 2: Up' }]);
  });

  it('names indicators apart as the legend does: VWAPs of different anchors', () => {
    const vwaps = [active('vwap', 'v1', { anchor: 'week' }), active('vwap', 'v2'), active('vwap', 'v3', { anchor: 'all' })];
    expect(lineSourcesFor('s1', [active('sma', 's1'), ...vwaps], en).map((l) => l.label))
      .toEqual(['VWAP Week: VWAP', 'VWAP: VWAP', 'VWAP All bars: VWAP']);
    const ja = createTranslator(resolveMessages('ja', JA_MESSAGES));
    expect(lineSourcesFor('s1', [active('sma', 's1'), ...vwaps], ja)[0].label).toBe(`VWAP ${JA_MESSAGES['indicatorInput.anchor.week']}: VWAP`);
  });
});
