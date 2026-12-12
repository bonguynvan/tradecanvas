import type { DataSeries, IndicatorConfig, IndicatorOutput } from '@tradecanvas/commons';
import { IndicatorBase } from './IndicatorBase.js';

/**
 * An indicator whose value at a bar is made of that bar and a fixed number
 * of bars before it, whatever came earlier: a highest high, a sum or an
 * average over a window, one of those of another. A live tick then computes
 * the last bars alone, with `calculate` itself on the end of the series, in
 * place of every bar again. A running average is not one of these: every
 * earlier bar is in it, and it keeps its own state to resume from. Nor is
 * one that reads more than the bars (another symbol, another interval).
 */
export abstract class WindowIndicator extends IndicatorBase {
  /**
   * How many bars before a bar its point is made of, the same at every bar:
   * what `calculate` needs before a bar to give that bar's point as it would
   * from all the bars. Undefined with settings that make every earlier bar
   * count (an exponential average) or that draw a point before its bar: a
   * tick is then computed in full.
   */
  protected abstract reach(config: IndicatorConfig): number | undefined;

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    const reach = this.reach(config);
    if (reach === undefined || !this.canResume(data, prev, from)) return null;
    const start = from - reach;
    // Near the first bars the end is the whole: nothing is saved by taking it apart.
    if (start <= 0) return null;
    const end = this.calculate(data.slice(start), config).series;
    if (!end) return null;
    for (let i = from; i < data.length; i++) this.writePoint(prev, data, i, end[i - start] ?? null);
    return prev;
  }
}
