import { createIcon } from './icons.js';
import { EN_TRANSLATOR, type Translator } from './i18n.js';
import { markPart } from './widgetFeatures.js';

export interface ToLatestActions {
  /** Whether the chart has bars and the newest is off the plot: the button is of use. */
  isAway: () => boolean;
  /** Back to the newest bar, the zoom kept. */
  go: () => void;
  /** The plot area in the host: the button sits in its corner by the price axis. */
  plotRect: () => { x: number; y: number; width: number; height: number };
}

/**
 * The way back to the newest bar: a button in the plot's lower right corner,
 * there while that bar is off the plot, under a finger as under a mouse. Its
 * coming and going says too that the chart shows older bars, not the market now.
 */
export class WidgetToLatest {
  private readonly el: HTMLDivElement;
  private readonly button: HTMLButtonElement;
  /** How far above its corner it stands: over what else sits along the plot's foot (the chart's marks). */
  private lift = 0;

  constructor(
    host: HTMLElement,
    private readonly actions: ToLatestActions,
    t: Translator = EN_TRANSLATOR,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'tcw-to-latest';
    this.el.hidden = true;
    markPart(this.el, 'navigation', 'navigation.scroll');
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'tcw-nav-btn';
    this.button.dataset.nav = 'latest';
    this.button.title = t('nav.latest');
    this.button.setAttribute('aria-label', t('nav.latest'));
    this.button.innerHTML = createIcon('toLatest', 16);
    this.button.addEventListener('click', () => actions.go());
    this.el.appendChild(this.button);
    // A press on the button is not the chart's (a drag, a drawing under it).
    for (const type of ['dblclick', 'contextmenu', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.el.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    }
    host.appendChild(this.el);
    this.update();
  }

  /** The chart moved, its bars or its panes changed: shown or not, and in its corner. */
  update(): void {
    const away = this.actions.isAway();
    if (this.el.hidden === away) this.el.hidden = !away;
    if (away) this.place();
  }

  /** Stand `px` above the corner, clear of what sits along the plot's foot; 0 puts it back. */
  setLift(px: number): void {
    const lift = Math.max(0, Math.round(px));
    if (lift === this.lift) return;
    this.lift = lift;
    if (!this.el.hidden) this.place();
  }

  destroy(): void {
    this.el.remove();
  }

  private place(): void {
    const r = this.actions.plotRect();
    this.el.style.left = `${Math.round(r.x + r.width)}px`;
    this.el.style.top = `${Math.round(r.y + r.height) - this.lift}px`;
  }
}
