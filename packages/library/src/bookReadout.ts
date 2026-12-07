import type { Point, ViewportState } from '@tradecanvas/commons';
import type { DepthHeatmapRenderer, DepthOverlayLayer, DepthReading } from '@tradecanvas/core';

/** Px between the book's lane at the plot's right edge and what keeps clear of it. */
export const BOOK_LANE_GAP = 4;

/**
 * What the pointer at `point` is over: in the book's lane at the plot's right
 * edge, the level of the book drawn there; elsewhere, the heatmap's cell. Null
 * over neither. `book` is null where the book is not drawn (off, or in a replay).
 */
export function depthReadingAt(
  point: Point,
  viewport: ViewportState,
  book: DepthOverlayLayer | null,
  heatmap: DepthHeatmapRenderer,
): DepthReading | null {
  const lane = book?.laneWidth(viewport) ?? 0;
  const right = viewport.chartRect.x + viewport.chartRect.width;
  if (book && lane > 0 && point.x >= right - lane) {
    const level = book.levelAt(point.y, viewport);
    if (level) return level;
  }
  return heatmap.cellAt(point, viewport);
}
