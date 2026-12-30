import type { GaugeOptions, Theme } from '@tradecanvas/commons';
import { BaseFinanceChart, renderGauge, computeGaugeLayout, type ChartOpening } from '@tradecanvas/core';

const DEFAULT_ANIMATION_MS = 500;

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

export class GaugeChart extends BaseFinanceChart {
  private options: GaugeOptions;
  private currentValue: number;
  private targetValue: number;
  private animationStart: number | null = null;
  private animationFrom = 0;
  private animationFrameId: number | null = null;

  constructor(container: HTMLElement, options: GaugeOptions) {
    super(container, options.theme, options.font, options.entrance);
    this.options = options;
    this.currentValue = options.value;
    this.targetValue = options.value;
    this.applyLabel();
    this.requestRender();
  }

  /** What screen readers hear: `ariaLabel`, else what the chart holds. */
  private applyLabel(): void {
    this.setLabel(this.options.ariaLabel ?? `Gauge at ${this.options.value}`);
  }

  protected renderChart(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: Theme,
  ): void {
    const share = this.grown();
    // On its way in it rises from the low end of the dial.
    const min = share < 1 ? computeGaugeLayout(width, height, this.options).min : 0;
    renderGauge(ctx, width, height, this.options, theme, share < 1 ? min + (this.currentValue - min) * share : this.currentValue);
  }

  protected opening(): ChartOpening | null {
    return Number.isFinite(this.currentValue) ? { kind: 'grow' } : null;
  }

  /** A picture of the gauge: at the value it is going to, wherever it is on the way. */
  protected renderStill(ctx: CanvasRenderingContext2D, width: number, height: number, theme: Theme): void {
    renderGauge(ctx, width, height, this.options, theme, this.targetValue);
  }

  setValue(value: number): void {
    const animate = this.options.animate !== false;
    if (!animate) {
      this.cancelAnimation();
      this.currentValue = value;
      this.targetValue = value;
      this.options = { ...this.options, value };
      this.applyLabel();
      this.requestRender();
      return;
    }

    this.targetValue = value;
    this.animationFrom = this.currentValue;
    this.animationStart = performance.now();
    this.options = { ...this.options, value };
    this.applyLabel();
    this.startAnimationLoop();
  }

  setOptions(opts: Partial<GaugeOptions>): void {
    const next = { ...this.options, ...opts };
    this.applyBaseOptions({ ...opts, ariaLabel: undefined });
    // If `value` is part of the partial, route through animation path
    if (opts.value !== undefined && opts.value !== this.targetValue) {
      this.options = next;
      this.setValue(opts.value);
      return;
    }
    this.options = next;
    this.applyLabel();
    this.requestRender();
  }

  private startAnimationLoop(): void {
    if (this.animationFrameId !== null) return;
    const step = (): void => {
      this.animationFrameId = null;
      if (this.animationStart === null) return;

      const duration = this.options.animationDuration ?? DEFAULT_ANIMATION_MS;
      const elapsed = performance.now() - this.animationStart;
      const t = Math.min(1, elapsed / Math.max(1, duration));
      const eased = easeOutCubic(t);
      this.currentValue = this.animationFrom + (this.targetValue - this.animationFrom) * eased;

      this.requestRender();

      if (t < 1) {
        this.animationFrameId = requestAnimationFrame(step);
      } else {
        this.currentValue = this.targetValue;
        this.animationStart = null;
      }
    };
    this.animationFrameId = requestAnimationFrame(step);
  }

  private cancelAnimation(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.animationStart = null;
  }

  destroy(): void {
    this.cancelAnimation();
    super.destroy();
  }
}
