// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DataAdapter, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorSymbol, OHLCBar, SymbolInfo } from '@tradecanvas/commons';
import { MARKET_HOSE } from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const BARS: OHLCBar[] = Array.from({ length: 5 }, (_, i) => ({ time: Date.UTC(2026, 0, 1) + i * 60_000, open: 1, high: 2, low: 0, close: 1, volume: 1 }));

/** An indicator of the host's that says the symbol it was computed for. */
class Probe extends IndicatorBase {
  seen: (IndicatorSymbol | undefined)[] = [];
  readonly descriptor = { id: 'probe', name: 'Probe', placement: 'panel' as const, defaultConfig: {}, readsExchangeTimeZone: false, readsSymbol: true };
  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    this.seen.push(config.symbol);
    return { values: new IndicatorValueMap(), series: data.map(() => ({ value: 1 })) };
  }
}

let host: HTMLDivElement;
let chart: Chart;
let probe: Probe;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { chartType: 'candlestick' });
  probe = new Probe();
  chart.registerIndicator(probe);
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The symbol the indicator was last computed for. */
function told(id: string): IndicatorSymbol | undefined {
  chart.getIndicatorOutput(id);
  return probe.seen.at(-1);
}

describe('Chart tells indicators its symbol', () => {
  it('as the host says it, and that their values moved', async () => {
    chart.setData(BARS);
    const id = chart.addIndicator('probe')!;
    expect(told(id)).toBeUndefined();
    const updates: number[] = [];
    chart.on('indicatorUpdate', (e) => updates.push((e.payload as { from: number }).from));
    const info: SymbolInfo = { symbol: 'VNM', description: 'Vinamilk', exchange: 'HOSE', type: 'stock', currency: 'VND', pricePrecision: 2, minTick: 0.05, last: 60 };
    chart.setSymbolInfo(info);
    // What it needs, not the prices and the logo a search shows.
    expect(told(id)).toEqual({ symbol: 'VNM', description: 'Vinamilk', exchange: 'HOSE', type: 'stock', currency: 'VND', pricePrecision: 2, minTick: 0.05 });
    await Promise.resolve();
    expect(updates).toEqual([0]);
    const runs = probe.seen.length;
    chart.setSymbolInfo({ ...info, last: 61 });
    told(id);
    expect(probe.seen).toHaveLength(runs);
    chart.setSymbolInfo(null);
    expect(told(id)).toBeUndefined();
  });

  it('with its market where the symbol says less, the smallest step from its decimals where none is named', () => {
    chart.setData(BARS);
    const id = chart.addIndicator('probe')!;
    chart.setMarket({ ...MARKET_HOSE, currency: 'VND', pricePrecision: 2, priceStep: undefined, priceSteps: undefined, contractMultiplier: 1000 });
    expect(told(id)).toEqual({ symbol: '', exchange: MARKET_HOSE.exchange, type: MARKET_HOSE.type, currency: 'VND', pricePrecision: 2, minTick: 0.01, pointValue: 1000 });
    chart.setSymbolInfo({ symbol: 'VN30F1M', currency: 'USD' });
    expect(told(id)).toMatchObject({ symbol: 'VN30F1M', currency: 'USD', pointValue: 1000 });
    chart.setMarket({ ...MARKET_HOSE, priceStep: 0.05, contractMultiplier: 1 });
    expect(told(id)).toMatchObject({ minTick: 0.05 });
    expect(told(id)).not.toHaveProperty('pointValue');
  });

  it('as the host names the bars it sets, and before it hears of the symbol itself', () => {
    chart.setData(BARS);
    const id = chart.addIndicator('probe')!;
    chart.setSymbol('VNM');
    expect(told(id)).toEqual({ symbol: 'VNM' });
    const heard: (IndicatorSymbol | undefined)[] = [];
    chart.on('symbolInfoChange', () => heard.push(told(id)));
    chart.setSymbolInfo({ symbol: 'VNM', minTick: 0.05 });
    expect(heard).toEqual([{ symbol: 'VNM', minTick: 0.05 }]);
    chart.setSymbol('');
    chart.setSymbolInfo(null);
    expect(told(id)).toBeUndefined();
  });

  it('as the stream names it and its feed answers, with nothing of the symbol before', async () => {
    const adapter: DataAdapter = {
      name: 'fake',
      connect: () => {},
      disconnect: () => {},
      getConnectionState: () => 'connected',
      fetchHistory: () => Promise.resolve(BARS),
      resolveSymbol: (symbol) => Promise.resolve(symbol === 'AAA' ? { symbol: 'AAA', minTick: 0.1 } : null),
      on: () => {},
      off: () => {},
      dispose: () => {},
    };
    const id = chart.addIndicator('probe')!;
    await chart.connect({ adapter, symbol: 'AAA', timeframe: '1m' });
    await vi.waitFor(() => expect(told(id)).toEqual({ symbol: 'AAA', minTick: 0.1 }));
    await chart.switchStream('BBB', '1m');
    await vi.waitFor(() => expect(told(id)).toEqual({ symbol: 'BBB' }));
  });
});
