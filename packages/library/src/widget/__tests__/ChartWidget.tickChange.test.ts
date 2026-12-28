// @vitest-environment jsdom
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import type { DataAdapter, OHLCBar, SymbolInfo } from '@tradecanvas/commons';
import { installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';
import { ChartWidget } from '../ChartWidget.js';
import { preloadDialogs } from '../widgetDialogs.js';

const MINUTE = 60_000;
const T0 = Date.UTC(2026, 0, 5);
const BARS = 60;
const history = (): OHLCBar[] =>
  Array.from({ length: BARS }, (_, i) => ({ time: T0 + i * MINUTE, open: 0.2413, high: 0.2421, low: 0.2405, close: 0.2414, volume: 1 }));
const info = (minTick: number, pricePrecision?: number): SymbolInfo => ({ symbol: 'DYMUSDT', minTick, ...(pricePrecision === undefined ? {} : { pricePrecision }) });

const feed: DataAdapter = {
  name: 'fake',
  connect: () => {},
  disconnect: () => {},
  getConnectionState: () => 'connected',
  fetchHistory: async () => history(),
  resolveSymbol: async () => info(0.00001, 5),
  on: () => {},
  off: () => {},
  dispose: () => {},
};

let host: HTMLDivElement;
let widget: ChartWidget;
const rows = () => [...host.querySelectorAll('.tcw-account tbody tr, tbody tr')].map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent));

beforeAll(preloadDialogs);

beforeEach(async () => {
  localStorage.clear();
  installChartStubs();
  host = sizedHost();
  widget = new ChartWidget(host, { symbol: 'DYMUSDT', watchlist: false, timeframe: '1m', historyLimit: BARS, adapter: feed, trading: true });
  await vi.waitFor(() => expect(widget.getChart().getSymbolInfo()?.minTick).toBe(0.00001));
  await vi.waitFor(() => expect(widget.getChart().getData()).toHaveLength(BARS));
});

afterEach(() => {
  widget.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// An exchange changes a contract's price step while orders rest at prices of the step before.
describe('ChartWidget: a symbol whose price step changes while it runs', () => {
  it('writes the account’s rows again in the new decimals, with no bar or order to prompt it', async () => {
    const chart = widget.getChart();
    chart.setOrders([{ id: 'o1', side: 'buy', type: 'limit', price: 0.24137, quantity: 1 }]);
    widget.toggleAccountPanel(true);
    [...host.querySelectorAll<HTMLElement>('.tcw-account-tab')][1].click();
    await vi.waitFor(() => expect(rows().flat()).toContain('0.24137'));

    chart.setSymbolInfo(info(0.000001, 6));
    await vi.waitFor(() => expect(rows().flat()).toContain('0.241370'));
  });

  // The step grew: the order's row read 0.24138, a price it does not rest at.
  it('writes an order resting off the new step at its own price in its row', async () => {
    const chart = widget.getChart();
    chart.setSymbolInfo(info(0.000001, 6));
    chart.setOrders([{ id: 'o1', side: 'buy', type: 'limit', price: 0.241375, quantity: 1 }]);
    chart.setSymbolInfo(info(0.00001, 5));
    widget.toggleAccountPanel(true);
    [...host.querySelectorAll<HTMLElement>('.tcw-account-tab')][1].click();
    await vi.waitFor(() => expect(rows().flat()).toContain('0.241375'));
  });

  // The ticket checked a price against a market's steps only: a symbol's own step, which the chart snaps to, went unchecked.
  it('holds the ticket’s price to the symbol’s step, and to the new one once it changes with the ticket open', async () => {
    const chart = widget.getChart();
    widget.trading.openOrderTicket(0.24137);
    const price = () => host.querySelector<HTMLInputElement>('input[data-ticket-field="price"]');
    const problems = () => host.querySelector('.tcw-ticket-problems')?.textContent ?? '';
    await vi.waitFor(() => expect(price()?.value).toBe('0.24137'));
    expect(problems()).not.toContain('price steps');

    // The step grew: the price in the field is off it now, and the ticket says so before the order goes.
    chart.setSymbolInfo(info(0.001, 3));
    await vi.waitFor(() => expect(problems()).toContain('price steps'));
    // The field keeps the price the order would go at, not one rounded to the new step's decimals.
    expect(price()?.value).toBe('0.24137');

    // Back on a step the price is on: nothing to say.
    chart.setSymbolInfo(info(0.00001, 5));
    await vi.waitFor(() => expect(problems()).not.toContain('price steps'));
    expect(price()?.value).toBe('0.24137');
  });

  it('writes prices in the step’s decimals where the symbol gives a step and no precision', async () => {
    const chart = widget.getChart();
    chart.setSymbolInfo(info(0.0001));
    chart.setOrders([{ id: 'o1', side: 'buy', type: 'limit', price: 0.2413, quantity: 1 }]);
    widget.toggleAccountPanel(true);
    [...host.querySelectorAll<HTMLElement>('.tcw-account-tab')][1].click();
    // Not the six decimals the widget gives a price under 1 that nothing sets the decimals of.
    await vi.waitFor(() => expect(rows().flat()).toContain('0.2413'));
  });
});
