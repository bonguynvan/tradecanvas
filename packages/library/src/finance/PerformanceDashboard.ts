import type { FontConfig, Theme, ThemeName } from '@tradecanvas/commons';
import { financeTheme } from '@tradecanvas/core';
import { EquityCurveChart } from './EquityCurveChart.js';
import { HeatmapChart } from './HeatmapChart.js';
import {
  toEquityPoints,
  computeDrawdownCurve,
  computeMonthlyReturns,
  selectKeyStats,
  type EquitySample,
  type RiskMetricsLike,
  type DashboardStat,
  type DashboardLabels,
  dashboardLabels,
} from './performanceData.js';

/** Structurally satisfied by analytics' `BacktestResult`. */
export interface PerformanceResult {
  equityCurve: ReadonlyArray<EquitySample>;
  metrics: RiskMetricsLike;
}

export interface PerformanceDashboardOptions {
  result: PerformanceResult;
  theme?: ThemeName | Theme;
  title?: string;
  subtitle?: string;
  /** The face and sizes of the dashboard's text, as on the finance charts: the system's sans face when left out. */
  font?: Partial<FontConfig>;
  /** The language of the months' names and of the charts' numbers and dates (a BCP 47 tag); the browser's when left out. */
  locale?: string;
  /** The panels' titles and the stats' names in your words; those left out stay in English. */
  labels?: Partial<DashboardLabels>;
  /** Bring its charts in as they are first drawn (`entrance` of the finance charts; default `false`): not again for a new result or theme. */
  entrance?: boolean;
  /** What its charts say while they have nothing to show (`emptyText` of the finance charts): a result with no equity curve yet. */
  emptyText?: string;
}

/** The names' size and the figures', px. */
const TEXT_SIZE = 12;
const FIGURE_SIZE = 18;

interface DashboardEntrance {
  equity: boolean;
  drawdown: boolean;
  monthly: boolean;
}

/**
 * A composed strategy-performance dashboard: a headline stats strip, an equity
 * curve, an underwater drawdown panel, and a monthly-returns heatmap. Built
 * entirely from a backtest `result`, reusing the finance chart renderers.
 *
 * ```ts
 * const result = new Backtester(opts).run(bars, strategy);
 * const dash = new PerformanceDashboard(el, { result, theme: 'dark' });
 * ```
 */
export class PerformanceDashboard {
  private options: PerformanceDashboardOptions;
  private theme: Theme;
  private root: HTMLDivElement;
  private equityChart: EquityCurveChart | null = null;
  private drawdownChart: EquityCurveChart | null = null;
  private heatmap: HeatmapChart | null = null;

  constructor(container: HTMLElement, options: PerformanceDashboardOptions) {
    this.options = options;
    this.theme = financeTheme(options.theme, options.font);
    this.root = document.createElement('div');
    const entrance = options.entrance === true;
    this.build({ equity: entrance, drawdown: entrance, monthly: entrance });
    container.appendChild(this.root);
  }

  /** `entrance`: which of the charts are to come in. */
  private build(entrance: DashboardEntrance): void {
    const t = this.theme;
    const { result, title, subtitle, locale } = this.options;
    const labels = dashboardLabels(this.options.labels);
    // The charts take the dashboard's face by name: its theme alone would read to them as one with no face of its own.
    const font = t.font;

    this.root.style.cssText = [
      'display:flex',
      'flex-direction:column',
      'gap:20px',
      'width:100%',
      'box-sizing:border-box',
      'padding:16px',
      `background:${t.background}`,
      `color:${t.text}`,
      `font-family:${t.font.family}`,
    ].join(';');

    if (title || subtitle) {
      const header = document.createElement('div');
      if (title) {
        const h = document.createElement('div');
        h.textContent = title;
        h.style.cssText = `font-size:${t.font.sizeLarge}px;font-weight:600;`;
        header.appendChild(h);
      }
      if (subtitle) {
        const s = document.createElement('div');
        s.textContent = subtitle;
        s.style.cssText = `font-size:${t.font.sizeSmall}px;color:${t.textSecondary};margin-top:2px;`;
        header.appendChild(s);
      }
      this.root.appendChild(header);
    }

    // Stats strip
    this.root.appendChild(this.buildStatsStrip(selectKeyStats(result.metrics, labels)));

    // Chart grid
    const grid = document.createElement('div');
    grid.style.cssText = [
      'display:grid',
      // Two side by side where each has 280px, else one under another: never a third column with nothing in it.
      'grid-template-columns:repeat(auto-fit, minmax(max(280px, calc(50% - 10px)), 1fr))',
      'grid-auto-rows:240px',
      'gap:20px',
    ].join(';');
    this.root.appendChild(grid);

    const equityPanel = this.buildPanel(labels.equityCurve);
    equityPanel.wrap.style.gridColumn = '1 / -1';
    grid.appendChild(equityPanel.wrap);
    this.equityChart = new EquityCurveChart(equityPanel.body, {
      data: toEquityPoints(result.equityCurve),
      theme: t,
      font,
      locale,
      ariaLabel: labels.equityCurve,
      entrance: entrance.equity,
      emptyText: this.options.emptyText,
      // The colour of what it came to: a losing run is not drawn in the colour of a gain.
      lineColor: result.metrics.totalReturnPct < 0 ? t.candleDown : t.candleUp,
      fillArea: true,
      crosshair: true,
    });

    const ddPanel = this.buildPanel(labels.drawdown);
    grid.appendChild(ddPanel.wrap);
    this.drawdownChart = new EquityCurveChart(ddPanel.body, {
      data: computeDrawdownCurve(result.equityCurve),
      theme: t,
      font,
      locale,
      ariaLabel: labels.drawdown,
      entrance: entrance.drawdown,
      emptyText: this.options.emptyText,
      lineColor: t.candleDown,
      fillArea: true,
      // A fall hangs from the peak: the area is what was lost, not what is left.
      fillBase: 0,
      crosshair: true,
      valueFormat: (v) => `${v.toFixed(1)}%`,
    });

    const monthlyCells = computeMonthlyReturns(result.equityCurve, locale);
    const heatPanel = this.buildPanel(labels.monthlyReturns);
    grid.appendChild(heatPanel.wrap);
    this.heatmap = new HeatmapChart(heatPanel.body, {
      data: monthlyCells,
      theme: t,
      font,
      locale,
      ariaLabel: labels.monthlyReturns,
      entrance: entrance.monthly,
      emptyText: this.options.emptyText,
      showValues: true,
      valueFormat: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`,
    });
  }

  /** The figures in one row between two rules: the room between them parts them, not a box each. */
  private buildStatsStrip(stats: DashboardStat[]): HTMLDivElement {
    const t = this.theme;
    const strip = document.createElement('div');
    strip.style.cssText = [
      'display:grid',
      'grid-template-columns:repeat(auto-fit, minmax(96px, 1fr))',
      'gap:12px 20px',
      'padding:12px 0',
      `border-top:1px solid ${t.grid}`,
      `border-bottom:1px solid ${t.grid}`,
    ].join(';');

    for (const stat of stats) {
      const item = document.createElement('div');
      item.style.cssText = 'display:flex;flex-direction:column;gap:4px;min-width:0;';

      const label = document.createElement('div');
      label.textContent = stat.label;
      label.style.cssText = `font-size:${TEXT_SIZE}px;color:${t.textSecondary};`;

      const value = document.createElement('div');
      value.textContent = stat.value;
      const color = stat.tone === 'positive' ? t.candleUp : stat.tone === 'negative' ? t.candleDown : t.text;
      value.style.cssText = `font-size:${FIGURE_SIZE}px;line-height:1.2;font-weight:600;color:${color};font-variant-numeric:tabular-nums;`;

      item.append(label, value);
      strip.appendChild(item);
    }
    return strip;
  }

  /** A chart under its name, on the dashboard's own ground. */
  private buildPanel(title: string): { wrap: HTMLDivElement; body: HTMLDivElement } {
    const t = this.theme;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;min-width:0;';

    const head = document.createElement('div');
    head.textContent = title;
    head.style.cssText = `font-size:${TEXT_SIZE}px;font-weight:600;color:${t.text};`;

    const body = document.createElement('div');
    body.style.cssText = 'flex:1;min-height:0;position:relative;';

    wrap.append(head, body);
    return { wrap, body };
  }

  /** Replace the displayed result and re-render all panels. */
  update(result: PerformanceResult): void {
    this.options = { ...this.options, result };
    this.rebuild();
  }

  setTheme(theme: ThemeName | Theme): void {
    this.theme = financeTheme(theme, this.options.font);
    this.options = { ...this.options, theme };
    this.rebuild();
  }

  /** New charts in place of the old: one that had yet to come in still does. */
  private rebuild(): void {
    const entrance: DashboardEntrance = {
      equity: this.equityChart?.isEntranceWaiting() ?? false,
      drawdown: this.drawdownChart?.isEntranceWaiting() ?? false,
      monthly: this.heatmap?.isEntranceWaiting() ?? false,
    };
    this.destroyCharts();
    this.root.replaceChildren();
    this.build(entrance);
  }

  private destroyCharts(): void {
    this.equityChart?.destroy();
    this.drawdownChart?.destroy();
    this.heatmap?.destroy();
    this.equityChart = null;
    this.drawdownChart = null;
    this.heatmap = null;
  }

  destroy(): void {
    this.destroyCharts();
    this.root.remove();
  }
}
