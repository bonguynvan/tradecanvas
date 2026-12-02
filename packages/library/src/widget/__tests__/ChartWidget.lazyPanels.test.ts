// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { ChartOptions, FeaturesConfig } from '@tradecanvas/commons';
import { DIALOGS, preloadDialogs } from '../widgetDialogs.js';

/** Stand-in for the canvas-backed Chart: what the dock's panels read of it. */
class FakeChart {
  static last: FakeChart;
  private listeners = new Map<string, ((e: { payload: unknown }) => void)[]>();
  features: Partial<FeaturesConfig>;

  constructor(_host: HTMLElement, public options: ChartOptions) {
    FakeChart.last = this;
    this.features = { ...options.features };
    return new Proxy(this, {
      get: (target, key, receiver) =>
        key in target ? Reflect.get(target, key, receiver) : () => undefined,
    });
  }

  on(event: string, cb: (e: { payload: unknown }) => void): void {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), cb]);
  }
  emit(event: string, payload: unknown = {}): void {
    for (const cb of this.listeners.get(event) ?? []) cb({ payload });
  }
  setFeatures(patch: Partial<FeaturesConfig>): void { this.features = { ...this.features, ...patch }; }
  getFeatures(): Partial<FeaturesConfig> { return this.features; }
  getDrawings(): unknown[] { return []; }
  getSelectedDrawingIds(): string[] { return []; }
  roundPrice(p: number): number { return Math.round(p); }
  getData(): { close: number; time: number }[] { return [{ close: 100, time: 0 }]; }
  getActiveIndicators(): unknown[] { return []; }
  getIndicatorPanes(): unknown[] { return []; }
  getPlotRect() { return { x: 0, y: 0, width: 600, height: 300 }; }
  getLegendBottom(): number { return 40; }
  isTimeAligned(): boolean { return true; }
  isTimeframeAllowed(): boolean { return true; }
  isAutoScale(): boolean { return true; }
  isInvertScale(): boolean { return false; }
  getOrders(): unknown[] { return []; }
  getPositions(): unknown[] { return []; }
  getFills(): unknown[] { return []; }
  getIndicatorOutput(): null { return null; }
  getPaneScale() { return { log: false, invert: false, percent: false }; }
  alerts = [{ id: 'a1', price: 105, condition: 'crossing', triggered: false, channel: 'price' }];
  getAlerts(): unknown[] { return this.alerts; }
  formatPrice(v: number): string { return v.toFixed(2); }
  getStyleValue(): unknown { return null; }
}

vi.mock('../../Chart.js', () => ({ Chart: FakeChart }));

const { ChartWidget } = await import('../ChartWidget.js');

let host: HTMLDivElement;
let widget: InstanceType<typeof ChartWidget>;

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1366 });
  host = document.createElement('div');
  document.body.appendChild(host);
});

afterEach(() => {
  widget.destroy();
  host.remove();
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
});

const make = () => {
  widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false, tape: true, depthLadder: true });
  return widget;
};

/** Lets a panel whose code was asked for load and open, as a page does. */
async function loaded(): Promise<void> {
  await preloadDialogs();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

const dockPage = (selector: string) => host.querySelector<HTMLElement>(`.tcw-dock-panel > ${selector}`);

/** The dock's pages whose panels load their code when first opened: page, its module, its element. */
const PANELS = [
  { page: 'alerts', module: 'alertsPanel', selector: '.tcw-alerts-panel' },
  { page: 'objectTree', module: 'objectTree', selector: '.tcw-tree-panel' },
  { page: 'symbolInfo', module: 'symbolInfo', selector: '.tcw-syminfo' },
  { page: 'tape', module: 'tape', selector: '.tcw-tape' },
  { page: 'orderTicket', module: 'orderTicket', selector: '.tcw-ticket-dock' },
  { page: 'depthLadder', module: 'depthLadder', selector: '.tcw-ladder' },
] as const;

// These run in order: the first sees the code before any test loaded it.
describe('ChartWidget panels loaded when first opened', () => {
  it('makes none of them up front, and leaves a page shut that was shut while its code loaded', async () => {
    make();
    for (const { page, module, selector } of PANELS) {
      expect(DIALOGS[module].get(), page).toBeNull();
      expect(host.querySelector(selector), page).toBeNull();
      expect(widget.openPanel(page), page).toBe(true);
      widget.closePanel();
    }
    // The account panel, out of the dock: pressed twice while its code came, it is shut.
    expect(DIALOGS.accountPanel.get()).toBeNull();
    widget.toggleAccountPanel();
    widget.toggleAccountPanel();
    await loaded();
    expect(host.querySelector<HTMLElement>('.tcw-account')?.hidden ?? true).toBe(true);
    for (const { page, selector } of PANELS) {
      expect(host.querySelector<HTMLElement>(selector)?.hidden ?? true, page).toBe(true);
    }
    expect(host.querySelector<HTMLElement>('.tcw-dock-panel')?.hidden).toBe(true);
  });

  it('makes each in the dock, in its page’s place, as it opens', () => {
    make();
    for (const { page, selector } of PANELS) {
      widget.openPanel(page);
      const panel = dockPage(selector);
      expect(panel, page).not.toBeNull();
      expect(panel!.hidden, page).toBe(false);
      expect(panel!.classList.contains('tcw-dock-page'), page).toBe(true);
    }
    // One page for each button: no slot left beside a panel.
    expect(host.querySelectorAll('.tcw-dock-panel > .tcw-dock-page')).toHaveLength(host.querySelectorAll('.tcw-dock-rail [data-page]').length);
  });

  it('opens the account panel where it lives, and shuts it', () => {
    make();
    widget.toggleAccountPanel(true);
    const panel = host.querySelector<HTMLElement>('.tcw-account-dock > .tcw-account')!;
    expect(panel.hidden).toBe(false);
    widget.toggleAccountPanel();
    expect(panel.hidden).toBe(true);
  });

  it('shows the alerts as they are as the panel opens', () => {
    make();
    widget.openPanel('alerts');
    expect(dockPage('.tcw-alerts-panel')!.textContent).toContain('105');
  });

  it('opens the order ticket on the side asked for, in the dock', () => {
    make();
    widget.trading.openOrderTicket(101, { side: 'sell' });
    const ticket = widget.trading.orderTicket!;
    expect(ticket.isOpen()).toBe(true);
    expect(ticket.isDocked()).toBe(true);
    expect(dockPage('.tcw-ticket-dock')!.hidden).toBe(false);
  });

  it('starts the depth ladder on the book that came before it was made', () => {
    make();
    widget.setDepth({ bids: [{ price: 99.5, size: 7 }], asks: [{ price: 100.5, size: 3 }] });
    widget.openPanel('depthLadder');
    const ladder = dockPage('.tcw-ladder')!;
    expect(ladder.textContent).toContain('99.5');
    expect(ladder.textContent).toContain('100.5');
  });

  it('opens the alerts form on what was asked for', () => {
    make();
    widget.openAlertForm({ on: 'price', value: 120 });
    const panel = dockPage('.tcw-alerts-panel')!;
    expect(panel.hidden).toBe(false);
    expect([...panel.querySelectorAll<HTMLInputElement>('input')].some((i) => i.value === '120')).toBe(true);
  });

  it('shuts a page whose code failed to load, and tries again at the next press', async () => {
    make();
    const toasts = () => host.querySelectorAll('.tcw-toast').length;
    vi.spyOn(DIALOGS.tape, 'get').mockReturnValue(null);
    vi.spyOn(DIALOGS.tape, 'load').mockRejectedValueOnce(new Error('offline'));
    widget.openPanel('tape');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(host.querySelector('.tcw-dock-rail [data-page="tape"]')!.getAttribute('aria-pressed')).toBe('false');
    expect(host.querySelector<HTMLElement>('.tcw-dock-panel')!.hidden).toBe(true);
    vi.restoreAllMocks();
    widget.openPanel('tape');
    expect(dockPage('.tcw-tape')!.hidden).toBe(false);

    // The account panel, out of the dock: the next press opens it.
    vi.spyOn(DIALOGS.accountPanel, 'get').mockReturnValue(null);
    vi.spyOn(DIALOGS.accountPanel, 'load').mockRejectedValueOnce(new Error('offline'));
    widget.toggleAccountPanel();
    await new Promise((resolve) => setTimeout(resolve, 0));
    vi.restoreAllMocks();
    widget.toggleAccountPanel();
    expect(host.querySelector<HTMLElement>('.tcw-account')!.hidden).toBe(false);
    expect(toasts()).toBeGreaterThan(0);
  });
});
