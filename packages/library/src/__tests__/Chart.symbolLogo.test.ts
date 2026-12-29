// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { ChartLegend, type CellImage } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const bars: OHLCBar[] = Array.from({ length: 50 }, (_, i) => ({
  time: Date.UTC(2026, 0, 1) + i * HOUR, open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i, volume: 1000,
}));
const NQ = 'https://cdn.example/nq.svg';
const ES = 'https://cdn.example/es.svg';

/** A stand-in for the browser's Image: it comes when told to. */
class FakeImage {
  static made: FakeImage[] = [];
  src = '';
  naturalWidth = 0;
  naturalHeight = 0;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    FakeImage.made.push(this);
  }
  come(): void {
    this.naturalWidth = 64;
    this.naturalHeight = 64;
    this.onload?.();
  }
}

let host: HTMLDivElement;
let chart: Chart;
/** The logo the legend was last given. */
let shown: CellImage | null;

const asked = () => FakeImage.made.map((image) => image.src);
/** The picture asked for at `src` comes. */
const come = (src: string) => FakeImage.made.find((image) => image.src === src)!.come();

beforeEach(() => {
  vi.useFakeTimers();
  installChartStubs();
  FakeImage.made = [];
  vi.stubGlobal('Image', FakeImage);
  shown = null;
  vi.spyOn(ChartLegend.prototype, 'setLogo').mockImplementation((logo) => { shown = logo; });
  host = sizedHost(800, 600);
  chart = new Chart(host, {});
  chart.setData(bars);
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Chart: the symbol’s logo in the legend', () => {
  it('shows the one the symbol’s details give, once it has come', () => {
    chart.setSymbolInfo({ symbol: 'NQ', logo: NQ });
    expect(asked()).toEqual([NQ]);
    expect(shown).toBeNull();
    come(NQ);
    expect(shown).not.toBeNull();
    // Told the same again (a price step changed, say), it is not loaded again.
    chart.setSymbolInfo({ symbol: 'NQ', logo: NQ, minTick: 0.25 });
    expect(asked()).toEqual([NQ]);
    expect(shown).not.toBeNull();
    chart.setSymbolInfo({ symbol: 'CL' });
    expect(shown).toBeNull();
  });

  it('shows the host’s in its place, and none when told so', () => {
    chart.setSymbolInfo({ symbol: 'NQ', logo: NQ });
    come(NQ);
    chart.setSymbolLogo(ES);
    come(ES);
    const own = shown;
    expect(own).not.toBeNull();
    // Details that come later leave it.
    chart.setSymbolInfo({ symbol: 'NQ', logo: NQ, minTick: 0.25 });
    expect(shown).toBe(own);
    chart.setSymbolLogo(null);
    expect(shown).toBeNull();
  });

  it('loads nothing from an address no picture may have', () => {
    chart.setSymbolLogo('javascript:alert(1)');
    expect(asked()).toEqual([]);
    expect(shown).toBeNull();
  });

  it('lets go of the host’s when a stream shows another symbol', async () => {
    const adapter = {
      name: 'fake', connect: async () => {}, disconnect: () => {}, subscribe: () => {}, unsubscribe: () => {},
      fetchHistory: async () => bars, on: () => {}, off: () => {}, isConnected: () => true, dispose: () => {},
    };
    void chart.connect({ adapter: adapter as never, symbol: 'NQ', timeframe: '1h' });
    await vi.advanceTimersByTimeAsync(50);
    chart.setSymbolLogo(NQ);
    come(NQ);
    expect(shown).not.toBeNull();
    void chart.connect({ adapter: adapter as never, symbol: 'ES', timeframe: '1h' });
    await vi.advanceTimersByTimeAsync(50);
    expect(shown).toBeNull();
  });

  it('shows the widget’s over the details’, and the one set by hand over both', () => {
    chart.setSymbolInfo({ symbol: 'NQ', logo: NQ });
    come(NQ);
    const details = shown;
    chart.setWidgetSymbolLogo(ES);
    come(ES);
    const widgets = shown;
    expect(widgets).not.toBeNull();
    expect(widgets).not.toBe(details);
    // None known to the widget is none shown, whatever the details kept say.
    chart.setWidgetSymbolLogo(null);
    expect(shown).toBeNull();
    chart.setSymbolLogo(NQ);
    come(NQ);
    const own = shown;
    expect(own).not.toBeNull();
    // The widget says its own again, as it does when the symbol's details come: the one set by hand stays.
    chart.setWidgetSymbolLogo(ES);
    expect(shown).toBe(own);
    chart.setWidgetSymbolLogo(null);
    expect(shown).toBe(own);
    chart.setSymbolLogo(null);
    expect(shown).toBeNull();
  });

  it('lets go of the one set by hand when the bars are said to be another symbol’s', () => {
    // Said before the bars had a name, it is that symbol's.
    chart.setSymbolLogo(NQ);
    come(NQ);
    chart.setSymbol('NQ');
    expect(shown).not.toBeNull();
    chart.setSymbol('NQ');
    expect(shown).not.toBeNull();
    chart.setSymbol('ES');
    expect(shown).toBeNull();
  });

  it('keeps the widget’s when a stream shows another symbol, and lets go of the one set by hand', async () => {
    const adapter = {
      name: 'fake', connect: async () => {}, disconnect: () => {}, subscribe: () => {}, unsubscribe: () => {},
      fetchHistory: async () => bars, on: () => {}, off: () => {}, isConnected: () => true, dispose: () => {},
    };
    void chart.connect({ adapter: adapter as never, symbol: 'NQ', timeframe: '1h' });
    await vi.advanceTimersByTimeAsync(50);
    // The widget says the new symbol's as the chart announces it.
    chart.on('symbolChange', () => chart.setWidgetSymbolLogo(ES));
    chart.setWidgetSymbolLogo(NQ);
    chart.setSymbolLogo('https://cdn.example/own.svg');
    come('https://cdn.example/own.svg');
    const own = shown;
    void chart.connect({ adapter: adapter as never, symbol: 'ES', timeframe: '1h' });
    await vi.advanceTimersByTimeAsync(50);
    come(ES);
    expect(shown).not.toBeNull();
    expect(shown).not.toBe(own);
    expect(asked().at(-1)).toBe(ES);
  });
});
