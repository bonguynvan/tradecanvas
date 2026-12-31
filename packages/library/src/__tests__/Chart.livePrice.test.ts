// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DARK_THEME, MARKET_HOSE, readableOn, type OHLCBar } from '@tradecanvas/commons';
import { BinanceAdapter, WebSocketAdapter, type CurrentPriceLine, type WebSocketLike, type WsParseResult } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { fakeContext, installChartStubs, sizedHost } from './chartTestEnv.js';

/** The tag's fill for a rise and a fall: the bar's colour, deepened until white reads on it. */
const [UP_TAG, DOWN_TAG] = [DARK_THEME.candleUp, DARK_THEME.candleDown].map((c) => readableOn(c, '#ffffff', '#000000', 4.5));

const HOUR = 3_600_000;
const T0 = Date.UTC(2025, 0, 1);
const bar = (i: number, close: number): OHLCBar => ({ time: T0 + i * HOUR, open: close, high: close + 1, low: close - 1, close, volume: 10 });

let host: HTMLDivElement;
let chart: Chart;

type Internals = { tradingManager: { getCurrentPrice(): number | null } };
const ordersPrice = () => (chart as unknown as Internals).tradingManager.getCurrentPrice();

/**
 * The last-price tag's colour measured from the close before, drawn on a price range that holds it:
 * what the price line keeps, and shows beside a series with no bars in two colours (a line, an area).
 * Beside candles the chart tells it the newest bar's colour instead (`tagAsDrawn`).
 */
function tagColour(): string | undefined {
  const line = (chart as unknown as { currentPriceLine: CurrentPriceLine }).currentPriceLine;
  line.render(fakeContext(document.createElement('canvas')), {
    visibleRange: { from: 0, to: 10 }, priceRange: { min: 0, max: 200 }, barWidth: 6, barSpacing: 2, offset: 0,
    chartRect: { x: 0, y: 0, width: 200, height: 100 },
  }, DARK_THEME);
  return line.getTag()?.color;
}

/** The tag's colour as the chart's frame draws it: told how the series in use draws its newest bar. */
function tagAsDrawn(): string | undefined {
  const { currentPriceLine: line, chartRenderer } = chart as unknown as {
    currentPriceLine: CurrentPriceLine;
    chartRenderer: { rises?(data: readonly OHLCBar[], index: number): boolean };
  };
  const data = chart.getData();
  line.render(fakeContext(document.createElement('canvas')), {
    visibleRange: { from: 0, to: 10 }, priceRange: { min: 0, max: 200 }, barWidth: 6, barSpacing: 2, offset: 0,
    chartRect: { x: 0, y: 0, width: 200, height: 100 },
  }, DARK_THEME, undefined, chartRenderer.rises?.(data, data.length - 1));
  return line.getTag()?.color;
}

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { chartType: 'candlestick', features: { trading: true, alerts: true } });
  chart.setData(Array.from({ length: 60 }, (_, i) => bar(i, 100)));
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function alertsFired(): string[] {
  const fired: string[] = [];
  chart.on('alertTriggered', (e) => fired.push(e.payload.message ?? ''));
  return fired;
}

describe('a price fed by hand', () => {
  it('fires alerts from the forming bar', () => {
    const fired = alertsFired();
    chart.addAlert(105, 'crossingUp', 'over 105');
    chart.updateLastBar(bar(59, 104));
    expect(fired).toEqual([]);
    chart.updateLastBar(bar(59, 106));
    expect(fired).toEqual(['over 105']);
  });

  it('fires alerts from a new bar, and from a tick', () => {
    const fired = alertsFired();
    chart.addAlert(105, 'crossingUp', 'over 105');
    chart.addAlert(95, 'crossingDown', 'under 95');
    chart.updateLastBar(bar(59, 101));
    chart.appendBar(bar(60, 107));
    expect(fired).toEqual(['over 105']);
    chart.updateLastBarFromTick({ price: 94, time: T0 + 60 * HOUR + 1000 });
    expect(fired).toEqual(['over 105', 'under 95']);
  });

  it('fires alerts from the last of bars appended together', () => {
    const fired = alertsFired();
    chart.addAlert(105, 'crossingUp', 'over 105');
    chart.updateLastBar(bar(59, 101));
    chart.appendBars([bar(60, 102), bar(61, 106)]);
    expect(fired).toEqual(['over 105']);
  });

  it('is the price the orders follow', () => {
    chart.updateLastBar(bar(59, 103.5));
    expect(ordersPrice()).toBe(103.5);
    chart.appendBar(bar(60, 99));
    expect(ordersPrice()).toBe(99);
  });

  it('fires an alert once when setCurrentPrice sends the same price', () => {
    const fired = alertsFired();
    chart.addAlert(105, 'crossingUp', 'over 105');
    chart.updateLastBar(bar(59, 104));
    chart.updateLastBar(bar(59, 106));
    chart.setCurrentPrice(106);
    expect(fired).toEqual(['over 105']);
  });
});

describe('dataUpdate', () => {
  it('says which change it is: bars replaced, or a bar added; not a tick', () => {
    const seen: unknown[] = [];
    chart.on('dataUpdate', (e) => seen.push(e.payload));
    chart.setData(Array.from({ length: 10 }, (_, i) => bar(i, 100)));
    chart.updateLastBar(bar(9, 101));
    chart.appendBar(bar(10, 102));
    chart.appendBars([bar(11, 103), bar(12, 104)]);
    expect(seen).toEqual([
      { kind: 'bars', length: 10 },
      { kind: 'bars', length: 11 },
      { kind: 'bars', length: 13 },
    ]);
  });

  it('names a triggered alert as such', () => {
    const seen: unknown[] = [];
    chart.on('dataUpdate', (e) => seen.push(e.payload));
    const id = chart.addAlert(105, 'crossingUp', 'over 105');
    chart.setCurrentPrice(104);
    chart.setCurrentPrice(106);
    expect(seen).toContainEqual(expect.objectContaining({ kind: 'alert', alert: 'triggered', alertId: id }));
  });
});

describe('getChartType', () => {
  it('reads back the type set, in the options or later, and from a saved layout', () => {
    expect(chart.getChartType()).toBe('candlestick');
    chart.setChartType('line');
    expect(chart.getChartType()).toBe('line');
    const saved = chart.saveState()!;
    chart.setChartType('area');
    chart.loadState(saved);
    expect(chart.getChartType()).toBe('line');
  });

  it('is candlestick when the options name none', () => {
    const other = new Chart(sizedHost(), {});
    expect(other.getChartType()).toBe('candlestick');
    other.destroy();
  });
});

describe("a market's time zone", () => {
  it("is the exchange's zone when the symbol names none", () => {
    chart.setMarket(MARKET_HOSE);
    chart.setTimeZone('exchange');
    expect(chart.getEffectiveTimeZone()).toBe('Asia/Ho_Chi_Minh');
  });

  it("gives way to the symbol's own zone", () => {
    chart.setMarket(MARKET_HOSE);
    chart.setSymbolInfo({ symbol: 'AAPL', timeZone: 'America/New_York' });
    chart.setTimeZone('exchange');
    expect(chart.getEffectiveTimeZone()).toBe('America/New_York');
  });

  it('follows a market set after the exchange zone was chosen', () => {
    chart.setTimeZone('exchange');
    expect(chart.getEffectiveTimeZone()).toBe('UTC');
    chart.setMarket(MARKET_HOSE);
    expect(chart.getEffectiveTimeZone()).toBe('Asia/Ho_Chi_Minh');
  });

  it("leaves a zone chosen otherwise as it is", () => {
    chart.setTimeZone('Europe/London');
    chart.setMarket(MARKET_HOSE);
    expect(chart.getEffectiveTimeZone()).toBe('Europe/London');
  });
});

describe('a price fed by hand, what goes with it', () => {
  type Line = { currentPriceLine: { getPrice(): number | null } };
  const lineAt = () => (chart as unknown as Line).currentPriceLine.getPrice();

  it('moves the price line with a new bar too', () => {
    chart.appendBar(bar(60, 123));
    expect(lineAt()).toBe(123);
    chart.appendBars([bar(61, 124), bar(62, 130)]);
    expect(lineAt()).toBe(130);
  });

  it('draws the tag in the newest bar’s colour, by how each chart type draws that bar', () => {
    // Opened on a gap over the close of 100 before it and sold off, still over it.
    chart.appendBar({ time: T0 + 60 * HOUR, open: 110, high: 111, low: 103, close: 104, volume: 10 });
    // Candles: a red candle, from its open.
    expect(tagAsDrawn()).toBe(DOWN_TAG);
    // Hollow candles are coloured from the close before: green.
    chart.setChartType('hollowCandle');
    expect(tagAsDrawn()).toBe(UP_TAG);
    // A line has no bars in two colours: from the close before, as it was.
    chart.setChartType('line');
    expect(tagAsDrawn()).toBe(tagColour());
    expect(tagAsDrawn()).toBe(UP_TAG);
    chart.setChartType('candlestick');
    expect(tagAsDrawn()).toBe(DOWN_TAG);
  });

  it('measures a price of the host’s own that no bar closed at from the price before, not by the newest bar', () => {
    // The newest candle fell from 110 to 104.
    chart.appendBar({ time: T0 + 60 * HOUR, open: 110, high: 111, low: 103, close: 104, volume: 10 });
    expect(tagAsDrawn()).toBe(DOWN_TAG);
    // The host's price moves on with no bar: up from 104.
    chart.setCurrentPrice(106);
    expect(tagAsDrawn()).toBe(UP_TAG);
    chart.setCurrentPrice(105);
    expect(tagAsDrawn()).toBe(DOWN_TAG);
    // The bar's own close given again as the price (a host that sends both) is the bar's.
    chart.updateLastBar({ time: T0 + 60 * HOUR, open: 100, high: 111, low: 99, close: 105, volume: 10 });
    chart.setCurrentPrice(105);
    expect(tagAsDrawn()).toBe(UP_TAG);
  });

  it('measures a new bar’s tag from the close before it, as a stream does', () => {
    chart.updateLastBar(bar(59, 98));
    expect(tagColour()).toBe(DOWN_TAG); // 98 against the 100 before it
    // The next bar opens where this one closed: level.
    chart.appendBar(bar(60, 98));
    expect(tagColour()).toBe(UP_TAG);
    chart.updateLastBar(bar(60, 97));
    expect(tagColour()).toBe(DOWN_TAG);
    chart.appendBars([bar(61, 99), bar(62, 97)]);
    expect(tagColour()).toBe(DOWN_TAG); // 97 against 99
    chart.updateLastBar(bar(62, 98));
    chart.appendBars([bar(63, 98)]);
    expect(tagColour()).toBe(UP_TAG);
  });

  it('leaves out a bar the chart turns down: no alert, no price, no dataUpdate', () => {
    const fired = alertsFired();
    const seen: unknown[] = [];
    chart.on('dataUpdate', (e) => seen.push(e.payload));
    chart.addAlert(90, 'crossingDown', 'under 90');
    chart.updateLastBar({ ...bar(59, 80), high: 70, low: 90 });
    chart.appendBar({ ...bar(60, Number.NaN) });
    chart.updateLastBarFromTick({ price: Number.NaN, time: T0 + 59 * HOUR });
    expect(fired).toEqual([]);
    expect(seen).toEqual([]);
    expect(ordersPrice()).not.toBeNaN();
    expect(chart.getData()).toHaveLength(60);
  });

  it('fires an alert the first price after the bars crosses, from the last close', () => {
    const fired = alertsFired();
    chart.addAlert(105, 'crossingUp', 'over 105');
    chart.updateLastBar(bar(59, 106));
    expect(fired).toEqual(['over 105']);
  });

  it('sends the bars before the alerts it sets off', () => {
    const order: string[] = [];
    chart.on('dataUpdate', (e) => order.push(e.payload.kind));
    chart.addAlert(105, 'crossingUp', 'over 105');
    chart.appendBar(bar(60, 107));
    expect(order).toEqual(['bars', 'alert']);
  });
});

describe('a stream', () => {
  async function connected() {
    const handlers = new Map<string, (e: { data: unknown }) => void>();
    const adapter = {
      name: 'fake',
      connect: () => {},
      disconnect: () => {},
      getConnectionState: () => 'connected',
      fetchHistory: async () => Array.from({ length: 60 }, (_, i) => bar(i, 100)),
      on: (type: string, cb: (e: { data: unknown }) => void) => { handlers.set(type, cb); },
      off: () => {},
      dispose: () => {},
    };
    await chart.connect({ adapter: adapter as never, symbol: 'AAA', timeframe: '1h', historyLimit: 60 });
    return (b: OHLCBar, closed: boolean) => handlers.get('bar')?.({ data: { bar: b, closed } });
  }

  it('sends dataUpdate for a new bar that first comes forming', async () => {
    const send = await connected();
    const seen: unknown[] = [];
    chart.on('dataUpdate', (e) => seen.push(e.payload));
    send(bar(59, 101), false);
    send(bar(59, 102), true);
    send(bar(60, 103), false);
    send(bar(60, 104), false);
    expect(chart.getData()).toHaveLength(61);
    expect(seen).toEqual([{ kind: 'bars', length: 61 }]);
  });

  it('keeps the tag a fall when a frame comes again at the same price', async () => {
    const send = await connected();
    send(bar(60, 96), false);
    expect(tagColour()).toBe(DOWN_TAG);
    send(bar(60, 96), false);
    expect(tagColour()).toBe(DOWN_TAG);
    // The next bar opens where this one closed: level, measured from its close.
    send(bar(60, 96), true);
    send(bar(61, 96), false);
    expect(tagColour()).toBe(UP_TAG);
  });

  it('fires alerts on the close of a bar, as on its forming prices', async () => {
    const send = await connected();
    const fired = alertsFired();
    chart.addAlert(105, 'crossingUp', 'over 105');
    send(bar(60, 101), false);
    send(bar(60, 108), true);
    expect(fired).toEqual(['over 105']);
    expect(ordersPrice()).toBe(108);
  });
});

describe('getExchangeTimeZone', () => {
  it("is the zone 'exchange' stands for: the symbol's, else a valid market's, else null", () => {
    expect(chart.getExchangeTimeZone()).toBeNull();
    chart.setMarket(MARKET_HOSE);
    expect(chart.getExchangeTimeZone()).toBe('Asia/Ho_Chi_Minh');
    chart.setSymbolInfo({ symbol: 'X', timeZone: 'Not/AZone' });
    expect(chart.getExchangeTimeZone()).toBe('Asia/Ho_Chi_Minh');
    chart.setSymbolInfo({ symbol: 'AAPL', timeZone: 'America/New_York' });
    expect(chart.getExchangeTimeZone()).toBe('America/New_York');
  });
});

describe('a stream, what it leaves out and when it tells', () => {
  async function connected() {
    const handlers = new Map<string, (e: { data: unknown }) => void>();
    const adapter = {
      name: 'fake',
      connect: () => {},
      disconnect: () => {},
      getConnectionState: () => 'connected',
      fetchHistory: async () => Array.from({ length: 60 }, (_, i) => bar(i, 100)),
      on: (type: string, cb: (e: { data: unknown }) => void) => { handlers.set(type, cb); },
      off: () => {},
      dispose: () => {},
    };
    await chart.connect({ adapter: adapter as never, symbol: 'AAA', timeframe: '1h', historyLimit: 60 });
    return (b: OHLCBar, closed: boolean) => handlers.get('bar')?.({ data: { bar: b, closed } });
  }

  it('sends a new bar once the indicators have it', async () => {
    const send = await connected();
    const sma = chart.addIndicator('sma', { period: 5 })!;
    const seen: number[][] = [];
    chart.on('dataUpdate', (e) => {
      if (e.payload.kind === 'bars') seen.push([chart.getData().length, chart.getIndicatorOutput(sma)!.series.length]);
    });
    send(bar(60, 101), false);
    expect(seen).toEqual([[61, 61]]);
  });

  it('a stale forming frame from a feed moves no price and fires no alert', async () => {
    const send = await connected();
    const fired = alertsFired();
    type Line = { currentPriceLine: { getPrice(): number | null } };
    const line = () => (chart as unknown as Line).currentPriceLine.getPrice();
    chart.addAlert(95, 'crossingDown', 'under 95');
    send(bar(60, 101), false);
    const price = ordersPrice();
    send(bar(57, 90), false); // a frame of a bar three back, late
    expect(fired).toEqual([]);
    expect(ordersPrice()).toBe(price);
    expect(line()).toBe(101);
    expect(chart.getData()[57].close).toBe(100);
  });

  it('a late close from a feed corrects the bar before the forming one, as no live price', async () => {
    const send = await connected();
    const fired = alertsFired();
    const ema = chart.addIndicator('ema', { period: 5 })!;
    chart.addAlert(95, 'crossingDown', 'under 95');
    send(bar(60, 101), false); // the next bar forms
    const seen: unknown[] = [];
    chart.on('dataUpdate', (e) => seen.push(e.payload));
    send(bar(59, 94), true); // the venue's final of bar 59
    expect(chart.getData()[59].close).toBe(94);
    expect(chart.getData()[60].close).toBe(101);
    expect(chart.getData()).toHaveLength(61);
    expect(chart.getIndicatorOutput(ema)!.series[59]!.value).toBeLessThan(100);
    expect(seen).toEqual([{ kind: 'correction', time: bar(59, 94).time, index: 59 }]);
    expect(fired).toEqual([]);
    expect(ordersPrice()).toBe(101);
  });

  it('leaves out a closed bar the chart turns down, price and all', async () => {
    const send = await connected();
    const fired = alertsFired();
    chart.addAlert(90, 'crossingDown', 'under 90');
    send({ ...bar(60, 80), high: 70, low: 90 }, true);
    expect(fired).toEqual([]);
    expect(chart.getData()).toHaveLength(60);
  });
});

/**
 * The built-in feeds send a tick made from each bar frame's close: one from
 * a frame of a bar already past would move the price, the orders and the
 * alerts as a live price would.
 */
describe('a built-in feed, a bar already past', () => {
  type Line = { currentPriceLine: { getPrice(): number | null } };
  const line = () => (chart as unknown as Line).currentPriceLine.getPrice();
  type Stream = { streamManager: { getLastPrice(): number | null } };
  const streamPrice = () => (chart as unknown as Stream).streamManager.getLastPrice();
  type Send = (b: OHLCBar, closed: boolean) => void;
  /** A connected feed: a frame from it, and a reconnect (the network came back) that opens a new socket. */
  interface Feed { send: Send; reconnect(): Promise<void> }
  type Wake = { streamManager: { wake(reason: 'online'): void } };
  const wake = async () => {
    (chart as unknown as Wake).streamManager.wake('online');
    await new Promise((r) => setTimeout(r, 0));
  };

  /** How many bars the feed's history holds unless a test says: 0 to 59 at 100, the last closed while bar 60 forms. */
  const HISTORY_BARS = 60;

  async function webSocketFeed(bars = HISTORY_BARS): Promise<Feed> {
    const sockets: WebSocketLike[] = [];
    const adapter = new WebSocketAdapter({
      name: 'ws',
      wsUrl: () => 'wss://x',
      fetchHistory: async () => Array.from({ length: bars }, (_, i) => bar(i, 100)),
      parseMessage: (raw) => raw as WsParseResult,
      socketFactory: () => {
        const socket: WebSocketLike = { onopen: null, onmessage: null, onerror: null, onclose: null, send: () => {}, close: () => {} };
        sockets.push(socket);
        return socket;
      },
    });
    await chart.connect({ adapter, symbol: 'AAA', timeframe: '1h', historyLimit: bars });
    sockets.at(-1)!.onopen?.({});
    return {
      send: (b, closed) => sockets.at(-1)!.onmessage?.({ data: { bar: b, closed } }),
      reconnect: async () => {
        await wake();
        sockets.at(-1)!.onopen?.({});
      },
    };
  }

  async function binanceFeed(bars = HISTORY_BARS): Promise<Feed> {
    const sockets: { onopen: (() => void) | null; onmessage: ((e: { data: unknown }) => void) | null }[] = [];
    vi.stubGlobal('WebSocket', class {
      onopen = null; onmessage = null; onerror = null; onclose = null;
      constructor() { sockets.push(this); }
      close() {}
    });
    const klines = Array.from({ length: bars }, (_, i) => [bar(i, 100).time, '100', '101', '99', '100', '10']);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: url.includes('/klines'), json: async () => klines })));
    await chart.connect({ adapter: new BinanceAdapter(), symbol: 'BTCUSDT', timeframe: '1h', historyLimit: bars });
    sockets.at(-1)!.onopen?.();
    return {
      send: (b, closed) => sockets.at(-1)!.onmessage?.({
        data: JSON.stringify({ e: 'kline', k: { t: b.time, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume, x: closed } }),
      }),
      reconnect: async () => {
        await wake();
        sockets.at(-1)!.onopen?.();
      },
    };
  }

  for (const [name, connect] of [['WebSocketAdapter', webSocketFeed], ['BinanceAdapter', binanceFeed]] as const) {
    describe(name, () => {
      it('a late final corrects its bar and moves no price, order or alert', async () => {
        const { send } = await connect();
        const fired = alertsFired();
        chart.addAlert(95, 'crossingDown', 'under 95');
        send(bar(60, 101), false);
        expect(ordersPrice()).toBe(101);
        send(bar(59, 94), true); // the venue's final of bar 59
        expect(chart.getData()[59].close).toBe(94);
        expect(fired).toEqual([]);
        expect(ordersPrice()).toBe(101);
        expect(line()).toBe(101);
      });

      it('a stale forming frame moves nothing', async () => {
        const { send } = await connect();
        const fired = alertsFired();
        chart.addAlert(95, 'crossingDown', 'under 95');
        send(bar(60, 101), false);
        send(bar(57, 90), false);
        expect(fired).toEqual([]);
        expect(ordersPrice()).toBe(101);
        expect(line()).toBe(101);
        expect(chart.getData()[57].close).toBe(100);
      });

      it("the history's last bar, sent again closed on subscribing, moves nothing after a reconnect", async () => {
        // A history of closed bars only, 0 to 59, while bar 60 forms.
        const { send, reconnect } = await connect();
        send(bar(59, 100), true); // on subscribing
        send({ ...bar(60, 96), open: 101, high: 110 }, false);
        const fired = alertsFired();
        chart.addAlert(98, 'crossingUp', 'over 98');
        await reconnect();
        send(bar(59, 100), true); // on subscribing again
        expect(line()).toBe(96);
        expect(ordersPrice()).toBe(96);
        expect(fired).toEqual([]);
        expect(chart.getData().at(-1)).toMatchObject({ time: bar(60, 96).time, close: 96 });
        // Bar 60's next frame is live.
        send({ ...bar(60, 99), open: 101, high: 110 }, false);
        expect(fired).toEqual(['over 98']);
      });

      it("the history's last bar, still forming when it was served, moves the price line to its final close on the first frame", async () => {
        // The history ends on bar 60, at 100 when it was fetched; its final comes first on the socket.
        const { send } = await connect(HISTORY_BARS + 1);
        const fired = alertsFired();
        chart.addAlert(102, 'crossingUp', 'over 102');
        send({ ...bar(60, 104), high: 105 }, true);
        expect(chart.getData().at(-1)).toMatchObject({ time: bar(60, 104).time, close: 104 });
        expect(line()).toBe(104);
        expect(streamPrice()).toBe(104);
        expect(ordersPrice()).toBe(104);
        expect(fired).toEqual(['over 102']);
      });
    });
  }
});

/**
 * With aggregateTicks, a reconnect (the page coming back) whose history ends
 * on the bar before the one the trades are building: that history's last
 * close is the market's an hour ago, no live price.
 */
describe('aggregateTicks, a reconnect whose history ends before the forming bar', () => {
  type Stream = { currentPriceLine: { getPrice(): number | null }; streamManager: { wake(reason: 'online'): void } };
  const stream = () => chart as unknown as Stream;

  it('keeps the forming bar, the price line, the orders and the alerts on its trades', async () => {
    const sockets: WebSocketLike[] = [];
    const adapter = new WebSocketAdapter({
      name: 'ws',
      wsUrl: () => 'wss://x',
      fetchHistory: async () => Array.from({ length: 60 }, (_, i) => bar(i, 100)),
      parseMessage: (raw) => raw as WsParseResult,
      socketFactory: () => {
        const socket: WebSocketLike = { onopen: null, onmessage: null, onerror: null, onclose: null, send: () => {}, close: () => {} };
        sockets.push(socket);
        return socket;
      },
    });
    await chart.connect({ adapter, symbol: 'AAA', timeframe: '1h', historyLimit: 60, aggregateTicks: true });
    sockets.at(-1)!.onopen?.({});
    const t60 = T0 + 60 * HOUR;
    const trade = (after: number, price: number, volume: number) =>
      sockets.at(-1)!.onmessage?.({ data: { tick: { time: t60 + after, price, volume } } });
    trade(1000, 101, 5);
    trade(2000, 110, 5);
    trade(3000, 96, 5);
    const fired = alertsFired();
    chart.addAlert(98, 'crossingUp', 'over 98');
    // 96 against the close of 100 before it: a fall.
    expect(tagColour()).toBe(DOWN_TAG);

    stream().streamManager.wake('online');
    await new Promise((r) => setTimeout(r, 0));
    sockets.at(-1)!.onopen?.({});
    expect(chart.getData().at(-1)).toMatchObject({ time: t60, open: 101, high: 110, low: 96, close: 96, volume: 15 });
    expect(stream().currentPriceLine.getPrice()).toBe(96);
    expect(tagColour()).toBe(DOWN_TAG);
    expect(ordersPrice()).toBe(96);
    expect(fired).toEqual([]);

    trade(4000, 102, 1);
    expect(chart.getData().at(-1)).toMatchObject({ time: t60, open: 101, high: 110, low: 96, close: 102, volume: 16 });
    expect(fired).toEqual(['over 98']);
  });
});

describe('setData, what it tells', () => {
  it('counts and starts from the bars it kept', () => {
    const seen: unknown[] = [];
    chart.on('dataUpdate', (e) => seen.push(e.payload));
    const fired = alertsFired();
    chart.setData([...Array.from({ length: 5 }, (_, i) => bar(i, 100)), { ...bar(5, 50), high: 40, low: 60 }]);
    expect(seen).toEqual([{ kind: 'bars', length: 5 }]);
    chart.addAlert(95, 'crossingDown', 'under 95');
    // From the last bar kept (100), not the one left out (50).
    chart.updateLastBar(bar(4, 94));
    expect(fired).toEqual(['under 95']);
  });
});

describe('a tick the chart turns down', () => {
  it('moves nothing: a volume below zero', () => {
    const fired = alertsFired();
    chart.addAlert(90, 'crossingDown', 'under 90');
    chart.updateLastBarFromTick({ price: 80, volume: -1, time: T0 + 59 * HOUR });
    expect(fired).toEqual([]);
    expect(ordersPrice()).not.toBe(80);
  });
});
