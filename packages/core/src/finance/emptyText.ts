import type { BaseFinanceChartOptions, Theme } from '@tradecanvas/commons';
import { CHART_PAD, LABEL_SIZE, canvasMeasure, fitText, fontOf } from './chartKit.js';

/**
 * Writes the options' `emptyText` in the middle of a chart with nothing to
 * show, in the quiet ink. False where they give none, or where it has no
 * room: the chart is then drawn as it is without one.
 */
export function drawEmptyText(ctx: CanvasRenderingContext2D, width: number, height: number, options: BaseFinanceChartOptions, theme: Theme): boolean {
  if (!options.emptyText || height < LABEL_SIZE) return false;
  const text = fitText(options.emptyText, width - CHART_PAD * 2, canvasMeasure(ctx, theme));
  if (text === '') return false;
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE);
  ctx.fillStyle = theme.textSecondary;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, Math.round(width / 2), Math.round(height / 2));
  ctx.restore();
  return true;
}
