import type { DrawingStyle } from '@tradecanvas/commons';
import { ownFillColor } from '@tradecanvas/commons';
import { createIcon } from './icons.js';
import { EN_TRANSLATOR, type Translator } from './i18n.js';
import { escapeHtml } from './escapeHtml.js';
import { LINE_STYLES, SWATCHES, WIDTHS } from './WidgetDrawingStyle.js';
import { readToolbarPlace, writeToolbarPlace, type ToolbarPlace } from './selectionToolbarPlace.js';

/** Where the selection is and what can be done to it. */
export interface SelectionToolbarTarget {
  /** The selection's box, in px from the widget root's top-left. */
  rect: { x: number; y: number; width: number; height: number };
  /** The area the toolbar has to stay inside, same coordinates. */
  bounds: { x: number; y: number; width: number; height: number };
  /** The primary drawing's style, shown on the buttons. */
  style: DrawingStyle;
  /** All of the selection is locked: the lock button shows it, and unlocks. */
  locked: boolean;
  /** Some of the selection can be deleted (is not locked). */
  canDelete: boolean;
  canSettings: boolean;
  canAlert: boolean;
  /** The drawing is a Long/Short Position with levels an order can be placed from. */
  canOrder?: boolean;
  /** The drawing fills an area (a fill colour button). */
  canFill?: boolean;
  /** The drawing writes text (a text colour button). */
  canText?: boolean;
  /** Its words can be typed in place, over it (a button that opens the box). */
  canType?: boolean;
  /**
   * The buttons whose work the "more" menu does too, by their action (the host has the menu on,
   * and their entries in it): a toolbar wider than its chart gives those up first. Left out: none.
   */
  menuHolds?: readonly string[];
  /**
   * The drawing tools' button at the foot of the bounds, on a phone: a toolbar waiting at the
   * foot starts after it and stands level with it. Left out, or with no reach: no button there.
   */
  footButton?: {
    /** How far in from the bounds' left edge its box reaches, with the gap kept beside it (px). */
    reach: number;
    /** How far above the bounds' foot its middle is (px). */
    middle: number;
    /** How tall it is (px): a toolbar dragged into its line stays beside it. */
    height: number;
  };
}

export interface SelectionToolbarCallbacks {
  onStyle: (patch: Partial<Pick<DrawingStyle, 'color' | 'lineWidth' | 'lineStyle' | 'fillColor' | 'textColor'>>) => void;
  onSettings: () => void;
  /** Type the drawing's words in place. */
  onText: () => void;
  onAlert: () => void;
  /** Begin an order draft filled from the drawing. */
  onOrder: () => void;
  onLock: (locked: boolean) => void;
  /** The full drawing menu, opened under the given point (root px). */
  onMore: (x: number, y: number) => void;
  onDelete: () => void;
}

type Pop = 'color' | 'width' | 'lineStyle' | 'fill' | 'textColor';

/** The style key each colour picker sets. */
const COLOR_KEYS = { color: 'color', fill: 'fillColor', textColor: 'textColor' } as const;

/**
 * How far under the top of the plot the toolbar waits, px: under the legend's
 * first line, which sits in the same corner on a narrow chart.
 */
const HOME_TOP = 32;
/**
 * A toolbar this wide a share of the plot has no room beside the legend: it
 * waits at the foot of the plot instead, over the volume and clear of both.
 */
const NARROW_SHARE = 0.618;
/** How far the grip is dragged (px) before the toolbar leaves its place. */
const GRIP_DRAG_AFTER_PX = 4;
/** Space kept between the toolbar and the edge of its bounds, px. */
const EDGE = 4;
/** On the toolbar while the figure beside the width's line is given up (`.tcw-sel-num`). */
const TIGHT_CLASS = 'tcw-sel-toolbar--tight';
/**
 * On the toolbar while it is measured: on one line and as wide as its buttons ask. A narrow
 * widget's stylesheet keeps it to the chart's width, its buttons on a second line, so its width
 * as laid out never says it is too wide.
 */
const FITTING_CLASS = 'tcw-sel-toolbar--fitting';

/** One thing a toolbar wider than its room gives up: a button, or the width's figure. */
type Fold = { hide: string; inMenu?: true } | { tight: true };

/**
 * What a toolbar wider than its chart gives up, first to last, until it is on one line (at a
 * finger's 32 px a button, ten of them are wider than a phone, and wrapped: the bin alone on a
 * second line). First what the "more" menu holds too, each only while the menu has its entry
 * (`menuHolds`); then the figure beside the width's line, which its picker shows; then the two
 * colours the settings hold. The line's own colour, width and style, an order, the menu and the
 * bin stay.
 */
const FOLDS: readonly Fold[] = [
  { hide: 'alert', inMenu: true },
  { hide: 'lock', inMenu: true },
  { hide: 'text', inMenu: true },
  { hide: 'settings', inMenu: true },
  { tight: true },
  { hide: 'textColor' },
  { hide: 'fill' },
];
/** Swatches per row in the colour picker (arrow up and down move by a row). */
const SWATCH_COLUMNS = 4;
/** Widths the toolbar shows, px; a saved layout may hold anything. */
const MAX_WIDTH = 20;

/** A colour as CSS takes it, or null: saved layouts are not trusted to hold one. */
const COLOR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%/+-]+\)|[a-z]+)$/i;

function safeColor(value: unknown): string {
  return typeof value === 'string' && COLOR.test(value.trim()) ? value.trim() : '#7d8696';
}

function safeWidth(value: unknown): number {
  const w = Number(value);
  return Number.isFinite(w) && w > 0 ? Math.min(w, MAX_WIDTH) : 1;
}

function safeLineStyle(value: unknown): DrawingStyle['lineStyle'] {
  return (LINE_STYLES as readonly string[]).includes(value as string) ? value as DrawingStyle['lineStyle'] : 'solid';
}

/** Room between the toolbar and its pop, and kept between the pop and the chart's edges (px). */
const POP_GAP_PX = 6;
const POP_EDGE_PX = 4;

/**
 * Where the toolbar's pop goes, in the chart's box: under the toolbar from its button, above it
 * when there is no room under and there is above, and kept inside the box. In a narrow chart (a
 * grid's cell, a phone) it was cut at the right and at the bottom. A box with no size (not laid
 * out) leaves it under the button.
 */
export function popPlace(
  bar: { left: number; top: number; height: number },
  pop: { width: number; height: number },
  box: { width: number; height: number },
): { left: number; top: number } {
  const under = bar.top + bar.height + POP_GAP_PX;
  if (box.width <= 0 || box.height <= 0) return { left: bar.left, top: under };
  const above = bar.top - POP_GAP_PX - pop.height;
  const fitsUnder = under + pop.height <= box.height - POP_EDGE_PX;
  const top = fitsUnder || above < POP_EDGE_PX ? under : above;
  const left = Math.max(POP_EDGE_PX, Math.min(bar.left, box.width - pop.width - POP_EDGE_PX));
  return { left, top };
}

/**
 * A small toolbar that appears over the drawing a user selects, so its
 * colour, width and line style, its settings, lock and delete are one click
 * away instead of behind a right-click.
 */
export class WidgetSelectionToolbar {
  private el: HTMLDivElement;
  private pop: HTMLDivElement;
  private target: SelectionToolbarTarget | null = null;
  /** What the buttons were last built from. */
  private built = '';
  /** The room the buttons were last fitted to. */
  private fitted = '';
  private size: { w: number; h: number } | null = null;
  private openPop: Pop | null = null;
  /**
   * Where the user dragged the toolbar (root px): it stays there, for every drawing, until the grip
   * is double-clicked. Kept in this browser, so it is there when the page is opened again.
   */
  private pinned: ToolbarPlace | null = readToolbarPlace();
  private drag: { id: number; x: number; y: number; left: number; top: number; moved: boolean } | null = null;
  private readonly onDragMove = (e: PointerEvent) => {
    if (!this.drag || !this.target || e.pointerId !== this.drag.id) return;
    // A press on the grip with a wobble of the hand is no drag: the toolbar keeps its place.
    if (!this.drag.moved && Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) < GRIP_DRAG_AFTER_PX) return;
    this.drag.moved = true;
    this.pinned = { left: this.drag.left + e.clientX - this.drag.x, top: this.drag.top + e.clientY - this.drag.y };
    this.place(this.target);
  };
  private readonly onDragEnd = (e?: PointerEvent) => {
    if (e && this.drag && e.pointerId !== this.drag.id) return;
    // Kept as dropped, once the drag is over; a press on the grip that moved nothing keeps none.
    if (this.drag?.moved) writeToolbarPlace(this.pinned);
    this.drag = null;
    document.removeEventListener('pointermove', this.onDragMove);
    document.removeEventListener('pointerup', this.onDragEnd);
    document.removeEventListener('pointercancel', this.onDragEnd);
  };
  private readonly onDocDown = (e: PointerEvent) => {
    if (this.openPop && !this.el.contains(e.target as Node) && !this.pop.contains(e.target as Node)) this.closePop();
  };

  constructor(
    private readonly host: HTMLElement,
    private readonly callbacks: SelectionToolbarCallbacks,
    private readonly t: Translator = EN_TRANSLATOR,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'tcw-sel-toolbar';
    this.el.setAttribute('role', 'toolbar');
    this.el.setAttribute('aria-label', t('selectionToolbar.label'));
    this.el.hidden = true;
    this.pop = document.createElement('div');
    this.pop.className = 'tcw-sel-pop';
    this.pop.setAttribute('role', 'dialog');
    this.pop.hidden = true;
    host.append(this.el, this.pop);
    this.el.addEventListener('click', (e) => this.onClick(e));
    this.el.addEventListener('keydown', (e) => this.onKey(e));
    this.pop.addEventListener('click', (e) => this.onPick(e));
    this.pop.addEventListener('keydown', (e) => this.onPopKey(e));
    // Clicks on the toolbar must not reach the chart under it (and deselect).
    for (const el of [this.el, this.pop]) el.addEventListener('pointerdown', (e) => e.stopPropagation());
    // The grip drags the toolbar to a place of the user's own; a double-click sends it back to where it waits.
    this.el.addEventListener('pointerdown', (e) => {
      if (!(e.target as Element).closest('.tcw-sel-grip')) return;
      e.preventDefault();
      // A choice left open would stay behind as the toolbar moves.
      this.closePop();
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: parseFloat(this.el.style.left) || 0, top: parseFloat(this.el.style.top) || 0, moved: false };
      document.addEventListener('pointermove', this.onDragMove);
      document.addEventListener('pointerup', this.onDragEnd);
      // A touch the system takes back ends the drag too.
      document.addEventListener('pointercancel', this.onDragEnd);
    });
    this.el.addEventListener('dblclick', (e) => {
      if (!(e.target as Element).closest('.tcw-sel-grip') || !this.target) return;
      this.pinned = null;
      writeToolbarPlace(null);
      this.place(this.target);
    });
    document.addEventListener('pointerdown', this.onDocDown, true);
  }

  isOpen(): boolean {
    return !this.el.hidden;
  }

  show(target: SelectionToolbarTarget): void {
    this.target = target;
    const s = target.style;
    const key = [safeColor(s.color), safeWidth(s.lineWidth), safeLineStyle(s.lineStyle),
      target.locked, target.canDelete, target.canSettings, target.canAlert,
      target.canFill === true, target.canText === true, target.canType === true, target.canOrder === true, s.fillColor, s.textColor].join('|');
    const rebuilt = key !== this.built;
    if (rebuilt) {
      this.built = key;
      this.render(target);
    }
    this.el.hidden = false;
    // Fitted again as the chart's width changes, or what its foot keeps clear.
    const room = `${this.host.clientWidth}|${Math.round(target.bounds.width)}|${target.footButton?.reach ?? 0}|${(target.menuHolds ?? []).join()}`;
    if (rebuilt || room !== this.fitted) {
      this.fitted = room;
      this.fit(target);
      this.size = null;
    }
    if (!this.size) this.size = { w: this.el.offsetWidth, h: this.el.offsetHeight };
    this.place(target);
    if (this.openPop) this.placePop();
  }

  hide(): void {
    this.closePop();
    this.el.hidden = true;
    this.target = null;
  }

  destroy(): void {
    this.onDragEnd();
    document.removeEventListener('pointerdown', this.onDocDown, true);
    this.el.remove();
    this.pop.remove();
  }

  private render(target: SelectionToolbarTarget): void {
    const t = this.t;
    const color = safeColor(target.style.color);
    const width = safeWidth(target.style.lineWidth);
    const lineStyle = safeLineStyle(target.style.lineStyle);
    const locked = target.locked;
    const focused = this.el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.action : undefined;
    const btn = (action: string, label: string, inner: string, extra = '') =>
      `<button type="button" class="tcw-sel-btn${extra}" data-action="${action}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${inner}</button>`;
    const pop = (action: Pop, label: string, inner: string) =>
      btn(action, label, inner, ' tcw-sel-has-pop').replace('<button ', '<button aria-haspopup="dialog" aria-expanded="false" ');
    this.el.innerHTML = [
      '<span class="tcw-sel-grip" aria-hidden="true"></span>',
      pop('color', t('drawingSettings.color'), `<span class="tcw-sel-color" style="background:${escapeHtml(color)}"></span>`),
      pop('width', t('drawingSettings.lineWidth'), `<span class="tcw-sel-width" style="--w:${width}px"></span><span class="tcw-sel-num">${width}px</span>`),
      pop('lineStyle', t('drawingSettings.lineStyle'), lineGlyph(lineStyle)),
      target.canFill ? pop('fill', t('drawingSettings.fill'), `<span class="tcw-sel-color tcw-sel-fill" style="background:${escapeHtml(safeColor(ownFillColor(target.style) ?? color))}"></span>`) : '',
      target.canText ? pop('textColor', t('drawingSettings.textColor'), `<span class="tcw-sel-text" style="--c:${escapeHtml(safeColor(target.style.textColor ?? color))}">T</span>`) : '',
      target.canType ? btn('text', t('drawingSettings.text'), createIcon('textEdit', 15)) : '',
      '<span class="tcw-sel-sep" aria-hidden="true"></span>',
      target.canSettings ? btn('settings', t('legend.settings'), createIcon('settings', 15)) : '',
      target.canAlert ? btn('alert', t('drawingSettings.addAlert'), createIcon('bell', 15)) : '',
      target.canOrder ? btn('order', t('bracket.fromDrawing'), createIcon('receipt', 15)) : '',
      btn('lock', locked ? t('common.unlock') : t('common.lock'), createIcon(locked ? 'lock' : 'unlock', 15), locked ? ' tcw-sel-on' : '')
        .replace('<button ', `<button aria-pressed="${locked}" `),
      btn('more', t('legend.more'), createIcon('more', 15)),
      target.canDelete ? btn('delete', t('drawingMenu.delete'), createIcon('trash', 15), ' tcw-sel-danger') : '',
    ].join('');
    // One tab stop: the button that had focus (or the lock, when delete went with it), else the first.
    const buttons = this.buttons();
    const current = buttons.find((b) => b.dataset.action === focused)
      ?? (focused ? buttons.find((b) => b.dataset.action === 'lock') : undefined);
    this.rove(current ?? buttons[0], current !== undefined);
  }

  /** The buttons it shows: not those a narrow chart made it give up. */
  private buttons(): HTMLButtonElement[] {
    return [...this.el.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.hidden);
  }

  /**
   * On one line in the chart: everything it has where there is room, else less (`FOLDS`). At the
   * foot of a phone's plot it has the chart's width less the drawing tools' button to fit in.
   * Where nothing is laid out (no width to read), everything stays.
   */
  private fit(target: SelectionToolbarTarget): void {
    const focused = this.el.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
    for (const b of this.el.querySelectorAll<HTMLButtonElement>('button')) b.hidden = false;
    this.el.classList.remove(TIGHT_CLASS);
    const across = this.host.clientWidth - 2 * EDGE;
    if (across <= 0) return;
    const folds = FOLDS.filter((fold) => !('inMenu' in fold) || target.menuHolds?.includes(fold.hide) === true);
    let next = 0;
    const foldTo = (room: number) => {
      while (next < folds.length && this.el.offsetWidth > room) {
        const fold = folds[next++];
        if ('tight' in fold) this.el.classList.add(TIGHT_CLASS);
        else {
          const button = this.el.querySelector<HTMLButtonElement>(`[data-action="${fold.hide}"]`);
          if (button) button.hidden = true;
        }
      }
    };
    this.el.classList.add(FITTING_CLASS);
    foldTo(across);
    const clear = target.footButton?.reach ?? 0;
    if (clear > 0 && this.waitsAtFoot(this.el.offsetWidth, target)) foldTo(across - clear);
    this.el.classList.remove(FITTING_CLASS);
    // A choice left open on a button given up has nothing to open from.
    if (this.openPop && this.el.querySelector<HTMLElement>(`[data-action="${this.openPop}"]`)?.hidden) this.closePop();
    // The one tab stop, and the focus, may have been on a button given up.
    const shown = this.buttons();
    if (!shown.some((b) => b.tabIndex === 0)) this.rove(shown[0], false);
    if (focused?.hidden) this.rove(shown.find((b) => b.dataset.action === 'more') ?? shown[0], true);
  }

  /** A toolbar this wide has no room beside the legend at the top of its bounds: it waits at their foot. */
  private waitsAtFoot(width: number, target: SelectionToolbarTarget): boolean {
    return width > target.bounds.width * NARROW_SHARE;
  }

  /** Make `button` the toolbar's one tab stop, focusing it when asked. */
  private rove(button: HTMLButtonElement | undefined, focus: boolean): void {
    for (const b of this.buttons()) b.tabIndex = b === button ? 0 : -1;
    if (focus) button?.focus();
  }

  /**
   * At one place in its bounds (the price plot), whatever is selected and
   * wherever it is: centred near the top, or at the foot of a plot too narrow
   * for the toolbar beside the legend. It was put over the drawing itself, where it
   * covered what had just been drawn (a text, a price label) and had to be
   * dragged off every time. Where the user dropped it, once dragged.
   */
  private place(target: SelectionToolbarTarget): void {
    const { bounds } = target;
    const { w, h } = this.size ?? { w: 0, h: 0 };
    if (this.pinned) {
      const top = Math.max(bounds.y + EDGE, Math.min(this.pinned.top, bounds.y + bounds.height - h - EDGE));
      // Dragged into the line of the drawing tools' button, which is drawn over it: no further than beside it.
      const button = target.footButton && target.footButton.reach > 0 ? target.footButton : null;
      const buttonMiddle = bounds.y + bounds.height - (button?.middle ?? 0);
      const inItsLine = button !== null && top < buttonMiddle + button.height / 2 && top + h > buttonMiddle - button.height / 2;
      const least = bounds.x + EDGE + (inItsLine ? button.reach : 0);
      const left = Math.max(least, Math.min(this.pinned.left, bounds.x + bounds.width - w - EDGE));
      this.el.style.left = `${Math.round(left)}px`;
      this.el.style.top = `${Math.round(top)}px`;
      return;
    }
    const narrow = this.waitsAtFoot(w, target);
    // At the foot, after the drawing tools' button on a phone, and level with it.
    const beside = narrow && target.footButton && target.footButton.reach > 0 ? target.footButton : null;
    const left = Math.max(bounds.x + EDGE + (beside?.reach ?? 0), bounds.x + (bounds.width - w) / 2);
    const lowest = bounds.y + bounds.height - h - EDGE - Math.max(0, (beside?.middle ?? 0) - EDGE - h / 2);
    const top = Math.max(bounds.y + EDGE, narrow ? lowest : Math.min(bounds.y + HOME_TOP, lowest));
    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }

  private onClick(e: MouseEvent): void {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-action]');
    if (!b) return;
    this.rove(b, false);
    const action = b.dataset.action!;
    if (action === 'color' || action === 'width' || action === 'lineStyle' || action === 'fill' || action === 'textColor') {
      if (this.openPop === action) this.closePop();
      else this.openPopover(action, b);
      return;
    }
    this.closePop();
    if (action === 'settings') this.callbacks.onSettings();
    else if (action === 'text') this.callbacks.onText();
    else if (action === 'alert') this.callbacks.onAlert();
    else if (action === 'order') this.callbacks.onOrder();
    else if (action === 'lock') this.callbacks.onLock(!this.target?.locked);
    else if (action === 'delete') this.callbacks.onDelete();
    else if (action === 'more') {
      const r = b.getBoundingClientRect();
      const root = this.host.getBoundingClientRect();
      this.callbacks.onMore(r.left - root.left, r.bottom - root.top + EDGE);
    }
  }

  /** Arrow keys, Home and End move along the toolbar, as a toolbar's should. */
  private onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape' && this.openPop) {
      e.stopPropagation();
      this.closePop(true);
      return;
    }
    const buttons = this.buttons();
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const next = e.key === 'ArrowRight' ? (i + 1) % buttons.length
      : e.key === 'ArrowLeft' ? (i - 1 + buttons.length) % buttons.length
        : e.key === 'Home' ? 0
          : e.key === 'End' ? buttons.length - 1
            : -1;
    if (next < 0) return;
    e.preventDefault();
    this.rove(buttons[next], true);
  }

  private openPopover(kind: Pop, anchor: HTMLButtonElement): void {
    const s = this.target!.style;
    // Each picker shows the colour it sets: the line's, the fill's or the text's.
    const color = safeColor(kind === 'fill' ? ownFillColor(s) ?? s.color : kind === 'textColor' ? s.textColor ?? s.color : s.color).toLowerCase();
    const width = safeWidth(s.lineWidth);
    const lineStyle = safeLineStyle(s.lineStyle);
    const pick = (cls: string, on: boolean, attrs: string, inner = '') =>
      `<button type="button" class="${cls}${on ? ' tcw-sel-on' : ''}" aria-pressed="${on}" ${attrs}>${inner}</button>`;
    this.openPop = kind;
    if (kind === 'color' || kind === 'fill' || kind === 'textColor') {
      this.pop.innerHTML = SWATCHES.map((c) =>
        pick('tcw-sel-swatch', c.toLowerCase() === color, `data-color="${c}" style="background:${c}" aria-label="${c}"`)).join('');
    } else if (kind === 'width') {
      this.pop.innerHTML = WIDTHS.map((w) =>
        pick('tcw-sel-option', w === width, `data-width="${w}"`, `<span class="tcw-sel-width" style="--w:${w}px"></span>${w}px`)).join('');
    } else {
      this.pop.innerHTML = LINE_STYLES.map((ls) =>
        pick('tcw-sel-option', ls === lineStyle, `data-style="${ls}"`, lineGlyph(ls) + escapeHtml(this.t(`drawingSettings.lineStyle.${ls}`)))).join('');
    }
    this.pop.className = `tcw-sel-pop tcw-sel-pop--${kind}`;
    this.pop.setAttribute('aria-label', anchor.getAttribute('aria-label') ?? '');
    this.pop.hidden = false;
    for (const b of this.el.querySelectorAll('[aria-expanded="true"]')) b.setAttribute('aria-expanded', 'false');
    anchor.setAttribute('aria-expanded', 'true');
    this.placePop();
    this.pop.querySelector<HTMLButtonElement>('.tcw-sel-on, button')?.focus();
  }

  /** Arrow keys move through the choices (by a row in the colours); Escape goes back to the toolbar. */
  private onPopKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.stopPropagation();
      this.closePop(true);
      return;
    }
    const options = [...this.pop.querySelectorAll<HTMLButtonElement>('button')];
    const i = options.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const row = this.openPop === 'color' || this.openPop === 'fill' || this.openPop === 'textColor' ? SWATCH_COLUMNS : 1;
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1
      : e.key === 'ArrowDown' ? row : e.key === 'ArrowUp' ? -row : 0;
    if (!step) return;
    e.preventDefault();
    options[(i + step + options.length) % options.length].focus();
  }

  private placePop(): void {
    const anchor = this.el.querySelector<HTMLElement>(`[data-action="${this.openPop}"]`);
    if (!anchor) return;
    const host = this.pop.offsetParent as HTMLElement | null;
    const at = popPlace(
      { left: this.el.offsetLeft + anchor.offsetLeft, top: this.el.offsetTop, height: this.el.offsetHeight },
      { width: this.pop.offsetWidth, height: this.pop.offsetHeight },
      { width: host?.clientWidth ?? 0, height: host?.clientHeight ?? 0 },
    );
    this.pop.style.left = `${at.left}px`;
    this.pop.style.top = `${at.top}px`;
  }

  private onPick(e: MouseEvent): void {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    const colorKey = this.openPop && this.openPop in COLOR_KEYS ? COLOR_KEYS[this.openPop as keyof typeof COLOR_KEYS] : 'color';
    if (b.dataset.color) this.callbacks.onStyle({ [colorKey]: b.dataset.color });
    else if (b.dataset.width) this.callbacks.onStyle({ lineWidth: Number(b.dataset.width) });
    else if (b.dataset.style) this.callbacks.onStyle({ lineStyle: safeLineStyle(b.dataset.style) });
    this.closePop(true);
  }

  private closePop(refocus = false): void {
    if (!this.openPop) return;
    const anchor = this.el.querySelector<HTMLButtonElement>(`[data-action="${this.openPop}"]`);
    anchor?.setAttribute('aria-expanded', 'false');
    this.openPop = null;
    this.pop.hidden = true;
    if (refocus) anchor?.focus();
  }
}

/** A short line drawn in the given style, for the line-style button and options. */
function lineGlyph(style: DrawingStyle['lineStyle']): string {
  const dash = style === 'dashed' ? ' stroke-dasharray="4 3"' : style === 'dotted' ? ' stroke-dasharray="1 3" stroke-linecap="round"' : '';
  return `<svg class="tcw-sel-line" width="22" height="10" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" stroke="currentColor" stroke-width="2"${dash}/></svg>`;
}
