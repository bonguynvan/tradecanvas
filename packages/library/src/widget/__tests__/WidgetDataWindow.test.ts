// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { WidgetDataWindow } from '../WidgetDataWindow.js';
import { EN_MESSAGES } from '../locales/en.js';

const EMPTY = { ohlc: null, change: 0, changePct: 0, indicators: [] };

/** A screen whose pointer is coarse (a finger) or fine (a mouse). */
function pointer(coarse: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: coarse && query.includes('coarse'), media: query }));
}

function emptyHint(): string | null | undefined {
  const host = document.createElement('div');
  const panel = new WidgetDataWindow(host, { formatPrice: String });
  panel.openPanel();
  panel.render(EMPTY);
  return host.querySelector('.tcw-datawin-empty')?.textContent;
}

afterEach(() => vi.unstubAllGlobals());

describe('WidgetDataWindow — the hint with no bar under the pointer', () => {
  it('asks to hover the chart with a mouse', () => {
    pointer(false);
    expect(emptyHint()).toBe(EN_MESSAGES['dataWindow.hover']);
  });

  it('asks to touch the chart on a touch screen', () => {
    pointer(true);
    expect(emptyHint()).toBe('Touch the chart');
  });
});

describe('WidgetDataWindow — the volume', () => {
  const volumeText = (callbacks: Partial<ConstructorParameters<typeof WidgetDataWindow>[1]>): string => {
    const host = document.createElement('div');
    const panel = new WidgetDataWindow(host, { formatPrice: String, ...callbacks });
    panel.openPanel();
    panel.render({ ...EMPTY, ohlc: { open: 1, high: 2, low: 1, close: 2, volume: 24_580 } });
    return host.textContent ?? '';
  };

  it('is written by formatVolume when the widget gives one', () => {
    expect(volumeText({ formatVolume: (v) => `${v / 1e4}만` })).toContain('2.458만');
  });

  it('is shortened to K, M and B without one', () => {
    expect(volumeText({})).toContain('24.58K');
  });
});

describe('WidgetDataWindow, as the pointer goes from bar to bar', () => {
  const bar = (close: number) => ({ open: 1, high: 2, low: 1, close, volume: 100 });
  const rsi = (value: number) => ({ name: 'RSI 14', values: [{ key: 'rsi', value }] });
  const open = () => {
    const host = document.createElement('div');
    const panel = new WidgetDataWindow(host, { formatPrice: String });
    panel.openPanel();
    return { host, panel };
  };
  const values = (host: HTMLElement) => [...host.querySelectorAll('.tcw-datawin-value')];
  const texts = (host: HTMLElement) => values(host).map((v) => v.textContent);

  it('keeps its rows and writes the figures that changed, where it built every row again', () => {
    const { host, panel } = open();
    panel.render({ ohlc: bar(2), change: 1, changePct: 100, indicators: [rsi(55)] });
    const before = values(host);
    panel.render({ ohlc: bar(1.5), change: -0.5, changePct: -25, indicators: [rsi(40)] });
    const after = values(host);
    expect(after).toHaveLength(before.length);
    after.forEach((el, i) => expect(el).toBe(before[i]));
    expect(texts(host)).toEqual(['1', '2', '1', '1.5', '-0.5 (-25.00%)', '100', '40.0000']);
    // The change's colour follows its sign.
    expect(after[4].className).toBe('tcw-datawin-value tcw-down');
    panel.render({ ohlc: bar(1), change: 0, changePct: 0, indicators: [rsi(40)] });
    expect(values(host)[4].className).toBe('tcw-datawin-value');
  });

  it('builds its rows again when what it lists changes: an indicator added, renamed or gone', () => {
    const { host, panel } = open();
    panel.render({ ohlc: bar(2), change: 0, changePct: 0, indicators: [rsi(55)] });
    panel.render({ ohlc: bar(2), change: 0, changePct: 0, indicators: [rsi(55), { name: 'EMA 20', values: [{ key: 'ema', value: 1.25 }] }] });
    expect([...host.querySelectorAll('.tcw-datawin-sub')].map((h) => h.textContent)).toEqual(['RSI 14', 'EMA 20']);
    expect(texts(host).slice(-2)).toEqual(['55.0000', '1.2500']);
    panel.render({ ohlc: bar(2), change: 0, changePct: 0, indicators: [{ name: 'RSI 21', values: [{ key: 'rsi', value: 50 }] }] });
    expect([...host.querySelectorAll('.tcw-datawin-sub')].map((h) => h.textContent)).toEqual(['RSI 21']);
    panel.render({ ohlc: bar(2), change: 0, changePct: 0, indicators: [] });
    expect(host.querySelectorAll('.tcw-datawin-sub')).toHaveLength(0);
    expect(values(host)).toHaveLength(6);
  });

  it('goes to its hint and back', () => {
    pointer(false);
    const { host, panel } = open();
    panel.render({ ohlc: bar(2), change: 0, changePct: 0, indicators: [] });
    panel.render(EMPTY);
    expect(host.querySelector('.tcw-datawin-empty')?.textContent).toBe(EN_MESSAGES['dataWindow.hover']);
    expect(values(host)).toHaveLength(0);
    panel.render(EMPTY);
    expect(host.querySelectorAll('.tcw-datawin-empty')).toHaveLength(1);
    panel.render({ ohlc: bar(3), change: 0, changePct: 0, indicators: [] });
    expect(host.querySelector('.tcw-datawin-empty')).toBeNull();
    expect(texts(host)[3]).toBe('3');
  });
});
