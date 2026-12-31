// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';
import { ChartWidget } from '../ChartWidget.js';

const MINUTE = 60_000;
const bar = (i: number): OHLCBar => ({ time: i * MINUTE, open: 100, high: 101, low: 99, close: 100.5, volume: 1 });

let host: HTMLDivElement;
let widget: ChartWidget;
let plotWidth: number;

beforeEach(() => {
  localStorage.clear();
  installChartStubs();
  // The chart's box in the widget: jsdom has no layout.
  plotWidth = 800;
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => plotWidth);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => (plotWidth > 0 ? 400 : 0));
  host = sizedHost();
  widget = new ChartWidget(host, { symbol: 'ETH', watchlist: false, timeframe: '1m' });
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const button = () => host.querySelector<HTMLElement>('.tcw-to-latest')!;
const shown = () => !button().hidden && getComputedStyle(button()).display !== 'none';

describe('the way back to the newest bar', () => {
  it('is there while the newest bar is off the plot, and goes once it is back', () => {
    expect(shown()).toBe(false); // no bars yet
    const chart = widget.getChart();
    widget.setData(Array.from({ length: 1000 }, (_, i) => bar(i)));
    expect(shown()).toBe(false);
    chart.scrollBars(-300);
    expect(shown()).toBe(true);
    const glide = vi.spyOn(chart, 'scrollToEnd');
    button().querySelector('button')!.click();
    expect(glide).toHaveBeenCalledWith({ animate: true });
    chart.scrollToEnd();
    expect(shown()).toBe(false);
  });

  it('is not there on a chart with no size yet', () => {
    widget.destroy();
    plotWidth = 0;
    widget = new ChartWidget(host, { symbol: 'ETH', watchlist: false, timeframe: '1m' });
    widget.setData(Array.from({ length: 1000 }, (_, i) => bar(i)));
    expect(shown()).toBe(false);
  });

  it('goes with the navigation’s scroll buttons switched off', () => {
    widget.setData(Array.from({ length: 1000 }, (_, i) => bar(i)));
    widget.getChart().scrollBars(-300);
    widget.setFeatures({ 'navigation.scroll': false });
    expect(shown()).toBe(false);
    widget.setFeatures({ 'navigation.scroll': true });
    expect(shown()).toBe(true);
    widget.setFeatures({ navigation: false });
    expect(shown()).toBe(false);
  });
});

describe('the price scale for the price only', () => {
  it('is a setting that goes to the chart', () => {
    expect(widget.getSettings().scalePriceOnly).toBe(false);
    widget.setSettings({ scalePriceOnly: true });
    expect(widget.getChart().isScalePriceOnly()).toBe(true);
    expect(widget.getSettings().scalePriceOnly).toBe(true);
  });

  it('starts as the chart’s own option says', () => {
    const other = new ChartWidget(sizedHost(), { symbol: 'ETH', watchlist: false, chartOptions: { scalePriceOnly: true } });
    expect(other.getSettings().scalePriceOnly).toBe(true);
    other.destroy();
  });
});
