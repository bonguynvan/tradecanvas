// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WidgetWatchlist, type WatchlistCallbacks } from '../WidgetWatchlist.js';
import type { WatchlistList } from '../WatchlistStore.js';

const LABELS = {
  title: 'Watchlist',
  lists: 'Lists',
  newList: 'New list…',
  rename: 'Rename…',
  deleteList: 'Delete list',
  confirmDelete: 'Delete {name}? Click again',
  add: 'Add symbol',
  remove: 'Remove {symbol}',
  empty: 'No symbols yet',
  listName: 'List name',
};

let host: HTMLDivElement;
let calls: WatchlistCallbacks;
let wl: WidgetWatchlist;

const lists: WatchlistList[] = [
  { id: 'a', name: 'Crypto', symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'] },
  { id: 'b', name: '<b>Stocks</b>', symbols: [] },
];

const rows = () => [...host.querySelectorAll<HTMLElement>('.tcw-watchlist-row')];
const symbols = () => rows().map((r) => r.dataset.symbol);
const key = (el: Element, k: string, init: KeyboardEventInit = {}) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...init }));

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  calls = {
    onSelect: vi.fn(),
    onAdd: vi.fn(),
    onRemove: vi.fn(),
    onMove: vi.fn(),
    onPickList: vi.fn(),
    onCreateList: vi.fn(),
    onRenameList: vi.fn(),
    onDeleteList: vi.fn(),
  };
  wl = new WidgetWatchlist(host, calls, LABELS);
  wl.setLists(lists, 'a');
});

afterEach(() => {
  wl.destroy();
  host.remove();
});

describe('WidgetWatchlist lists menu', () => {
  const nameBtn = () => host.querySelector<HTMLButtonElement>('.tcw-watchlist-name')!;
  const menu = () => host.querySelector<HTMLElement>('.tcw-watchlist-menu')!;

  it('closes on Escape, gives the keyboard back to its button, and keeps the key from what is under it', () => {
    nameBtn().click();
    menu().querySelector<HTMLButtonElement>('[data-list]')!.focus();
    const under = vi.fn();
    document.addEventListener('keydown', under);
    key(menu().querySelector('[data-list]')!, 'Escape');
    document.removeEventListener('keydown', under);
    expect(menu().hidden).toBe(true);
    expect(nameBtn().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(nameBtn());
    expect(under).not.toHaveBeenCalled();
  });

  it('lets an Escape meant for a field elsewhere go on, and still closes', () => {
    nameBtn().click();
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.focus();
    const seen = vi.fn();
    field.addEventListener('keydown', seen);
    key(field, 'Escape');
    expect(seen).toHaveBeenCalled();
    expect(menu().hidden).toBe(true);
    expect(document.activeElement).toBe(field);
    field.remove();
  });

  it('closes when the + beside it is pressed, so the dialog it opens is not drawn over it', () => {
    nameBtn().click();
    const add = host.querySelector<HTMLButtonElement>('.tcw-watchlist-add')!;
    add.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(menu().hidden).toBe(true);
  });

  it('stays open for a press inside it, and its button still closes it', () => {
    nameBtn().click();
    menu().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(menu().hidden).toBe(false);
    nameBtn().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    nameBtn().click();
    expect(menu().hidden).toBe(true);
  });
});

describe('WidgetWatchlist', () => {
  it('shows the active list’s symbols and name', () => {
    expect(symbols()).toEqual(['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
    expect(host.querySelector('.tcw-watchlist-name')!.textContent).toBe('Crypto');
    rows()[1].click();
    expect(calls.onSelect).toHaveBeenCalledWith('ETHUSDT');
  });

  it('lists the lists in a menu, as text', () => {
    host.querySelector<HTMLButtonElement>('.tcw-watchlist-name')!.click();
    const items = [...host.querySelectorAll<HTMLButtonElement>('.tcw-watchlist-menu [data-list]')];
    expect(items.map((i) => i.textContent)).toEqual(['Crypto3', '<b>Stocks</b>0']);
    expect(host.querySelector('.tcw-watchlist-menu b')).toBeNull();
    items[1].click();
    expect(calls.onPickList).toHaveBeenCalledWith('b');
  });

  it('shows an empty list as such', () => {
    wl.setLists(lists, 'b');
    expect(rows()).toHaveLength(0);
    expect(host.querySelector('.tcw-watchlist-empty')!.textContent).toBe('No symbols yet');
  });

  it('names a new list or renames one in place', () => {
    host.querySelector<HTMLButtonElement>('.tcw-watchlist-name')!.click();
    host.querySelector<HTMLButtonElement>('[data-action="new"]')!.click();
    const input = host.querySelector<HTMLInputElement>('.tcw-watchlist-input')!;
    expect(input.placeholder).toBe('List name');
    input.value = 'Forex';
    key(input, 'Enter');
    expect(calls.onCreateList).toHaveBeenCalledWith('Forex');
    expect(host.querySelector('.tcw-watchlist-input')).toBeNull();

    host.querySelector<HTMLButtonElement>('.tcw-watchlist-name')!.click();
    host.querySelector<HTMLButtonElement>('[data-action="rename"]')!.click();
    const rename = host.querySelector<HTMLInputElement>('.tcw-watchlist-input')!;
    expect(rename.value).toBe('Crypto');
    key(rename, 'Escape');
    expect(calls.onRenameList).not.toHaveBeenCalled();
  });

  it('asks again before deleting a list', () => {
    host.querySelector<HTMLButtonElement>('.tcw-watchlist-name')!.click();
    const del = host.querySelector<HTMLButtonElement>('[data-action="delete"]')!;
    del.click();
    expect(calls.onDeleteList).not.toHaveBeenCalled();
    expect(del.textContent).toBe('Delete Crypto? Click again');
    del.click();
    expect(calls.onDeleteList).toHaveBeenCalledWith('a');
  });

  it('offers no delete when only one list is left', () => {
    wl.setLists([lists[0]], 'a');
    host.querySelector<HTMLButtonElement>('.tcw-watchlist-name')!.click();
    expect(host.querySelector('[data-action="delete"]')).toBeNull();
  });

  it('adds and removes symbols', () => {
    host.querySelector<HTMLButtonElement>('.tcw-watchlist-add')!.click();
    expect(calls.onAdd).toHaveBeenCalled();
    const remove = rows()[0].querySelector<HTMLButtonElement>('.tcw-watchlist-remove')!;
    expect(remove.getAttribute('aria-label')).toBe('Remove BTCUSDT');
    remove.click();
    expect(calls.onRemove).toHaveBeenCalledWith('BTCUSDT');
    expect(calls.onSelect).not.toHaveBeenCalled();
    key(rows()[2], 'Delete');
    expect(calls.onRemove).toHaveBeenCalledWith('SOLUSDT');
  });

  it('marks a row it can remove, so the stylesheet keeps a column for the button beside the numbers', () => {
    expect(rows().every((r) => r.classList.contains('tcw-watchlist-removable'))).toBe(true);
  });

  it('moves a row with Alt+arrows and by dragging', () => {
    key(rows()[0], 'ArrowDown', { altKey: true });
    expect(calls.onMove).toHaveBeenCalledWith('BTCUSDT', 1);
    key(rows()[0], 'ArrowUp', { altKey: true });
    expect(calls.onMove).toHaveBeenCalledTimes(1); // already first

    const drag = new Event('dragstart', { bubbles: true }) as DragEvent;
    Object.defineProperty(drag, 'dataTransfer', { value: { setData: vi.fn(), effectAllowed: '' } });
    rows()[2].dispatchEvent(drag);
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    rows()[0].dispatchEvent(drop);
    expect(calls.onMove).toHaveBeenLastCalledWith('SOLUSDT', 0);
  });

  it('moves focus between rows with the arrow keys', () => {
    rows()[0].focus();
    key(rows()[0], 'ArrowDown');
    expect(document.activeElement).toBe(rows()[1]);
  });

  it('shows four figures of a price however small, where ten decimals cut it short', () => {
    wl.setEntry('ETHUSDT', { lastPrice: 0.00000007123456, refPrice: 0.00000007 });
    expect(rows()[1].querySelector('.tcw-watchlist-price')!.textContent).toBe('0.00000007123');
    wl.setEntry('ETHUSDT', { lastPrice: 0.000000000456789, refPrice: 0.0000000004 });
    expect(rows()[1].querySelector('.tcw-watchlist-price')!.textContent).toBe('0.0000000004568');
  });

  it('writes a price in its symbol’s own decimals when it has them, as the chart does', () => {
    const other = document.createElement('div');
    document.body.appendChild(other);
    const own = new WidgetWatchlist(other, calls, LABELS, {
      infoOf: (symbol) => (symbol === 'BTCUSDT' ? { symbol, pricePrecision: 0 } : symbol === 'ETHUSDT' ? { symbol, pricePrecision: 2 } : undefined),
    });
    own.setLists(lists, 'a');
    own.setEntry('BTCUSDT', { lastPrice: 49550, refPrice: 49000 });
    own.setEntry('ETHUSDT', { lastPrice: 256.62, refPrice: 250 });
    own.setEntry('SOLUSDT', { lastPrice: 256.62, refPrice: 250 });
    const price = (i: number) => other.querySelectorAll('.tcw-watchlist-row')[i].querySelector('.tcw-watchlist-price')!.textContent;
    // A stock in dong, an index at two decimals, and one with no decimals of its own (in its feed's own, two at the least).
    expect(price(0)).toBe('49,550');
    expect(price(1)).toBe('256.62');
    expect(price(2)).toBe('256.62');
    own.destroy();
    other.remove();
  });

  it('shows prices and moves it is given, and keeps them across list switches', () => {
    wl.setEntry('ETHUSDT', { lastPrice: 2000, refPrice: 1900 });
    const eth = () => rows()[1];
    expect(eth().querySelector('.tcw-watchlist-price')!.textContent).toBe('2,000.00');
    expect(eth().querySelector('.tcw-watchlist-change')!.textContent).toBe('+5.26%');
    wl.setLists(lists, 'b');
    wl.setLists(lists, 'a');
    expect(eth().querySelector('.tcw-watchlist-price')!.textContent).toBe('2,000.00');
  });

  it('marks the chart’s symbol', () => {
    wl.setActive('SOLUSDT');
    expect(rows()[2].classList.contains('tcw-watchlist-active')).toBe(true);
    expect(rows()[2].getAttribute('aria-current')).toBe('true');
  });
});

describe('WidgetWatchlist keys, after review', () => {
  it('keeps the keys it handles to itself', () => {
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    key(rows()[0], 'Delete');
    key(rows()[0], 'ArrowDown', { altKey: true });
    document.removeEventListener('keydown', outside);
    expect(outside).not.toHaveBeenCalled();
  });
});

describe('WidgetWatchlist rows, one line of figures', () => {
  const cell = (row: Element, name: string) => row.querySelector(`.tcw-watchlist-${name}`)?.textContent;

  it('writes no move as neither up nor down: no sign, no colour', () => {
    wl.setEntry('ETHUSDT', { lastPrice: 2000, refPrice: 2000 });
    const eth = rows()[1];
    expect(cell(eth, 'change')).toBe('0.00%');
    expect(cell(eth, 'move')).toBe('0.00');
    for (const name of ['move', 'change']) {
      const el = eth.querySelector(`.tcw-watchlist-${name}`)!;
      expect(el.classList.contains('tcw-up') || el.classList.contains('tcw-down'), name).toBe(false);
    }
    // And takes its colour again when the price moves.
    wl.setEntry('ETHUSDT', { lastPrice: 1990, refPrice: 2000 });
    expect(rows()[1].querySelector('.tcw-watchlist-change')!.classList.contains('tcw-down')).toBe(true);
  });

  it('draws no sparkline unless asked, and gives each row its price, move and change on one line', () => {
    expect(host.querySelector('canvas')).toBeNull();
    wl.setEntry('ETHUSDT', { lastPrice: 2000, refPrice: 1900, sparkline: [1900, 1950, 2000] });
    const eth = rows()[1];
    expect(cell(eth, 'symbol')).toBe('ETH/USDT');
    expect(cell(eth, 'price')).toBe('2,000.00');
    // In the price's own decimals.
    expect(cell(eth, 'move')).toBe('+100.00');
    expect(cell(eth, 'change')).toBe('+5.26%');
    expect(eth.querySelector('.tcw-watchlist-move')!.classList.contains('tcw-up')).toBe(true);
    wl.setEntry('SOLUSDT', { lastPrice: 90, refPrice: 100 });
    expect(cell(rows()[2], 'move')).toBe('-10.00');
    expect(rows()[2].querySelector('.tcw-watchlist-change')!.classList.contains('tcw-down')).toBe(true);
  });

  it('gives the list its columns: a last one for the remove button; a sparkline takes the move’s', () => {
    const columns = (el: Element) => (el.querySelector('.tcw-watchlist-list') as HTMLElement).style.getPropertyValue('--tcw-watchlist-columns');
    expect(columns(host)).toBe('var(--tcw-watchlist-gutter) minmax(0, 1fr) auto auto auto var(--tcw-watchlist-remove) var(--tcw-watchlist-gutter)');
    // Each cell has its column set: when a narrow panel hides the move, the change and the
    // remove button keep theirs rather than slide one track left.
    const placed = [...rows()[0].children].map((c) => [c.className.split(' ')[0], (c as HTMLElement).style.gridColumnStart]);
    expect(placed).toEqual([['tcw-watchlist-symbol', '2'], ['tcw-watchlist-price', '3'], ['tcw-watchlist-move', '4'], ['tcw-watchlist-change', '5'], ['tcw-watchlist-remove', '6']]);
    const other = document.createElement('div');
    const plain = new WidgetWatchlist(other, { onSelect: vi.fn() }, { ...LABELS, columns: { symbol: 'S', price: 'L', move: 'M', change: 'C' } }, { sparkline: true });
    plain.setLists(lists, 'a');
    expect(columns(other)).toBe('var(--tcw-watchlist-gutter) minmax(0, 1fr) auto auto auto var(--tcw-watchlist-gutter)');
    // A narrow panel holds the name and three figures: with the chart, no move.
    expect(other.querySelector('.tcw-watchlist-move')).toBeNull();
    expect([...other.querySelectorAll('.tcw-watchlist-columns > *')].map((h) => h.textContent)).toEqual(['S', '', 'L', 'C']);
    plain.destroy();
  });

  it('puts a symbol’s logo before its ticker, and nothing for a symbol without one', () => {
    const other = document.createElement('div');
    const logos = new WidgetWatchlist(other, calls, LABELS, {
      infoOf: (symbol) => (symbol === lists[0].symbols[0] ? { symbol, logo: 'https://example.com/a.svg' } : undefined),
    });
    logos.setLists(lists, 'a');
    const rows = [...other.querySelectorAll<HTMLElement>('.tcw-watchlist-row')];
    const logo = rows[0].querySelector<HTMLImageElement>('.tcw-watchlist-symbol img.tcw-watchlist-logo');
    expect(logo?.src).toBe('https://example.com/a.svg');
    expect(logo?.getAttribute('aria-hidden')).toBe('true');
    expect(rows[0].querySelector('.tcw-watchlist-symbol')?.textContent).toBe('BTC/USDT');
    expect(rows.slice(1).every((r) => !r.querySelector('.tcw-watchlist-logo'))).toBe(true);
    // The tickers line up: with a logo in the list, the rows without one keep its room.
    expect(other.querySelector('.tcw-watchlist-list, [role="list"]')?.classList.contains('tcw-watchlist-logos')).toBe(true);
    expect(rows[0].querySelector('.tcw-watchlist-symbol')?.classList.contains('tcw-watchlist-symbol-logo')).toBe(true);
    // A logo that fails to load keeps its room too, empty.
    logo!.dispatchEvent(new Event('error'));
    expect(logo!.parentElement).not.toBeNull();
    expect(logo!.style.visibility).toBe('hidden');
    logos.destroy();
  });

  it('keeps no room for logos in a list that has none', () => {
    const other = document.createElement('div');
    const plain = new WidgetWatchlist(other, calls, LABELS, { infoOf: () => undefined });
    plain.setLists(lists, 'a');
    expect(other.querySelector('.tcw-watchlist-logos')).toBeNull();
    plain.destroy();
  });

  it('draws sparklines when asked', () => {
    const other = document.createElement('div');
    const spark = new WidgetWatchlist(other, calls, LABELS, { sparkline: true });
    spark.setLists(lists, 'a');
    expect(other.querySelectorAll('canvas.tcw-watchlist-spark')).toHaveLength(3);
    spark.destroy();
  });

  it('names a row by its ticker, the venue before it in its tooltip', () => {
    wl.setLists([{ id: 'v', name: 'Venues', symbols: ['HYPERLIQUID:xyz:NVDA', 'ECB:EURUSD', 'BINANCE:BTCUSDT', 'ODD:', 'DEX:eth:0x88e6:WBTC/WETH', 'DEX:eth:0x11b8:WETH/USDT'] }], 'v');
    // A symbol ending in ':' has no ticker after it, and shows whole.
    // A pair already written with its slash (a DEX pool) is not split again: WBTC/W/ETH, WETH//USDT.
    expect(rows().map((r) => cell(r, 'symbol'))).toEqual(['NVDA', 'EUR/USD', 'BTC/USDT', 'ODD:', 'WBTC/WETH', 'WETH/USDT']);
    expect(rows()[0].querySelector('.tcw-watchlist-symbol')!.getAttribute('title')).toBe('HYPERLIQUID:xyz:NVDA');
    // A row keeps its whole symbol: it is what a pick loads.
    rows()[0].click();
    expect(calls.onSelect).toHaveBeenCalledWith('HYPERLIQUID:xyz:NVDA');
  });

  it('heads its columns when given their names, one name over each figure', () => {
    expect(host.querySelector('.tcw-watchlist-columns')).toBeNull();
    const other = document.createElement('div');
    const titled = new WidgetWatchlist(other, calls, { ...LABELS, columns: { symbol: 'Symbol', price: 'Last', move: 'Chg', change: 'Chg%' } });
    titled.setLists(lists, 'a');
    const heads = [...other.querySelectorAll('.tcw-watchlist-columns > *')].map((h) => h.textContent);
    expect(heads).toEqual(['Symbol', 'Last', 'Chg', 'Chg%', '']);
    // The list and its head share one grid, so the figures line up under their names.
    expect(other.querySelector('.tcw-watchlist-list')!.contains(other.querySelector('.tcw-watchlist-columns'))).toBe(true);
    titled.destroy();
  });

  describe('sparklines', () => {
    /** What a canvas was asked to draw: a line begun, its points, a line drawn. */
    interface Drawn { strokes: number; points: number[][] }
    let other: HTMLDivElement;
    let spark: WidgetWatchlist;
    let drawn: Map<HTMLCanvasElement, Drawn>;
    let sizeReads: number;
    let ratio: PropertyDescriptor | undefined;
    /** This block's own stand-ins, put back after each test: the file's others are left as they are. */
    let standIns: { mockRestore: () => void }[];

    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    const canvasOf = (symbol: string) => other.querySelector<HTMLCanvasElement>(`.tcw-watchlist-row[data-symbol="${symbol}"] canvas`)!;
    const of = (symbol: string) => drawn.get(canvasOf(symbol)) ?? { strokes: 0, points: [] };

    beforeEach(() => {
      drawn = new Map();
      sizeReads = 0;
      ratio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
      standIns = [];
      standIns.push(vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
        const canvas = this;
        const mine = drawn.get(canvas) ?? { strokes: 0, points: [] };
        drawn.set(canvas, mine);
        return {
          clearRect: () => { mine.points = []; },
          beginPath: () => {},
          moveTo: (x: number, y: number) => { mine.points.push([x, y]); },
          lineTo: (x: number, y: number) => { mine.points.push([x, y]); },
          stroke: () => { mine.strokes++; },
        } as unknown as CanvasRenderingContext2D;
      } as typeof HTMLCanvasElement.prototype.getContext));
      // jsdom lays nothing out: a size read is counted, and is the canvas's own 64 by 22.
      standIns.push(vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => { sizeReads++; return 64; }));
      standIns.push(vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(() => { sizeReads++; return 22; }));
      other = document.createElement('div');
      document.body.appendChild(other);
      spark = new WidgetWatchlist(other, calls, LABELS, { sparkline: true });
      spark.setLists(lists, 'a');
    });

    afterEach(() => {
      spark.destroy();
      other.remove();
      for (const standIn of standIns) standIn.mockRestore();
      vi.unstubAllGlobals();
      if (ratio) Object.defineProperty(window, 'devicePixelRatio', ratio);
      else delete (window as { devicePixelRatio?: number }).devicePixelRatio;
    });

    it('are drawn once a frame, with the last prices, however many ticks came in', async () => {
      for (let tick = 0; tick < 50; tick++) {
        spark.setEntry('BTCUSDT', { lastPrice: 100 + tick, refPrice: 100, sparkline: [100, 101, 100 + tick] });
        spark.setEntry('ETHUSDT', { lastPrice: 10 + tick, refPrice: 10, sparkline: [10, 10 + tick] });
      }
      // A tick writes the row's figures at once, and reads no size: that read lays the widget out again.
      expect(other.querySelector('.tcw-watchlist-row[data-symbol="BTCUSDT"] .tcw-watchlist-price')!.textContent).toBe('149.00');
      expect(sizeReads).toBe(0);
      expect(of('BTCUSDT').strokes).toBe(0);
      await frame();
      expect(of('BTCUSDT')).toMatchObject({ strokes: 1 });
      expect(of('BTCUSDT').points).toHaveLength(3);
      expect(of('ETHUSDT')).toMatchObject({ strokes: 1 });
      expect(of('ETHUSDT').points).toHaveLength(2);
      expect(of('SOLUSDT').strokes).toBe(0);
      // Nothing new: the next frame draws nothing.
      await frame();
      expect(of('BTCUSDT').strokes).toBe(1);
    });

    it('are drawn again in a later frame for a later tick', async () => {
      spark.setEntry('BTCUSDT', { lastPrice: 101, refPrice: 100, sparkline: [100, 101] });
      await frame();
      spark.setEntry('BTCUSDT', { lastPrice: 102, refPrice: 100, sparkline: [100, 101, 102] });
      await frame();
      expect(of('BTCUSDT').strokes).toBe(2);
      expect(of('BTCUSDT').points).toHaveLength(3);
    });

    it('are drawn again when the list shows', async () => {
      spark.setEntry('BTCUSDT', { lastPrice: 101, refPrice: 100, sparkline: [100, 101] });
      await frame();
      spark.redraw();
      await frame();
      expect(of('BTCUSDT').strokes).toBe(2);
    });

    it('are not drawn for a row taken away before its frame, nor after the list is gone', async () => {
      spark.setEntry('BTCUSDT', { lastPrice: 101, refPrice: 100, sparkline: [100, 101] });
      spark.setEntry('ETHUSDT', { lastPrice: 11, refPrice: 10, sparkline: [10, 11] });
      const gone = canvasOf('ETHUSDT');
      spark.setLists([{ id: 'a', name: 'Crypto', symbols: ['BTCUSDT'] }], 'a');
      await frame();
      expect(of('BTCUSDT').strokes).toBe(1);
      expect(drawn.get(gone)?.strokes ?? 0).toBe(0);

      // The list takes its rows with it: the canvas is looked at, not looked up.
      const kept = canvasOf('BTCUSDT');
      const cancelled = vi.spyOn(window, 'cancelAnimationFrame');
      standIns.push(cancelled);
      spark.setEntry('BTCUSDT', { lastPrice: 102, refPrice: 100, sparkline: [100, 102] });
      spark.destroy();
      // The frame it asked for is given back, not left to find nothing to draw.
      expect(cancelled).toHaveBeenCalledTimes(1);
      await frame();
      expect(drawn.get(kept)!.strokes).toBe(1);
    });

    it('are drawn on the tick where there are no frames to ask for', () => {
      // A page that is not a browser's (a test's window with no frames): a quote draws, as it did, and throws nothing.
      vi.stubGlobal('requestAnimationFrame', undefined);
      spark.setEntry('BTCUSDT', { lastPrice: 101, refPrice: 100, sparkline: [100, 101] });
      expect(of('BTCUSDT').strokes).toBe(1);
      spark.setEntry('BTCUSDT', { lastPrice: 102, refPrice: 100, sparkline: [100, 101, 102] });
      expect(of('BTCUSDT')).toMatchObject({ strokes: 2 });
      expect(of('BTCUSDT').points).toHaveLength(3);
    });

    it('keep a canvas at its size between frames, where a screen’s pixels are not whole', async () => {
      Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 1.5 });
      standIns.push(vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(65));
      const canvas = canvasOf('BTCUSDT');
      let width = canvas.width;
      let sized = 0;
      // A canvas given its width again is cleared and made again, the same width or not.
      Object.defineProperty(canvas, 'width', { configurable: true, get: () => width, set: (to: number) => { width = to; sized++; } });
      for (let tick = 0; tick < 3; tick++) {
        spark.setEntry('BTCUSDT', { lastPrice: 101 + tick, refPrice: 100, sparkline: [100, 101 + tick] });
        await frame();
      }
      expect(of('BTCUSDT').strokes).toBe(3);
      // 65 CSS px at 1.5 is 97.5 device px: 98, set once.
      expect(width).toBe(98);
      expect(sized).toBe(1);
    });
  });

  it('writes a row’s ticks with the formatters it has, making none for a tick', () => {
    const RealFormat = Intl.NumberFormat;
    let made = 0;
    class Counted extends RealFormat {
      constructor(locales?: string | string[], options?: Intl.NumberFormatOptions) {
        super(locales, options);
        made++;
      }
    }
    wl.setLocale('en-US');
    // The first ticks make what the row needs: each size of price, in the decimals its feed writes.
    const ticks = () => {
      for (let tick = 0; tick < 50; tick++) {
        for (const price of [64_000, 12.5, 0.004821]) wl.setEntry('BTCUSDT', { lastPrice: price * (1 + tick / 1000), refPrice: price });
      }
    };
    ticks();
    Intl.NumberFormat = Counted as unknown as typeof Intl.NumberFormat;
    // `toLocaleString` makes one inside the engine, where no count sees it.
    const oneOff = vi.spyOn(Number.prototype, 'toLocaleString');
    try {
      ticks();
      expect(oneOff).not.toHaveBeenCalled();
    } finally {
      Intl.NumberFormat = RealFormat;
      oneOff.mockRestore();
    }
    expect(made).toBe(0);
    const figures = [...rows()[0].querySelectorAll('.tcw-watchlist-price, .tcw-watchlist-move, .tcw-watchlist-change')].map((el) => el.textContent);
    expect(figures).toEqual(['0.005057', '+0.000236', '+4.90%']);
  });
});

describe('WidgetWatchlist figures that hold still', () => {
  const price = (i: number) => rows()[i].querySelector('.tcw-watchlist-price')!.textContent;

  it('writes a price in the decimals its feed sends, the most seen, two at the least', () => {
    wl.setLocale('en-US');
    wl.setEntry('BTCUSDT', { lastPrice: 60.21, refPrice: 60 });
    wl.setEntry('ETHUSDT', { lastPrice: 1.23456, refPrice: 1.2 });
    expect(price(0)).toBe('60.21');
    expect(price(1)).toBe('1.23456');
    // A price that ends in a 0 keeps the decimals seen.
    wl.setEntry('BTCUSDT', { lastPrice: 60.2 });
    expect(price(0)).toBe('60.20');
    wl.setEntry('BTCUSDT', { lastPrice: 61 });
    expect(price(0)).toBe('61.00');
  });

  it('holds each figure’s column as wide as the widest it has shown', () => {
    const list = host.querySelector<HTMLElement>('.tcw-watchlist-list')!;
    wl.setEntry('BTCUSDT', { lastPrice: 64_123.5, refPrice: 64_000 });
    const wide = list.style.getPropertyValue('--tcw-watchlist-min-price');
    expect(wide).toBe(`${'64,123.50'.length}ch`);
    wl.setEntry('BTCUSDT', { lastPrice: 9.5 });
    expect(list.style.getPropertyValue('--tcw-watchlist-min-price')).toBe(wide);
    // Another list's figures start afresh, measured from the rows it shows, those both lists hold too.
    wl.setLists([...lists, { id: 'c', name: 'Two', symbols: ['BTCUSDT'] }], 'c');
    expect(list.style.getPropertyValue('--tcw-watchlist-min-price')).toBe(`${'9.50'.length}ch`);
    wl.setLists(lists, 'b');
    expect(list.style.getPropertyValue('--tcw-watchlist-min-price')).toBe('');
  });

  it('writes a pair’s quote apart from its base, so a narrow row drops the quote whole', () => {
    const name = rows()[0].querySelector('.tcw-watchlist-symbol')!;
    expect(name.querySelector('.tcw-watchlist-base')!.textContent).toBe('BTC');
    expect(name.querySelector('.tcw-watchlist-quote')!.textContent).toBe('/USDT');
    expect(name.textContent).toBe('BTC/USDT');
  });
});

describe('WidgetWatchlist sorted by change', () => {
  let other: HTMLDivElement;
  let sorted: WidgetWatchlist;
  const columns = { symbol: 'Symbol', price: 'Last', move: 'Chg', change: 'Chg%' };
  const shown = () => [...other.querySelectorAll<HTMLElement>('.tcw-watchlist-row')].map((r) => r.dataset.symbol);
  const button = () => other.querySelector<HTMLButtonElement>('.tcw-watchlist-sort')!;

  beforeEach(() => {
    vi.useFakeTimers();
    other = document.createElement('div');
    document.body.appendChild(other);
    sorted = new WidgetWatchlist(other, calls, { ...LABELS, columns, sortChange: 'Sort by change', sortHighFirst: 'Highest first', sortLowFirst: 'Lowest first' });
    sorted.setLists(lists, 'a');
    sorted.setEntry('BTCUSDT', { lastPrice: 101, refPrice: 100 });
    sorted.setEntry('ETHUSDT', { lastPrice: 95, refPrice: 100 });
    sorted.setEntry('SOLUSDT', { lastPrice: 110, refPrice: 100 });
  });

  afterEach(() => {
    sorted.destroy();
    other.remove();
    vi.useRealTimers();
  });

  it('sorts most first, then least first, then in the list’s own order, from the change column’s name', () => {
    expect(button().textContent).toBe('Chg%');
    // Named as it shows first, then what it does or how the rows are.
    expect(button().getAttribute('aria-label')).toBe('Chg%, Sort by change');
    expect(button().getAttribute('aria-pressed')).toBe('false');
    expect(other.querySelector('.tcw-watchlist-columns')!.getAttribute('role')).toBe('listitem');
    button().click();
    expect(shown()).toEqual(['SOLUSDT', 'BTCUSDT', 'ETHUSDT']);
    expect(button().getAttribute('aria-pressed')).toBe('true');
    expect(button().getAttribute('aria-label')).toBe('Chg%, Highest first');
    button().click();
    expect(shown()).toEqual(['ETHUSDT', 'BTCUSDT', 'SOLUSDT']);
    expect(button().getAttribute('aria-label')).toBe('Chg%, Lowest first');
    button().click();
    expect(shown()).toEqual(['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
    expect(button().getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps the keyboard on the sort button and on a row as the rows move', () => {
    button().focus();
    button().click();
    expect(document.activeElement).toBe(button());
    const sol = other.querySelector<HTMLElement>('.tcw-watchlist-row[data-symbol="SOLUSDT"]')!;
    sol.focus();
    sorted.setEntry('SOLUSDT', { lastPrice: 50 });
    vi.advanceTimersToNextFrame();
    expect(shown()).toEqual(['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
    expect(document.activeElement).toBe(sol);
  });

  it('holds the rows still while a press on the list is held, and moves them once it is let go', () => {
    button().click();
    other.querySelector('.tcw-watchlist-row')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    sorted.setEntry('ETHUSDT', { lastPrice: 120 });
    vi.advanceTimersToNextFrame();
    expect(shown()).toEqual(['SOLUSDT', 'BTCUSDT', 'ETHUSDT']);
    document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    vi.advanceTimersToNextFrame();
    expect(shown()).toEqual(['ETHUSDT', 'SOLUSDT', 'BTCUSDT']);
  });

  it('sorts a row whose price is not a number last', () => {
    button().click();
    sorted.setEntry('BTCUSDT', { lastPrice: Number.NaN });
    vi.advanceTimersToNextFrame();
    expect(shown()).toEqual(['SOLUSDT', 'ETHUSDT', 'BTCUSDT']);
  });

  it('moves the rows no more often than four times a second, however fast the feed', () => {
    button().click();
    sorted.setEntry('ETHUSDT', { lastPrice: 120 });
    vi.advanceTimersToNextFrame();
    expect(shown()).toEqual(['ETHUSDT', 'SOLUSDT', 'BTCUSDT']);
    sorted.setEntry('BTCUSDT', { lastPrice: 130 });
    vi.advanceTimersToNextFrame();
    expect(shown()).toEqual(['ETHUSDT', 'SOLUSDT', 'BTCUSDT']);
    vi.advanceTimersByTime(250);
    vi.advanceTimersToNextFrame();
    expect(shown()).toEqual(['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
  });

  it('moves rows as their change does, once a frame', () => {
    button().click();
    sorted.setEntry('ETHUSDT', { lastPrice: 120 });
    sorted.setEntry('BTCUSDT', { lastPrice: 80 });
    expect(shown()).toEqual(['SOLUSDT', 'BTCUSDT', 'ETHUSDT']);
    vi.advanceTimersToNextFrame();
    expect(shown()).toEqual(['ETHUSDT', 'SOLUSDT', 'BTCUSDT']);
  });

  it('sorted, lets no row be dragged or moved with Alt, and the arrows go down the rows as shown', () => {
    button().click();
    const rowsShown = [...other.querySelectorAll<HTMLElement>('.tcw-watchlist-row')];
    expect(rowsShown.every((r) => !r.draggable)).toBe(true);
    key(rowsShown[0], 'ArrowDown', { altKey: true });
    expect(calls.onMove).not.toHaveBeenCalled();
    rowsShown[0].focus();
    key(rowsShown[0], 'ArrowDown');
    expect(document.activeElement).toBe(rowsShown[1]);
    button().click();
    button().click();
    expect([...other.querySelectorAll<HTMLElement>('.tcw-watchlist-row')].every((r) => r.draggable)).toBe(true);
  });
});

describe('WidgetWatchlist quotes with no room', () => {
  it('drops a quote from every row of it when one row has no room for it, and shows them again once there is room', () => {
    const quotes = () => [...host.querySelectorAll<HTMLElement>('.tcw-watchlist-quote')];
    // SOL's quote wraps under its base: the row is too narrow for it.
    const sol = quotes()[2];
    const wrapped = vi.spyOn(sol, 'getBoundingClientRect').mockReturnValue({ top: 20 } as DOMRect);
    wl.setLists([...lists, { id: 'c', name: 'Mixed', symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'ETHBTC'] }], 'c');
    const off = (q: HTMLElement) => q.classList.contains('tcw-watchlist-quote-off');
    expect(quotes().map((q) => `${q.textContent}:${off(q)}`)).toEqual(['/USDT:true', '/USDT:true', '/USDT:true', '/BTC:false']);
    wrapped.mockReturnValue({ top: 0 } as DOMRect);
    wl.setLists(lists, 'a');
    expect(quotes().some(off)).toBe(false);
  });
});
