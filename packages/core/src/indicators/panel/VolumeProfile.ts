import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue, ResolvedIndicatorStyle, ViewportState } from '@tradecanvas/commons';
import { TC_PALETTE } from '@tradecanvas/commons';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';
import { getIntParam } from '../params.js';
import { priceToYMapper } from '../../viewport/ScaleMapping.js';
import { profileRowAlpha } from '../../style/profileRows.js';

/** The busiest row's width, as a share of the plot's width. */
const MAX_WIDTH_SHARE = 0.3;
/** A row with more than this share of the busiest row's volume takes the second colour. */
const HIGH_VOLUME_SHARE = 0.7;

/** The lowest and the highest price of some bars. */
interface Span {
  low: number;
  high: number;
}

/**
 * What is kept beside an output: the rows as they were before the bar `at`,
 * the last one. The prices the bars before it cover, the prices the rows
 * were cut between (those of all the bars then), and the volume of the bars
 * before it in each row.
 */
interface Kept {
  at: number;
  before: Span;
  cut: Span;
  bins: number[];
}

function widen(span: Span, bar: { low: number; high: number }): void {
  if (bar.low < span.low) span.low = bar.low;
  if (bar.high > span.high) span.high = bar.high;
}

/** The height of a row: bars of one price are given a range of one. */
function rowHeightOf(span: Span, rows: number): number {
  return (span.high - span.low || 1) / rows;
}

/** The row a bar's volume goes in: the one its typical price is in. */
function rowOf(bar: { high: number; low: number; close: number }, minPrice: number, rowHeight: number, rows: number): number {
  const typicalPrice = (bar.high + bar.low + bar.close) / 3;
  return Math.min(rows - 1, Math.floor((typicalPrice - minPrice) / rowHeight));
}

/** The rows written on an output: each as a value keyed by its index, and all of them in `meta`. */
function writeRows(output: IndicatorOutput, span: Span, rowHeight: number, bins: number[]): void {
  // Store bins as values keyed by a synthetic timestamp (row index)
  for (let i = 0; i < bins.length; i++) {
    output.values.set(i, { price: span.low + (i + 0.5) * rowHeight, volume: bins[i], rowIndex: i });
  }
  output.meta = { minPrice: span.low, maxPrice: span.high, rows: bins.length, rowHeight, bins, maxVolume: Math.max(...bins) };
}

export class VolumeProfileIndicator extends IndicatorBase {
  descriptor: IndicatorDescriptor = {
    id: 'volumeProfile',
    name: 'Volume Profile',
    placement: 'overlay' as const,
    defaultConfig: { rows: 24 },
    inputs: { rows: { kind: 'int', min: 1 } },
    shortName: 'VP',
    plots: [],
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

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const rows = getIntParam(config, 'rows', 24, 1);
    const values = new IndicatorValueMap();
    const series: (IndicatorValue | null)[] = new Array(data.length).fill(null);
    if (data.length === 0) return { values, series };

    const last = data.length - 1;
    const before: Span = { low: Infinity, high: -Infinity };
    for (let i = 0; i < last; i++) widen(before, data[i]);
    const all: Span = { ...before };
    widen(all, data[last]);

    const rowHeight = rowHeightOf(all, rows);
    const bins: number[] = new Array(rows).fill(0);
    for (let i = 0; i < last; i++) bins[rowOf(data[i], all.low, rowHeight, rows)] += data[i].volume;

    const output: IndicatorOutput = { values, series };
    this.kept.set(output, { at: last, before, cut: all, bins: [...bins] });
    bins[rowOf(data[last], all.low, rowHeight, rows)] += data[last].volume;
    writeRows(output, all, rowHeight, bins);
    return output;
  }

  /**
   * A tick adds the last bar to the rows of the bars before it. The rows are
   * cut between the lowest and the highest price of all the bars: a bar past
   * either moves every row, and all the bars are computed again.
   */
  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    const kept = this.kept.get(prev);
    const rows = getIntParam(config, 'rows', 24, 1);
    if (!kept || !prev.series || from < kept.at || rows !== kept.bins.length || !this.canResume(data, prev, from)) return null;
    const last = data.length - 1;
    const all: Span = { ...kept.before };
    for (let i = kept.at; i <= last; i++) widen(all, data[i]);
    if (all.low !== kept.cut.low || all.high !== kept.cut.high) return null;

    // The bars that closed since are in the rows for good.
    const rowHeight = rowHeightOf(all, rows);
    for (let i = kept.at; i < last; i++) {
      widen(kept.before, data[i]);
      kept.bins[rowOf(data[i], all.low, rowHeight, rows)] += data[i].volume;
    }
    kept.at = last;
    const bins = [...kept.bins];
    bins[rowOf(data[last], all.low, rowHeight, rows)] += data[last].volume;
    for (let i = prev.series.length; i < data.length; i++) prev.series[i] = null;
    writeRows(prev, all, rowHeight, bins);
    return prev;
  }

  render(ctx: CanvasRenderingContext2D, output: IndicatorOutput, viewport: ViewportState, style: ResolvedIndicatorStyle): void {
    const { chartRect } = viewport;
    const meta = output.meta as { minPrice: number; maxPrice: number; rows: number; rowHeight: number; bins: number[]; maxVolume: number } | undefined;
    if (!meta || meta.maxVolume === 0) return;

    const { minPrice, rows, rowHeight, bins, maxVolume } = meta;
    const maxBarWidth = chartRect.width * MAX_WIDTH_SHARE;
    const toY = priceToYMapper(viewport);
    const color = style.colors[0] ?? TC_PALETTE.blue;
    const highColor = style.colors[1] ?? TC_PALETTE.amber;

    ctx.save();
    // The rows sit at the left of the plot, under the legend and over the
    // candles, so they are see-through for both to read; the colours the
    // chart hands out are opaque. The busiest rows stand out by colour alone.
    ctx.globalAlpha = profileRowAlpha(style.opacity);
    for (let i = 0; i < rows; i++) {
      const width = (bins[i] / maxVolume) * maxBarWidth;
      if (width <= 0) continue;
      // Each row covers its own price band, wherever the scale puts it.
      const yLow = toY(minPrice + i * rowHeight);
      const yHigh = toY(minPrice + (i + 1) * rowHeight);
      ctx.fillStyle = bins[i] > maxVolume * HIGH_VOLUME_SHARE ? highColor : color;
      ctx.fillRect(chartRect.x, Math.min(yLow, yHigh), width, Math.max(Math.abs(yLow - yHigh) - 1, 1));
    }
    ctx.restore();
  }
}
