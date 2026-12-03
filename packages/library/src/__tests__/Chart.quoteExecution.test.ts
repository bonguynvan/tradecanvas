// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { FillEvent } from '@tradecanvas/commons';
import { PaperExecutionAdapter } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

let host: HTMLDivElement;
let chart: Chart;
let paper: PaperExecutionAdapter;
let told: Array<[{ bid?: number; ask?: number } | null, string | undefined]>;
let fills: FillEvent[];

const HOUR = 3_600_000;
const bars = Array.from({ length: 40 }, (_, i) => ({ time: Date.UTC(2025, 0, 1) + i * HOUR, open: 100, high: 101, low: 99, close: 100, volume: 1 }));

beforeEach(() => {
  installChartStubs();
  host = sizedHost(800, 500);
  chart = new Chart(host, { chartType: 'candlestick', features: { trading: true, replay: true } });
  chart.setData(bars);
  chart.setSymbol('BTCUSDT');
  paper = new PaperExecutionAdapter({ markPrice: 100 });
  told = [];
  fills = [];
  const setQuote = paper.setQuote.bind(paper);
  paper.setQuote = (quote, symbol) => {
    told.push([quote ? { ...quote } : null, symbol]);
    setQuote(quote, symbol);
  };
  paper.on<FillEvent>('fill', (e) => { fills.push(e.data); });
});

afterEach(() => {
  chart.destroy();
  host.remove();
});

// The chart's Buy button showed the ask, but the paper account it traded through had never been
// told the quote: it filled a market order at the last trade.
describe('Chart: the quote it shows, to the account connected to it', () => {
  it('is told as it changes, with the symbol shown, and a market buy fills at the ask', async () => {
    chart.connectExecution(paper);
    chart.setBidAsk({ bid: 99.8, ask: 100.2 });
    expect(told.at(-1)).toEqual([{ bid: 99.8, ask: 100.2 }, 'BTCUSDT']);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1, symbol: 'BTCUSDT' });
    expect(fills.at(-1)?.price).toBe(100.2);
  });

  it('is told when the account is connected, of a quote already shown', () => {
    chart.setBidAsk({ bid: 99.8, ask: 100.2 });
    chart.connectExecution(paper);
    expect(told.at(-1)).toEqual([{ bid: 99.8, ask: 100.2 }, 'BTCUSDT']);
  });

  it('is taken back for the last symbol when another is shown, and not given to the new one', async () => {
    chart.connectExecution(paper);
    chart.setBidAsk({ bid: 99.8, ask: 100.2 });
    told = [];
    chart.setSymbol('ETHUSDT');
    expect(told).toEqual([[null, 'BTCUSDT']]);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1, symbol: 'BTCUSDT' });
    expect(fills.at(-1)?.price).toBe(100);
    chart.setBidAsk({ bid: 9.9, ask: 10.1 });
    expect(told.at(-1)).toEqual([{ bid: 9.9, ask: 10.1 }, 'ETHUSDT']);
  });

  it('is taken back while a replay runs, whose bars carry no quote, and given again after', () => {
    chart.connectExecution(paper);
    chart.setBidAsk({ bid: 99.8, ask: 100.2 });
    chart.replayStart({ startIndex: 20 } as never);
    expect(told.at(-1)).toEqual([null, 'BTCUSDT']);
    chart.setBidAsk({ bid: 99.7, ask: 100.3 });
    expect(told.at(-1)).toEqual([null, 'BTCUSDT']);
    chart.replayStop();
    expect(told.at(-1)).toEqual([{ bid: 99.7, ask: 100.3 }, 'BTCUSDT']);
  });

  it('is taken back when the stream is disconnected, which takes the quote off the chart', async () => {
    chart.connectExecution(paper);
    chart.setBidAsk({ bid: 99.8, ask: 100.2 });
    chart.disconnectStream();
    expect(chart.getBidAsk()).toBeNull();
    expect(told.at(-1)).toEqual([null, 'BTCUSDT']);
    await paper.placeOrder({ side: 'buy', type: 'market', price: 100, quantity: 1, symbol: 'BTCUSDT' });
    expect(fills.at(-1)?.price).toBe(100);
  });

  it('null takes it back', () => {
    chart.connectExecution(paper);
    chart.setBidAsk({ bid: 99.8, ask: 100.2 });
    chart.setBidAsk(null);
    expect(told.at(-1)).toEqual([null, 'BTCUSDT']);
  });
});
