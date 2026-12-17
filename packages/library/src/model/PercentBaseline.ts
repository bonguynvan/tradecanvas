import type { DataSeries } from '@tradecanvas/commons';
import { findBarIndex } from '@tradecanvas/commons';

/**
 * The bar a percent scale reads 0% at, and percent compare lines start at:
 * the first on screen, but held where it was while the chart is dragged.
 * Moved bar by bar under a drag, it stepped every line rebased on it each
 * time a bar crossed the left edge, so they jumped about while the bars slid;
 * held, they slide with the bars, and move to the first bar on screen once,
 * when the drag is over. Held by its time, so older bars paged in during the
 * drag leave it on its bar.
 */
export class PercentBaseline {
  private heldTime: number | null = null;

  /** A drag starts: hold the baseline at bar `index`, where it is. A drag going on (a press while it coasts) keeps the bar it holds. */
  hold(data: DataSeries, index: number | undefined): void {
    if (this.heldTime !== null || index === undefined) return;
    this.heldTime = data[index]?.time ?? null;
  }

  /** A drag holds the baseline at a bar. */
  isHeld(): boolean {
    return this.heldTime !== null;
  }

  /** The drag is over: the baseline goes back to the first bar on screen. */
  release(): void {
    this.heldTime = null;
  }

  /** The bar the baseline is at: the held one while the data has it, else `from`, the first on screen. */
  indexIn(data: DataSeries, from: number): number {
    const first = Math.max(0, Math.min(from, data.length - 1));
    if (this.heldTime === null) return first;
    const held = findBarIndex(data, this.heldTime);
    return data[held]?.time === this.heldTime ? held : first;
  }
}
