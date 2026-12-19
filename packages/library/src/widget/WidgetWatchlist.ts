import type { WatchlistList } from './WatchlistStore.js';
import { fill } from './i18n.js';
import { createIcon } from './icons.js';
import { logoSrc } from './symbolCatalog.js';
import type { SymbolInfo } from '@tradecanvas/commons';
import { MAX_PRICE_DECIMALS, smallValueDecimals } from '@tradecanvas/commons';
import { fixedText, numberText } from './numberText.js';

/**
 * Watchlist sidebar: the shown list's symbols, a line each: the ticker (its
 * venue left to the tooltip), last price, the move and the % change, under
 * the columns' names; a mini sparkline when asked for. A menu switches, creates, renames and deletes lists;
 * rows are added, removed and reordered (drag, or Alt+↑/↓). It only renders
 * and reports: the widget keeps the lists (see WatchlistStore).
 *
 * The widget tracks the chart's symbol from the live stream, and fills the
 * other rows from a quote source or what the host pushes (`setEntry`).
 */
export interface WatchlistEntry {
  symbol: string;
  lastPrice?: number;
  /** The price the move and its % are read against: the close before the day, or 24 h ago. */
  refPrice?: number;
  /** Recent close samples for the sparkline — last point is the live price. */
  sparkline?: number[];
}

export interface WatchlistCallbacks {
  onSelect: (symbol: string) => void;
  /** "+": add a symbol to the shown list (the widget opens its symbol search). */
  onAdd?: () => void;
  onRemove?: (symbol: string) => void;
  /** Move a symbol to `index` in the shown list. */
  onMove?: (symbol: string, index: number) => void;
  onPickList?: (id: string) => void;
  onCreateList?: (name: string) => void;
  onRenameList?: (id: string, name: string) => void;
  onDeleteList?: (id: string) => void;
  /** A close button in its header, for the dock it sits in. */
  onClose?: () => void;
}

export interface WatchlistLabels {
  title: string;
  lists: string;
  newList: string;
  rename: string;
  deleteList: string;
  /** `{name}`: the list's name. */
  confirmDelete: string;
  add: string;
  /** `{symbol}`. */
  remove: string;
  empty: string;
  listName: string;
  /** The close button's name. */
  close?: string;
  /** The names over the columns; without them the list has no head row. */
  columns?: { symbol: string; price: string; move: string; change: string };
  /** The name of the change column's sort button; with it, the column's name sorts the rows. */
  sortChange?: string;
  /** What the sort button says of rows sorted most first, and least first. */
  sortHighFirst?: string;
  sortLowFirst?: string;
}

/** How the rows are sorted by their change: most first, least first, or in the list's own order. */
type ChangeSort = 'desc' | 'asc' | null;

interface RowRef {
  row: HTMLDivElement;
  priceEl: HTMLSpanElement;
  /** The move from the reference price, in price. */
  moveEl: HTMLSpanElement | null;
  /** The same move, in percent. */
  changeEl: HTMLSpanElement;
  sparkCanvas: HTMLCanvasElement | null;
}

/** The cells of a row, and of the head over them. */
type WatchlistCell = 'symbol' | 'spark' | 'price' | 'move' | 'change' | 'remove';

export interface WatchlistViewOptions {
  /** A small chart of recent prices in each row. Default `false`: the row's figures only. */
  sparkline?: boolean;
  /** What the widget knows of a symbol: a row shows its `logo` before the ticker, when it has one. */
  infoOf?: (symbol: string) => SymbolInfo | undefined;
}

export class WidgetWatchlist {
  private el: HTMLDivElement;
  private headerEl: HTMLDivElement;
  private nameBtn: HTMLButtonElement;
  private menuEl: HTMLDivElement;
  private listEl: HTMLDivElement;
  private headEl: HTMLDivElement | null;
  private rowMap = new Map<string, RowRef>();
  private entries = new Map<string, WatchlistEntry>();
  /** The rows whose sparkline is drawn in the frame asked for. */
  private readonly sparksDue = new Set<string>();
  /** The frame asked for, or 0 while none is. */
  private sparkFrame = 0;
  private lists: WatchlistList[] = [];
  private activeList = '';
  private active: string | null = null;
  private locale: string | undefined;
  private dragging: string | null = null;
  private sortBy: ChangeSort = null;
  private sortButton: HTMLButtonElement | null = null;
  private sortFrame = 0;
  private sortTimer: ReturnType<typeof setTimeout> | 0 = 0;
  /** When the rows last moved: a fast feed moves them no more often than `RESORT_GAP_MS`. */
  private lastResort = Number.NEGATIVE_INFINITY;
  /**
   * Each row's name, watched for its width (the browser tells it once a frame, after layout): a quote
   * that has no room goes from every row of its quote.
   */
  private readonly nameObserver: ResizeObserver | null =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.fitQuotes());
  /** A press on the list held: the rows wait to move until it is let go, so the row pressed is the one picked. */
  private pressHeld = false;
  private readonly onPressEnd = () => {
    if (!this.pressHeld) return;
    this.pressHeld = false;
    this.resortSoon();
  };
  /**
   * The decimals each symbol's prices have come in, the most so far: a symbol with none of its own
   * reads as its feed writes it (60.21, 0.613), and keeps them when a price ends in a 0.
   */
  private readonly seenDecimals = new Map<string, number>();
  /** The widest each figure's column has been, in characters: a column grows as prices tick, never shrinks back and forth. */
  private readonly widest = new Map<WatchlistCell, number>();
  /**
   * A press anywhere but the menu and the button that opens it closes it: the list's + beside it
   * too, or the dialog it opens is drawn over a menu left open.
   */
  private readonly onOutside = (e: Event) => {
    const target = e.target as Node;
    if (!this.menuEl.contains(target) && !this.nameBtn.contains(target)) this.closeMenu();
  };
  /**
   * Escape closes the menu. With the keyboard in the watchlist (or nowhere) the key is the menu's:
   * it goes no further, and the keyboard goes back to the menu's button. Elsewhere (a dialog opened
   * by its keys, a field of the page) the key goes on to what it was meant for.
   */
  private readonly onMenuKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.isComposing) return;
    const focus = document.activeElement;
    const ours = !focus || focus === document.body || this.el.contains(focus);
    this.closeMenu();
    if (!ours) return;
    e.preventDefault();
    e.stopPropagation();
    this.nameBtn.focus({ preventScroll: true });
  };

  constructor(
    host: HTMLElement,
    private readonly callbacks: WatchlistCallbacks,
    private readonly labels: WatchlistLabels,
    private readonly options: WatchlistViewOptions = {},
  ) {
    this.el = document.createElement('div');
    this.el.className = 'tcw-watchlist';
    this.el.setAttribute('aria-label', labels.title);

    this.headerEl = document.createElement('div');
    this.headerEl.className = 'tcw-watchlist-header';

    this.nameBtn = document.createElement('button');
    this.nameBtn.type = 'button';
    this.nameBtn.className = 'tcw-watchlist-name';
    this.nameBtn.setAttribute('aria-haspopup', 'menu');
    this.nameBtn.setAttribute('aria-expanded', 'false');
    this.nameBtn.title = labels.lists;
    this.nameBtn.addEventListener('click', () => (this.menuEl.hidden ? this.openMenu() : this.closeMenu()));

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'tcw-watchlist-add';
    addBtn.innerHTML = createIcon('plus', 14);
    addBtn.title = labels.add;
    addBtn.setAttribute('aria-label', labels.add);
    addBtn.hidden = !callbacks.onAdd;
    addBtn.addEventListener('click', () => callbacks.onAdd?.());

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'tcw-watchlist-close';
    closeBtn.setAttribute('aria-label', labels.close ?? labels.title);
    closeBtn.innerHTML = createIcon('x', 14);
    closeBtn.hidden = !callbacks.onClose;
    closeBtn.addEventListener('click', () => callbacks.onClose?.());

    this.menuEl = document.createElement('div');
    this.menuEl.className = 'tcw-dropdown tcw-watchlist-menu';
    this.menuEl.setAttribute('role', 'menu');
    this.menuEl.hidden = true;

    this.headerEl.append(this.nameBtn, addBtn, closeBtn, this.menuEl);
    this.el.appendChild(this.headerEl);

    this.listEl = document.createElement('div');
    this.listEl.className = 'tcw-watchlist-list';
    this.listEl.setAttribute('role', 'list');
    // One grid for the head and every row: between a gutter at each edge, the name, three
    // figures (the price, the move and the change; with a sparkline, the chart, the price and
    // the change), and the remove button's room.
    const columns = [
      'var(--tcw-watchlist-gutter)', 'minmax(0, 1fr)', 'auto', 'auto', 'auto',
      ...(callbacks.onRemove ? ['var(--tcw-watchlist-remove)'] : []), 'var(--tcw-watchlist-gutter)',
    ];
    this.listEl.style.setProperty('--tcw-watchlist-columns', columns.join(' '));
    this.listEl.addEventListener('pointerdown', () => {
      this.pressHeld = true;
    });
    // Let go anywhere, even off the list.
    document.addEventListener('pointerup', this.onPressEnd, true);
    document.addEventListener('pointercancel', this.onPressEnd, true);
    this.el.appendChild(this.listEl);
    this.headEl = this.makeHead();

    host.appendChild(this.el);
  }

  /** The panel, for the dock to hold. */
  get element(): HTMLElement {
    return this.el;
  }

  /** The lists, and which one shows. Rows are diffed so prices stay. */
  setLists(lists: WatchlistList[], activeId: string): void {
    this.lists = lists.map((l) => ({ ...l, symbols: [...l.symbols] }));
    const activeList = lists.some((l) => l.id === activeId) ? activeId : lists[0]?.id ?? '';
    // Another list's figures: its columns are as wide as its own.
    const switched = activeList !== this.activeList;
    if (switched) this.forgetWidths();
    this.activeList = activeList;
    const shown = this.shownList();
    this.nameBtn.textContent = shown?.name ?? this.labels.title;
    this.renderRows(shown?.symbols ?? []);
    // The rows both lists hold are not made again: their figures are measured again for these columns.
    if (switched) this.redraw();
    if (!this.menuEl.hidden) this.renderMenu();
  }

  /** The rows in the order shown: the list's own, or by their change when sorted, those with none last. */
  private shownOrder(): string[] {
    const symbols = this.shownList()?.symbols ?? [];
    if (!this.sortBy) return symbols;
    const way = this.sortBy === 'desc' ? -1 : 1;
    const known = symbols.filter((s) => this.changeOf(s) !== undefined);
    // A stable sort: rows of the same change keep the list's order.
    known.sort((a, b) => way * (this.changeOf(a)! - this.changeOf(b)!));
    return [...known, ...symbols.filter((s) => this.changeOf(s) === undefined)];
  }

  /** A row's change from its reference price, in percent; undefined until it has both. */
  private changeOf(symbol: string): number | undefined {
    const e = this.entries.get(symbol);
    if (e?.lastPrice === undefined || e.refPrice === undefined || e.refPrice === 0) return undefined;
    const change = ((e.lastPrice - e.refPrice) / e.refPrice) * 100;
    // A price that is not a number has no change to sort by: compared, it would leave the order to chance.
    return Number.isFinite(change) ? change : undefined;
  }

  /** Most first, least first, then the list's order again. */
  private cycleSort(): void {
    this.sortBy = this.sortBy === null ? 'desc' : this.sortBy === 'desc' ? 'asc' : null;
    this.markSort();
    this.renderRows(this.shownList()?.symbols ?? []);
  }

  private markSort(): void {
    const button = this.sortButton;
    if (!button) return;
    button.setAttribute('aria-pressed', String(this.sortBy !== null));
    button.dataset.sort = this.sortBy ?? '';
    // The column's name first, as it shows, then what pressing it does or how the rows are sorted.
    const way = this.sortBy === 'desc' ? this.labels.sortHighFirst : this.sortBy === 'asc' ? this.labels.sortLowFirst : undefined;
    const label = `${this.labels.columns?.change ?? ''}, ${way ?? this.labels.sortChange ?? ''}`;
    button.setAttribute('aria-label', label);
    button.title = label;
    const icon = button.querySelector('.tcw-watchlist-sort-icon');
    if (icon) icon.innerHTML = this.sortBy ? createIcon(this.sortBy === 'desc' ? 'arrowDown' : 'arrowUp', SORT_ICON_PX) : '';
  }

  /** Sorted, a tick may change the order: the rows move once a frame, however many prices come in it. */
  private resortSoon(): void {
    if (!this.sortBy || this.sortFrame || this.sortTimer || this.pressHeld) return;
    const wait = this.lastResort + RESORT_GAP_MS - Date.now();
    if (wait > 0) {
      this.sortTimer = setTimeout(() => {
        this.sortTimer = 0;
        this.resortSoon();
      }, wait);
      return;
    }
    const resort = () => {
      this.sortFrame = 0;
      const order = this.shownOrder();
      const now = this.listEl.querySelectorAll<HTMLElement>(':scope > .tcw-watchlist-row');
      if (!order.some((sym, i) => now[i]?.dataset.symbol !== sym)) return;
      this.lastResort = Date.now();
      this.renderRows(this.shownList()?.symbols ?? []);
    };
    if (typeof requestAnimationFrame !== 'function') return resort();
    this.sortFrame = requestAnimationFrame(resort);
  }

  /**
   * A quote that has no room on a row (wrapped under its base) goes from every row of that quote:
   * "NEAR" among "AVAX/USDT" and "BCH/USDT" read as a row unlike the rest. Read with all shown,
   * then those of the quotes cut left to the eye only, still read out.
   */
  private fitQuotes(): void {
    const quotes = [...this.listEl.querySelectorAll<HTMLElement>('.tcw-watchlist-quote')];
    for (const quote of quotes) quote.classList.remove('tcw-watchlist-quote-off');
    const cut = new Set<string>();
    for (const quote of quotes) {
      const base = quote.previousElementSibling;
      if (base && quote.getBoundingClientRect().top > base.getBoundingClientRect().top + 1) cut.add(quote.textContent ?? '');
    }
    if (cut.size === 0) return;
    for (const quote of quotes) quote.classList.toggle('tcw-watchlist-quote-off', cut.has(quote.textContent ?? ''));
  }

  /** Draw every row again (its sparkline at its size, once the list shows). */
  redraw(): void {
    for (const symbol of this.rowMap.keys()) this.renderRow(symbol);
  }

  /** Set the BCP 47 locale used for price/percent formatting. */
  setLocale(locale: string | undefined): void {
    this.locale = locale;
    for (const symbol of this.rowMap.keys()) this.renderRow(symbol);
  }

  /** The chart's symbol, marked in the list. */
  setActive(symbol: string): void {
    this.active = symbol;
    for (const [sym, ref] of this.rowMap) {
      const on = sym === symbol;
      ref.row.classList.toggle('tcw-watchlist-active', on);
      if (on) ref.row.setAttribute('aria-current', 'true');
      else ref.row.removeAttribute('aria-current');
    }
  }

  /** A row's price, move and sparkline. Kept for symbols not shown yet. */
  setEntry(symbol: string, patch: Partial<WatchlistEntry>): void {
    const prev = this.entries.get(symbol) ?? { symbol };
    this.entries.set(symbol, { ...prev, ...patch, symbol });
    this.renderRow(symbol);
    this.resortSoon();
  }

  destroy(): void {
    if (this.sparkFrame) cancelAnimationFrame(this.sparkFrame);
    if (this.sortFrame) cancelAnimationFrame(this.sortFrame);
    this.sortFrame = 0;
    if (this.sortTimer) clearTimeout(this.sortTimer);
    this.sortTimer = 0;
    this.nameObserver?.disconnect();
    document.removeEventListener('pointerup', this.onPressEnd, true);
    document.removeEventListener('pointercancel', this.onPressEnd, true);
    this.seenDecimals.clear();
    this.sparkFrame = 0;
    this.sparksDue.clear();
    this.closeMenu();
    this.el.remove();
    this.rowMap.clear();
    this.entries.clear();
  }

  /**
   * The decimals a price of 1 or more is written with when its symbol has none of its own: as many
   * as its prices have come in with, the most seen, 2 at the least (60.21 and 50.00, where the
   * size's rule wrote 60.2100). Undefined for a price under 1, which keeps four figures, and for
   * one that carries more than a price would (a value worked out, 0.1 + 0.2): read by its size.
   */
  private feedDecimals(symbol: string, price: number | undefined): number | undefined {
    if (price === undefined || !Number.isFinite(price) || Math.abs(price) < 1) return undefined;
    const now = decimalsOf(price);
    if (now === null) return undefined;
    const most = Math.max(this.seenDecimals.get(symbol) ?? FEED_MIN_DECIMALS, now);
    this.seenDecimals.set(symbol, most);
    return most;
  }

  /** Hold a figure's column at least as wide as `text`, the widest it has been. */
  private fit(cell: WatchlistCell, text: string): void {
    const chars = [...text].length;
    if (chars <= (this.widest.get(cell) ?? 0)) return;
    this.widest.set(cell, chars);
    this.listEl.style.setProperty(`--tcw-watchlist-min-${cell}`, `${chars}ch`);
  }

  private forgetWidths(): void {
    for (const cell of this.widest.keys()) this.listEl.style.removeProperty(`--tcw-watchlist-min-${cell}`);
    this.widest.clear();
  }

  private shownList(): WatchlistList | undefined {
    return this.lists.find((l) => l.id === this.activeList);
  }

  // --- Rows ---

  private renderRows(symbols: string[]): void {
    const focused = document.activeElement instanceof HTMLElement && this.listEl.contains(document.activeElement) ? document.activeElement : null;
    for (const sym of [...this.rowMap.keys()]) {
      if (!symbols.includes(sym)) {
        const gone = this.rowMap.get(sym)!.row;
        const name = gone.querySelector('.tcw-watchlist-symbol');
        if (name) this.nameObserver?.unobserve(name);
        gone.remove();
        this.rowMap.delete(sym);
        this.seenDecimals.delete(sym);
      }
    }
    for (const sym of symbols) if (!this.rowMap.has(sym)) this.makeRow(sym);
    // In list order, under the head when there are rows to head; nodes already in place stay.
    const rows = (this.sortBy ? this.shownOrder() : symbols).map((sym) => this.rowMap.get(sym)!.row);
    // Sorted, a row has no place of its own to be dragged to.
    for (const row of rows) row.draggable = !!this.callbacks.onMove && !this.sortBy;
    // With a logo in the list, the rows without one keep its room, so the tickers line up.
    this.listEl.classList.toggle('tcw-watchlist-logos', rows.some((row) => row.querySelector('.tcw-watchlist-symbol-logo')));
    this.listEl.replaceChildren(...(this.headEl && rows.length ? [this.headEl] : []), ...rows);
    if (symbols.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'tcw-watchlist-empty';
      empty.textContent = this.labels.empty;
      this.listEl.appendChild(empty);
    }
    if (this.active) this.setActive(this.active);
    // The rows as they now are: at most a few times a second, sorted, and on a list's change.
    this.fitQuotes();
    // Put back, a row or the sort button keeps the keyboard: taken out and put back, it had lost it.
    if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
  }

  /**
   * A cell's column, set rather than left to the grid's flow: a narrow panel
   * hides the move, and the cells after it would slide into its track, the
   * remove button into the change's.
   */
  private place(el: HTMLElement, cell: WatchlistCell): void {
    const cells: WatchlistCell[] = [
      'symbol', ...(this.options.sparkline ? ['spark', 'price'] as const : ['price', 'move'] as const), 'change',
      ...(this.callbacks.onRemove ? ['remove'] as const : []),
    ];
    // After the leading gutter, the first column.
    el.style.gridColumnStart = String(cells.indexOf(cell) + 2);
  }

  /** The change column's name as a button: it sorts the rows by their change, most first, then least, then not. */
  private makeSortButton(text: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tcw-watchlist-column-change tcw-watchlist-sort';
    const icon = document.createElement('span');
    icon.className = 'tcw-watchlist-sort-icon';
    icon.setAttribute('aria-hidden', 'true');
    button.append(icon, text);
    button.addEventListener('click', () => this.cycleSort());
    this.place(button, 'change');
    this.sortButton = button;
    this.markSort();
    return button;
  }

  /** The names over the columns, when the labels give them: a row of the list's grid, read by eye only. */
  private makeHead(): HTMLDivElement | null {
    const names = this.labels.columns;
    if (!names) return null;
    const head = document.createElement('div');
    head.className = 'tcw-watchlist-columns';
    // Each row reads its figures out itself; the names are for the eye, the sort button for all.
    const cell = (text: string, name: WatchlistCell) => {
      const el = document.createElement('span');
      el.className = `tcw-watchlist-column-${name}`;
      el.textContent = text;
      el.setAttribute('aria-hidden', 'true');
      this.place(el, name);
      head.appendChild(el);
      return el;
    };
    cell(names.symbol, 'symbol');
    if (this.options.sparkline) cell('', 'spark');
    cell(names.price, 'price');
    if (!this.options.sparkline) cell(names.move, 'move');
    const change = cell(names.change, 'change');
    if (this.labels.sortChange) change.replaceWith(this.makeSortButton(names.change));
    // A row of the list as the symbols' rows are, holding the sort button: a list holds only its items.
    head.setAttribute('role', 'listitem');
    if (this.callbacks.onRemove) cell('', 'remove');
    return head;
  }

  private makeRow(symbol: string): void {
    const row = document.createElement('div');
    row.className = 'tcw-watchlist-row';
    row.setAttribute('role', 'listitem');
    row.dataset.symbol = symbol;
    row.tabIndex = 0;
    row.draggable = !!this.callbacks.onMove;

    const label = document.createElement('div');
    label.className = 'tcw-watchlist-symbol';
    // The base, then its quote ("/USDT") in a span of its own: where the name has no room for both,
    // the quote goes whole and the base stays, where "DOGE/US…" read as neither.
    const [base, quote] = symbolParts(symbol);
    const nameEl = document.createElement('span');
    nameEl.className = 'tcw-watchlist-ticker';
    const baseEl = document.createElement('span');
    baseEl.className = 'tcw-watchlist-base';
    baseEl.textContent = base;
    nameEl.appendChild(baseEl);
    if (quote) {
      const quoteEl = document.createElement('span');
      quoteEl.className = 'tcw-watchlist-quote';
      quoteEl.textContent = quote;
      nameEl.appendChild(quoteEl);
    }
    label.appendChild(nameEl);
    // The venue the name leaves out ('HYPERLIQUID:xyz:'), on hover.
    if (symbol.includes(':')) label.title = symbol;
    // A logo only where the symbol has one: a row of initials would only repeat the tickers.
    const logo = rowLogo(this.options.infoOf?.(symbol));
    if (logo) {
      label.prepend(logo);
      label.classList.add('tcw-watchlist-symbol-logo');
    }
    this.place(label, 'symbol');
    this.nameObserver?.observe(label);
    row.appendChild(label);

    let sparkCanvas: HTMLCanvasElement | null = null;
    if (this.options.sparkline) {
      sparkCanvas = document.createElement('canvas');
      sparkCanvas.className = 'tcw-watchlist-spark';
      sparkCanvas.width = SPARK_WIDTH;
      sparkCanvas.height = SPARK_HEIGHT;
      this.place(sparkCanvas, 'spark');
      row.appendChild(sparkCanvas);
    }

    // The figures, each a cell of the list's grid, so a column lines up from row to row.
    const figure = (name: WatchlistCell, text = '') => {
      const el = document.createElement('span');
      el.className = `tcw-watchlist-${name}`;
      el.textContent = text;
      this.place(el, name);
      row.appendChild(el);
      return el;
    };
    const priceEl = figure('price', '—');
    // With a sparkline the move gives its column to the chart: a narrow panel holds four figures, not five.
    const moveEl = this.options.sparkline ? null : figure('move');
    const changeEl = figure('change');

    if (this.callbacks.onRemove) {
      row.classList.add('tcw-watchlist-removable');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'tcw-watchlist-remove';
      remove.innerHTML = createIcon('x', 12);
      remove.tabIndex = -1;
      const text = fill(this.labels.remove, { symbol });
      remove.title = text;
      remove.setAttribute('aria-label', text);
      remove.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onRemove?.(symbol);
      });
      this.place(remove, 'remove');
      row.appendChild(remove);
    }

    row.addEventListener('click', () => this.callbacks.onSelect(symbol));
    row.addEventListener('keydown', (e) => this.onRowKey(e, symbol));
    row.addEventListener('dragstart', (e) => {
      this.dragging = symbol;
      e.dataTransfer?.setData('text/plain', symbol);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      row.classList.add('tcw-watchlist-dragging');
    });
    row.addEventListener('dragend', () => {
      this.dragging = null;
      row.classList.remove('tcw-watchlist-dragging');
    });
    row.addEventListener('dragover', (e) => {
      if (this.dragging && this.dragging !== symbol) e.preventDefault();
    });
    row.addEventListener('drop', (e) => {
      e.preventDefault();
      const from = this.dragging;
      this.dragging = null;
      if (!from || from === symbol) return;
      const order = this.shownList()?.symbols ?? [];
      this.callbacks.onMove?.(from, order.indexOf(symbol));
    });

    this.rowMap.set(symbol, { row, priceEl, moveEl, changeEl, sparkCanvas });
    this.renderRow(symbol);
  }

  private onRowKey(e: KeyboardEvent, symbol: string): void {
    // The arrows go through the rows as they are shown; sorted, Alt with them moves nothing.
    const order = this.shownOrder();
    const index = order.indexOf(symbol);
    // Keys handled here stay here (Delete would also remove a selected drawing).
    if (['Enter', ' ', 'Delete', 'Backspace', 'ArrowDown', 'ArrowUp'].includes(e.key)) e.stopPropagation();
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.callbacks.onSelect(symbol);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.callbacks.onRemove) {
      e.preventDefault();
      const next = order[index + 1] ?? order[index - 1];
      this.callbacks.onRemove(symbol);
      if (next) this.rowMap.get(next)?.row.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const to = index + (e.key === 'ArrowDown' ? 1 : -1);
      if (to < 0 || to >= order.length) return;
      if (e.altKey) {
        if (this.sortBy) return;
        this.callbacks.onMove?.(symbol, to);
        this.rowMap.get(symbol)?.row.focus();
      } else {
        this.rowMap.get(order[to])?.row.focus();
      }
    }
  }

  private renderRow(symbol: string): void {
    const ref = this.rowMap.get(symbol);
    const entry = this.entries.get(symbol);
    if (!ref || !entry) return;

    // The symbol's own decimals when it has them, as the chart's axis writes it: a stock in dong reads 49,550, not 49,550.00.
    // Else as many as its prices have come in with.
    const own = this.options.infoOf?.(symbol)?.pricePrecision;
    const decimals = own !== undefined && Number.isInteger(own) && own >= 0 ? Math.min(own, MAX_PRICE_DECIMALS) : this.feedDecimals(symbol, entry.lastPrice);
    if (entry.lastPrice !== undefined) {
      ref.priceEl.textContent = formatPrice(entry.lastPrice, this.locale, decimals);
      this.fit('price', ref.priceEl.textContent);
    }

    if (entry.lastPrice !== undefined && entry.refPrice !== undefined && entry.refPrice !== 0) {
      const diff = entry.lastPrice - entry.refPrice;
      const pct = (diff / entry.refPrice) * 100;
      // No move is neither up nor down: no sign and the text's own colour, where +0.00% in green read as a gain.
      const sign = diff > 0 ? '+' : diff < 0 ? '-' : '';
      const tone = diff > 0 ? ' tcw-up' : diff < 0 ? ' tcw-down' : '';
      const pctText = fixedText(Math.abs(pct), this.locale, PERCENT_DECIMALS);
      if (ref.moveEl) {
        ref.moveEl.textContent = `${sign}${formatMove(Math.abs(diff), entry.lastPrice, this.locale, decimals)}`;
        ref.moveEl.className = `tcw-watchlist-move${tone}`;
        this.fit('move', ref.moveEl.textContent);
      }
      ref.changeEl.textContent = `${sign}${pctText}%`;
      this.fit('change', ref.changeEl.textContent);
      ref.changeEl.className = `tcw-watchlist-change${tone}`;
    } else {
      if (ref.moveEl) ref.moveEl.textContent = '';
      ref.changeEl.textContent = '';
    }

    if (ref.sparkCanvas && entry.sparkline && entry.sparkline.length >= 2) this.drawSparkSoon(symbol);
  }

  /**
   * A row's sparkline is drawn in the next frame, once, with what the row holds then. Drawn on the
   * tick, it read its canvas's size right after the row's figures were written, and the browser laid
   * the widget out again for every tick: near a millisecond each, with a hundred rows. So a sparkline
   * is a frame behind its row's figures, which are written on the tick.
   */
  private drawSparkSoon(symbol: string): void {
    this.sparksDue.add(symbol);
    // No frames to ask for (a window that is not a browser's): drawn on the tick, as it was.
    if (typeof requestAnimationFrame !== 'function') {
      this.drawSparks();
      return;
    }
    if (this.sparkFrame) return;
    this.sparkFrame = requestAnimationFrame(() => {
      this.sparkFrame = 0;
      this.drawSparks();
    });
  }

  private drawSparks(): void {
    const dpr = window.devicePixelRatio || 1;
    // Every size is read before a canvas is drawn on: one given a new size would have the next read lay out again.
    const due: { canvas: HTMLCanvasElement; samples: number[]; ref: number; width: number; height: number }[] = [];
    for (const symbol of this.sparksDue) {
      const canvas = this.rowMap.get(symbol)?.sparkCanvas;
      const entry = this.entries.get(symbol);
      // Taken away, or given no prices, since it was asked for.
      if (!canvas || !entry?.sparkline || entry.sparkline.length < 2) continue;
      due.push({
        canvas,
        samples: entry.sparkline,
        ref: entry.refPrice ?? entry.sparkline[0],
        // Whole device pixels: at a ratio of 1.5 a width that is not whole never equalled the canvas's own, and it was made again every time.
        width: Math.round((canvas.clientWidth || SPARK_WIDTH) * dpr),
        height: Math.round((canvas.clientHeight || SPARK_HEIGHT) * dpr),
      });
    }
    this.sparksDue.clear();
    for (const one of due) drawSparkline(one.canvas, one.samples, one.ref, one.width, one.height, dpr);
  }

  // --- The lists menu ---

  private openMenu(): void {
    this.renderMenu();
    this.menuEl.hidden = false;
    this.nameBtn.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', this.onOutside, true);
    document.addEventListener('keydown', this.onMenuKey, true);
  }

  private closeMenu(): void {
    this.menuEl.hidden = true;
    this.nameBtn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', this.onOutside, true);
    document.removeEventListener('keydown', this.onMenuKey, true);
  }

  private renderMenu(): void {
    const item = (text: string, onClick: () => void): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tcw-dropdown-item';
      btn.setAttribute('role', 'menuitem');
      btn.textContent = text;
      btn.addEventListener('click', onClick);
      return btn;
    };
    const items: HTMLElement[] = this.lists.map((list) => {
      const btn = item('', () => {
        this.closeMenu();
        this.callbacks.onPickList?.(list.id);
      });
      btn.dataset.list = list.id;
      btn.classList.toggle('tcw-active', list.id === this.activeList);
      const name = document.createElement('span');
      name.textContent = list.name;
      const count = document.createElement('span');
      count.className = 'tcw-watchlist-count';
      count.textContent = String(list.symbols.length);
      btn.append(name, count);
      return btn;
    });
    const sep = document.createElement('div');
    sep.className = 'tcw-dropdown-divider';
    items.push(sep);
    if (this.callbacks.onCreateList) {
      const create = item(this.labels.newList, () => this.editName('', (name) => this.callbacks.onCreateList?.(name)));
      create.dataset.action = 'new';
      items.push(create);
    }
    const shown = this.shownList();
    if (shown && this.callbacks.onRenameList) {
      const rename = item(this.labels.rename, () => this.editName(shown.name, (name) => this.callbacks.onRenameList?.(shown.id, name)));
      rename.dataset.action = 'rename';
      items.push(rename);
    }
    if (shown && this.callbacks.onDeleteList && this.lists.length > 1) {
      let armed = false;
      const del = item(this.labels.deleteList, () => {
        if (!armed) {
          armed = true;
          del.textContent = fill(this.labels.confirmDelete, { name: shown.name });
          del.classList.add('tcw-danger');
          return;
        }
        this.closeMenu();
        this.callbacks.onDeleteList?.(shown.id);
      });
      del.dataset.action = 'delete';
      items.push(del);
    }
    this.menuEl.replaceChildren(...items);
  }

  /** A name typed in place of the list's: Enter keeps it, Escape or leaving drops it. */
  private editName(initial: string, done: (name: string) => void): void {
    this.closeMenu();
    const input = document.createElement('input');
    input.className = 'tcw-watchlist-input';
    input.type = 'text';
    input.maxLength = 60;
    input.value = initial;
    input.placeholder = this.labels.listName;
    input.setAttribute('aria-label', this.labels.listName);
    this.nameBtn.hidden = true;
    this.headerEl.insertBefore(input, this.nameBtn);
    let finished = false;
    const finish = (keep: boolean) => {
      if (finished) return;
      finished = true;
      const name = input.value.trim();
      input.remove();
      this.nameBtn.hidden = false;
      if (keep && name && name !== initial) done(name);
      this.nameBtn.focus();
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(false));
    input.focus();
  }
}

/** A row's name as its base and its quote, the quote with its slash ("/USDT"), empty where it has none. */
function symbolParts(symbol: string): [string, string] {
  // The ticker without its venue ('HYPERLIQUID:xyz:NVDA' is NVDA), which the row's tooltip keeps.
  // A symbol that ends in ':' has no ticker to show: it shows whole.
  const ticker = symbol.slice(symbol.lastIndexOf(':') + 1) || symbol;
  // A pair already written as one (a DEX pool's "WETH/USDC") stays as it is.
  const slash = ticker.indexOf('/');
  if (slash > 0) return [ticker.slice(0, slash), ticker.slice(slash)];
  if (slash === 0) return [ticker, ''];
  // A / before the typical crypto pair suffixes; stock tickers (AAPL, NVDA) stay alone.
  for (const quote of ['USDT', 'USD', 'BTC', 'ETH', 'EUR']) {
    if (ticker.length > quote.length && ticker.endsWith(quote)) {
      return [ticker.slice(0, -quote.length), '/' + quote];
    }
  }
  return [ticker, ''];
}

/** Decimals of a row's change in percent. */
const PERCENT_DECIMALS = 2;
/** The least time between two moves of sorted rows: a fast feed churning the ranks moves them four times a second. */
const RESORT_GAP_MS = 250;
/** The sort button's arrow, in CSS px. */
const SORT_ICON_PX = 10;

/** Decimals of a price from 1,000 up that has none of its own. */
const LARGE_PRICE_DECIMALS = 2;
/** Decimals of a price from 1 to 1,000 that has none of its own, and of a move beside a price of nothing. */
const PRICE_DECIMALS = 4;

/** How far from a whole a price scaled by its decimals may be, and the float's error per unit of it. */
const DECIMALS_TOLERANCE = 1e-6;
const FLOAT_SLACK = 4 * Number.EPSILON;
/** The fewest decimals a price of 1 or more is written with, read from its feed. */
const FEED_MIN_DECIMALS = 2;
/** The most decimals a price is read with from its feed; one with more is a value worked out, not a price. */
const MAX_FEED_DECIMALS = 8;

/** How many decimals `v` is written with (60.21 has 2), or null past `MAX_FEED_DECIMALS`. */
function decimalsOf(v: number): number | null {
  for (let d = 0; d <= MAX_FEED_DECIMALS; d++) {
    const scaled = v * 10 ** d;
    // Within a millionth of a whole, or of the float's own error where that is more (a price in the billions).
    if (Math.abs(scaled - Math.round(scaled)) <= Math.max(DECIMALS_TOLERANCE, Math.abs(scaled) * FLOAT_SLACK)) return d;
  }
  return null;
}

/** A price at `decimals` (the symbol's own), or by its size without them: 2 from 1,000, 4 from 1, four figures under 1. */
function formatPrice(v: number, locale: string | undefined, decimals?: number): string {
  if (decimals !== undefined) return fixedText(v, locale, decimals);
  if (v === 0) return '0';
  const abs = Math.abs(v);
  if (abs >= 1000) return fixedText(v, locale, LARGE_PRICE_DECIMALS);
  if (abs >= 1) return fixedText(v, locale, PRICE_DECIMALS);
  // Four significant figures, in as many decimals as they take: a coin priced in billionths keeps them.
  return numberText(v, locale, smallValueDecimals(v));
}

/** A move in the price's own decimals: 956.12 beside 73,843.88, 0.0000003 beside 0.0000068. */
function formatMove(move: number, price: number, locale: string | undefined, own?: number): string {
  if (own !== undefined) return fixedText(move, locale, own);
  const abs = Math.abs(price);
  if (abs >= 1000) return fixedText(move, locale, LARGE_PRICE_DECIMALS);
  if (abs >= 1) return fixedText(move, locale, PRICE_DECIMALS);
  // A price under 1 shows four significant figures: the move goes as far down.
  const decimals = abs > 0 ? smallValueDecimals(abs) : PRICE_DECIMALS;
  return numberText(move, locale, decimals);
}

/** A sparkline's canvas in CSS px, until it is laid out. */
const SPARK_WIDTH = 64;
const SPARK_HEIGHT = 22;

/** `samples` as a line over a canvas `w` by `h` device px, in the colour of the last one against `ref`. */
function drawSparkline(canvas: HTMLCanvasElement, samples: number[], ref: number, w: number, h: number, dpr: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  // A canvas given its size again is cleared and made again: only when it changed.
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;

  let lo = Infinity, hi = -Infinity;
  for (const v of samples) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = Math.max(hi - lo, 1e-9);
  const last = samples[samples.length - 1];
  const up = last >= ref;
  const color = up ? '#1fa874' : '#e8505b';

  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 1.4 * dpr;
  ctx.strokeStyle = color;
  ctx.beginPath();
  const step = w / (samples.length - 1);
  for (let i = 0; i < samples.length; i++) {
    const x = i * step;
    const y = h - ((samples[i] - lo) / span) * (h - 4) - 2;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

/**
 * A row's logo: decoration, as the ticker beside it says the same. One that
 * fails to load (a blocked host, a page's image policy) shows nothing.
 */
function rowLogo(info: SymbolInfo | undefined): HTMLImageElement | null {
  const src = logoSrc(info?.logo);
  if (!src) return null;
  const img = document.createElement('img');
  img.className = 'tcw-watchlist-logo';
  img.alt = '';
  img.draggable = false;
  img.setAttribute('aria-hidden', 'true');
  img.setAttribute('loading', 'lazy');
  img.setAttribute('decoding', 'async');
  // The logo's host learns nothing of the page it is shown on.
  img.setAttribute('referrerpolicy', 'no-referrer');
  // Its room stays, empty, so its ticker still lines up with the others.
  img.addEventListener('error', () => { img.style.visibility = 'hidden'; }, { once: true });
  img.src = src;
  return img;
}
