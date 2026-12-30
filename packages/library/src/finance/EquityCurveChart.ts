import type { EquityCurveOptions, EquityPoint, Theme } from '@tradecanvas/commons';
import { BaseFinanceChart, FinanceCrosshair, renderEquityCurve, canvasMeasure, computeEquityLayout, type ChartOpening } from '@tradecanvas/core';

export class EquityCurveChart extends BaseFinanceChart {
  private options: EquityCurveOptions;
  /** Always listening: `crosshair` in the options says whether its place is drawn, so it can be switched later. */
  private readonly crosshair: FinanceCrosshair;

  constructor(container: HTMLElement, options: EquityCurveOptions) {
    super(container, options.theme, options.font, options.entrance);
    this.options = options;

    this.crosshair = new FinanceCrosshair(this.canvas, () => {
      // With the readout off a move changes nothing drawn: no frame for it.
      if (this.options.crosshair !== false) this.requestRender();
    });
    this.applyLabel();

    this.requestRender();
  }

  /** What screen readers hear: `ariaLabel`, else what the chart holds. */
  private applyLabel(): void {
    this.setLabel(this.options.ariaLabel ?? `Equity curve of ${this.options.data.length} points`);
  }

  protected renderChart(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: Theme,
  ): void {
    const pos = this.options.crosshair === false ? null : this.crosshair.getPosition();
    renderEquityCurve(ctx, width, height, this.options, theme, pos);
  }

  protected opening(): ChartOpening | null {
    if (this.options.data.length < 2) return null;
    return { kind: 'wipe', area: computeEquityLayout(this.options, this.width, this.height, canvasMeasure(this.ctx, this.theme)).plot };
  }

  /** A picture of the chart: nothing under a pointer. */
  protected renderStill(ctx: CanvasRenderingContext2D, width: number, height: number, theme: Theme): void {
    renderEquityCurve(ctx, width, height, this.options, theme, null);
  }

  update(data: EquityPoint[], benchmark?: EquityPoint[]): void {
    this.options = { ...this.options, data };
    if (benchmark !== undefined) {
      this.options = { ...this.options, benchmark };
    }
    this.applyLabel();
    this.requestRender();
  }

  setOptions(opts: Partial<EquityCurveOptions>): void {
    this.options = { ...this.options, ...opts };
    this.applyBaseOptions({ ...opts, ariaLabel: undefined });
    this.applyLabel();
    this.requestRender();
  }

  destroy(): void {
    this.crosshair.destroy();
    super.destroy();
  }
}
