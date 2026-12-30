import { WidgetSelectionToolbar } from './WidgetSelectionToolbar.js';
import { DrawingTemplateStore } from './DrawingTemplateStore.js';
import type { WidgetDrawingSettings, DrawingTemplateLook } from './WidgetDrawingSettings.js';
import { TEXT_COLORS, TEXT_LAYOUTS, TEXT_PLACES } from './drawingText.js';
import { WidgetInlineText } from './WidgetInlineText.js';
import { WidgetNamePrompt } from './WidgetNamePrompt.js';
import { fill } from './i18n.js';
import { DRAWING_MENU_FEATURES } from './widgetFeatures.js';
import { positionLevels } from '@tradecanvas/core';
import type { ChartWidget } from './ChartWidget.js';

/** A text drawing's size when neither it nor its tool sets one. */
const DEFAULT_TEXT_SIZE = 13;
/** How far a press on the chart travels (px) before it is a drag, and the selection toolbar goes. */
const DRAG_HIDES_AFTER_PX = 4;
/** The left button (a finger, a pen's tip) in a pointer event's `buttons`. */
const LEFT_BUTTON_HELD = 1;
/** The room a text box keeps round its words (`textBox.ts`), which the typing box keeps too. */
const TEXT_PAD_X = 8;
const TEXT_PAD_Y = 6;
/** A line of words' height, as a multiple of their size. */
const TEXT_LINE_GAP = 1.3;
/** How wide the typing box of a line with no words yet is (px). */
const EMPTY_TEXT_WIDTH = 120;
/** How much taller than its lines a box round words is before they are taken as turned (px). */
const TURNED_SLACK = 2;
/** How far off a line's words a double-click still counts as on them (px). */
const TEXT_REACH = 8;
/** Most lines a line's or a box's words show (`lineText.ts`). */
const MAX_TEXT_LINES = 20;

/** The box around all the given boxes (nulls skipped); null when there are none. */
function unionRects(rects: (Box | null)[]): Box | null {
  const boxes = rects.filter((r): r is Box => r !== null);
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((r) => r.x));
  const y = Math.min(...boxes.map((r) => r.y));
  const right = Math.max(...boxes.map((r) => r.x + r.width));
  const bottom = Math.max(...boxes.map((r) => r.y + r.height));
  return { x, y, width: right - x, height: bottom - y };
}

type Box = { x: number; y: number; width: number; height: number };

/** The selection toolbar's buttons whose work a drawing's menu does too, where the host leaves their entries in it. */
const TOOLBAR_IN_MENU = ['alert', 'lock', 'text', 'settings'] as const;

/** What editing a drawing reads of the widget around it, and asks of it. */
export interface DrawingEditHost {
  readonly chart: ChartWidget['chart'];
  readonly chartContainer: ChartWidget['chartContainer'];
  chartOffset: ChartWidget['chartOffset'];
  readonly destroyed: ChartWidget['destroyed'];
  readonly docking: ChartWidget['docking'];
  readonly drawingSettingsPart: ChartWidget['drawingSettingsPart'];
  drawingToolName: ChartWidget['drawingToolName'];
  readonly featureState: ChartWidget['featureState'];
  /** The order ticket is there to fill (trading was on when the widget was built). */
  readonly orderTicketReady: boolean;
  /** On a phone, the drawing tools' button at the plot's foot: its reach from the plot's left edge, its middle above the foot and its height (px); null where it does not show. */
  readonly toolsButton: { reach: number; middle: number; height: number } | null;
  readonly root: ChartWidget['root'];
  say: ChartWidget['say'];
  readonly t: ChartWidget['t'];
  readonly ui: ChartWidget['ui'];
  whenLoaded: ChartWidget['whenLoaded'];
}

/**
 * Editing a drawing in the widget: the toolbar over the one selected, the words of a text
 * typed in place on the chart, its settings dialog (a text just drawn taken back on Cancel),
 * and saving its look as a template.
 */
export class WidgetDrawingEdit {
  constructor(private readonly host: DrawingEditHost) {}

  /** A text drawn just now whose words the settings ask for: Cancel there takes it back. */
  justDrawnText: string | null = null;

  /** A text drawing's words typed in place over it. */
  inlineText: WidgetInlineText | null = null;

  /** The drawing whose words are being typed in place, and whether it was just drawn. */
  inlineTextId: string | null = null;

  inlineTextNew = false;

  /** The chart's type sizes the look last wrote: a host's own change since makes them the new base. */
  chartFontWritten: { sizeSmall: number; sizeMedium: number; sizeLarge: number } | null = null;

  /** Stops waiting to ask for a just-drawn text's words (the widget goes, or another text is drawn first). */
  cancelTextPrompt: (() => void) | null = null;

  selectionToolbar: WidgetSelectionToolbar | null = null;

  selectionToolbarFrame: number | null = null;

  /** Asks a drawing template's name, over the drawing's settings. */
  drawingTemplatePrompt: WidgetNamePrompt | null = null;

  /** A press on the chart that has become a drag: the toolbar is away until it ends. */
  private dragOnChart = false;

  /**
   * Keep the selection toolbar out of the way of a drag on `chartEl`: it goes
   * once a press there has travelled `DRAG_HIDES_AFTER_PX` (a drawing moved
   * or reshaped, the chart panned under one), and comes back, where the
   * selection then is, when the press ends. Returns what stops the watching.
   */
  hideToolbarWhileDragging(chartEl: HTMLElement): () => void {
    // Only the pointer that pressed is followed: a second finger moving or lifting is not this drag.
    let from: { id: number; x: number; y: number } | null = null;
    const move = (e: PointerEvent): void => {
      if (!from || e.pointerId !== from.id) return;
      // The button is not held any more: the release was missed (it went to a menu, or outside the window).
      if ((e.buttons & LEFT_BUTTON_HELD) === 0) return end();
      if (this.dragOnChart) return;
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < DRAG_HIDES_AFTER_PX) return;
      this.dragOnChart = true;
      this.selectionToolbar?.hide();
    };
    const release = (e: PointerEvent): void => {
      if (from && e.pointerId === from.id) end();
    };
    const end = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      from = null;
      if (!this.dragOnChart) return;
      this.dragOnChart = false;
      this.updateSelectionToolbar();
    };
    // Watched whether or not the toolbar shows: the chart picks a drawing up after this press is
    // seen, and a drawing picked and dragged in one press is in the toolbar's way just the same.
    const press = (e: PointerEvent): void => {
      if (from || e.button !== 0) return;
      // On the chart itself: a control over it (the legend, a bar of buttons) has its own drags.
      if (e.target !== chartEl && !(e.target instanceof HTMLCanvasElement)) return;
      from = { id: e.pointerId, x: e.clientX, y: e.clientY };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
    };
    chartEl.addEventListener('pointerdown', press);
    return () => {
      chartEl.removeEventListener('pointerdown', press);
      end();
    };
  }

  /** `updateSelectionToolbar` on the next frame, once, while the toolbar shows. */
  scheduleSelectionToolbar(): void {
    if (this.selectionToolbarFrame !== null || !this.selectionToolbar?.isOpen()) return;
    this.selectionToolbarFrame = requestAnimationFrame(() => {
      this.selectionToolbarFrame = null;
      this.updateSelectionToolbar();
    });
  }

  /**
   * Show the selection toolbar over the selected drawings, or hide it: when
   * nothing is selected, while a tool, the eraser or the zoom area is on, or
   * while a press on the chart is dragged.
   */
  updateSelectionToolbar(): void {
    const toolbar = this.selectionToolbar;
    if (!toolbar || this.host.destroyed) return;
    const selected = this.host.chart.getSelectedDrawingIds();
    // Away too while a press on the chart is dragged: it would be over what is dragged.
    if (!this.host.featureState.selectionToolbar || !selected?.length || this.dragOnChart) {
      toolbar.hide();
      return;
    }
    const ids = new Set(selected);
    const drawings = this.host.chart.getDrawings().filter((d) => ids.has(d.id) && this.host.chart.isDrawingShown(d.id));
    const busy = this.host.chart.getDrawingTool() !== null || this.host.chart.isEraserMode() || this.host.chart.isZoomAreaMode();
    if (busy || drawings.length === 0) {
      toolbar.hide();
      return;
    }
    const offset = this.host.chartOffset();
    const primary = drawings[0];
    // A Long/Short Position with levels to place offers an order here, while trading is on.
    const canOrder = drawings.length === 1
      && this.host.featureState.orderTicket
      && this.host.orderTicketReady
      && this.host.chart.getFeatures().trading
      && positionLevels(primary) !== null;
    // The pane the drawing is on, for where the selection is: the price plot, or an indicator pane.
    const plot = (primary.paneId !== undefined
      ? this.host.chart.getIndicatorPanes().find((pane) => pane.instanceId === primary.paneId)?.rect
      : undefined) ?? this.host.chart.getPlotRect();
    // The toolbar itself waits on the price plot whichever pane the drawing is on: an indicator
    // pane is often lower than the toolbar and its drawing together.
    const home = this.host.chart.getPlotRect();
    // Over all of them; at the top of the plot when none is on screen (an
    // extended line crossing it far from its anchors).
    // A text's box with it, so the toolbar never covers the words a double-click is for.
    const rect = unionRects(drawings.flatMap((d) => [this.host.chart.getDrawingRect(d.id), this.host.chart.getDrawingTextRect?.(d.id) ?? null]))
      ?? { x: plot.x + plot.width / 2, y: plot.y, width: 0, height: 0 };
    toolbar.show({
      rect: { x: rect.x + offset.x, y: rect.y + offset.y, width: rect.width, height: rect.height },
      bounds: { x: home.x + offset.x, y: home.y + offset.y, width: home.width, height: home.height },
      style: primary.style,
      locked: drawings.every((d) => d.locked),
      canDelete: drawings.some((d) => !d.locked),
      canSettings: this.host.featureState.drawingSettings && drawings.length === 1,
      canAlert: this.host.featureState.alerts && drawings.length === 1 && this.host.chart.canAddDrawingAlert(primary.id),
      canOrder,
      canFill: this.host.chart.getDrawingToolDescriptor(primary.type)?.fill === true,
      canText: this.host.chart.getDrawingToolDescriptor(primary.type)?.text === true,
      canType: drawings.length === 1 && this.canTypeText(primary.id),
      menuHolds: this.host.featureState['menu.drawing']
        ? TOOLBAR_IN_MENU.filter((action) => DRAWING_MENU_FEATURES[action].every((name) => this.host.featureState[name]))
        : [],
      footButton: this.host.toolsButton ?? undefined,
    });
  }

  /** Whether a drawing's words can be typed in place: a text's, or those a line or a box writes; not a locked one's. */
  canTypeText(id: string): boolean {
    const drawing = this.host.chart.getDrawings().find((d) => d.id === id);
    return drawing !== undefined && !drawing.locked && (TEXT_LAYOUTS[drawing.type] !== undefined || TEXT_PLACES.has(drawing.type));
  }

  /** Whether a point of the chart (px) is on a drawing's words, or a few pixels off them. */
  isOnDrawingText(id: string, x: number, y: number): boolean {
    const box = this.host.chart.getDrawingTextRect(id);
    return box !== null && box !== undefined
      && x >= box.x - TEXT_REACH && x <= box.x + box.width + TEXT_REACH
      && y >= box.y - TEXT_REACH && y <= box.y + box.height + TEXT_REACH;
  }

  /** Type a drawing's words in place (the toolbar's button, its menu); in its settings when its box is not on the chart. */
  editDrawingText(id: string): void {
    if (!this.canTypeText(id)) return;
    if (!this.editTextInPlace(id, false)) this.openDrawingSettings(id, { tab: 'text' });
  }

  /**
   * Where the typing box of a line's or a shape's words goes, in the chart's
   * pixels: over the words as drawn, with the room a text box keeps round
   * its words; with no words yet, where the first would be read (the middle
   * of a line, the head of a box). Null for a drawing off the chart.
   */
  private placedTextRect(id: string, type: string, lineHeight: number): { x: number; y: number; width: number; height: number } | null {
    const words = this.host.chart.getDrawingTextRect(id);
    if (words) {
      // As the chart counts them: without the blank ones at either end, and no more than it draws.
      const text = (this.host.chart.getDrawings().find((d) => d.id === id)?.style.text ?? '').trim();
      const lines = Math.min(MAX_TEXT_LINES, text.split('\n').length);
      const upright = lines * lineHeight;
      // Along a sloping line the words are turned, and the box round them is taller than they are:
      // the typing box is level, as long as the words and as tall as their lines, about their middle.
      const turned = words.height > upright + TURNED_SLACK;
      const width = turned ? Math.hypot(words.width, words.height) : words.width;
      const height = turned ? upright : words.height;
      return {
        x: words.x + (words.width - width) / 2 - TEXT_PAD_X,
        y: words.y + (words.height - height) / 2 - TEXT_PAD_Y,
        width: width + TEXT_PAD_X * 2,
        height: height + TEXT_PAD_Y * 2,
      };
    }
    const shape = this.host.chart.getDrawingRect(id);
    if (!shape) return null;
    const height = lineHeight + TEXT_PAD_Y * 2;
    const x = shape.x + (shape.width - EMPTY_TEXT_WIDTH) / 2;
    // A box writes at its head, inside it; a line over its middle.
    const y = type === 'rectangle' ? shape.y : shape.y + shape.height / 2 - height;
    return { x, y, width: EMPTY_TEXT_WIDTH, height };
  }

  /**
   * Type a text drawing's words in place, over its box: Enter or a click away
   * keeps them, Escape puts them back. One just drawn (`justDrawn`) is taken
   * back on Escape or with no words. False when its box is not on the chart
   * (hidden, its text turned off): the settings ask for the words instead.
   */
  editTextInPlace(id: string, justDrawn: boolean): boolean {
    // Already being typed in: the box is open.
    if (id === this.inlineTextId && this.inlineText?.isOpen()) return true;
    const drawing = this.host.chart.getDrawings().find((d) => d.id === id);
    const editor = this.inlineText;
    const layout = drawing ? TEXT_LAYOUTS[drawing.type] : undefined;
    // A line's or a shape's words: written along it or in it, and it is whole without them.
    const placed = drawing !== undefined && !layout && TEXT_PLACES.has(drawing.type);
    if (!drawing || !editor || drawing.locked || (!layout && !placed)) return false;
    // A text just drawn takes its words into the step that made it; an old one's edit is a step of its own.
    if (!justDrawn && !this.host.chart.beginDrawingEdit(id)) return false;
    const style = drawing.style;
    // A line's words at the size the chart writes them (the look's, without one of their own), so they don't jump as the box opens.
    const size = (placed ? this.host.chart.getDrawingTextSize(id) : null) || style.fontSize || layout?.fontSize || DEFAULT_TEXT_SIZE;
    const before = style.text ?? '';
    const end = (keep: boolean) => {
      this.inlineTextId = null;
      if (justDrawn) {
        if (!keep) this.host.chart.takeBackDrawing(id);
      } else {
        this.host.chart.endDrawingEdit(id, { cancel: !keep });
      }
      this.host.docking.refreshObjects();
    };
    const opened = editor.open({
      rect: () => {
        const box = placed ? this.placedTextRect(id, drawing.type, size * TEXT_LINE_GAP) : this.host.chart.getDrawingTextRect(id);
        if (!box) return null;
        const at = this.host.chartContainer.getBoundingClientRect();
        return { x: at.left + box.x, y: at.top + box.y, width: box.width, height: box.height };
      },
      text: before,
      font: {
        size,
        bold: style.bold === true,
        italic: style.italic === true,
        family: this.host.chart.getFont?.()?.family ?? this.host.ui.font.family,
      },
      color: style.textColor ?? TEXT_COLORS[drawing.type] ?? style.color,
      label: this.host.t('drawingSettings.text'),
      placeholder: placed ? this.host.t('drawingSettings.text') : this.host.drawingToolName(drawing.type),
      onInput: (text) => (justDrawn ? this.host.chart.amendNewDrawing(id, { style: { text } }) : this.host.chart.updateDrawing(id, { style: { text } })),
      // No words: a text just drawn goes, an old one keeps what it said. Blank lines at the end go.
      onCommit: (text) => {
        const kept = text.replace(/\s+$/, '');
        if (placed) {
          // The words it had (none, and only spaces typed): nothing to record.
          if (kept === before) {
            end(false);
            return;
          }
          // No words is what a line had before it was given any.
          if (kept !== text) this.host.chart.updateDrawing(id, { style: { text: kept } });
          end(true);
          return;
        }
        if (kept && kept !== text) {
          if (justDrawn) this.host.chart.amendNewDrawing(id, { style: { text: kept } });
          else this.host.chart.updateDrawing(id, { style: { text: kept } });
        }
        end(kept.length > 0);
      },
      onCancel: () => end(false),
      returnFocus: () => this.host.chartContainer.querySelector<HTMLElement>('[tabindex]') ?? this.host.chartContainer,
    });
    if (!opened) {
      if (!justDrawn) this.host.chart.endDrawingEdit(id, { cancel: true });
      return false;
    }
    this.inlineTextId = id;
    this.inlineTextNew = justDrawn;
    return true;
  }

  /** Open a drawing's settings (double-click on it, or the object tree's settings button). */
  openDrawingSettings(id: string, how: { tab?: 'text'; justDrawn?: boolean } = {}): void {
    this.host.whenLoaded(this.host.drawingSettingsPart, () => this.host.featureState.drawingSettings, (dialog) => this.showDrawingSettings(dialog, id, how));
  }

  private showDrawingSettings(dialog: WidgetDrawingSettings, id: string, how: { tab?: 'text'; justDrawn?: boolean }): void {
    // Looked up once the dialog is in: the drawing may have gone while its code loaded.
    const drawing = this.host.chart.getDrawings().find((d) => d.id === id);
    const descriptor = drawing ? this.host.chart.getDrawingToolDescriptor(drawing.type) : null;
    if (!drawing || !descriptor) return;
    dialog.open({
      id,
      type: drawing.type,
      name: this.host.drawingToolName(drawing.type),
      style: { ...drawing.style },
      options: this.host.chart.getDrawingOptions(id),
      defs: descriptor.options ?? {},
      anchors: drawing.anchors.map((a) => ({ ...a })),
      fill: descriptor.fill === true,
      text: descriptor.text === true,
      textLayout: TEXT_LAYOUTS[drawing.type],
      textColor: TEXT_COLORS[drawing.type],
      textPlace: TEXT_PLACES.has(drawing.type),
      coordinates: descriptor.anchoring !== 'screen',
      intervals: drawing.intervals ?? null,
    }, { tab: how.tab });
    // Set once it is open (opening ends the edit before it): a Cancel on the words of a text just drawn takes the text back.
    if (how.justDrawn && dialog.isOpen()) this.justDrawnText = id;
  }

  /** Save a drawing's look as a template of its tool, asking for its name over the drawing's settings. */
  promptSaveDrawingTemplate(templates: DrawingTemplateStore, look: DrawingTemplateLook): void {
    this.drawingTemplatePrompt ??= new WidgetNamePrompt(this.host.root, this.host.t);
    this.drawingTemplatePrompt.open({
      title: this.host.t('drawingSettings.saveTemplateTitle'),
      submitLabel: this.host.t('common.save'),
      placeholder: this.host.drawingToolName(look.type),
      onSubmit: (name) => {
        templates.save(name, look.style, { type: look.type, options: look.options });
        this.host.say(fill(this.host.t('templates.saved'), { name: name.trim() }));
      },
    });
  }
}
