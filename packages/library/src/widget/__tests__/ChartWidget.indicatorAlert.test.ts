// @vitest-environment jsdom
import { describe, it, beforeAll, expect, beforeEach, afterEach, vi } from 'vitest';
import type { ChartOptions } from '@tradecanvas/commons';
import { preloadDialogs } from '../widgetDialogs.js';

// A widget's dialogs load their code when first opened.
beforeAll(preloadDialogs);

/** Stand-in for the canvas-backed Chart: anything not written here is a no-op; tests send its events. */
class FakeChart {
  static last: FakeChart;
  static places = false;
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
  placesBrackets(): boolean { return FakeChart.places; }
  /** The brackets started, and the sizes set while one is placed. */
  started: unknown[][] = [];
  sizes: unknown[] = [];
  market: { volumeUnit?: number } | null = null;
  startBracket(...args: unknown[]): boolean { this.started.push(args); return true; }
  setBracketSize(size: unknown): void { this.sizes.push(size); }
  getMarket(): { volumeUnit?: number } | null { return this.market; }
  getData(): unknown[] { return []; }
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
  getPositions(): unknown[] { return []; }
  getFills(): unknown[] { return []; }
  getRequiredSymbols(): string[] { return []; }
  formatPrice(v: number): string { return v.toFixed(2); }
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
  FakeChart.places = false;
});

const toasts = () => [...host.querySelectorAll<HTMLElement>('.tcw-toast')].map((t) => t.textContent?.trim());
const alert = { instanceId: 'rsiAlert-1', id: 'rsiAlert', name: 'RSI alert', time: 1_700_000_000_000, message: 'RSI closed at 71.2' };

describe('ChartWidget: an alert an indicator sends itself', () => {
  it('is said in a toast, with the indicator that sent it and its words', () => {
    widget = new ChartWidget(host, { symbol: 'AAA' });

    FakeChart.last.emit('indicatorAlert', alert);

    expect(toasts()).toEqual(['Alert: RSI alert — RSI closed at 71.2']);
  });

  it('says the name the indicator gives the alert, when it gives one', () => {
    widget = new ChartWidget(host, { symbol: 'AAA' });

    FakeChart.last.emit('indicatorAlert', { ...alert, title: 'Overbought' });

    expect(toasts()).toEqual(['Alert: RSI alert: Overbought — RSI closed at 71.2']);
  });

  it('writes the words as text, never as markup', () => {
    widget = new ChartWidget(host, { symbol: 'AAA' });

    FakeChart.last.emit('indicatorAlert', { ...alert, message: '<img src=x onerror=alert(1)>' });

    expect(host.querySelector('.tcw-toast img')).toBeNull();
    expect(toasts()[0]).toContain('<img src=x onerror=alert(1)>');
  });

  it('sounds or notifies for the first few of many sent at once, and for the next task again', async () => {
    const { AlertNotifier } = await import('../AlertNotifier.js');
    const notify = vi.spyOn(AlertNotifier.prototype, 'notify').mockImplementation(() => {});
    widget = new ChartWidget(host, { symbol: 'AAA', alertNotifications: { sound: true } });

    for (let i = 0; i < 10; i++) FakeChart.last.emit('indicatorAlert', { ...alert, message: `alert ${i}` });
    const atOnce = notify.mock.calls.length;
    await Promise.resolve();
    FakeChart.last.emit('indicatorAlert', alert);

    expect(atOnce).toBe(3);
    expect(toasts()).toEqual(['Alert: RSI alert — RSI closed at 71.2']);
    expect(notify).toHaveBeenCalledTimes(4);
    notify.mockRestore();
  });

  it('says nothing with the alerts feature off', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', features: { alerts: false } });

    FakeChart.last.emit('indicatorAlert', alert);

    expect(toasts()).toEqual([]);
  });
});
