import type { EquityCurveOptions, EquityPoint, Theme } from '@tradecanvas/commons';
import { computeEquityLayout, equityPointAt, renderEquityCurve, type ChartOpening, type EquityLayout, type Measure } from '@tradecanvas/core';
import { InteractiveChart } from './InteractiveChart.js';

/** An account's value over time: its falls shaded, a benchmark beside it, levels, marks and stretches of time picked out. */
export class EquityCurveChart extends InteractiveChart<EquityCurveOptions, EquityLayout | null> {
  /** None for fewer than two points: there is no curve to lay out. */
  protected compute(width: number, height: number, theme: Theme, measure: Measure): EquityLayout | null {
    const { data, benchmarkColor, lineColor } = this.options;
    if (data.length < 2) return null;
    return computeEquityLayout(this.options, width, height, measure, benchmarkColor ?? theme.textSecondary, lineColor ?? theme.lineColor);
  }

  protected draw(ctx: CanvasRenderingContext2D, width: number, height: number, theme: Theme, pointer: { x: number; y: number } | null, layout: EquityLayout | null): void {
    renderEquityCurve(ctx, width, height, this.options, theme, pointer, undefined, layout);
  }

  protected opening(): ChartOpening | null {
    return this.layout ? { kind: 'wipe', area: this.layout.plot } : null;
  }

  protected describe(): string {
    return `Equity curve of ${this.options.data.length} points`;
  }

  protected clickable(): boolean {
    return this.options.onPointClick !== undefined;
  }

  protected hits(layout: EquityLayout | null, x: number): boolean {
    return layout !== null && equityPointAt(this.options.data, layout, x) !== null;
  }

  protected clickAt(layout: EquityLayout | null, x: number): void {
    const point = layout && equityPointAt(this.options.data, layout, x);
    if (point) this.options.onPointClick?.(point);
  }

  update(data: EquityPoint[], benchmark?: EquityPoint[]): void {
    this.setOptions(benchmark === undefined ? { data } : { data, benchmark });
  }
}
