// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DARK_THEME, type ChartOptions } from '@tradecanvas/commons';
import { memoryLayouts, type LayoutStorage } from '../../state/layoutStorage.js';

/** Stand-in for the canvas-backed Chart: records what the grid asks of it. */
class FakeChart {
  static all: FakeChart[] = [];
  drawings: unknown[] = [];
  crosshair: (number | null)[] = [];
  ranges: [number, number][] = [];
  data = [{ time: 100 }, { time: 200 }, { time: 300 }];
  private listeners = new Map<string, ((e: { payload: unknown }) => void)[]>();

  constructor(_host: HTMLElement, public options: ChartOptions) {
    FakeChart.all.push(this);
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
  setCrosshairTime(time: number | null): void { this.crosshair.push(time); }
  setVisibleRange(from: number, to: number): void { this.ranges.push([from, to]); }
  getDrawings(): unknown[] { return this.drawings; }
  setDrawings(d: unknown[]): void { this.drawings = d; }
  saveState(): string { return JSON.stringify({ version: 2, chartType: 'candlestick', drawings: this.drawings }); }
  loadState(json: string): void { this.drawings = (JSON.parse(json) as { drawings: unknown[] }).drawings; }
  getData(): { time: number }[] { return this.data; }
  /** The times on screen: every bar's, unless a test says otherwise. */
  getVisibleTimeRange(): { from: number; to: number } | null { return { from: this.data[0].time, to: this.data[this.data.length - 1].time }; }
  getFeatures(): { screenshot: boolean } { return { screenshot: true }; }
  getActiveIndicators(): unknown[] { return []; }
  getIndicatorPanes(): unknown[] { return []; }
  getPlotRect() { return { x: 0, y: 0, width: 600, height: 300 }; }
  getLegendBottom(): number { return 40; }
  isTimeAligned(): boolean { return true; }
  isTimeframeAllowed(): boolean { return true; }
  getOrders(): unknown[] { return []; }
  getPositions(): unknown[] { return []; }
  getFills(): unknown[] { return []; }
  getIndicatorOutput(): null { return null; }
  overrides: unknown[] = [];
  applyOverrides(patch: unknown): void { this.overrides.push(patch); }
  loads: string[] = [];
  loadStateFromStorage(key: string): boolean { this.loads.push(key); return false; }
  autoSave: string[] = [];
  setAutoSave(key: string): void { this.autoSave.push(key); }
  claims = 0;
  claimKeys(): void { this.claims++; }
  themes: { background: string }[] = [];
  setTheme(theme: { background: string }): void { this.themes.push(theme); }
  formatPrice(v: number): string { return v.toFixed(2); }
  replay: (string | number)[] = [];
  replaying = false;
  isReplayActive(): boolean { return this.replaying; }
  replayStart(config: { startIndex: number }): void { this.replaying = true; this.replay.push(`start ${config.startIndex}`); }
  replaySeekToTime(time: number): void { this.replay.push(`seek ${time}`); }
  replayStop(): void { this.replaying = false; this.replay.push('stop'); }
  destroy(): void { this.emit('replayState', { state: 'stopped' }); }
}

vi.mock('../../Chart.js', () => ({ Chart: FakeChart }));

const { ChartWidgetGrid, readGridLayout } = await import('../ChartWidgetGrid.js');

let host: HTMLDivElement;
let grid: InstanceType<typeof ChartWidgetGrid>;
let storage: LayoutStorage;

const make = (options: ConstructorParameters<typeof ChartWidgetGrid>[1] = {}) => {
  grid = new ChartWidgetGrid(host, {
    widget: { watchlist: false },
    cells: [{ symbol: 'AAA' }, { symbol: 'BBB' }, { symbol: 'CCC' }, { symbol: 'DDD' }],
    layouts: { storage, debounceMs: 10 },
    ...options,
  });
  return grid;
};
const symbols = () => [...host.querySelectorAll('.tcw-grid-cell [data-role="symbol"]')].map((b) => b.textContent);
const charts = () => grid.getWidgets().map((w) => w.getChart() as unknown as FakeChart);
const syncButton = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('.tcw-grid-sync')].find((b) => b.textContent === label)!;
const layoutButton = () => host.querySelector<HTMLButtonElement>('.tcw-grid-layout-btn')!;
const cellAreas = () => [...host.querySelectorAll<HTMLElement>('.tcw-grid-cell')].map((c) => c.style.gridArea);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));

beforeEach(() => {
  localStorage.clear();
  FakeChart.all = [];
  storage = memoryLayouts();
  host = document.createElement('div');
  document.body.appendChild(host);
});

afterEach(() => {
  grid.destroy();
  host.remove();
});

describe('ChartWidgetGrid', () => {
  it('opens two charts side by side, each with its own symbol, the first one active', () => {
    make();
    expect(symbols()).toEqual(['AAA', 'BBB']);
    expect(grid.getActiveIndex()).toBe(0);
    expect(host.querySelector('.tcw-grid-cell-active')).toBe(host.querySelector('.tcw-grid-cell'));
    // The grid keeps the layouts: no layouts button on the charts themselves.
    expect(host.querySelectorAll('.tcw-grid-cell [data-role="layouts"]')).toHaveLength(0);
    expect(host.querySelectorAll('.tcw-grid-bar .tcw-layouts-btn')).toHaveLength(1);
  });

  it('grows and shrinks with the arrangement picked on its bar', () => {
    const changes: number[] = [];
    make({ onActiveChange: (i) => changes.push(i) });
    const pick = (label: string) => {
      layoutButton().click();
      host.querySelector<HTMLButtonElement>(`.tcw-grid-picker [role="menuitemradio"][aria-label="${label}"]`)!.click();
    };
    pick('4 charts, 2 across and 2 down');
    expect(symbols()).toEqual(['AAA', 'BBB', 'CCC', 'DDD']);
    expect(grid.getLayout()).toBe('2x2');
    grid.setActive(3);
    pick('One chart');
    expect(symbols()).toEqual(['AAA']);
    expect(grid.getActiveIndex()).toBe(0);
    expect(changes).toEqual([3, 0]);
  });

  it('gives every chart the style overrides, and the charts it adds later too', () => {
    make();
    grid.applyOverrides({ 'grid.vertical.visible': false, 'legend.textColor': '#fff' });
    grid.applyOverrides({ 'legend.textColor': null });
    expect(charts().map((c) => c.overrides.length)).toEqual([2, 2]);
    grid.setLayout('2x2');
    expect(charts()[3].overrides).toEqual([{ 'grid.vertical.visible': false }]);
  });

  it('gives its charts no rail of panels each, unless asked', () => {
    make();
    expect(grid.getWidgets().map((w) => w.isFeatureOn('dock'))).toEqual([false, false]);
    grid.destroy();
    host.replaceChildren();
    make({ widget: { watchlist: false, features: { dock: true } } });
    expect(grid.getWidgets().map((w) => w.isFeatureOn('dock'))).toEqual([true, true]);
  });

  it('switches the widget parts of every chart, and of the charts it adds later', () => {
    make();
    grid.setFeatures({ 'toolbar.screenshot': false, sidebar: false });
    grid.setFeatures({ sidebar: true });
    expect(grid.getWidgets().map((w) => w.isFeatureOn('toolbar.screenshot'))).toEqual([false, false]);
    expect(grid.getWidgets().map((w) => w.isFeatureOn('sidebar'))).toEqual([true, true]);
    grid.setLayout('2x2');
    expect(grid.getWidget(3)!.isFeatureOn('toolbar.screenshot')).toBe(false);
    expect(grid.getWidget(3)!.isFeatureOn('sidebar')).toBe(true);
  });

  it('reads its arrangement picker’s arrow keys the way it is written: right to left, the left arrow goes on', () => {
    make({ widget: { watchlist: false, dir: 'rtl' } });
    layoutButton().click();
    const items = [...host.querySelectorAll<HTMLButtonElement>('.tcw-grid-picker [role="menuitemradio"]')];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    expect(at).toBeGreaterThanOrEqual(0);
    const press = (key: string) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    press('ArrowLeft');
    expect(document.activeElement).toBe(items[(at + 1) % items.length]);
    press('ArrowRight');
    expect(document.activeElement).toBe(items[at]);
  });

  it('is written right to left in a language that is, its bar as its charts, unless told a direction', () => {
    const direction = () => host.querySelector<HTMLElement>('.tcw-grid')!.dir;
    make({ widget: { watchlist: false, locale: 'ar', messages: {} } });
    expect(direction()).toBe('rtl');
    grid.destroy();
    host.replaceChildren();
    make({ widget: { watchlist: false, locale: 'ar', messages: {}, dir: 'ltr' } });
    expect(direction()).toBe('ltr');
    grid.destroy();
    host.replaceChildren();
    make({ widget: { watchlist: false, dir: 'rtl' } });
    expect(direction()).toBe('rtl');
    grid.destroy();
    host.replaceChildren();
    make();
    expect(direction()).toBe('ltr');
  });

  it('puts away the charts it shrinks from, and brings them back as they were', async () => {
    make({ layout: '1x3', cells: [{ symbol: 'AAA' }, { symbol: 'BBB' }, { symbol: 'CCC' }] });
    charts()[2].drawings = ['kept'];
    grid.setLayout('1x1');
    expect(symbols()).toEqual(['AAA']);
    // Saved with the grid, too.
    expect(grid.captureLayout().cells.map((c) => c.symbol)).toEqual(['AAA', 'BBB', 'CCC']);
    grid.setLayout('1x3');
    await nextFrame();
    expect(symbols()).toEqual(['AAA', 'BBB', 'CCC']);
    expect(charts()[2].drawings).toEqual(['kept']);
  });

  it('puts the drawings of the same symbol together when drawings sync is switched on', () => {
    make({ cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }] });
    const [a, b] = charts();
    a.drawings = [{ id: 'd1' }];
    b.drawings = [{ id: 'd2' }];
    grid.setSync({ drawings: true });
    expect(a.drawings).toEqual([{ id: 'd1' }, { id: 'd2' }]);
    expect(b.drawings).toEqual([{ id: 'd1' }, { id: 'd2' }]);
    expect(a.drawings[0]).not.toBe(b.drawings[0]); // copies, not shared objects
  });

  it('refuses a stored arrangement that is only a property name', async () => {
    make();
    await expect(grid.applyLayoutContent(JSON.stringify({ v: 1, kind: 'grid', layout: 'constructor', cells: [] }))).resolves.toBe(false);
  });

  it('makes the chart pressed the active one', () => {
    make();
    host.querySelectorAll('.tcw-grid-cell')[1].dispatchEvent(new Event('pointerdown'));
    expect(grid.getActiveIndex()).toBe(1);
  });

  it('passes a symbol on only when symbols are synced', async () => {
    make();
    await grid.getWidget(0)!.setSymbol('XXX');
    expect(symbols()).toEqual(['XXX', 'BBB']);
    syncButton('Symbol').click();
    expect(syncButton('Symbol').getAttribute('aria-pressed')).toBe('true');
    expect(symbols()).toEqual(['XXX', 'XXX']); // lined up when switched on
    await grid.getWidget(1)!.setSymbol('YYY');
    expect(symbols()).toEqual(['YYY', 'YYY']);
  });

  it('passes an interval on when intervals are synced', async () => {
    make({ sync: { interval: true } });
    await grid.getWidget(1)!.setTimeframe('1h');
    expect(grid.getWidgets().map((w) => w.captureLayout().timeframe)).toEqual(['1h', '1h']);
  });

  it('shows the crosshair’s time on the other charts', () => {
    make();
    const [a, b] = charts();
    a.emit('crosshairMove', { bar: { time: 200 } });
    a.emit('crosshairLeave');
    expect(b.crosshair).toEqual([200, null]);
    syncButton('Crosshair').click();
    a.emit('crosshairMove', { bar: { time: 300 } });
    expect(b.crosshair).toEqual([200, null, null]); // cleared when switched off, then left alone
  });

  it('moves the others to the times the chart in use shows', () => {
    make({ sync: { time: true } });
    const [a, b] = charts();
    a.emit('visibleRangeChange', { from: 0, to: 2 });
    expect(b.ranges).toEqual([[100, 300]]);
    b.emit('visibleRangeChange', { from: 1, to: 2 }); // not the chart in use
    expect(a.ranges).toEqual([]);
  });

  it('copies drawings to the charts of the same symbol, once a frame', async () => {
    make({ layout: '1x3', cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }, { symbol: 'BBB' }], sync: { drawings: true } });
    const [a, b, c] = charts();
    a.drawings = [{ id: 'd1' }];
    a.emit('drawingCreate');
    a.emit('drawingUpdate');
    await nextFrame();
    expect(b.drawings).toEqual([{ id: 'd1' }]);
    expect(c.drawings).toEqual([]);
  });

  it('saves the whole grid as a layout and opens it again', async () => {
    make({ sync: { symbol: false } });
    charts()[1].drawings = ['line'];
    const saved = await grid.getLayoutSession()!.saveAs('Pair');
    const content = JSON.parse((await storage.load(saved.id))!.content);
    expect(content).toMatchObject({ v: 1, kind: 'grid', layout: '1x2', active: 0 });
    expect(content.cells.map((c: { symbol: string }) => c.symbol)).toEqual(['AAA', 'BBB']);

    grid.setLayout('2x2');
    syncButton('Time').click();
    await grid.getWidget(0)!.setSymbol('ZZZ');
    expect(await grid.getLayoutSession()!.open(saved.id)).toBe(true);
    expect(grid.getLayout()).toBe('1x2');
    expect(grid.getSync().time).toBe(false);
    expect(symbols()).toEqual(['AAA', 'BBB']);
    expect(charts()[1].drawings).toEqual(['line']);
  });

  it('a chart’s settings are in the grid layout and mark it changed', async () => {
    make();
    const saved = await grid.getLayoutSession()!.saveAs('G');
    grid.getWidgets()[0].setSettings({ volumeProfileVisible: true });
    expect(grid.captureLayout().cells[0].settings?.volumeProfileVisible).toBe(true);
    expect(grid.captureLayout().cells[1].settings?.volumeProfileVisible).toBe(false);
    await new Promise((r) => setTimeout(r, 30));
    expect(JSON.parse((await storage.load(saved.id))!.content).cells[0].settings.volumeProfileVisible).toBe(true);
  });

  it('keeps each chart’s settings under a key of its own', () => {
    make({ widget: { watchlist: false, persistSettings: true } });
    grid.getWidgets()[0].setSettings({ gridVisible: false });
    grid.getWidgets()[1].setSettings({ volumeVisible: false });
    expect(JSON.parse(localStorage.getItem('tcw:chart-settings:0')!).settings).toEqual({ gridVisible: false });
    expect(JSON.parse(localStorage.getItem('tcw:chart-settings:1')!).settings).toEqual({ volumeVisible: false });
    expect(localStorage.getItem('tcw:chart-settings')).toBeNull();
  });

  it('turns down content that is not a grid layout', async () => {
    make();
    expect(await grid.applyLayoutContent(JSON.stringify({ v: 1, kind: 'grid', layout: '9x9', cells: [] }))).toBe(false);
    expect(await grid.applyLayoutContent('nope')).toBe(false);
  });

  it('says when it makes a chart, at the start and as it grows', () => {
    const added: string[] = [];
    make({ onChartAdd: (w, i) => added.push(`${i}:${w.captureLayout().symbol}`) });
    grid.setLayout('1x3');
    expect(added).toEqual(['0:AAA', '1:BBB', '2:CCC']);
  });

  it('makes each chart its own data adapter', () => {
    const made: number[] = [];
    make({ adapter: (i) => { made.push(i); return { name: `feed${i}` } as never; } });
    expect(made).toEqual([0, 1]);
  });

  it('lets one feed in the shared options serve every chart, each with its own adapter', () => {
    const feed = { name: 'pulled', getBars: async () => [], subscribeBars: () => () => {} };
    make({ widget: { watchlist: false, feed } });
    const adapters = grid.getWidgets().map((w) => (w as unknown as { adapter: { name: string } }).adapter);
    expect(adapters.map((a) => a.name)).toEqual(['pulled', 'pulled']);
    expect(adapters[0]).not.toBe(adapters[1]);
  });

  it("keeps a chart's own feed over the grid's adapter maker", () => {
    const feed = { name: 'own', getBars: async () => [], subscribeBars: () => () => {} };
    make({ adapter: (i) => ({ name: `feed${i}` }) as never, cells: [{ symbol: 'AAA', feed }, { symbol: 'BBB' }] });
    const names = grid.getWidgets().map((w) => (w as unknown as { adapter: { name: string } }).adapter.name);
    expect(names).toEqual(['own', 'feed1']);
  });

  it("uses a shared feed over the grid's adapter maker, which it then never calls", () => {
    const feed = { name: 'shared', getBars: async () => [], subscribeBars: () => () => {} };
    const maker = vi.fn((i: number) => ({ name: `feed${i}` }) as never);
    make({ widget: { watchlist: false, feed }, adapter: maker });
    const names = grid.getWidgets().map((w) => (w as unknown as { adapter: { name: string } }).adapter.name);
    expect(names).toEqual(['shared', 'shared']);
    expect(maker).not.toHaveBeenCalled();
  });

  it("keeps a chart's own adapter over a feed shared by all", () => {
    const feed = { name: 'shared', getBars: async () => [], subscribeBars: () => () => {} };
    make({ widget: { watchlist: false, feed }, cells: [{ symbol: 'AAA', adapter: { name: 'mine' } as never }, { symbol: 'BBB' }] });
    const names = grid.getWidgets().map((w) => (w as unknown as { adapter: { name: string } }).adapter.name);
    expect(names).toEqual(['mine', 'shared']);
  });

  it('saves with Ctrl+S once used, asking for a name first', () => {
    make();
    host.querySelector('.tcw-grid-cell')!.dispatchEvent(new Event('pointerdown'));
    const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(host.querySelector('.tcw-name-prompt')!.closest('.tcw-modal-backdrop')!.hasAttribute('hidden')).toBe(false);
  });
});

describe('ChartWidgetGrid, what a review turned up', () => {
  const roots = () => [...host.querySelectorAll<HTMLElement>('.tcw-grid-cell .tcw-root')];

  it('gives the charts it adds later the theme the others were switched to', () => {
    make({ layout: '1x2' });
    grid.setTheme('light');
    expect(roots().map((r) => r.dataset.tcwTheme)).toEqual(['light', 'light']);
    grid.setLayout('2x2');
    expect(roots().map((r) => r.dataset.tcwTheme)).toEqual(['light', 'light', 'light', 'light']);
  });

  it('gives them the theme a chart’s own switch put on the others, too', () => {
    make({ layout: '1x2' });
    grid.getWidget(1)!.setTheme('light');
    charts()[1].emit('themeChange');
    expect(roots().map((r) => r.dataset.tcwTheme)).toEqual(['light', 'light']);
    grid.setLayout('1x3');
    expect(roots().map((r) => r.dataset.tcwTheme)).toEqual(['light', 'light', 'light']);
  });

  it('a chart’s own switch moves the others to dark or light, each keeping the theme its host gave it', () => {
    const brand = { ...DARK_THEME, background: '#010203' };
    make({ layout: '1x2', widget: { watchlist: false, theme: brand } });
    const [a, b] = charts();
    // The first chart's own switch, to light and back.
    grid.getWidget(0)!.setThemeMode(false);
    a.emit('themeChange');
    expect(roots().map((r) => r.dataset.tcwTheme)).toEqual(['light', 'light']);
    grid.getWidget(0)!.setThemeMode(true);
    a.emit('themeChange');
    expect(roots().map((r) => r.dataset.tcwTheme)).toEqual(['dark', 'dark']);
    expect(b.themes.at(-1)!.background).toBe('#010203');
  });

  it('with drawings in sync, a chart the grid adds on a symbol already shown takes that symbol’s drawings, and its own edit loses none', async () => {
    make({ layout: '1x1', cells: [{ symbol: 'AAA' }], sync: { symbol: true, drawings: true } });
    charts()[0].drawings = [{ id: 'd1' }];
    grid.setLayout('1x2');
    await nextFrame();
    const [a, b] = charts();
    expect(symbols()).toEqual(['AAA', 'AAA']);
    expect(b.drawings).toEqual([{ id: 'd1' }]);
    b.drawings = [...b.drawings, { id: 'd2' }];
    b.emit('drawingCreate');
    await nextFrame();
    expect(a.drawings).toEqual([{ id: 'd1' }, { id: 'd2' }]);
  });

  it('with drawings in sync, a chart switched to a symbol another shows joins its drawings to theirs', async () => {
    make({ sync: { drawings: true } });
    const [a, b] = charts();
    a.drawings = [{ id: 'd1' }];
    b.drawings = [{ id: 'd2' }];
    await grid.getWidget(1)!.setSymbol('AAA');
    await nextFrame();
    expect(a.drawings).toEqual([{ id: 'd1' }, { id: 'd2' }]);
    expect(b.drawings).toEqual([{ id: 'd1' }, { id: 'd2' }]);
  });

  it('an edit on one chart leaves the other the drawings it came to hold on its own, and gives them to the first', async () => {
    make({ sync: { drawings: true }, cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }] });
    const [a, b] = charts();
    a.drawings = [{ id: 'd1' }];
    a.emit('drawingCreate');
    await nextFrame();
    expect(b.drawings).toEqual([{ id: 'd1' }]);
    // As a layout kept for the symbol, read once its bars are in, long after the chart joined: no edit, no event.
    b.drawings = [{ id: 'd1' }, { id: 'kept' }];
    a.drawings = [{ id: 'd1' }, { id: 'd3' }];
    a.emit('drawingCreate');
    await nextFrame();
    expect(b.drawings).toEqual([{ id: 'd1' }, { id: 'd3' }, { id: 'kept' }]);
    expect(a.drawings).toEqual([{ id: 'd1' }, { id: 'd3' }, { id: 'kept' }]);
  });

  it('a drawing removed on one chart goes from the others that had it from the sync', async () => {
    make({ sync: { drawings: true }, cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }] });
    const [a, b] = charts();
    a.drawings = [{ id: 'd1' }, { id: 'd2' }];
    a.emit('drawingCreate');
    await nextFrame();
    expect(b.drawings).toEqual([{ id: 'd1' }, { id: 'd2' }]);
    b.drawings = [{ id: 'd2' }];
    b.emit('drawingRemove', { id: 'd1' });
    await nextFrame();
    expect(a.drawings).toEqual([{ id: 'd2' }]);
    expect(b.drawings).toEqual([{ id: 'd2' }]);
  });

  it('a drawing removed on one chart goes from another that read it from a layout of its own, too', async () => {
    make({ sync: { drawings: true }, cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }] });
    const [a, b] = charts();
    // Both read the same kept drawings, each from its own layout: the sync gave neither of them.
    a.drawings = [{ id: 'k1' }, { id: 'k2' }];
    b.drawings = [{ id: 'k1' }, { id: 'k2' }];
    a.drawings = [{ id: 'k2' }];
    a.emit('drawingRemove', { id: 'k1' });
    await nextFrame();
    expect(a.drawings).toEqual([{ id: 'k2' }]);
    expect(b.drawings).toEqual([{ id: 'k2' }]);
  });

  it('gives the drawing keys to the chart made active, and to the first when the active one is shrunk away', () => {
    make({ layout: '1x3', cells: [{ symbol: 'AAA' }, { symbol: 'BBB' }, { symbol: 'CCC' }] });
    grid.setActive(2);
    expect(charts().map((c) => c.claims)).toEqual([0, 0, 1]);
    grid.setLayout('1x2');
    expect(charts().map((c) => c.claims)).toEqual([1, 0]);
    // A press in a chart, on its toolbar as on its plot, is its widget's own claim.
    host.querySelectorAll('.tcw-grid-cell .tcw-toolbar')[1].dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(charts().map((c) => c.claims)).toEqual([1, 2]);
  });

  it('keeps what each chart holds of a symbol under a prefix of its own, reading the shared one until it has', () => {
    make({ widget: { watchlist: false, persistLayouts: true }, cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }] });
    // As each widget does once its symbol's bars are in.
    for (const widget of grid.getWidgets()) (widget as unknown as { layouts: { applySymbolLayout(symbol: string): void } }).layouts.applySymbolLayout('AAA');
    const [a, b] = charts();
    // Two charts on one symbol no longer write over each other.
    expect(a.autoSave.at(-1)).toBe('tcw:layout:AAA');
    expect(b.autoSave.at(-1)).toBe('tcw:layout:1:AAA');
    // What was kept before the charts had prefixes of their own is still found.
    expect(b.loads.slice(-2)).toEqual(['tcw:layout:1:AAA', 'tcw:layout:AAA']);
  });

  it('a layout cleared on a chart that reads the shared prefix stays cleared', () => {
    make({ widget: { watchlist: false, persistLayouts: true }, cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }] });
    const second = grid.getWidgets()[1];
    second.clearSavedLayout('AAA');
    (second as unknown as { layouts: { applySymbolLayout(symbol: string): void } }).layouts.applySymbolLayout('AAA');
    // Its own key is asked; the first chart's layout under the shared prefix is not brought back.
    expect(charts()[1].loads).toEqual(['tcw:layout:1:AAA']);
    localStorage.removeItem('tcw:layout:1:AAA');
  });

  it('an edit in the frame a chart joins a symbol takes nothing from the chart that was alone on it', async () => {
    make({ sync: { drawings: true } });
    const [a, b] = charts();
    a.drawings = [{ id: 'd1' }];
    a.emit('drawingCreate');
    await nextFrame();
    await grid.getWidget(1)!.setSymbol('AAA');
    b.drawings = [{ id: 'd2' }];
    b.emit('drawingCreate');
    await nextFrame();
    await nextFrame();
    expect(a.drawings.map((d) => d.id).sort()).toEqual(['d1', 'd2']);
    expect(b.drawings.map((d) => d.id).sort()).toEqual(['d1', 'd2']);
  });

  it('a drawing removed on one chart in the frame another is edited in stays removed', async () => {
    make({ sync: { drawings: true }, cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }] });
    const [a, b] = charts();
    a.drawings = [{ id: 'd1' }, { id: 'd2' }];
    a.emit('drawingCreate');
    await nextFrame();
    a.drawings = [{ id: 'd2' }];
    a.emit('drawingRemove', { id: 'd1' });
    b.emit('drawingUpdate');
    await nextFrame();
    expect(a.drawings).toEqual([{ id: 'd2' }]);
    expect(b.drawings).toEqual([{ id: 'd2' }]);
  });

  it('leaves a chart’s fullscreen before asking for the layout’s name, which it asked behind the chart', async () => {
    make();
    host.querySelector<HTMLElement>('.tcw-grid-cell')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    const cellRoot = host.querySelector<HTMLElement>('.tcw-grid-cell .tcw-root')!;
    let full: Element | null = cellRoot;
    Object.defineProperty(document, 'fullscreenElement', { get: () => full, configurable: true });
    const exit = vi.fn(() => { full = null; return Promise.resolve(); });
    (document as unknown as { exitFullscreen: () => Promise<void> }).exitFullscreen = exit;
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }));
      expect(exit).toHaveBeenCalledTimes(1);
      const asking = () => host.querySelector('.tcw-name-prompt')!.closest('.tcw-modal-backdrop')!.hasAttribute('hidden') === false;
      expect(asking()).toBe(false);
      await new Promise((r) => setTimeout(r, 0));
      expect(asking()).toBe(true);
    } finally {
      delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
      delete (document as { exitFullscreen?: unknown }).exitFullscreen;
    }
  });

  it('a symbol changed while a layout opens reaches the other charts once it has opened', async () => {
    make({ sync: { symbol: true }, cells: [{ symbol: 'AAA' }, { symbol: 'AAA' }] });
    const content = grid.captureLayout();
    const opening = grid.restoreLayout(content);
    // While it opens the grid passes nothing on: each chart is taking its own part of the layout.
    await grid.getWidget(0)!.setSymbol('ZZZ');
    await opening;
    expect(grid.getWidgets().map((w) => w.getSymbol())).toEqual(['ZZZ', 'ZZZ']);
  });

  it('an interval changed while a layout opens reaches the other charts once it has opened', async () => {
    make({ sync: { interval: true }, cells: [{ symbol: 'AAA' }, { symbol: 'BBB' }] });
    const opening = grid.restoreLayout(grid.captureLayout());
    await grid.getWidget(1)!.setTimeframe('4h');
    await opening;
    expect(grid.getWidgets().map((w) => w.getTimeframe())).toEqual(['4h', '4h']);
  });

  it('a layout opened with nothing changed meanwhile is shown as it was kept', async () => {
    make({ sync: { interval: true }, cells: [{ symbol: 'AAA' }, { symbol: 'BBB' }] });
    const content = grid.captureLayout();
    await grid.restoreLayout(content);
    expect(grid.captureLayout().cells.map((c) => [c.symbol, c.timeframe])).toEqual(content.cells.map((c) => [c.symbol, c.timeframe]));
  });

  it('gives no picture once taken off the page, where it threw', async () => {
    make({ layout: '1x2' });
    grid.destroy();
    expect(grid.toCanvas()).toBeNull();
    expect(grid.screenshotDataURL()).toBeNull();
    expect(grid.print()).toBe(false);
    expect(await grid.toPdf()).toBeNull();
  });

  it('opens a saved layout of fewer charts without keeping the charts it had beyond them', async () => {
    make({ layout: '1x2' });
    const pair = await grid.getLayoutSession()!.saveAs('Pair');
    grid.setLayout('2x2');
    expect(await grid.getLayoutSession()!.open(pair.id)).toBe(true);
    expect(grid.getLayout()).toBe('1x2');
    // The two charts of the layout, and none of the four it was opened over.
    expect(grid.captureLayout().cells.map((c) => c.symbol)).toEqual(['AAA', 'BBB']);
    grid.setLayout('2x2');
    await nextFrame();
    expect(grid.captureLayout().cells).toHaveLength(4);
  });

  it('moves the others to the times on screen, read from the series drawn (bricks, not the bars under them)', () => {
    make({ sync: { time: true } });
    const [a, b] = charts();
    // A Renko chart: its viewport counts bricks, and its bars are another series.
    (a as unknown as { getVisibleTimeRange: () => { from: number; to: number } }).getVisibleTimeRange = () => ({ from: 150, to: 250 });
    a.emit('visibleRangeChange', { from: 0, to: 2 });
    expect(b.ranges).toEqual([[150, 250]]);
  });

  it('sends the keys to its active chart after a press on its own bar', async () => {
    const { isKeyTarget } = await import('../keyTarget.js');
    make({ layout: '1x2' });
    grid.setActive(1);
    host.querySelector('.tcw-grid-bar')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(roots().map((r) => isKeyTarget(r))).toEqual([false, true]);
  });
});

describe('ChartWidgetGrid arrangements', () => {
  const eight = Array.from({ length: 9 }, (_, i) => ({ symbol: `S${i + 1}` }));

  it('has one arrangement button on its bar, showing the one in use', () => {
    make();
    expect(host.querySelectorAll('.tcw-grid-bar .tcw-grid-layout-btn')).toHaveLength(1);
    expect(layoutButton().getAttribute('aria-label')).toBe('Chart layout: 2 charts, 2 across and 1 down');
    grid.setLayout('1+2');
    expect(layoutButton().getAttribute('aria-label')).toBe('Chart layout: 3 charts, one large on the left');
    expect(layoutButton().querySelectorAll('svg rect')).toHaveLength(3);
  });

  it('puts the arrangement before the charts’ tabs, which narrow would push it off the bar', () => {
    make({ layout: '3x3' });
    const bar = host.querySelector<HTMLElement>('.tcw-grid-bar')!;
    const parts = [...bar.children];
    const layout = parts.findIndex((el) => el.querySelector('.tcw-grid-layout-btn'));
    const tabs = parts.findIndex((el) => el.classList.contains('tcw-grid-tabs'));
    expect(layout).toBeGreaterThanOrEqual(0);
    expect(layout).toBeLessThan(tabs);
  });

  it('opens a picker of the arrangements offered, the one in use checked', () => {
    make({ layoutChoices: ['1x1', '1x2', '1+2', '3x3', 'nope' as never] });
    layoutButton().click();
    const items = [...host.querySelectorAll<HTMLButtonElement>('.tcw-grid-picker [role="menuitemradio"]')];
    expect(items.map((b) => b.dataset.layout)).toEqual(['1x1', '1x2', '1+2', '3x3']);
    expect(items.map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    items[2].click();
    expect(grid.getLayout()).toBe('1+2');
    expect(host.querySelector<HTMLElement>('.tcw-grid-picker')!.hidden).toBe(true);
  });

  it('puts each chart in its place, a large one over several cells', () => {
    make({ layout: '1+2' });
    expect(cellAreas()).toEqual(['1 / 1 / span 2 / span 1', '1 / 2 / span 1 / span 1', '2 / 2 / span 1 / span 1']);
    grid.setLayout('2/1');
    expect(cellAreas()).toEqual(['1 / 1 / span 1 / span 1', '1 / 2 / span 1 / span 1', '2 / 1 / span 1 / span 2']);
    grid.setLayout('1/3');
    expect(cellAreas()).toEqual(['1 / 1 / span 1 / span 3', '2 / 1 / span 1 / span 1', '2 / 2 / span 1 / span 1', '2 / 3 / span 1 / span 1']);
    grid.setLayout('2x2');
    expect(cellAreas()[3]).toBe('2 / 2 / span 1 / span 1');
  });

  it('grows to nine charts and back, keeping the ones it put away', async () => {
    make({ layout: '3x3', cells: eight });
    expect(symbols()).toHaveLength(9);
    charts()[8].drawings = ['kept'];
    grid.setLayout('2+1');
    expect(symbols()).toEqual(['S1', 'S2', 'S3']);
    expect(grid.captureLayout().cells).toHaveLength(9);
    grid.setLayout('2x4');
    expect(symbols()).toHaveLength(8);
    grid.setLayout('3x3');
    await nextFrame();
    expect(symbols()[8]).toBe('S9');
    expect(charts()[8].drawings).toEqual(['kept']);
  });

  it('saves and reads back the new arrangements', async () => {
    make({ layout: '1/3' });
    const content = grid.getLayoutContent();
    expect(readGridLayout(JSON.parse(content))?.layout).toBe('1/3');
    for (const layout of ['1x4', '4x1', '2x4', '3x3', '2x5', '2x6', '3x4', '4x4', '1+2', '2+1', '1/2', '2/1', '1+3']) {
      expect(readGridLayout({ v: 1, kind: 'grid', layout, cells: [] })?.layout).toBe(layout);
    }
    expect(readGridLayout({ v: 1, kind: 'grid', layout: '5x5', cells: [] })).toBeNull();
    grid.setLayout('1x1');
    await expect(grid.applyLayoutContent(content)).resolves.toBe(true);
    expect(grid.getLayout()).toBe('1/3');
  });
});

describe('ChartWidgetGrid replay', () => {
  it('replays the other charts to the same time, when asked to', () => {
    make({ layout: '1x2', sync: { replay: true } });
    const [a, b] = charts();
    a.emit('replayStep', { barIndex: 1, time: 200, until: 300 });
    expect(b.replay).toEqual(['start 1']);
    a.emit('replayStep', { barIndex: 2, time: 300, until: 400 });
    expect(b.replay).toEqual(['start 1', 'seek 400']);
    a.emit('replayState', { state: 'stopped' });
    expect(b.replay.at(-1)).toBe('stop');
    expect(a.replay).toEqual([]);
  });

  it('does not relay a step that only carried a replay over to new bars', () => {
    make({ layout: '1x2', sync: { replay: true } });
    const [a, b] = charts();
    a.emit('replayStep', { barIndex: 1, time: 200, until: 300 });
    // The cell's own interval changed: its replay is at the same time on the new bars.
    a.emit('replayStep', { barIndex: 24, time: 250, until: 290, cause: 'series' });
    expect(b.replay).toEqual(['start 1']);
  });

  it('leaves the others alone without replay in sync', () => {
    make({ layout: '1x2' });
    const [a, b] = charts();
    a.emit('replayStep', { barIndex: 1, time: 200, until: 300 });
    expect(b.replay).toEqual([]);
    expect(syncButton('Replay')).toBeTruthy();
  });
});

describe('ChartWidgetGrid replay, a chart going away', () => {
  it('doesn’t end the others’ replay', () => {
    make({ layout: '1x2', sync: { replay: true } });
    const [a, b] = charts();
    a.replaying = true; // the one replaying stays
    a.emit('replayStep', { barIndex: 1, time: 200, until: 300 });
    expect(b.replay).toEqual(['start 1']);
    grid.setLayout('1x1'); // the second goes, saying its replay stopped
    expect(a.replay).toEqual([]);
  });
});

describe('ChartWidgetGrid look', () => {
  it('puts a look on every chart and on its bar, and on charts it adds later', () => {
    make({ layout: '1x2' });
    grid.setUI('terminal');
    const roots = () => [...host.querySelectorAll<HTMLElement>('.tcw-grid-cell .tcw-root')];
    expect(roots().map((r) => r.dataset.tcwUi)).toEqual(['terminal', 'terminal']);
    expect(host.querySelector<HTMLElement>('.tcw-grid')!.dataset.tcwUi).toBe('terminal');
    grid.setLayout('2x2');
    expect(roots().map((r) => r.dataset.tcwUi)).toEqual(['terminal', 'terminal', 'terminal', 'terminal']);
  });

  it('takes the look from its widget options, and keeps its own copy of a look', () => {
    make({ layout: '1x2', widget: { watchlist: false, ui: 'capsule' } });
    const roots = () => [...host.querySelectorAll<HTMLElement>('.tcw-grid-cell .tcw-root')];
    expect(host.querySelector<HTMLElement>('.tcw-grid')!.dataset.tcwUi).toBe('capsule');
    expect(roots().map((r) => r.dataset.tcwUi)).toEqual(['capsule', 'capsule']);
    expect(grid.getUI().preset).toBe('capsule');

    const theme: { preset: 'terminal' | 'studio' } = { preset: 'terminal' };
    grid.setUI(theme);
    theme.preset = 'studio';
    grid.setLayout('2x2');
    expect(roots().map((r) => r.dataset.tcwUi)).toEqual(['terminal', 'terminal', 'terminal', 'terminal']);
    expect(grid.getUI().preset).toBe('terminal');
  });
});

describe('ChartWidgetGrid — narrow (a phone)', () => {
  const tabs = () => [...host.querySelectorAll<HTMLButtonElement>('.tcw-grid-tabs button')];

  it('has a tab per chart naming its symbol and interval, the active one pressed', () => {
    make({ layout: '2x2' });
    expect(tabs().map((t) => t.textContent)).toEqual(['AAA · 5m', 'BBB · 5m', 'CCC · 5m', 'DDD · 5m']);
    expect(tabs().map((t) => t.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false']);
  });

  it('a tab makes its chart the active one, the one a narrow grid shows', () => {
    make({ layout: '2x2' });
    tabs()[2].click();
    expect(grid.getActiveIndex()).toBe(2);
    expect(tabs()[2].getAttribute('aria-pressed')).toBe('true');
    const cells = [...host.querySelectorAll('.tcw-grid-cell')];
    expect(cells.map((c) => c.classList.contains('tcw-grid-cell-current'))).toEqual([false, false, true, false]);
  });

  it('follows a chart’s symbol and the grid’s shape', async () => {
    make({ layout: '1x2' });
    await grid.getWidget(1)!.setSymbol('ZZZ');
    expect(tabs()[1].textContent).toBe('ZZZ · 5m');
    grid.setLayout('1x3');
    expect(tabs()).toHaveLength(3);
  });
});

describe('the charts’ picture, from the grid’s bar', () => {
  const pictureButton = () => host.querySelector<HTMLButtonElement>('.tcw-grid-bar .tcw-grid-picture');
  const menuLabels = () => [...host.querySelectorAll<HTMLElement>('.tcw-context-menu:not([hidden]) .tcw-context-label')].map((l) => l.textContent);
  const pick = (label: string) => {
    pictureButton()!.click();
    const item = [...host.querySelectorAll<HTMLElement>('.tcw-context-menu:not([hidden]) [role="menuitem"]')].find((i) => i.querySelector('.tcw-context-label')?.textContent === label);
    item!.click();
  };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const toasts = () => vi.spyOn(grid.getActiveWidget(), 'toast').mockImplementation(() => undefined);

  it('has a button on the bar that opens a menu: save, copy, print, PDF', () => {
    make();
    const btn = pictureButton()!;
    expect(btn.getAttribute('aria-label')).toBe('Picture of the charts');
    expect(btn.title).toBe('Picture of the charts');
    expect(btn.getAttribute('aria-haspopup')).toBe('menu');
    btn.click();
    expect(menuLabels()).toEqual(['Save image', 'Copy image', 'Print', 'Save as PDF']);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    // Pressed again, it shuts its menu.
    btn.click();
    expect(menuLabels()).toEqual([]);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });

  it('saves the picture under the symbols the charts show', () => {
    make();
    const saved = vi.spyOn(grid, 'screenshot').mockImplementation(() => undefined);
    pick('Save image');
    expect(saved).toHaveBeenCalledWith('AAA-BBB');
  });

  it('names a picture of many symbols “charts”, and one symbol once', async () => {
    make({ layout: '2x2' });
    const saved = vi.spyOn(grid, 'screenshot').mockImplementation(() => undefined);
    pick('Save image');
    expect(saved).toHaveBeenLastCalledWith('charts');
    for (const widget of grid.getWidgets()) await widget.setSymbol('BTC/USDT');
    pick('Save image');
    expect(saved).toHaveBeenLastCalledWith('BTC_USDT');
  });

  it('copies the picture, and says whether it could', async () => {
    make();
    const said = toasts();
    const copied = vi.spyOn(grid, 'copyScreenshot').mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    pick('Copy image');
    await settle();
    expect(said).toHaveBeenLastCalledWith('Chart image copied', 'info');
    pick('Copy image');
    await settle();
    expect(copied).toHaveBeenCalledTimes(2);
    expect(said).toHaveBeenLastCalledWith('Copy failed — image clipboard unavailable', 'error');
  });

  it('prints the charts under their symbols, and says when there was nothing to print', () => {
    make();
    const said = toasts();
    const printed = vi.spyOn(grid, 'print').mockReturnValueOnce(true).mockReturnValueOnce(false);
    pick('Print');
    expect(printed).toHaveBeenLastCalledWith({ title: 'AAA, BBB' });
    expect(said).not.toHaveBeenCalled();
    pick('Print');
    expect(said).toHaveBeenLastCalledWith('Could not print the chart', 'error');
  });

  it('saves the charts as a PDF named after their symbols, and says when none could be made', async () => {
    make();
    const said = toasts();
    const links: { download: string }[] = [];
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      links.push({ download: this.download });
    });
    const urls = vi.fn(() => 'blob:picture');
    Object.assign(URL, { createObjectURL: urls, revokeObjectURL: vi.fn() });
    const pdf = vi.spyOn(grid, 'toPdf')
      .mockResolvedValueOnce(new Blob(['%PDF'], { type: 'application/pdf' }))
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('too large'));
    pick('Save as PDF');
    await settle();
    expect(pdf).toHaveBeenLastCalledWith({ title: 'AAA, BBB' });
    expect(links).toEqual([{ download: 'AAA-BBB.pdf' }]);
    expect(said).not.toHaveBeenCalled();
    pick('Save as PDF');
    await settle();
    expect(said).toHaveBeenLastCalledWith('Could not make the PDF', 'error');
    pick('Save as PDF');
    await settle();
    expect(said).toHaveBeenCalledTimes(2);
    expect(links).toHaveLength(1);
    clicked.mockRestore();
  });

  it('has no button when told so, and none on a grid with no bar', () => {
    make({ picture: false });
    expect(pictureButton()).toBeNull();
    grid.destroy();
    host.replaceChildren();
    make({ bar: false });
    expect(pictureButton()).toBeNull();
  });

  it('goes with the charts’ own pictures: no button while screenshots are switched off, no copying while that is', () => {
    make({ widget: { watchlist: false, features: { screenshot: false } } });
    expect(pictureButton()!.hidden).toBe(true);
    grid.setFeatures({ screenshot: true, copyImage: false });
    expect(pictureButton()!.hidden).toBe(false);
    pictureButton()!.click();
    expect(menuLabels()).toEqual(['Save image', 'Print', 'Save as PDF']);
    pictureButton()!.click();
    grid.setFeatures({ screenshot: false });
    expect(pictureButton()!.hidden).toBe(true);
  });

  it('shuts its menu when screenshots are switched off under it', () => {
    make();
    pictureButton()!.click();
    expect(menuLabels()).toHaveLength(4);
    grid.setFeatures({ screenshot: false });
    expect(menuLabels()).toEqual([]);
    expect(pictureButton()!.hidden).toBe(true);
  });

  it('needs every chart’s leave: one chart with screenshots off, and there is no button', () => {
    make();
    grid.getWidget(1)!.setFeatures({ screenshot: false });
    // The grid looks again when its own switches are set, when the charts change, and when it is pressed.
    grid.setFeatures({});
    expect(pictureButton()!.hidden).toBe(true);
    grid.getWidget(1)!.setFeatures({ screenshot: true });
    grid.setActive(1);
    expect(pictureButton()!.hidden).toBe(false);
  });

  it('looks again when pressed: a chart switched off by itself opens no menu', () => {
    make();
    for (const widget of grid.getWidgets()) widget.setFeatures({ screenshot: false });
    expect(pictureButton()!.hidden).toBe(false);
    pictureButton()!.click();
    expect(menuLabels()).toEqual([]);
    expect(pictureButton()!.hidden).toBe(true);
  });

  it('looks again when the grid grows: charts it adds are asked too', () => {
    make({ cells: [{ symbol: 'AAA', features: { screenshot: false } }, { symbol: 'BBB' }, { symbol: 'CCC' }, { symbol: 'DDD' }], layout: '1x1' });
    expect(pictureButton()!.hidden).toBe(true);
    grid.getWidget(0)!.setFeatures({ screenshot: true });
    grid.setLayout('1x2');
    expect(pictureButton()!.hidden).toBe(false);
  });

  it('names the file after the charts that have room on the page: a narrow grid shows one', () => {
    make({ layout: '2x2' });
    const cells = [...host.querySelectorAll<HTMLElement>('.tcw-grid-cell')];
    const box = (width: number, height: number) => () => ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, width, height, toJSON: () => ({}) });
    cells.forEach((cell, i) => { cell.getBoundingClientRect = box(i === 2 ? 390 : 0, i === 2 ? 700 : 0); });
    const saved = vi.spyOn(grid, 'screenshot').mockImplementation(() => undefined);
    const printed = vi.spyOn(grid, 'print').mockReturnValue(true);
    pick('Save image');
    expect(saved).toHaveBeenLastCalledWith('CCC');
    pick('Print');
    expect(printed).toHaveBeenLastCalledWith({ title: 'CCC' });
  });

  it('leaves out of the name a chart that gives no picture', () => {
    make();
    Object.assign(charts()[0], { getFeatures: () => ({ screenshot: false }) });
    const saved = vi.spyOn(grid, 'screenshot').mockImplementation(() => undefined);
    pick('Save image');
    expect(saved).toHaveBeenLastCalledWith('BBB');
  });

  it('keeps a symbol’s own letters in the file’s name, and names no chart twice', async () => {
    make({ layout: '1x3' });
    const saved = vi.spyOn(grid, 'screenshot').mockImplementation(() => undefined);
    await grid.getWidget(0)!.setSymbol('삼성전자');
    await grid.getWidget(1)!.setSymbol('BTC/USDT');
    await grid.getWidget(2)!.setSymbol('BTC:USDT');
    pick('Save image');
    expect(saved).toHaveBeenLastCalledWith('삼성전자-BTC_USDT');
  });

  it('titles the paper with three symbols at the most', () => {
    make({ layout: '2x2' });
    const printed = vi.spyOn(grid, 'print').mockReturnValue(true);
    pick('Print');
    expect(printed).toHaveBeenLastCalledWith({ title: 'AAA, BBB, CCC, …' });
  });

  it('copies nothing where there is no clipboard for pictures, or no picture', async () => {
    make();
    const drawn = vi.spyOn(grid, 'toCanvas');
    expect(await grid.copyScreenshot()).toBe(false);
    // Nothing is drawn where there is no clipboard to put it on.
    expect(drawn).not.toHaveBeenCalled();
    class Item {
      constructor(readonly parts: Record<string, Promise<Blob>>) {}
    }
    const written: Item[] = [];
    // As a browser's clipboard: the write fails when the picture it was promised comes to nothing.
    const write = async (items: Item[]) => {
      for (const item of items) await item.parts['image/png'];
      written.push(...items);
    };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write } });
    (globalThis as { ClipboardItem?: unknown }).ClipboardItem = Item;
    try {
      drawn.mockReturnValueOnce(null);
      expect(await grid.copyScreenshot()).toBe(false);
      const canvas = document.createElement('canvas');
      canvas.toBlob = (done: BlobCallback) => done(new Blob(['png'], { type: 'image/png' }));
      drawn.mockReturnValueOnce(canvas);
      expect(await grid.copyScreenshot({ pixelRatio: 2 })).toBe(true);
      expect(drawn).toHaveBeenLastCalledWith({ pixelRatio: 2 });
      expect(written).toHaveLength(1);
      expect((await written[0].parts['image/png']).type).toBe('image/png');
    } finally {
      delete (globalThis as { ClipboardItem?: unknown }).ClipboardItem;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    }
  });
});
