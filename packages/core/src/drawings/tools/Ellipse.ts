import type { AnchorPoint, DrawingState, Point, ScreenArea, ViewportState } from '@tradecanvas/commons';
import { DrawingBase } from '../DrawingBase.js';
import { drawingFill } from '../drawingLook.js';

/**
 * An ellipse in the box between two corners (its anchors). Its four handles sit on
 * its curve, at the middles of the box's sides: 0 the first anchor's price, 1 the
 * second's, 2 the first's time, 3 the second's, each moving that side. On the box's
 * corners they floated off the shape, away from anything drawn.
 */
export class EllipseTool extends DrawingBase {
  descriptor = { type: 'ellipse' as const, name: 'Ellipse', requiredAnchors: 2, fill: true };

  override area(state: DrawingState, viewport: ViewportState): ScreenArea | null {
    return this.areaBy(this.anchorPixels(state, viewport), state);
  }

  render(ctx: CanvasRenderingContext2D, state: DrawingState, viewport: ViewportState, selected: boolean): void {
    if (state.anchors.length < 2) return;
    const p1 = this.anchorToPixel(state.anchors[0], viewport);
    const p2 = this.anchorToPixel(state.anchors[1], viewport);
    const cx = (p1.x + p2.x) / 2, cy = (p1.y + p2.y) / 2;
    const rx = Math.abs(p2.x - p1.x) / 2, ry = Math.abs(p2.y - p1.y) / 2;

    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(rx, 1), Math.max(ry, 1), 0, 0, Math.PI * 2);
    if (state.style.fillColor) {
      ctx.fillStyle = drawingFill(state.style);
      ctx.fill();
    }
    this.applyLineStyle(ctx, state.style);
    ctx.stroke();
    this.resetLineStyle(ctx);
    if (selected) this.renderAnchorHandles(ctx, state, viewport);
  }

  protected override handlePoints(state: DrawingState, viewport: ViewportState): Point[] {
    if (state.anchors.length < 2) return super.handlePoints(state, viewport);
    const a = this.anchorToPixel(state.anchors[0], viewport);
    const b = this.anchorToPixel(state.anchors[1], viewport);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return [{ x: mid.x, y: a.y }, { x: mid.x, y: b.y }, { x: a.x, y: mid.y }, { x: b.x, y: mid.y }];
  }

  moveHandle(state: DrawingState, index: number, anchor: AnchorPoint): DrawingState {
    const [a, b] = state.anchors;
    const moved: Record<number, [AnchorPoint, AnchorPoint]> = {
      0: [{ time: a.time, price: anchor.price }, b],
      1: [a, { time: b.time, price: anchor.price }],
      2: [{ time: anchor.time, price: a.price }, b],
      3: [a, { time: anchor.time, price: b.price }],
    };
    return moved[index] ? { ...state, anchors: moved[index] } : state;
  }

  hitTest(point: Point, state: DrawingState, viewport: ViewportState, tolerance: number): boolean {
    const at = this.measure(point, state, viewport, tolerance);
    if (!at) return false;
    // Hit if within the stroke band around the ellipse edge (dist ≈ 1)
    return state.style.fillColor ? at.dist <= 1 + at.normTol : Math.abs(at.dist - 1) <= at.normTol;
  }

  /** Its edge: its fill is not a line to take it by. */
  hitTestOutline(point: Point, state: DrawingState, viewport: ViewportState, tolerance: number): boolean {
    const at = this.measure(point, state, viewport, tolerance);
    return at !== null && Math.abs(at.dist - 1) <= at.normTol;
  }

  /** How far `point` is from the centre, 1 being the edge, and `tolerance` px on the same measure. */
  private measure(point: Point, state: DrawingState, viewport: ViewportState, tolerance: number): { dist: number; normTol: number } | null {
    if (state.anchors.length < 2) return null;
    const p1 = this.anchorToPixel(state.anchors[0], viewport);
    const p2 = this.anchorToPixel(state.anchors[1], viewport);
    const cx = (p1.x + p2.x) / 2, cy = (p1.y + p2.y) / 2;
    const rx = Math.max(Math.abs(p2.x - p1.x) / 2, 1);
    const ry = Math.max(Math.abs(p2.y - p1.y) / 2, 1);
    const dx = (point.x - cx) / rx, dy = (point.y - cy) / ry;
    // Normalized tolerance: tolerance pixels mapped to ellipse-normalized space
    return { dist: Math.sqrt(dx * dx + dy * dy), normTol: tolerance / Math.max(Math.min(rx, ry), 4) };
  }
}
