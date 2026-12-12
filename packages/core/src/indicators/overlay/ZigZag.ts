import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue, ResolvedIndicatorStyle, ViewportState } from '@tradecanvas/commons';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';
import { getNumberParam } from '../params.js';
import { barIndexToX, priceToY } from '../../viewport/ScaleMapping.js';

/**
 * ZigZag — connects swing highs/lows that exceed a percentage move threshold.
 * Pivots are written to series[i].pivot (price) when bar i is a confirmed swing.
 * meta.pivots holds the ordered list of pivot bar indices for fast rendering.
 */
/** A swing point: the bar it is on, its price, and whether the price turned down from it or up. */
interface Pivot {
  idx: number;
  price: number;
  type: 'high' | 'low';
}

/** The swing still running: which way (neither before the first move of the size), and its furthest bar and price so far. */
interface Swing {
  direction: 'up' | 'down' | null;
  idx: number;
  price: number;
}

/**
 * What is kept beside an output: the swing as it was before the bar `at`,
 * the last one, and how many of the swing points in `meta.pivots` were
 * settled by then.
 */
interface Kept {
  at: number;
  swing: Swing;
  settled: number;
}

/** The least move that turns a swing, as a share of the price. */
function deviationOf(config: IndicatorConfig): number {
  return Math.max(0.01, getNumberParam(config, 'deviation', 5)) / 100;
}

/** The swing moved on by bar `i`: carried further, or turned, its end then a swing point in `pivots`. */
function advance(swing: Swing, pivots: Pivot[], data: DataSeries, i: number, devPct: number): void {
  const high = data[i].high;
  const low = data[i].low;
  const rose = high >= swing.price * (1 + devPct);
  const fell = low <= swing.price * (1 - devPct);
  if (swing.direction === null) {
    if (!rose && !fell) return;
    pivots.push({ idx: swing.idx, price: swing.price, type: rose ? 'low' : 'high' });
    swing.direction = rose ? 'up' : 'down';
    swing.idx = i;
    swing.price = rose ? high : low;
    return;
  }
  const up = swing.direction === 'up';
  if (up ? high > swing.price : low < swing.price) {
    swing.idx = i;
    swing.price = up ? high : low;
  } else if (up ? fell : rose) {
    pivots.push({ idx: swing.idx, price: swing.price, type: up ? 'high' : 'low' });
    swing.direction = up ? 'down' : 'up';
    swing.idx = i;
    swing.price = up ? low : high;
  }
}

/** The swing still running as the line's last point: it may yet go further, or turn. */
function openPivot(swing: Swing): Pivot {
  return { idx: swing.idx, price: swing.price, type: swing.direction === 'up' ? 'high' : 'low' };
}

export class ZigZagIndicator extends IndicatorBase {
  descriptor: IndicatorDescriptor = {
    id: 'zigzag',
    name: 'ZigZag',
    placement: 'overlay' as const,
    defaultConfig: { deviation: 5 },
    inputs: { deviation: { kind: 'number', min: 0.1, step: 0.1 } },
    shortName: 'ZigZag',
    plots: [{ key: 'pivot', title: 'Pivot', color: 0 }],
  };

  private kept = new WeakMap<IndicatorOutput, Kept>();

  /** What `update` goes on from, for a worker to send with the output it computed (`WorkerStateful`). */
  workerState(output: IndicatorOutput): unknown {
    return this.kept.get(output);
  }

  /** Keep what the worker sent beside an output it computed: of the output's last bar, or of nothing this can go on from. */
  adoptWorkerState(output: IndicatorOutput, state: unknown): void {
    const kept = state as Kept | undefined;
    if (kept && kept.at === (output.series?.length ?? 0) - 1) this.kept.set(output, kept);
  }

  /** The swing left open ends wherever its furthest bar is: a tick may move it any number of bars back. */
  revisesBefore(): number {
    return Infinity;
  }

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const devPct = deviationOf(config);
    const values = new IndicatorValueMap();
    const series: (IndicatorValue | null)[] = new Array(data.length).fill(null);
    if (data.length < 2) return { values, series, meta: { pivots: [] } };

    const pivots: Pivot[] = [];
    const swing: Swing = { direction: null, idx: 0, price: data[0].close };
    const last = data.length - 1;
    const kept: Kept = { at: last, swing: { ...swing }, settled: 0 };
    for (let i = 1; i <= last; i++) {
      if (i === last) {
        kept.swing = { ...swing };
        kept.settled = pivots.length;
      }
      advance(swing, pivots, data, i, devPct);
    }
    pivots.push(openPivot(swing));

    const output: IndicatorOutput = { values, series, meta: { pivots } };
    for (const pivot of pivots) this.writePoint(output, data, pivot.idx, { pivot: pivot.price });
    this.kept.set(output, kept);
    return output;
  }

  /**
   * A tick takes the last bar again from the swing as it was before it. The
   * swings that bar settled or left open are taken back first, wherever they
   * are, and made again: the line's last points move, the ones before stay.
   */
  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    const kept = this.kept.get(prev);
    const pivots = prev.meta?.pivots as Pivot[] | undefined;
    if (!kept || !pivots || !prev.series || from < kept.at || !this.canResume(data, prev, from)) return null;
    const devPct = deviationOf(config);
    const settled = kept.settled;
    for (let k = settled; k < pivots.length; k++) this.writePoint(prev, data, pivots[k].idx, null);
    pivots.length = settled;
    for (let i = prev.series.length; i < data.length; i++) prev.series[i] = null;

    const swing = { ...kept.swing };
    const last = data.length - 1;
    for (let i = kept.at; i <= last; i++) {
      if (i === last) {
        kept.at = last;
        kept.swing = { ...swing };
        kept.settled = pivots.length;
      }
      advance(swing, pivots, data, i, devPct);
    }
    pivots.push(openPivot(swing));
    for (let k = settled; k < pivots.length; k++) this.writePoint(prev, data, pivots[k].idx, { pivot: pivots[k].price });
    return prev;
  }

  render(
    ctx: CanvasRenderingContext2D,
    output: IndicatorOutput,
    viewport: ViewportState,
    style: ResolvedIndicatorStyle,
  ): void {
    if (style.plots?.pivot?.visible === false) return;
    const pivots = output.meta?.pivots as
      | { idx: number; price: number }[]
      | undefined;
    if (!pivots || pivots.length < 2) return;

    ctx.beginPath();
    ctx.strokeStyle = style.colors[0];
    ctx.lineWidth = style.lineWidths[0];
    ctx.lineJoin = 'round';

    for (let k = 0; k < pivots.length; k++) {
      const p = pivots[k];
      const x = barIndexToX(p.idx, viewport);
      const y = priceToY(p.price, viewport);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
