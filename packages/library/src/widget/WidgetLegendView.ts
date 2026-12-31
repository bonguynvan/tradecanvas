import { indicatorNameLength, widgetIndicatorLabel } from './indicatorInputWords.js';
import { WidgetContextMenu, type ContextMenuEntry } from './WidgetContextMenu.js';
import { type IndicatorLegendPane, type IndicatorLegendRow, type PaneAction } from './WidgetIndicatorLegend.js';
import { indicatorPointAt, legendValues } from './legendValues.js';
import { compareLegendRows, formatComparePrice, readsComparePrice } from './compareLegend.js';
import { coarsePointer } from './formControls.js';
import { pickHostItem, withHostItems } from './hostMenus.js';
import { CHART_SPACING, type ChartDensity } from '@tradecanvas/commons';
import { fill } from './i18n.js';
import { COMPARE_COLORS, type WidgetCompares } from './WidgetCompares.js';
import { compareWayOptions, isCompareWay } from './widgetCompare.js';
import { SYMBOL_INDICATOR_IDS } from '@tradecanvas/core';
import type { ChartWidget } from './ChartWidget.js';

/** A pane's row starts below the divider's grab zone (±6 px), so it never blocks a resize. */
const PANE_ROW_TOP = 7;

/**
 * From one row's top to the next, of the indicators sharing a pane (px): a row is 16 px, and its
 * name takes a pointer's 20 px of a press, down from its top; under a finger 32, and a pixel between.
 * As `.tcw-ind-legend-name::after` in WidgetStyles.css makes it: change both together.
 */
const PANE_ROW_STEP = 20;
const PANE_ROW_STEP_COARSE = 33;
/** A pane's row and the pixel under it (px): the last row of a short pane is kept this far inside its foot. */
const PANE_ROW_FOOT = 17;

/**
 * Where a row starts under its pane's top (px). The rows of one pane stand `step` apart; in a pane
 * too short for that they stand closer, evenly, the last a pixel inside the pane's foot, so that
 * each name shows; in one with no room for two, they lie over each other at its top.
 */
function paneRowTop(row: number, rows: number, height: number, step: number): number {
  const last = Math.max(PANE_ROW_TOP, height - PANE_ROW_FOOT);
  const apart = rows > 1 ? Math.min(step, (last - PANE_ROW_TOP) / (rows - 1)) : step;
  return Math.round(PANE_ROW_TOP + row * apart);
}

/**
 * A row of the price pane's stack and the pixel under it (px), as `.tcw-ind-legend-row` in
 * WidgetStyles.css draws it: a line of 20 px, under a finger the 32 its name takes.
 */
const STACK_ROW_STEP = 21;
const STACK_ROW_STEP_COARSE = 33;

/** How many rows of the stack the price pane has the height for, from `top` to its foot. */
function stackRowsFit(top: number, foot: number): number {
  return Math.max(0, Math.floor((foot - top) / (coarsePointer() ? STACK_ROW_STEP_COARSE : STACK_ROW_STEP)));
}

/** Where a pane's buttons (move, fold, maximise) sit below its top edge. */
const PANE_CONTROLS_TOP = 3;

/**
 * A pane's button, the gap between two and the padding around them (px), as `.tcw-pane-btn` and
 * `.tcw-pane-controls` in WidgetStyles.css draw them: change both together.
 */
const PANE_BUTTON = 18;
/** The gap between two: each reaches a pixel into it, so a pointer's press takes 20 px of a button. */
const PANE_BUTTON_GAP = 2;
/** The gap between two on a coarse pointer, where each reaches all of it to its left: a finger's 32 px. */
const PANE_BUTTON_GAP_COARSE = 14;
/** How far left of a pane's buttons the first one's reach goes on a coarse pointer: a row keeps clear of it too. */
const PANE_HIT_REACH_COARSE = 14;
const PANE_CONTROLS_PAD = 1;
/** Between a pane's first row and its buttons (px). */
const PANE_ROW_CONTROLS_GAP = 4;

/**
 * How many buttons a pane shows at its top right: as `WidgetIndicatorLegend` hides them, and
 * each only with its switch on (`features`: `pane.move`, `pane.collapse`, `pane.maximize`).
 */
function paneButtonCount(
  pane: { canMoveUp: boolean; canMoveDown: boolean; maximized: boolean },
  on: { move: boolean; collapse: boolean; maximize: boolean },
): number {
  const maximize = on.maximize ? 1 : 0;
  if (pane.maximized) return maximize;
  const move = on.move ? (pane.canMoveUp ? 1 : 0) + (pane.canMoveDown ? 1 : 0) : 0;
  return move + (on.collapse ? 1 : 0) + maximize;
}

/** The room a pane's buttons take across its top, with the gap a row keeps from them (px); none without any. */
function paneControlsRoom(buttons: number, coarse = coarsePointer()): number {
  if (buttons === 0) return 0;
  const gap = coarse ? PANE_BUTTON_GAP_COARSE : PANE_BUTTON_GAP;
  const reach = coarse ? PANE_HIT_REACH_COARSE : 0;
  return buttons * PANE_BUTTON + (buttons - 1) * gap + 2 * PANE_CONTROLS_PAD + PANE_ROW_CONTROLS_GAP + reach;
}

/** A row's own padding either side of its text, px: what it stands nearer the edge than the chart's legend. */
const ROW_PAD = 4;

/**
 * Gap between the on-chart indicator rows and the plot or pane edge, px: the
 * chart's legend inset less the rows' padding, so their text starts where the
 * price legend's does (4 on a compact chart, 8 on a comfortable one).
 */
export function legendRowInset(chart: { getDensity?: () => ChartDensity }): number {
  return CHART_SPACING[chart.getDensity?.() ?? 'comfortable'].legendInset - ROW_PAD;
}

/** How far under the OHLCV legend's foot the indicator rows start (px). */
export const STACK_GAP = 1;

/**
 * Whether an indicator's lines are in the chart's own prices, written as it
 * writes them: not another symbol's (a compare, a spread, a ratio), nor one
 * on a scale of its own on the left.
 */
export function readsChartPrices(ind: { id: string; scale?: 'left' }): boolean {
  return !SYMBOL_INDICATOR_IDS.has(ind.id) && ind.scale !== 'left';
}

/** What the legend reads of the widget around it, and asks of it. */
export interface LegendHost {
  readonly alerting: ChartWidget['alerting'];
  readonly chart: ChartWidget['chart'];
  readonly destroyed: ChartWidget['destroyed'];
  readonly featureState: ChartWidget['featureState'];
  handleRemoveIndicator: ChartWidget['handleRemoveIndicator'];
  readonly indicatorLegend: ChartWidget['indicatorLegend'];
  /** Sell and Buy under the legend: the indicators' rows stand under them. */
  readonly quoteButtons: ChartWidget['trading']['quoteButtons'];
  indicatorValueText: ChartWidget['indicatorValueText'];
  readonly legendHoverIndex: ChartWidget['legendHoverIndex'];
  openIndicatorSettings: ChartWidget['openIndicatorSettings'];
  readonly options: ChartWidget['options'];
  readonly root: ChartWidget['root'];
  readonly settingsState: ChartWidget['chartSettings']['settingsState'];
  readonly t: ChartWidget['t'];
  /** A compare's symbol and way, to show it another way from its menu. */
  compareOf: WidgetCompares['compareOf'];
  changeCompareWay: WidgetCompares['changeCompareWay'];
  setCompareColor: WidgetCompares['setCompareColor'];
}

/** A menu entry's id for showing a compare in `way`, and for drawing its line in `color`. */
const WAY_ITEM = 'way:';
const COLOR_ITEM = 'color:';

/**
 * The legend over the chart: drawn once a frame when something it shows changed, the
 * indicators' rows by pane with their buttons, a pane's actions, and an indicator's menu.
 */
export class WidgetLegendView {
  constructor(private readonly host: LegendHost) {}

  legendFrame = 0;

  /** The legend row's "more" menu: move the indicator to another pane. */
  legendMenu: WidgetContextMenu | null = null;

  /**
   * Redraw what stands under the chart's legend on the next frame
   * (coalesced): the Sell and Buy buttons, and the indicators' rows.
   * `placeOnly`: the buttons were just taken away, and there may be nothing
   * shown to ask for the frame.
   */
  scheduleLegend(placeOnly = false): void {
    const rows = this.host.indicatorLegend !== null && this.host.featureState.indicatorLegend;
    if (this.legendFrame || (!rows && !placeOnly && !this.host.quoteButtons?.isShown())) return;
    this.legendFrame = requestAnimationFrame(() => {
      this.legendFrame = 0;
      this.renderLegend();
    });
  }

  private renderLegend(): void {
    if (this.host.destroyed) return;
    const plot = this.host.chart.getPlotRect();
    const inset = legendRowInset(this.host.chart);
    const top = this.host.chart.getLegendBottom() + STACK_GAP;
    // The buttons first, at the legend's foot; the rows under them.
    const rowsTop = top + (this.host.quoteButtons?.place(plot.x + inset, top) ?? 0);
    if (!this.host.indicatorLegend || !this.host.featureState.indicatorLegend) return;
    const last = this.host.chart.getData().length - 1;
    // On Renko, Kagi and the like the hovered index is a brick's, and the
    // indicators are worked out on the bricks: each reads its own series there.
    const aligned = this.host.chart.isTimeAligned();
    const hover = this.host.legendHoverIndex;
    const idx = hover === null ? last : Math.min(Math.max(hover, 0), last);
    const maximized = this.host.chart.getMaximizedPane();
    // As the panes show: one maximised folds the others.
    const paneStates = this.host.chart.getIndicatorPanes().map((pane) => ({
      pane,
      collapsed: this.host.chart.isPaneCollapsed(pane.instanceId),
      maximized: maximized === pane.instanceId,
      canMoveUp: this.host.chart.canMovePane(pane.instanceId, -1),
      canMoveDown: this.host.chart.canMovePane(pane.instanceId, 1),
    }));
    // Each pane's indicators, its own first, stacked down from its top; the first on the line of
    // the pane's buttons, short of them (on a phone they covered its values).
    const panes = new Map<string, { x: number; y: number; width: number; height: number; row: number; rows: number; room: number }>();
    const rowStep = coarsePointer() ? PANE_ROW_STEP_COARSE : PANE_ROW_STEP;
    const features = this.host.featureState;
    const on = { move: features['pane.move'], collapse: features['pane.collapse'], maximize: features['pane.maximize'] };
    for (const state of paneStates) {
      const { pane } = state;
      (pane.instanceIds ?? [pane.instanceId]).forEach((id, row, ids) => panes.set(id, {
        ...pane.rect, row, rows: ids.length, room: row === 0 ? paneControlsRoom(paneButtonCount(state, on)) : 0,
      }));
    }
    const locale = this.host.settingsState.numberLocale || 'en-US';
    // The symbols compared in percent first: the lines on the price scale itself. With nothing
    // hovered, at the chart's own latest bar (no index: on Renko and the like it is not the data's).
    const compareValues = idx >= 0 ? this.host.chart.getCompareValues?.(hover === null || !aligned ? undefined : idx) ?? [] : [];
    const compares = compareLegendRows(compareValues, locale, aligned);
    const indicators: IndicatorLegendRow[] = this.host.chart.getActiveIndicators().map((ind) => {
      const pane = panes.get(ind.instanceId) ?? null;
      // The values drawn: a recompute in the indicator worker is not finished here on each move.
      const drawn = this.host.chart.getIndicatorOutput(ind.instanceId, { drawn: true });
      const point = indicatorPointAt(drawn?.series, hover);
      const style = this.host.chart.getIndicatorStyle(ind.instanceId);
      // Not drawn on this chart type (another symbol read by time, on bricks) or interval: no values to read off it.
      const offChartType = ind.visible && ind.offChartType === true;
      const offInterval = ind.visible && ind.shown === false && !offChartType;
      const values = offInterval || offChartType ? [] : legendValues(ind.descriptor, point, style?.colors ?? [], style?.plots, drawn?.palette);
      const label = widgetIndicatorLabel(ind, this.host.t, this.host.chart.getSymbol?.() ?? '');
      return {
        instanceId: ind.instanceId,
        label,
        nameLength: indicatorNameLength(ind, label),
        visible: ind.visible,
        offInterval,
        offChartType,
        values: values.map((v) => ({
          text: readsComparePrice(ind)
            ? formatComparePrice(v.value, locale)
            : this.host.indicatorValueText(v.value, pane === null && readsChartPrices(ind), locale),
          color: v.color,
        })),
        pane: pane
          ? {
            x: pane.x + inset,
            y: pane.y + paneRowTop(pane.row, pane.rows, pane.height, rowStep),
            width: pane.width - 2 * inset - pane.room,
            fullWidth: pane.width - 2 * inset,
          }
          : null,
      };
    });
    const rows = [...compares, ...indicators];
    const labelOf = (id: string) => rows.find((r) => r.instanceId === id)?.label ?? '';
    const paneControls: IndicatorLegendPane[] = paneStates.map(({ pane, ...state }) => ({
      instanceId: pane.instanceId,
      x: pane.rect.x + pane.rect.width - inset,
      y: pane.rect.y + PANE_CONTROLS_TOP,
      label: labelOf(pane.instanceId),
      ...state,
    }));
    this.host.indicatorLegend.update(rows, { left: plot.x + inset, top: rowsTop, room: plot.width - 2 * inset, rowsFit: stackRowsFit(rowsTop, plot.y + plot.height) }, paneControls);
  }

  /** A compare line's menu, under its settings button: the ways to show it (the widget's own lines), and its colour. */
  private openCompareMenu(menu: WidgetContextMenu, instanceId: string, color: string, anchor: HTMLElement): void {
    const t = this.host.t;
    const colours = COMPARE_COLORS.map((c, i) => ({
      id: `${COLOR_ITEM}${c}`, label: fill(t('legend.colourN'), { n: String(i + 1) }), swatch: c, radio: true, checked: c === color,
    }));
    const showAs = this.showAsEntry(instanceId);
    const entries: ContextMenuEntry[] = [...(showAs ? [showAs] : []), { id: 'colour', label: t('legend.colour'), submenu: colours }];
    const box = anchor.getBoundingClientRect();
    const root = this.host.root.getBoundingClientRect();
    menu.open(entries, box.left - root.left, box.bottom - root.top + 2, (id) => {
      this.pickCompareItem(instanceId, id);
    }, anchor);
  }

  /** "Show as", the compare dialog's ways with the one it is in picked; null for anything the widget did not compare. */
  private showAsEntry(instanceId: string): ContextMenuEntry | null {
    const now = this.host.featureState.compare ? this.host.compareOf(instanceId) : null;
    if (!now) return null;
    const ways = compareWayOptions(this.host.t).map((w) => ({ id: `${WAY_ITEM}${w.id}`, label: w.label, radio: true, checked: w.id === now.way }));
    return { id: 'showAs', label: this.host.t('legend.showAs'), submenu: ways };
  }

  /** A way or a colour picked from a compare's menu; false for any other entry. */
  private pickCompareItem(instanceId: string, id: string): boolean {
    if (id.startsWith(WAY_ITEM)) {
      const way: string = id.slice(WAY_ITEM.length);
      if (isCompareWay(way)) void this.host.changeCompareWay(instanceId, way);
      return true;
    }
    if (id.startsWith(COLOR_ITEM)) {
      this.host.setCompareColor(instanceId, id.slice(COLOR_ITEM.length));
      return true;
    }
    return false;
  }

  /** A pane's button on the chart. */
  runPaneAction(instanceId: string, action: PaneAction): void {
    if (action === 'up' || action === 'down') this.host.chart.movePane(instanceId, action === 'up' ? -1 : 1);
    else if (action === 'collapse' || action === 'expand') this.host.chart.setPaneCollapsed(instanceId, action === 'collapse');
    else this.host.chart.setMaximizedPane(action === 'maximize' ? instanceId : null);
    this.scheduleLegend();
  }

  /**
   * An indicator's "more" menu: into the pane above or below it (the price
   * pane at the top), a pane of its own, back to the price pane; then an
   * alert on it, its settings and remove. One that compares another symbol
   * also offers the other ways to show it. A compare line's settings button
   * opens its own menu: the ways to show it, and its colour.
   */
  openLegendMenu(instanceId: string, anchor: HTMLElement): void {
    const menu = this.legendMenu;
    if (!menu) return;
    if (menu.isOpen()) {
      menu.close();
      return;
    }
    const line = (this.host.chart.getCompareValues?.() ?? []).find((v) => v.id === instanceId);
    if (line) {
      this.openCompareMenu(menu, instanceId, line.color, anchor);
      return;
    }
    // The price pane, then each indicator pane top to bottom.
    const places = ['price', ...this.host.chart.getIndicatorPanes().map((p) => p.instanceId)];
    const at = 1 + this.host.chart.getIndicatorPanes().findIndex((p) => p.instanceIds.includes(instanceId));
    const above = places[at - 1];
    const below = places[at + 1];
    const can = (target: string | undefined) => target !== undefined && this.host.chart.canMoveIndicatorToPane(instanceId, target);
    const entries: ContextMenuEntry[] = [];
    if (can(above)) entries.push({ id: `move:${above}`, label: this.host.t(above === 'price' ? 'legend.movePrice' : 'legend.moveUp'), icon: 'arrowUp' });
    if (can(below)) entries.push({ id: `move:${below}`, label: this.host.t('legend.moveDown'), icon: 'arrowDown' });
    if (can('new')) entries.push({ id: 'move:new', label: this.host.t('legend.moveNew'), icon: 'plus' });
    if (above !== 'price' && can('price')) entries.push({ id: 'move:price', label: this.host.t('legend.movePrice'), icon: 'trendingUp' });
    // Settings and remove go with the row's own buttons.
    const row: ContextMenuEntry[] = [];
    if (this.host.featureState['indicatorLegend.alert'] && this.host.alerting.canWatch(instanceId)) row.push({ id: 'alert', label: this.host.t('drawingSettings.addAlert'), icon: 'bell' });
    if (this.host.featureState.indicatorSettings && this.host.featureState['indicatorLegend.settings']) {
      row.push({ id: 'settings', label: this.host.t('legend.settings'), icon: 'settings' });
    }
    if (this.host.featureState['indicatorLegend.remove']) row.push({ id: 'remove', label: this.host.t('legend.remove'), icon: 'trash', danger: true });
    if (entries.length > 0 && row.length > 0) entries.push('separator');
    entries.push(...row);
    const showAs = this.showAsEntry(instanceId);
    if (showAs) entries.unshift(showAs, ...(entries.length > 0 ? ['separator' as const] : []));
    const indicatorId = this.host.chart.getActiveIndicators().find((i) => i.instanceId === instanceId)?.id ?? '';
    const extra = this.host.options.indicatorMenuItems?.({ instanceId, indicatorId }) ?? [];
    const all = withHostItems(entries, extra);
    if (all.length === 0) return;
    const box = anchor.getBoundingClientRect();
    const root = this.host.root.getBoundingClientRect();
    menu.open(all, box.left - root.left, box.bottom - root.top + 2, (id) => {
      if (pickHostItem(id, extra)) return;
      if (this.pickCompareItem(instanceId, id)) return;
      if (id === 'settings') this.host.openIndicatorSettings(instanceId);
      else if (id === 'alert') this.host.alerting.openForm({ on: { indicator: instanceId } });
      else if (id === 'remove') this.host.handleRemoveIndicator(instanceId);
      else if (id.startsWith('move:')) this.host.chart.moveIndicatorToPane(instanceId, id.slice('move:'.length));
      this.scheduleLegend();
    }, anchor);
  }
}
