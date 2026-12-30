// @vitest-environment jsdom
import { describe, beforeAll, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { preloadDialogs } from '../widgetDialogs.js';
import type { ChartOptions, DrawingState } from '@tradecanvas/commons';
import { resolveWidgetUI, typeSize } from '../widgetUI.js';

type Box = { x: number; y: number; width: number; height: number };

/** Tools that write text in a box: the fake gives them a Text tab and a fill. */
const TEXT_TOOLS = ['text', 'note', 'callout'];

/** Stand-in for the canvas-backed Chart: selectable drawings and the calls it gets. */
class FakeChart {
  static last: FakeChart;
  private listeners = new Map<string, ((e: { payload: unknown }) => void)[]>();
  legend: Record<string, unknown>[] = [];
  styled: [Record<string, unknown>, string | undefined][] = [];
  removed: string[][] = [];
  locked: [string[], boolean][] = [];
  rect: Box | null = { x: 200, y: 160, width: 120, height: 60 };
  rects: Record<string, Box> = {};
  drawings: DrawingState[] = [{
    id: 'd1', type: 'trendLine', visible: true, locked: false,
    anchors: [{ time: 1, price: 10 }, { time: 2, price: 12 }],
    style: { color: '#2962ff', lineWidth: 2, lineStyle: 'solid' },
  }];
  selected: string[] = [];
  tool: string | null = null;

  constructor(_host: HTMLElement, public options: ChartOptions) {
    FakeChart.last = this;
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
  select(ids: string[]): void {
    this.selected = ids;
    this.emit('drawingSelect', { ids, primary: ids[0] ?? null });
  }
  setLegend(config: Record<string, unknown>): void { this.legend.push(config); }
  getDrawings(): DrawingState[] { return this.drawings; }
  getSelectedDrawingIds(): string[] { return this.selected; }
  isDrawingShown(id: string): boolean { return this.drawings.some((d) => d.id === id && d.visible); }
  getDrawingRect(id: string): Box | null { return this.rects[id] ?? this.rect; }
  getDrawingTool(): string | null { return this.tool; }
  isEraserMode(): boolean { return false; }
  isZoomAreaMode(): boolean { return false; }
  getPlotRect(): Box { return { x: 0, y: 0, width: 800, height: 500 }; }
  getDrawingToolDescriptor(type = 'trendLine') { return { type, name: type, options: {}, text: TEXT_TOOLS.includes(type), fill: TEXT_TOOLS.includes(type) }; }
  undos = 0;
  undo(): boolean { this.undos += 1; return true; }
  takenBack: string[] = [];
  takeBackDrawing(id: string): void { this.takenBack.push(id); }
  edits: [string, unknown][] = [];
  beginDrawingEdit(id: string): boolean { this.edits.push(['begin', id]); return true; }
  /** Where each drawing's words were drawn; none for one without words. */
  textRects: Record<string, Box> = {};
  getDrawingTextRect(id: string): Box | null { return this.textRects[id] ?? null; }
  /** The size the chart writes a line's words at: the look's, not the style's. */
  getDrawingTextSize(): number { return 15; }
  endDrawingEdit(id: string, how: { cancel: boolean }): void { this.edits.push(['end', [id, how.cancel]]); }
  getDrawingOptions() { return {}; }
  canAddDrawingAlert(): boolean { return true; }
  setSelectedDrawingStyle(style: Record<string, unknown>, id?: string): boolean { this.styled.push([style, id]); return true; }
  removeDrawings(ids: string[]): number {
    this.removed.push([...ids]);
    const gone = new Set(ids.filter((id) => !this.drawings.find((d) => d.id === id)?.locked));
    this.drawings = this.drawings.filter((d) => !gone.has(d.id));
    this.selected = this.selected.filter((id) => !gone.has(id));
    return gone.size;
  }
  setDrawingsLocked(ids: string[], locked: boolean): void { this.locked.push([[...ids], locked]); }
  updated: [string, Record<string, unknown>][] = [];
  updateDrawing(id: string, patch: Record<string, unknown>): boolean { this.updated.push([id, patch]); return true; }
  getData(): unknown[] { return []; }
  getFeatures(): Record<string, boolean> { return { trading: this.options.features?.trading !== false }; }
  roundPrice(p: number): number { return Math.round(p); }
  getPriceStep(): number { return 1; }
  placed: unknown[] = [];
  placeOrderIntent(intent: unknown): void { this.placed.push(intent); }
  getActiveIndicators(): unknown[] { return []; }
  getIndicatorPanes(): unknown[] { return []; }
  getLegendBottom(): number { return 0; }
  isTimeAligned(): boolean { return true; }
}

vi.mock('../../Chart.js', () => ({ Chart: FakeChart }));

const { ChartWidget } = await import('../ChartWidget.js');

let host: HTMLDivElement;
let widget: InstanceType<typeof ChartWidget>;

beforeEach(() => {
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
});

afterEach(() => {
  widget.destroy();
  host.remove();
});

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
const bar = () => host.querySelector<HTMLElement>('.tcw-sel-toolbar');
const button = (name: string) => bar()!.querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
const key = (el: Element, k: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

// The dialogs load their code when first opened; here it is in up front, so each opens at once.
beforeAll(preloadDialogs);

describe('ChartWidget OHLCV legend font', () => {
  it('draws the legend in the look’s figures face, at the size of the indicator rows', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false, ui: 'print' });
    const print = resolveWidgetUI('print').font;
    expect(FakeChart.last.legend.at(-1)).toMatchObject({ fontFamily: print.mono, fontSize: typeSize(print.size, -1) });
  });

  // The indicators' rows under it are in the look's small size: the prices over them were a pixel smaller.
  it('is in the look’s own small size where it has one: Graphite’s 12', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    expect(FakeChart.last.legend.at(-1)).toMatchObject({ fontSize: 12 });
    widget.setUI({ font: { smallSize: 14 } });
    expect(FakeChart.last.legend.at(-1)).toMatchObject({ fontSize: 14 });
  });

  it('follows the look when it changes', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    widget.setUI('terminal');
    const terminal = resolveWidgetUI('terminal').font;
    expect(FakeChart.last.legend.at(-1)).toMatchObject({ fontFamily: terminal.mono, fontSize: typeSize(terminal.size, -1) });
  });
});

describe('ChartWidget selection toolbar', () => {
  it('shows as soon as a drawing is selected, and goes when nothing is', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    expect(bar()?.hidden ?? true).toBe(true);
    FakeChart.last.select(['d1']);
    expect(bar()!.hidden).toBe(false);
    // Near the top of the plot, not on the drawing.
    expect(parseFloat(bar()!.style.top)).toBeLessThan(160);
    FakeChart.last.select([]);
    expect(bar()!.hidden).toBe(true);
  });

  describe('while a press on the chart is dragged', () => {
    const chartEl = () => host.querySelector<HTMLElement>('.tcw-chart-container')!;
    // jsdom has no PointerEvent: a MouseEvent of that name.
    const pointer = (type: string, x: number, y: number) => new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, buttons: 1 });

    it('goes, so it is not in the way of what is dragged, and comes back when the press ends', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      chartEl().dispatchEvent(pointer('pointerdown', 300, 200));
      // A press alone leaves it, and a wobble of the hand.
      expect(bar()!.hidden).toBe(false);
      window.dispatchEvent(pointer('pointermove', 302, 201));
      expect(bar()!.hidden).toBe(false);
      window.dispatchEvent(pointer('pointermove', 330, 220));
      expect(bar()!.hidden).toBe(true);
      // What changes under the drag does not bring it back.
      FakeChart.last.emit('drawingSelect', { ids: ['d1'], primary: 'd1' });
      expect(bar()!.hidden).toBe(true);
      window.dispatchEvent(pointer('pointerup', 330, 220));
      expect(bar()!.hidden).toBe(false);
    });

    it('comes back when the system takes the press away', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      chartEl().dispatchEvent(pointer('pointerdown', 300, 200));
      window.dispatchEvent(pointer('pointermove', 340, 200));
      expect(bar()!.hidden).toBe(true);
      window.dispatchEvent(pointer('pointercancel', 340, 200));
      expect(bar()!.hidden).toBe(false);
    });

    it('goes for a drawing picked and dragged in one press: the chart selects it after the press is seen', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      chartEl().dispatchEvent(pointer('pointerdown', 300, 200));
      FakeChart.last.select(['d1']);
      expect(bar()!.hidden).toBe(false);
      window.dispatchEvent(pointer('pointermove', 340, 220));
      expect(bar()!.hidden).toBe(true);
      window.dispatchEvent(pointer('pointerup', 340, 220));
      expect(bar()!.hidden).toBe(false);
    });

    it('stays for a press of the right button, and for a move after a release that was missed', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      chartEl().dispatchEvent(new MouseEvent('pointerdown', { clientX: 300, clientY: 200, bubbles: true, button: 2, buttons: 2 }));
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: 340, clientY: 200, bubbles: true, buttons: 2 }));
      expect(bar()!.hidden).toBe(false);
      chartEl().dispatchEvent(pointer('pointerdown', 300, 200));
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: 340, clientY: 200, bubbles: true, buttons: 0 }));
      expect(bar()!.hidden).toBe(false);
    });

    it('comes back when the release was missed after the drag began: a move with no button held ends it', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      chartEl().dispatchEvent(pointer('pointerdown', 300, 200));
      window.dispatchEvent(pointer('pointermove', 340, 200));
      expect(bar()!.hidden).toBe(true);
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: 345, clientY: 200, bubbles: true, buttons: 0 }));
      expect(bar()!.hidden).toBe(false);
    });

    it('follows the finger that pressed: another one moving or lifting changes nothing', () => {
      const finger = (type: string, x: number, y: number, pointerId: number) => {
        const e = pointer(type, x, y);
        Object.defineProperty(e, 'pointerId', { value: pointerId });
        return e;
      };
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      chartEl().dispatchEvent(finger('pointerdown', 300, 200, 1));
      // A second finger far from the first is no travel of the first.
      window.dispatchEvent(finger('pointermove', 500, 400, 2));
      expect(bar()!.hidden).toBe(false);
      window.dispatchEvent(finger('pointermove', 340, 200, 1));
      expect(bar()!.hidden).toBe(true);
      window.dispatchEvent(finger('pointerup', 500, 400, 2));
      expect(bar()!.hidden).toBe(true);
      window.dispatchEvent(finger('pointerup', 340, 200, 1));
      expect(bar()!.hidden).toBe(false);
    });

    it('stays for a drag that began on a control over the chart, not on the chart', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      const control = document.createElement('button');
      chartEl().appendChild(control);
      control.dispatchEvent(pointer('pointerdown', 300, 200));
      window.dispatchEvent(pointer('pointermove', 340, 200));
      expect(bar()!.hidden).toBe(false);
      window.dispatchEvent(pointer('pointerup', 340, 200));
    });

    it('goes for a drag that began on the chart’s canvas', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      const canvas = document.createElement('canvas');
      chartEl().appendChild(canvas);
      canvas.dispatchEvent(pointer('pointerdown', 300, 200));
      window.dispatchEvent(pointer('pointermove', 340, 200));
      expect(bar()!.hidden).toBe(true);
      window.dispatchEvent(pointer('pointerup', 340, 200));
    });

    it('stays for a move with no press on the chart', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      window.dispatchEvent(pointer('pointermove', 340, 200));
      expect(bar()!.hidden).toBe(false);
    });

    it('stays away after the drag when nothing is selected any more', () => {
      widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
      FakeChart.last.select(['d1']);
      chartEl().dispatchEvent(pointer('pointerdown', 300, 200));
      window.dispatchEvent(pointer('pointermove', 340, 200));
      FakeChart.last.select([]);
      window.dispatchEvent(pointer('pointerup', 340, 200));
      expect(bar()!.hidden).toBe(true);
    });
  });

  it('changes the colour, width and line style of the selection', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    button('color').click();
    host.querySelector<HTMLButtonElement>('.tcw-sel-swatch[data-color="#e8505b"]')!.click();
    button('width').click();
    host.querySelector<HTMLButtonElement>('.tcw-sel-option[data-width="3"]')!.click();
    button('lineStyle').click();
    host.querySelector<HTMLButtonElement>('.tcw-sel-option[data-style="dashed"]')!.click();
    expect(FakeChart.last.styled).toEqual([
      [{ color: '#e8505b' }, 'd1'],
      [{ lineWidth: 3 }, 'd1'],
      [{ lineStyle: 'dashed' }, 'd1'],
    ]);
  });

  it('locks, opens the settings and deletes', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    button('lock').click();
    expect(FakeChart.last.locked).toEqual([[['d1'], true]]);
    button('settings').click();
    expect(host.querySelector('.tcw-drawing-settings, [role="dialog"]')).not.toBeNull();
    FakeChart.last.select(['d1']);
    button('delete').click();
    expect(FakeChart.last.removed).toEqual([['d1']]);
    expect(bar()!.hidden).toBe(true);
  });

  it('opens the settings on the intervals the drawing keeps to, and changes them', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings[0].intervals = { minutes: false };
    FakeChart.last.select(['d1']);
    button('settings').click();
    [...host.querySelectorAll<HTMLButtonElement>('.tcw-drawing-settings [role="tab"]')].find((b) => b.textContent === 'Visibility')!.click();
    const unit = (name: string) => host.querySelector<HTMLInputElement>(`.tcw-drawing-settings [data-unit="${name}"] input[type=checkbox]`)!;
    expect(unit('minutes').checked).toBe(false);
    unit('minutes').click();
    expect(FakeChart.last.updated).toEqual([['d1', { intervals: null }]]);
  });

  it('saves a drawing’s look as a template of its tool, under the name asked for', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    button('settings').click();
    host.querySelector<HTMLButtonElement>('.tcw-drawing-settings [data-act="template"]')!.click();
    [...host.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((b) => b.textContent === 'Save as template…')!.click();
    const prompt = host.querySelector<HTMLFormElement>('.tcw-modal-backdrop:not([hidden]) .tcw-name-prompt')!;
    expect(prompt.querySelector('h3')!.textContent).toBe('Save drawing template');
    prompt.querySelector('input')!.value = 'Blue line';
    prompt.dispatchEvent(new Event('submit', { cancelable: true }));
    const saved = JSON.parse(localStorage.getItem('tcw:draw-templates')!);
    expect(saved).toEqual([{ name: 'Blue line', style: { color: '#2962ff', lineWidth: 2, lineStyle: 'solid' }, type: 'trendLine', options: {} }]);
  });

  it('stays where it is when the drawing moves or the price scale changes', async () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    const before = { left: bar()!.style.left, top: bar()!.style.top };
    FakeChart.last.rect = { x: 400, y: 160, width: 120, height: 60 };
    FakeChart.last.emit('drawingUpdate', { id: 'd1' });
    await nextFrame();
    FakeChart.last.rect = { x: 400, y: 300, width: 120, height: 60 };
    FakeChart.last.emit('priceRangeChange', {});
    await nextFrame();
    expect({ left: bar()!.style.left, top: bar()!.style.top }).toEqual(before);
    expect(bar()!.hidden).toBe(false);
  });

  it('stays while the selection is off screen, and goes when it is undone', async () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    FakeChart.last.rect = null;
    FakeChart.last.emit('visibleRangeChange', {});
    await nextFrame();
    expect(bar()!.hidden).toBe(false);
    FakeChart.last.drawings = [];
    FakeChart.last.emit('historyChange', {});
    await nextFrame();
    expect(bar()!.hidden).toBe(true);
  });

  it('steps aside while a drawing tool is on', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    FakeChart.last.tool = 'trendLine';
    FakeChart.last.emit('drawingToolChange', { tool: 'trendLine' });
    expect(bar()!.hidden).toBe(true);
    FakeChart.last.tool = null;
    FakeChart.last.emit('drawingToolChange', { tool: null });
    expect(bar()!.hidden).toBe(false);
  });

  it('sits over all the drawings selected, and keeps the locked ones on delete', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    const fake = FakeChart.last;
    fake.drawings = [{ ...fake.drawings[0] }, { ...fake.drawings[0], id: 'd2', locked: true }];
    fake.rects = { d1: { x: 100, y: 200, width: 50, height: 50 }, d2: { x: 500, y: 300, width: 50, height: 50 } };
    fake.select(['d1', 'd2']);
    // One settings dialog is for one drawing.
    expect(bar()!.querySelector('[data-action="settings"]')).toBeNull();
    button('delete').click();
    expect(fake.removed).toEqual([['d1', 'd2']]);
    expect(bar()!.hidden).toBe(false);
    expect(bar()!.querySelector('[data-action="delete"]')).toBeNull();
  });

  it('shows a style from a saved layout without running it', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    const fake = FakeChart.last;
    fake.drawings = [{
      ...fake.drawings[0],
      style: {
        color: 'red;background-image:url(//x)',
        lineWidth: '2px"><img src=x onerror=alert(1)>' as unknown as number,
        lineStyle: '<b>x</b>' as never,
      },
    }];
    fake.select(['d1']);
    expect(bar()!.querySelector('img, b')).toBeNull();
    expect(bar()!.innerHTML).not.toContain('url(');
    expect(button('width').textContent).toContain('1px');
  });

  it('is one tab stop that arrow keys move along, and Escape closes a picker back to it', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    const tabbable = [...bar()!.querySelectorAll('button')].filter((b) => b.tabIndex === 0);
    expect(tabbable).toHaveLength(1);
    tabbable[0].focus();
    key(tabbable[0], 'ArrowRight');
    expect(document.activeElement).toBe(button('width'));
    key(document.activeElement!, 'End');
    expect(document.activeElement).toBe(button('delete'));
    button('color').click();
    const swatch = document.activeElement as HTMLElement;
    expect(swatch.classList.contains('tcw-sel-swatch')).toBe(true);
    key(swatch, 'ArrowRight');
    expect(document.activeElement).not.toBe(swatch);
    let reachedHost = false;
    host.addEventListener('keydown', () => { reachedHost = true; }, { once: true });
    key(document.activeElement!, 'Escape');
    expect(document.activeElement).toBe(button('color'));
    expect(reachedHost).toBe(false);
  });

  it('keeps the focus on the lock after locking, though the buttons change', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    const fake = FakeChart.last;
    fake.select(['d1']);
    button('lock').focus();
    fake.drawings = [{ ...fake.drawings[0], locked: true }];
    button('lock').click();
    expect(document.activeElement).toBe(button('lock'));
    expect(button('lock').getAttribute('aria-pressed')).toBe('true');
  });

  /** A widget 240 px wide, its toolbar as wide as the buttons it shows (jsdom lays nothing out): seven are 292 px. */
  function narrow(): void {
    Object.defineProperty(host.querySelector('.tcw-root')!, 'clientWidth', { value: 240, configurable: true });
    const shown = () => [...bar()!.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.hidden).length;
    Object.defineProperty(bar()!, 'offsetWidth', { configurable: true, get: () => 54 + shown() * 34 });
  }
  const given = () => ['settings', 'lock'].filter((name) => button(name).hidden);

  it('gives up on a narrow chart the buttons its menu holds too', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    narrow();
    FakeChart.last.select(['d1']);
    expect(given()).toEqual(['settings', 'lock']);
    expect(button('delete').hidden).toBe(false);
  });

  it('keeps a button whose entry the host took out of the menu, and all of them with the menu off', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false, features: { 'menu.drawing.lock': false } });
    narrow();
    FakeChart.last.select(['d1']);
    expect(given()).toEqual(['settings']);
    widget.destroy();
    host.replaceChildren();
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false, features: { 'menu.drawing': false } });
    narrow();
    FakeChart.last.select(['d1']);
    expect(given()).toEqual([]);
  });

  it('can be switched off by the host', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false, features: { selectionToolbar: false } });
    FakeChart.last.select(['d1']);
    expect(bar()?.hidden ?? true).toBe(true);
  });

  it('offers a limit order over a Long/Short Position, opening the order ticket filled from it', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    const fake = FakeChart.last;
    fake.drawings = [{
      ...fake.drawings[0],
      type: 'riskReward',
      anchors: [{ time: 1, price: 100 }, { time: 2, price: 97 }],
    }];
    // The entry is under the market: the ticket starts as the limit that waits there.
    fake.getData = () => [{ time: 0, close: 105 }];
    fake.select(['d1']);
    button('order').click();
    const field = (name: string) => host.querySelector<HTMLInputElement>(`.tcw-order-ticket [data-ticket-field="${name}"]`)!;
    const option = (name: string) => host.querySelector<HTMLElement>(`.tcw-order-ticket [data-ticket-field="${name}"]`)!;
    expect(host.querySelector<HTMLElement>('.tcw-modal-backdrop:not([hidden]) .tcw-order-ticket')).not.toBeNull();
    expect(option('side-buy').getAttribute('aria-pressed')).toBe('true');
    expect(option('type-limit').getAttribute('aria-checked')).toBe('true');
    expect(field('price').value).toBe('100');
    // 1% of 1,000 at 3 a unit: 3.333…, taken down to the drawing's two decimals.
    expect(field('quantity').value).toBe('3.33');
    expect(field('stopLoss').value).toBe('97');
    expect(field('takeProfit').value).toBe('106');
    expect(host.querySelector<HTMLElement>('.tcw-bracket-bar')!.hidden).toBe(true);
    host.querySelector<HTMLButtonElement>('.tcw-ticket-place')!.click();
    expect(fake.placed).toEqual([{
      side: 'buy', type: 'limit', price: 100, quantity: 3.33, timeInForce: 'gtc', stopLoss: 97, takeProfit: 106,
    }]);
  });

  it('offers no order over another drawing, a position with no levels, or with trading off', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    expect(bar()!.querySelector('[data-action="order"]')).toBeNull();
    FakeChart.last.drawings = [{
      ...FakeChart.last.drawings[0],
      type: 'riskReward',
      anchors: [{ time: 1, price: 100 }, { time: 2, price: 100 }],
    }];
    FakeChart.last.select(['d1']);
    expect(bar()!.querySelector('[data-action="order"]')).toBeNull();
    widget.destroy();
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false, trading: false });
    FakeChart.last.drawings = [{
      ...FakeChart.last.drawings[0],
      type: 'riskReward',
      anchors: [{ time: 1, price: 100 }, { time: 2, price: 90 }],
    }];
    FakeChart.last.select(['d1']);
    expect(bar()!.querySelector('[data-action="order"]')).toBeNull();
    widget.destroy();
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false, features: { orderTicket: false } });
    FakeChart.last.drawings = [{
      ...FakeChart.last.drawings[0],
      type: 'riskReward',
      anchors: [{ time: 1, price: 100 }, { time: 2, price: 90 }],
    }];
    FakeChart.last.select(['d1']);
    expect(bar()!.querySelector('[data-action="order"]')).toBeNull();
  });
});

describe('ChartWidget and the words of a line or a shape', () => {
  const editor = () => document.querySelector<HTMLTextAreaElement>('.tcw-inline-text-input');
  const type = (words: string) => {
    editor()!.value = words;
    editor()!.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const dialogTab = () => host.querySelector<HTMLElement>('.tcw-modal-tab[aria-selected="true"]')?.dataset.tab;
  const line = (over: Partial<DrawingState> = {}): DrawingState => ({ ...FakeChart.last.drawings[0], ...over });

  it('are typed in place from a button on the toolbar over the line', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    button('text').click();
    expect(editor()).not.toBeNull();
    expect(document.activeElement).toBe(editor());
    type('Breakout');
    expect(FakeChart.last.updated.at(-1)).toEqual(['d1', { style: { text: 'Breakout' } }]);
    key(editor()!, 'Enter');
    expect(editor()).toBeNull();
    // One step: begun when the box opened, kept when it shut.
    expect(FakeChart.last.edits).toEqual([['begin', 'd1'], ['end', ['d1', false]]]);
  });

  it('are typed at the size the chart draws them, and spaces typed on a line with none leave no step', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    button('text').click();
    expect(editor()!.style.fontSize).toBe('15px');
    type('   ');
    key(editor()!, 'Enter');
    // Nothing to keep: the edit is put back, not recorded.
    expect(FakeChart.last.edits.at(-1)).toEqual(['end', ['d1', true]]);
  });

  it('start from the words the line has, and go back to them on Escape', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [line({ style: { ...line().style, text: 'Support' } })];
    FakeChart.last.select(['d1']);
    button('text').click();
    expect(editor()!.value).toBe('Support');
    type('Supp');
    key(editor()!, 'Escape');
    expect(FakeChart.last.edits.at(-1)).toEqual(['end', ['d1', true]]);
  });

  it('can be taken off: a line with no words is still a line', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [line({ style: { ...line().style, text: 'Support' } })];
    FakeChart.last.select(['d1']);
    button('text').click();
    type('  ');
    key(editor()!, 'Enter');
    expect(FakeChart.last.updated.at(-1)).toEqual(['d1', { style: { text: '' } }]);
    expect(FakeChart.last.edits.at(-1)).toEqual(['end', ['d1', false]]);
  });

  it('are typed where a double-click on them was; a double-click on the line itself opens its settings', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [line({ style: { ...line().style, text: 'Support' } })];
    FakeChart.last.textRects = { d1: { x: 300, y: 100, width: 60, height: 18 } };
    FakeChart.last.emit('drawingDoubleClick', { id: 'd1', x: 320, y: 110 });
    expect(editor()).not.toBeNull();
    expect(dialogTab()).toBeUndefined();
    key(editor()!, 'Escape');
    FakeChart.last.emit('drawingDoubleClick', { id: 'd1', x: 500, y: 300 });
    expect(editor()).toBeNull();
    expect(dialogTab()).toBe('style');
  });

  it('have no button over a tool that writes none, a locked line or several drawings', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [line({ type: 'fibRetracement' })];
    FakeChart.last.select(['d1']);
    expect(bar()!.querySelector('[data-action="text"]')).toBeNull();
    FakeChart.last.drawings = [line({ locked: true })];
    FakeChart.last.select(['d1']);
    expect(bar()!.querySelector('[data-action="text"]')).toBeNull();
    FakeChart.last.drawings = [line({ locked: false }), line({ id: 'd2', locked: false })];
    FakeChart.last.select(['d1', 'd2']);
    expect(bar()!.querySelector('[data-action="text"]')).toBeNull();
    FakeChart.last.drawings = [line({ type: 'rectangle', locked: false })];
    FakeChart.last.select(['d1']);
    expect(bar()!.querySelector('[data-action="text"]')).not.toBeNull();
  });
});

describe('ChartWidget and text drawings', () => {
  const textDrawing = (): DrawingState => ({ id: 't1', type: 'text', visible: true, locked: false, anchors: [{ time: 1, price: 10 }], style: { color: '#2962ff', lineWidth: 1, lineStyle: 'solid', text: 'Text' } });
  const dialogTab = () => host.querySelector<HTMLElement>('.tcw-modal-tab[aria-selected="true"]')?.dataset.tab;

  it('offers the fill and the text colour on the toolbar over a text, not over a line', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.select(['d1']);
    expect(bar()!.querySelector('[data-action="textColor"]')).toBeNull();
    FakeChart.last.drawings = [textDrawing()];
    FakeChart.last.select(['t1']);
    button('textColor').click();
    host.querySelector<HTMLButtonElement>('.tcw-sel-pop [data-color]')!.click();
    const [style] = FakeChart.last.styled.at(-1)!;
    expect(Object.keys(style)).toEqual(['textColor']);
    button('fill').click();
    host.querySelector<HTMLButtonElement>('.tcw-sel-pop [data-color]')!.click();
    expect(Object.keys(FakeChart.last.styled.at(-1)![0])).toEqual(['fillColor', 'textBackground']);
  });

  it('asks for the words as soon as a text is drawn, and takes the text back on Cancel', async () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [textDrawing()];
    FakeChart.last.tool = 'text';
    FakeChart.last.emit('drawingCreate', { id: 't1', type: 'text', drawing: textDrawing(), drawn: true });
    // The press that drew it is still down: the dialog waits for it to end, or the chart would take the keyboard back.
    expect(dialogTab()).toBeUndefined();
    window.dispatchEvent(new MouseEvent('pointerup'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(dialogTab()).toBe('text');
    expect(document.activeElement?.tagName).toBe('TEXTAREA');
    host.querySelector<HTMLButtonElement>('.tcw-modal-footer [data-act="cancel"]')!.click();
    expect(FakeChart.last.takenBack).toEqual(['t1']);
    expect(FakeChart.last.undos).toBe(0);
  });

  it('opens no dialog for a text added, pasted or brought back while the Text tool is picked', async () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [textDrawing()];
    FakeChart.last.tool = 'text';
    FakeChart.last.emit('drawingCreate', { id: 't1', type: 'text', drawing: textDrawing() });
    window.dispatchEvent(new MouseEvent('pointerup'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(dialogTab()).toBeUndefined();
  });

  it('turns a text’s background on when its fill is picked on the toolbar', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [textDrawing()];
    FakeChart.last.select(['t1']);
    button('fill').click();
    host.querySelector<HTMLButtonElement>('.tcw-sel-pop [data-color]')!.click();
    expect(FakeChart.last.styled.at(-1)![0]).toMatchObject({ textBackground: true });
  });

  it('opens no dialog for a text added from code', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [textDrawing()];
    FakeChart.last.emit('drawingCreate', { id: 't1', type: 'text', drawing: textDrawing() });
    expect(dialogTab()).toBeUndefined();
  });

  it('opens a text’s settings on its Text tab when it is double-clicked, and a line’s on Style', () => {
    widget = new ChartWidget(host, { symbol: 'AAA', watchlist: false });
    FakeChart.last.drawings = [textDrawing(), ...FakeChart.last.drawings];
    FakeChart.last.emit('drawingDoubleClick', { id: 't1' });
    expect(dialogTab()).toBe('text');
    host.querySelector<HTMLButtonElement>('.tcw-modal-footer [data-act="cancel"]')!.click();
    expect(FakeChart.last.undos).toBe(0);
    FakeChart.last.drawings = [{ ...FakeChart.last.drawings[1] }];
    FakeChart.last.emit('drawingDoubleClick', { id: 'd1' });
    expect(dialogTab()).toBe('style');
  });
});
