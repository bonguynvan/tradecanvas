import type { IndicatorEngine } from '@tradecanvas/core';

/** What the requests read of the indicators. */
export type SymbolReaders = Pick<IndicatorEngine, 'getActiveIndicators' | 'getSymbolsRead'>;

/** The other symbols' bars the chart holds. */
export interface HeldSymbols {
  has(symbol: string): boolean;
}

/**
 * The other symbols the indicators read (`engine.getSymbolsRead`: those
 * that compare with one, and plugins that name theirs), and which of them
 * the chart has asked its app for (`symbolSeriesRequest`) and not been
 * given yet: each is asked for once. No DOM.
 */
export class SymbolRequests {
  private readonly asked = new Set<string>();
  /** Symbols the app answered, with bars or none: asked for again only by an indicator added or changed on one. */
  private readonly answered = new Set<string>();

  constructor(
    private readonly readers: SymbolReaders,
    private readonly held: HeldSymbols,
  ) {}

  /** The symbols the indicators read, whether their bars are here or not. */
  required(): string[] {
    const out = new Set<string>();
    for (const ind of this.readers.getActiveIndicators()) {
      for (const symbol of this.readers.getSymbolsRead(ind.instanceId)) out.add(symbol);
    }
    return [...out];
  }

  /** The indicators reading `symbol`. */
  readersOf(symbol: string): string[] {
    const wanted = symbol.trim();
    return this.readers.getActiveIndicators()
      .filter((ind) => this.readers.getSymbolsRead(ind.instanceId).includes(wanted))
      .map((ind) => ind.instanceId);
  }

  /** The bars of `symbol` came: it is no longer waited for. */
  given(symbol: string): void {
    this.asked.delete(symbol.trim());
    this.answered.add(symbol.trim());
  }

  /** A symbol no indicator reads any more may be asked for again later. */
  forgetUnread(): void {
    const required = new Set(this.required());
    for (const symbol of this.asked) if (!required.has(symbol)) this.asked.delete(symbol);
    for (const symbol of this.answered) if (!required.has(symbol)) this.answered.delete(symbol);
  }

  /**
   * The symbols to ask for once for the indicator just added, changed or
   * computed: those it reads that the chart hasn't got and hasn't asked
   * for (not those other indicators read: one whose fetch failed is asked
   * for again only by an indicator on it).
   */
  toAsk(instanceId: string): string[] {
    this.forgetUnread();
    return this.unasked([instanceId]);
  }

  /**
   * The symbols the indicators name once computed, never asked for nor
   * answered: a script names some of those it reads only as it runs
   * (`request.bySymbol`), on any bar. One whose fetch failed is not asked
   * for again here, as each computation would ask again.
   */
  toAskAll(): string[] {
    this.forgetUnread();
    return this.unasked(this.readers.getActiveIndicators().map((ind) => ind.instanceId), this.answered);
  }

  private unasked(instanceIds: readonly string[], skip: ReadonlySet<string> = new Set()): string[] {
    const out: string[] = [];
    for (const instanceId of instanceIds) {
      for (const symbol of this.readers.getSymbolsRead(instanceId)) {
        if (this.held.has(symbol) || this.asked.has(symbol) || skip.has(symbol)) continue;
        this.asked.add(symbol);
        out.push(symbol);
      }
    }
    return out;
  }
}
