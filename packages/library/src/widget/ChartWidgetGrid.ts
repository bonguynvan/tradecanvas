import type { ChartImageOptions, ChartPdfOptions, ChartPrintOptions, ChartStyleOverrides, ChartStyleOverridesPatch, DataAdapter, DrawingState, Theme, ThemeName } from '@tradecanvas/commons';
import { DARK_THEME, LIGHT_THEME, tickerOf } from '@tradecanvas/commons';
import { canCopyImage, canvasBlob, canvasDataURL, canvasesToPdf, copyImage, downloadImage, imageFileName, printCanvas } from '@tradecanvas/core';
import { ChartWidget } from './ChartWidget.js';
import type { ChartWidgetOptions, WidgetLayoutsOptions } from './types.js';
import { readWidgetFeatures, type WidgetFeatures } from './widgetFeatures.js';
import { GRID_LAYOUT_SHAPES, GRID_LAYOUTS, gridAreas, gridChartCount, isGridLayout, placeGridCell, type GridLayout, type GridShape } from '../grid/gridShapes.js';
import { GridLayoutPicker } from './GridLayoutPicker.js';
import { GridPictureButton } from './GridPictureButton.js';
import { gridPicture } from './gridPicture.js';
import { injectWidgetStyles, removeWidgetStyles } from './WidgetStyles.js';
import { createTranslator, fill, resolveMessages, writingDirection, type MessageKey, type Translator } from './i18n.js';
import { createIcon } from './icons.js';
import { escapeHtml as esc } from './escapeHtml.js';
import { WidgetLayoutsUI } from './WidgetLayoutsUI.js';
import { DEFAULT_LAYOUT_KEY_PREFIX } from './WidgetLayouts.js';
import { LayoutSession } from '../state/LayoutSession.js';
import { localStorageLayouts, type SavedLayout } from '../state/layoutStorage.js';
import { parseLayoutJson, readWidgetLayout, type WidgetLayoutContent } from './widgetLayout.js';
import { settingsStoreKey } from './chartSettingsStore.js';
import { utcToWallTime } from './wallTime.js';
import { isKeyTarget, isTyping, registerKeyRoot } from './keyTarget.js';
import { applyWidgetUI, resolveWidgetUI, type ResolvedWidgetUI, type WidgetUIPreset, type WidgetUITheme } from './widgetUI.js';
import { watchNarrow } from './narrowMode.js';

/** What the charts of a grid follow from each other. */
export interface WidgetGridSync {
  /** A new symbol on one chart goes to all. */
  symbol: boolean;
  /** A new interval on one chart goes to all. */
  interval: boolean;
  /** The crosshair's time shows on every chart. */
  crosshair: boolean;
  /** Scrolling and zooming one chart moves the others to the same times. */
  time: boolean;
  /** Drawings are copied to the charts showing the same symbol. */
  drawings: boolean;
  /** A replay on one chart replays the others to the same time. */
  replay: boolean;
}

export const DEFAULT_GRID_SYNC: Readonly<WidgetGridSync> = { symbol: false, interval: false, crosshair: true, time: false, drawings: false, replay: false };

const SYNC_KEYS: readonly (keyof WidgetGridSync)[] = ['symbol', 'interval', 'crosshair', 'time', 'drawings', 'replay'];

/** Columns and rows of each arrangement, and where each chart sits in those with a large one. */
export const GRID_SHAPES: Readonly<Record<GridLayout, GridShape>> = GRID_LAYOUT_SHAPES;

export interface ChartWidgetGridOptions {
  /** How the charts are arranged. Default `'1x2'` (two side by side). */
  layout?: GridLayout;
  /** The arrangements the bar's picker offers, listed by chart count. Default all of them. */
  layoutChoices?: readonly GridLayout[];
  /**
   * Options for every chart. Leave `adapter` out of these when there is more
   * than one chart: an adapter keeps one stream, so each chart needs its own
   * (see `adapter`). A `feed` here serves every chart.
   */
  widget?: ChartWidgetOptions;
  /** Makes each chart's data adapter, `new BinanceAdapter()` say; called once per chart, but not for one with a `feed` (its own or `widget`'s). */
  adapter?: (index: number) => DataAdapter;
  /** Each chart's own options, by position (its symbol and interval, say), over `widget`. */
  cells?: readonly ChartWidgetOptions[];
  /** What the charts follow from each other; see {@link DEFAULT_GRID_SYNC}. */
  sync?: Partial<WidgetGridSync>;
  /** Named layouts of the whole grid (arrangement, sync and every chart). Default `true`. */
  layouts?: boolean | WidgetLayoutsOptions;
  /** The bar above the charts: arrangement, sync, the charts' picture, layouts. Default `true`. */
  bar?: boolean;
  /**
   * The bar's picture button: the charts together saved as an image, copied,
   * printed or saved as a PDF. Default `true`. It is hidden as well while
   * a chart's `screenshot` switch is off: the picture shows every chart.
   */
  picture?: boolean;
  /** The chart in use changed (pressed, or the grid shrank). */
  onActiveChange?: (index: number, widget: ChartWidget) => void;
  /** A chart was made: at the start, and when the grid grows. Feed it data, add indicators… */
  onChartAdd?: (widget: ChartWidget, index: number) => void;
}

/** What a grid's named layout holds. */
export interface WidgetGridLayoutContent {
  v: 1;
  kind: 'grid';
  layout: GridLayout;
  sync: WidgetGridSync;
  active: number;
  cells: WidgetLayoutContent[];
}

interface Cell {
  el: HTMLDivElement;
  widget: ChartWidget;
}

/** A picture for paper: in the light theme and at twice the pixels, unless the options say otherwise. */
function forPaper<O extends Omit<ChartImageOptions, 'type' | 'quality'>>(options: O): O {
  return { ...options, theme: options.theme ?? 'light', pixelRatio: options.pixelRatio ?? 2 };
}

/** A detached copy of plain data (drawings): charts must not share objects they change in place. */
function copyOf<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** A grid's layout read back from storage, or `null` when it is not one. */
export function readGridLayout(value: unknown): WidgetGridLayoutContent | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v.v !== 1 || v.kind !== 'grid' || !isGridLayout(v.layout) || !Array.isArray(v.cells)) return null;
  const cells = v.cells.map(readWidgetLayout);
  if (cells.some((c) => c === null)) return null;
  const rawSync = (typeof v.sync === 'object' && v.sync !== null ? v.sync : {}) as Record<string, unknown>;
  const sync = { ...DEFAULT_GRID_SYNC };
  for (const key of SYNC_KEYS) if (typeof rawSync[key] === 'boolean') sync[key] = rawSync[key] as boolean;
  const active = typeof v.active === 'number' && Number.isInteger(v.active) ? v.active : 0;
  return { v: 1, kind: 'grid', layout: v.layout, sync, active, cells: cells as WidgetLayoutContent[] };
}

/**
 * Several chart widgets side by side, each with its own symbol, interval,
 * indicators and drawings. A bar above them picks the arrangement, links them
 * (symbol, interval, crosshair, time, drawings) and saves the whole grid as a
 * named layout. The chart pressed last is the active one.
 */
/** `shared`, for the chart at `index`: its own prefix, reading from the shared one. */
function ownLayoutKeys(shared: NonNullable<ChartWidgetOptions['persistLayouts']>, index: number): NonNullable<ChartWidgetOptions['persistLayouts']> {
  const config = typeof shared === 'object' ? shared : {};
  const prefix = config.keyPrefix ?? DEFAULT_LAYOUT_KEY_PREFIX;
  return { ...config, keyPrefix: `${prefix}${index}:`, readFrom: config.readFrom ?? prefix };
}

export class ChartWidgetGrid {
  private root: HTMLDivElement;
  private cellsEl: HTMLDivElement;
  private cells: Cell[] = [];
  private layout: GridLayout;
  private sync: WidgetGridSync;
  private active = 0;
  /** The chart under the pointer: scrolling there moves the others. */
  private hovered: Cell | null = null;
  /** Above 0 while the grid itself changes charts (a relay, a restore), so they don't pass it back. */
  private relayDepth = 0;
  /** The look given to setUI, for charts added later. */
  private uiTheme: WidgetUIPreset | WidgetUITheme | null = null;
  /** The theme given to setTheme, for charts added later. */
  private themeGiven: ThemeName | Theme | null = null;
  /** Dark or light, once the charts were switched (by setTheme, or by a chart's own switch): for charts added later. */
  private mode: 'dark' | 'light' | null = null;
  /** The style overrides given to applyOverrides, for charts added later. */
  private styleOverrides: ChartStyleOverrides = {};
  /** The switches given to setFeatures, for charts added later. */
  private featureSwitches: WidgetFeatures = {};
  /** Charts the grid shrank away from, by position: growing again brings them back as they were. */
  private parked = new Map<number, WidgetLayoutContent>();
  private drawingFrame = 0;
  private mergeFrame = 0;
  /** The drawings removed on the chart whose drawings are about to be copied to the others. */
  private readonly drawingsRemoved = new Set<string>();
  /** The drawings each chart has from the sync (their ids): what a chart that removed one may take from it. */
  private readonly syncedDrawings = new WeakMap<Cell, ReadonlySet<string>>();
  private drawingSource: Cell | null = null;
  /** The bar's arrangement button and its menu. */
  private layoutPicker: GridLayoutPicker | null = null;
  /** The bar's picture button and its menu. */
  private pictureButton: GridPictureButton | null = null;
  private syncButtons = new Map<keyof WidgetGridSync, HTMLButtonElement>();
  private layoutsButton: HTMLButtonElement | null = null;
  /** A tab per chart: a narrow grid (a phone) shows one chart at a time. */
  private tabsEl: HTMLDivElement | null = null;
  private stopNarrow: () => void = () => {};
  private session: LayoutSession | null = null;
  private layoutsUI: WidgetLayoutsUI | null = null;
  private readonly t: Translator;
  private destroyed = false;
  private unregisterKeys: () => void = () => {};
  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (e.key !== 's' && e.key !== 'S')) return;
    // Ctrl/Cmd+S saves the grid once it was used (else the page keeps its own Ctrl+S).
    if (!this.layoutsUI || isTyping() || !isKeyTarget(this.root, true)) return;
    e.preventDefault();
    // One of its charts fills the screen and the layout has no name yet: the grid would ask for one
    // behind that chart, unseen and holding the keyboard. It is asked with the grid back in sight.
    const full = document.fullscreenElement;
    if (full && full !== this.root && this.root.contains(full) && !this.session?.current()) {
      const ui = this.layoutsUI;
      void Promise.resolve(document.exitFullscreen?.()).catch(() => {}).then(() => ui.save());
      return;
    }
    void this.layoutsUI.save();
  };

  constructor(container: HTMLElement, private readonly options: ChartWidgetGridOptions = {}) {
    this.layout = isGridLayout(options.layout) ? options.layout : '1x2';
    this.sync = { ...DEFAULT_GRID_SYNC, ...options.sync };
    this.t = createTranslator(resolveMessages(options.widget?.locale, options.widget?.messages));
    injectWidgetStyles();

    this.root = document.createElement('div');
    this.root.className = 'tcw-root tcw-grid';
    // The bar and its menus are written the way the charts are.
    this.root.dir = writingDirection(options.widget?.dir, options.widget?.locale);
    this.root.dataset.tcwTheme = options.widget?.theme === 'light' ? 'light' : 'dark';
    applyWidgetUI(this.root, resolveWidgetUI(options.widget?.ui), { variables: options.widget?.ui !== undefined });
    if (options.bar !== false) this.root.appendChild(this.buildBar());
    this.cellsEl = document.createElement('div');
    this.cellsEl.className = 'tcw-grid-cells';
    this.root.appendChild(this.cellsEl);
    container.appendChild(this.root);
    // Narrow, one chart at a time, picked by its tab.
    this.stopNarrow = watchNarrow(this.root);

    this.applyShape();
    for (let i = 0; i < this.shapeCount(); i++) this.cells.push(this.createCell(i));
    this.markActive();
    // Now that there are charts to say whether their pictures are switched on.
    this.pictureButton?.render();
    // The bar takes the charts' theme (a Theme object can be dark or light).
    const theme = this.cells[0]?.el.querySelector<HTMLElement>('.tcw-root')?.dataset.tcwTheme;
    if (theme) this.root.dataset.tcwTheme = theme;

    if (options.layouts !== false) this.setupLayouts(options.layouts === true || options.layouts === undefined ? {} : options.layouts);
    // The active chart takes the shortcuts until one is pressed, and after a press on the grid's own bar.
    this.unregisterKeys = registerKeyRoot(this.root, [], () => this.cells[this.active]?.el.querySelector<HTMLElement>('.tcw-root') ?? null);
    document.addEventListener('keydown', this.onKeyDown);
  }

  private get relaying(): boolean {
    return this.relayDepth > 0;
  }

  /** Run `change` as the grid's own (the charts it changes don't pass it on). */
  private quietly<T>(change: () => T): T {
    this.relayDepth++;
    try {
      return change();
    } finally {
      this.relayDepth--;
    }
  }

  // --- Public API ---

  /** The widget in cell `index`, or null. */
  getWidget(index: number): ChartWidget | null {
    return this.cells[index]?.widget ?? null;
  }

  /** Every widget in the grid, in cell order. */
  getWidgets(): ChartWidget[] {
    return this.cells.map((c) => c.widget);
  }

  /** The cell of the active widget. */
  getActiveIndex(): number {
    return this.active;
  }

  /** The widget the user worked in last. */
  getActiveWidget(): ChartWidget {
    return this.cells[this.active].widget;
  }

  /** Make the widget in cell `index` the active one. */
  setActive(index: number): void {
    if (this.destroyed || index < 0 || index >= this.cells.length || index === this.active) return;
    this.active = index;
    this.markActive();
    // The chart made active (its tab on a narrow grid, or the host) is the one the drawing keys go to.
    this.cells[index].widget.getChart().claimKeys();
    this.options.onActiveChange?.(index, this.cells[index].widget);
    this.session?.changed();
  }

  // --- Pictures ---

  /**
   * The grid's charts as one picture, each in its cell, a line between
   * them: for a file, a page or a PDF of the whole grid. Each chart is
   * drawn again for its cell (`chart.toCanvas`), so the room its widget's
   * bars take on the page is the chart's in the picture. `options` are a
   * chart's own picture's (`pixelRatio`, `theme`), and a `width` or a
   * `height` is the whole grid's. A narrow grid, which shows one chart at
   * a time, gives that chart. Null when no chart has a picture to give.
   */
  toCanvas(options: ChartImageOptions = {}): HTMLCanvasElement | null {
    // A grid taken off the page has no charts to draw: no picture, as with none to give.
    if (this.destroyed) return null;
    const grid = this.cellsEl.getBoundingClientRect();
    const pieces = this.cells.map((cell) => {
      const box = cell.el.getBoundingClientRect();
      return { chart: cell.widget.getChart(), box: { x: box.left - grid.left, y: box.top - grid.top, width: box.width, height: box.height } };
    });
    // The line between two cells, as the charts draw their own lines in the picture's theme.
    const theme = options.theme === undefined ? this.getActiveWidget().getChart().getTheme() : options.theme === 'light' ? LIGHT_THEME : options.theme === 'dark' ? DARK_THEME : options.theme;
    return gridPicture(pieces, { width: grid.width, height: grid.height }, options, theme.axisLine, window.devicePixelRatio || 1);
  }

  /** The grid's picture in a data URL (`toCanvas`); `options` say its format too. */
  screenshotDataURL(options: ChartImageOptions = {}): string | null {
    const canvas = this.toCanvas(options);
    return canvas ? canvasDataURL(canvas, options) : null;
  }

  /** The grid's picture as a file's bytes (`toCanvas`); `options` say its format too. */
  async screenshotBlob(options: ChartImageOptions = {}): Promise<Blob | null> {
    const canvas = this.toCanvas(options);
    return canvas ? canvasBlob(canvas, options) : null;
  }

  /** Saves the grid's picture as a file: `charts.png` unless `filename` says otherwise. */
  screenshot(filename = 'charts', options: ChartImageOptions = {}): void {
    const url = this.screenshotDataURL(options);
    if (url) downloadImage(url, imageFileName(filename, options.type ?? 'png'));
  }

  /**
   * Copies the grid's picture to the clipboard, as a PNG (`toCanvas`).
   * False where the browser has no clipboard for pictures or refuses, and
   * when there was no picture.
   */
  async copyScreenshot(options: Omit<ChartImageOptions, 'type' | 'quality'> = {}): Promise<boolean> {
    // Nothing is drawn where there is no clipboard to put it on.
    if (!canCopyImage()) return false;
    const canvas = this.toCanvas(options);
    return copyImage(canvas ? canvasBlob(canvas) : Promise.resolve(null));
  }

  /**
   * Opens the browser's print dialog for the grid's charts alone, in the
   * light theme and at twice the pixels unless `options` say otherwise.
   * False when there was no picture to print.
   */
  print(options: ChartPrintOptions = {}): boolean {
    const canvas = this.toCanvas(forPaper(options));
    return canvas !== null && printCanvas(canvas, { title: options.title });
  }

  /**
   * The grid's charts as a PDF of one page: their picture, kept without
   * loss, as large as fits within the margins. In the light theme and at
   * twice the pixels unless `options` say otherwise. For a page a chart,
   * give the charts to `chartsToPdf`. Null when there was no picture.
   */
  async toPdf(options: ChartPdfOptions = {}): Promise<Blob | null> {
    const canvas = this.toCanvas(forPaper(options));
    return canvas ? canvasesToPdf([canvas], options) : null;
  }

  /** The grid's layout (`'2x2'`…). */
  getLayout(): GridLayout {
    return this.layout;
  }

  /**
   * Arrange the charts. Charts that no longer fit are put away (kept in the
   * saved layout too) and come back as they were when the grid grows again;
   * brand-new ones open on the active chart's symbol and interval when those
   * are synced.
   */
  setLayout(layout: GridLayout): void {
    // A destroyed grid builds no charts: nothing would take them down.
    if (this.destroyed || layout === this.layout || !isGridLayout(layout)) return;
    this.layout = layout;
    const count = this.shapeCount();
    while (this.cells.length > count) {
      const index = this.cells.length - 1;
      const cell = this.cells.pop()!;
      this.parked.set(index, cell.widget.captureLayout());
      this.destroyCell(cell);
    }
    this.applyShape();
    for (let i = this.cells.length; i < count; i++) {
      const cell = this.createCell(i);
      this.cells.push(cell);
      this.unpark(i, cell);
    }
    // A chart added on a symbol another shows: their drawings are one set from the start.
    this.mergeDrawingsSoon();
    if (this.active >= count) {
      this.active = 0;
      // The chart that had the keys is gone: they are the new active chart's, not every chart's.
      this.cells[0].widget.getChart().claimKeys();
      this.options.onActiveChange?.(0, this.cells[0].widget);
    }
    this.markActive();
    this.renderBar();
    this.session?.changed();
  }

  /** What the grid links between its charts: the crosshair, the interval, the time, the symbol (a copy). */
  getSync(): WidgetGridSync {
    return { ...this.sync };
  }

  /** Every chart's look, and the bar's (see `ChartWidget.setUI`). */
  setUI(theme: WidgetUIPreset | WidgetUITheme): void {
    if (this.destroyed) return;
    const ui = resolveWidgetUI(theme);
    applyWidgetUI(this.root, ui);
    for (const cell of this.cells) cell.widget.setUI(ui);
    this.uiTheme = ui;
  }

  /** The grid's look, every token set. */
  getUI(): ResolvedWidgetUI {
    return resolveWidgetUI(this.uiTheme ?? this.options.widget?.ui);
  }

  /** Link or unlink the crosshair, the interval, the time, the symbol, the drawings or the replay between the charts. */
  setSync(patch: Partial<WidgetGridSync>): void {
    if (this.destroyed) return;
    const before = this.sync;
    this.sync = { ...this.sync, ...patch };
    if (before.crosshair && !this.sync.crosshair) for (const c of this.cells) c.widget.getChart().setCrosshairTime(null);
    // Switched on: line the others up with the active chart now.
    const source = this.cells[this.active];
    if (source && !this.relaying) {
      const symbol = source.widget.getSymbol();
      const timeframe = source.widget.getTimeframe();
      if (!before.symbol && this.sync.symbol) this.relay(source, (w) => void w.setSymbol(symbol));
      if (!before.interval && this.sync.interval) this.relay(source, (w) => void w.setTimeframe(timeframe));
      if (!before.drawings && this.sync.drawings) this.mergeDrawings();
    }
    this.renderBar();
    this.session?.changed();
  }

  /**
   * Style overrides on every chart, as your app's (`Chart.applyOverrides`):
   * a value sets a key, `null` takes it away. Charts added later get them too.
   */
  applyOverrides(patch: ChartStyleOverridesPatch): void {
    for (const c of this.cells) c.widget.getChart().applyOverrides(patch);
    const next: Record<string, unknown> = { ...this.styleOverrides };
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined) delete next[key];
      else next[key] = value;
    }
    this.styleOverrides = next as ChartStyleOverrides;
  }

  /**
   * The widget switches of every chart (`ChartWidget.setFeatures`): names
   * not given stay as they are. Charts added later get them too.
   */
  setFeatures(patch: WidgetFeatures): void {
    if (this.destroyed) return;
    const read = readWidgetFeatures(patch);
    for (const c of this.cells) c.widget.setFeatures(read);
    this.featureSwitches = { ...this.featureSwitches, ...read };
    this.pictureButton?.render();
  }

  /** Every chart's theme. */
  setTheme(theme: ThemeName | Theme): void {
    if (this.destroyed) return;
    this.themeGiven = theme;
    for (const c of this.cells) c.widget.setTheme(theme);
    this.followTheme();
  }

  /** Named layouts of the grid. `null` with `layouts: false`. */
  getLayoutSession(): LayoutSession | null {
    return this.session;
  }

  /** The grid as a layout: arrangement, sync and every chart, those put away included. */
  captureLayout(): WidgetGridLayoutContent {
    const parked = [...this.parked.entries()].sort(([a], [b]) => a - b).map(([, content]) => content);
    return {
      v: 1,
      kind: 'grid',
      layout: this.layout,
      sync: { ...this.sync },
      active: this.active,
      cells: [...this.cells.map((c) => c.widget.captureLayout()), ...parked],
    };
  }

  /**
   * Show a layout from `captureLayout()`. Rejects when a chart could not take
   * its part (the others still finish). For a saved layout, open it through
   * `getLayoutSession()`, so an auto-save can't catch it half shown.
   */
  async restoreLayout(content: WidgetGridLayoutContent): Promise<void> {
    if (this.destroyed) return;
    this.relayDepth++;
    let results: PromiseSettledResult<void>[];
    try {
      this.parked.clear();
      this.setLayout(content.layout);
      // The charts just shrunk away from were the layout before's, not this one's to keep.
      this.parked.clear();
      this.sync = { ...content.sync };
      this.renderBar();
      const count = this.cells.length;
      content.cells.slice(count).forEach((cell, i) => this.parked.set(count + i, cell));
      results = await Promise.allSettled(this.cells.map((c, i) => (content.cells[i] ? c.widget.restoreLayout(content.cells[i]) : Promise.resolve())));
    } finally {
      this.relayDepth--;
    }
    if (this.destroyed) return;
    // What asked to put drawings together while the layout opened is answered now.
    this.mergeDrawingsSoon();
    this.passOnChangesSince(content, results);
    this.setActive(Math.min(Math.max(0, content.active), this.cells.length - 1));
    this.renderTabs();
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) throw failed.reason;
  }

  /**
   * While a layout opens the grid passes nothing on, each chart taking its own part of it, so a
   * symbol or an interval picked on a chart meanwhile reached no other and the linked charts parted.
   * A chart that opened its part and shows another than the layout gave it was changed by hand:
   * the others follow it now.
   */
  private passOnChangesSince(content: WidgetGridLayoutContent, results: readonly PromiseSettledResult<void>[]): void {
    const changedBy = (shown: (widget: ChartWidget) => string, given: (cell: WidgetLayoutContent) => string): Cell | undefined =>
      this.cells.find((c, i) => content.cells[i] && results[i]?.status === 'fulfilled' && shown(c.widget) !== given(content.cells[i]));
    if (this.sync.symbol) {
      const source = changedBy((w) => w.getSymbol(), (c) => c.symbol);
      if (source) {
        const symbol = source.widget.getSymbol();
        this.relay(source, (w) => void w.setSymbol(symbol));
      }
    }
    if (this.sync.interval) {
      const source = changedBy((w) => w.getTimeframe(), (c) => c.timeframe);
      if (source) {
        const timeframe = source.widget.getTimeframe();
        this.relay(source, (w) => void w.setTimeframe(timeframe));
      }
    }
  }

  /** The grid as a string: its layout, its links and each chart's state. `applyLayoutContent` shows it again. */
  getLayoutContent(): string {
    return JSON.stringify(this.captureLayout());
  }

  /** Show a layout from `getLayoutContent()`; `false` when it is not one. */
  async applyLayoutContent(content: string): Promise<boolean> {
    const layout = readGridLayout(parseLayoutJson(content));
    if (!layout) return false;
    await this.restoreLayout(layout);
    return true;
  }

  /** Take the grid off the page, and every widget in it. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    document.removeEventListener('keydown', this.onKeyDown);
    this.unregisterKeys();
    this.stopNarrow();
    if (this.drawingFrame) cancelAnimationFrame(this.drawingFrame);
    if (this.mergeFrame) cancelAnimationFrame(this.mergeFrame);
    this.session?.destroy();
    this.layoutsUI?.destroy();
    this.layoutPicker?.destroy();
    this.pictureButton?.destroy();
    for (const c of this.cells) this.destroyCell(c);
    this.cells = [];
    this.root.remove();
    removeWidgetStyles();
  }

  // --- Cells ---

  private shapeCount(): number {
    return gridChartCount(GRID_LAYOUT_SHAPES[this.layout]);
  }

  /** The arrangement's columns and rows, and each chart in its place (a large one over several). */
  private applyShape(): void {
    const shape = GRID_LAYOUT_SHAPES[this.layout];
    this.cellsEl.style.gridTemplateColumns = `repeat(${shape.cols}, minmax(0, 1fr))`;
    this.cellsEl.style.gridTemplateRows = `repeat(${shape.rows}, minmax(0, 1fr))`;
    const areas = gridAreas(shape);
    this.cells.forEach((c, i) => placeGridCell(c.el, areas[i]));
  }

  private createCell(index: number): Cell {
    const el = document.createElement('div');
    el.className = 'tcw-grid-cell';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', fill(this.t('grid.chart'), { n: index + 1 }));
    placeGridCell(el, gridAreas(GRID_LAYOUT_SHAPES[this.layout])[index]);
    this.cellsEl.appendChild(el);

    const shared = this.options.widget ?? {};
    const own = this.options.cells?.[index] ?? {};
    // A new chart joins the synced symbol and interval.
    const lead = this.cells[this.active]?.widget;
    const cell = {} as Cell;
    const widget = new ChartWidget(el, {
      ...shared,
      ...own,
      // A chart's own source wins over the shared one, of the other kind too.
      ...(own.adapter ? { feed: undefined } : {}),
      ...(own.feed ? { adapter: undefined } : {}),
      ...(lead && this.sync.symbol ? { symbol: lead.getSymbol() } : {}),
      ...(lead && this.sync.interval ? { timeframe: lead.getTimeframe() } : {}),
      // The maker serves a chart with no source of its own, nor a feed shared by all.
      ...(this.options.adapter && !own.adapter && !own.feed && !shared.feed ? { adapter: this.options.adapter(index) } : {}),
      // A look set on the grid since (setUI) for a chart it adds too.
      ...(this.uiTheme ? { ui: this.uiTheme } : {}),
      // And a theme (setTheme).
      ...(this.themeGiven ? { theme: this.themeGiven } : {}),
      // The grid keeps the layouts, of all its charts at once.
      layouts: false,
      // Settings kept in this browser, a key for each chart: under one, the charts would overwrite each other.
      ...(own.persistSettings === undefined && shared.persistSettings
        ? { persistSettings: { key: `${settingsStoreKey(shared.persistSettings)}:${index}` } }
        : {}),
      // And what it keeps of each symbol (its indicators, drawings and chart type): under one prefix, two
      // charts on a symbol wrote over each other's. The first chart keeps the shared prefix, and the
      // others read from it until they have kept something of their own.
      ...(own.persistLayouts === undefined && shared.persistLayouts && index > 0 ? { persistLayouts: ownLayoutKeys(shared.persistLayouts, index) } : {}),
      // A rail of panels on every chart would narrow them all: off unless the grid's widget options turn it on.
      features: { dock: false, ...shared.features, ...own.features },
      onSymbolChange: (symbol) => {
        own.onSymbolChange?.(symbol);
        shared.onSymbolChange?.(symbol);
        if (this.sync.symbol) this.relay(cell, (w) => void w.setSymbol(symbol));
        // It may show a symbol another chart shows now. What it holds is its own there: none of it from that symbol's sync.
        this.syncedDrawings.delete(cell);
        this.mergeDrawingsSoon();
        this.renderTabs();
        this.session?.changed();
      },
      onTimeframeChange: (tf) => {
        own.onTimeframeChange?.(tf);
        shared.onTimeframeChange?.(tf);
        if (this.sync.interval) this.relay(cell, (w) => void w.setTimeframe(tf));
        this.renderTabs();
        this.session?.changed();
      },
    });
    cell.el = el;
    cell.widget = widget;
    // Style overrides given to the grid since, for a chart it adds too.
    if (Object.keys(this.styleOverrides).length > 0) widget.getChart().applyOverrides(this.styleOverrides);
    // And the switches.
    if (Object.keys(this.featureSwitches).length > 0) widget.setFeatures(this.featureSwitches);
    // Dark or light as the others now are: a chart's own switch moved them since.
    if (this.mode && el.querySelector<HTMLElement>('.tcw-root')?.dataset.tcwTheme !== this.mode) widget.setThemeMode(this.mode === 'dark');
    this.wireCell(cell);
    el.addEventListener('pointerdown', () => this.setActive(this.cells.indexOf(cell)), true);
    el.addEventListener('pointerenter', () => { this.hovered = cell; });
    el.addEventListener('pointerleave', () => { if (this.hovered === cell) this.hovered = null; });
    this.options.onChartAdd?.(widget, index);
    return cell;
  }

  /** The chart's links to the others (its listeners go with it when the widget is destroyed). */
  private wireCell(cell: Cell): void {
    const chart = cell.widget.getChart();
    const others = () => this.cells.filter((c) => c !== cell);
    chart.on('crosshairMove', (e) => {
      const time = (e.payload as { bar?: { time: number } }).bar?.time;
      if (!this.sync.crosshair || time === undefined) return;
      for (const other of others()) other.widget.getChart().setCrosshairTime(time);
    });
    chart.on('crosshairLeave', () => {
      if (!this.sync.crosshair) return;
      for (const other of others()) other.widget.getChart().setCrosshairTime(null);
    });
    chart.on('visibleRangeChange', () => {
      // Only the chart being scrolled leads, so new bars on the others don't pull it back.
      if (!this.sync.time || this.relaying || (this.hovered ?? this.cells[this.active]) !== cell) return;
      // The times of the series drawn: a Renko chart's viewport counts bricks, not the bars under them.
      const times = chart.getVisibleTimeRange();
      if (!times) return;
      this.relay(cell, (w) => w.getChart().setVisibleRange(times.from, times.to));
    });
    for (const event of ['drawingCreate', 'drawingUpdate'] as const) {
      chart.on(event, () => {
        if (this.sync.drawings && !this.relaying) this.copyDrawingsSoon(cell);
      });
    }
    chart.on('drawingRemove', (e) => {
      if (this.sync.drawings && !this.relaying) this.copyDrawingsSoon(cell, e.payload?.id);
    });
    // A replay leads the others: they start at its time, follow its steps and end with it.
    chart.on('replayStep', (e) => {
      // A step that only carried this chart's replay over to new bars (its own
      // interval changed) moves no one: each chart carries its own over.
      if (!this.sync.replay || this.relaying || e.payload.cause === 'series') return;
      const { until } = e.payload;
      this.relay(cell, (w) => {
        const other = w.getChart();
        if (other.isReplayActive()) {
          other.replaySeekToTime(until);
          return;
        }
        const start = lastBarBefore(other.getData(), until);
        if (start >= 0) other.replayStart({ startIndex: start, paused: true });
      });
    });
    chart.on('replayState', (e) => {
      if (!this.sync.replay || this.relaying || e.payload.state !== 'stopped') return;
      this.relay(cell, (w) => {
        if (w.getChart().isReplayActive()) w.getChart().replayStop();
      });
    });
    chart.on('stateChange', () => this.session?.changed());
    // A chart's settings are in the grid's layout too.
    cell.widget.onSettingsChange(() => this.session?.changed());
    chart.on('themeChange', () => {
      if (!this.relaying) this.followTheme(cell);
    });
  }

  private destroyCell(cell: Cell): void {
    if (this.hovered === cell) this.hovered = null;
    if (this.drawingSource === cell) this.drawingSource = null;
    // What it says on its way out (its replay ending) is not for the others.
    this.quietly(() => cell.widget.destroy());
    cell.el.remove();
  }

  /** Pass a change from `source` on to the other charts, without it coming back. */
  private relay(source: Cell, apply: (widget: ChartWidget) => void): void {
    if (this.relaying) return;
    this.quietly(() => {
      for (const c of this.cells) if (c !== source) apply(c.widget);
    });
  }

  /** A chart that was put away comes back at `index`, as it was (on the synced symbol and interval). */
  private unpark(index: number, cell: Cell): void {
    const content = this.parked.get(index);
    if (!content) return;
    this.parked.delete(index);
    const lead = this.cells[this.active]?.widget;
    const restored: WidgetLayoutContent = {
      ...content,
      ...(lead && this.sync.symbol ? { symbol: lead.getSymbol() } : {}),
      ...(lead && this.sync.interval ? { timeframe: lead.getTimeframe() } : {}),
    };
    this.relayDepth++;
    cell.widget.restoreLayout(restored)
      .catch(() => cell.widget.toast(this.t('layouts.openFailed'), 'error'))
      .finally(() => {
        this.relayDepth--;
        this.mergeDrawingsSoon();
      });
  }

  /** Drawings move in bursts (a drag): copy them once a frame. */
  private copyDrawingsSoon(source: Cell, removed?: string): void {
    this.drawingSource = source;
    if (removed !== undefined) this.drawingsRemoved.add(removed);
    if (this.drawingFrame) return;
    this.drawingFrame = requestAnimationFrame(() => {
      this.drawingFrame = 0;
      const from = this.drawingSource;
      const removedIds = new Set(this.drawingsRemoved);
      this.drawingSource = null;
      this.drawingsRemoved.clear();
      // A restore under way sets every chart's drawings itself.
      if (!from || this.destroyed || this.relaying) return;
      // A chart joined a symbol in this very frame: the charts' drawings are put together first, or
      // this edit would be read against what they held before it came.
      if (this.mergeFrame) {
        cancelAnimationFrame(this.mergeFrame);
        this.mergeFrame = 0;
        this.mergeDrawings();
      }
      this.copyDrawings(from, removedIds);
    });
  }

  /**
   * `source`'s drawings onto the charts showing its symbol (copies: charts change drawings in place).
   * A drawing one of them holds that the sync never gave it (it drew it before it showed this symbol,
   * or read it from a layout kept for the symbol) is not `source`'s to remove: it stays, and goes to
   * the others, `source` too. One the sync gave it that `source` no longer has was removed there, as
   * is one `source` said it removed (`removed`), whoever drew it.
   */
  private copyDrawings(source: Cell, removed: ReadonlySet<string> = new Set()): void {
    const symbol = source.widget.getSymbol();
    const held = source.widget.getChart().getDrawings();
    // What was removed is gone from `source` already, unless the charts were just put together, or
    // another chart removed it in the frame `source` was edited in.
    const drawings = held.filter((d) => !removed.has(d.id));
    const has = new Set(drawings.map((d) => d.id));
    const others = this.cells.filter((c) => c !== source && c.widget.getSymbol() === symbol);
    // Alone on its symbol, the sync gives it nothing: what it holds is its own when another chart comes.
    if (others.length === 0) {
      this.syncedDrawings.delete(source);
      return;
    }
    const own = new Map<string, DrawingState>();
    for (const c of others) {
      const given = this.syncedDrawings.get(c);
      for (const d of c.widget.getChart().getDrawings()) if (!has.has(d.id) && !given?.has(d.id) && !removed.has(d.id)) own.set(d.id, d);
    }
    const all = [...drawings, ...own.values()];
    this.quietly(() => {
      for (const c of own.size > 0 || drawings.length < held.length ? [source, ...others] : others) c.widget.getChart().setDrawings(copyOf(all));
    });
    const ids = new Set(all.map((d) => d.id));
    for (const c of [source, ...others]) this.syncedDrawings.set(c, ids);
  }

  /**
   * A chart came to show a symbol others may show (its symbol changed, the grid added it or brought it
   * back): with drawings in sync their drawings are put together, once a frame. Without this the next
   * edit on one of them was copied over the others' as the whole set, and theirs were gone.
   */
  private mergeDrawingsSoon(): void {
    if (!this.sync.drawings || this.mergeFrame || this.destroyed) return;
    this.mergeFrame = requestAnimationFrame(() => {
      this.mergeFrame = 0;
      // A restore under way sets every chart's drawings itself, and asks again once it is done.
      if (this.destroyed || !this.sync.drawings || this.relaying) return;
      this.mergeDrawings();
    });
  }

  /** Drawings sync switched on: each symbol's charts get all their drawings put together (none lost). */
  private mergeDrawings(): void {
    const bySymbol = new Map<string, Cell[]>();
    for (const c of this.cells) bySymbol.set(c.widget.getSymbol(), [...(bySymbol.get(c.widget.getSymbol()) ?? []), c]);
    this.quietly(() => {
      for (const cells of bySymbol.values()) {
        if (cells.length < 2) continue;
        const merged = new Map<string, DrawingState>();
        for (const c of cells) for (const d of c.widget.getChart().getDrawings()) if (!merged.has(d.id)) merged.set(d.id, d);
        const all = [...merged.values()];
        for (const c of cells) c.widget.getChart().setDrawings(copyOf(all));
        const ids = new Set(merged.keys());
        for (const c of cells) this.syncedDrawings.set(c, ids);
      }
    });
  }

  /** Dark or light, as `source` (or the active chart) now is, for the bar and every chart. */
  private followTheme(source: Cell = this.cells[this.active]): void {
    const theme = source?.el.querySelector<HTMLElement>('.tcw-root')?.dataset.tcwTheme;
    if (!theme) return;
    this.root.dataset.tcwTheme = theme;
    this.mode = theme === 'light' ? 'light' : 'dark';
    this.quietly(() => {
      for (const c of this.cells) {
        // The mode alone: each chart keeps the theme its host gave it for that mode.
        if (c !== source && c.el.querySelector<HTMLElement>('.tcw-root')?.dataset.tcwTheme !== theme) c.widget.setThemeMode(theme === 'dark');
      }
    });
  }

  private markActive(): void {
    this.cells.forEach((c, i) => {
      c.el.classList.toggle('tcw-grid-cell-active', i === this.active && this.cells.length > 1);
      // The one a narrow grid shows.
      c.el.classList.toggle('tcw-grid-cell-current', i === this.active);
    });
    this.renderTabs();
    // Other charts may be here now: whether their pictures are switched on is asked again.
    this.pictureButton?.render();
  }

  /** A tab per chart, its symbol and interval: the active one pressed. */
  private renderTabs(): void {
    const tabs = this.tabsEl;
    if (!tabs) return;
    const want = this.cells.map((c) => `${tickerOf(c.widget.getSymbol())} · ${c.widget.getTimeframe()}`);
    while (tabs.children.length > want.length) tabs.lastElementChild?.remove();
    while (tabs.children.length < want.length) {
      const index = tabs.children.length;
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'tcw-btn tcw-grid-tab';
      tab.addEventListener('click', () => this.setActive(index));
      tabs.appendChild(tab);
    }
    want.forEach((label, i) => {
      const tab = tabs.children[i] as HTMLButtonElement;
      if (tab.textContent !== label) tab.textContent = label;
      const on = i === this.active;
      tab.classList.toggle('tcw-active', on);
      tab.setAttribute('aria-pressed', String(on));
    });
  }

  // --- Bar ---

  private buildBar(): HTMLElement {
    const bar = document.createElement('div');
    bar.className = 'tcw-grid-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', this.t('grid.bar'));

    this.tabsEl = document.createElement('div');
    this.tabsEl.className = 'tcw-grid-group tcw-grid-tabs';
    // Narrow, only a grid with tabs shows one chart at a time (one without could reach no other).
    this.root.classList.add('tcw-grid-has-tabs');
    this.tabsEl.setAttribute('role', 'group');
    this.tabsEl.setAttribute('aria-label', this.t('grid.charts'));

    const shapes = document.createElement('div');
    shapes.className = 'tcw-grid-group';
    shapes.setAttribute('role', 'group');
    shapes.setAttribute('aria-label', this.t('grid.layout'));
    const choices = this.options.layoutChoices?.filter(isGridLayout) ?? GRID_LAYOUTS;
    if (choices.length > 0) {
      this.layoutPicker = new GridLayoutPicker({
        host: this.root,
        t: this.t,
        choices,
        current: () => this.layout,
        onPick: (layout) => this.setLayout(layout),
      });
      shapes.appendChild(this.layoutPicker.button);
    }
    // The arrangement before the charts' tabs: narrow, nine tabs would push it off the bar's end.
    bar.appendChild(shapes);
    bar.appendChild(this.tabsEl);

    const sync = document.createElement('div');
    sync.className = 'tcw-grid-group';
    sync.setAttribute('role', 'group');
    sync.setAttribute('aria-label', this.t('grid.sync'));
    const syncLabel = document.createElement('span');
    syncLabel.className = 'tcw-grid-label';
    syncLabel.innerHTML = `${createIcon('link', 13)}<span>${esc(this.t('grid.sync'))}</span>`;
    sync.appendChild(syncLabel);
    for (const key of SYNC_KEYS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tcw-btn tcw-grid-sync';
      btn.textContent = this.t(`grid.sync.${key}` as MessageKey);
      btn.title = this.t(`grid.sync.${key}.hint` as MessageKey);
      btn.addEventListener('click', () => this.setSync({ [key]: !this.sync[key] }));
      this.syncButtons.set(key, btn);
      sync.appendChild(btn);
    }

    const spacer = document.createElement('span');
    spacer.className = 'tcw-toolbar-spacer';
    bar.append(this.sep(), sync, spacer);

    if (this.options.picture !== false) {
      this.pictureButton = new GridPictureButton({
        root: this.root,
        t: this.t,
        symbols: () => [...new Set(this.picturedCells().map((c) => c.widget.getSymbol()))],
        // The picture shows every chart: it needs every chart's leave.
        isOn: (feature) => this.cells.length > 0 && this.cells.every((c) => c.widget.isFeatureOn(feature)),
        screenshot: (filename) => this.screenshot(filename),
        copyScreenshot: () => this.copyScreenshot(),
        print: (options) => this.print(options),
        toPdf: (options) => this.toPdf(options),
        toast: (message, kind) => this.toast(message, kind),
      });
      bar.appendChild(this.pictureButton.button);
    }
    if (this.options.layouts !== false) {
      this.layoutsButton = document.createElement('button');
      this.layoutsButton.type = 'button';
      this.layoutsButton.className = 'tcw-dropdown-trigger tcw-layouts-btn';
      this.layoutsButton.setAttribute('aria-haspopup', 'menu');
      this.layoutsButton.addEventListener('click', () => {
        if (this.layoutsButton) void this.layoutsUI?.openMenu(this.layoutsButton);
      });
      bar.appendChild(this.layoutsButton);
    }
    this.renderBar();
    return bar;
  }

  /**
   * The charts a picture shows: those with room on the page (a narrow grid
   * shows one; all of them where the page is not laid out), less a chart
   * that gives no picture (`features.screenshot` off on the chart itself).
   */
  private picturedCells(): Cell[] {
    const shown = this.cells.filter((c) => {
      const box = c.el.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    });
    return (shown.length > 0 ? shown : this.cells).filter((c) => c.widget.getChart().getFeatures().screenshot);
  }

  private sep(): HTMLSpanElement {
    const s = document.createElement('span');
    s.className = 'tcw-toolbar-sep';
    return s;
  }

  private renderBar(): void {
    this.layoutPicker?.render();
    for (const [key, btn] of this.syncButtons) {
      btn.classList.toggle('tcw-active', this.sync[key]);
      btn.setAttribute('aria-pressed', String(this.sync[key]));
    }
    this.renderLayoutsButton();
  }

  private renderLayoutsButton(): void {
    const btn = this.layoutsButton;
    if (!btn) return;
    const name = this.session?.current()?.name ?? this.t('layouts.unnamed');
    const dirty = this.session?.isDirty() ?? false;
    const label = `${this.t('toolbar.layouts')}: ${name}${dirty ? ` (${this.t('layouts.unsavedChanges')})` : ''}`;
    btn.innerHTML = `${createIcon('save', 14)}<span class="tcw-layouts-label">${esc(name)}</span>`
      + (dirty ? '<span class="tcw-layouts-dirty" aria-hidden="true"></span>' : '')
      + createIcon('chevronDown', 12);
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }

  // --- Layouts ---

  private setupLayouts(cfg: WidgetLayoutsOptions): void {
    const session = new LayoutSession(cfg.storage ?? localStorageLayouts('tcw:grid-layouts:'), {
      capture: () => {
        const lead = this.cells[this.active].widget;
        return { content: this.getLayoutContent(), symbol: lead.getSymbol(), timeframe: lead.getTimeframe() };
      },
      apply: async (layout: SavedLayout) => {
        if (!(await this.applyLayoutContent(layout.content))) throw new Error('Not a grid layout');
      },
    }, {
      autoSave: cfg.autoSave,
      debounceMs: cfg.debounceMs,
      kind: 'grid',
      onChange: () => this.renderLayoutsButton(),
      onError: () => this.toast(this.t('layouts.saveFailed'), 'error'),
    });
    this.session = session;
    this.layoutsUI = new WidgetLayoutsUI(session, {
      root: this.root,
      t: this.t,
      toast: (message, kind) => this.toast(message, kind),
      formatTime: (ms) => {
        const { date, time } = utcToWallTime(ms, null);
        return `${date} ${time}`;
      },
    });
    this.renderLayoutsButton();
    if (cfg.openLast) {
      void session.list().then(([last]) => (last && !this.destroyed ? this.layoutsUI?.open(last.id) : undefined), () => undefined);
    }
  }

  private toast(message: string, kind: 'info' | 'error' = 'info'): void {
    this.cells[this.active]?.widget.toast(message, kind);
  }
}

/** The last bar of `data` that opened before `time`; -1 for none. */
function lastBarBefore(data: readonly { time: number }[], time: number): number {
  let at = -1;
  for (let i = 0; i < data.length && data[i].time < time; i++) at = i;
  return at;
}
