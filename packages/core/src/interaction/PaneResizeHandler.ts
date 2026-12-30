import type { Point, Rect, ResolvedLayout, PanelPosition } from '@tradecanvas/commons';

interface ResizeState {
  panelId: string;
  position: PanelPosition;
  startSize: number;
  startPos: Point;
}

interface DividerHit {
  panelId: string;
  orientation: 'horizontal' | 'vertical';
  position: PanelPosition;
  size: number;
}

/**
 * Drag a pane divider to resize the adjacent indicator panel. Pure geometry and
 * state — the Chart supplies the current resolved layout and applies the new
 * size. Hovering a divider yields a resize cursor, and the divider under the
 * pointer or being dragged is the one to draw lit (`litDivider`).
 */
export class PaneResizeHandler {
  private state: ResizeState | null = null;
  private layoutGetter: (() => ResolvedLayout) | null = null;
  private onResize: ((panelId: string, size: number) => void) | null = null;
  /** The panel whose divider the pointer is over. */
  private hovered: string | null = null;
  private onLit: (() => void) | null = null;

  constructor(private readonly tolerance = 4) {}

  configure(
    layoutGetter: () => ResolvedLayout,
    onResize: (panelId: string, size: number) => void,
    onLit?: () => void,
  ): void {
    this.layoutGetter = layoutGetter;
    this.onResize = onResize;
    this.onLit = onLit ?? null;
  }

  /**
   * The panel whose divider is drawn lit: the one being dragged, wherever the
   * pointer has gone, or else the one under the pointer. It says where a press
   * resizes, as the cursor does, and under a finger, which has no cursor,
   * which divider the finger took.
   */
  litDivider(): string | null {
    return this.state?.panelId ?? this.hovered;
  }

  /** The pointer is at `pos` where a press there would take a divider, or is not (null). */
  hover(pos: Point | null): void {
    const layout = pos ? this.layoutGetter?.() : null;
    this.relit(() => {
      this.hovered = pos && layout ? this.hitTest(pos, layout)?.panelId ?? null : null;
    });
  }

  /** Makes a change and tells `onLit` when the lit divider is another after it. */
  private relit(change: () => void): void {
    const before = this.litDivider();
    change();
    if (this.litDivider() !== before) this.onLit?.();
  }

  /** The divider hit at `pos`, with its panel's position + current size, or null. Pure. */
  hitTest(pos: Point, layout: ResolvedLayout, tolerance = this.tolerance): DividerHit | null {
    for (const d of layout.dividers) {
      if (within(pos, d.rect, tolerance)) {
        const panel = layout.panels.find((p) => p.config.id === d.panelId);
        if (panel) {
          return {
            panelId: d.panelId,
            orientation: d.orientation,
            position: panel.config.position,
            // As shown: a folded or maximised pane starts from its height on screen.
            size: d.orientation === 'horizontal' ? panel.rect.height : panel.rect.width,
          };
        }
      }
    }
    return null;
  }

  /** The resize cursor for a divider under `pos`, or null. */
  cursorAt(pos: Point): string | null {
    const layout = this.layoutGetter?.();
    if (!layout) return null;
    const hit = this.hitTest(pos, layout);
    if (!hit) return null;
    return hit.orientation === 'horizontal' ? 'ns-resize' : 'ew-resize';
  }

  /** Begin a resize if `pos` is on a divider, or within `tolerance` px (a finger's). Returns true if the drag started. */
  tryBegin(pos: Point, tolerance?: number): boolean {
    const layout = this.layoutGetter?.();
    if (!layout) return false;
    const hit = this.hitTest(pos, layout, Math.max(tolerance ?? 0, this.tolerance));
    if (!hit) return false;
    this.relit(() => {
      this.state = {
        panelId: hit.panelId,
        position: hit.position,
        startSize: hit.size,
        startPos: pos,
      };
    });
    return true;
  }

  move(pos: Point): void {
    const next = this.computeSize(pos);
    if (next) this.onResize?.(next.panelId, next.size);
  }

  /** The new size for the active drag at `pos`, or null. Pure (clamping is the Chart's job). */
  computeSize(pos: Point): { panelId: string; size: number } | null {
    const s = this.state;
    if (!s) return null;
    let delta = 0;
    switch (s.position) {
      case 'bottom':
        delta = s.startPos.y - pos.y; // drag up grows
        break;
      case 'top':
        delta = pos.y - s.startPos.y; // drag down grows
        break;
      case 'left':
        delta = pos.x - s.startPos.x; // drag right grows
        break;
      case 'right':
        delta = s.startPos.x - pos.x; // drag left grows
        break;
    }
    return { panelId: s.panelId, size: s.startSize + delta };
  }

  end(): void {
    this.relit(() => {
      this.state = null;
    });
  }

  isActive(): boolean {
    return this.state !== null;
  }
}

function within(pos: Point, rect: Rect, tol: number): boolean {
  return (
    pos.x >= rect.x - tol &&
    pos.x <= rect.x + rect.width + tol &&
    pos.y >= rect.y - tol &&
    pos.y <= rect.y + rect.height + tol
  );
}
