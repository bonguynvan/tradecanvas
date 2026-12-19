// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { DataAdapter, OHLCBar } from '@tradecanvas/commons';
import type { CompareRenderer } from '@tradecanvas/core';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';
import { ChartWidget } from '../ChartWidget.js';

const MINUTE = 60_000;
const BARS = 60;
const series = (start: number, step: number): OHLCBar[] => Array.from({ length: BARS }, (_, i) => {
  const close = start + i * step;
  return { time: i * MINUTE, open: close, high: close + 1, low: close - 1, close, volume: 10 };
});
/** The chart's symbol, and one compared with it whose price has more than one decimal to show. */
const ETH = series(3_000, 5);
const SOL = series(1_400.44, 0.5);

const feed: DataAdapter = {
  name: 'fake',
  connect: () => {},
  disconnect: () => {},
  getConnectionState: () => 'connected',
  fetchHistory: async (symbol: string) => (symbol === 'SOL' ? SOL : ETH),
  on: () => {},
  off: () => {},
  dispose: () => {},
};

let host: HTMLDivElement;
let widget: ChartWidget;

const renderer = () => (widget.getChart() as unknown as { compareRenderer: CompareRenderer }).compareRenderer;
const row = (id: string) => host.querySelector<HTMLElement>(`.tcw-ind-legend-row[data-instance="${id}"]`);
const rowOf = (label: string) => [...host.querySelectorAll<HTMLElement>('.tcw-ind-legend-row')]
  .find((r) => r.querySelector('.tcw-ind-legend-name')?.textContent === label) ?? null;
const item = (id: string) => host.querySelector<HTMLButtonElement>(`.tcw-context-item[data-id="${id}"]`);
const symbolIndicators = () => widget.getChart().getActiveIndicators().filter((i) => i.params.symbol === 'SOL');

beforeEach(async () => {
  localStorage.clear();
  installChartStubs();
  host = sizedHost();
  widget = new ChartWidget(host, { symbol: 'ETH', watchlist: false, timeframe: '1m', adapter: feed });
  await vi.waitFor(() => expect(widget.getChart().getData()).toHaveLength(BARS));
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a compare line’s settings in the legend', () => {
  it('opens a menu of how it is shown and its colour, and draws the line in the colour picked', async () => {
    await widget.addCompareSymbol('SOL');
    await vi.waitFor(() => expect(row('cmp_SOL')).not.toBeNull());
    const settings = row('cmp_SOL')!.querySelector<HTMLButtonElement>('[data-act="settings"]')!;
    expect(settings.getAttribute('aria-haspopup')).toBe('menu');
    settings.click();
    expect(item('showAs')).not.toBeNull();
    item('colour')!.click();
    const teal = item('color:#1398a8')!;
    expect(teal.getAttribute('aria-checked')).toBe('false');
    expect(item('color:#b552c9')!.getAttribute('aria-checked')).toBe('true');
    teal.click();
    expect(renderer().getSymbols()[0].color).toBe('#1398a8');
    await vi.waitFor(() => {
      const swatch = row('cmp_SOL')!.querySelector<HTMLElement>('.tcw-ind-legend-swatch')!;
      expect(swatch.style.backgroundColor).toBe('rgb(19, 152, 168)');
    });
  });

  it('shows the symbol another way: the line goes once its indicator is on', async () => {
    await widget.addCompareSymbol('SOL');
    await vi.waitFor(() => expect(row('cmp_SOL')).not.toBeNull());
    row('cmp_SOL')!.querySelector<HTMLButtonElement>('[data-act="settings"]')!.click();
    item('showAs')!.click();
    expect(item('way:percent')!.getAttribute('aria-checked')).toBe('true');
    item('way:scale')!.click();
    await vi.waitFor(() => expect(symbolIndicators().map((i) => i.id)).toEqual(['compareSymbol']));
    expect(renderer().getSymbols()).toHaveLength(0);
  });
});

describe('a compare shown another way while its bars come', () => {
  const comparing = () => (widget as unknown as {
    comparing: { changeCompareWay(id: string, way: string): Promise<void>; handleRemoveCompare(id: string): void };
  }).comparing;

  it('is changed once when the way is picked twice', async () => {
    await widget.addCompareSymbol('SOL');
    await Promise.all([comparing().changeCompareWay('cmp_SOL', 'scale'), comparing().changeCompareWay('cmp_SOL', 'scale')]);
    expect(symbolIndicators().map((i) => i.id)).toEqual(['compareSymbol']);
    expect(renderer().getSymbols()).toHaveLength(0);
  });

  it('gives way to the same symbol shown that way already, rather than adding a second', async () => {
    await widget.addCompareSymbol('SOL');
    await widget.addCompareSymbol('SOL', 'scale');
    await comparing().changeCompareWay('cmp_SOL', 'scale');
    expect(symbolIndicators().map((i) => i.id)).toEqual(['compareSymbol']);
    expect(renderer().getSymbols()).toHaveLength(0);
  });

  it('is not brought back when it was taken off meanwhile', async () => {
    await widget.addCompareSymbol('SOL');
    const change = comparing().changeCompareWay('cmp_SOL', 'pane');
    comparing().handleRemoveCompare('cmp_SOL');
    await change;
    expect(symbolIndicators()).toHaveLength(0);
    expect(renderer().getSymbols()).toHaveLength(0);
  });
});

describe('a compare that is an indicator, in the legend', () => {
  it('is named by its ticker alone, its price with the decimals of a compare in percent', async () => {
    await widget.addCompareSymbol('SOL', 'scale');
    await vi.waitFor(() => expect(rowOf('SOL')).not.toBeNull());
    const values = rowOf('SOL')!.querySelector('.tcw-ind-legend-values')!.textContent;
    expect(values).toContain('1,429.94');
  });

  it('names a spread and a ratio by what they take from what, and a correlation as the dialog does', async () => {
    await widget.addCompareSymbol('SOL', 'spread');
    await widget.addCompareSymbol('SOL', 'ratio');
    await widget.addCompareSymbol('SOL', 'correlationLog');
    await vi.waitFor(() => expect(rowOf('ETH − SOL')).not.toBeNull());
    expect(rowOf('ETH / SOL')).not.toBeNull();
    expect(rowOf('Correlation of returns SOL 20')).not.toBeNull();
  });

  it('offers the other ways in its more menu, and shows it as a line in percent', async () => {
    await widget.addCompareSymbol('SOL', 'pane');
    await vi.waitFor(() => expect(rowOf('SOL')).not.toBeNull());
    rowOf('SOL')!.querySelector<HTMLButtonElement>('[data-act="more"]')!.click();
    item('showAs')!.click();
    expect(item('way:pane')!.getAttribute('aria-checked')).toBe('true');
    item('way:percent')!.click();
    await vi.waitFor(() => expect(renderer().getSymbols().map((s) => s.id)).toEqual(['cmp_SOL']));
    expect(symbolIndicators()).toHaveLength(0);
  });
});

describe('where compare lines go, as a setting', () => {
  it('is kept with the settings and given to the chart', () => {
    widget.chartSettings.changeSettings({ compareScale: 'left' });
    expect(widget.getChart().getCompareScale()).toBe('left');
    expect(widget.chartSettings.settingsState.compareScale).toBe('left');
  });
});
