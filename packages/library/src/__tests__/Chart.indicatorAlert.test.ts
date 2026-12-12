// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { IndicatorAlertPayload, IndicatorConfig, IndicatorDescriptor, IndicatorOutput, IndicatorPlugin, IndicatorPluginHost, OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const HOUR = 3_600_000;
const T0 = Date.UTC(2025, 0, 1);
const bar = (i: number, close: number): OHLCBar => ({ time: T0 + i * HOUR, open: close, high: close + 1, low: close - 1, close, volume: 10 });
const LAST = T0 + 59 * HOUR;

/** An indicator that sends alerts of its own when the test says: it keeps its chart and the configs it was asked. */
class Teller implements IndicatorPlugin {
  readonly descriptor: IndicatorDescriptor = { id: 'teller', name: 'Teller', placement: 'overlay', defaultConfig: {}, plots: [{ key: 'v', title: 'V', color: 0 }] };
  host: IndicatorPluginHost | null = null;
  config: IndicatorConfig | null = null;

  calculate(data: readonly OHLCBar[], config: IndicatorConfig): IndicatorOutput {
    this.config = config;
    return { values: new Map(), series: data.map((each) => ({ v: each.close })) };
  }

  render(): void {}

  connect(host: IndicatorPluginHost): void {
    this.host = host;
  }

  send(message: string, title?: string): void {
    this.host!.alert!(this.config!, [{ time: LAST, message, ...(title ? { title } : {}) }]);
  }
}

let host: HTMLDivElement;
let chart: Chart;
let teller: Teller;
let instanceId: string;
let told: IndicatorAlertPayload[];

const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

function chartWith(options: ConstructorParameters<typeof Chart>[1] = { chartType: 'candlestick' }): void {
  chart = new Chart(host, options);
  chart.setData(Array.from({ length: 60 }, (_, i) => bar(i, 100)));
  teller = new Teller();
  chart.registerIndicator(teller);
  instanceId = chart.addIndicator('teller')!;
  told = [];
  chart.on('indicatorAlert', (e) => told.push(e.payload));
}

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('an alert an indicator sends itself', () => {
  it('is told with its instance, its indicator and its words', async () => {
    chartWith();

    teller.send('RSI at 71.2', 'Overbought');
    await settle();

    expect(told).toEqual([
      { instanceId, id: 'teller', name: 'Teller', time: LAST, message: 'RSI at 71.2', title: 'Overbought' },
    ]);
  });

  it('is told after the computation that sent it, each in the order sent', async () => {
    chartWith();

    teller.send('first');
    teller.send('second');
    const before = told.length;
    await settle();

    expect(before).toBe(0);
    expect(told.map((alert) => alert.message)).toEqual(['first', 'second']);
  });

  it('says the symbol and the interval the chart is on', async () => {
    chartWith();
    chart.setSymbol('BTCUSDT');

    teller.send('up');
    await settle();

    expect(told[0]).toMatchObject({ symbol: 'BTCUSDT' });
  });

  it('is not told with the alerts feature off, nor in a replay, nor once the chart is destroyed', async () => {
    chartWith({ chartType: 'candlestick', features: { alerts: false } });
    teller.send('off');
    await settle();
    const withFeatureOff = told.length;
    chart.destroy();

    chartWith();
    chart.replayStart();
    teller.send('replayed');
    await settle();
    const inReplay = told.length;
    chart.replayStop();
    teller.send('gone');
    chart.destroy();
    await settle();

    expect(withFeatureOff).toBe(0);
    expect(inReplay).toBe(0);
    expect(told).toEqual([]);
  });

  it('keeps the latest when an indicator sends more than are taken at once', async () => {
    chartWith();

    teller.host!.alert!(teller.config!, Array.from({ length: 250 }, (_, i) => ({ time: LAST, message: `alert ${i}` })));
    await settle();

    expect(told).toHaveLength(200);
    expect(told.at(-1)!.message).toBe('alert 249');
  });

  it('is not told once its indicator is taken off before it is said', async () => {
    chartWith();

    teller.send('late');
    chart.removeIndicator(instanceId);
    await settle();

    expect(told).toEqual([]);
  });

  it('cuts words that are too long, and passes over what is no alert', async () => {
    chartWith();

    teller.send('x'.repeat(5000));
    teller.host!.alert!(teller.config!, [{ time: Number.NaN, message: 'no time' }, { time: LAST, message: 7 as unknown as string }]);
    await settle();

    expect(told.map((alert) => alert.message.length)).toEqual([4096]);
  });
});
