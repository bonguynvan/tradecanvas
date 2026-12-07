// @vitest-environment jsdom
import { describe, it, beforeAll, expect, beforeEach, afterEach, vi } from 'vitest';
import type { ChartOptions, OrderPlaceIntent, SessionPhaseInfo } from '@tradecanvas/commons';
import { preloadDialogs } from '../widgetDialogs.js';

// The order ticket loads its code when first opened.
beforeAll(preloadDialogs);

/** Stand-in for the canvas-backed Chart: anything not written here is a no-op; tests send its events. */
class FakeChart {
  static last: FakeChart;
  private listeners = new Map<string, ((e: { payload: unknown }) => void)[]>();
  constructor(_host: HTMLElement, public options: ChartOptions) {
    FakeChart.last = this;
    return new Proxy(this, {
      get: (target, key, receiver) => (key in target ? Reflect.get(target, key, receiver) : () => undefined),
    });
  }
  on(event: string, cb: (e: { payload: unknown }) => void): void {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), cb]);
  }
  emit(event: string, payload: unknown): void {
    for (const cb of this.listeners.get(event) ?? []) cb({ payload });
  }
  /** The orders asked for, each as it was sent: with the id the chart gives it. */
  placed: OrderPlaceIntent[] = [];
  placeOrderIntent(intent: OrderPlaceIntent): OrderPlaceIntent {
    const sent = { ...intent, clientOrderId: `c${this.placed.length + 1}` };
    this.placed.push(sent);
    return sent;
  }
  market: { volumeUnit?: number } | null = null;
  quote: { bid?: number; ask?: number } | null = null;
  replay = false;
  broker: object | null = null;
  getMarket(): { volumeUnit?: number } | null { return this.market; }
  getBidAsk(): { bid?: number; ask?: number } | null { return this.quote; }
  isReplayActive(): boolean { return this.replay; }
  getExecutionAdapter(): object | null { return this.broker; }
  getData(): unknown[] { return [{ time: 1, open: 100, high: 100, low: 100, close: 100, volume: 1 }]; }
  getPriceLimits(): null { return null; }
  roundPrice(price: number): number { return price; }
  getPriceStep(): number { return 0.01; }
  getDrawings(): unknown[] { return []; }
  getIndicatorPanes(): unknown[] { return []; }
  getActiveIndicators(): unknown[] { return []; }
  getPlotRect() { return { x: 0, y: 0, width: 600, height: 300 }; }
  getLegendBottom(): number { return 40; }
  isTimeAligned(): boolean { return true; }
  isTimeframeAllowed(): boolean { return true; }
  isAutoScale(): boolean { return true; }
  isInvertScale(): boolean { return false; }
  getOrders(): unknown[] { return []; }
  /** What the widget asks the chart to ask before a bracket or a draft is sent. */
  gate: (() => boolean) | null = null;
  setOrderGate(gate: (() => boolean) | null): void { this.gate = gate; }
  /** What the widget asks the chart to ask before a button on the chart closes or reverses a position. */
  guard: ((action: string, id: string, send: () => void) => void) | null = null;
  setPositionGuard(guard: (action: string, id: string, send: () => void) => void): void { this.guard = guard; }
  /** The symbols said for bars set by hand, and how often the fills were forgotten. */
  said: string[] = [];
  cleared = 0;
  setSymbol(symbol: string): void { this.said.push(symbol); }
  getSymbol(): string { return this.said.at(-1) ?? ''; }
  clearFills(): void { this.cleared += 1; }
  getPositions: () => unknown[] = () => [];
  getFills(): unknown[] { return []; }
  getRequiredSymbols(): string[] { return []; }
  getTradingTime(): number { return Date.UTC(2026, 10, 23); }
  formatPrice(v: number): string { return v.toFixed(2); }
  /** The session phase the host gave: tests set it and send sessionPhaseChange. */
  phase: SessionPhaseInfo | null = null;
  getSessionPhase(): SessionPhaseInfo | null { return this.phase; }
  setPhase(phase: SessionPhaseInfo | null): void {
    this.phase = phase;
    this.emit('sessionPhaseChange', { phase });
  }
}

vi.mock('../../Chart.js', () => ({ Chart: FakeChart }));

const { ChartWidget } = await import('../ChartWidget.js');

let host: HTMLDivElement;
let widget: InstanceType<typeof ChartWidget>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
});

afterEach(() => {
  widget?.destroy();
  host.remove();
  vi.useRealTimers();
});

type Trading = {
  trading: {
    setFeed(health: 'live' | 'quiet' | 'down'): void;
    openOrderTicket(price?: number): void;
    closePosition(positionId: string, send?: () => void): void;
  };
};
type Feed = { adapter: object | null; state: { connectionState: string }; checkFeed(): void };
const trading = () => (widget as unknown as Trading).trading;
const toasts = () => [...host.querySelectorAll<HTMLElement>('.tcw-toast')].map((t) => t.textContent?.trim());
const place = () => host.querySelector<HTMLButtonElement>('.tcw-ticket-place')!;
const problems = () => host.querySelector('.tcw-ticket-problems')?.textContent ?? '';
const badge = () => host.querySelector<HTMLElement>('.tcw-status-market')!;
const indicator = () => host.querySelector('.tcw-status-indicator')?.textContent ?? '';

// A broker's feed said trading was halted; the status bar still said "Open" by the hours, and the ticket sent market orders into the halt.
describe('ChartWidget: the session phase the host gives', () => {
  it('shows in the status bar, with its reason and end in its title, and gives way to the hours when taken back', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 11, 7, 3));
    widget = new ChartWidget(host, { symbol: 'AAA', trading: true, timezone: 'UTC' });
    FakeChart.last.setPhase({ phase: 'halted', reason: 'Volatility pause', until: Date.UTC(2026, 11, 7, 3, 15) });
    expect(badge().hidden).toBe(false);
    expect(badge().dataset.state).toBe('halted');
    expect(badge().querySelector('.tcw-status-market-text')?.textContent).toBe('Halted');
    expect(badge().title).toBe('Halted: Volatility pause · until 03:15');
    FakeChart.last.setPhase({ phase: 'premarket' });
    expect(badge().dataset.state).toBe('extended');
    expect(badge().title).toBe('Pre-market');
    FakeChart.last.setPhase({ phase: 'regular' });
    expect(badge().dataset.state).toBe('open');
    // No hours on the symbol: nothing to say.
    FakeChart.last.setPhase(null);
    expect(badge().hidden).toBe(true);
  });

  it.each([
    ['halted', 'Trading is halted'],
    ['maintenance', 'The market is in maintenance'],
  ] as const)('sends no market order from the ticket while %s, and says why', (phase, said) => {
    widget = new ChartWidget(host, { symbol: 'AAA', trading: true, confirmOrders: false });
    trading().openOrderTicket();
    expect(place().disabled).toBe(false);
    FakeChart.last.setPhase({ phase });
    expect(place().disabled).toBe(true);
    expect(problems()).toContain(said);
    FakeChart.last.setPhase({ phase: 'regular' });
    expect(place().disabled).toBe(false);
    expect(problems()).toBe('');
  });

  it('sends no order of the broker’s market kinds into a halt either: the venue takes none', () => {
    widget = new ChartWidget(host, { symbol: 'VNM', trading: true, confirmOrders: false, orderRules: { orderKinds: [{ code: 'LO', type: 'limit' }, { code: 'ATO', type: 'market' }] } });
    FakeChart.last.setPhase({ phase: 'halted' });
    trading().openOrderTicket();
    [...host.querySelectorAll<HTMLElement>('.tcw-order-ticket [data-ticket-field="type"] [role=radio]')].find((k) => k.textContent === 'ATO')!.click();
    expect(place().disabled).toBe(true);
    expect(problems()).toContain('Trading is halted');
    // An auction is when it trades.
    FakeChart.last.setPhase({ phase: 'auction' });
    expect(place().disabled).toBe(false);
  });

  it('holds back a position reversed in a halt, and one confirmed only after the halt began', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', trading: true });
    FakeChart.last.getPositions = () => [{ id: 'p1', side: 'buy', quantity: 1, entryPrice: 100 }];
    const sent: string[] = [];
    (trading() as unknown as { reversePosition(id: string, send: () => void): void }).reversePosition('p1', () => sent.push('reverse'));
    // Asked, then halted while the dialog is up.
    FakeChart.last.setPhase({ phase: 'maintenance' });
    host.querySelector<HTMLButtonElement>('.tcw-confirm .tcw-done-btn')!.click();
    expect(sent).toEqual([]);
    expect(toasts().at(-1)).toContain('maintenance');
    (trading() as unknown as { reversePosition(id: string, send: () => void): void }).reversePosition('p1', () => sent.push('reverse'));
    expect(sent).toEqual([]);
  });

  it('lets a limit order through a halt: it waits on the book', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', trading: true, confirmOrders: false });
    FakeChart.last.setPhase({ phase: 'halted' });
    trading().openOrderTicket(95);
    expect(place().disabled).toBe(false);
    place().click();
    expect(FakeChart.last.placed.map((o) => o.type)).toEqual(['limit']);
  });

  it('holds back a position closed at the market while trading is halted, and says why', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', trading: true, confirmOrders: false });
    FakeChart.last.getPositions = () => [{ id: 'p1', side: 'buy', quantity: 1, entryPrice: 100 }];
    FakeChart.last.setPhase({ phase: 'halted' });
    const sent: string[] = [];
    trading().closePosition('p1', () => sent.push('p1'));
    expect(sent).toEqual([]);
    expect(toasts().at(-1)).toContain('Trading is halted');
    FakeChart.last.setPhase({ phase: 'postmarket' });
    trading().closePosition('p1', () => sent.push('p1'));
    // After hours the market still trades: it goes.
    expect(sent).toEqual(['p1']);
  });

  it('does not call a feed quiet while trading is halted: a halt tells nothing', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 11, 7, 3));
    widget = new ChartWidget(host, { symbol: 'AAA', trading: true, confirmOrders: false });
    const feed = widget as unknown as Feed;
    const chart = FakeChart.last as FakeChart & { getFeedTime(): number | null };
    feed.adapter = {};
    feed.state = { ...feed.state, connectionState: 'connected' };
    const told = Date.now();
    chart.getFeedTime = () => told;
    vi.setSystemTime(told + 120_000);
    FakeChart.last.setPhase({ phase: 'halted' });
    feed.checkFeed();
    expect(indicator()).not.toContain('No price updates');
    FakeChart.last.setPhase({ phase: 'regular' });
    feed.checkFeed();
    expect(indicator()).toContain('No price updates');
  });
});
