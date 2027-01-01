// The chart in the states a screenshot of a dialog never shows, for the
// browser audit (scripts/audit-scenes.mjs): the price at an order with a
// quote on, a linked grid under the pointer, a replay, compares, Renko, the
// day's limits. Picked by `?scene=` and `?theme=`; the market is made up from
// a fixed seed and stops once loaded, so every run draws the same bars.
import { Chart, MockAdapter, PaperExecutionAdapter, MARKET_HOSE, MARKET_KRX, renderPriceChart, detectFairValueGaps, defineIndicator, IndicatorBase, IndicatorValueMap } from '@tradecanvas/chart';
import { ChartWidget, ChartWidgetGrid } from '@tradecanvas/chart/widget';

/** A widget's width on a page of the docs: wide enough for the dock, narrow enough for a dialog to reach over it. */
const NARROW_HOST = 760;

/** A small seeded generator in place of Math.random: the same bars every time. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
Math.random = seeded(20261101);

const PRICES = { BTCUSDT: 64200, ETHUSDT: 3150, SOLUSDT: 148, BNBUSDT: 585, VNM: 25.35, '005930': 72300 };
const HISTORY = 300;

const params = new URLSearchParams(location.search);
const scene = params.get('scene') ?? 'orderAtPrice';
const theme = params.get('theme') ?? 'dark';
// The widgets' look: `?ui=desk` (Print without it).
const ui = params.get('ui') ?? undefined;
// The widgets' language: `?locale=vi` (English without it).
const locale = params.get('locale') ?? undefined;
const host = document.getElementById('host');

const market = (symbol) => new MockAdapter({ basePrice: PRICES[symbol] ?? 100, volatility: 0.9, tickInterval: 60_000, historySize: HISTORY });

const loaded = (chart) => new Promise((resolve) => {
  const check = () => (chart.getData().length > 50 ? resolve() : setTimeout(check, 30));
  check();
});

/** A widget whose feed stops once its bars are in, so nothing moves while it is looked at. */
/** A coin's logo drawn dark on nothing (an X), as XRP's is. */
const DARK_GLYPH_LOGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15" stroke="#23292f" stroke-width="2.4" stroke-linecap="round"/></svg>')}`;

async function widget(options = {}) {
  const symbol = options.symbol ?? 'BTCUSDT';
  const w = new ChartWidget(host, { symbol, timeframe: '5m', theme, ui, locale, adapter: market(symbol), historyLimit: HISTORY, ...options });
  const chart = w.getChart();
  await loaded(chart);
  chart.disconnectStream();
  return { widget: w, chart };
}

const lastClose = (chart) => chart.getData().at(-1).close;

/** A book round `mid`: 30 levels a side, 4 bp apart, a wall six levels out on each. */
const bookAt = (mid) => ({
  bids: Array.from({ length: 30 }, (_, i) => ({ price: mid - (i + 1) * mid * 0.0004, volume: 2 + ((i * 7) % 11) + (i === 5 ? 30 : 0) })),
  asks: Array.from({ length: 30 }, (_, i) => ({ price: mid + (i + 1) * mid * 0.0004, volume: 2 + ((i * 5) % 13) + (i === 6 ? 26 : 0) })),
});

/**
 * The live book, the volume profile and the heatmap on at once, as /chart has them: books recorded
 * for the last 60 bars and the live one by the axis. `pointAt(price, barsBack)` is the page's point
 * there (barsBack null: in the book's lane), where the audit puts the pointer.
 */
async function bookScene() {
  const s = await widget();
  const bars = s.chart.getData();
  // As /chart turns them on.
  s.chart.setFeatures({ depth: true });
  s.chart.setDepthOverlay({ markBest: true });
  s.chart.setVolumeProfileVisible(true);
  s.chart.setDepthHeatmapVisible(true);
  for (const b of bars.slice(-60)) s.chart.pushDepthSnapshot(bookAt(b.close), b.time);
  s.widget.setDepth(bookAt(bars.at(-1).close));
  const pointAt = (price, barsBack) => {
    const vp = s.chart.viewport.getState();
    const box = s.chart.container.getBoundingClientRect();
    const { min, max } = vp.priceRange;
    const y = vp.chartRect.y + ((max - price) / (max - min)) * vp.chartRect.height;
    const unit = vp.barWidth + vp.barSpacing;
    const x = barsBack === null
      ? vp.chartRect.x + vp.chartRect.width - 30
      : (bars.length - 1 - barsBack) * unit - vp.offset + vp.chartRect.x + vp.barWidth / 2;
    return { x: box.left + x, y: box.top + y };
  };
  // The newest bar rests left of the book's lane: nothing of the book is drawn over it.
  const checks = () => {
    const vp = s.chart.viewport.getState();
    const unit = vp.barWidth + vp.barSpacing;
    const newest = (bars.length - 1) * unit - vp.offset + vp.chartRect.x + vp.barWidth;
    // The lane as the chart draws it: narrower on a phone's plot.
    const lane = vp.chartRect.x + vp.chartRect.width - s.chart.depthLayer.laneWidth(vp);
    return newest < lane ? [] : [`the newest bar (right edge ${Math.round(newest)}) is under the book's lane (from ${Math.round(lane)})`];
  };
  return { ...s, bars, pointAt, checks };
}

const DAY_MS = 86_400_000;

/** Daily bars from the seeded generator: the same every run. */
function dailyBars(count, first = 100) {
  let close = first;
  return Array.from({ length: count }, (_, i) => {
    const open = close;
    const step = first / 25;
    close = Math.max(first / 20, open + (Math.random() - 0.48) * step);
    const high = Math.max(open, close) + (Math.random() * step) / 2;
    const low = Math.min(open, close) - (Math.random() * step) / 2;
    return { time: Date.UTC(2026, 0, 5) + i * DAY_MS, open, high, low, close, volume: 800 + Math.round(Math.random() * 1600) };
  });
}

/** How many of two same-sized canvases' pixels are apart by more than a shade. */
function pixelsApart(a, b) {
  const one = a.getContext('2d').getImageData(0, 0, a.width, a.height).data;
  const other = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
  let apart = 0;
  for (let i = 0; i < one.length; i += 4) {
    if (Math.abs(one[i] - other[i]) > 2 || Math.abs(one[i + 1] - other[i + 1]) > 2 || Math.abs(one[i + 2] - other[i + 2]) > 2) apart++;
  }
  return apart;
}

/** A grid of `count` charts in `layout`: four markets over four intervals, each with its logo. */
async function manyCharts(layout, count) {
  const names = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'];
  const colours = ['#f59e0b', '#6366f1', '#10b981', '#eab308'];
  const disc = (colour) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="${colour}"/></svg>`)}`;
  const symbols = names.map((symbol, i) => ({ symbol, logo: disc(colours[i]) }));
  const intervals = ['1m', '5m', '15m', '1h'];
  const grid = new ChartWidgetGrid(host, {
    layout,
    adapter: (cell) => market(names[cell % names.length]),
    widget: { theme, ui, locale, historyLimit: HISTORY, symbols },
    cells: Array.from({ length: count }, (_, i) => ({ symbol: names[i % names.length], timeframe: intervals[Math.floor(i / names.length) % intervals.length] })),
  });
  await new Promise((r) => setTimeout(r, 400));
  const charts = grid.getWidgets().map((w) => w.getChart());
  await Promise.all(charts.map(loaded));
  for (const c of charts) c.disconnectStream();
  await new Promise((r) => setTimeout(r, 200));
  const checks = () => (charts.length === count ? [] : [`the grid has ${charts.length} charts, not ${count}`]);
  return { grid, chart: charts[0], charts, checks };
}

/** A long with its stop and target, a sell limit and the quote by the last price. */
async function ordersByPrice() {
  const s = await widget({ trading: true });
  const last = lastClose(s.chart);
  const broker = new PaperExecutionAdapter({ markPrice: last });
  s.chart.connectExecution(broker);
  await broker.placeOrder({ side: 'buy', type: 'market', price: last, quantity: 2 });
  const pos = broker.getPositions()[0];
  await broker.modifyPosition({ positionId: pos.id, stopLoss: last * 0.994, takeProfit: last * 1.006 });
  await broker.placeOrder({ side: 'sell', type: 'limit', price: last * 1.0006, quantity: 1 });
  s.chart.setBidAsk({ bid: last * 0.9998, ask: last * 1.0003 });
  s.chart.setHighLowLines(true);
  return s;
}

const SCENES = {
  /** A position and orders around the last price, with the bid and ask on, every price on the axis: lines and tags meet there. */
  async orderAtPrice() {
    const s = await ordersByPrice();
    s.chart.setTradingConfig({ axisPrices: 'always' });
    return s;
  },

  /** The same as it comes: no order's price on the axis, and the position's own on its tag, under the pointer, with no crosshair line through it. */
  async orderPointed() {
    const s = await ordersByPrice();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const manager = s.chart.tradingManager;
    const tag = () => manager.tagRects().find((rect) => rect.key?.startsWith('position:'));
    const rest = tag().width;
    const box = host.querySelector('canvas').parentElement.getBoundingClientRect();
    const checks = () => {
      const problems = [];
      if (!manager.pointed?.startsWith('position:')) problems.push('the position’s tag under the pointer is not the pointed one');
      if (tag().width === rest) problems.push('the position’s tag does not say its price under the pointer');
      if (manager.axisBadgeLines(s.chart.viewport.getState()).length > 0) problems.push('an order’s price is on the axis at rest');
      return problems;
    };
    return { ...s, checks, pointer: () => ({ x: box.left + tag().x + tag().width - 45, y: box.top + tag().y + tag().height / 2 }) };
  },

  /**
   * Instant orders on: Sell and Buy filled, the quantity a press sends between them, a position
   * under them and two indicators' rows below. The − and + take a pointer's press, and a finger's.
   */
  async instantOrders() {
    const s = await widget({ trading: true, instantOrders: true });
    const last = lastClose(s.chart);
    const broker = new PaperExecutionAdapter({ markPrice: last });
    s.chart.connectExecution(broker);
    await broker.placeOrder({ side: 'buy', type: 'market', price: last, quantity: 2 });
    s.chart.setBidAsk({ bid: last * 0.9998, ask: last * 1.0003 });
    for (const id of ['sma', 'ema']) s.chart.addIndicator(id);
    return s;
  },

  /**
   * Orders in each state a broker gives, the account panel open on them: one sent, one working,
   * a triggered stop-limit, and one refused with a long reason. The refused and the sent are faint.
   */
  async orderStates() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    s.chart.setOrders([
      { id: 'sent', side: 'buy', type: 'limit', price: last * 0.996, quantity: 1, state: 'submitted' },
      { id: 'work', side: 'buy', type: 'limit', price: last * 0.992, quantity: 2 },
      { id: 'trig', side: 'sell', type: 'limit', label: 'LIMIT', price: last * 1.004, quantity: 1, state: 'triggered' },
      { id: 'rej', side: 'sell', type: 'stop', price: last * 1.008, stopPrice: last * 1.008, quantity: 3, ocoGroup: 'exit', state: 'rejected', rejectReason: 'Insufficient margin for this order at the trigger price' },
    ]);
    s.widget.toggleAccountPanel(true);
    // Its code loads when first opened: wait for the panel, then show its orders.
    for (let i = 0; i < 50 && !document.querySelector('.tcw-account-tab'); i++) await new Promise((done) => setTimeout(done, 20));
    [...document.querySelectorAll('.tcw-account-tab')].find((tab) => /Orders/.test(tab.textContent ?? ''))?.click();
    return s;
  },

  /**
   * A price step that grew while the chart ran: the symbol gave a step of a
   * hundredth and no precision, two orders were placed on it, and the step is
   * a tenth now. The scale writes one decimal; the orders rest where they
   * were, and their tags and their rows write them whole.
   */
  async priceStepChange() {
    const s = await widget({ trading: true });
    const symbol = s.chart.getSymbol();
    const last = lastClose(s.chart);
    const onHundredths = (price) => Math.floor(price) + 0.37;
    s.chart.setSymbolInfo({ symbol, minTick: 0.01 });
    const orders = [
      { id: 'buy', side: 'buy', type: 'limit', price: onHundredths(last * 0.997), quantity: 1 },
      { id: 'sell', side: 'sell', type: 'limit', price: onHundredths(last * 1.003), quantity: 2 },
    ];
    s.chart.setOrders(orders);
    const before = s.chart.formatPrice(orders[0].price);
    s.chart.setSymbolInfo({ symbol, minTick: 0.1 });
    s.widget.toggleAccountPanel(true);
    // Its code loads when first opened: wait for the panel, then show its orders (the second tab, in any language).
    for (let i = 0; i < 50 && !document.querySelector('.tcw-account-tab'); i++) await new Promise((done) => setTimeout(done, 20));
    host.querySelectorAll('.tcw-account-tab')[1]?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const decimals = (text) => (text.split('.')[1] ?? '').length;
      if (decimals(before) !== 2) problems.push(`a step of a hundredth with no precision wrote ${before}`);
      if (decimals(s.chart.formatPrice(last)) !== 1) problems.push(`the scale writes ${s.chart.formatPrice(last)} on a step of a tenth`);
      if (s.chart.getPriceStep() !== 0.1) problems.push(`the step is ${s.chart.getPriceStep()}`);
      const cells = [...host.querySelectorAll('tbody td')].map((cell) => cell.textContent);
      for (const order of orders) {
        if (s.chart.getOrders().find((kept) => kept.id === order.id)?.price !== order.price) problems.push(`the ${order.id} order moved off its price`);
        const whole = s.chart.formatOrderPrice(order.price);
        if (decimals(whole) !== 2) problems.push(`the ${order.id} order at ${order.price} is written ${whole}`);
        if (!cells.includes(whole)) problems.push(`the account panel does not write the ${order.id} order at ${whole}`);
      }
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * An order from the ticket refused after the ticket was shut: the note that stays, with the
   * button that opens the ticket again and the one that closes it.
   */
  async ticketRefusedShut() {
    const s = await widget({ trading: true, confirmOrders: false, ticketPlace: 'dialog' });
    const last = lastClose(s.chart);
    // A broker that answers late, and refuses.
    class Refusing extends PaperExecutionAdapter {
      placeOrder() {
        return new Promise((_, refuse) => setTimeout(() => refuse(new Error('Insufficient margin for this order')), 150));
      }
    }
    s.chart.connectExecution(new Refusing({ markPrice: last }));
    s.widget.trading.openOrderTicket();
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    for (let i = 0; i < 50 && !document.querySelector('.tcw-ticket-place'); i++) await wait(20);
    document.querySelector('.tcw-ticket-place')?.click();
    document.querySelector('.tcw-order-ticket .tcw-footer-cancel')?.click();
    await wait(400);
    return s;
  },

  /**
   * Trading halted by the host's feed, with a reason and an end: the status bar's red dot and
   * word, and the ticket open on a market order it will not send, saying why.
   */
  async sessionHalted() {
    const s = await widget({ trading: true, confirmOrders: false, ticketPlace: 'dialog' });
    s.chart.setSessionPhase({ phase: 'halted', reason: 'Volatility pause', until: Date.now() + 15 * 60_000 });
    s.widget.trading.openOrderTicket();
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    for (let i = 0; i < 50 && !document.querySelector('.tcw-ticket-place'); i++) await wait(20);
    return s;
  },

  /** Four linked charts; the audit puts the pointer on the first. */
  async linkedGrid() {
    const symbols = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'];
    const grid = new ChartWidgetGrid(host, {
      layout: '2x2',
      sync: { crosshair: true, interval: false, symbol: false },
      adapter: (cell) => market(symbols[cell] ?? 'BTCUSDT'),
      widget: { theme, historyLimit: HISTORY },
      cells: symbols.map((symbol) => ({ symbol, timeframe: '5m' })),
    });
    await new Promise((r) => setTimeout(r, 300));
    const charts = grid.getWidgets().map((w) => w.getChart());
    await Promise.all(charts.map(loaded));
    for (const c of charts) c.disconnectStream();
    return { grid, chart: charts[0], charts };
  },

  /**
   * The symbols' logos in the legends of a grid: a coloured one, one drawn dark
   * on nothing, one from an address no picture may have, and none.
   */
  async legendLogo() {
    const disc = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="#2563eb"/></svg>')}`;
    const symbols = [
      { symbol: 'BTCUSDT', logo: disc },
      { symbol: 'ETHUSDT', logo: DARK_GLYPH_LOGO },
      { symbol: 'SOLUSDT', logo: 'javascript:void(0)' },
      { symbol: 'BNBUSDT' },
    ];
    const grid = new ChartWidgetGrid(host, {
      layout: '2x2',
      adapter: (cell) => market(symbols[cell].symbol),
      widget: { theme, ui, locale, historyLimit: HISTORY, symbols },
      cells: symbols.map(({ symbol }) => ({ symbol, timeframe: '5m' })),
    });
    await new Promise((r) => setTimeout(r, 300));
    const charts = grid.getWidgets().map((w) => w.getChart());
    await Promise.all(charts.map(loaded));
    for (const c of charts) c.disconnectStream();
    await new Promise((r) => setTimeout(r, 100));
    const checks = () => {
      const problems = [];
      const picture = grid.toCanvas({ pixelRatio: 1 });
      if (!picture) return ['the grid gave no picture'];
      try {
        picture.toDataURL();
      } catch {
        problems.push('a logo in a legend left the charts unreadable: they could not be saved as a picture');
      }
      // The coloured disc is on the first chart, in its legend: the picture starts at that chart's plot, with no toolbar over it.
      const corner = picture.getContext('2d').getImageData(0, 0, 48, 40).data;
      let blue = 0;
      for (let i = 0; i < corner.length; i += 4) if (corner[i] < 80 && corner[i + 1] > 70 && corner[i + 1] < 130 && corner[i + 2] > 200) blue++;
      if (blue < 60) problems.push(`the first symbol's logo is not in its legend (${blue} px of it)`);
      return problems;
    };
    return { grid, chart: charts[0], charts, checks };
  },

  /** A grid with the picker open on every arrangement: up to sixteen charts, the last one in reach. */
  async gridPicker() {
    const symbols = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'];
    const grid = new ChartWidgetGrid(host, {
      layout: '2x2',
      adapter: (cell) => market(symbols[cell] ?? 'BTCUSDT'),
      widget: { theme, ui, locale, historyLimit: HISTORY },
      cells: symbols.map((symbol) => ({ symbol, timeframe: '5m' })),
    });
    await new Promise((r) => setTimeout(r, 300));
    const charts = grid.getWidgets().map((w) => w.getChart());
    await Promise.all(charts.map(loaded));
    for (const c of charts) c.disconnectStream();
    host.querySelector('.tcw-grid-layout-btn').click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const picker = host.querySelector('.tcw-grid-picker:not([hidden])');
      if (!picker) return ['the picker did not open'];
      const problems = [];
      const box = picker.getBoundingClientRect();
      if (box.left < 0 || box.top < 0 || box.right > window.innerWidth + 1 || box.bottom > window.innerHeight + 1) problems.push('the picker runs off the screen');
      const last = [...picker.querySelectorAll('[data-layout]')].at(-1);
      last.scrollIntoView({ block: 'nearest' });
      const item = last.getBoundingClientRect();
      if (item.top < box.top - 1 || item.bottom > box.bottom + 1) problems.push(`the last arrangement (${last.dataset.layout}) cannot be scrolled to`);
      return problems;
    };
    return { grid, chart: charts[0], charts, checks };
  },

  /** Twelve charts six across: each one's toolbar in a column a sixth of the screen wide. */
  async gridSixAcross() {
    return manyCharts('2x6', 12);
  },

  /** Sixteen charts, four across and four down: the most a grid holds. */
  async gridSixteen() {
    return manyCharts('4x4', 16);
  },

  /** A grid with its picture menu open: the charts together as an image, a copy, a print or a PDF. */
  async gridPicture() {
    const symbols = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'];
    const grid = new ChartWidgetGrid(host, {
      layout: '1+2',
      adapter: (cell) => market(symbols[cell] ?? 'BTCUSDT'),
      widget: { theme, ui, locale, historyLimit: HISTORY },
      cells: symbols.map((symbol) => ({ symbol, timeframe: '5m' })),
    });
    await new Promise((r) => setTimeout(r, 300));
    const charts = grid.getWidgets().map((w) => w.getChart());
    await Promise.all(charts.map(loaded));
    for (const c of charts) c.disconnectStream();
    const button = host.querySelector('.tcw-grid-picture');
    // On a phone the bar scrolls: the button is at its end.
    button.scrollIntoView({ block: 'nearest', inline: 'end' });
    button.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const menu = host.querySelector('.tcw-context-menu:not([hidden])');
      if (!menu) return ['the picture menu did not open'];
      const problems = [];
      const entries = [...menu.querySelectorAll('[role=menuitem]')];
      if (entries.length !== 4) problems.push(`the picture menu has ${entries.length} entries, 4 are`);
      if (entries.some((entry) => !entry.querySelector('svg'))) problems.push('an entry of the picture menu has no icon');
      const box = menu.getBoundingClientRect();
      if (box.left < 0 || box.top < 0 || box.right > window.innerWidth + 1 || box.bottom > window.innerHeight + 1) problems.push('the picture menu runs off the screen');
      // The picture is the charts' cells, a pixel for a pixel.
      const cells = host.querySelector('.tcw-grid-cells').getBoundingClientRect();
      const picture = grid.toCanvas({ pixelRatio: 1 });
      if (!picture) problems.push('the grid gave no picture');
      else if (Math.abs(picture.width - cells.width) > 1 || Math.abs(picture.height - cells.height) > 1) {
        problems.push(`the picture is ${picture.width}x${picture.height}, the charts ${Math.round(cells.width)}x${Math.round(cells.height)}`);
      }
      return problems;
    };
    return { grid, chart: charts[0], charts, checks };
  },

  /** The toolbar camera's menu open (under "more" where the camera is folded): save, copy, print, PDF, on the screen. */
  async pictureMenu() {
    const s = await widget();
    document.querySelector('.tcw-toolbar [data-tcw-part~="toolbar.screenshot"]').click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const menu = document.querySelector('.tcw-context-menu:not([hidden])');
      if (!menu) return ['the camera menu did not open'];
      const problems = [];
      const entries = [...menu.querySelectorAll('[role=menuitem]')];
      if (entries.length < 3) problems.push(`the camera menu has ${entries.length} entries`);
      if (entries.some((entry) => !entry.querySelector('svg'))) problems.push('an entry of the camera menu has no icon');
      const box = menu.getBoundingClientRect();
      if (box.left < 0 || box.top < 0 || box.right > window.innerWidth + 1 || box.bottom > window.innerHeight + 1) problems.push('the camera menu runs off the screen');
      return problems;
    };
    return { ...s, checks };
  },

  /** The chart saved as an image: the note says so, over the plot and clear of the time axis. */
  async imageSaved() {
    const s = await widget();
    // No file is written: the save is the link's click.
    HTMLAnchorElement.prototype.click = () => {};
    s.widget.saveChartImage();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const toast = document.querySelector('.tcw-toast');
      if (!toast) return ['no note said the image was saved'];
      const axisTop = document.querySelector('.tcw-chart-container').getBoundingClientRect().bottom - 30;
      const box = toast.getBoundingClientRect();
      return box.bottom > axisTop ? [`the note reaches ${Math.round(box.bottom - axisTop)} px into the time axis`] : [];
    };
    return { ...s, checks };
  },

  /** A replay paused part of the way, its bar showing; the status bar says "Replay", not "Live". */
  async replay() {
    const s = await widget();
    s.chart.addIndicator('bb');
    const length = s.chart.getData().length;
    s.widget.replayFrom(length - 120, false);
    s.chart.replaySeekToBar(length - 80);
    s.chart.replayPause();
    const checks = () => {
      const dot = document.querySelector('.tcw-status-dot');
      if (!dot) return [];
      return dot.classList.contains('tcw-replay') && !dot.classList.contains('tcw-connected')
        ? []
        : ['the status bar keeps the live dot in a replay'];
    };
    return { ...s, checks };
  },

  /**
   * The toolbar's switches on and off, and indicators added: a panel's button that is on reads
   * apart from one that is off, and the indicators' count moves no button after it.
   */
  async toolbarStates() {
    const s = await widget();
    // Two switches of the host's on the toolbar, as a panel's button: one on, one off.
    s.widget.addToolbarButton({ id: 'book', label: 'Order book', icon: 'list', toggle: true, side: 'left', onClick: () => {} })?.setActive(true);
    s.widget.addToolbarButton({ id: 'news', label: 'News', icon: 'bell', toggle: true, side: 'left', onClick: () => {} })?.setActive(false);
    const bar = document.querySelector('.tcw-toolbar');
    const after = () => {
      const trigger = bar?.querySelector('[data-role="indicators"]');
      let next = trigger?.nextElementSibling;
      while (next && !next.getClientRects().length) next = next.nextElementSibling;
      return next?.getBoundingClientRect().left ?? null;
    };
    const before = after();
    // Eleven on the price pane: a count of two figures, the widest.
    for (let length = 5; length < 60; length += 5) s.chart.addIndicator('sma', { period: length });
    await new Promise((resolve) => setTimeout(resolve, 200));
    const moved = after();
    const checks = () => {
      const issues = [];
      if (before !== null && moved !== null && Math.abs(moved - before) > 0.5) {
        issues.push(`the indicators' count moved the next button by ${(moved - before).toFixed(1)} px`);
      }
      const badge = bar?.querySelector('[data-role="indicators"] .tcw-badge-count')?.getBoundingClientRect();
      const label = bar?.querySelector('[data-role="indicators"] .tcw-trigger-label');
      const words = label?.getClientRects().length ? label.getBoundingClientRect() : null;
      const ltr = getComputedStyle(bar).direction !== 'rtl';
      if (badge && words && (ltr ? badge.right > words.left + 0.5 : badge.left < words.right - 0.5)) {
        issues.push('the indicators\' count covers the start of its label');
      }
      const on = bar?.querySelector('[data-host-button="book"]');
      const off = bar?.querySelector('[data-host-button="news"]');
      if (on?.getClientRects().length && off?.getClientRects().length
        && getComputedStyle(on).backgroundColor === getComputedStyle(off).backgroundColor) {
        issues.push('a toolbar switch that is on looks as one that is off');
      }
      return issues;
    };
    return { ...s, checks };
  },

  /**
   * A replay over a chart with a live order book and its heatmap: books
   * recorded for the last bars, and a live book coming in while the replay
   * steps. The replayed bars carry none of today's book, and the book at the
   * plot's edge waits for the replay to end.
   */
  async replayDepth() {
    const s = await widget({ features: { depth: true } });
    const bars = s.chart.getData();
    const bookAt = (mid) => ({
      bids: Array.from({ length: 30 }, (_, i) => ({ price: mid - (i + 1) * mid * 0.0004, volume: 2 + ((i * 7) % 11) })),
      asks: Array.from({ length: 30 }, (_, i) => ({ price: mid + (i + 1) * mid * 0.0004, volume: 2 + ((i * 5) % 13) })),
    });
    s.chart.setDepthHeatmapVisible(true);
    s.chart.setDepthOverlay({ markBest: true });
    for (const b of bars.slice(-40)) s.chart.pushDepthSnapshot(bookAt(b.close), b.time);
    const length = bars.length;
    s.widget.replayFrom(length - 120, false);
    s.chart.replaySeekToBar(length - 100);
    s.chart.replayPause();
    for (let i = 0; i < 20; i++) {
      s.chart.replaySeekToBar(length - 100 + i);
      s.widget.setDepth(bookAt(bars.at(-1).close));
    }
    return s;
  },

  /**
   * A symbol compared in percent on the price pane, the scale held in percent
   * for it, and one in a pane of its own. The made-up feed prices every symbol
   * near the chart's own, so the values are BTC-like: the layout is what is
   * looked at, not the prices.
   */
  async compare() {
    const s = await widget();
    await s.widget.addCompareSymbol('ETHUSDT');
    s.chart.addIndicator('compareSymbolPane', { symbol: 'SOLUSDT' });
    return s;
  },

  /**
   * A symbol far below the chart's price, given to the chart on its regular
   * scale: its line is at its own prices, on the left scale fit to it, not
   * its change put onto the chart's price (which read as a price it never
   * had), nor a flat line at the foot of the chart's axis.
   */
  async compareOnPrices() {
    const s = await widget();
    const bars = s.chart.getData();
    const other = bars.map((b) => ({ ...b, open: b.open / 20, high: b.high / 20, low: b.low / 20, close: (b.close / 20) * (1 + Math.sin(b.time / 3e6) * 0.01) }));
    s.chart.addCompareSymbol('ETH', 'ETHUSDT', other, '#f59e0b');
    return s;
  },

  /**
   * Beside the far symbol, the chart's own market on another exchange, a
   * hair over its prices: that line shares the price scale with the bars,
   * the far one keeps the left scale, each tagged on its own side.
   */
  async compareSameMarket() {
    const s = await widget();
    const bars = s.chart.getData();
    const other = bars.map((b) => ({ ...b, open: b.open / 20, high: b.high / 20, low: b.low / 20, close: (b.close / 20) * (1 + Math.sin(b.time / 3e6) * 0.01) }));
    const venue = bars.map((b) => ({ ...b, close: b.close * (1.0015 + Math.sin(b.time / 5e6) * 0.0005) }));
    s.chart.addCompareSymbol('ETH', 'ETHUSDT', other, '#f59e0b');
    s.chart.addCompareSymbol('BTC2', 'BTCUSDT.P', venue, '#38bdf8');
    return s;
  },

  /**
   * A compare line at its prices on a chart scrolled back into its history:
   * the line runs on past the plot's right edge, under the price axis, and
   * its name ends inside the plot, where the axis cut its last letters.
   */
  async compareNameAtEdge() {
    const s = await widget();
    const bars = s.chart.getData();
    const other = bars.map((b) => ({ ...b, open: b.open / 20, high: b.high / 20, low: b.low / 20, close: (b.close / 20) * (1 + Math.sin(b.time / 3e6) * 0.01) }));
    s.chart.addCompareSymbol('ETH', 'ETHUSDT', other, '#f59e0b');
    const vp = s.chart.viewport;
    const { barWidth, barSpacing } = vp.getState();
    vp.scrollBy(-40 * (barWidth + barSpacing));
    s.chart.updateViewportAndRender?.();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const state = vp.getState();
      const unit = state.barWidth + state.barSpacing;
      const lastX = state.visibleRange.to * unit - state.offset + state.chartRect.x + state.barWidth / 2;
      const right = state.chartRect.x + state.chartRect.width;
      // The state this scene is for: the line's last point past the plot's edge.
      return lastX > right ? [] : [`the compare line ends at x ${Math.round(lastX)}, inside the plot (to ${Math.round(right)}): the scene missed its state`];
    };
    return { ...s, checks };
  },

  /**
   * The left scale reading lines of its own, stretched by a drag on it: a
   * compare line at its prices and a compare added on a scale of its own (an
   * indicator), each tagged there with the indicators' value tags off, and
   * the scale's labels giving way to the tags.
   */
  async compareLeftStretched() {
    const s = await widget();
    const bars = s.chart.getData();
    const other = bars.map((b) => ({ ...b, open: b.open / 20, high: b.high / 20, low: b.low / 20, close: (b.close / 20) * (1 + Math.sin(b.time / 3e6) * 0.01) }));
    const third = bars.map((b) => ({ ...b, open: b.open / 25, high: b.high / 25, low: b.low / 25, close: (b.close / 25) * (1 + Math.cos(b.time / 4e6) * 0.015) }));
    s.chart.addCompareSymbol('ETH', 'ETHUSDT', other, '#f59e0b');
    s.chart.setSymbolSeries('SOLUSDT', third);
    s.chart.addIndicator('compareSymbol', { symbol: 'SOLUSDT' }, 'bottom', { scale: 'left' });
    // A drag down the left scale, as a pointer gives it.
    const drag = s.chart.interactionManager.axisDragHandler;
    const x = s.chart.viewport.getState().chartRect.x - 10;
    drag.begin('price', { x, y: 120 });
    drag.move({ x, y: 200 });
    drag.end();
    return s;
  },

  /**
   * A compare line's settings open from its legend row, the colours beside them, over a ratio
   * named by what it takes from what ("BTCUSDT / SOLUSDT") and a symbol on its own scale named
   * by its ticker: the menu and its submenu clear of the legend and the chart's edges.
   */
  /**
   * Each way a symbol is compared, named as the legend names it: a percent line and one on its
   * own scale by the ticker, a ratio by what it takes from what, a correlation of returns by the
   * dialog's name; on a phone the long names end in an ellipsis before the row's buttons.
   */
  async compareLabels() {
    const s = await widget();
    await s.widget.addCompareSymbol('ETHUSDT');
    await s.widget.addCompareSymbol('SOLUSDT', 'ratio');
    await s.widget.addCompareSymbol('XRPUSDT', 'scale');
    await s.widget.addCompareSymbol('ADAUSDT', 'correlationLog');
    return s;
  },

  async compareLegendMenu() {
    const s = await widget();
    await s.widget.addCompareSymbol('ETHUSDT');
    await s.widget.addCompareSymbol('SOLUSDT', 'ratio');
    await s.widget.addCompareSymbol('XRPUSDT', 'scale');
    const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await frames();
    host.querySelector('.tcw-ind-legend-row--compare [data-act="settings"]')?.click();
    await frames();
    host.querySelector('.tcw-context-item[data-id="colour"]')?.click();
    await frames();
    return s;
  },

  /** Renko bricks, with indicators worked out on them and their values on the axis. */
  async renko() {
    const s = await widget();
    s.chart.setChartType('renko');
    s.chart.addIndicator('ema', { period: 21 });
    s.chart.addIndicator('rsi');
    s.chart.setIndicatorValueLabelsVisible(true);
    return s;
  },

  /** A Vietnamese stock with the day's ceiling, floor and reference, an order near the reference. */
  async priceLimits() {
    const s = await widget({ symbol: 'VNM', trading: true });
    s.chart.setMarket(MARKET_HOSE);
    const last = lastClose(s.chart);
    s.chart.setPriceLimits(last);
    const broker = new PaperExecutionAdapter({ markPrice: last });
    s.chart.connectExecution(broker);
    await broker.placeOrder({ side: 'buy', type: 'limit', price: last * 0.999, quantity: 100 });
    return s;
  },

  /** Ichimoku, its cloud the displacement ahead of the latest bar. */
  async ichimoku() {
    const s = await widget();
    s.chart.addIndicator('ichimoku');
    return s;
  },

  /** A Korean share: KRX's steps and limits, red up and blue down, an order near the reference. */
  async krx() {
    const s = await widget({ symbol: '005930', trading: true });
    s.chart.setMarket(MARKET_KRX);
    const last = lastClose(s.chart);
    s.chart.setPriceLimits(last);
    const broker = new PaperExecutionAdapter({ markPrice: last });
    s.chart.connectExecution(broker);
    await broker.placeOrder({ side: 'buy', type: 'limit', price: s.chart.roundPrice(last * 0.995), quantity: 10 });
    return s;
  },

  /** Drawings on indicator panes: a trend line and a box on RSI, a level on MACD, a line on the price pane. */
  async paneDrawings() {
    const s = await widget();
    const rsi = s.chart.addIndicator('rsi');
    const macd = s.chart.addIndicator('macd');
    const bars = s.chart.getData();
    const t = (back) => bars[bars.length - back].time;
    s.chart.addDrawing({ type: 'trendLine', anchors: [{ time: t(90), price: 25 }, { time: t(10), price: 75 }], paneId: rsi });
    s.chart.addDrawing({ type: 'rectangle', anchors: [{ time: t(60), price: 80 }, { time: t(30), price: 60 }], paneId: rsi });
    s.chart.addDrawing({ type: 'horizontalLine', anchors: [{ time: t(40), price: 0 }], paneId: macd });
    s.chart.addDrawing({ type: 'trendLine', anchors: [{ time: t(80), price: bars[bars.length - 80].low }, { time: t(5), price: bars[bars.length - 5].high }] });
    return s;
  },

  /** A trend line selected, its end at the last price: its span's labels meet the last price's tag. */
  async selectedDrawing() {
    const s = await widget();
    const bars = s.chart.getData();
    const back = (n) => bars[bars.length - n];
    const id = s.chart.addDrawing({ type: 'trendLine', anchors: [{ time: back(70).time, price: back(70).low }, { time: back(1).time, price: back(1).close }] });
    s.chart.selectDrawing(id);
    return s;
  },

  /**
   * A drawing selected, and what opens over its toolbar: the intervals' menu from the top bar, or
   * on a phone the drawing tools. The toolbar was a layer above the bars' and lay over them: the
   * rows of a menu under it took no press, and on a phone it covered the tools' button, with its
   * bin alone on a second line once its buttons were a finger's.
   */
  async menuOverSelection() {
    const s = await widget();
    const bars = s.chart.getData();
    const back = (n) => bars[bars.length - n];
    // A line with words: the toolbar at its fullest, with the colour of the words and the box to type them in.
    const id = s.chart.addDrawing({ type: 'trendLine', text: 'Support', anchors: [{ time: back(70).time, price: back(70).low }, { time: back(20).time, price: back(20).close }] });
    s.chart.selectDrawing(id);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const bar = document.querySelector('.tcw-sel-toolbar');
    const middle = (el) => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    };
    const named = (el) => el.getAttribute('aria-label') || el.title || el.textContent.trim().slice(0, 24);
    const before = [];
    const tools = document.querySelector('.tcw-sidebar-fab');
    const phone = tools !== null && tools.offsetWidth > 0;
    // The tools' button itself, while the tools are shut: the toolbar waits beside it.
    if (phone && !tools.contains(middle(tools))) before.push('the drawing tools button is under the toolbar of the selected drawing');
    (phone ? tools : document.querySelector('[data-role="timeframes"]')).click();
    await new Promise((resolve) => setTimeout(resolve, 400));
    const checks = () => {
      if (!bar || bar.hidden) return ['the toolbar of the selected drawing is not shown'];
      const problems = [...before];
      const box = bar.getBoundingClientRect();
      const buttons = [...bar.querySelectorAll('button')].filter((b) => !b.hidden);
      const tallest = Math.max(...buttons.map((b) => b.getBoundingClientRect().height));
      // On one line: a button and the bar's own padding, not two rows of them.
      if (box.height > tallest * 1.5) problems.push(`the toolbar of the selected drawing is ${Math.round(box.height)} px tall: its ${buttons.length} buttons are on more than one line`);
      if (box.left < 0 || box.right > window.innerWidth + 0.5) problems.push('the toolbar of the selected drawing runs off the chart');
      if (!buttons.some((b) => b.dataset.action === 'delete') || !buttons.some((b) => b.dataset.action === 'more')) problems.push('the toolbar of the selected drawing lost its menu or its bin');
      // Under the top bar, whose menus open over the chart, on every size; and where they meet, below.
      const layer = (el) => Number(getComputedStyle(el).zIndex);
      const topBar = document.querySelector('.tcw-toolbar');
      if (!(layer(bar) < layer(topBar))) problems.push(`the toolbar of the selected drawing is on layer ${layer(bar)}, the top bar on ${layer(topBar)}: its menus open under it`);
      // What opened is over the toolbar: none of its controls has the toolbar at its middle.
      const opened = [...document.querySelectorAll('.tcw-dropdown button, .tcw-sidebar-open .tcw-sidebar-btn')].filter((el) => el.getBoundingClientRect().width > 0);
      if (opened.length === 0) problems.push('nothing opened over the chart');
      for (const el of opened) {
        const hit = middle(el);
        if (hit && bar.contains(hit)) problems.push(`"${named(el)}" is under the toolbar of the selected drawing`);
      }
      return problems;
    };
    return { ...s, checks };
  },

  /** Long/Short Positions played over the bars: a long selected (its four handles), a short, one running past the last bar. */
  async positions() {
    const s = await widget();
    const bars = s.chart.getData();
    const back = (n) => bars[bars.length - n];
    const position = (from, to, stopBy) => s.chart.addDrawing({
      type: 'riskReward',
      anchors: [{ time: back(from).time, price: back(from).close }, { time: to > 0 ? back(to).time : back(1).time + -to * 60_000, price: back(from).close * stopBy }],
    });
    const long = position(150, 90, 0.997);
    position(80, 30, 1.003);
    position(20, -15, 0.998);
    s.chart.selectDrawing(long);
    return s;
  },

  /** A trend line selected in the RSI pane: its span on the pane's own axis. */
  async selectedPaneDrawing() {
    const s = await widget();
    const rsi = s.chart.addIndicator('rsi');
    const bars = s.chart.getData();
    const t = (back) => bars[bars.length - back].time;
    const id = s.chart.addDrawing({ type: 'trendLine', anchors: [{ time: t(80), price: 30 }, { time: t(20), price: 70 }], paneId: rsi });
    s.chart.selectDrawing(id);
    return s;
  },

  /** Overlays and panes, their values tagged on the axes. */
  async indicators() {
    const s = await widget();
    for (const period of [9, 21, 55]) s.chart.addIndicator('ema', { period });
    s.chart.addIndicator('vwap');
    s.chart.addIndicator('macd');
    s.chart.addIndicator('rsi');
    s.chart.setIndicatorValueLabelsVisible(true);
    return s;
  },

  /**
   * A look with no blocks of colour: the last price's tag in the ink with the ground's colour for its text, the
   * indicators' value tags outlined, the grid ruled where a day begins.
   */
  async paperLook() {
    const s = await widget();
    for (const period of [9, 21, 55]) s.chart.addIndicator('ema', { period });
    s.chart.addIndicator('macd');
    s.chart.addIndicator('rsi');
    s.chart.setIndicatorValueLabelsVisible(true);
    const { background, text } = s.chart.getTheme();
    s.chart.applyOverrides({
      'lastPrice.labelBackground': text,
      'lastPrice.labelTextColor': background,
      'axis.price.valueTagsOutlined': true,
      'grid.vertical.periodsOnly': true,
    });
    return s;
  },

  /** Marks along the foot of the price pane: the host's own, and the widget's headlines, some sharing a badge. */
  async marks() {
    // The headlines are asked for before the bars are in: they wait for them.
    let barsIn;
    const bars = new Promise((resolve) => { barsIn = resolve; });
    const s = await widget({
      news: async () => {
        const data = await bars;
        return [0, 0, 1, 14, 15, 40].map((back, i) => ({ id: `h${i}`, title: `Headline ${i + 1} about the price of this thing`, time: data[data.length - 1 - back].time + i * 1000, source: 'Wire', url: `https://example.com/${i}` }));
      },
    });
    const data = s.chart.getData();
    const at = (back) => data[data.length - 1 - back].time;
    barsIn(data);
    // The headlines are on the chart before the scene is shot.
    await new Promise((resolve) => setTimeout(resolve, 50));
    s.chart.setMarks([
      { id: 'e', time: at(60), kind: 'earnings', title: 'Q3 earnings', text: 'EPS 1.42 vs 1.31 expected' },
      { id: 'd', time: at(30), kind: 'dividend', title: 'Dividend 0.24 a share' },
      { id: 'x', time: at(8), title: 'Trading halted', label: 'H', color: '#e5484d' },
    ]);
    s.chart.addIndicator('rsi');
    return s;
  },

  /** Tags, bubbles and marks: a Long/Short at rest and one selected, a note, a callout, a level under a scale figure, a mark under the pointer. */
  async drawingTags() {
    const s = await widget();
    const data = s.chart.getData();
    const { from } = s.chart.getVisibleTimeRange();
    const first = data.findIndex((bar) => bar.time >= from);
    const step = Math.max(2, Math.floor((data.length - first) / 12));
    const at = (k, off = 0) => ({ time: data[Math.min(data.length - 1, first + k * step)].time, price: data[Math.min(data.length - 1, first + k * step)].close * (1 + off) });
    s.chart.addDrawing({ type: 'riskReward', anchors: [at(1), { ...at(3), price: at(1).price * 0.995 }] });
    const picked = s.chart.addDrawing({ type: 'riskReward', anchors: [at(5), { ...at(7), price: at(5).price * 1.005 }] });
    s.chart.addDrawing({ type: 'callout', anchors: [at(8), at(8, 0.012)], style: { text: 'Breakout' } });
    s.chart.addDrawing({ type: 'note', anchors: [at(9, -0.012)], style: { text: 'Note', color: '#f2a93b' } });
    s.chart.addDrawing({ type: 'horizontalLine', anchors: [at(10, -0.006)] });
    s.chart.setMarks([
      { id: 'e', time: at(2).time, kind: 'earnings', title: 'Q3 earnings', text: 'EPS 1.42 vs 1.31 expected' },
      { id: 'n', time: at(6).time, kind: 'news', title: 'A headline about this market' },
      { id: 'd', time: at(9).time, kind: 'dividend', title: 'Dividend 0.24 a share' },
    ]);
    s.chart.selectDrawing(picked);
    return s;
  },

  /** Ranges and measures scrolled off the plot, their labels gone with them; a line still on it. */
  async drawingsLeftBehind() {
    const s = await widget();
    const data = s.chart.getData();
    const at = (i) => ({ time: data[i].time, price: data[i].close });
    s.chart.scrollToEnd();
    const { from } = s.chart.getVisibleTimeRange();
    const first = data.findIndex((bar) => bar.time >= from);
    const behind = Math.max(0, first - 40);
    for (const type of ['dateRange', 'priceRange', 'measure', 'infoLine', 'dateAndPriceRange', 'forecast']) {
      s.chart.addDrawing({ type, anchors: [at(behind), at(behind + 12)] });
    }
    s.chart.addDrawing({ type: 'trendLine', anchors: [at(first + 5), at(first + 20)] });
    return s;
  },

  /** Older bars on view, the newest off the plot: the way back to it stands in the corner, over the marks' row. */
  async olderBars() {
    const s = await widget();
    const data = s.chart.getData();
    s.chart.addIndicator('rsi');
    s.chart.scrollBars(-Math.round(data.length / 2));
    const shown = s.chart.getVisibleTimeRange();
    s.chart.setMarks([{ id: 'x', time: shown.to, title: 'Trading halted', label: 'H', color: '#e5484d' }]);
    const checks = () => (document.querySelector('.tcw-to-latest:not([hidden])') ? [] : ['no way back to the newest bar']);
    return { ...s, checks };
  },

  /** The book, the volume profile and the heatmap on at once; the pointer on a level of the book: its readout. */
  async bookLane() {
    const s = await bookScene();
    const wall = bookAt(s.bars.at(-1).close).asks[6].price;
    return { ...s, pointer: () => s.pointAt(wall, null) };
  },

  /** The same, the pointer on a heatmap cell twenty bars back: its readout, with the book's time. */
  async heatmapCell() {
    const s = await bookScene();
    const bar = s.bars.at(-21);
    return { ...s, pointer: () => s.pointAt(bookAt(bar.close).bids[5].price, 20) };
  },

  /**
   * A book fed by a snapshot and numbered deltas, with the ladder open, that then missed a change:
   * the book, the heatmap and the ladder are drawn faint while it waits for a snapshot.
   */
  async staleBook() {
    const s = await widget({ trading: true, depthLadder: true, features: { depth: true } });
    const bars = s.chart.getData();
    s.chart.setDepthOverlay({ markBest: true });
    s.chart.setDepthHeatmapVisible(true);
    for (const b of bars.slice(-40)) s.chart.pushDepthSnapshot(bookAt(b.close), b.time);
    const book = bookAt(bars.at(-1).close);
    s.widget.setBookSnapshot({ seq: 100, ...book });
    s.widget.applyBookDelta({ seq: 101, bids: [{ price: book.bids[0].price, volume: 40 }] });
    s.widget.openPanel('depthLadder');
    await new Promise((done) => requestAnimationFrame(() => done()));
    // Change 102 never came.
    s.widget.applyBookDelta({ seq: 103, bids: [{ price: book.bids[1].price, volume: 0 }] });
    const checks = () => {
      const problems = [];
      if (!s.chart.getBookState().stale) problems.push('the book is not out of date after a gap');
      if (!document.querySelector('.tcw-ladder[data-stale]')) problems.push('the ladder is not dimmed');
      return problems;
    };
    return { ...s, checks };
  },

  /** The order book on the plot with trading off: per-level bars and the best bid and ask marked. */
  async depth() {
    const s = await widget({ chartOptions: { features: { trading: false, depth: true }, depthOverlay: { mode: 'level', markBest: true, maxWidth: 140 }, rightMargin: 14 } });
    const last = lastClose(s.chart);
    const step = last * 0.0004;
    // Rows two levels tall, starting half a level below a multiple: the way a footprint's cells are.
    s.chart.setDepthOverlay({ rowSize: step * 2, rowOrigin: -step / 2 });
    const level = (i, side) => ({ price: last + side * (i + 1) * step, volume: 1 + ((i * 7) % 5) + (i === 6 ? 14 : 0) });
    const levels = Array.from({ length: 24 }, (_, i) => i);
    s.chart.setDepthData({ bids: levels.map((i) => level(i, -1)), asks: levels.map((i) => level(i, 1)) });
    return s;
  },

  /** Daily bars panned back to a spring three years ago: months on view and no January, so the year is the date tag's. */
  async historyDaily() {
    const s = await widget({ timeframe: '1d', adapter: new MockAdapter({ basePrice: 100, volatility: 0.9, tickInterval: 86_400_000, historySize: 1500 }), historyLimit: 1500 });
    const year = new Date(s.chart.getData().at(-1).time).getUTCFullYear() - 3;
    s.chart.setVisibleRange(Date.UTC(year, 2, 1), Date.UTC(year, 6, 1));
    return s;
  },

  /** Hourly bars panned back a few days into an earlier month: days on view and no month, so the tag gives month and year. */
  async historyHourly() {
    const s = await widget({ timeframe: '1h', adapter: new MockAdapter({ basePrice: 100, volatility: 0.9, tickInterval: 3_600_000, historySize: 1500 }), historyLimit: 1500 });
    const data = s.chart.getData();
    s.chart.setVisibleRange(data[200].time, data[300].time);
    return s;
  },

  /** A page of the host's own open in the dock, after the built-in ones: the dock's header over the host's element. */
  async dockPage() {
    const s = await widget({ watchlist: true, symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'] });
    const figures = document.createElement('dl');
    figures.style.cssText = 'display:grid;grid-template-columns:1fr auto;gap:8px 16px;margin:0;padding:12px 16px;font-variant-numeric:tabular-nums';
    for (const [label, value] of [['P/E', '12.4'], ['EPS', '5,180'], ['ROE', '18.2%'], ['Dividend yield', '2.1%'], ['Market cap', '1.2T']]) {
      const dt = document.createElement('dt');
      dt.textContent = label;
      dt.style.color = 'var(--tcw-text-muted)';
      const dd = document.createElement('dd');
      dd.textContent = value;
      dd.style.margin = '0';
      figures.append(dt, dd);
    }
    s.widget.addDockPage({ id: 'figures', label: 'Key figures', icon: 'table', element: figures });
    s.widget.openPanel('figures');
    return s;
  },

  /** The watchlist open on daily bars with no quotes: the chart's own row shows the day's move, not the move since its first bar. */
  async watchlistOwnRow() {
    const s = await widget({
      timeframe: '1d',
      adapter: new MockAdapter({ basePrice: 100, volatility: 0.9, tickInterval: 86_400_000, historySize: 150 }),
      historyLimit: 150,
      symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
      watchlist: { quotes: false },
    });
    s.widget.openPanel('watchlist');
    // The row is filled on the watchlist's tick, once a second.
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return s;
  },

  /**
   * The watchlist with quotes the host pushes, sorted by its change: long pairs in a narrow panel
   * (a name drops its quote whole, never "DOGE/US…"), prices written in their feed's decimals, and
   * columns that stay put when a price ticks shorter.
   */
  async watchlistQuotes() {
    const symbols = ['DOGEUSDT', 'XRPUSDT', 'BTCUSDT', 'NEARUSDT', '1000SHIBUSDT', 'AAPL'];
    const s = await widget({ symbols, watchlist: { quotes: false } });
    s.widget.openPanel('watchlist');
    const quotes = [
      { symbol: 'DOGEUSDT', last: 0.1632, prevClose: 0.1601 },
      { symbol: 'XRPUSDT', last: 2.1873, prevClose: 2.2401 },
      { symbol: 'BTCUSDT', last: 104_250.5, prevClose: 103_100 },
      { symbol: 'NEARUSDT', last: 60.21, prevClose: 61.9 },
      { symbol: '1000SHIBUSDT', last: 0.01354, prevClose: 0.01321 },
      { symbol: 'AAPL', last: 231.4, prevClose: 229.85 },
    ];
    s.widget.setQuotes(quotes);
    document.querySelector('.tcw-watchlist-sort')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const cellsOf = () => [...document.querySelectorAll('.tcw-watchlist-row .tcw-watchlist-price')].map((el) => el.getBoundingClientRect().left);
    const before = cellsOf();
    // A price that ticks shorter: the columns hold.
    s.widget.setQuotes([{ symbol: 'BTCUSDT', last: 9.5, prevClose: 9.3 }]);
    s.widget.setQuotes([{ symbol: 'BTCUSDT', last: 104_250.5, prevClose: 103_100 }]);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = cellsOf();
    const checks = () => {
      const issues = [];
      const rows = [...document.querySelectorAll('.tcw-watchlist-row')];
      if (rows.length !== symbols.length) return [`${rows.length} rows of ${symbols.length}`];
      for (const row of rows) {
        const ticker = row.querySelector('.tcw-watchlist-ticker');
        const base = row.querySelector('.tcw-watchlist-base');
        const quote = row.querySelector('.tcw-watchlist-quote');
        if (base && base.scrollWidth > base.clientWidth + 1) issues.push(`${row.dataset.symbol}: its base is cut`);
        if (quote && ticker) {
          const t = ticker.getBoundingClientRect();
          const q = quote.getBoundingClientRect();
          const onLine = q.top < t.bottom - 1;
          if (onLine && (q.right > t.right + 0.5 || q.left < t.left - 0.5)) issues.push(`${row.dataset.symbol}: its quote is cut`);
        }
      }
      const changes = rows.map((row) => parseFloat(row.querySelector('.tcw-watchlist-change').textContent.replace(/[^0-9.+-]/g, '')));
      if (changes.some((c, i) => i > 0 && c > changes[i - 1])) issues.push(`not sorted by change: ${changes.join(' ')}`);
      if (document.querySelector('.tcw-watchlist-sort')?.getAttribute('aria-pressed') !== 'true') issues.push('the sort button does not show it is on');
      // A quote goes from every row of it or from none: "NEAR" among "AVAX/USDT" read as a row unlike the rest.
      const quoteShown = new Map();
      for (const quote of document.querySelectorAll('.tcw-watchlist-quote')) {
        const ticker = quote.closest('.tcw-watchlist-ticker').getBoundingClientRect();
        const box = quote.getBoundingClientRect();
        const shown = box.width > 1 && box.top < ticker.bottom - 1;
        const seen = quoteShown.get(quote.textContent);
        if (seen !== undefined && seen !== shown) issues.push(`${quote.textContent} shows on some rows and not on others`);
        quoteShown.set(quote.textContent, shown);
      }
      if (before.some((x, i) => Math.abs(x - after[i]) > 0.5)) issues.push('the price column moved when a price ticked shorter');
      return issues;
    };
    return { ...s, checks };
  },

  /** A position with no stop-loss or take-profit, and one with only a stop: SL and TP buttons on the entries' tags. */
  async positionAddStops() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    const broker = new PaperExecutionAdapter({ markPrice: last });
    s.chart.connectExecution(broker, { brackets: 'event' });
    await broker.placeOrder({ side: 'buy', type: 'market', price: last, quantity: 1 });
    await broker.placeOrder({ side: 'sell', type: 'market', price: last, quantity: 2, stopLoss: last * 1.004 });
    return s;
  },

  /**
   * A long with three take-profit levels on an account held against its
   * margin: the second level pressed on its line and dragged up, not yet let
   * go (the line where it is dragged to, faint where it was), and the margin
   * level in the account panel's totals.
   */
  async levelDrag() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    // Money for the three it buys and a little to spare, at whatever the price is today: with ten
    // thousand the order was refused once the feed's price had drifted over 66,666.
    const leverage = 20;
    const balance = Math.round(((3 * last) / leverage) * 1.08);
    const broker = new PaperExecutionAdapter({ markPrice: last, balance, leverage, marginCallLevel: 1, stopOutLevel: 0.5 });
    s.chart.connectExecution(broker);
    const levels = [1.002, 1.004, 1.006].map((by) => ({ price: last * by, quantity: 1 }));
    await broker.placeOrder({ side: 'buy', type: 'market', price: last, quantity: 3, stopLoss: last * 0.996, takeProfits: levels });
    s.widget.toggleAccountPanel(true);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    // Where the second level's line is on the page: the plot's own scale, read as the chart drew it.
    const view = s.chart.viewport.getState();
    // The chart's own box takes the press: on a phone the Sell and Buy buttons lie over these lines' left end.
    const plot = host.querySelector('canvas').parentElement;
    const box = plot.getBoundingClientRect();
    const yOf = (price) => box.top + view.chartRect.y + ((view.priceRange.max - price) / (view.priceRange.max - view.priceRange.min)) * view.chartRect.height;
    const x = box.left + view.chartRect.x + view.chartRect.width * 0.3;
    const from = yOf(levels[1].price);
    const to = yOf(last * 1.005);
    const send = (type, y) => plot.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1, bubbles: true, cancelable: true }));
    send('mousedown', from);
    send('mousemove', (from + to) / 2);
    send('mousemove', to);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const drag = s.chart.tradingManager.dragHandler.getDragState();
      if (!drag || drag.sourceType !== 'level' || drag.level !== 1) problems.push('the press on the second take-profit level did not take its line');
      // Nothing is sent before the line is let go.
      const held = broker.getPositions()[0]?.takeProfits?.map((level) => level.price);
      if (JSON.stringify(held) !== JSON.stringify(levels.map((level) => level.price))) problems.push('a level moved in the account before it was let go');
      if (!/Margin level/.test(host.textContent) && !locale) problems.push('the account panel does not write the margin level');
      return problems;
    };
    // The account too, for whoever looks further by hand: a price that calls its margin, a stop-out.
    return { ...s, broker, checks };
  },

  /**
   * An order the account refuses, placed from the ticket: the ticket stays, with what was typed
   * and why. It shut as it placed, and the refusal was a note that was gone in three seconds. A
   * Buy is valued at the ask.
   */
  async ticketRefused() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    // Money for a fraction of one: five are refused for want of margin.
    const broker = new PaperExecutionAdapter({ markPrice: last, balance: 1000, leverage: 1 });
    s.chart.connectExecution(broker);
    s.chart.setBidAsk({ bid: last * 0.9998, ask: last * 1.0003 });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-quote-buy')?.click();
    const quantity = host.querySelector('.tcw-order-ticket input[type=number]');
    if (quantity) {
      quantity.value = '5';
      quantity.dispatchEvent(new Event('input'));
    }
    host.querySelector('.tcw-ticket-place')?.click();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const checks = () => {
      const ticket = host.querySelector('.tcw-order-ticket');
      if (!ticket || ticket.closest('.tcw-modal-backdrop')?.hidden) return ['the ticket shut on an order the account refused'];
      const problems = [];
      if (!ticket.querySelector('.tcw-ticket-problems')?.textContent.trim()) problems.push('the ticket does not say why the order was refused');
      if (ticket.querySelector('input[type=number]')?.value !== '5') problems.push('the ticket lost the quantity that was typed');
      const place = ticket.querySelector('.tcw-ticket-place');
      if (!place || place.disabled) problems.push('the ticket cannot place the order again once it is changed');
      if (s.chart.getPositions().length > 0) problems.push('the refused order opened a position');
      return problems;
    };
    return { ...s, broker, checks };
  },

  /**
   * A long and a waiting order of BTCUSDT, and the chart moved on to ETHUSDT, where another order
   * waits: only ETH's order is drawn on ETH's bars, and the account panel keeps the long, names
   * its symbol and gives it no price or profit of ETH's. The long stayed on the chart of the
   * other symbol, its profit worked out from that symbol's price.
   */
  async ordersBySymbol() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    // Money for both symbols' orders, whatever the day's price.
    const broker = new PaperExecutionAdapter({ markPrice: last, balance: last * 20 });
    s.chart.connectExecution(broker);
    broker.setMarkPrice(last, undefined, 'BTCUSDT');
    s.chart.placeOrderIntent({ side: 'buy', type: 'market', price: last, quantity: 1, stopLoss: s.chart.roundPrice(last * 0.99) });
    s.chart.placeOrderIntent({ side: 'sell', type: 'limit', price: s.chart.roundPrice(last * 1.01), quantity: 1 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    await s.widget.setSymbol('ETHUSDT');
    await new Promise((resolve) => {
      const check = () => (s.chart.getSymbol() === 'ETHUSDT' && s.chart.getData().length > 50 ? resolve() : setTimeout(check, 30));
      check();
    });
    s.chart.disconnectStream();
    // ETH's own price, named: it is no price of BTC's, and fills or stops nothing of it.
    const eth = lastClose(s.chart);
    broker.setMarkPrice(eth * 0.98, undefined, 'ETHUSDT');
    broker.setMarkPrice(eth, undefined, 'ETHUSDT');
    s.chart.placeOrderIntent({ side: 'buy', type: 'limit', price: s.chart.roundPrice(eth * 0.995), quantity: 2 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    s.widget.toggleAccountPanel(true);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const held = s.chart.getPositions();
      if (held.length !== 1 || held[0].symbol !== 'BTCUSDT') problems.push('the account does not hold the long of BTCUSDT, named, while ETHUSDT is shown');
      if (broker.getAccount().unrealisedPnl !== 0) problems.push('the long of BTCUSDT was valued at a price of ETHUSDT');
      const engine = s.chart.tradingManager;
      if (engine.getPositions().length > 0) problems.push('a position of BTCUSDT is drawn on the bars of ETHUSDT');
      const drawn = engine.getOrders();
      if (drawn.length !== 1 || drawn[0].symbol !== 'ETHUSDT') problems.push(`the chart of ETHUSDT draws ${drawn.length} order(s), not the one of its own`);
      if (s.chart.getOrders().length !== 2) problems.push('the account does not keep the orders of both symbols');
      const row = [...(host.querySelector('.tcw-account tbody tr')?.cells ?? [])].map((cell) => cell.textContent);
      if (row[0] !== 'BTCUSDT') problems.push(`the account panel does not name the symbol of the long's row (${row[0]})`);
      if (row[4] !== '—' || row[7] !== '—') problems.push(`the account panel gives the long of BTCUSDT a price or a profit on ETHUSDT (${row[4]}, ${row[7]})`);
      return problems;
    };
    return { ...s, broker, checks };
  },

  /**
   * A limit order that the paper account fills in parts, two of its five
   * filled: its tag reads 2/5, the position it is building beside it, and
   * its row in the account panel's orders.
   */
  async partFill() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    const broker = new PaperExecutionAdapter({ markPrice: last, fillSize: 2 });
    s.chart.connectExecution(broker);
    const limit = last * 0.997;
    await broker.placeOrder({ side: 'buy', type: 'limit', price: limit, quantity: 5, stopLoss: last * 0.992 });
    // The price comes to its limit once, and goes back: one part fills, the rest waits.
    broker.setMarkPrice(limit);
    broker.setMarkPrice(last);
    s.widget.toggleAccountPanel(true);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    // The panel's second tab is its orders, in any language.
    host.querySelectorAll('[role=tab]')[1]?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const order = s.chart.getOrders()[0];
      if (!order || order.filledQuantity !== 2 || order.quantity !== 5) problems.push('the chart does not hold the order with two of its five filled');
      if (s.chart.getPositions()[0]?.quantity !== 2) problems.push('the part that filled is not a position of two');
      if (!locale && ![...host.querySelectorAll('tbody td')].some((cell) => cell.textContent === '2 / 5')) problems.push('the account panel does not write 2 / 5 in the order\'s row');
      return problems;
    };
    return { ...s, broker, checks };
  },

  /**
   * Fills as a broker tells them: one of an order and one that closed a
   * position, marked on their bars; the two a split restated the position
   * with, listed as adjustments and not marked; and the close told a second
   * time with its id, as from the broker's history, which is no fifth fill.
   */
  async fillAdjustments() {
    const s = await widget({ trading: true });
    const bars = s.chart.getData();
    const at = (back) => bars[bars.length - back];
    const closed = { id: 't2', orderId: 'o2', side: 'sell', price: at(30).high, quantity: 1, time: at(30).time, reason: 'close', pnl: 12.5 };
    s.chart.addFill({ id: 't1', orderId: 'o1', side: 'buy', price: at(40).low, quantity: 2, time: at(40).time, reason: 'order' });
    s.chart.addFill(closed);
    s.chart.addFill({ id: 'r1', orderId: 'x1', side: 'sell', price: at(20).close, quantity: 1, time: at(20).time, reason: 'adjustment' });
    s.chart.addFill({ id: 'r2', orderId: 'x2', side: 'buy', price: at(20).low, quantity: 2, time: at(20).time, reason: 'adjustment' });
    s.chart.addFill({ ...closed });
    s.widget.toggleAccountPanel(true);
    // Its code loads when first opened: wait for the panel, then show its fills (the third tab, in any language).
    for (let i = 0; i < 50 && !document.querySelector('.tcw-account-tab'); i++) await new Promise((done) => setTimeout(done, 20));
    host.querySelectorAll('.tcw-account-tab')[2]?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      if (s.chart.getFills().length !== 4) problems.push(`the fill told twice by its id is kept ${s.chart.getFills().length - 3} times`);
      if (s.chart.getRealisedPnl() !== 12.5) problems.push('the profit of the fill told twice is counted twice');
      if (s.chart.getActivityLog().filter((entry) => entry.kind === 'filled').length !== 4) problems.push('the fill told twice is logged twice');
      const named = [...host.querySelectorAll('tbody td')].filter((cell) => cell.textContent === 'Adjustment').length;
      if (!locale && named !== 2) problems.push(`the history names ${named} of the split's two fills an adjustment`);
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * A feed that is connected and tells nothing (the widget waits a second here, a minute by
   * default): the status bar no longer says it is live, and the ticket sends no market order. It
   * said "Live" two minutes after the stream's last word, and the order went out.
   */
  async feedQuiet() {
    // Its stream stays connected (the other scenes let theirs go, and a stream let go is not judged): the made-up
    // market's next tick is a minute off.
    const w = new ChartWidget(host, { symbol: 'BTCUSDT', timeframe: '5m', theme, ui, locale, adapter: market('BTCUSDT'), historyLimit: HISTORY, trading: true, feedQuietAfter: 1 });
    const s = { widget: w, chart: w.getChart() };
    await loaded(s.chart);
    const broker = new PaperExecutionAdapter({ markPrice: lastClose(s.chart) });
    s.chart.connectExecution(broker);
    const dot = () => host.querySelector('.tcw-status-dot');
    const liveAtFirst = dot()?.classList.contains('tcw-connected') ?? false;
    // The widget's clock looks each second: two and a bit are past the wait.
    await new Promise((resolve) => setTimeout(resolve, 2400));
    host.querySelector('.tcw-quote-buy')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      if (!liveAtFirst) problems.push('the feed was not live as its bars came');
      if (dot()?.classList.contains('tcw-connected')) problems.push('the status bar says the feed is live though it has told nothing');
      const place = host.querySelector('.tcw-ticket-place');
      if (!place) problems.push('the ticket did not open');
      else if (!place.disabled) problems.push('the ticket would send a market order at a price that is no longer live');
      if (!host.querySelector('.tcw-ticket-problems')?.textContent.trim()) problems.push('the ticket does not say the price is not live');
      return problems;
    };
    return { ...s, broker, checks };
  },

  /**
   * Close pressed on a position's row in the account panel: asked first, in a dialog that says the
   * trade in full, and nothing is closed until it is answered. It closed in one press.
   */
  async confirmClose() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    const broker = new PaperExecutionAdapter({ markPrice: last });
    s.chart.connectExecution(broker);
    await broker.placeOrder({ side: 'buy', type: 'market', price: last, quantity: 2, symbol: 'BTCUSDT' });
    s.widget.toggleAccountPanel(true);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-account tbody tr button:last-of-type')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const dialog = host.querySelector('.tcw-confirm');
      if (!dialog || dialog.closest('.tcw-modal-backdrop')?.hidden) return ['Close on a position asked nothing'];
      if (s.chart.getPositions().length !== 1) problems.push('the position was closed before the question was answered');
      const text = dialog.querySelector('.tcw-confirm-text')?.textContent ?? '';
      if (!text.includes('2') || !text.includes('BTCUSDT')) problems.push(`the question does not say the quantity and the symbol (${text})`);
      const box = dialog.getBoundingClientRect();
      if (box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight) problems.push('the question reaches outside the page');
      return problems;
    };
    return { ...s, broker, checks };
  },

  /**
   * Close on a position asked about with the order ticket open in the dock
   * (the docs' page on 3.0 showed the ticket over it, as #510's menus):
   * the question is over the ticket, every word and button of it on top.
   */
  async confirmOverTicket() {
    // A widget as narrow as one on a docs page: the question then reaches over the dock.
    if (innerWidth > NARROW_HOST) host.style.width = `${NARROW_HOST}px`;
    const s = await widget({ symbol: 'BTCUSDT', trading: true });
    const last = lastClose(s.chart);
    const broker = new PaperExecutionAdapter({ markPrice: last });
    s.chart.connectExecution(broker);
    await broker.placeOrder({ side: 'buy', type: 'market', price: last, quantity: 1, symbol: 'BTCUSDT' });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-quote-buy')?.click();
    s.widget.toggleAccountPanel(true);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-account tbody tr button:last-of-type')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const dialog = host.querySelector('.tcw-confirm');
      if (!dialog || dialog.closest('.tcw-modal-backdrop')?.hidden) return ['Close on a position asked nothing'];
      const parts = [...dialog.querySelectorAll('.tcw-confirm-text, button')].filter((el) => el.getBoundingClientRect().width > 0);
      const under = parts.filter((el) => {
        const box = el.getBoundingClientRect();
        return !dialog.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
      });
      return under.length > 0 ? [`${under.length} part(s) of the question are under something else`] : [];
    };
    return { ...s, broker, checks };
  },

  /**
   * The ticket open in the dock and the toolbar's Trade menu open over it
   * (issue #510): the menu is on top, every item of it reachable.
   */
  async ticketDockMenu() {
    const s = await widget({ symbol: 'BTCUSDT', trading: true });
    s.chart.connectExecution(new PaperExecutionAdapter({ markPrice: lastClose(s.chart) }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-quote-buy')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-toolbar [data-role="trade"]')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      // On a phone the ticket is a dialog whose backdrop keeps the toolbar out of reach: the dock is what's checked.
      if (!host.querySelector('.tcw-ticket-docked')) return [];
      // The menu shown: the others the widget keeps are empty and hidden.
      const menu = [...host.querySelectorAll('.tcw-context-menu')].find((m) => m.getBoundingClientRect().width > 0);
      if (!menu) return ['the Trade menu did not open'];
      const covered = [...menu.querySelectorAll('[role^="menuitem"]')].filter((item) => {
        const box = item.getBoundingClientRect();
        if (box.width === 0) return false;
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return !menu.contains(top);
      });
      return covered.length > 0 ? [`${covered.length} item(s) of the Trade menu are under something else`] : [];
    };
    return { ...s, checks };
  },

  /**
   * The order ticket as a page of the dock: beside the chart on a laptop and wider, hiding none of
   * it, and a dialog on a phone, where the dock has no room. It was a dialog over the chart at
   * every width, on the price it was filled in for.
   */
  async ticketDock() {
    const s = await widget({ symbol: 'BTCUSDT', trading: true });
    s.chart.connectExecution(new PaperExecutionAdapter({ markPrice: lastClose(s.chart) }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-quote-buy')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const ticket = host.querySelector('.tcw-order-ticket');
      if (!ticket || ticket.getBoundingClientRect().width === 0) return ['the ticket did not open'];
      const problems = [];
      const narrow = host.querySelector('.tcw-root').hasAttribute('data-tcw-narrow');
      const docked = ticket.classList.contains('tcw-ticket-docked');
      if (narrow && docked) problems.push('the ticket is a page of the dock on a phone, where the dock is shut');
      if (!narrow && !docked) problems.push('the ticket is a dialog over the chart at a width the dock shows at');
      const box = ticket.getBoundingClientRect();
      if (docked) {
        const plot = host.querySelector('.tcw-chart-container').getBoundingClientRect();
        if (box.left < plot.right - 1 && box.right > plot.left + 1 && box.top < plot.bottom && box.bottom > plot.top) problems.push('the docked ticket lies over the chart');
        const panel = host.querySelector('.tcw-dock-panel').getBoundingClientRect();
        for (const el of ticket.querySelectorAll('button, input, select')) {
          const b = el.getBoundingClientRect();
          if (b.width > 0 && (b.left < panel.left - 1 || b.right > panel.right + 1)) problems.push(`"${el.textContent || el.getAttribute('aria-label') || el.tagName}" reaches outside the dock`);
        }
      }
      const place = ticket.querySelector('.tcw-ticket-place').getBoundingClientRect();
      if (place.bottom > innerHeight + 1 || place.top < 0) problems.push('the button that sends the order is off the screen');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * The order ticket on a market with limits for the day, given as the broker gives them: the
   * ceiling, the reference and the floor over the price, and the floor pressed. The ticket knew
   * them and showed none.
   */
  async ticketLimits() {
    const s = await widget({ symbol: 'VNM', trading: true });
    s.chart.setMarket(MARKET_HOSE);
    const last = s.chart.roundPrice(lastClose(s.chart));
    const limits = { ceiling: s.chart.roundPrice(last * 1.07), floor: s.chart.roundPrice(last * 0.93), reference: last };
    s.chart.setPriceLimits(limits);
    s.chart.connectExecution(new PaperExecutionAdapter({ markPrice: last }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-quote-buy')?.click();
    // A limit order: one at the market has no price to set.
    host.querySelectorAll('.tcw-order-ticket [data-ticket-field="type"] button')[1]?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-ticket-limit[data-limit="floor"]')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const cells = [...host.querySelectorAll('.tcw-ticket-limit')];
      if (cells.length !== 3) return [`the ticket shows ${cells.length} of the day's three prices`];
      const problems = [];
      if (cells.map((cell) => cell.dataset.limit).join() !== 'ceiling,reference,floor') problems.push('the three are not ceiling, reference, floor');
      const price = Number(host.querySelector('.tcw-order-ticket [data-ticket-field="price"]')?.value);
      if (price !== limits.floor) problems.push(`a press on the floor left the price at ${price}, not ${limits.floor}`);
      const ticket = host.querySelector('.tcw-order-ticket').getBoundingClientRect();
      for (const cell of cells) {
        const box = cell.getBoundingClientRect();
        if (box.left < ticket.left || box.right > ticket.right) problems.push(`"${cell.textContent}" reaches outside the ticket`);
      }
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * The band a futures exchange takes limits in, counted from the mark price: the most a buy goes
   * at and the least a sell does over the ticket's price, and a stop-limit whose limit is over the
   * most, named in sight over the ticket's foot. With the account panel open the dock is short:
   * what was wrong sat beneath the foot, and Place read as broken.
   */
  async orderPriceBand() {
    const s = await widget({ trading: true });
    const last = s.chart.roundPrice(lastClose(s.chart));
    const band = { maxBuy: s.chart.roundPrice(last * 1.01), minSell: s.chart.roundPrice(last * 0.99) };
    s.chart.setOrderPriceBand(band);
    s.widget.toggleAccountPanel(true);
    s.widget.trading.openOrderTicket(undefined, { side: 'buy' });
    const settle = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (let i = 0; i < 50 && !host.querySelector('.tcw-order-ticket [data-ticket-field="type"]'); i++) await new Promise((done) => setTimeout(done, 20));
    host.querySelector('.tcw-order-ticket [data-ticket-field="type"] [data-value="stopLimit"]')?.click();
    await settle();
    const type = (name, value) => {
      const input = host.querySelector(`.tcw-order-ticket input[data-ticket-field="${name}"]`);
      if (!input) return;
      input.value = String(value);
      input.dispatchEvent(new Event('input'));
    };
    type('stopPrice', s.chart.roundPrice(last * 1.005));
    type('price', s.chart.roundPrice(last * 1.02));
    await settle();
    const checks = () => {
      const problems = [];
      const cells = [...host.querySelectorAll('.tcw-ticket-band .tcw-ticket-limit')];
      if (cells.map((cell) => cell.dataset.limit).join() !== 'maxBuy,minSell') problems.push(`the ticket's band shows "${cells.map((cell) => cell.textContent).join(' | ')}"`);
      const ticket = host.querySelector('.tcw-order-ticket').getBoundingClientRect();
      for (const cell of cells) {
        const box = cell.getBoundingClientRect();
        if (box.left < ticket.left - 0.5 || box.right > ticket.right + 0.5) problems.push(`"${cell.textContent}" reaches outside the ticket`);
      }
      const said = host.querySelector('.tcw-ticket-problems');
      if (!said?.textContent) return [...problems, 'a limit over the most a buy goes at is not named'];
      if (!host.querySelector('.tcw-ticket-place')?.disabled) problems.push('Place is on for a limit over the most a buy goes at');
      // In sight: over the foot, and what is at its middle is its own text.
      const box = said.getBoundingClientRect();
      const foot = host.querySelector('.tcw-order-ticket .tcw-modal-footer').getBoundingClientRect();
      if (box.bottom > foot.top + 0.5) problems.push(`what is wrong (${Math.round(box.top)}–${Math.round(box.bottom)}) is under the foot (from ${Math.round(foot.top)})`);
      const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      if (!at || !said.contains(at)) problems.push('what is wrong is covered');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * The order ticket under a broker's rules for HOSE: its kinds by the exchange's names, the one
   * time in force it takes, its lot. It offered Market, Limit, Stop and Stop-limit, good till
   * cancelled, on every market.
   */
  async brokerRules() {
    const s = await widget({
      symbol: 'VNM',
      trading: true,
      orderRules: {
        orderKinds: [{ code: 'LO', type: 'limit' }, { code: 'ATO', type: 'market' }, { code: 'ATC', type: 'market' }, { code: 'MTL', type: 'market' }],
        timesInForce: ['day'],
        lot: 100,
      },
    });
    s.chart.setMarket(MARKET_HOSE);
    const last = s.chart.roundPrice(lastClose(s.chart));
    s.chart.setPriceLimits({ ceiling: s.chart.roundPrice(last * 1.07), floor: s.chart.roundPrice(last * 0.93), reference: last });
    s.chart.connectExecution(new PaperExecutionAdapter({ markPrice: last }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.querySelector('.tcw-quote-buy')?.click();
    host.querySelector('.tcw-order-ticket [data-ticket-field="type-LO"]')?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const names = (field) => [...host.querySelectorAll(`.tcw-order-ticket [data-ticket-field="${field}"] [role=radio]`)].map((radio) => radio.textContent);
      const problems = [];
      if (names('type').join() !== 'LO,ATO,ATC,MTL') problems.push(`the ticket offers ${names('type').join()}, not the broker's kinds`);
      if (names('timeInForce').length !== 1) problems.push(`the ticket offers ${names('timeInForce').length} times in force where the broker takes one`);
      if (host.querySelector('.tcw-order-ticket [data-ticket-field="quantity"]')?.value !== '100') problems.push('the quantity does not start at the broker\'s lot');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * The market profile in colours of its own over candles that are hidden, with an indicator's row
   * under the legend: its value area still shows, and its figures are written under the legend and
   * that row. They were written over the legend, and the value area went with the candles' colour.
   */
  async profileFigures() {
    const s = await widget();
    s.chart.addIndicator('ema', { period: 20 });
    s.chart.setMarketProfileVisible(true);
    s.chart.setMarketProfileConfig({ valueAreaColor: '#7e57c2', color: '#90a4ae' });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const checks = () => {
      const problems = [];
      const top = s.chart.getPlotRect().y;
      const taken = s.chart.getLegendBottom() - top;
      if (!(s.chart.marketProfile.clearTop > taken)) problems.push(`the profile's figures start ${s.chart.marketProfile.clearTop} px down, not under the legend (${taken} px) and the rows beneath it`);
      if (s.chart.getMarketProfileConfig().valueAreaColor !== '#7e57c2') problems.push('the profile does not keep the colour it was given');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * The crosshair a finger took by holding still, the finger lifted and put down elsewhere to move
   * it: it is where the drag left it, not under the finger, and the chart has not panned.
   */
  async crosshairInHand() {
    const s = await widget();
    const surface = host.querySelector('canvas');
    const origin = surface.getBoundingClientRect();
    const plot = s.chart.getPlotRect();
    const at = (x, y) => ({ clientX: origin.left + plot.x + plot.width * x, clientY: origin.top + plot.y + plot.height * y });
    const finger = (type, point) => {
      const touch = new Touch({ identifier: 1, target: surface, ...point });
      const down = type === 'touchend' ? [] : [touch];
      surface.dispatchEvent(new TouchEvent(type, { touches: down, targetTouches: down, changedTouches: [touch], bubbles: true, cancelable: true }));
    };
    const offset = () => Math.round(s.chart.viewport.getState().offset);
    const before = offset();
    finger('touchstart', at(0.5, 0.5));
    await new Promise((resolve) => setTimeout(resolve, 400));
    finger('touchend', at(0.5, 0.5));
    finger('touchstart', at(0.8, 0.8));
    finger('touchmove', at(0.7, 0.75));
    finger('touchend', at(0.7, 0.75));
    const checks = () => {
      const cross = s.chart.crosshairHandler.getPosition();
      if (!cross) return ['the crosshair went with the finger'];
      const problems = [];
      if (Math.abs(cross.x - (plot.x + plot.width * 0.4)) > 1 || Math.abs(cross.y - (plot.y + plot.height * 0.45)) > 1) problems.push('the crosshair did not move by as much as the finger');
      if (offset() !== before) problems.push('the chart panned under a finger moving the crosshair');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * The account open under a chart of two panes and three indicators over the prices: those rows
   * end inside the price pane, or are folded behind their count, and none lies over the pane below.
   */
  async shortPricePane() {
    const s = await widget({ trading: true, instantOrders: true });
    const last = lastClose(s.chart);
    s.chart.connectExecution(new PaperExecutionAdapter({ markPrice: last }));
    s.chart.addDrawing({ type: 'horizontalLine', anchors: [{ time: s.chart.getData().at(-20).time, price: last * 1.002 }] });
    for (const id of ['ema', 'sma', 'bb', 'rsi', 'macd']) s.chart.addIndicator(id);
    s.widget.toggleAccountPanel(true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    const checks = () => {
      const plot = s.chart.getPlotRect();
      const foot = host.querySelector('canvas').getBoundingClientRect().top + plot.y + plot.height;
      return [...host.querySelectorAll('.tcw-ind-legend > .tcw-ind-legend-row')]
        .filter((row) => row.offsetHeight > 0 && row.getBoundingClientRect().bottom > foot + 1)
        .map((row) => `the row ${row.textContent} lies over the pane below`);
    };
    return { ...s, checks };
  },

  /**
   * The mouse pressed and held still on the plot: the floating tooltip of the bar under it, beside
   * the pointer and inside the plot. A pointer that only moves shows none: the legend says the bar.
   */
  async holdTooltip() {
    const s = await widget();
    const surface = host.querySelector('canvas');
    const origin = surface.getBoundingClientRect();
    const plot = s.chart.getPlotRect();
    const at = { x: origin.left + plot.x + plot.width * 0.6, y: origin.top + plot.y + plot.height * 0.4 };
    const mouse = (type, buttons) => surface.dispatchEvent(new MouseEvent(type, { clientX: at.x, clientY: at.y, button: 0, buttons, bubbles: true }));
    const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const tooltip = s.chart.crosshairTooltip.el;
    mouse('mousemove', 0);
    await frames();
    const shownUnderHover = tooltip.style.display !== 'none';
    mouse('mousedown', 1);
    // Longer than a press is held before it counts.
    await new Promise((resolve) => setTimeout(resolve, 700));
    await frames();
    const checks = () => {
      if (shownUnderHover) return ['the floating tooltip shows under a pointer that only moves'];
      if (tooltip.style.display === 'none') return ['a press held still on the plot shows no tooltip'];
      const problems = [];
      const box = tooltip.getBoundingClientRect();
      const left = origin.left + plot.x;
      const top = origin.top + plot.y;
      if (box.left < left || box.right > left + plot.width || box.top < top || box.bottom > top + plot.height) problems.push('the tooltip reaches outside the plot');
      if (at.x >= box.left && at.x <= box.right && at.y >= box.top && at.y <= box.bottom) problems.push('the tooltip covers the pointer it sits beside');
      if (!/\d/.test(tooltip.textContent)) problems.push('the tooltip has no figures');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * A stop-limit order waiting over the market: its limit's line with the
   * order's tag, its stop's dotted line tagged STOP, both prices on the axis,
   * and its row in the account panel's orders with the two prices.
   */
  async stopLimit() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    const broker = new PaperExecutionAdapter({ markPrice: last });
    s.chart.connectExecution(broker);
    const stop = s.chart.roundPrice(last * 1.004);
    const limit = s.chart.roundPrice(last * 1.008);
    await broker.placeOrder({ side: 'buy', type: 'stopLimit', price: limit, stopPrice: stop, quantity: 1, stopLoss: s.chart.roundPrice(last * 0.996) });
    s.widget.toggleAccountPanel(true);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    // The panel's second tab is its orders, in any language.
    host.querySelectorAll('[role=tab]')[1]?.click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const order = s.chart.getOrders()[0];
      if (!order || order.type !== 'stopLimit' || order.stopPrice !== stop || order.price !== limit) problems.push('the chart does not hold the stop-limit order with its stop and its limit');
      // The fourth cell of the order's row is its price: two figures for a stop-limit, the stop first.
      const price = host.querySelector('tbody tr')?.cells[3]?.textContent ?? '';
      const cells = [...host.querySelectorAll('tbody td')].map((cell) => cell.textContent);
      if (!locale && !cells.some((text) => text === 'Stop-limit')) problems.push('the account panel does not name the order a stop-limit');
      if (!/^\S+ \/ \S+$/.test(price)) problems.push(`the account panel does not write the order's two prices: "${price}"`);
      return problems;
    };
    return { ...s, broker, checks };
  },

  /**
   * The volume delta of bars that say who took their trades: each bar's
   * delta as a histogram, and its running sum from each session's start.
   */
  async orderFlowDelta() {
    const s = await widget();
    const each = s.chart.addIndicator('voldelta', { mode: 0 });
    const sum = s.chart.addIndicator('voldelta', { mode: 1, anchor: 'session' });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const bars = s.chart.getData();
      const delta = s.chart.getIndicatorOutput(each)?.series ?? [];
      if (!bars.every((bar) => typeof bar.buyVolume === 'number')) problems.push('the bars of the mock feed do not all say what the buyers took');
      // The true delta, bought less sold: not the whole volume signed by the close.
      const off = bars.findIndex((bar, i) => Math.abs((delta[i]?.value ?? NaN) - (2 * bar.buyVolume - bar.volume)) > 1e-6);
      if (off >= 0) problems.push(`bar ${off}: the delta drawn is not what was bought less what was sold`);
      if (!bars.some((bar, i) => (bar.close >= bar.open) !== ((delta[i]?.value ?? 0) >= 0))) problems.push('no delta goes against the close of its bar: the estimate, not the count, may be drawn');
      if (!(s.chart.getIndicatorOutput(sum)?.series?.length > 0)) problems.push('the cumulative delta has no values');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * A footprint chart from the feed's own trades: by each of the newest
   * bars, what the sellers took at the bid on the left and what the buyers
   * took at the ask on the right, the rows where one side outdid the other
   * marked, the row most traded at outlined. The older bars, whose trades
   * the feed no longer has, are slim candles.
   */
  async footprint() {
    const s = await widget({ chartOptions: { chartType: 'footprint' } });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const bars = s.chart.getData();
      const prints = s.chart.getFootprint();
      if (s.chart.getChartType() !== 'footprint') problems.push('the chart is not a footprint');
      if (prints.length < 10) problems.push(`only ${prints.length} bars have a footprint: the feed's trades did not come in`);
      const byTime = new Map(bars.map((bar) => [bar.time, bar]));
      const rowSize = prints[0]?.levels.length > 1 ? prints[0].levels[1].price - prints[0].levels[0].price : 0;
      for (const print of prints) {
        const bar = byTime.get(print.time);
        if (!bar) {
          problems.push(`a footprint at ${print.time} has no bar`);
          continue;
        }
        const bought = print.levels.reduce((sum, level) => sum + level.buy, 0);
        const sold = print.levels.reduce((sum, level) => sum + level.sell, 0);
        // The trades are the bar's own: they add up to its volume and its split, inside its range.
        if (Math.abs(bought + sold - bar.volume) > 1e-6 * bar.volume) problems.push(`bar ${print.time}: its footprint adds up to ${bought + sold}, its volume is ${bar.volume}`);
        if (Math.abs(bought - bar.buyVolume) > 1e-6 * bar.volume) problems.push(`bar ${print.time}: its footprint says ${bought} bought, the bar ${bar.buyVolume}`);
        const lowest = print.levels[0].price;
        const highest = print.levels[print.levels.length - 1].price;
        // A row starts at or under its lowest trade, by less than a row.
        if (lowest < bar.low - rowSize || highest > bar.high) {
          problems.push(`bar ${print.time}: its rows run ${lowest} to ${highest}, the bar ${bar.low} to ${bar.high}`);
        }
      }
      // The newest bars are the ones with a footprint, with no bar between them left out.
      const newest = bars.slice(-prints.length).map((bar) => bar.time);
      if (prints.some((print, i) => print.time !== newest[i])) problems.push('the footprints are not those of the newest bars, one each');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * The tape (time and sales) open in the dock: the trades of the chart's
   * symbol newest on top, each with its time, its price and its size in the
   * colour of who took it, a large one on its tint, and over them how the
   * rows split between buyers and sellers.
   */
  async tape() {
    const s = await widget({ tape: true });
    s.widget.openPanel('tape');
    // The feed stopped once its bars were in: the trades are given by hand, the same every run.
    const last = s.chart.getData().at(-1);
    const trades = [];
    let price = last.open;
    for (let i = 0; i < 120; i++) {
      const up = Math.random() < 0.5;
      price = Math.min(last.high, Math.max(last.low, price + (up ? 1 : -1) * last.close * 0.0002 * Math.random()));
      const volume = i % 37 === 20 ? 14 : 0.05 + Math.random() * 1.6;
      trades.push({ time: last.time + i * 2000, price, volume, side: up ? 'buy' : 'sell' });
    }
    s.chart.addTrades(trades);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const problems = [];
      const rows = [...document.querySelectorAll('.tcw-tape-row')];
      if (rows.length !== trades.length) problems.push(`the tape lists ${rows.length} trades of ${trades.length}`);
      // Newest on top, each in the colour of who took it.
      const sides = rows.map((row) => row.dataset.side);
      const given = trades.map((trade) => trade.side).reverse();
      if (sides.some((side, i) => side !== given[i])) problems.push('the rows are not the trades newest first, each with its side');
      const large = document.querySelectorAll('.tcw-tape-row[data-large]').length;
      if (large !== 3) problems.push(`${large} trades stand out as large, 3 are`);
      const split = document.querySelector('.tcw-tape-split');
      const bought = trades.filter((trade) => trade.side === 'buy').reduce((sum, trade) => sum + trade.volume, 0);
      const all = trades.reduce((sum, trade) => sum + trade.volume, 0);
      const shown = parseFloat(split?.style.getPropertyValue('--tcw-tape-bought') ?? '');
      if (!split || split.hidden || Math.abs(shown - (bought / all) * 100) > 0.01) problems.push(`the split says ${shown}% bought, the trades ${(bought / all) * 100}%`);
      // A row's three figures stay in their cells.
      const cut = rows.flatMap((row) => [...row.children]).filter((cell) => cell.scrollWidth > cell.clientWidth + 1).length;
      if (cut > 0) problems.push(`${cut} figures do not fit their cell`);
      // The header holds its name, its least size, its menu's button and its ×, none of them pushed out of it.
      const header = document.querySelector('.tcw-tape-header');
      const room = header.getBoundingClientRect();
      const out = [...header.children].filter((part) => {
        const box = part.getBoundingClientRect();
        return box.width === 0 || box.left < room.left - 0.5 || box.right > room.right + 0.5;
      }).length;
      if (!header.querySelector('.tcw-tape-more')) problems.push('the tape has no button for its menu');
      if (out > 0) problems.push(`${out} parts of the tape's header do not fit in it`);
      return problems;
    };
    return { ...s, checks };
  },

  /** A long bracket being placed with a paper account connected: its quantity in the bar's field and on the entry's tag. */
  async bracketQuantity() {
    const s = await widget({ trading: true });
    s.broker = new PaperExecutionAdapter({ markPrice: lastClose(s.chart) });
    s.chart.connectExecution(s.broker);
    s.widget.startBracket('buy', { quantity: 2 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    return s;
  },

  /**
   * A number between a − and a + is one field in every look: the quantity on the chart and the
   * bracket bar's, drawn in Capsule and measured in each look. The field inside kept an edge, a
   * corner and a focus line of its own in the looks other than Graphite: a box in a box.
   */
  async stepperLooks() {
    const shown = ui ?? 'capsule';
    const s = await widget({ ui: shown, trading: true, instantOrders: true });
    const last = lastClose(s.chart);
    s.chart.connectExecution(new PaperExecutionAdapter({ markPrice: last }));
    s.chart.setBidAsk({ bid: last * 0.9998, ask: last * 1.0003 });
    s.widget.startBracket('buy', { quantity: 2 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    const checks = () => {
      const problems = [];
      const fields = [...host.querySelectorAll('.tcw-stepper input')].filter((field) => field.getClientRects().length > 0);
      if (fields.length < 2) problems.push(`${fields.length} steppers are shown, the chart's and the bracket bar's are`);
      for (const look of ['graphite', 'modern', 'print', 'studio', 'terminal', 'capsule', 'desk']) {
        s.widget.setUI(look);
        for (const field of fields) {
          const where = `${look}: the field in ${field.closest('.tcw-quote-quantity') ? 'the chart’s' : 'the bracket bar’s'} stepper`;
          for (const state of ['at rest', 'in focus']) {
            if (state === 'in focus') field.focus();
            const style = getComputedStyle(field);
            if (style.borderTopStyle !== 'none' && style.borderTopWidth !== '0px') problems.push(`${where} has an edge of its own ${state} (${style.borderTopWidth} ${style.borderTopColor})`);
            if (style.borderTopLeftRadius !== '0px') problems.push(`${where} has a corner of its own ${state} (${style.borderTopLeftRadius})`);
            if (style.boxShadow !== 'none') problems.push(`${where} has a ring of its own ${state}`);
            field.blur();
          }
        }
      }
      s.widget.setUI(shown);
      return problems;
    };
    return { ...s, checks };
  },

  /** A note said while a bracket is being placed (an order refused): it stands above the bracket's bar, not behind it. */
  async bracketToast() {
    const s = await widget({ trading: true });
    s.widget.startBracket('buy', { quantity: 2 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    s.widget.toast('Order refused: the market is closed', 'error');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const checks = () => {
      const toast = document.querySelector('.tcw-toast')?.getBoundingClientRect();
      const bar = document.querySelector('.tcw-bracket-bar')?.getBoundingClientRect();
      if (!toast || !bar || bar.height === 0) return ['no note, or no bracket bar, to compare'];
      const apart = toast.bottom <= bar.top || toast.top >= bar.bottom || toast.right <= bar.left || toast.left >= bar.right;
      return apart ? [] : ['the note and the bracket bar are in one place'];
    };
    return { ...s, checks };
  },

  /** The favorites toolbar shown over the chart, with four pinned tools and one of them in use. */
  async favoritesBar() {
    localStorage.removeItem('tcw:favoritesBar');
    const s = await widget({ drawingFavorites: ['trendLine', 'horizontalLine', 'fibRetracement', 'rectangle'] });
    document.querySelector('[data-role="favoritesBar"]')?.click();
    document.querySelector('.tcw-favorites-bar [data-tool-value="fibRetracement"]')?.click();
    await new Promise((resolve) => setTimeout(resolve, 100));
    return s;
  },

  /** The hide button's menu open on the drawing sidebar, an indicator hidden from it, a position on the chart. */
  async sidebarMenus() {
    const s = await widget({ trading: true });
    const last = lastClose(s.chart);
    const broker = new PaperExecutionAdapter({ markPrice: last });
    s.chart.connectExecution(broker, { brackets: 'event' });
    await broker.placeOrder({ side: 'buy', type: 'market', price: last, quantity: 1, stopLoss: last * 0.996 });
    s.chart.addIndicator('ema', { period: 20 });
    document.querySelector('[data-menu-for="hideAll"]')?.click();
    await new Promise((resolve) => setTimeout(resolve, 200));
    return s;
  },

  /**
   * Panes of millions under prices of tens of thousands (A/D and OBV, as a CVD pane): their tags share
   * the price axis, which was sized to the prices alone and cut them ("-1,766,028.").
   */
  async paneMillions() {
    const s = await widget();
    for (const id of ['ad', 'obv']) s.chart.addIndicator(id);
    s.chart.setIndicatorValueLabelsVisible(true);
    return s;
  },

  /**
   * The symbol search open on symbols with their last price and day's change, two venues listing the
   * same ticker and exchanges of ten letters: on a phone the exchange was cut ("SIMULA…"), and a
   * row stood at the top of its highlight.
   */
  async symbolSearch() {
    const s = await widget({
      symbols: [
        { symbol: 'BINANCE:BTCUSDT', description: 'Bitcoin / Tether', exchange: 'Binance', type: 'crypto', last: 61668.46, changePercent: 0.37 },
        { symbol: 'SIM:BTCUSDT', description: 'Bitcoin / Tether', exchange: 'SIMULATED', type: 'crypto', last: 61670.1, changePercent: 0.4 },
        { symbol: 'SIM:ETHUSDT', description: 'Ether / Tether', exchange: 'ALL VENUES', type: 'crypto', last: 3021.55, changePercent: -1.84 },
        { symbol: 'SOLUSDT', description: 'Solana / Tether', exchange: 'Binance', type: 'crypto', last: 142.318, changePercent: 0 },
        { symbol: 'VCB', description: 'Ngân hàng TMCP Ngoại thương Việt Nam', exchange: 'HOSE', type: 'stock', last: 61.2, pricePrecision: 2, changePercent: -0.65 },
        { symbol: 'XAUUSD', description: 'Gold spot', exchange: 'OANDA', type: 'forex' },
        'PLAIN',
      ],
    });
    document.querySelector('.tcw-toolbar-symbol')?.click();
    await new Promise((resolve) => setTimeout(resolve, 400));
    const checks = () => {
      const rows = [...document.querySelectorAll('.tcw-ss-row')];
      if (rows.length === 0) return ['no rows to check'];
      return rows.flatMap((row) => {
        const box = row.getBoundingClientRect();
        const badge = row.querySelector('.tcw-ss-badge').getBoundingClientRect();
        const off = (badge.top - box.top) - (box.bottom - badge.bottom);
        return Math.abs(off) > 2 ? [`the row of ${row.dataset.symbol} is ${off.toFixed(1)} px off its middle`] : [];
      });
    };
    return { ...s, checks };
  },

  /**
   * The symbol search with many kinds of symbol and many exchanges: on a phone the kinds' tabs
   * and the exchanges' list share a row, and no tab may sit under the list.
   */
  async symbolSearchKinds() {
    const kinds = ['crypto', 'perp', 'stock', 'forex', 'index', 'futures', 'etf', 'bond'];
    const venues = ['Binance', 'Hyperliquid', 'NASDAQ', 'OANDA', 'CME'];
    const s = await widget({
      symbols: kinds.flatMap((type, i) => venues.map((exchange, j) => ({
        symbol: `${type.toUpperCase().slice(0, 3)}${i}${j}`, description: `${type} ${exchange}`, exchange, type,
        // A logo drawn dark on nothing, as some coins' are: it faded into a dark row.
        ...(j === 0 ? { logo: DARK_GLYPH_LOGO } : {}),
      }))),
    });
    document.querySelector('.tcw-toolbar-symbol')?.click();
    await new Promise((resolve) => setTimeout(resolve, 400));
    const checks = () => {
      const exchanges = [...document.querySelectorAll('.tcw-ss-filters > *')].filter((el) => !el.classList.contains('tcw-ss-kinds') && el.getClientRects().length).pop();
      const list = exchanges?.getBoundingClientRect();
      const strip = document.querySelector('.tcw-ss-kinds')?.getBoundingClientRect();
      if (!list || !strip) return ['no kinds or exchanges to check'];
      const issues = [];
      const ltr = getComputedStyle(document.querySelector('.tcw-ss')).direction !== 'rtl';
      const overlap = ltr ? strip.right - list.left : list.right - strip.left;
      const sameRow = strip.bottom > list.top && strip.top < list.bottom;
      if (overlap > 0.5 && sameRow) issues.push(`the kinds' tabs run ${overlap.toFixed(1)} px under the exchanges' list`);
      // On a phone the tabs scroll: beside the list, the fade at their end reads as cut off by it.
      if (innerWidth <= 640 && sameRow) issues.push('on a phone the kinds share their row with the exchanges\' list');
      const logo = document.querySelector('img.tcw-ss-badge');
      if (theme === 'dark' && logo && getComputedStyle(logo).backgroundColor === 'rgba(0, 0, 0, 0)') {
        issues.push('a logo drawn dark sits on the dark row with no disc under it');
      }
      return issues;
    };
    return { ...s, checks };
  },

  /**
   * The compare dialog opened from its button and closed with Escape, focus put back on the
   * button: no tooltip on it (it showed, and stayed, before). The shot is a second after.
   */
  async dialogClosedTooltip() {
    const s = await widget();
    const button = [...document.querySelectorAll('.tcw-root [title], .tcw-root [data-tip]')]
      .find((el) => (el.getAttribute('title') ?? el.dataset.tip) === 'Compare');
    button?.focus();
    button?.click();
    await new Promise((resolve) => setTimeout(resolve, 500));
    const field = document.querySelector('.tcw-ss-input');
    field?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const checks = () => {
      const issues = [];
      if (!button) issues.push('no Compare button');
      if (document.querySelector('.tcw-ss-input')?.offsetParent) issues.push('the compare dialog did not close');
      const shown = document.querySelector('.tcw-tooltip--visible');
      if (shown) issues.push(`a tooltip shows where the dialog put focus back: "${shown.textContent}"`);
      return issues;
    };
    return { ...s, checks };
  },

  /**
   * "eth" typed with the feed's search still on its way: the symbols given that match listed at
   * once, the chart's exchange first, and the ring in the search box turning.
   */
  async symbolSearchBusy() {
    const s = await widget({
      symbols: [
        { symbol: 'BTCUSDT', description: 'Bitcoin / Tether', exchange: 'Binance', type: 'crypto' },
        { symbol: 'ETH', description: 'ETH perpetual', exchange: 'Hyperliquid', type: 'crypto' },
        // Short tickers that start as typed, on the chart's exchange: ETHUSDT, quoted as the
        // chart's BTCUSDT is, still comes first (an Enter on ETHU was the bug).
        { symbol: 'ETHU', description: 'ETH / U', exchange: 'Binance', type: 'crypto' },
        { symbol: 'BTCU', description: 'BTC / U', exchange: 'Binance', type: 'crypto' },
        { symbol: 'ETHFIUSDT', description: 'ether.fi / Tether', exchange: 'Binance', type: 'crypto' },
        { symbol: 'ETHUSDT', description: 'Ether / Tether', exchange: 'Binance', type: 'crypto' },
      ],
      searchSymbols: () => new Promise(() => {}),
    });
    document.querySelector('.tcw-toolbar-symbol')?.click();
    await new Promise((resolve) => setTimeout(resolve, 300));
    const field = document.querySelector('.tcw-ss-input');
    if (field) {
      field.value = 'eth';
      field.dispatchEvent(new Event('input'));
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
    const checks = () => {
      const listed = [...document.querySelectorAll('.tcw-ss-row .tcw-ss-symbol')].map((el) => el.textContent);
      const issues = [];
      if (listed[0] !== 'ETHUSDT') issues.push(`the top row is ${listed[0]}, not ETHUSDT on the chart's exchange`);
      if (!document.querySelector('.tcw-ss-search--busy')) issues.push('the search box does not show the search running');
      return issues;
    };
    return { ...s, checks };
  },

  /**
   * The candles hidden (transparent) under an overlay that draws its own, the legend's up and down set
   * apart: the legend's close and change went with the candles before `legend.upColor`/`downColor`.
   */
  async hiddenCandles() {
    const s = await widget();
    const hidden = 'rgba(0, 0, 0, 0)';
    s.chart.applyOverrides({
      'series.candlestick.upColor': hidden,
      'series.candlestick.downColor': hidden,
      'legend.upColor': '#3fbd9c',
      'legend.downColor': '#fa686a',
    });
    return s;
  },

  /** Williams Fractals: its marks were dots lost in the wicks; now triangles clear of the bars. */
  async fractals() {
    const s = await widget();
    s.chart.addIndicator('fractals', { period: 2 });
    return s;
  },

  /**
   * The price chart drawn with no page (`renderPriceChart`), under the same chart on the page: the
   * two are one picture, pixel for pixel, at the screen's size and at twice the pixels.
   */
  async noPage() {
    host.style.display = 'grid';
    host.style.gridTemplateRows = '1fr 1fr';
    const [top, bottom] = [document.createElement('div'), document.createElement('canvas')];
    top.style.minHeight = '0';
    bottom.style.cssText = 'width:100%;height:100%;min-height:0;display:block';
    host.append(top, bottom);
    // Prices long enough to widen the price scale: the bars are fitted to the plot that is left.
    const data = dailyBars(160, 64_200);
    const drawings = [
      { id: 'trend', type: 'trendLine', anchors: [{ time: data[40].time, price: data[40].low }, { time: data[130].time, price: data[130].low }], style: { color: '#e07b00', lineWidth: 2 }, visible: true, locked: false },
      { id: 'level', type: 'horizontalLine', anchors: [{ time: data[90].time, price: data[90].high }], style: { color: '#2266ff', lineWidth: 1 }, visible: true, locked: false },
    ];
    const markers = [
      { id: 'in', time: data[60].time, price: data[60].low, direction: 'long', confidence: 0.8, source: 'audit', label: 'Buy' },
      { id: 'out', time: data[120].time, price: data[120].high, direction: 'short', confidence: 0.7, source: 'audit', label: 'Sell' },
    ];
    const look = { theme, watermark: { text: 'NO PAGE' }, features: { indicatorValueLabels: true } };
    // Nothing that follows a pointer or a clock: a still frame has neither.
    const chart = new Chart(top, { ...look, features: { ...look.features, crosshair: false, barCountdown: false } });
    chart.setData(data);
    chart.setSymbolName('DEMO');
    chart.setDataTimeframe('1d');
    chart.addIndicator('ema', { period: 21 });
    chart.addIndicator('wma', { period: 34 }, 'bottom', { scale: 'left' });
    chart.addIndicator('bb');
    const rsi = chart.addIndicator('rsi');
    chart.addIndicator('macd');
    chart.setDrawings(drawings);
    chart.addDrawing({ type: 'horizontalLine', anchors: [{ time: data[80].time, price: 55 }], paneId: rsi });
    chart.setSignalMarkers(markers);
    // Told what to show last, as a still chart is fitted last.
    chart.fitContent();
    // What the chart gives of itself goes in as it is.
    const still = { ...look, data, symbol: 'DEMO', timeframe: '1d', indicators: chart.getIndicatorSetup(), drawings: chart.getDrawings(), markers };
    /** The still chart on a canvas of `width` × `height` CSS pixels, `ratio` pixels to each. */
    const draw = (canvas, width, height, ratio) => {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      renderPriceChart(ctx, still, { width, height });
    };
    // On the page for the screenshot, once the chart above has its size and its fonts.
    await document.fonts.ready;
    await new Promise((resolve) => setTimeout(resolve, 300));
    const size = () => ({ width: top.clientWidth, height: top.clientHeight });
    draw(bottom, bottom.clientWidth, bottom.clientHeight, devicePixelRatio);
    const checks = () => {
      const problems = [];
      for (const ratio of [1, 2]) {
        const onPage = chart.toCanvas({ pixelRatio: ratio });
        const drawn = document.createElement('canvas');
        draw(drawn, size().width, size().height, ratio);
        if (!onPage || onPage.width !== drawn.width || onPage.height !== drawn.height) {
          problems.push(`no page, ×${ratio}: the picture is ${drawn.width}×${drawn.height}, the chart's ${onPage?.width}×${onPage?.height}`);
          continue;
        }
        const apart = pixelsApart(onPage, drawn);
        if (apart > 0) problems.push(`no page, ×${ratio}: ${apart} of ${drawn.width * drawn.height} pixels are not the chart's own`);
      }
      // Pictures at sizes of their own leave the chart on the page as it was.
      const before = chart.toCanvas({ pixelRatio: 1 });
      const large = chart.toCanvas({ width: 1920, height: 1080, pixelRatio: 1 });
      const small = chart.toCanvas({ width: 360, height: 280, theme: theme === 'dark' ? 'light' : 'dark' });
      if (!large || large.width !== 1920 || large.height !== 1080) problems.push(`a picture asked for at 1920×1080 is ${large?.width}×${large?.height}`);
      if (!small) problems.push('a picture asked for at 360×280 is none');
      const moved = pixelsApart(before, chart.toCanvas({ pixelRatio: 1 }));
      if (moved > 0) problems.push(`after pictures at other sizes, ${moved} pixels of the chart on the page are not as they were`);
      return problems;
    };
    return { chart, checks, drawStill: draw };
  },

  /** More panes than the chart has room for: the price pane keeps its part, the panes share the rest. */
  async manyPanes() {
    const s = await widget();
    for (const id of ['rsi', 'macd', 'atr', 'cci', 'stochastic', 'obv', 'mfi', 'adx']) s.chart.addIndicator(id);
    return s;
  },

  /** Order blocks, the broken ones kept: a box from each block's bar, the standing ones to the right edge. */
  async orderBlocks() {
    const s = await widget();
    const id = s.chart.addIndicator('orderblocks', { showBroken: 1 });
    const checks = () => {
      const blocks = s.chart.getIndicatorOutput(id)?.meta?.blocks ?? [];
      const kinds = new Set(blocks.map((b) => b.kind));
      return kinds.size === 2 ? [] : ['the scene has not both kinds of block to draw'];
    };
    return { ...s, checks };
  },

  /** A volume profile a day: each day's rows from its first bar, its POC and value area across it. */
  async sessionProfile() {
    const s = await widget({ timeframe: '15m' });
    const id = s.chart.addIndicator('svp');
    const checks = () => {
      const days = s.chart.getIndicatorOutput(id)?.meta?.profiles;
      return Array.isArray(days) && days.length > 1 ? [] : ['the scene has fewer than two days to draw'];
    };
    return { ...s, checks };
  },

  /** Squeeze Momentum with its four shades and its dots on and off, WaveTrend at its levels, and the day's volume against other days' by the same time. */
  async momentumPanes() {
    const s = await widget({ timeframe: '15m' });
    const ids = ['squeeze', 'wavetrend', 'rvol'].map((id) => s.chart.addIndicator(id, {}, 'bottom'));
    const checks = () => {
      const [squeeze, , volume] = ids.map((id) => s.chart.getIndicatorOutput(id)?.series ?? []);
      const dots = ['on', 'off'].filter((key) => squeeze.some((p) => p?.[key] !== undefined));
      const found = dots.length === 2 ? [] : ['the scene has no squeeze that comes and goes'];
      return volume.some((p) => p) ? found : [...found, 'the scene has too few days for a relative volume'];
    };
    return { ...s, checks };
  },

  /** The RSI with its divergences, the hidden ones too: a line between the two turns of each, a mark at the second. */
  async divergences() {
    const s = await widget();
    const id = s.chart.addIndicator('rsidiv', { hidden: 1 }, 'bottom');
    const found = () => s.chart.getIndicatorOutput?.(id)?.meta?.divergences ?? null;
    const checks = () => {
      const list = found();
      return list === null || list.length > 0 ? [] : ['the scene has no divergence to draw'];
    };
    return { ...s, checks };
  },

  /**
   * Indicators coloured bar by bar: over the prices, a trend background behind
   * the candles and a line in the trend's colour; in a pane, a band filled in
   * a colour a bar, a background behind its levels, marks at its top and bottom.
   */
  async barColors() {
    const s = await widget();
    const trendOf = (close, i) => (close[i] >= close[Math.max(0, i - 20)] ? 1 : 2);
    s.chart.registerIndicator(defineIndicator({
      id: 'trendShade',
      name: 'Trend shade',
      placement: 'overlay',
      plots: [
        { key: 'bg', title: 'Trend', color: 0, kind: 'background', colorBy: 'bgc' },
        { key: 'avg', title: 'Average', color: 0, colorBy: 'avgc' },
      ],
      calculate: ({ bars, ta }) => {
        const avg = ta.ema(bars.close, 20);
        const trend = bars.close.map((_, i) => trendOf(bars.close, i));
        return { avg, avgc: trend, bg: trend.map(() => 1), bgc: trend.map((t) => t + 2) };
      },
    }));
    s.chart.registerIndicator(defineIndicator({
      id: 'zones',
      name: 'Zones',
      plots: [
        { key: 'zone', title: 'Hot', color: 0, kind: 'background', colorBy: 'zc' },
        { key: 'rsi', title: 'RSI', color: 1, colorBy: 'rc' },
        { key: 'hi', title: 'High', color: 2 },
        { key: 'lo', title: 'Low', color: 2 },
        { key: 'over', title: 'Over', color: 4, kind: 'markers', shape: 'triangleDown', position: 'top' },
        { key: 'under', title: 'Under', color: 3, kind: 'markers', shape: 'triangleUp', position: 'bottom' },
      ],
      fills: [{ between: ['hi', 'lo'], color: 1, colorBy: 'fc', opacity: 0.15 }],
      calculate: ({ bars, ta }) => {
        const rsi = ta.rsi(bars.close, 14);
        const pick = (v, high, low) => (v === undefined ? undefined : v > 60 ? high : v < 40 ? low : undefined);
        return {
          rsi,
          rc: rsi.map((v) => pick(v, 3, 4)),
          hi: rsi.map(() => 70),
          lo: rsi.map(() => 30),
          fc: rsi.map((v) => pick(v, 3, 4)),
          zone: rsi.map((v) => (v !== undefined && (v > 65 || v < 35) ? 1 : undefined)),
          zc: rsi.map((v) => (v !== undefined && v > 65 ? 5 : 6)),
          over: rsi.map((v) => v !== undefined && v > 68),
          under: rsi.map((v) => v !== undefined && v < 32),
        };
      },
    }));
    // Colours of their own (defineIndicator takes none): plain ones, which a background shades faintly.
    s.chart.registerIndicator(defineIndicator({
      id: 'paintedBars',
      name: 'Painted bars',
      placement: 'overlay',
      plots: [
        { key: 'avg', title: 'Average', color: 0, kind: 'area' },
        { key: 'bc', title: 'Strong', color: 1, kind: 'barColor' },
      ],
      calculate: ({ bars, ta }) => {
        const avg = ta.sma(bars.close, 50);
        // The bars well above their average, painted amber.
        return { avg, bc: bars.close.map((c, i) => (avg[i] !== undefined && c > avg[i] * 1.004 ? 1 : undefined)) };
      },
    }));
    const painted = s.chart.addIndicator('paintedBars');
    s.chart.updateIndicatorStyle(painted, { colors: ['#787b86', '#f59e0b'] });
    const trend = s.chart.addIndicator('trendShade');
    s.chart.updateIndicatorStyle(trend, { colors: ['#787b86', '#22c55e', '#ef4444', '#22c55e', '#ef4444'] });
    const zones = s.chart.addIndicator('zones');
    s.chart.updateIndicatorStyle(zones, { colors: ['#00000000', '#a855f7', '#64748b', '#22c55e', '#ef4444', '#f97316', '#3b82f6'] });
    const checks = () => {
      const series = s.chart.getIndicatorOutput(zones)?.series ?? [];
      return series.some((p) => p?.zone !== undefined) ? [] : ['the scene has no background in its pane to draw'];
    };
    return { ...s, checks };
  },

  /**
   * Candles an indicator draws of its own: Heikin-Ashi of the prices in a
   * pane, green up and red down, its scale fitted to their highs and lows.
   */
  async candlePane() {
    const s = await widget();
    s.chart.registerIndicator(defineIndicator({
      id: 'haPane',
      name: 'Heikin-Ashi',
      placement: 'panel',
      plots: [{ key: 'c', title: 'HA', color: 0, kind: 'candles', candle: { open: 'o', high: 'h', low: 'l' }, colorBy: 'tone' }],
      calculate: ({ bars }) => {
        const o = [];
        const c = bars.close.map((close, i) => (bars.open[i] + bars.high[i] + bars.low[i] + close) / 4);
        c.forEach((_, i) => { o.push(i === 0 ? (bars.open[0] + bars.close[0]) / 2 : (o[i - 1] + c[i - 1]) / 2); });
        return {
          o, c,
          h: c.map((_, i) => Math.max(bars.high[i], o[i], c[i])),
          l: c.map((_, i) => Math.min(bars.low[i], o[i], c[i])),
          tone: c.map((v, i) => (v >= o[i] ? 0 : 1)),
        };
      },
    }));
    const ha = s.chart.addIndicator('haPane');
    s.chart.updateIndicatorStyle(ha, { colors: ['#22c55e', '#ef4444'] });
    const checks = () => {
      const series = s.chart.getIndicatorOutput(ha)?.series ?? [];
      return series.some((p) => p?.c !== undefined && p?.h !== undefined) ? [] : ['the scene has no candles in its pane to draw'];
    };
    return { ...s, checks };
  },

  /**
   * The alert form on a condition an indicator says ("EMA Cross: Cross up"):
   * no comparison, no value to type, its own message as the placeholder.
   */
  async alertCondition() {
    const s = await widget();
    s.chart.registerIndicator(defineIndicator({
      id: 'emaCrossAlert',
      name: 'EMA Cross',
      placement: 'overlay',
      plots: [{ key: 'fast', title: 'Fast', color: 0 }, { key: 'slow', title: 'Slow', color: 1 }],
      alertConditions: [{ key: 'up', title: 'Cross up', message: 'EMA 9 crossed over EMA 21' }, { key: 'down', title: 'Cross down' }],
      calculate: ({ bars, ta }) => {
        const fast = ta.ema(bars.close, 9);
        const slow = ta.ema(bars.close, 21);
        return { fast, slow, up: ta.crossover(fast, slow), down: ta.crossunder(fast, slow) };
      },
    }));
    const id = s.chart.addIndicator('emaCrossAlert');
    s.widget.openPanel('alerts');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const source = host.querySelector('.tcw-alerts-source');
    if (source) {
      source.value = `${id}:up`;
      source.dispatchEvent(new Event('change'));
    }
    const checks = () => {
      const problems = [];
      const options = [...(source?.options ?? [])].map((o) => o.textContent);
      if (!options.includes('EMA Cross: Cross up')) problems.push(`the form lists no condition (${options.join(', ')})`);
      if (!host.querySelector('.tcw-alerts-condition')?.hidden) problems.push('a condition still asks for a comparison');
      return problems;
    };
    return { ...s, checks };
  },

  /**
   * An indicator's own labels, lines and boxes over its bars: a bubble over
   * each swing high and under each swing low, a level from the last of each
   * carried to the right edge, a box over a stretch, and the same in a pane.
   */
  // Marks with words, labels that hold them, the crosses, and lines with a shade drawn on past the last bar.
  async markWords() {
    const s = await widget();
    const SHIFT = 12;
    const mark = (key, title, color, shape, position, text) => ({ key, title, color, kind: 'markers', shape, position, ...(text ? { text } : {}) });
    const mean = (data, i, n) => data.slice(i - n + 1, i + 1).reduce((sum, b) => sum + b.close, 0) / n;
    class Words extends IndicatorBase {
      descriptor = {
        id: 'markWords', name: 'Words', placement: 'overlay', defaultConfig: {},
        plots: [
          { key: 'a', title: 'Fast', color: 0 }, { key: 'b', title: 'Slow', color: 1 },
          mark('buy', 'Buy', 2, 'labelUp', 'belowBar', 'Buy'), mark('sell', 'Sell', 3, 'labelDown', 'aboveBar', 'Sell\n-2%'),
          mark('up', 'Up', 2, 'triangleUp', 'belowBar', 'up'), mark('down', 'Down', 3, 'xCross', 'aboveBar', 'out'),
          mark('top', 'Top', 0, 'cross', 'top', 'open'), mark('low', 'Low', 1, 'square', 'bottom', 'close'),
        ],
        fills: [{ between: ['a', 'b'], color: 0 }],
        defaultStyle: { colors: ['#2962ff', '#ff6d00', '#22c55e', '#ef4444'] },
      };
      calculate(data) {
        const values = new IndicatorValueMap();
        const at = (i) => (i - SHIFT >= 25 ? { a: mean(data, i - SHIFT, 9), b: mean(data, i - SHIFT, 26) } : null);
        const series = data.map((bar, i) => {
          const point = { ...at(i) };
          const n = data.length - i;
          const key = { 33: 'up', 38: 'down', 22: 'top', 27: 'low' }[n];
          if (key) point[key] = bar.close;
          // Where scripts put them: the turns of the last bars, and two bars on end.
          const around = data.slice(Math.max(0, i - 5), i + 6);
          if (n < 60 && n > 5 && around.every((b) => b.high <= bar.high)) point.sell = bar.close;
          if (n < 60 && n > 5 && around.every((b) => b.low >= bar.low)) point.buy = bar.close;
          if (n === 12 || n === 11) point.sell = bar.close;
          values.set(bar.time, point);
          return point;
        });
        return { values, series, ahead: Array.from({ length: SHIFT }, (_, k) => at(data.length + k)) };
      }
    }
    class Pane extends IndicatorBase {
      descriptor = { id: 'aheadPane', name: 'Ahead', placement: 'panel', defaultConfig: {}, plots: [{ key: 'v', title: 'Momentum', color: 0, kind: 'area' }, mark('m', 'Turn', 1, 'labelDown', 'value', 'Turn'), mark('low', 'Low', 2, 'labelUp', 'value', 'Low')], defaultStyle: { colors: ['#2962ff', '#ef4444', '#22c55e'] } };
      calculate(data) {
        const values = new IndicatorValueMap();
        const series = data.map((bar, i) => {
          // An oscillator's turns, at the edges of the pane.
          const v = Math.sin(i / 6);
          const turn = Math.abs(v) > 0.985 && Math.abs(v) > Math.abs(Math.sin((i + 1) / 6)) && Math.abs(v) >= Math.abs(Math.sin((i - 1) / 6));
          const point = { v, ...(turn ? { [v > 0 ? 'm' : 'low']: v } : {}) };
          values.set(bar.time, point);
          return point;
        });
        return { values, series, ahead: Array.from({ length: 6 }, (_, k) => ({ v: series.at(-1).v * (1 - k / 6) })) };
      }
    }
    s.chart.registerIndicator(new Words());
    s.chart.registerIndicator(new Pane());
    s.chart.addIndicator('markWords');
    s.chart.addIndicator('aheadPane');
    return s;
  },
  async indicatorDrawings() {
    const s = await widget();
    const swings = (data, highs, span) => {
      const out = [];
      for (let i = span; i < data.length - span; i++) {
        const v = highs ? data[i].high : data[i].low;
        let turn = true;
        for (let j = i - span; j <= i + span && turn; j++) if (j !== i && (highs ? data[j].high >= v : data[j].low <= v)) turn = false;
        if (turn) out.push({ bar: i, value: v });
      }
      return out;
    };
    class Swings extends IndicatorBase {
      descriptor = { id: 'swingShapes', name: 'Swings', placement: 'overlay', defaultConfig: {}, plots: [{ key: 'mid', title: 'Mid', color: 0 }] };
      calculate(data) {
        const values = new IndicatorValueMap();
        const series = data.map((b, i) => { const point = { mid: (b.high + b.low) / 2 }; values.set(b.time, point); return i > 0 ? point : null; });
        const highs = swings(data, true, 8).slice(-6);
        const lows = swings(data, false, 8).slice(-6);
        const last = data.length - 1;
        const drawings = [
          ...highs.map((at) => ({ kind: 'label', at, text: 'H ' + at.value.toFixed(0), color: '#ef4444' })),
          ...lows.map((at) => ({ kind: 'label', at, text: 'L ' + at.value.toFixed(0), color: '#22c55e', position: 'below' })),
          ...(highs.length ? [{ kind: 'line', from: highs.at(-1), to: { bar: highs.at(-1).bar + 1, value: highs.at(-1).value }, color: '#ef4444', lineStyle: 'dashed', extend: 'right' }] : []),
          ...(lows.length ? [{ kind: 'line', from: lows.at(-1), to: { bar: last, value: lows.at(-1).value }, color: '#22c55e', width: 2 }] : []),
          { kind: 'box', from: { bar: last - 40, value: data[last - 40].high + 50 }, to: { bar: last - 20, value: data[last - 20].low - 50 }, color: '#3b82f6', fill: '#3b82f622', text: 'Range' },
        ];
        return { values, series, drawings };
      }
    }
    class PaneMarks extends IndicatorBase {
      descriptor = { id: 'paneShapes', name: 'Pane shapes', placement: 'panel', defaultConfig: {}, plots: [{ key: 'v', title: 'Momentum', color: 0 }] };
      calculate(data) {
        const values = new IndicatorValueMap();
        const series = data.map((b, i) => { if (i < 10) return null; const point = { v: b.close - data[i - 10].close }; values.set(b.time, point); return point; });
        const last = data.length - 1;
        const drawings = [
          { kind: 'line', from: { bar: 10, value: 0 }, to: { bar: last, value: 0 }, color: '#787b86', lineStyle: 'dotted' },
          { kind: 'label', at: { bar: last - 5, value: series[last - 5]?.v ?? 0 }, text: 'Now', style: 'bubble', position: 'center' },
        ];
        return { values, series, drawings };
      }
    }
    s.chart.registerIndicator(new Swings());
    s.chart.registerIndicator(new PaneMarks());
    const overlay = s.chart.addIndicator('swingShapes');
    s.chart.addIndicator('paneShapes');
    const checks = () => {
      const drawn = s.chart.getIndicatorOutput(overlay)?.drawings ?? [];
      return drawn.length > 4 ? [] : ['the scene has too few shapes to draw'];
    };
    return { ...s, checks };
  },

  /**
   * An indicator's labels at the highest bar of the view, by its left edge,
   * under a legend made deep by four more indicators' rows: a label the
   * legend would cover goes to its point's other side, else beside it.
   */
  async labelsUnderLegend() {
    const s = await widget();
    const data = s.chart.getData();
    const SPAN = 60;
    // The latest bar that is the highest of the view it starts (two bars before it, SPAN after).
    let top = Math.max(2, data.length - SPAN - 1);
    while (top > 2 && data.slice(top - 2, top + SPAN + 1).some((b) => b.high > data[top].high)) top--;
    class HighWords extends IndicatorBase {
      descriptor = { id: 'highWords', name: 'High words', placement: 'overlay', defaultConfig: {}, plots: [{ key: 'mid', title: 'Mid', color: 0 }] };
      calculate(bars) {
        const values = new IndicatorValueMap();
        const series = bars.map((b) => { const point = { mid: (b.high + b.low) / 2 }; values.set(b.time, point); return point; });
        const at = { bar: top, value: bars[top].high };
        return { values, series, drawings: [
          { kind: 'label', at, text: 'High ' + at.value.toFixed(0), color: '#ef4444' },
          { kind: 'label', at: { bar: top + 4, value: bars[top + 4].high }, text: 'Left of it', position: 'left', color: '#2962ff' },
        ] };
      }
    }
    for (const id of ['sma', 'ema', 'bb', 'vwap']) s.chart.addIndicator(id);
    s.chart.registerIndicator(new HighWords());
    s.chart.addIndicator('highWords');
    s.chart.setVisibleRange(data[top - 2].time, data[top + SPAN].time);
    // The widget reports the legend's rows a frame or two after they are laid out.
    await new Promise((resolve) => setTimeout(resolve, 400));
    return s;
  },

  /** Tables in the pane's corners, under the legend's rows and one another, over lines through many points, spaces between lines and boxes. */
  async indicatorTables() {
    const s = await widget();
    const cell = (column, row, text, more = {}) => ({ column, row, text, ...more });
    const UP = '#089981';
    const DOWN = '#f23645';
    const figures = (data) => {
      const last = data.at(-1);
      const rows = [['Trend', last.close > data.at(-40).close ? 'Up' : 'Down'], ['Range', (last.high - last.low).toFixed(1)], ['Volume', String(Math.round(last.volume))]];
      return rows.flatMap(([name, text], row) => [cell(0, row + 1, name, { align: 'left' }), cell(1, row + 1, text, row === 0 ? { color: text === 'Up' ? UP : DOWN } : { align: 'right' })]);
    };
    class Shapes extends IndicatorBase {
      descriptor = { id: 'tableShapes', name: 'Structure', placement: 'overlay', defaultConfig: {}, plots: [{ key: 'mid', title: 'Mid', color: 0 }] };
      calculate(data) {
        const values = new IndicatorValueMap();
        const series = data.map((b) => { const point = { mid: (b.high + b.low) / 2 }; values.set(b.time, point); return point; });
        const n = data.length - 1;
        const at = (back, key) => ({ bar: n - back, value: data[n - back][key] });
        const upper = { kind: 'line', from: at(50, 'high'), to: at(10, 'high'), color: '#2962ff', extend: 'right' };
        const lower = { kind: 'line', from: at(50, 'low'), to: at(10, 'low'), color: '#2962ff', extend: 'right' };
        const drawings = [
          upper, lower, { kind: 'lineFill', lines: [upper, lower], color: 'rgba(41, 98, 255, 0.12)' },
          { kind: 'polyline', points: [70, 62, 55, 48, 40].map((back, i) => at(back, i % 2 ? 'high' : 'low')), color: '#f7931a', width: 2 },
          { kind: 'polyline', curved: true, closed: true, points: [at(36, 'low'), at(30, 'high'), at(24, 'high'), at(20, 'low')], color: '#9c27b0', fill: 'rgba(156, 39, 176, 0.2)' },
          { kind: 'box', from: { bar: n - 16, value: Math.min(...data.slice(-40).map((b) => b.low)) - 100 }, to: { bar: n - 4, value: Math.min(...data.slice(-40).map((b) => b.low)) - 600 }, color: DOWN, fill: 'rgba(242, 54, 69, 0.15)', extend: 'right', text: 'Supply\n4h', align: 'left', verticalAlign: 'top' },
          { kind: 'label', at: at(0, 'close'), text: 'Entry 64.2k\nStop 63.1k', position: 'right', align: 'left', color: '#363a45' },
          { kind: 'label', at: at(60, 'low'), text: 'Left', position: 'left', color: UP },
          { kind: 'table', position: 'top-left', columns: 2, rows: 4, background: theme === 'dark' ? '#1e222d' : '#f0f3fa', frameColor: '#787b86', cells: [cell(0, 0, 'Structure', { columnSpan: 2, color: '#2962ff' }), ...figures(data)] },
          { kind: 'table', position: 'top-right', columns: 1, rows: 1, cells: [cell(0, 0, 'Bullish', { color: UP, size: 16 })] },
          { kind: 'table', position: 'bottom-right', columns: 2, rows: 4, borderColor: '#787b86', frameColor: '#787b86', frameWidth: 2, cells: [cell(0, 0, 'Last bars', { columnSpan: 2 }), ...figures(data)] },
          { kind: 'table', position: 'middle-left', columns: 1, rows: 1, cells: [cell(0, 0, 'A long line of words, as scripts write them, wider than a phone is', { align: 'left' })] },
        ];
        return { values, series, drawings };
      }
    }
    class Second extends IndicatorBase {
      descriptor = { id: 'tableSecond', name: 'Second', placement: 'overlay', defaultConfig: {}, plots: [{ key: 'v', title: 'High', color: 1 }] };
      calculate(data) {
        const values = new IndicatorValueMap();
        const series = data.map((b) => { const point = { v: b.high }; values.set(b.time, point); return point; });
        return { values, series, drawings: [
          { kind: 'table', position: 'top-right', columns: 1, rows: 2, background: '#363a45', cells: [cell(0, 0, 'Second'), cell(0, 1, 'under the first')] },
          { kind: 'table', position: 'top-left', columns: 1, rows: 1, cells: [cell(0, 0, 'second, top left', { color: '#f7931a' })] },
        ] };
      }
    }
    class PaneTable extends IndicatorBase {
      descriptor = { id: 'paneTable', name: 'Pane table', placement: 'panel', defaultConfig: {}, plots: [{ key: 'v', title: 'Momentum', color: 0 }] };
      calculate(data) {
        const values = new IndicatorValueMap();
        const series = data.map((b, i) => { if (i < 10) return null; const point = { v: b.close - data[i - 10].close }; values.set(b.time, point); return point; });
        return { values, series, drawings: [{ kind: 'table', position: 'bottom-left', columns: 2, rows: 1, cells: [cell(0, 0, 'Momentum'), cell(1, 0, (series.at(-1)?.v ?? 0).toFixed(1), { color: UP })] }] };
      }
    }
    for (const plugin of [new Shapes(), new Second(), new PaneTable()]) s.chart.registerIndicator(plugin);
    s.chart.addIndicator('tableShapes');
    s.chart.addIndicator('tableSecond');
    s.chart.addIndicator('paneTable');
    await new Promise((resolve) => setTimeout(resolve, 100));
    return s;
  },

  /** The alert form opened on a trend line, over alerts on a line, a drawing and a level, with how often each fires. */
  async alertForm() {
    const s = await widget();
    const bars = s.chart.getData();
    const at = (n) => ({ time: bars.at(-n).time, price: bars.at(-n).low });
    const line = s.chart.addDrawing({ type: 'ray', anchors: [at(60), at(20)] });
    const ema = s.chart.addIndicator('ema', { period: 9 });
    const rsi = s.chart.addIndicator('rsi');
    s.chart.createAlert({ on: { indicator: ema }, condition: 'crossing', value: 65000, trigger: 'oncePerBarClose', message: 'EMA 9 at 65k' });
    s.chart.createAlert({ on: { indicator: ema }, with: { drawing: line }, condition: 'crossingDown', trigger: 'everyTime' });
    s.chart.createAlert({ on: { indicator: rsi }, condition: 'greaterThan', value: 70, trigger: 'oncePerBar', expiresAt: bars.at(-1).time + 30 * 86400000 });
    s.widget.openAlertForm({ with: { drawing: line }, condition: 'crossingUp', trigger: 'oncePerBarClose' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    const checks = () => {
      const problems = [];
      if (host.querySelector('.tcw-alerts-form')?.hidden !== false) problems.push('the form is not open');
      if (host.querySelector('.tcw-alerts-target')?.value !== `drawing:${line}`) problems.push('the form is not on the trend line');
      for (const el of host.querySelectorAll('.tcw-alerts-form select, .tcw-alerts-form input')) {
        if (!el.hidden && el.offsetParent && el.scrollWidth > el.clientWidth + 1 && el.tagName === 'SELECT') problems.push(`a field is cut: ${el.className}`);
      }
      return problems;
    };
    return { ...s, checks };
  },

  /** Labels and words on an inverted scale: they point at their bars. */
  async markWordsInverted() {
    const s = await SCENES.markWords();
    s.chart.setInvertScale(true);
    return s;
  },

  /** Fair value gaps, the filled ones kept: a box for each, the open ones to the right edge. */
  async fairValueGaps() {
    const s = await widget();
    s.chart.addIndicator('fvg', { showFilled: 1 });
    const gaps = detectFairValueGaps(s.chart.getData());
    const checks = () => (gaps.length > 0 ? [] : ['the scene has no fair value gap to draw']);
    return { ...s, checks };
  },
};

const stage = { scene, theme, ready: false, errors: [] };
window.stage = stage;
addEventListener('error', (e) => stage.errors.push(String(e.message)));
addEventListener('unhandledrejection', (e) => stage.errors.push(String(e.reason)));
try {
  // The scenes open panels, add indicators and look at them at once: their code first, which a
  // page loads when idle (the panels) or as an indicator is first added.
  await Promise.all([ChartWidget.preload(), Chart.preloadIndicators()]);
  Object.assign(stage, await SCENES[scene]());
} catch (e) {
  stage.errors.push(String(e));
}
stage.ready = true;
