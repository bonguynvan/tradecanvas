import type {
  ChartTypeOptions,
  Theme,
  ThemeName,
  ChartType,
  TimeFrame,
  DrawingToolType,
  DataAdapter,
  DataFeed,
  ChartOptions,
  NewsItem,
  PriceScaleMode,
  QuoteSource,
  SymbolInfo,
} from '@tradecanvas/commons';
import type { Chart } from '../Chart.js';
import type { ChartPlugin } from '../plugins/contracts.js';
import type { ChartWidget } from './ChartWidget.js';
import type { WatchlistList } from './WatchlistStore.js';

/** The watchlist's lists and where its rows' quotes come from. */
export interface WatchlistOptions {
  /** The lists to start with; default one list of `symbols`. */
  lists?: WatchlistList[];
  /** The list shown first, by id. */
  activeList?: string;
  /**
   * Keep the lists in this browser (localStorage) between visits. Default
   * `false`. The user's lists win over `lists`, but a list you add to
   * `lists` later is added to theirs, and one they removed stays removed.
   */
  persist?: boolean;
  /** The localStorage key when `persist` is on. Default `'tcw:watchlists'`. */
  storageKey?: string;
  /**
   * Where the rows' quotes come from: default the adapter's `subscribeQuotes`
   * when it has one (Binance does); `false` for only what you push with
   * `setQuotes` / `setWatchlistEntry`.
   */
  quotes?: QuoteSource | false;
  /**
   * A small chart of recent prices in each row, in the place of the move:
   * the symbol, the chart, last price and % change. Default `false`: a row is
   * one line, the symbol, last price, move and % change.
   */
  sparkline?: boolean;
  /** After every change to the lists (to keep them yourself). */
  onChange?: (lists: WatchlistList[], activeList: string) => void;
}

export interface ChartWidgetOptions {
  symbol?: string;
  timeframe?: TimeFrame;
  theme?: ThemeName | Theme;
  /**
   * The widget's look: its corners, sizes, type, lines, shadows and bars.
   * A preset (`'graphite'`, the default; `'modern'`; `'print'`; `'studio'`; `'terminal'`;
   * `'capsule'`; `'desk'`) or your theme over one; a theme object without `preset` starts from
   * Graphite (`preset: 'modern'` for the default before it, `'print'` for the one before that).
   * Colours stay with `theme`, but for Graphite's and Modern's: each has a dark and a light of
   * its own (`GRAPHITE_DARK_THEME` / `GRAPHITE_LIGHT_THEME`, `MODERN_DARK_THEME` /
   * `MODERN_LIGHT_THEME` on the chart), in each mode `theme` gave no object for. Graphite's face
   * is IBM Plex Sans where the page loads it (the widget loads no fonts), else the system's sans.
   */
  ui?: import('./widgetUI.js').WidgetUIPreset | import('./widgetUI.js').WidgetUITheme;

  /**
   * The widget's language: its bars, menus, dialogs, panels and the names of
   * its drawing tools, in one of 30 tables. 'en' (the default) and 'vi' are
   * built in; call `registerWidgetLocales()` from
   * '@tradecanvas/chart/widget/locales' for the others. `messages` overrides
   * or adds single strings. Numbers follow `chartOptions.numberLocale`.
   */
  locale?: string;
  /** Override or add individual UI strings, on top of `locale`'s built-in table. */
  messages?: Partial<Record<import('./i18n.js').MessageKey, string>>;

  /**
   * The widget's switches, by name (`WIDGET_FEATURES`): every one is on
   * unless set `false` here. A switch hides a part and never adds one: the
   * depth ladder and the watchlist come from their options, so
   * `features: { depthLadder: true }` alone makes no ladder. A name without
   * a dot is a whole capability (`alerts`, `hotkeys`); a dotted name, one
   * place (`toolbar.screenshot`, `menu.chart.order`). Change them while
   * running with `setFeatures`. They win over the older on/off options
   * below, which stand for switches of their own.
   */
  features?: import('./widgetFeatures.js').WidgetFeatures;

  // UI toggles, on by default. Each stands for a switch (see `features`): `toolbar: false` is `features: { toolbar: false }`.
  toolbar?: boolean;
  drawingTools?: boolean;
  settings?: boolean;
  trading?: boolean;
  statusBar?: boolean;
  /**
   * Range presets (1D, 5D, 1M … All) and "go to date" (also Alt+G) on the
   * status bar. Default `true`; needs the status bar.
   */
  rangeBar?: boolean;
  /**
   * The indicators on the chart, under the OHLCV legend and at the top of
   * their panes, with show / settings / remove. Default `true`; `false`
   * leaves only the toolbar's indicator count.
   */
  indicatorLegend?: boolean;
  /**
   * In a replay, show the signal markers and trade zones only as it reaches
   * them (a trade open until its exit). Default `true`; `false` shows them
   * all through the replay.
   */
  replayRevealMarks?: boolean;
  /**
   * The step a replay starts with: `'auto'` (the finest the feed, or the bars
   * loaded, have with at most 60 to a bar), `'bar'` (whole bars) or a finer
   * interval. With a feed connected the chart fetches its bars for the bars
   * it is about to play. The user can change it in the replay panel.
   * Default `'auto'`.
   */
  replayStep?: 'auto' | 'bar' | TimeFrame;
  /**
   * Draw each bar of a replay growing over its time, along its finer bars
   * when there are some, as a live bar does. Default `true`; `false` shows
   * each step whole: `'auto'` is then whole bars, and a finer interval
   * picked plays as steps of its own.
   */
  replayAnimate?: boolean;
  /** Fullscreen button in the toolbar, where the browser allows it. Default `true`. */
  fullscreen?: boolean;
  /**
   * Price-alerts UI — a bell button in the toolbar that opens a floating panel
   * to add / list / delete price alerts, plus a toast when one triggers.
   * Default `true`.
   */
  alerts?: boolean;

  /**
   * Sound and/or desktop notification when a price alert triggers. Both off by
   * default. `sound: true` plays a built-in beep; pass a URL for a custom one.
   * `desktop: true` uses the Notification API (asks permission on first use).
   */
  alertNotifications?: import('./AlertNotifier.js').AlertNotifyOptions;

  /**
   * Object-tree panel — a layers button in the toolbar that opens a manager
   * listing active indicators and drawings, with per-item show/hide, lock, and
   * delete. Default `true`.
   */
  objectTree?: boolean;

  /**
   * The depth-of-market ladder, a click-to-trade order book on a page of the
   * dock. Off until this is `true` (with trading on); its switch only hides
   * it, so `features: { depthLadder: true }` makes none. Feed it with
   * `widget.setDepth`, open it with `widget.openPanel('depthLadder')`, the
   * Trade menu or its rail button. Clicks emit `orderPlace` intents.
   */
  depthLadder?: boolean;

  /**
   * The tape (time and sales), a page of the dock: the trades of the chart's
   * symbol as they are made, newest on top, each with its time, price and
   * size in the colour of who took it. Off until this is `true` (its switch
   * only hides it), or the settings it starts with. While it is open the
   * widget follows the feed's trades (a feed with `fetchTrades` and
   * `subscribeTrades`); trades given with `chart.addTrades` are listed too.
   * Open it with `widget.openPanel('tape')`, its rail button or the command
   * palette.
   */
  tape?: boolean | import('./WidgetTape.js').TapeOptions;

  /**
   * The account panel at the bottom: open positions with their profit and
   * loss, working orders and the fills so far, with close, reverse and cancel,
   * and an order ticket. A toolbar button opens it. Default `true` when
   * trading is on.
   */
  accountPanel?: boolean;

  /**
   * Named layouts: a toolbar button to save the chart (symbol, interval,
   * scale, chart type, indicators, drawings, alerts, Chart Settings but the
   * time zone and number format) under a name, open, rename and delete
   * them, and auto-save the one open; Ctrl/Cmd+S saves. Kept in this
   * browser's `localStorage` unless `storage` says otherwise. Default `true`.
   */
  layouts?: boolean | WidgetLayoutsOptions;

  /**
   * Indicator templates: the Templates tab of the Indicators dialog saves the
   * chart's indicators (inputs, style, levels, panes) under a name and applies
   * them in one go.
   * Kept in this browser's `localStorage`. Default `true`.
   */
  indicatorTemplates?: boolean;

  /**
   * Type a number on the chart (after using it) to change the interval:
   * `5`, `15m`, `1h`, `1D`, then Enter. Default `true`.
   */
  intervalTyping?: boolean;

  /**
   * Your own entries at the end of the chart's right-click menus (and of the
   * "+" by the price axis), after the widget's. Called each time a menu opens.
   */
  chartMenuItems?: (context: ChartMenuItemsContext) => readonly WidgetMenuItem[];

  /** Your own entries at the end of a drawing's right-click menu. Called each time it opens. */
  drawingMenuItems?: (context: DrawingMenuItemsContext) => readonly WidgetMenuItem[];

  /** Your own entries at the end of an indicator's "more" menu (on its row on the chart). */
  indicatorMenuItems?: (context: IndicatorMenuItemsContext) => readonly WidgetMenuItem[];

  // Config
  /**
   * The symbols on offer, as tickers or `SymbolInfo`. Only a name, `type`,
   * `exchange` and `logo` are used, by the symbol search, the toolbar's
   * symbol, the symbol info panel and, the logo, the chart's legend: price
   * steps and hours given here are not applied to the chart (those come from
   * the adapter's `resolveSymbol` or `chart.setSymbolInfo`). The search lists them until something is typed
   * (with no search, it filters them by ticker and name), a watchlist with no
   * `lists` starts with their tickers, and the chart starts on the first. A
   * feed's search results win over the words given and keep the logo.
   */
  symbols?: readonly (string | SymbolInfo)[];
  timeframes?: TimeFrame[];
  /** Let users type their own intervals (7m, 90m, 2h…) in the timeframe menu. Default `true`. */
  customTimeframes?: boolean;
  chartTypes?: ChartType[];

  // Data
  /**
   * Your data feed: the widget connects it and loads each symbol and
   * interval the user picks. Without one nothing connects, Binance or any
   * other: the widget shows the bars you give `setData`. A symbol picked
   * comes to `onSymbolChange` for you to give its bars; a coarser interval
   * is made from the bars you gave (`resampleTimeframes`), a finer one comes
   * to `onTimeframeChange`.
   */
  adapter?: DataAdapter;
  /**
   * Your data feed as a source the widget pulls from (`DataFeed`, or a
   * `ManualFeed` you push bars to), instead of `adapter`: it does all an
   * adapter does here. Give one or the other, not both. One feed can serve
   * several widgets: each subscribes on its own.
   */
  feed?: DataFeed;
  /**
   * Search symbols as the user types in the symbol search (names, exchanges).
   * Defaults to the adapter's `searchSymbols`; without either, the search
   * filters `symbols`.
   */
  searchSymbols?: (query: string, signal: AbortSignal) => Promise<SymbolInfo[]>;
  historyLimit?: number;
  /**
   * Ask before a trade that one press would make: a position closed or reversed (its row in the
   * account panel, its buttons on the chart), an order from the right-click menu or the depth
   * ladder, an instant order from Sell or Buy on the chart (`instantOrders`). The dialog says what it is in full (side, quantity, price, symbol); Enter does it,
   * Escape leaves it. On unless this is `false`: one-click trading, for a broker whose traders
   * ask for it. The order ticket is not asked about twice: its Place is the confirmation.
   */
  confirmOrders?: boolean;
  /**
   * Start with instant orders on: a press on Sell or Buy on the chart then asks for an order at
   * the market, for the quantity in the field between the two buttons, where it otherwise opens
   * the order ticket. It is confirmed first, like any trade one press would make, unless
   * `confirmOrders` is `false`. Off unless this is `true`; the trader turns it on and off in the
   * toolbar's Trade menu, and `setInstantOrders` does from code. The widget does not keep the
   * choice between visits: `onInstantOrdersChange` says when it changes, for an app that does.
   * `features: { instantOrders: false }` takes the entry away and keeps them off.
   */
  instantOrders?: boolean;
  /** Instant orders were turned on or off: from the Trade menu, by `setInstantOrders`, or by their switch going off. */
  onInstantOrdersChange?: (on: boolean) => void;
  /**
   * The broker's rules for orders, to start with: see `BrokerOrderRules`. `widget.setOrderRules`
   * gives others as the symbol or the session changes.
   */
  orderRules?: BrokerOrderRules;
  /**
   * The order the ticket shows the day's ceiling, reference and floor in, over its price: boards
   * differ, and a trader reads them where their broker's board has them. Leave one out not to
   * show it. Default `['ceiling', 'reference', 'floor']`. The row shows on a market with limits
   * for the day (`chart.setPriceLimits`), and a press on a price is the order's price.
   */
  priceLimitOrder?: readonly ('ceiling' | 'reference' | 'floor')[];
  /**
   * Where the order ticket opens. `'dock'` (the default): a page of the dock beside the chart,
   * which hides no price and stays for the next order; `openPanel('orderTicket')` opens it too.
   * `'dialog'`: a dialog over the chart, as before 3.0. A widget with no dock (`features.dock`
   * off), or one too narrow for it (a phone), opens the dialog whatever this says.
   */
  ticketPlace?: 'dock' | 'dialog';
  /**
   * How long, seconds, the widget's feed may be connected and tell nothing before its price stops
   * counting as live: the status bar then says so in place of "Live", and the ticket warns and
   * sends no order at the market. A feed that is not connected does the same at once, and holds
   * back as well an order asked for in one press (the right-click menu, the depth ladder) and a
   * bracket or a draft order confirmed; 0 here does not switch that off. Not judged while the
   * symbol's market is shut (its `sessions`), in a replay, nor with bars of your own (no
   * `adapter`). Default 60; 0 never calls a connected feed quiet.
   */
  feedQuietAfter?: number;
  /** Bars per request when scrolling back for older bars (adapters with `fetchHistoryBefore`). Default 500. */
  historyPageSize?: number;

  // Chart pass-through
  /**
   * Options for the chart inside the widget, as `new Chart` takes them:
   * `numberLocale`, `features` (`priceAxisAddButton`, `replay`…), `chartType`,
   * `overrides`, `priceFormat` and the rest.
   */
  chartOptions?: Partial<ChartOptions> & {
    /** Plugins to install with the chart, as `new Chart` takes them; with the widget's own `plugins`, which win for the same id. */
    plugins?: ChartPlugin[];
  };

  /**
   * Your own indicators, drawing tools, chart types and overlays
   * (`{ kind: 'indicator', plugin }`…), registered with the chart before the
   * widget restores anything: a saved layout (`persistLayouts`), a template
   * or a shared view that names one of your indicators gets it back. With
   * any `chartOptions.plugins`; for the same id, these win. A grid cell's
   * own `plugins` replace the grid's shared ones, as its other options do.
   */
  plugins?: ChartPlugin[];

  /**
   * A watchlist, a panel of the dock beside the chart: lists of symbols, a
   * line each with last price, move and % change (a mini sparkline with
   * `{ sparkline: true }`); lists can be added, renamed,
   * deleted and reordered. `true` starts with one list of `symbols`.
   * Default `false`. Like every panel it starts shut, with its button on the
   * dock's rail: `widget.openPanel('watchlist')` opens it (in `onReady`, for
   * a widget that starts with it open).
   */
  watchlist?: boolean | WatchlistOptions;

  /**
   * The symbol info panel (names, price and move, market status, the day's
   * numbers, hours, news) and its toolbar button. Default `true`.
   */
  symbolInfo?: boolean;

  /**
   * Buttons over the chart, shown while the pointer is on it: zoom out and
   * in, scroll earlier and later, reset the view. Default `true`.
   */
  navigation?: boolean;

  /**
   * Writing direction of the widget's chrome: `'rtl'` mirrors the toolbar,
   * drawing tools, menus and dialogs (the chart keeps time running left to
   * right). Default `'auto'`: right to left for Arabic, Hebrew, Persian, Urdu.
   */
  dir?: 'ltr' | 'rtl' | 'auto';

  /**
   * Headlines for the symbol info panel, newest first; default the adapter's
   * `fetchNews` when it has one. Links that aren't web pages are dropped.
   */
  news?: (symbol: string, limit: number) => Promise<NewsItem[]>;
  /**
   * Put the symbol's headlines on the chart as marks: a badge at the foot of
   * the price pane on the bar each was published in, read with the pointer
   * and opened with a click. Default `true`, when there is a news source
   * (`news`, or the adapter's `fetchNews`); `false` keeps the headlines to
   * the symbol info panel. Marks of your own go through `chart.setMarks`.
   */
  newsMarks?: boolean;

  /**
   * Drag-and-drop CSV / JSON file import onto the chart. Default `true`.
   * Set to `false` to disable (e.g. if the chart sits inside a larger
   * surface that already handles drops).
   */
  dragDropImport?: boolean;

  /**
   * Client-side timeframe resampling. When enabled (default `true`) and no
   * live adapter is attached, switching to a coarser timeframe aggregates the
   * loaded base series instead of refetching — one dataset drives every
   * resolution. Disable to keep the timeframe buttons purely as a
   * `onTimeframeChange` signal for the host app to refetch.
   */
  resampleTimeframes?: boolean;

  /** Anchor day for weekly resample buckets. `0` = Sunday, `1` = Monday (default). */
  weekStartsOn?: 0 | 1;

  /**
   * Deep-linking. When `true`, the widget restores a `#tcw=<encoded>` view from
   * the URL hash on load, and the "Share View" command writes one back. Use
   * `exportState()` / `importState()` for manual control.
   */
  shareUrl?: boolean;

  /**
   * Drawing tools to pre-pin to the favorites strip at the top of the drawing
   * sidebar on first run. Users pin/unpin any tool by right-clicking it; the
   * set persists to localStorage. The strip is always available (hidden while
   * empty) — this option only seeds the initial pins.
   */
  drawingFavorites?: DrawingToolType[];

  /**
   * Keep the Chart Settings in this browser (`localStorage`) and put them
   * back on the next visit: the overlays, scales, crosshair, legend, time
   * zone, number format. Default `false`. It keeps what the user changed
   * from your values, which then win over `chartOptions` and the features'
   * defaults; Reset in the settings goes back to yours. Not kept: the log
   * and auto-scale flags, and a chart type's own settings (the chart's
   * state, which `persistLayouts` and layouts hold). Give each widget on a
   * page a key of its own. What `setSettings` sets, and what an opened
   * layout brings, is kept as the user's too; set a value back to your
   * `chartOptions` one and it is no longer kept. What an opened share link
   * brings is someone else's choice: it shows for that visit, and the
   * user's own stay kept until the user changes it.
   */
  persistSettings?: boolean | {
    /** The localStorage key. Default `'tcw:chart-settings'`. */
    key?: string;
  };

  // Layout persistence (per-symbol indicators + drawings + chart type)
  persistLayouts?: boolean | {
    /** localStorage key prefix. The active symbol is appended. Default `tcw:layout:`. */
    keyPrefix?: string;
    /**
     * A prefix to read a symbol's layout from while there is none under `keyPrefix` yet; nothing is
     * written there. For moving to another prefix without losing what was kept. A grid uses it: each of
     * its charts keeps its layouts under a prefix of its own, and reads the shared one until it has.
     */
    readFrom?: string;
    /** Debounce window before flushing to storage. Default 1500 ms. */
    debounceMs?: number;
  };

  // Callbacks
  onSymbolChange?: (symbol: string) => void;
  onTimeframeChange?: (tf: TimeFrame) => void;
  /**
   * The dock's open panel changed: a built-in one's id or a page's of your
   * own (`addDockPage`), or `null` when the dock shut. Called however it
   * changed: the rail, a panel's close button, `openPanel`, a narrow widget
   * shutting it. One panel opening in place of another is one call, with no
   * `null` between.
   */
  onPanelChange?: (panel: DockPanelId | null) => void;
  /**
   * The widget is built: called once, with its chart and the widget itself,
   * in a microtask after `new ChartWidget()` returns, so the name you give
   * the widget is set by then. The statements right after the constructor
   * run first (a `setData` there comes before it), and a view shared in the
   * URL (`shareUrl`) is put back after it. Not called for a widget destroyed
   * before. An error it throws is reported as uncaught, not by the
   * constructor.
   *
   * @example
   * const widget = new ChartWidget(host, {
   *   watchlist: true,
   *   onReady: (chart) => {
   *     chart.addIndicator('ema', { period: 50 });
   *     widget.openPanel('watchlist');
   *   },
   * });
   */
  onReady?: (chart: Chart, widget: ChartWidget) => void;
}

/** Where a chart menu opened, for `chartMenuItems`. */
export interface ChartMenuItemsContext {
  /** The part of the chart right-clicked, or `'priceAxisAdd'` for the "+" by the price axis. */
  area: import('@tradecanvas/commons').ChartContextArea | 'priceAxisAdd';
  /** The price there, on the price pane and the price axis. */
  price?: number;
  /** The time there, on the plot and the time axis (ms). */
  time?: number;
}

/** The drawing a menu opened on, for `drawingMenuItems`. */
export interface DrawingMenuItemsContext {
  /** The drawing right-clicked. */
  id: string;
  type: DrawingToolType;
  /** The selection it is part of (itself, its group or a wider selection). */
  selected: readonly string[];
}

/** The indicator a menu opened on, for `indicatorMenuItems`. */
export interface IndicatorMenuItemsContext {
  /** The instance on the chart (`'tc_rsi_1'`, say). */
  instanceId: string;
  /** Its kind (`'rsi'`). */
  indicatorId: string;
}

/** An entry of yours in a widget menu. */
export interface WidgetMenuItem {
  label: string;
  /** A built-in icon's name (see the docs' icon list). */
  icon?: string;
  /** Shown in red, for something that removes. */
  danger?: boolean;
  /** Makes it a switch, ticked when `true`; while `false` it shows its `icon`, if it has one. */
  checked?: boolean;
  onSelect: () => void;
}

/** A button of yours on the widget's toolbar; see `ChartWidget.addToolbarButton`. */
export interface ToolbarButtonSpec {
  /** Tells your buttons apart (`data-host-button` on the element). */
  id: string;
  /** Its accessible name and tooltip. */
  label: string;
  /** A built-in icon's name, or an element of your own (an `<svg>`, say). */
  icon?: string | Element;
  /** Text after the icon. Without an icon or text the label shows. */
  text?: string;
  /**
   * With the chart controls on the left, or the panel buttons on the right.
   * Default `'right'`. Either side folds under the toolbar's "more" menu when
   * it runs out of room (a narrow widget folds them all), the left ones last.
   */
  side?: 'left' | 'right';
  /** A switch that shows pressed while on (see `setActive`). */
  toggle?: boolean;
  /**
   * Called with your button. Picked from the toolbar's "more" menu, the
   * button is folded and has no size, so a popover placed from it would open
   * at the widget's corner. Place it from "more" then:
   * `button.getClientRects().length === 0 ? button.closest('.tcw-toolbar')?.querySelector('.tcw-toolbar-more') : button`.
   */
  onClick: (button: HTMLButtonElement) => void;
}

export interface ToolbarButtonHandle {
  readonly element: HTMLButtonElement;
  /** Show a `toggle` button as on or off. */
  setActive(on: boolean): void;
  setText(text: string): void;
  remove(): void;
}

/** A keyboard shortcut of yours; see `ChartWidget.addHotkey`. */
export interface HotkeySpec {
  /** `'Alt+N'`, `'Shift+R'`, `'Ctrl+Shift+K'` (Ctrl is Cmd on a Mac) or one key (`'F2'`). */
  keys: string;
  /** What it does, in the shortcut sheet (`?`). */
  label: string;
  onPress: (event: KeyboardEvent) => void;
}

export interface HotkeyHandle {
  remove(): void;
}

/** A menu button of yours on the widget's toolbar; see `ChartWidget.addToolbarDropdown`. */
export interface ToolbarDropdownSpec {
  /** Tells your buttons apart (`data-host-button` on the element). */
  id: string;
  /** Its accessible name and tooltip, and its text without an icon or `text`. */
  label: string;
  /** A built-in icon's name, or an element of your own. */
  icon?: string | Element;
  /** Text after the icon. */
  text?: string;
  /**
   * With the chart controls on the left, or the panel buttons on the right.
   * Default `'right'`. Either side folds under the toolbar's "more" menu when
   * it runs out of room (a narrow widget folds them all), the left ones last.
   */
  side?: 'left' | 'right';
  /** The menu's entries, asked for each time it opens. */
  items: () => readonly WidgetMenuItem[];
}

export interface ToolbarDropdownHandle {
  readonly element: HTMLButtonElement;
  setText(text: string): void;
  remove(): void;
}

/** A button of yours on the drawing sidebar; see `ChartWidget.addSidebarButton`. */
export interface SidebarButtonSpec {
  /** Tells your buttons apart (`data-host-button` on the element). */
  id: string;
  /** Its accessible name and tooltip. */
  label: string;
  /** A built-in icon's name, or an element of your own (an `<svg>`, say). */
  icon: string | Element;
  /** A switch that shows pressed while on (see `setActive`). */
  toggle?: boolean;
  onClick: (button: HTMLButtonElement) => void;
}

export interface SidebarButtonHandle {
  readonly element: HTMLButtonElement;
  /** Show a `toggle` button as on or off. */
  setActive(on: boolean): void;
  remove(): void;
}

/** An item of yours on the status bar; see `ChartWidget.addStatusBarItem`. */
export interface StatusBarItemSpec {
  /** Tells your items apart (`data-host-item` on the element). */
  id: string;
  text: string;
  /** Its tooltip, and its accessible name with the text. */
  label?: string;
  /** After the range presets on the left, or before the market's status on the right. Default `'right'`. */
  side?: 'left' | 'right';
  /** Makes it a button. */
  onClick?: (item: HTMLButtonElement) => void;
}

export interface StatusBarItemHandle {
  readonly element: HTMLElement;
  setText(text: string): void;
  remove(): void;
}

/**
 * Places for anything of yours (`ChartWidget.getSlot`): beside the toolbar's
 * chart controls or its panel buttons, under the drawing sidebar's switches,
 * on the status bar's left or right, or over the chart (a layer that lets
 * the pointer through; give your elements `pointer-events: auto`).
 */
export type WidgetSlot = 'toolbar.left' | 'toolbar.right' | 'sidebar' | 'statusBar.left' | 'statusBar.right' | 'chart';

export interface WidgetLayoutsOptions {
  /** Where the layouts are kept: your server, say. Default: `localStorageLayouts()`. */
  storage?: import('../state/layoutStorage.js').LayoutStorage;
  /** Save the open layout by itself as it changes. Default `true`. */
  autoSave?: boolean;
  /** How long changes settle before an auto-save. Default 1500 ms. */
  debounceMs?: number;
  /** Open the layout saved last when the widget starts. Default `false`. */
  openLast?: boolean;
}

export interface ActiveIndicatorInfo {
  id: string;
  /** Chip label: short name plus the main parameters, e.g. "EMA 20". */
  label: string;
}

export interface WidgetState {
  symbol: string;
  timeframe: TimeFrame;
  chartType: ChartType;
  isDark: boolean;
  /**
   * One entry per indicator instance (several EMAs can be on at once): by
   * instance id, its indicator's id and its label.
   */
  activeIndicators: Map<string, ActiveIndicatorInfo>;
  activeTool: DrawingToolType | null;
  magnetEnabled: boolean;
  /** The magnet snaps always, not only near a price (with `magnetEnabled`). */
  magnetStrong: boolean;
  /** The eraser is on: a click on a drawing removes it. */
  eraser: boolean;
  /** The zoom tool waits for a box to zoom into. */
  zoomArea: boolean;
  /** Keep the drawing tool after each drawing. */
  stayInDrawing: boolean;
  connectionState: string;
  connectionMessage: string;
}

export interface ToolbarConfig {
  symbols: string[];
  /** Every timeframe on offer, shortest first; the menu lists them all. */
  timeframes: { label: string; value: TimeFrame; custom?: boolean }[];
  /** The ones shown as buttons. Defaults to all of `timeframes`. */
  timeframeFavorites?: TimeFrame[];
  chartTypes: { label: string; value: ChartType }[];
}

export interface ToolbarCallbacks {
  onSymbolClick: () => void;
  /** The symbol info button: shown only when given. */
  onSymbolInfo?: () => void;
  onTimeframe: (tf: TimeFrame) => void;
  /** Pin or unpin a timeframe; enables the timeframe menu. */
  onToggleTimeframeFavorite?: (tf: TimeFrame) => void;
  /** Add a typed interval ("7m", "90", "2h"); false when it isn't one. Shows the custom-interval field. */
  onAddTimeframe?: (text: string) => boolean;
  /** Remove a custom interval from the menu. */
  onRemoveTimeframe?: (tf: TimeFrame) => void;
  onChartType: (type: ChartType) => void;
  /** The Indicators button was pressed: open the indicators dialog. */
  onIndicators: () => void;
  /** The camera was pressed: what it opens goes under `anchor` (the button, or "more" where it is folded). */
  onScreenshot: (anchor: HTMLElement) => void;
  onSettings: () => void;
  onToggleTheme: () => void;
  onToggleReplay?: () => void;
  onToggleAlerts?: () => void;
  onToggleObjects?: () => void;
  /** Open or shut the watchlist: given when the widget has one. */
  onToggleWatchlist?: () => void;
  onToggleAccount?: () => void;
  /** The layouts button was pressed: open its menu under it. */
  onLayouts?: (anchor: HTMLElement) => void;
  onBracket?: (side: 'buy' | 'sell') => void;
  onToggleLadder?: () => void;
  /** Turn instant orders on or off: a ticked entry of the Trade menu. */
  onToggleInstant?: () => void;
  /** A new order from the order ticket: in the Trade menu. */
  onOrderTicket?: () => void;
  /** Compare another symbol: the Compare button, beside Indicators. */
  onCompare?: () => void;
  /** Undo and redo on the toolbar: shown when both are given. */
  onUndo?: () => void;
  onRedo?: () => void;
  /** Shown only when given (and the browser allows fullscreen). */
  onToggleFullscreen?: () => void;
}

export interface SidebarConfig {
  drawingToolGroups: DrawingToolGroupDef[];
  /** Initially pinned tools shown in the favorites strip. */
  favorites?: DrawingToolType[];
  /** Each tool's shortcut, written in its menu row ("Alt+T"). */
  shortcuts?: Partial<Record<DrawingToolType, string>>;
}

export interface SidebarCallbacks {
  onDrawingTool: (tool: DrawingToolType) => void;
  onCancelDrawing: () => void;
  /** Omitted when the magnet is switched off (`features.drawingMagnet: false`). On and off, at the strength last chosen. */
  onToggleMagnet?: () => void;
  /** The magnet's menu (weak, strong), under its button. */
  onMagnetMenu?: (anchor: HTMLElement) => void;
  onToggleEraser?: () => void;
  onToggleZoomArea?: () => void;
  onToggleFavorite?: (tool: DrawingToolType) => void;
  /** A cursor kind picked from the cursor button's menu: the menu shows when given. */
  onCrosshairCursor?: (kind: import('@tradecanvas/commons').CrosshairCursor) => void;
  /** The trash button, pressed: it opens a menu of what to remove beside `anchor`. */
  onClear: (anchor: HTMLElement) => void;
  /** Lock (true) or unlock every drawing: the button shows when given. */
  onLockAll?: (locked: boolean) => void;
  /** The lock button's menu (drawings, positions and orders, all), under it. */
  onLockMenu?: (anchor: HTMLElement) => void;
  /** Hide (true) or show every drawing: the button shows when given. */
  onHideAll?: (hidden: boolean) => void;
  /** The hide button's menu (drawings, indicators, positions and orders, all), under it. */
  onHideMenu?: (anchor: HTMLElement) => void;
  onToggleStyle?: () => void;
  onToggleStayInDrawing?: () => void;
  /** Show or hide the favorites bar floating over the chart. */
  onToggleFavoritesBar?: () => void;
}

/** Style keys to set on the user's layer; null takes one away (back to the theme's, or the part's own). */
export type SettingsStylePatch = import('@tradecanvas/commons').ChartStyleOverridesPatch;

export interface SettingsCallbacks {
  onChange: (patch: Partial<ChartSettingsState>) => void;
  /** What a style key reads back now (null: not set, left to the part itself). */
  styleValue: (key: import('@tradecanvas/commons').ChartStyleKey) => string | number | boolean | null;
  onStyleChange: (patch: SettingsStylePatch) => void;
  onReset: () => void;
  /** OK: keep what was changed. */
  onClose: () => void;
  /** Cancel (Escape, the close button, a click outside): put back what was changed since the settings opened. */
  onCancel?: () => void;
  /** The chart templates of the Template menu; without them it only resets. */
  templates?: {
    list: () => readonly string[];
    apply: (name: string) => void;
    remove: (name: string) => void;
    /** Save the chart's look as a template, asking for its name. */
    save: () => void;
  };
}

/**
 * The Chart Settings that aren't the look (the look, its colours, lines and
 * dashes, is the chart's style keys, on the user's layer): what
 * `ChartWidget.getSettings` reads and `setSettings` takes.
 */
export interface ChartSettingsState {
  /** The grid's lines. */
  gridVisible: boolean;
  /** The volume bars under the price. */
  volumeVisible: boolean;
  /** The volume profile at the right of the plot. */
  volumeProfileVisible: boolean;
  /** The Market Profile (TPO). */
  marketProfileVisible: boolean;
  /** A Market Profile for each session, not one for all the bars on screen. */
  marketProfileSplit: boolean;
  /** The Market Profile's rows as letters, one per period. */
  marketProfileLetters: boolean;
  /** Rows in the Market Profile, 8 to 200. */
  marketProfileBuckets: number;
  /** The Market Profile's opacity, 0.05 to 1. */
  marketProfileOpacity: number;
  /** The order book's liquidity heatmap (with depth from `setDepth`). */
  depthHeatmapVisible: boolean;
  /** The liquidity heatmap's opacity, 0.1 to 1. */
  depthHeatmapOpacity: number;
  /** Shade the hours outside the regular session. */
  sessionShadingVisible: boolean;
  /** Mark the swing highs and lows. */
  pivotMarkersVisible: boolean;
  /** Bars on each side a swing must stand above or below, 2 to 20. */
  pivotStrength: number;
  /** Name the swings as structure: HH, HL, LH, LL. */
  pivotStructureLabels: boolean;
  /** The prior period's levels: its high, low and close (PDH, PDL, PDC). */
  periodLevelsVisible: boolean;
  /** The period those levels are of. */
  periodLevelsPeriod: 'day' | 'week';
  /** The OHLCV legend at the top left. */
  legendVisible: boolean;
  /** The time left in the bar, on the price scale. */
  barCountdown: boolean;
  /** Tag each indicator line's latest value on its scale. */
  indicatorValueLabels: boolean;
  /** Move the price scale's tags apart where they would cover one another (`features.alignAxisLabels`). */
  alignAxisLabels: boolean;
  /** The price scale is logarithmic: kept with `scaleMode`. */
  logScale: boolean;
  /** The price scale: regular, logarithmic, percent from the first bar on screen, or indexed to 100. */
  scaleMode: PriceScaleMode;
  /** The price scale fits the bars on screen; a drag on the axis turns it off. */
  autoScale: boolean;
  /** The price scale is fitted to the bars alone: indicators and compare lines on it may run off the plot. */
  scalePriceOnly: boolean;
  /** Price scale upside down. */
  invertScale: boolean;
  /** A price scale on the left too (it carries overlays put on it, else mirrors the price scale). */
  leftPriceScale: boolean;
  /**
   * Where compare lines at their own prices go (`chart.setCompareScale`):
   * each by its prices (`'auto'`), all on the left scale, or all on the price scale.
   */
  compareScale: import('../model/comparePlacement.js').CompareScale;
  /** The crosshair follows the pointer (`'normal'`), snaps to the bars' prices (`'magnet'`) or is hidden. */
  crosshairMode: 'normal' | 'magnet' | 'hidden';
  /** What the pointer looks like over the chart: the cross, a dot, or the arrow with no lines. The viewer's own. */
  crosshairCursor: import('@tradecanvas/commons').CrosshairCursor;
  /** The number format, a locale tag (`'de-DE'`): the viewer's own. */
  numberLocale: string;
  /**
   * The time zone: `'local'` (the browser's), `'exchange'` (the symbol's),
   * an IANA zone (`'America/New_York'`), or minutes east of UTC as a string.
   * The viewer's own.
   */
  timezone: string;
  /** Lines at the highest high and lowest low on screen. */
  highLowLines: boolean;
  /** The main series (bars, candles, line) shown. */
  mainSeriesVisible: boolean;
  /** Bars outside the symbol's regular hours shown (pre- and post-market). */
  extendedHours: boolean;
  /**
   * Renko box, Line Break lines, Kagi reversal, Point & Figure box and
   * reversal, range. `getSettings()` lists only the types set: one at its
   * defaults is left out.
   */
  chartTypeOptions: ChartTypeOptions;
}

export interface DrawingToolGroupDef {
  label: string;
  tools: {
    label: string;
    value: DrawingToolType;
    /**
     * A heading put over this tool and the ones after it in the group's menu,
     * for a group that gathers several kinds (Lines: lines, horizontal and
     * vertical, channels). A menu with headings shows no name over them all.
     */
    heading?: string;
  }[];
  /**
   * Groups with the same section sit together in the sidebar, with a divider
   * between one section and the next. Groups without one get no divider.
   */
  section?: string;
}

/** A panel of the widget's dock, beside the chart (in a sheet on a phone). */
export type WidgetPanel = 'watchlist' | 'alerts' | 'objectTree' | 'dataWindow' | 'symbolInfo' | 'orderTicket' | 'depthLadder' | 'tape';

/** A panel of the dock: a built-in one, or the id of a page you added with `addDockPage`. */
export type DockPanelId = WidgetPanel | (string & {});

/** A page of your own in the widget's dock; see `ChartWidget.addDockPage`. */
export interface DockPageSpec {
  /**
   * Tells it apart: `openPanel(id)` opens it, `getOpenPanel()` and
   * `onPanelChange` report it. Not a built-in panel's id, nor another page's.
   */
  id: string;
  /** Its rail button's accessible name and tooltip, and its header's title. */
  label: string;
  /** Its rail button's icon: a built-in icon's name, or an element of your own (an `<svg>`, say). */
  icon: string | Element;
  /**
   * What the page shows, under the dock's header. It is moved into the dock,
   * hidden until the page opens, and taken out again by `remove()`. The
   * widget's `--tcw-*` tokens (colours, type, spacing) apply inside it.
   */
  element: HTMLElement;
  /** Called each time the page opens, once it has its size: draw what needs it then. */
  onShow?: () => void;
  /** Called each time it shuts, or another panel opens in its place. */
  onHide?: () => void;
}

export interface DockPageHandle {
  /** Take the page away, shutting it first if it is open. Its id is free again. */
  remove(): void;
}

/**
 * A kind of order as the exchange names it, for the order ticket: `{ code: 'ATO', type: 'market' }`.
 * `type` is the kind the chart knows it as, which decides whether the ticket asks a price for it
 * and how it is drawn; `code` goes with the order as `exchangeType`, for the broker.
 */
export interface BrokerOrderKind {
  /** The exchange's name for it: `LO`, `ATO`, `ATC`, `MTL`, `MOK`… */
  code: string;
  /** What the ticket calls it. Unset: its code. */
  label?: string;
  type: 'market' | 'limit' | 'stop' | 'stopLimit';
  /** The times in force this kind takes, over the rules' own. */
  timesInForce?: readonly ('gtc' | 'day' | 'gtd' | 'ioc' | 'fok')[];
}

/**
 * What a broker takes for the symbol and the session now. An exchange's preset (`setMarket`)
 * has its price steps and its lot; these are the broker's own, they stand over it, and they
 * change with no release of the library: `widget.setOrderRules` as the session or the board does.
 */
export interface BrokerOrderRules {
  /** The kinds of order, in place of Market, Limit, Stop and Stop-limit. Unset or empty: those four. */
  orderKinds?: readonly BrokerOrderKind[];
  /** The times in force taken. Unset: all a kind of order has. */
  timesInForce?: readonly ('gtc' | 'day' | 'gtd' | 'ioc' | 'fok')[];
  /** The lot, over the market's `volumeUnit`. */
  lot?: number;
}
