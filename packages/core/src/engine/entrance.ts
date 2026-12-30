import type { Rect } from '@tradecanvas/commons';
import { prefersReducedMotion } from './reducedMotion.js';

/** How long the plots take to open. */
export const ENTRANCE_MS = 500;
/** Quick to start, so the first bars are there at once, and slow to end on the newest. */
export const ENTRANCE_EASING = 'cubic-bezier(0.2, 0, 0, 1)';

/** The whole canvas but the plots from `left` on: what is outside them (the axes) shows from the start. */
function uncoveredTo(left: number, { x, y, width, height }: Rect): string {
  const right = x + width;
  const bottom = y + height;
  return `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${left}px ${y}px,${right}px ${y}px,${right}px ${bottom}px,${left}px ${bottom}px,${left}px ${y}px)`;
}

const keyframes = (area: Rect): Keyframe[] => [
  { clipPath: uncoveredTo(area.x, area) },
  { clipPath: uncoveredTo(area.x + area.width, area) },
];

/**
 * A chart's first bars coming in: the plots open from left to right, once.
 * The canvases are drawn whole, as ever, and the browser moves a clip over
 * them, so it costs the chart no frame of its own, works the same over a GPU
 * canvas, and a picture taken meanwhile is of the whole chart.
 */
export class Entrance {
  private readonly playing = new Map<HTMLCanvasElement, Animation>();
  private area: Rect | null = null;
  /** When it began, on the page's timeline: every canvas counts from it. */
  private startTime: CSSNumberish | null = null;
  private over = false;

  /**
   * Call after each frame, with the canvases the plots are on: starts it on
   * the first, then takes in what changed since. False once there is nothing
   * more to play.
   */
  play(canvases: readonly HTMLCanvasElement[], area: Rect): boolean {
    if (this.over) return false;
    if (!this.area && prefersReducedMotion()) return this.end();
    this.follow(area);
    for (const canvas of canvases) {
      if (this.playing.has(canvas)) continue;
      if (typeof canvas.animate !== 'function') return this.stop();
      this.start(canvas, area);
    }
    return true;
  }

  /** End it now: the plots are whole. */
  stop(): false {
    for (const animation of this.playing.values()) animation.cancel();
    return this.end();
  }

  /**
   * A canvas that comes late (the GPU's, once its code is in) counts from the
   * same start. The start is set, not left to the browser: that waits for the
   * frame to be on screen, which on a page still loading kept the bars covered
   * for hundreds of milliseconds more. This way they are all there on time.
   */
  private start(canvas: HTMLCanvasElement, area: Rect): void {
    const animation = canvas.animate(keyframes(area), { duration: ENTRANCE_MS, easing: ENTRANCE_EASING });
    this.startTime ??= document.timeline.currentTime;
    animation.startTime = this.startTime;
    if (this.playing.size === 0) animation.onfinish = () => this.end();
    this.playing.set(canvas, animation);
  }

  /** The plots changed size (a pane came, an axis took another width): the same clip over them as they are now. */
  private follow(area: Rect): void {
    const was = this.area;
    this.area = { ...area };
    if (!was || (was.x === area.x && was.y === area.y && was.width === area.width && was.height === area.height)) return;
    for (const animation of this.playing.values()) (animation.effect as KeyframeEffect | null)?.setKeyframes(keyframes(area));
  }

  private end(): false {
    this.over = true;
    this.playing.clear();
    return false;
  }
}
