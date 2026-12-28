import type { TradingOrder, TradingPosition, ViewportState, Point } from '@tradecanvas/commons';
import { priceToY, yToPrice } from '../viewport/ScaleMapping.js';
import { canMove, stopOf, type DragState } from './OrderRenderer.js';
import { inPlot } from './plot.js';
import { boundsInBoth, boundsWithRoom, onGrid, withinBounds, type BoundedOrder, type OrderBounds, type PriceBounds, type PriceRounding } from '../viewport/priceGrid.js';

export interface DragResult {
  sourceType: 'order' | 'orderStop' | 'stopLoss' | 'takeProfit' | 'level';
  id: string;
  /** Which of the position's take-profit levels, for a `'level'`. */
  level?: number;
  newPrice: number;
  previousPrice: number;
}

/** A position's prices a drag can move. */
const STOPS = ['stopLoss', 'takeProfit'] as const;

export class TradingDragHandler {
  private dragState: DragState | null = null;
  private startY = 0;
  private dragging = false;
  /** How a price dragged to is put on the market's grid; null leaves it as the pointer has it. */
  private round: PriceRounding | null = null;

  constructor(private dragThreshold = 3) {}

  setRound(round: PriceRounding | null): void {
    this.round = round;
  }

  /** The prices an order may be dragged to, asked as it is dragged; none holds it nowhere. */
  private bounds: OrderBounds = () => null;

  setOrderBounds(bounds: OrderBounds): void {
    this.bounds = bounds;
  }

  /**
   * The order whose own line is dragged: its bounds may be its side's alone (the most a buy limit
   * is taken at). Null for a stop-limit's stop, which is where the order wakes and no price it
   * trades at, and for a position's lines.
   */
  private bounded: BoundedOrder | null = null;

  /** A press at `pos`: the first order line within `tolerance`, else the first stop or target, else the take-profit level nearest it. */
  onPointerDown(
    pos: Point,
    orders: TradingOrder[],
    positions: TradingPosition[],
    viewport: ViewportState,
    tolerance: number,
  ): boolean {
    const near = (price: number) => {
      const y = priceToY(price, viewport);
      return inPlot(y, viewport) && Math.abs(pos.y - y) <= tolerance;
    };
    const order = orders.find((o) => canMove(o) && near(o.price));
    // A stop-limit's stop is a line of its own: of an order's two lines, the nearer to the press.
    const stopped = this.nearestStop(pos, orders, viewport, tolerance);
    if (stopped && (!order || stopped.distance < Math.abs(pos.y - priceToY(order.price, viewport)))) return this.beginOrderStop(stopped.order, pos.y);
    if (order) return this.beginOrder(order, pos.y);
    for (const position of positions) {
      for (const which of STOPS) {
        const price = position[which];
        if (price !== undefined && near(price)) return this.beginStop(position, which, pos.y);
      }
    }
    // Levels lie close together, a part of the way to a target each: the nearest to the press, not the first in reach.
    let taken: { position: TradingPosition; index: number } | null = null;
    let reach = Infinity;
    for (const position of positions) {
      const levels = position.takeProfits ?? [];
      for (let index = 0; index < levels.length; index++) {
        const distance = Math.abs(pos.y - priceToY(levels[index].price, viewport));
        if (!near(levels[index].price) || distance >= reach) continue;
        taken = { position, index };
        reach = distance;
      }
    }
    return taken !== null && this.beginLevel(taken.position, taken.index, pos.y);
  }

  /** Drag `order`'s line, pressed at `y`. */
  beginOrder(order: TradingOrder, y: number): boolean {
    if (!canMove(order)) return false;
    // A stop-limit takes its stop with it: how far apart the two are is kept, at the day's limits too.
    const stop = stopOf(order, null);
    const state: DragState = { orderId: order.id, sourceType: 'order', startPrice: order.price, currentPrice: order.price };
    return this.start(stop === undefined ? state : { ...state, room: stop - order.price }, y, { side: order.side, type: order.type });
  }

  /** Drag the stop of a stop-limit `order`, pressed at `y`: the stop alone, the order where it is. */
  beginOrderStop(order: TradingOrder, y: number): boolean {
    const stop = stopOf(order, null);
    if (!canMove(order) || stop === undefined) return false;
    return this.start({ orderId: order.id, sourceType: 'orderStop', startPrice: stop, currentPrice: stop }, y);
  }

  /** The stop-limit order whose stop is nearest `pos`, within `tolerance` and on the plot; null with none. */
  private nearestStop(pos: Point, orders: readonly TradingOrder[], viewport: ViewportState, tolerance: number): { order: TradingOrder; distance: number } | null {
    let nearest: { order: TradingOrder; distance: number } | null = null;
    for (const order of orders) {
      const stop = !canMove(order) ? undefined : stopOf(order, null);
      if (stop === undefined) continue;
      const y = priceToY(stop, viewport);
      const distance = Math.abs(pos.y - y);
      if (inPlot(y, viewport) && distance <= tolerance && (!nearest || distance < nearest.distance)) nearest = { order, distance };
    }
    return nearest;
  }

  /** Drag `position`'s stop or target, pressed at `y`. */
  beginStop(position: TradingPosition, which: 'stopLoss' | 'takeProfit', y: number): boolean {
    const price = position[which];
    if (price === undefined) return false;
    return this.start({ orderId: position.id, sourceType: which, startPrice: price, currentPrice: price }, y);
  }

  /** Drag `position`'s take-profit level at `index`, pressed at `y`. */
  beginLevel(position: TradingPosition, index: number, y: number): boolean {
    const level = position.takeProfits?.[index];
    if (!level) return false;
    return this.start({ orderId: position.id, sourceType: 'level', level: index, startPrice: level.price, currentPrice: level.price }, y);
  }

  /**
   * Drag out a stop or a target `position` has not got, from `price`, pressed
   * at `y`. Let go where it was pressed, it is set at `price`.
   */
  beginNewStop(position: TradingPosition, which: 'stopLoss' | 'takeProfit', price: number, y: number): boolean {
    if (position[which] !== undefined || !Number.isFinite(price)) return false;
    return this.start({ orderId: position.id, sourceType: which, startPrice: price, currentPrice: price, created: true }, y);
  }

  private start(state: DragState, y: number, bounded: BoundedOrder | null = null): boolean {
    this.dragState = state;
    this.bounded = bounded;
    this.startY = y;
    this.dragging = false;
    return true;
  }

  onPointerMove(pos: Point, viewport: ViewportState): boolean {
    if (!this.dragState) return false;

    if (!this.dragging) {
      if (Math.abs(pos.y - this.startY) < this.dragThreshold) return true;
      this.dragging = true;
    }

    const price = onGrid(this.round, yToPrice(pos.y, viewport));
    // An order's own price (and a stop-limit's stop) is one of today's: a position's stop or target need not be.
    const ordered = this.dragState.sourceType === 'order' || this.dragState.sourceType === 'orderStop';
    this.dragState.currentPrice = withinBounds(ordered ? this.orderedBounds(this.dragState.room ?? 0) : null, price);
    return true;
  }

  /**
   * Where the order's price in hand may be. With its stop beside it, `room` away, it stops where
   * the nearer of the two reaches the day's limit; what holds the order alone (its side of the
   * exchange's band) holds its own price, and gives the stop no room it has not got.
   */
  private orderedBounds(room: number): PriceBounds | null {
    const own = this.bounds(this.bounded ?? undefined);
    if (room === 0 || !this.bounded) return boundsWithRoom(own, room);
    return boundsInBoth(boundsWithRoom(this.bounds(), room), own);
  }

  onPointerUp(): DragResult | null {
    if (!this.dragState) return null;
    const state = this.dragState;
    this.dragState = null;

    // A press that never moved changes nothing, but a stop being added is set where it started.
    if (!this.dragging && !state.created) return null;
    this.dragging = false;
    // Nor does a line let go at the price it was at: on a grid, a pull of less than a step.
    if (!state.created && state.currentPrice === state.startPrice) return null;

    return {
      sourceType: state.sourceType,
      id: state.orderId,
      ...(state.level === undefined ? {} : { level: state.level }),
      newPrice: state.currentPrice,
      previousPrice: state.startPrice,
    };
  }

  /** Drop the drag: the line goes back to where it was, nothing to report. */
  cancel(): boolean {
    if (!this.dragState) return false;
    this.dragState = null;
    this.dragging = false;
    return true;
  }

  getDragState(): DragState | null {
    return this.dragState;
  }

  isActive(): boolean {
    return this.dragState !== null;
  }

  /** Whether the line pressed has been moved: past the threshold that tells a drag from a click. */
  isDragging(): boolean {
    return this.dragState !== null && this.dragging;
  }
}
