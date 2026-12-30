import type { Rect } from '@tradecanvas/commons';
import { Easing } from '../animation/Animator.js';
import { ENTRANCE_EASING, ENTRANCE_MS, Entrance } from '../engine/entrance.js';
import { prefersReducedMotion } from '../engine/reducedMotion.js';

/**
 * How a finance chart comes in when it is first drawn: its marks grow to
 * where they go (`grow`: the chart draws them part of the way, see
 * `BaseFinanceChart.grown`), an area opens from left to right (`wipe`), or
 * the chart fades in (`fade`). The browser does the last two by itself.
 */
export type ChartOpening = { kind: 'grow' } | { kind: 'wipe'; area: Rect } | { kind: 'fade' };

/** A line along the plot's edge is drawn half outside it: this much around the area opens with it, px. */
const LINE_SPILL = 2;

const withSpill = ({ x, y, width, height }: Rect): Rect => ({ x, y: y - LINE_SPILL, width: width + LINE_SPILL, height: height + LINE_SPILL * 2 });

/**
 * A finance chart coming in, once: when it is on screen and has something to
 * show. Off screen, and until the browser has said which it is, it draws
 * nothing, so that it isn't seen whole first. A page printed meanwhile gets
 * the chart whole.
 */
export class FinanceEntrance {
  private seen: boolean;
  private readonly observer: IntersectionObserver | null = null;
  private readonly wipe = new Entrance();
  private fade: Animation | null = null;
  private startedAt: number | null = null;
  private begun = false;
  private over = false;

  /** `redraw` is asked for a frame when the chart comes into view, and at once (`now`) when the page is printed. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly redraw: (now: boolean) => void) {
    window.addEventListener('beforeprint', this.onPrint);
    this.seen = typeof IntersectionObserver === 'undefined';
    if (this.seen) return;
    this.observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (!last) return;
      this.seen = last.isIntersecting;
      if (this.seen) redraw(false);
    });
    this.observer.observe(canvas);
  }

  private readonly onPrint = (): void => {
    this.stop();
    this.redraw(true);
  };

  /** Null for a reader who asked for less motion: the chart is there at once. */
  static of(canvas: HTMLCanvasElement, redraw: (now: boolean) => void): FinanceEntrance | null {
    return prefersReducedMotion() ? null : new FinanceEntrance(canvas, redraw);
  }

  /** Not a frame yet: the chart isn't on screen, or that isn't known. */
  holds(): boolean {
    return !this.over && !this.seen;
  }

  /** It has not begun: it waits for the screen or for data. */
  waits(): boolean {
    return !this.begun && !this.over;
  }

  isOver(): boolean {
    return this.over;
  }

  /** How far the marks have grown, 0 to 1; 1 before they start and once they are there. */
  grown(now: number): number {
    if (this.startedAt === null) return 1;
    return Easing.easeOutCubic(Math.min(1, Math.max(0, now - this.startedAt) / ENTRANCE_MS));
  }

  /**
   * Call after each frame, with how the chart comes in (null: it has nothing
   * to show yet). `'again'` asks for this frame to be drawn once more, its
   * marks not grown yet; `'next'` for another frame after it.
   */
  drawn(opening: ChartOpening | null, now: number): 'again' | 'next' | null {
    if (this.over || !this.seen || !opening) return null;
    // Scrolled away from now on, it still ends.
    this.begun = true;
    this.observer?.disconnect();
    if (opening.kind === 'wipe') {
      if (!this.wipe.play([this.canvas], withSpill(opening.area))) this.stop();
      return null;
    }
    if (opening.kind === 'fade') {
      this.fadeIn();
      return null;
    }
    if (this.startedAt === null) {
      this.startedAt = now;
      return 'again';
    }
    if (now - this.startedAt < ENTRANCE_MS) return 'next';
    this.stop();
    return null;
  }

  /** End it now, or put it away with the chart. */
  stop(): void {
    this.over = true;
    this.startedAt = null;
    this.observer?.disconnect();
    window.removeEventListener('beforeprint', this.onPrint);
    this.wipe.stop();
    this.fade?.cancel();
    this.fade = null;
  }

  private fadeIn(): void {
    if (this.fade) return;
    if (typeof this.canvas.animate !== 'function') {
      this.stop();
      return;
    }
    this.fade = this.canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTRANCE_MS, easing: ENTRANCE_EASING });
    // Set, not left to the browser: see `Entrance.start`.
    this.fade.startTime = document.timeline.currentTime;
    this.fade.onfinish = () => this.stop();
  }
}
