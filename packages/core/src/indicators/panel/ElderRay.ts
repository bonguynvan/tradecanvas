import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue, ResolvedIndicatorStyle, ViewportState } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { barIndexToX, priceToYMapper } from '../../viewport/ScaleMapping.js';

/** The average of the closes so far; none before the first bar. */
interface Average {
  ema: number | undefined;
}

/**
 * Elder Ray Index (Alexander Elder) — Bull Power and Bear Power measure how far
 * buyers/sellers can push price beyond consensus value (an EMA of close).
 *   bull = high − EMA(close, n);  bear = low − EMA(close, n)
 * Bull Power above zero with rising bears (toward zero) favours longs in an
 * uptrend, and vice-versa. Drawn as two zero-centered histograms.
 */
export class ElderRayIndicator extends RunningIndicator<Average, number> {
  descriptor: IndicatorDescriptor = {
    id: 'elderray',
    name: 'Elder Ray',
    placement: 'panel' as const,
    defaultConfig: { period: 13 },
    inputs: { period: { kind: 'int', min: 1 } },
    shortName: 'Elder Ray',
    plots: [
      { key: 'bull', title: 'Bull', color: 0, kind: 'histogram' },
      { key: 'bear', title: 'Bear', color: 1, kind: 'histogram' },
    ],
  };

  protected settings(config: IndicatorConfig): number {
    return getIntParam(config, 'period', 13, 1);
  }

  protected begin(): Average {
    return { ema: undefined };
  }

  protected step(state: Average, data: DataSeries, i: number, period: number): IndicatorValue | null {
    const k = 2 / (period + 1);
    const ema = state.ema === undefined ? data[i].close : data[i].close * k + state.ema * (1 - k);
    state.ema = ema;
    return i >= period - 1 ? { bull: data[i].high - ema, bear: data[i].low - ema } : null;
  }

  /** Bull and bear power side by side in each bar's slot, from zero, on the pane's scale. */
  render(ctx: CanvasRenderingContext2D, output: IndicatorOutput, viewport: ViewportState, style: ResolvedIndicatorStyle): void {
    const series = output.series;
    if (!series) return;
    const from = Math.max(0, viewport.visibleRange.from);
    const to = Math.min(viewport.visibleRange.to, series.length - 1);
    const toY = priceToYMapper(viewport);
    const zeroY = toY(0);
    const half = Math.max(1, viewport.barWidth / 2);
    const sides = [['bull', style.colors[0], -half], ['bear', style.colors[1] ?? style.colors[0], 0]] as const;
    for (const [key, color, offset] of sides) {
      if (style.plots?.[key]?.visible === false) continue;
      ctx.beginPath();
      ctx.fillStyle = color;
      for (let i = from; i <= to; i++) {
        const v = series[i]?.[key];
        if (v === undefined || !Number.isFinite(v)) continue;
        const y = toY(v);
        ctx.rect(barIndexToX(i, viewport) + offset, Math.min(y, zeroY), half, Math.max(1, Math.abs(y - zeroY)));
      }
      ctx.fill();
    }
  }

}
