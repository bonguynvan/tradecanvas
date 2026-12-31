import type { DrawingState, Point, ScreenArea, ViewportState } from '@tradecanvas/commons';
import { DrawingBase, lineSpace } from '../DrawingBase.js';
import { extendOptions } from './options.js';
import { LINE_END_OPTIONS, LINE_STATS_OPTIONS, drawLineEnds, drawLineStats } from './lineDecor.js';
import { drawLineText, TextHitCache } from './lineText.js';

export class TrendLineTool extends DrawingBase {
  descriptor = {
    type: 'trendLine' as const,
    name: 'Trend Line',
    requiredAnchors: 2,
    text: true,
    options: { ...extendOptions(), ...LINE_END_OPTIONS, ...LINE_STATS_OPTIONS },
  };

  private segment(state: DrawingState, viewport: ViewportState): [Point, Point] {
    const p1 = this.anchorToPixel(state.anchors[0], viewport);
    const p2 = this.anchorToPixel(state.anchors[1], viewport);
    return this.extendLine(p1, p2, viewport, this.option(state, 'extendLeft'), this.option(state, 'extendRight'));
  }

  override area(state: DrawingState, viewport: ViewportState): ScreenArea | null {
    if (state.anchors.length < 2) return null;
    return this.areaBy([...this.segment(state, viewport), ...this.anchorPixels(state, viewport)], state);
  }

  render(ctx: CanvasRenderingContext2D, state: DrawingState, viewport: ViewportState, selected: boolean): void {
    // Words not drawn this time (no text, the line off the plot or its points together) are not there to click.
    this.texts.set(state.id, null);
    if (state.anchors.length < 2) return;
    const [p1, p2] = this.segment(state, viewport);
    this.applyLineStyle(ctx, state.style);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    this.resetLineStyle(ctx);
    const option = this.optionsOf(state);
    drawLineEnds(ctx, [p1, p2], state.style.color, option);
    const anchors = [this.anchorToPixel(state.anchors[0], viewport), this.anchorToPixel(state.anchors[1], viewport)] as const;
    drawLineStats(ctx, state, viewport, anchors, selected, option);
    this.texts.set(state.id, drawLineText(ctx, state.style, p1, p2, viewport.chartRect));
    if (selected) this.renderAnchorHandles(ctx, state, viewport);
  }

  priceAt(state: DrawingState, time: number, viewport?: ViewportState): number[] | null {
    if (state.anchors.length < 2) return null;
    const price = this.linePriceAt(state.anchors[0], state.anchors[1], time, this.option(state, 'extendLeft'), this.option(state, 'extendRight'), lineSpace(viewport));
    return price === null ? null : [price];
  }

  /** Its text's box as last drawn: a click on the words picks it. */
  private texts = new TextHitCache();

  /** Where its words were drawn: the toolbar over a selection keeps clear of them. */
  textBox(state: DrawingState): { x: number; y: number; width: number; height: number } | null {
    return this.texts.bounds(state.id);
  }

  hitTest(point: Point, state: DrawingState, viewport: ViewportState, tolerance: number): boolean {
    return this.texts.hit(state.id, point, tolerance) || this.hitShape(point, state, viewport, tolerance);
  }

  private hitShape(point: Point, state: DrawingState, viewport: ViewportState, tolerance: number): boolean {
    if (state.anchors.length < 2) return false;
    const [p1, p2] = this.segment(state, viewport);
    return this.distanceToLine(point, p1, p2) <= tolerance;
  }
}
