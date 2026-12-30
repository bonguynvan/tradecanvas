import type { DataSeries, ViewportState, Theme } from '@tradecanvas/commons';

export interface ChartRendererInterface {
  render(
    ctx: CanvasRenderingContext2D,
    data: DataSeries,
    viewport: ViewportState,
    theme: Theme,
  ): void;
  /**
   * Whether bar `index` of `data` is drawn as risen, for a series that draws
   * rising and falling bars in two colours: from its own open (candles) or
   * from the close before (hollow candles, columns). What stands beside the
   * newest bar, the last price's line and tag, is in the same colour. A
   * series with no such bars (a line, an area) has none.
   */
  rises?(data: DataSeries, index: number): boolean;
}
