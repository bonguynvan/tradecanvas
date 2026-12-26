import type { Chart, DataAdapter, MarketConfig, OHLCBar, SymbolInfo } from '@tradecanvas/chart';
import type { ChartWidget, ChartWidgetGrid, ChartWidgetGridOptions, ChartWidgetOptions, WidgetMessages, WidgetUIPreset } from '@tradecanvas/chart/widget';
import type { SiteMessages } from './i18n/messages';
import { generateBars } from './sampleData';

/** What the Feature Lab hands each scene. */
export interface SceneEnv {
  /** A fresh live Binance adapter. */
  binance: () => DataAdapter;
  /** A Binance adapter whose history requests take `latencyMs` longer. */
  slowBinance: (latencyMs: number) => DataAdapter;
  /** Classes from `@tradecanvas/chart`, loaded on demand. */
  lib: typeof import('@tradecanvas/chart');
  /** The language picked above the chart, for scenes with `languages`. */
  language?: { code: string; numberLocale: string; messages: WidgetMessages };
  /** The look picked above the chart, for scenes with `looks`. */
  look?: WidgetUIPreset;
  /** The airy density on top of the look. */
  airy?: boolean;
}

/** A scene's title, figure ("40 tools"), blurb and tips live in the site's strings under this id. */
export type SceneId = keyof SiteMessages['scenes'];

export interface FeatureScene {
  id: SceneId;
  code: string;
  options: (env: SceneEnv) => ChartWidgetOptions;
  /** Static base series (no adapter); regenerated per symbol on switches. */
  data?: (symbol: string) => OHLCBar[];
  /** Shows a language picker above the chart; the scene reads `env.language`. */
  languages?: boolean;
  /** Shows a look picker above the chart (it calls `setUI`); the scene reads `env.look`. */
  looks?: boolean;
  /** Shows a Canvas 2D / WebGL picker above the chart (it calls `setRenderer` and times a pan). */
  renderers?: boolean;
  /** Runs once the first bars are on the chart. */
  setup?: (widget: ChartWidget, chart: Chart, env: SceneEnv) => void | Promise<void>;
  /** Several charts at once (ChartWidgetGrid) instead of one widget; `options` go to every chart. */
  grid?: (env: SceneEnv) => Omit<ChartWidgetGridOptions, 'widget' | 'onChartAdd'>;
  /** For a grid: runs once the charts have their bars. */
  gridSetup?: (grid: ChartWidgetGrid, env: SceneEnv) => void | Promise<void>;
}

const HOUR = 3_600_000;

/** Order books in the heatmap scene: one per 1-minute bar, 40 levels a side. */
const HEATMAP_BOOKS = 240;
const HEATMAP_LEVELS = 40;
/** Every this many price steps, a wall of resting size that stays put over time. */
const WALL_EVERY = 23;

/** Order books around a price, on a fixed grid of `step`, with walls that stay at their prices. */
function bookRecorder(step: number) {
  let state = 7;
  const rand = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const side = (mid: number, dir: 1 | -1) =>
    Array.from({ length: HEATMAP_LEVELS }, (_, i) => {
      const tick = Math.round(mid / step) + dir * (i + 1);
      return { price: tick * step, volume: 5 + rand() * 40 + (tick % WALL_EVERY === 0 ? 260 : 0) };
    });
  return (mid: number) => ({ bids: side(mid, -1), asks: side(mid, 1) });
}

/** Extreme bar in `[from, to)`: the highest high or the lowest low, as an anchor. */
export function swing(data: OHLCBar[], from: number, to: number, kind: 'high' | 'low'): { time: number; price: number } {
  let best = data[from];
  for (let i = from; i < to; i++) {
    const b = data[i];
    if (kind === 'high' ? b.high > best.high : b.low < best.low) best = b;
  }
  return { time: best.time, price: kind === 'high' ? best.high : best.low };
}

/** Alternating swing anchors over `count` equal segments ending `endOffset` bars from the end. */
/** Headlines for a symbol with no feed: some alone, some close enough to share a badge. */
function sampleHeadlines(symbol: string) {
  const now = Math.floor(Date.now() / HOUR) * HOUR;
  const stories: [hoursBack: number, title: string, source: string][] = [
    [3, 'shares slip as the sector cools', 'Wire'],
    [4, 'analysts lift their price target', 'Desk'],
    [4, 'names a new finance chief', 'Wire'],
    [31, 'opens a second plant', 'Daily'],
    [74, 'wins a five-year supply contract', 'Wire'],
    [75, 'guides revenue above forecasts', 'Desk'],
    [120, 'to buy back 2% of its shares', 'Daily'],
    [176, 'recalls a product line', 'Wire'],
  ];
  return stories.map(([hoursBack, title, source], i) => ({
    id: `${symbol}-${i}`,
    title: `${symbol} ${title}`,
    time: now - hoursBack * HOUR + i * MINUTE,
    source,
    url: `https://example.com/news/${symbol.toLowerCase()}-${i}`,
  }));
}

function swings(data: OHLCBar[], span: number, endOffset: number, count: number, first: 'high' | 'low') {
  const end = data.length - endOffset;
  const start = end - span;
  const seg = span / count;
  return Array.from({ length: count }, (_, i) => {
    const kind = (i % 2 === 0) === (first === 'low') ? 'low' : 'high';
    return swing(data, Math.round(start + i * seg), Math.round(start + (i + 1) * seg), kind);
  });
}


/** The rules a Vietnamese symbol trades under: HOSE shares, HOSE funds and warrants, HNX shares, VN30 futures. */
type VNMarket = 'hose' | 'hoseFund' | 'hnx' | 'vn30f';

/**
 * A plain mark as a logo, written in `data:` as an SVG: the scene's stand-in
 * for a listed company's own, which a host serves from its site.
 */
const demoMark = (fill: string, shape: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" rx="5" fill="${fill}"/>${shape}</svg>`)}`;
const MARK_RING = '<circle cx="10" cy="10" r="5" fill="none" stroke="#fff" stroke-width="2.5"/>';
const MARK_PEAK = '<path d="M4 15 10 5l6 10z" fill="#fff"/>';
const MARK_BARS = '<path d="M5 14h2V8H5zm4 0h2V5H9zm4 0h2v-4h-2z" fill="#fff"/>';

/**
 * Vietnamese symbols in the markets scenes: a price in thousands of dong
 * (index points for VN30F), the rules each trades under, and what the
 * symbol search lists of it.
 */
const VN_SYMBOLS: Record<string, { start: number; name: string; type: string; exchange: string; market: VNMarket; logo?: string }> = {
  HPG: { start: 27, name: 'Hoa Phat Group', type: 'Stock', exchange: 'HOSE', market: 'hose', logo: demoMark('#b4532a', MARK_PEAK) },
  FPT: { start: 118, name: 'FPT Corporation', type: 'Stock', exchange: 'HOSE', market: 'hose', logo: demoMark('#2f6fb3', MARK_RING) },
  VCB: { start: 61, name: 'Vietcombank', type: 'Stock', exchange: 'HOSE', market: 'hose', logo: demoMark('#2e7d4f', MARK_BARS) },
  PVS: { start: 33, name: 'PetroVietnam Technical Services', type: 'Stock', exchange: 'HNX', market: 'hnx' },
  VN30F2611: { start: 1350, name: 'VN30 futures, November 2026', type: 'Futures', exchange: 'HNX', market: 'vn30f' },
  CFPT2611: { start: 2.4, name: 'FPT covered warrant', type: 'Warrant', exchange: 'HOSE', market: 'hoseFund' },
  E1VFVN30: { start: 24.5, name: 'DCVFMVN30 ETF', type: 'ETF', exchange: 'HOSE', market: 'hoseFund' },
};
const marketOf = (symbol: string): VNMarket => VN_SYMBOLS[symbol]?.market ?? 'hose';
const isVN30F = (symbol: string) => marketOf(symbol) === 'vn30f';

/** The symbols as the symbol search lists them: name, kind, exchange, and a logo for some. */
const VN_LISTED: SymbolInfo[] = Object.entries(VN_SYMBOLS).map(([symbol, { name, type, exchange, logo }]) => ({
  symbol, description: name, type, exchange, logo,
}));

/** A step in thousands of dong: HOSE's by price (10, 50, 100 dong), 10 dong for its funds and warrants, 100 on HNX; 0.1 a point for VN30F. */
const vnStep = (symbol: string, price: number) => {
  const market = marketOf(symbol);
  if (market === 'hoseFund') return 0.01;
  if (market !== 'hose') return 0.1;
  return price >= 50 ? 0.1 : price >= 10 ? 0.05 : 0.01;
};
const onStep = (symbol: string, price: number) => {
  const step = vnStep(symbol, price);
  return Number((Math.round(price / step) * step).toFixed(2));
};

/** Vietnam's clock: UTC+7 all year. */
const VN_OFFSET = 7 * HOUR;
const MINUTE = 60_000;
/** A bar in the trading day: Monday to Friday, in the morning or afternoon session. */
const inSession = (symbol: string, time: number) => {
  const local = new Date(time + VN_OFFSET);
  const day = local.getUTCDay();
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes();
  const open = isVN30F(symbol) ? 8 * 60 + 45 : 9 * 60;
  return day !== 0 && day !== 6 && ((minute >= open && minute < 11 * 60 + 30) || (minute >= 13 * 60 && minute < 14 * 60 + 45));
};

/** 15-minute bars on valid prices, in the sessions only, as a Vietnamese feed sends them. */
function vnBars(symbol: string): OHLCBar[] {
  // A walk over session bars only: no jumps where the night was.
  const all = generateBars(12_000, symbol, 15 * MINUTE, VN_SYMBOLS[symbol]?.start ?? 27);
  const times = all.map((b) => b.time).filter((t) => inSession(symbol, t));
  return generateBars(times.length, symbol, 15 * MINUTE, VN_SYMBOLS[symbol]?.start ?? 27).map((b, i) => ({
    ...b,
    time: times[i],
    open: onStep(symbol, b.open),
    high: onStep(symbol, b.high),
    low: onStep(symbol, b.low),
    close: onStep(symbol, b.close),
    volume: Math.round(b.volume) * 100,
  }));
}

/** The markets scene's chart and library, so a symbol switch can set its market. */
const vnScene: { chart: Chart | null; lib: SceneEnv['lib'] | null } = { chart: null, lib: null };

function applyVNMarket(symbol: string): void {
  const { chart, lib } = vnScene;
  if (!chart || !lib) return;
  const futures = isVN30F(symbol);
  const markets: Record<VNMarket, MarketConfig> = {
    hose: lib.MARKET_HOSE, hoseFund: lib.MARKET_HOSE_ETF, hnx: lib.MARKET_HNX, vn30f: lib.MARKET_VN30F,
  };
  chart.setMarket(markets[marketOf(symbol)]);
  const listed = VN_SYMBOLS[symbol];
  chart.setSymbolInfo({
    symbol,
    description: listed?.name,
    type: listed?.type,
    exchange: listed?.exchange,
    timeZone: 'Asia/Ho_Chi_Minh',
    sessions: [{ start: futures ? '08:45' : '09:00', end: '11:30' }, { start: '13:00', end: '14:45' }],
  });
  // The reference: the close a day of bars back (22 a day), about yesterday's.
  const bars = vnBars(symbol);
  chart.setPriceLimits(bars[bars.length - 26].close);
  // Three weeks of sessions: room for the ceiling and floor lines.
  chart.setVisibleRange(bars[Math.max(0, bars.length - 330)].time, bars[bars.length - 1].time);
}

export const FEATURE_SCENES: FeatureScene[] = [
  {
    id: 'drawings',
    code: `chart.addDrawing({
  type: 'trendLine', name: 'Rising support',   // its name in the object tree
  anchors: [low1, low2],                        // { time, price } each
  style: { text: 'Support', textAlign: 'center', textVAlign: 'bottom' },
})
chart.addDrawingAlert(trendLine, { condition: 'crossing' })
chart.groupDrawings([fib, signpost], 'Swing')
// Kept to the screen: shares of the plot, not a time and a price
chart.addDrawing({ type: 'anchoredNote', anchors: [{ time: 0.04, price: 0.88 }],
  style: { text: 'Double-click this note to type over it' } })
// A level at 70 on the RSI pane: rsi is the id addIndicator returned (getIndicatorPanes() lists them)
chart.addDrawing({ type: 'horizontalLine', paneId: rsi, anchors: [{ time, price: 70 }] })`,
    options: () => ({ symbol: 'DEMO', symbols: ['DEMO', 'ALPHA', 'BETA'], timeframe: '1h' }),
    data: (symbol) => generateBars(600, symbol, HOUR, 240),
    setup: (_widget, chart) => {
      const data = chart.getData();
      if (data.length < 120) return;
      const n = data.length;
      // A retracement of a swing in the middle of the view, its high noted.
      const [low, high] = swings(data, 22, 44, 2, 'low');
      const fib = chart.addDrawing({
        type: 'fibRetracement',
        anchors: [low, high],
        options: { extendLeft: false, extendRight: false, labelPosition: 'right' },
      });
      const post = chart.addDrawing({ type: 'signpost', anchors: [high], style: { text: 'Swing high: watch the 0.618' } });
      if (fib && post) chart.groupDrawings([fib, post], 'Swing');
      // A trend line under the lows, its words on it and its name in the object tree, with an alert on it.
      const line = chart.addDrawing({
        type: 'trendLine',
        name: 'Rising support',
        anchors: [swing(data, n - 80, n - 55, 'low'), swing(data, n - 30, n - 8, 'low')],
        options: { extendRight: true },
        style: { text: 'Support', textAlign: 'center', textVAlign: 'bottom' },
      });
      if (line) chart.addDrawingAlert(line, { condition: 'crossing', message: 'Trend line crossed' });
      // A long position, sized for a 10 000 account risking 1%.
      const entry = data[n - 22];
      chart.addDrawing({
        type: 'riskReward',
        anchors: [
          { time: entry.time, price: entry.close },
          { time: data[n - 3].time, price: entry.close - (high.price - low.price) * 0.2 },
        ],
        options: { accountSize: 10_000, risk: 1, rewardRatio: 2 },
      });
      // Kept to the screen: it stays put while the chart scrolls and zooms under it.
      chart.addDrawing({
        type: 'anchoredNote',
        anchors: [{ time: 0.04, price: 0.88 }],
        style: { text: 'Double-click this note to type over it' },
      });
      // A drawing on an indicator pane follows that pane's scale.
      const rsi = chart.addIndicator('rsi', { period: 14 });
      if (rsi) {
        chart.addDrawing({
          type: 'horizontalLine',
          paneId: rsi,
          anchors: [{ time: data[n - 1].time, price: 70 }],
          style: { color: '#f2a93b', text: 'Overbought', textAlign: 'left', textVAlign: 'top' },
        });
      }
    },
  },
  {
    id: 'indicators',
    code: `chart.addIndicator('bb', { period: 20, stdDev: 2 })
const rsi = chart.addIndicator('rsi')
chart.addIndicator('sma', { period: 9, source: indicatorSource(rsi, 'value') })
chart.addIndicator('macd')`,
    options: (env) => ({
      symbol: 'BTCUSDT',
      timeframe: '15m',
      adapter: env.binance(),
      onReady: (chart) => {
        chart.addIndicator('bb', {});
        chart.addIndicator('ema', {});
        const rsi = chart.addIndicator('rsi', {});
        // RSI's own moving average, drawn in RSI's pane.
        if (rsi) chart.addIndicator('sma', { period: 9, source: `ind:${rsi}:value` });
        chart.addIndicator('macd', {});
      },
    }),
  },
  {
    id: 'trading',
    code: `const broker = new PaperExecutionAdapter({ markPrice })
chart.connectExecution(broker)
chart.placeOrderIntent({ side: 'buy', type: 'limit', price, quantity: 1,
  stopLoss, takeProfit, timeInForce: 'gtc' })
chart.reversePositionIntent(position.id)     // or ⇅ on the line
chart.on('executionFill', (e) => e.payload.pnl)
widget.toggleAccountPanel(true)
widget.setInstantOrders(true)                // Sell and Buy on the chart send at the market`,
    options: () => ({ symbol: 'DEMO', symbols: ['DEMO', 'ALPHA'], timeframe: '15m', trading: true, instantOrders: true }),
    data: (symbol) => generateBars(500, symbol, 15 * 60_000, 2500),
    setup: async (widget, chart, env) => {
      const data = chart.getData();
      const last = data[data.length - 1]?.close;
      if (!last) return;
      const broker = new env.lib.PaperExecutionAdapter({ markPrice: last });
      chart.connectExecution(broker);
      // A short closed at a profit, for the history tab and the fill marks.
      broker.setMarkPrice(last * 1.012);
      await broker.placeOrder({ side: 'sell', type: 'market', price: last * 1.012, quantity: 1 });
      const short = broker.getPositions()[0];
      broker.setMarkPrice(last);
      if (short) await broker.closePosition({ positionId: short.id });
      await broker.placeOrder({ side: 'buy', type: 'market', price: last, quantity: 2 });
      const pos = broker.getPositions()[0];
      if (pos) await broker.modifyPosition({ positionId: pos.id, stopLoss: last * 0.975, takeProfit: last * 1.04 });
      chart.placeOrderIntent({ side: 'buy', type: 'limit', price: last * 0.985, quantity: 1 });
      chart.placeOrderIntent({ side: 'sell', type: 'limit', price: last * 1.02, quantity: 1 });
      widget.toggleAccountPanel(true);
    },
  },
  {
    id: 'workspace',
    code: `const workspace = new ChartWidgetGrid(host, {
  layout: '1x2',
  cells: [{ symbol: 'DEMO' }, { symbol: 'ALPHA', timeframe: '1h' }],
  sync: { crosshair: true, interval: false, symbol: false },
})
workspace.setSync({ time: true })
await workspace.getLayoutSession()?.saveAs('Pair')`,
    options: () => ({ symbols: ['DEMO', 'ALPHA', 'BETA', 'GAMMA'], timeframe: '15m', statusBar: false }),
    data: (symbol) => generateBars(500, symbol, 15 * 60_000, 2500),
    grid: () => ({
      layout: '1x2',
      layoutChoices: ['1x1', '1x2', '2x1', '1+2', '2/1', '2x2', '1/3'],
      cells: [{ symbol: 'DEMO' }, { symbol: 'ALPHA', timeframe: '1h' }, { symbol: 'BETA' }, { symbol: 'GAMMA', timeframe: '4h' }],
      sync: { crosshair: true },
    }),
    gridSetup: (grid) => {
      grid.getWidget(0)?.getChart().addIndicator('ema', { period: 21 });
      grid.getWidget(1)?.getChart().addIndicator('rsi', { period: 14 });
    },
  },
  {
    id: 'navigation',
    code: `chart.setVisibleRangePreset('6M')    // 1D 5D 1M 3M 6M YTD 1Y 5Y All
chart.goToTime(Date.UTC(2025, 0, 1))
chart.setInvertScale(true)
chart.addIndicator('ema', { period: 50 })
chart.addIndicator('ema', { period: 200 })   // as many as you like
const layout = chart.saveState()             // indicators, styles, alerts, drawings`,
    options: () => ({
      symbol: 'DEMO',
      symbols: ['DEMO', 'ALPHA'],
      timeframe: '1d',
      onReady: (chart) => {
        chart.addIndicator('ema', { period: 50 });
        chart.addIndicator('ema', { period: 200 });
      },
    }),
    data: (symbol) => generateBars(1500, symbol, 24 * HOUR, 140),
    setup: (_widget, chart) => {
      chart.setVisibleRangePreset('6M');
    },
  },
  {
    id: 'history',
    code: `// Adapters with fetchHistoryBefore page by themselves
chart.connect({ adapter: new BinanceAdapter(), symbol: 'BTCUSDT', timeframe: '1m', historyPageSize: 500 })

// Or page your own source
chart.setHistoryLoader((before, limit) => api.bars({ end: before, limit }))
chart.on('historyLoad', (e) => console.log(e.payload.state, e.payload.count))

// Any interval: the feed's closest timeframe is resampled
await chart.setTimeframe('7m')`,
    options: (env) => ({
      symbol: 'BTCUSDT',
      symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
      timeframe: '1m',
      adapter: env.binance(),
      historyLimit: 300,
      historyPageSize: 500,
    }),
    setup: (_widget, chart) => {
      // Everything loaded fits on screen, so the next page starts loading at once.
      chart.fitContent();
    },
  },
  {
    id: 'replay',
    code: `widget.toggleReplay()             // pick a start bar on the chart
widget.replayFrom(220)            // or start at a bar directly
// The bar: Speed 0.1×–50× (1× = a bar a second), Select bar, Back to realtime
// Keys: Shift+←/→ step, Space plays or pauses, Esc stops picking
chart.on('replayStep', (e) => e.payload.stepTime)  // the date the bar shows
chart.replayStart({ startIndex: 220, paused: true, interval: 1000, speed: 5 })
chart.replayStart({ steps: bars15m, startIndex: 220 })  // each hour forms in 15m steps
chart.replayStart({ startTime, hideHistory: true, duration: 3500 })  // only the window, in 3.5 s
chart.on('replayComplete', () => chart.replayStop())   // back to the live series
// Signal markers and trade zones show as the replay reaches them`,
    options: () => ({
      symbol: 'DEMO',
      symbols: ['DEMO'],
      timeframe: '1h',
      onReady: (chart) => chart.addIndicator('ema', {}),
    }),
    // 15-minute bars shown as hours: the replay bar can step through them.
    data: (symbol) => generateBars(1600, symbol, HOUR / 4, 120),
    setup: (widget, chart) => {
      const data = chart.getData();
      // Buys and sells across the series: the replay shows each as it reaches it.
      const marks = swings(data, Math.floor(data.length * 0.6), 10, 6, 'low');
      chart.setSignalMarkers(marks.map((m, i) => ({
        id: `swing-${i}`,
        time: m.time,
        price: m.price,
        direction: i % 2 === 0 ? 'long' : 'short',
        confidence: 1,
        source: 'swing',
        label: i % 2 === 0 ? 'BUY' : 'SELL',
      })));
      const [entry, exit] = [marks[2], marks[3]];
      chart.setTradeZones([{
        id: 'trade',
        entryTime: entry.time,
        entryPrice: entry.price,
        exitTime: exit.time,
        exitPrice: exit.price,
        direction: 'long',
        pnl: exit.price - entry.price,
      }]);
      widget.replayFrom(Math.floor(data.length * 0.55));
    },
  },
  {
    id: 'marks',
    code: `// The widget marks the symbol's headlines from its news source
new ChartWidget(host, {
  news: (symbol, limit) => api.headlines(symbol, limit),   // or the adapter's fetchNews
  // newsMarks: false keeps them to the symbol info panel
})

// Marks of your own: earnings, dividends, anything with a time
chart.setMarks([
  { id: 'q3', time: reportedAt, kind: 'earnings', title: 'Q3 earnings', text: 'EPS 1.42 vs 1.31 expected' },
  { id: 'div', time: exDate, kind: 'dividend', title: 'Dividend 0.24 a share' },
])
chart.addMark({ time: haltedAt, title: 'Trading halted', label: 'H', color: '#e5484d' })
chart.on('markClick', (e) => openStory(e.payload.marks))`,
    options: () => ({
      symbol: 'DEMO',
      symbols: ['DEMO', 'ALPHA'],
      timeframe: '1h',
      news: async (symbol) => sampleHeadlines(symbol),
    }),
    data: (symbol) => generateBars(1200, symbol, HOUR, 120),
    setup: (_widget, chart) => {
      const data = chart.getData();
      const at = (back: number) => data[data.length - 1 - back].time;
      chart.setMarks([
        { id: 'q3', time: at(150), kind: 'earnings', title: 'Q3 earnings', text: 'EPS 1.42 vs 1.31 expected' },
        { id: 'div', time: at(96), kind: 'dividend', title: 'Dividend 0.24 a share', text: 'Ex-dividend date' },
        { id: 'split', time: at(58), kind: 'split', title: '4-for-1 split' },
        { id: 'halt', time: at(20), title: 'Trading halted for 15 minutes', label: 'H', color: '#e5484d' },
      ]);
    },
  },
  {
    id: 'compare',
    code: `widget.addCompareSymbol('ETHUSDT', 'scale')   // its price, on a scale of its own
widget.addCompareSymbol('ETHUSDT', 'ratio')   // BTC ÷ ETH, in a pane

// On a bare Chart: the indicators ask for the bars they need
chart.addIndicator('spread', { symbol: 'ETHUSDT', mode: 'ratio' })
chart.on('symbolSeriesRequest', async ({ payload }) =>
  chart.setSymbolSeries(payload.symbol, await adapter.fetchHistory(payload.symbol, '1h', 1000)))`,
    options: (env) => ({
      symbol: 'BTCUSDT',
      symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'],
      timeframe: '1h',
      adapter: env.binance(),
      chartOptions: { highLowLines: true },
    }),
    setup: async (widget) => {
      await widget.addCompareSymbol('ETHUSDT', 'scale');
      await widget.addCompareSymbol('ETHUSDT', 'ratio');
    },
  },
  {
    id: 'bonds',
    code: `new ChartWidget(host, {
  chartOptions: {
    chartType: 'hiLo',
    priceFormat: { denominator: 32, subDenominator: 2 },  // 110'165 = 110 and 16½ 32nds
  },
})
chart.setSymbolInfo({ symbol: 'TNOTE', timeZone: 'America/Chicago', sessions: [{ start: '07:20', end: '14:00' }] })
chart.setExtendedHours(false)   // the regular session only`,
    options: () => ({
      symbol: 'TNOTE',
      symbols: ['TNOTE'],
      timeframe: '30m',
      chartOptions: { chartType: 'hiLo', priceFormat: { denominator: 32, subDenominator: 2 } },
    }),
    data: (symbol) => generateBars(1500, symbol, HOUR / 2, 110),
    setup: (_widget, chart) => {
      chart.setSymbolInfo({ symbol: 'TNOTE', description: '10-year note', timeZone: 'America/Chicago', sessions: [{ start: '07:20', end: '14:00' }] });
    },
  },
  {
    id: 'vnmarket',
    code: `import { MARKET_HOSE, MARKET_VN30F } from '@tradecanvas/chart'

chart.setMarket(MARKET_HOSE)      // steps by price, ±7%, lots of 100, green up and red down
chart.setPriceLimits(27.05)       // the reference price: ceiling 28.9, floor 25.2
chart.roundPrice(27.37)           // 27.35: a 50-dong step between 10,000 and 50,000

chart.setMarket(MARKET_VN30F)     // VN30 futures: 0.1 a point, ±7%, from 8:45
vn30fContracts(Date.now())        // the four listed contracts and their last days

new ChartWidget(host, {           // the symbol search lists names, kinds, exchanges, logos
  symbols: [
    { symbol: 'HPG', description: 'Hoa Phat Group', type: 'Stock', exchange: 'HOSE', logo: '/logos/hpg.svg' },
    { symbol: 'CFPT2611', description: 'FPT covered warrant', type: 'Warrant', exchange: 'HOSE' },
    { symbol: 'VN30F2611', description: 'VN30 futures, November 2026', type: 'Futures', exchange: 'HNX' },
  ],
})`,
    options: () => ({
      symbol: 'HPG',
      symbols: VN_LISTED,
      timeframe: '15m',
      chartOptions: { extendedHours: false },
      onSymbolChange: (symbol) => applyVNMarket(symbol),
    }),
    data: (symbol) => vnBars(symbol),
    setup: (_widget, chart, env) => {
      vnScene.chart = chart;
      vnScene.lib = env.lib;
      applyVNMarket('HPG');
    },
  },
  {
    id: 'priceboard',
    code: `import { detectCandlePatterns } from '@tradecanvas/chart'

chart.addIndicator('candlepatterns')                // arrows and names on the bars
chart.addIndicator('psy', { period: 10 }, 'bottom') // the share of up closes: 25 and 75
chart.addIndicator('vr', { period: 20 }, 'bottom')  // volume of up days against down days
detectCandlePatterns(bars)                          // every pattern found, by name`,
    options: () => ({
      symbol: 'FPT',
      symbols: VN_LISTED,
      timeframe: '15m',
      chartOptions: { extendedHours: false },
    }),
    data: (symbol) => vnBars(symbol),
    setup: (_widget, chart) => {
      chart.addIndicator('candlepatterns', {});
      chart.addIndicator('psy', {}, 'bottom');
      chart.addIndicator('vr', {}, 'bottom');
    },
  },
  {
    id: 'subcent',
    code: `import { ChartWidget } from '@tradecanvas/chart/widget'
import { ja } from '@tradecanvas/chart/widget/locales'

new ChartWidget(host, {
  symbol: 'PEPEUSDT',
  locale: 'ja',
  messages: ja,                          // only the languages you import ship
  chartOptions: { numberLocale: 'ja-JP' },
})`,
    languages: true,
    options: (env) => ({
      symbol: 'PEPEUSDT',
      symbols: ['PEPEUSDT', 'SHIBUSDT', 'BONKUSDT', 'FLOKIUSDT'],
      timeframe: '5m',
      adapter: env.binance(),
      locale: env.language?.code ?? 'vi',
      messages: env.language?.messages,
      watchlist: true,
      chartOptions: { numberLocale: env.language?.numberLocale ?? 'vi-VN' },
    }),
  },
  {
    id: 'looks',
    code: `new ChartWidget(host, { ui: 'terminal' })   // 'graphite' (default) · 'modern' · 'print' · 'studio' · 'terminal' · 'capsule' · 'desk'

widget.setUI({
  preset: 'studio',
  radius: { md: 10 },              // buttons and fields follow the scale
  components: { dialog: 20 },
  density: 'compact',              // compact · comfortable · spacious · airy
  font: { family: "'Manrope', sans-serif", labelCase: 'uppercase' },
  toolbar: 'floating',             // the toolbar as an island
  active: 'solid',                 // tint · solid · underline
  tagRadius: 999,                  // pill price tags on the chart
})`,
    looks: true,
    options: (env) => ({
      symbol: 'DEMO',
      symbols: ['DEMO', 'ALPHA', 'BETA'],
      timeframe: '1h',
      ui: env.airy ? { preset: env.look ?? 'studio', density: 'airy' } : env.look ?? 'studio',
      chartOptions: { highLowLines: true },
      onReady: (chart) => {
        chart.addIndicator('ema', { period: 21 });
        chart.addIndicator('rsi', { period: 14 });
      },
    }),
    data: (symbol) => generateBars(900, symbol, HOUR, 120),
  },
  {
    id: 'overrides',
    code: `chart.applyOverrides({
  'series.candlestick.upColor': '#26a69a',    // every up/down type falls back to it
  'series.candlestick.downColor': '#ef5350',
  'grid.vertical.visible': false,
  'grid.horizontal.style': 'dotted',
  'crosshair.vertical.style': 'solid',
  'lastPrice.style': 'solid',
})
chart.updateIndicatorStyle(macd, { plots: { signal: { lineStyle: 'dashed' } } })
chart.setPaneStyle(macd, { separator: '#f2a93b' })
chart.getStyleValue('series.bar.upColor')     // '#26a69a'`,
    options: () => ({
      symbol: 'DEMO',
      symbols: ['DEMO', 'ALPHA', 'BETA'],
      timeframe: '1h',
      chartOptions: {
        // Colours that read on the dark and the light theme alike.
        overrides: {
          'series.candlestick.upColor': '#26a69a',
          'series.candlestick.downColor': '#ef5350',
          'grid.vertical.visible': false,
          'grid.horizontal.style': 'dotted',
          'crosshair.vertical.style': 'solid',
          'crosshair.horizontal.style': 'solid',
          'lastPrice.style': 'solid',
        },
      },
      onReady: (chart) => {
        chart.addIndicator('ema', { period: 50 });
        const macd = chart.addIndicator('macd', {});
        if (!macd) return;
        chart.updateIndicatorStyle(macd, { plots: { signal: { lineStyle: 'dashed' } } });
        chart.setPaneStyle(macd, { separator: '#f2a93b' });
      },
    }),
    data: (symbol) => generateBars(900, symbol, HOUR, 120),
  },
  {
    id: 'parts',
    code: `new ChartWidget(host, {
  features: {                       // every switch is on until turned off
    'toolbar.replay': false,
    'sidebar.patterns': false,
    'menu.chart.exportData': false,
  },
  drawingMenuItems: ({ id, type }) => [{ label: \`\${type} · \${id}\`, onSelect: copy }],
})
widget.setFeatures({ sidebar: false })     // while running: 141 switches
widget.addToolbarDropdown({ id: 'parts', label: 'Parts', items: () => [...] })
widget.addSidebarButton({ id: 'focus', label: 'Focus', icon: 'eye', onClick })
widget.addStatusBarItem({ id: 'on', text: '138/141', label: 'Switches on' })
widget.addHotkey({ keys: 'Alt+X', label: 'Focus', onPress })   // in the shortcut sheet (?) too
widget.getSlot('chart')                    // a layer of your own over the chart`,
    options: () => ({
      symbol: 'DEMO',
      symbols: ['DEMO', 'ALPHA', 'BETA'],
      timeframe: '1h',
      features: {
        'toolbar.replay': false,
        'sidebar.patterns': false,
        'sidebar.forecasting': false,
        'menu.chart.exportData': false,
      },
      drawingMenuItems: ({ id, type }) => [{
        label: `${type} · ${id}`,
        icon: 'link',
        onSelect: () => void navigator.clipboard?.writeText(id).catch(() => {}),
      }],
      onReady: (chart) => {
        chart.addIndicator('ema', { period: 21 });
        chart.addIndicator('rsi', { period: 14 });
      },
    }),
    data: (symbol) => generateBars(900, symbol, HOUR, 120),
    setup: (widget) => {
      const all = Object.keys(widget.getFeatures()).length;
      const counted = () => `${Object.values(widget.getFeatures()).filter(Boolean).length}/${all}`;
      const status = widget.addStatusBarItem({ id: 'switches', text: counted(), label: 'getFeatures()' });
      const parts = ['sidebar', 'statusBar', 'navigation', 'indicatorLegend', 'toolbar.timeframes', 'menu.chart'] as const;
      widget.addToolbarDropdown({
        id: 'parts',
        label: 'setFeatures',
        icon: 'layers',
        text: 'features',
        items: () => parts.map((name) => ({
          label: name,
          checked: widget.isFeatureOn(name),
          onSelect: () => {
            widget.setFeatures({ [name]: !widget.isFeatureOn(name) });
            status?.setText(counted());
          },
        })),
      });
      // Focus: the toolbar and the status bar go, and come back (the eye, or Alt+X).
      const toggleFocus = (): void => {
        const on = !widget.isFeatureOn('toolbar');
        widget.setFeatures({ toolbar: on, statusBar: on });
        focus?.setActive(!on);
        status?.setText(counted());
      };
      const focus = widget.addSidebarButton({ id: 'focus', label: 'toolbar · statusBar', icon: 'eye', toggle: true, onClick: toggleFocus });
      widget.addHotkey({ keys: 'Alt+X', label: 'toolbar · statusBar', onPress: toggleFocus });
    },
  },
  {
    id: 'markets',
    code: `new ChartWidget(host, {
  adapter: new BinanceAdapter(),        // quotes for every row
  watchlist: {
    lists: [
      { id: 'majors', name: 'Majors', symbols: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT'] },
      { id: 'memes', name: 'Memes', symbols: ['DOGEUSDT', 'PEPEUSDT', 'SHIBUSDT'] },
    ],
  },
})
widget.toggleSymbolInfo(true)           // price, market status, the day, hours
await widget.setTimeframe('100T')       // a bar per 100 trades`,
    options: (env) => ({
      symbol: 'BTCUSDT',
      symbols: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'DOGEUSDT', 'PEPEUSDT', 'SHIBUSDT'],
      timeframe: '1m',
      adapter: env.binance(),
      watchlist: {
        lists: [
          { id: 'majors', name: 'Majors', symbols: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT'] },
          { id: 'memes', name: 'Memes', symbols: ['DOGEUSDT', 'PEPEUSDT', 'SHIBUSDT'] },
        ],
      },
    }),
    setup: (widget) => {
      widget.toggleSymbolInfo(true);
    },
  },
  {
    id: 'bigdata',
    code: `widget.setData(bars)          // the finest series you have
widget.setTimeframe('1h')     // resampled locally, no refetch
await chart.setRenderer('webgl')  // drawn on the GPU`,
    renderers: true,
    options: () => ({
      symbol: 'DEMO',
      symbols: ['DEMO'],
      timeframe: '1m',
      onReady: (chart) => {
        for (const id of ['bb', 'ema', 'rsi', 'macd']) chart.addIndicator(id, {});
      },
    }),
    data: (symbol) => generateBars(200_000, symbol, 60_000, 30_000),
  },
  {
    id: 'heatmap',
    code: `chart.setDepthHeatmapVisible(true)
for (const { time, book } of recordedBooks) {
  chart.pushDepthSnapshot(book, time)
}
await chart.setRenderer('webgl')  // cells on the GPU`,
    renderers: true,
    options: () => ({
      symbol: 'DEMO',
      symbols: ['DEMO'],
      timeframe: '1m',
      // The books are stamped at 1-minute bars.
      timeframes: ['1m'],
      customTimeframes: false,
    }),
    data: (symbol) => generateBars(2_000, symbol, 60_000, 30_000),
    setup: (_widget, chart) => {
      const bars = chart.getData().slice(-HEATMAP_BOOKS);
      if (bars.length === 0) return;
      const book = bookRecorder(bars[0].close * 0.0004);
      chart.setDepthHeatmapConfig({ capacity: HEATMAP_BOOKS });
      for (const bar of bars) chart.pushDepthSnapshot(book(bar.close), bar.time);
      chart.setDepthHeatmapVisible(true);
    },
  },
  {
    id: 'orderflow',
    code: `const widget = new ChartWidget(host, {
  adapter: new BinanceAdapter(),               // a feed with trades, each with who took it
  chartOptions: { chartType: 'footprint' },    // what traded at each price of a bar
  tape: true,                                  // time and sales, a page of the dock
})
widget.openPanel('tape')
const chart = widget.getChart()
chart.on('trades', (e) => e.payload.trades)    // the feed's trades, for your own use`,
    options: (env) => ({
      symbol: 'BTCUSDT',
      symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
      // A feed keeps few trades: on a minute's bars the newest of them fill at once.
      timeframe: '1m',
      adapter: env.binance(),
      chartOptions: { chartType: 'footprint' },
      tape: true,
    }),
    setup: (widget) => {
      widget.openPanel('tape');
    },
  },
  {
    id: 'switching',
    code: `// built in: a 200 ms grace period before the loading veil,
// superseded requests dropped, stale sockets detached
await widget.setSymbol('ETHUSDT')`,
    options: (env) => ({
      symbol: 'ETHUSDT',
      symbols: ['ETHUSDT', 'BTCUSDT', 'SOLUSDT', 'BNBUSDT'],
      timeframe: '15m',
      adapter: env.slowBinance(1200),
      watchlist: true,
    }),
  },
];
