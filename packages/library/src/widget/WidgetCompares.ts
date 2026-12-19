import type { DataAdapter, IndicatorIntervalRead, OHLCBar, TimeFrame } from '@tradecanvas/commons';
import { intervalReadKey, tickerOf, timeframeToMs } from '@tradecanvas/commons';
import { timeframeLabel } from './widgetTimeframes.js';
import { barsBefore, comparedEntries, compareWayOptions, indicatorWay, isCompareWay, withOlderBars, type CompareWay, type PercentCompare } from './widgetCompare.js';
import { withResampling } from '@tradecanvas/core';
import { compareModeForScale } from '../model/compareMode.js';
import { fill } from './i18n.js';
import type { ChartWidget } from './ChartWidget.js';

/**
 * Distinct line colours for comparison overlays, cycled by add order. Each
 * keeps 3:1 on both the dark ink and the light paper, as the palette's marks
 * do, and the first is none of the indicators' first colours (the blue of a
 * first EMA, a drawing and an alert).
 */
export const COMPARE_COLORS: readonly string[] = ['#b552c9', '#1398a8', '#d4622b', '#e25592', '#6f7a8c', '#3e9a4f'];
/** The most bars at another interval fetched for an indicator that reads them: a year of minutes is half a million. */
const MOST_INTERVAL_BARS = 100_000;
/** How often, at most, the live bar's lower bars are fetched again, ms: only while the chart's live bar moves. */
const LOWER_FOLLOW_MS = 5_000;
/** The most lower bars one such fetch asks for: a day's minutes and more. */
const MOST_FOLLOW_BARS = 2_000;

/** What the compares read of the widget around them, and ask of it. */
export interface ComparesHost {
  readonly adapter: ChartWidget['adapter'];
  readonly chart: ChartWidget['chart'];
  readonly destroyed: ChartWidget['destroyed'];
  readonly featureState: ChartWidget['featureState'];
  readonly options: ChartWidget['options'];
  refreshObjects: ChartWidget['docking']['refreshObjects'];
  refreshScaleSwitches: ChartWidget['chartSettings']['refreshScaleSwitches'];
  say: ChartWidget['say'];
  scheduleLegend: ChartWidget['legend']['scheduleLegend'];
  readonly settings: ChartWidget['settings'];
  readonly settingsState: ChartWidget['chartSettings']['settingsState'];
  showScaleMode: ChartWidget['chartSettings']['showScaleMode'];
  shownSettings: ChartWidget['chartSettings']['shownSettings'];
  readonly state: ChartWidget['state'];
  symbolEntries: ChartWidget['symbolEntries'];
  readonly symbolLoads: ChartWidget['symbolLoads'];
  readonly symbolSearch: ChartWidget['symbolSearch'];
  symbolSearchFn: ChartWidget['symbolSearchFn'];
  readonly t: ChartWidget['t'];
  withSymbolSearch: ChartWidget['withSymbolSearch'];
}

/**
 * The symbols compared with the chart's: the compare dialog, their bars fetched at the chart's
 * interval and deepened as the chart pages back, the indicators drawing them, the percent scale
 * they hold, and the symbols the chart's indicators read.
 */
export class WidgetCompares {
  constructor(private readonly host: ComparesHost) {}

  compares: PercentCompare[] = [];

  /** How the compare dialog adds a symbol: the way picked last. */
  private compareWay: CompareWay = 'percent';

  /** The compares being shown another way, by id, while the bars for it come. */
  private readonly changingWay = new Set<string>();

  /** Symbols whose bars are on the way to be compared in percent. */
  private readonly comparesLoading = new Set<string>();

  /**
   * Set by the first percent compare, cleared when the last one goes or the
   * user picks a scale meanwhile: while set, a regular price scale reads in
   * percent, as the compare lines do (`effectiveScaleMode`). Never saved.
   */
  compareScaleHeld = false;

  /** The latest round of percent compare fetches: an older round's answers are dropped. */
  private compareFetchSeq = 0;
  /** Each read at another interval's last fetch, by its key: the symbol and the interval on screen it was for. */
  private readonly intervalLoads = new Map<string, string>();

  /** The next round of fetching the live bar's lower bars, while one waits. */
  private followTimer: ReturnType<typeof setTimeout> | null = null;
  /** The chart's live bar as the last round found it: a quiet market fetches nothing. */
  private followedBar = '';
  /** The reads whose live bar's lower bars are on their way. */
  private readonly following = new Set<string>();

  /** The percent compares' older stretches are on their way; `compareOlderAgain`: more pages came meanwhile. */
  private compareOlderBusy = false;

  private compareOlderAgain = false;

  /** Older bars asked no stretch of a compare whose bars were still at another interval: a round once they come. */
  private compareOlderPassed = false;

  async handleAddCompare(): Promise<void> {
    if (!this.host.featureState.compare) return;
    if (!this.host.adapter) {
      this.host.say(this.host.t('toast.compareNeedsAdapter'), 'error');
      return;
    }
    this.host.withSymbolSearch(() => this.host.featureState.compare, (search) => search.openCompare({
      symbols: this.host.symbolEntries(),
      current: this.host.state.symbol,
      search: this.host.symbolSearchFn(),
      ways: compareWayOptions(this.host.t),
      way: this.compareWay,
      compared: this.comparedNow(),
      onAdd: (symbol, way) => {
        if (!isCompareWay(way)) return;
        this.compareWay = way;
        void this.addCompareSymbol(symbol, way);
      },
      onRemove: (id) => this.removeCompared(id),
    }));
  }

  /** What is compared with the chart's symbol now, as the compare dialog lists it. */
  comparedNow(): ReturnType<typeof comparedEntries> {
    const ownPanes = new Set(this.host.chart.getIndicatorPanes().flatMap((p) => p.instanceIds));
    return comparedEntries(this.compares, this.host.chart.getActiveIndicators(), ownPanes, this.host.t);
  }

  /** The compare dialog's list, after something was compared or taken off. */
  refreshCompareDialog(): void {
    if (this.host.symbolSearch?.isComparing()) this.host.symbolSearch.setCompared(this.comparedNow());
  }

  /**
   * Compare with another symbol: its percent change on the price scale
   * (`'percent'`, the default), its price on a scale of its own (`'scale'`)
   * or in a pane of its own (`'pane'`), the spread or ratio of this symbol
   * to it (`'spread'`, `'ratio'`), or how they correlate, by price or by
   * bar-to-bar returns (`'correlation'`, `'correlationLog'`). Its bars come
   * through the adapter, first, in every way: when the fetch fails or finds
   * no bars at the chart's interval, nothing is added and a toast says why.
   */
  async addCompareSymbol(symbol: string, way: CompareWay = 'percent'): Promise<void> {
    await this.addCompare(symbol, way);
  }

  /** `addCompareSymbol`, saying whether the compare was added; `fetched`: its bars, fetched already. */
  private async addCompare(symbol: string, way: CompareWay, fetched?: OHLCBar[]): Promise<boolean> {
    if (!this.host.adapter) {
      this.host.say(this.host.t('toast.compareNeedsAdapter'), 'error');
      return false;
    }
    if (way !== 'percent') return this.addCompareIndicator(this.host.adapter, symbol, way, fetched);
    // The chart takes no compare lines: none to list, nor a scale to hold for them.
    if (this.host.chart.getFeatures()?.compareSymbols === false) return false;
    // On the chart already, or its bars on the way (picked twice in a row).
    if (this.compares.some((c) => c.symbol === symbol) || this.comparesLoading.has(symbol)) return false;
    const id = `cmp_${symbol}`;
    this.comparesLoading.add(symbol);
    try {
      const bars = fetched ?? await this.fetchCompareBars(this.host.adapter, symbol);
      if (!bars || this.compares.some((c) => c.symbol === symbol)) return false;
      // They come at the interval on screen.
      const timeframe = this.host.state.timeframe;
      const color = COMPARE_COLORS[this.compares.length % COMPARE_COLORS.length];
      // The line is named by its ticker, as the toolbar names a symbol.
      this.host.chart.addCompareSymbol(id, tickerOf(symbol), bars, color);
      this.compares = [...this.compares, { id, symbol, color, bars, timeframe }];
      if (this.compares.length === 1) {
        // A regular scale reads in percent for it, where each line is its
        // symbol's change from the first bar on screen, so symbols of any
        // price (BTC beside a $2 coin) read on one scale. On a scale of
        // prices the user keeps (a log one), each line is at its own price.
        // The chart sets the way when the hold changes its scale; set here
        // too for a scale the hold leaves as it is (log, percent, indexed,
        // a chart type that draws no lines), and over one the host set.
        this.holdCompareScale(true);
        this.host.chart.setCompareMode(compareModeForScale(this.host.chart.getScaleMode()));
      }
      this.host.scheduleLegend();
      this.host.refreshObjects();
      this.refreshCompareDialog();
      this.host.say(fill(this.host.t('toast.comparing'), { symbol: tickerOf(symbol) }));
      return true;
    } finally {
      this.comparesLoading.delete(symbol);
    }
  }

  /**
   * The way a compare (a line's id or an indicator's) is shown, and its
   * symbol; null for a line the host drew or any other indicator.
   */
  compareOf(id: string): { symbol: string; way: CompareWay } | null {
    const line = this.compares.find((c) => c.id === id);
    if (line) return { symbol: line.symbol, way: 'percent' };
    const ind = this.host.chart.getActiveIndicators().find((i) => i.instanceId === id);
    const symbol: unknown = ind?.params?.symbol;
    if (!ind || typeof symbol !== 'string' || !symbol) return null;
    const ownPane = this.host.chart.getIndicatorPanes().some((p) => p.instanceIds.includes(id));
    const way = indicatorWay(ind, ownPane);
    return way ? { symbol, way } : null;
  }

  /**
   * Show a compare in another way (from the legend's menu): added the new
   * way first, so a symbol whose bars don't come stays as it was.
   */
  async changeCompareWay(id: string, way: CompareWay): Promise<void> {
    const now = this.compareOf(id);
    const adapter = this.host.adapter;
    if (!now || now.way === way || !adapter || this.changingWay.has(id)) return;
    // One change at a time: a second pick while the bars come would add the new way twice.
    this.changingWay.add(id);
    try {
      const bars = await this.fetchCompareBars(adapter, now.symbol);
      // Taken off, or shown another way, while they came: nothing to change any more.
      const still = this.compareOf(id);
      if (!bars || still?.symbol !== now.symbol || still.way !== now.way) return;
      // Shown that way already (beside this one): this one gives way to it, not a second of it.
      if (this.shownAs(now.symbol, way) || await this.addCompare(now.symbol, way, bars)) this.removeCompared(id);
    } finally {
      this.changingWay.delete(id);
    }
  }

  /** Whether `symbol` is compared in `way` already, a line or an indicator. */
  private shownAs(symbol: string, way: CompareWay): boolean {
    const ids = [...this.compares.map((c) => c.id), ...this.host.chart.getActiveIndicators().map((i) => i.instanceId)];
    return ids.some((other) => {
      const shown = this.compareOf(other);
      return shown?.symbol === symbol && shown.way === way;
    });
  }

  /** Draw a compare line of the widget's in another colour. */
  setCompareColor(id: string, color: string): void {
    this.host.chart.setCompareColor(id, color);
    this.compares = this.compares.map((c) => (c.id === id ? { ...c, color } : c));
    this.host.scheduleLegend();
  }

  /**
   * A compare that is an indicator (on its own scale or pane, a spread, a
   * correlation), its bars first, as the percent way does. A symbol the feed
   * can't serve at this interval then adds nothing, rather than an empty
   * line that stays in the chart's saves. The bars go to the chart before
   * the indicator, so it finds them there and asks for none.
   */
  private async addCompareIndicator(adapter: DataAdapter, symbol: string, way: Exclude<CompareWay, 'percent'>, fetched?: OHLCBar[]): Promise<boolean> {
    const bars = fetched ?? await this.fetchCompareBars(adapter, symbol);
    if (!bars) return false;
    this.host.chart.setSymbolSeries(symbol, bars);
    return this.addIndicatorFor(symbol, way) !== null;
  }

  /** The indicator that shows `symbol` in `way`; null when the chart took none. */
  private addIndicatorFor(symbol: string, way: Exclude<CompareWay, 'percent'>): string | null {
    const chart = this.host.chart;
    // The pane way is an indicator of its own: a price-pane line can't open a pane.
    if (way === 'scale') return chart.addIndicator('compareSymbol', { symbol }, 'bottom', { scale: 'left' });
    if (way === 'pane') return chart.addIndicator('compareSymbolPane', { symbol });
    if (way === 'correlation') return chart.addIndicator('correlation', { symbol });
    if (way === 'correlationLog') return chart.addIndicator('correlationlog', { symbol });
    return chart.addIndicator('spread', { symbol, mode: way });
  }

  /**
   * The other symbol's bars at the chart's interval, for a compare about to
   * be added: fetched again when the interval changed while they loaded, so
   * they are checked, and added, at the one on screen. Null, with a toast,
   * when they fail or there are none.
   */
  private async fetchCompareBars(adapter: DataAdapter, symbol: string): Promise<OHLCBar[] | null> {
    for (;;) {
      const timeframe = this.host.state.timeframe;
      let bars: OHLCBar[] | null = null;
      let failure: unknown = null;
      try {
        bars = await withResampling(adapter).fetchHistory(symbol, timeframe, this.compareDepth());
      } catch (err: unknown) {
        failure = err;
      }
      if (this.host.destroyed) return null;
      // Another interval picked meanwhile: its bars instead. Only a pick made during a fetch asks again.
      if (timeframe !== this.host.state.timeframe) continue;
      if (bars && bars.length > 0) return bars;
      // An empty answer is no failure: the feed has no bars of it at this interval, and another may have some.
      if (failure === null) this.host.say(fill(this.host.t('toast.compareNoBars'), { symbol: tickerOf(symbol), interval: timeframeLabel(timeframe) }), 'error');
      else this.sayCompareFailed(symbol, failure);
      return null;
    }
  }

  /** The other symbol's bars didn't come: the adapter's reason, or that they failed. */
  private sayCompareFailed(symbol: string, err?: unknown): void {
    this.host.say(`${tickerOf(symbol)}: ${err instanceof Error ? err.message : this.host.t('toast.loadFailed')}`, 'error');
  }

  /** Take a compare off, an overlay or an indicator, as the compare dialog and Objects do. */
  removeCompared(id: string): void {
    if (this.compares.some((c) => c.id === id)) this.handleRemoveCompare(id);
    else this.host.chart.removeIndicator(id);
  }

  handleRemoveCompare(id: string): void {
    this.host.chart.removeCompareSymbol(id);
    this.compares = this.compares.filter((c) => c.id !== id);
    if (this.compares.length === 0) this.holdCompareScale(false);
    this.host.scheduleLegend();
    this.host.refreshObjects();
    this.refreshCompareDialog();
  }

  /** A compare line the host added on the chart itself: the widget holds no scale nor list for it. */
  removeHostCompare(id: string): void {
    this.host.chart.removeCompareSymbol(id);
    this.host.scheduleLegend();
  }

  /** `id` is a symbol compared in percent (a line, not an indicator). */
  isPercentCompare(id: string): boolean {
    return this.compares.some((c) => c.id === id);
  }

  /**
   * How many bars of another symbol to fetch: as many as the chart has (it
   * may have paged older ones in), so a compare starts where the chart does.
   */
  private compareDepth(): number {
    return Math.max(this.host.chart.getData().length, this.host.options.historyLimit ?? 500);
  }

  /**
   * Percent compares hold a regular price scale in percent: the user's has
   * not been picked meanwhile, and the chart draws their lines (Renko, Kagi
   * and the like draw none).
   */
  holdsPercentScale(): boolean {
    return this.compareScaleHeld && this.compares.length > 0 && this.host.settingsState.scaleMode === 'regular'
      && this.host.chart.isTimeAligned();
  }

  /** The first percent compare holds the scale in percent; the last one gone lets it go. */
  private holdCompareScale(held: boolean): void {
    if (held === this.compareScaleHeld) return;
    this.compareScaleHeld = held;
    this.showHeldScale();
  }

  /** The scale a hold of percent compares puts on screen, in the status bar and in the settings. */
  showHeldScale(): void {
    this.host.showScaleMode();
    this.host.refreshScaleSwitches();
    this.host.settings?.refresh(this.host.shownSettings());
  }

  /**
   * Bars of a symbol the chart's indicators read (a compare on its own
   * scale, a spread), at the chart's interval. A later interval wins.
   */
  async loadSymbolSeries(symbol: string): Promise<void> {
    if (!this.host.adapter) {
      this.host.say(this.host.t('toast.compareNeedsAdapter'), 'error');
      return;
    }
    const timeframe = this.host.state.timeframe;
    const seq = (this.host.symbolLoads.get(symbol) ?? 0) + 1;
    this.host.symbolLoads.set(symbol, seq);
    // Only the latest fetch of a symbol, at the interval on screen, answers.
    const stale = () => this.host.destroyed || timeframe !== this.host.state.timeframe || this.host.symbolLoads.get(symbol) !== seq;
    try {
      const bars = await withResampling(this.host.adapter).fetchHistory(symbol, timeframe, this.compareDepth());
      if (stale()) return;
      this.host.chart.setSymbolSeries(symbol, bars);
    } catch (err: unknown) {
      if (stale()) return;
      // Keep what the chart had; an indicator on the symbol may ask again.
      this.host.chart.setSymbolSeries(symbol, this.host.chart.getSymbolSeries(symbol));
      this.sayCompareFailed(symbol, err);
    }
  }

  /**
   * Bars at another interval an indicator reads (`request.lower`, a
   * plugin's `intervalsOf`), of the chart's symbol or another, as far back
   * as the chart's bars go; then the live bar's again as it moves
   * (`followLowerBars`). A later fetch of the same read, a new interval on
   * screen or another symbol shown wins.
   */
  async loadIntervalSeries(read: IndicatorIntervalRead): Promise<void> {
    const { adapter } = this.host;
    if (!adapter) return;
    const { interval } = read;
    const timeframe = this.host.state.timeframe;
    const shown = this.host.state.symbol;
    const symbol = read.symbol ?? shown;
    // Keyed apart from the symbols' own loads: a read's key is never a symbol's name.
    const key = intervalReadKey(interval, read.symbol);
    // The same bars on their way, or here: asked again on a symbol switch, they are not fetched twice.
    const load = `${symbol}|${timeframe}`;
    if (this.intervalLoads.get(key) === load) return;
    this.intervalLoads.set(key, load);
    const seq = (this.host.symbolLoads.get(key) ?? 0) + 1;
    this.host.symbolLoads.set(key, seq);
    // Another symbol's bars stay its own whatever the chart shows; the chart's own are the symbol's it showed.
    const stale = () => this.host.destroyed || timeframe !== this.host.state.timeframe || (read.symbol === undefined && shown !== this.host.state.symbol) || this.host.symbolLoads.get(key) !== seq;
    try {
      const bars = await withResampling(adapter).fetchHistory(symbol, interval, this.intervalDepth(interval));
      if (stale()) return;
      this.host.chart.setIntervalSeries(interval, bars, read.symbol);
      this.armFollow();
    } catch (err: unknown) {
      if (stale()) return;
      // Asked again (a new interval on screen), it is fetched again.
      this.intervalLoads.delete(key);
      this.sayCompareFailed(symbol, err);
    }
  }

  /** The next round of `followLowerBars`, `LOWER_FOLLOW_MS` from now, unless one waits. */
  private armFollow(): void {
    if (this.followTimer !== null || this.host.destroyed) return;
    this.followTimer = setTimeout(() => {
      this.followTimer = null;
      void this.followLowerBars();
    }, LOWER_FOLLOW_MS);
  }

  /**
   * The lower bars of the chart's live bar fetched again, for the
   * indicators that read them (`request.lower`), and given the chart as
   * bars that go on (`updateIntervalSeries`): from the last one held to the
   * live bar's end. Only when the live bar moved since the last round, and
   * not in a replay. Rounds go on, `LOWER_FOLLOW_MS` apart, while any read
   * is made.
   */
  async followLowerBars(): Promise<void> {
    const { adapter, chart, state } = this.host;
    if (this.host.destroyed || !adapter) return;
    const reads = chart.getRequiredIntervals?.() ?? [];
    if (reads.length === 0) return;
    this.armFollow();
    const live = chart.getData().at(-1);
    const moved = live ? `${state.symbol}|${state.timeframe}|${live.time}|${live.close}|${live.volume ?? 0}` : '';
    if (!live || moved === this.followedBar || chart.isReplayActive()) return;
    this.followedBar = moved;
    await Promise.all(reads.map((read) => this.followRead(read, live.time + timeframeToMs(state.timeframe))));
  }

  /** One read's lower bars from the last held to `until`, the live bar's end; dropped when a fetch of it, an interval or a symbol came meanwhile. */
  private async followRead(read: IndicatorIntervalRead, until: number): Promise<void> {
    const { adapter, chart } = this.host;
    const held = chart.getIntervalSeries(read.interval, read.symbol)?.at(-1);
    const key = intervalReadKey(read.interval, read.symbol);
    if (!adapter || !held) return;
    if (this.following.has(key)) {
      // Still on its way: the next round asks again, though the live bar stays still.
      this.followedBar = '';
      return;
    }
    const timeframe = this.host.state.timeframe;
    const shown = this.host.state.symbol;
    const seq = this.host.symbolLoads.get(key);
    const stale = () => this.host.destroyed || timeframe !== this.host.state.timeframe || (read.symbol === undefined && shown !== this.host.state.symbol) || this.host.symbolLoads.get(key) !== seq;
    const span = Math.max(1, timeframeToMs(read.interval));
    const count = Math.max(2, Math.ceil((until - held.time) / span) + 1);
    if (count > MOST_FOLLOW_BARS) {
      // Too far behind for the latest bars to meet those held (a tab asleep): all of them again.
      this.intervalLoads.delete(key);
      await this.loadIntervalSeries(read);
      return;
    }
    this.following.add(key);
    try {
      const bars = await withResampling(adapter).fetchHistory(read.symbol ?? shown, read.interval, count);
      if (!stale()) chart.updateIntervalSeries(read.interval, bars, read.symbol);
    } catch {
      // The bars held stay, and the next round asks again, though the live bar stays still.
      this.followedBar = '';
    } finally {
      this.following.delete(key);
    }
  }

  /** As many bars at `interval` as cover the chart's bars, and no more than the most to fetch. */
  private intervalDepth(interval: TimeFrame): number {
    const ratio = timeframeToMs(this.host.state.timeframe) / Math.max(1, timeframeToMs(interval));
    return Math.min(MOST_INTERVAL_BARS, Math.ceil(this.compareDepth() * Math.max(1, ratio)));
  }

  /** Refetch every comparison overlay at the current symbol/timeframe. */
  async refetchCompares(): Promise<void> {
    // The symbols indicators read, at the new interval.
    for (const symbol of this.host.chart.getRequiredSymbols?.() ?? []) void this.loadSymbolSeries(symbol);
    // Bars at other intervals, as far back as the chart's go now.
    for (const read of this.host.chart.getRequiredIntervals?.() ?? []) void this.loadIntervalSeries(read);
    if (!this.host.adapter || this.compares.length === 0) return;
    // A comparison against the now-active symbol is redundant — drop it.
    const stale = this.compares.filter((c) => c.symbol === this.host.state.symbol);
    for (const c of stale) this.handleRemoveCompare(c.id);
    await this.refetchPercentCompares();
  }

  /** Each percent compare's bars again, as deep as the chart's, at its interval. The latest round wins. */
  private async refetchPercentCompares(): Promise<void> {
    if (!this.host.adapter || this.compares.length === 0) return;
    const seq = ++this.compareFetchSeq;
    const adapter = withResampling(this.host.adapter);
    // Each one's bars are on their way again.
    this.compares = this.compares.map((x) => ({ ...x, failedAt: undefined }));
    for (const c of this.compares) {
      const timeframe = this.host.state.timeframe;
      try {
        const bars = await adapter.fetchHistory(c.symbol, timeframe, this.compareDepth());
        if (this.host.destroyed || seq !== this.compareFetchSeq) return;
        if (this.isPercentCompare(c.id)) this.setCompareBars(c.id, bars, timeframe);
      } catch {
        // The stale overlay stays, and no older stretch waits for bars that aren't coming.
        if (!this.host.destroyed && seq === this.compareFetchSeq) this.compareFailedAt(c.id, timeframe);
      }
    }
    // Older bars that loaded meanwhile were fetched only as deep as the chart was before them.
    if (this.compareOlderPassed) {
      this.compareOlderPassed = false;
      void this.extendPercentCompares();
    }
  }

  /**
   * Older bars in: each percent compare's older stretch, so its line starts
   * where the chart does. One round at a time: pages that load meanwhile
   * get one more round, for what is missing by then.
   */
  async extendPercentCompares(): Promise<void> {
    if (this.compareOlderBusy) {
      this.compareOlderAgain = true;
      return;
    }
    this.compareOlderBusy = true;
    try {
      do {
        this.compareOlderAgain = false;
        await this.fetchOlderCompares();
      } while (this.compareOlderAgain && !this.host.destroyed);
    } finally {
      this.compareOlderBusy = false;
    }
  }

  /**
   * Each percent compare's bars before its first, as many as the chart has
   * before it; from a feed that can't page back, its bars again, as deep as
   * the chart's. A round of full fetches meanwhile (a new interval) drops them.
   */
  private async fetchOlderCompares(): Promise<void> {
    if (!this.host.adapter || this.compares.length === 0) return;
    const adapter = withResampling(this.host.adapter);
    const seq = this.compareFetchSeq;
    const timeframe = this.host.state.timeframe;
    for (const c of this.compares) {
      // Its bars still at the interval before: older ones at this interval would mix two in one line.
      // A round follows once they come, unless they failed to.
      if (c.timeframe !== timeframe) {
        if (c.failedAt !== timeframe) this.compareOlderPassed = true;
        continue;
      }
      const first = c.bars[0]?.time;
      if (first === undefined || c.atStart) continue;
      const missing = barsBefore(this.host.chart.getData(), first);
      if (missing === 0) continue;
      try {
        if (adapter.fetchHistoryBefore) {
          const older = await adapter.fetchHistoryBefore(c.symbol, timeframe, first, missing);
          if (this.host.destroyed || seq !== this.compareFetchSeq) return;
          this.prependCompareBars(c.id, older, timeframe);
        } else {
          const depth = this.compareDepth();
          const bars = await adapter.fetchHistory(c.symbol, timeframe, depth);
          if (this.host.destroyed || seq !== this.compareFetchSeq) return;
          this.deepenCompareBars(c.id, bars, depth, first, timeframe);
        }
      } catch { /* the line keeps the bars it has; the next page asks again */ }
    }
  }

  /**
   * A percent compare's bars fetched again `depth` deep, from a feed that
   * can't page back. Fewer than asked, or none older than `first`: the
   * feed's history starts there, and no page asks again.
   */
  private deepenCompareBars(id: string, bars: OHLCBar[], depth: number, first: number, timeframe: TimeFrame): void {
    if (!this.isPercentCompare(id)) return;
    this.setCompareBars(id, bars, timeframe);
    const atStart = bars.length < depth || !(bars[0].time < first);
    if (atStart) this.compares = this.compares.map((x) => (x.id === id ? { ...x, atStart: true } : x));
  }

  /** A percent compare's older bars in front of its own; none older: the feed's history starts there. */
  private prependCompareBars(id: string, older: readonly OHLCBar[], timeframe: TimeFrame): void {
    const c = this.compares.find((x) => x.id === id);
    if (!c) return;
    const bars = withOlderBars(c.bars, older);
    if (bars) this.setCompareBars(id, bars, timeframe);
    else this.compares = this.compares.map((x) => (x.id === id ? { ...x, atStart: true } : x));
  }

  /** A percent compare's line on new bars at `timeframe`, which may reach further back again. */
  private setCompareBars(id: string, bars: OHLCBar[], timeframe: TimeFrame): void {
    this.host.chart.updateCompareData(id, bars);
    this.compares = this.compares.map((x) => (x.id === id ? { ...x, bars, timeframe, atStart: false, failedAt: undefined } : x));
  }

  /** A percent compare's bars at `timeframe` didn't come: it keeps the ones it has. */
  private compareFailedAt(id: string, timeframe: TimeFrame): void {
    this.compares = this.compares.map((x) => (x.id === id ? { ...x, failedAt: timeframe } : x));
  }
}
