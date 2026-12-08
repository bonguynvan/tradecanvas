import type { DataSeries, IndicatorIntervalRead, OHLCBar, TimeFrame } from '@tradecanvas/commons';
import { intervalReadKey } from '@tradecanvas/commons';
import { SymbolSeriesStore, type IndicatorEngine } from '@tradecanvas/core';
import { SymbolRequests, type SymbolReaders } from './SymbolRequests.js';

/** What the reads are read off the indicators. */
export type IntervalReaders = Pick<IndicatorEngine, 'getActiveIndicators' | 'getIntervalsRead'>;

/** The read a key names. */
function readOf(key: string): IndicatorIntervalRead {
  const [symbol, interval] = JSON.parse(key) as [string | null, TimeFrame];
  return symbol === null ? { interval } : { interval, symbol };
}

/**
 * The bars at other intervals the indicators read (`intervalsOf`): those the
 * app gave (`setIntervalSeries`), and which of them the chart has asked for
 * (`intervalSeriesRequest`) and not been given yet, each once. The chart's
 * own symbol's are kept apart from any named. No DOM.
 */
export class IntervalReads {
  private readonly store = new SymbolSeriesStore();
  private readonly requests: SymbolRequests;

  constructor(readers: IntervalReaders) {
    // Each read is asked for and held under its key, as a symbol is.
    const byKey: SymbolReaders = {
      getActiveIndicators: () => readers.getActiveIndicators(),
      getSymbolsRead: (instanceId) => readers.getIntervalsRead(instanceId).map((read) => intervalReadKey(read.interval, read.symbol)),
    };
    this.requests = new SymbolRequests(byKey, this.store);
  }

  /** The bars given at `interval`, of `symbol` or the chart's own. */
  get(interval: TimeFrame, symbol?: string): DataSeries | undefined {
    return this.store.get(intervalReadKey(interval, symbol));
  }

  /** Bars given (null forgets them): the indicators that read them, to compute again. */
  set(interval: TimeFrame, bars: DataSeries | null, symbol?: string): string[] {
    const key = intervalReadKey(interval, symbol);
    this.store.set(key, bars);
    this.requests.given(key);
    return this.requests.readersOf(key);
  }

  /**
   * Bars that go on from those given: in time order, those from the first
   * one's time on take the place of the ones held (of two with one time,
   * the later given). The indicators that read them, to compute again.
   */
  update(interval: TimeFrame, bars: readonly OHLCBar[], symbol?: string): string[] {
    if (bars.length === 0) return [];
    const key = intervalReadKey(interval, symbol);
    const tail: OHLCBar[] = [];
    for (const bar of [...bars].sort((a, b) => a.time - b.time)) {
      if (tail.length > 0 && tail[tail.length - 1].time === bar.time) tail[tail.length - 1] = bar;
      else tail.push(bar);
    }
    const from = tail[0].time;
    const held = this.store.get(key) ?? [];
    this.store.set(key, [...held.filter((bar) => bar.time < from), ...tail]);
    this.requests.given(key);
    return this.requests.readersOf(key);
  }

  /** What the indicators read, whether it is here or not. */
  required(): IndicatorIntervalRead[] {
    return this.requests.required().map(readOf);
  }

  /** What to ask for once for an indicator just added, changed or computed. */
  toAsk(instanceId: string): IndicatorIntervalRead[] {
    return this.requests.toAsk(instanceId).map(readOf);
  }

  /** A read no indicator makes any more may be asked for again later. */
  forgetUnread(): void {
    this.requests.forgetUnread();
  }

  /**
   * The chart shows another symbol: the bars of its own at other intervals
   * were the last one's, and go, to be asked for again. The indicators that
   * read them, to compute again.
   */
  forgetOwn(): string[] {
    const readers = new Set<string>();
    for (const key of this.requests.required()) {
      if (readOf(key).symbol !== undefined) continue;
      this.requests.given(key);
      for (const instanceId of this.requests.readersOf(key)) readers.add(instanceId);
    }
    for (const key of this.store.symbols()) if (readOf(key).symbol === undefined) this.store.set(key, null);
    return [...readers];
  }
}
