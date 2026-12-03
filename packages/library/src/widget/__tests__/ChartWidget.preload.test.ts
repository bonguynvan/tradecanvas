// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import type { ChartOptions, FeaturesConfig } from '@tradecanvas/commons';
import { BASE_DIALOGS, DIALOGS } from '../widgetDialogs.js';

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

const loadedParts = () => Object.entries(DIALOGS).filter(([, part]) => part.get() !== null).map(([name]) => name).sort();

// These run in order: the first sees the code before anything loaded it.
describe('the code a page loads before a part opens', () => {
  it('is, when the page is idle, the dialogs and the panels this widget has, and no other', async () => {
    const idle: (() => void)[] = [];
    vi.stubGlobal('requestIdleCallback', (run: () => void) => idle.push(run));
    vi.stubGlobal('cancelIdleCallback', () => {});
    const host = document.createElement('div');
    document.body.appendChild(host);
    // No trading, no tape, no ladder: none of their code.
    const widget = new ChartWidget(host, { symbol: 'AAA', trading: false });
    expect(loadedParts()).toEqual([]);
    for (const run of idle) run();
    // Each part's code comes in its own time: on a busy machine the last a while after the first.
    const expected = ['alertsPanel', 'commandPalette', 'drawingSettings', 'goToDate', 'hotkeySheet', 'indicatorPicker', 'indicatorSettings', 'objectTree', 'settings', 'symbolInfo', 'symbolSearch'];
    await vi.waitFor(() => expect(loadedParts()).toEqual(expected), { timeout: 4000 });
    // And no more come after: what the widget has not is never asked for.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(loadedParts()).toEqual(expected);
    widget.destroy();
    host.remove();
    vi.unstubAllGlobals();
  });

  it('knows every part: a dialog of every widget, or a panel a widget has when made with it', () => {
    const panels = ['alertsPanel', 'objectTree', 'symbolInfo', 'tape', 'accountPanel', 'orderTicket', 'depthLadder'];
    expect(Object.keys(DIALOGS).filter((name) => !BASE_DIALOGS.includes(name as never) && !panels.includes(name))).toEqual([]);
  });

  it('is all of it with ChartWidget.preload, and at once after', async () => {
    await ChartWidget.preload();
    expect(loadedParts()).toEqual(Object.keys(DIALOGS).sort());
    await expect(ChartWidget.preload()).resolves.toBeUndefined();
  });
});
