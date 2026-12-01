// @vitest-environment jsdom
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import type { IndicatorPlugin, OHLCBar } from '@tradecanvas/commons';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';
import { defineIndicator } from '../../index.js';
import { ChartWidget } from '../ChartWidget.js';
import { preloadDialogs } from '../widgetDialogs.js';

const BARS: OHLCBar[] = Array.from({ length: 60 }, (_, i) => ({ time: i * 60_000, open: 100, high: 101, low: 99, close: 100 + i, volume: 5 }));

/** A version of the indicator 'mine', with its inputs. */
const version = (name: string, inputs: Record<string, number>): IndicatorPlugin => defineIndicator({
  id: 'mine', name, shortName: name, overlay: true,
  inputs: Object.fromEntries(Object.entries(inputs).map(([key, value]) => [key, { default: value }])),
  calculate: ({ bars }) => ({ value: bars.close }),
}) as IndicatorPlugin;

let host: HTMLDivElement;
let widget: ChartWidget;

beforeAll(preloadDialogs);

beforeEach(() => {
  localStorage.clear();
  installChartStubs();
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1000);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  host = sizedHost(1000, 600);
  widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
  widget.setData(BARS);
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const inner = () => widget as unknown as {
  openIndicatorSettings(id: string): void;
  indicatorSettings: { isOpen(): boolean } | null;
  state: { activeIndicators: Map<string, { label: string }> };
};
const field = () => document.querySelector<HTMLInputElement>('.tcw-modal-body input[type="number"]')!;

describe('ChartWidget: an indicator replaced by another plugin', () => {
  it('names it as the new plugin does', () => {
    const chart = widget.getChart();
    chart.registerIndicator(version('First', { length: 9 }));
    const id = chart.addIndicator('mine')!;
    expect(inner().state.activeIndicators.get(id)!.label).toContain('First');
    chart.replaceIndicator(version('Second', { length: 9 }));
    expect(inner().state.activeIndicators.get(id)!.label).toContain('Second');
  });

  it('closes its settings, whose inputs were the old plugin’s, and applies nothing still typed in them', () => {
    const chart = widget.getChart();
    chart.registerIndicator(version('First', { length: 9 }));
    const id = chart.addIndicator('mine')!;
    inner().openIndicatorSettings(id);
    expect(inner().indicatorSettings!.isOpen()).toBe(true);
    field().focus();
    field().value = '77';
    chart.replaceIndicator(version('Second', { period: 5 }));
    expect(inner().indicatorSettings!.isOpen()).toBe(false);
    expect(chart.getActiveIndicators()[0].params).toEqual({ period: 5 });
  });

  it('leaves another indicator’s settings open', () => {
    const chart = widget.getChart();
    chart.registerIndicator(version('First', { length: 9 }));
    chart.addIndicator('mine');
    const rsi = chart.addIndicator('rsi')!;
    inner().openIndicatorSettings(rsi);
    chart.replaceIndicator(version('Second', { period: 5 }));
    expect(inner().indicatorSettings!.isOpen()).toBe(true);
  });
});
