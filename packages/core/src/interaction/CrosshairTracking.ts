import type { Point, Rect } from '@tradecanvas/commons';

/** How long, ms, a finger held still takes the crosshair: well under a long press's menu, over a tap. */
export const TRACKING_HOLD_MS = 240;

/**
 * The crosshair in a finger's hand. A finger held still on the plot takes it;
 * from then it stays on the chart after the finger lifts, and any finger that
 * drags moves it by as much, from wherever it is put down, so the bar being
 * read is not under the finger. A tap lets it go.
 */
export class CrosshairTracking {
  private at: Point | null = null;
  private finger: Point | null = null;
  private from: Point = { x: 0, y: 0 };

  /** Take the crosshair at `pos`, under the finger that is down there. */
  start(pos: Point): void {
    this.at = pos;
    this.grab(pos);
  }

  /** A finger is put down at `finger`: the crosshair follows its moves from where it is. */
  grab(finger: Point): void {
    if (!this.at) return;
    this.finger = finger;
    this.from = this.at;
  }

  /** The finger is at `finger`: where the crosshair is now, kept on the plot. */
  move(finger: Point, plot: Rect): Point | null {
    if (!this.at || !this.finger) return this.at;
    this.at = {
      x: within(this.from.x + finger.x - this.finger.x, plot.x, plot.width),
      y: within(this.from.y + finger.y - this.finger.y, plot.y, plot.height),
    };
    return this.at;
  }

  stop(): void {
    this.at = null;
    this.finger = null;
  }

  /** Where the crosshair is while it is in hand, else null. */
  position(): Point | null {
    return this.at;
  }
}

function within(value: number, start: number, size: number): number {
  return Math.max(start, Math.min(start + size, value));
}
