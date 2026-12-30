/** One notch of a mouse wheel, in the pixels a browser that tells it in pixels gives it. */
export const WHEEL_NOTCH_PX = 100;

/** `WheelEvent.deltaMode`: the travel is in lines, or in pages. */
const DELTA_LINE = 1;
const DELTA_PAGE = 2;
/** A browser that tells the wheel in lines gives a notch three of them. */
const LINE_PX = WHEEL_NOTCH_PX / 3;
/** A wheel told in pages moves a notch a page. */
const PAGE_PX = WHEEL_NOTCH_PX;
/** A swipe is along one axis once it has gone this many times as far along it as across it. */
const AXIS_LOCK_RATIO = 3;
/**
 * How far a swipe has gone counts for half as much this long after: a swipe
 * at rest is soon forgotten, and one that turns (sideways, then straight
 * down with no rest between) is read the new way within a few events.
 */
const SWIPE_HALF_LIFE_MS = 100;

/** How far a wheel event went on each axis, in CSS pixels: right and down are positive, as the page scrolls. */
export interface WheelTravel {
  x: number;
  y: number;
  /**
   * The axis the swipe is plainly along, the other one's part of this event
   * left out; null on the slant, where both are kept. An event that only
   * strays reads as no travel along the swipe's axis: still that swipe's.
   */
  along: 'x' | 'y' | null;
}

/** What is read of a wheel event. */
export type WheelStep = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode' | 'shiftKey' | 'ctrlKey' | 'timeStamp'>;

/** The pixels one unit of a wheel event's travel stands for. */
function unitPx(deltaMode: number): number {
  if (deltaMode === DELTA_LINE) return LINE_PX;
  if (deltaMode === DELTA_PAGE) return PAGE_PX;
  return 1;
}

/**
 * A wheel's travel in notches, a notch at most for one event either way: a
 * free-spinning wheel that reports several notches at once still moves the
 * chart a step at a time.
 */
export function wheelNotches(travelPx: number): number {
  if (!Number.isFinite(travelPx)) return 0;
  return Math.max(-1, Math.min(1, travelPx / WHEEL_NOTCH_PX));
}

/**
 * Reads wheel events as travel in pixels, the same in every browser, and
 * keeps a swipe on a trackpad to the axis it is plainly along: two fingers
 * moving sideways never go quite straight, and the little they stray up or
 * down would zoom the chart while it pans.
 */
export class WheelGesture {
  /** How far the swipe has gone on each axis, the older part of it counting for less. */
  private wentX = 0;
  private wentY = 0;
  private lastAt = Number.NEGATIVE_INFINITY;

  read(e: WheelStep): WheelTravel {
    const px = unitPx(e.deltaMode);
    // Shift turns the wheel sideways. Most browsers do it themselves; where one does not, it is done here.
    const turned = e.shiftKey && e.deltaX === 0;
    const x = (turned ? e.deltaY : e.deltaX) * px;
    const y = (turned ? 0 : e.deltaY) * px;

    // A pinch on a trackpad comes as Ctrl + wheel: never a stray of the swipe
    // before it, and the end of that swipe.
    if (e.ctrlKey) {
      this.wentX = 0;
      this.wentY = 0;
      return { x, y, along: null };
    }

    const fade = 0.5 ** (Math.max(0, e.timeStamp - this.lastAt) / SWIPE_HALF_LIFE_MS);
    this.lastAt = e.timeStamp;
    this.wentX = this.wentX * fade + x;
    this.wentY = this.wentY * fade + y;

    // By how far the swipe has gone in all, not this event alone: a stray that
    // came back to where it began is still a stray.
    const acrossX = Math.abs(this.wentX);
    const acrossY = Math.abs(this.wentY);
    if (acrossX > 0 && acrossX >= acrossY * AXIS_LOCK_RATIO) return { x, y: 0, along: 'x' };
    if (acrossY > 0 && acrossY >= acrossX * AXIS_LOCK_RATIO) return { x: 0, y, along: 'y' };
    return { x, y, along: null };
  }
}
