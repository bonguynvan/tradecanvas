import type { WidgetAlertsPanel, AlertSource } from './WidgetAlertsPanel.js';
import type { LazyPanel } from './lazyPart.js';
import { describeAlert, type AlertListItem } from './alertWords.js';
import { alertSources, isConditionAlert } from './alertSources.js';
import { indicatorPointAt } from './legendValues.js';
import { AlertNotifier } from './AlertNotifier.js';
import { fill } from './i18n.js';
import { widgetIndicatorLabel } from './indicatorInputWords.js';
import type { ChartWidget } from './ChartWidget.js';
import type { AlertRequest } from '../model/alertRequest.js';

/** What the alerts read of the widget around them, and ask of it. */
export interface AlertsHost {
  readonly chart: ChartWidget['chart'];
  readonly dock: ChartWidget['docking']['dock'];
  drawingToolName: ChartWidget['drawingToolName'];
  readonly featureState: ChartWidget['featureState'];
  formatAlertPrice: ChartWidget['formatAlertPrice'];
  say: ChartWidget['say'];
  readonly t: ChartWidget['t'];
}

/** The most of an indicator's own alerts that sound or notify in one task: the toast says the last of them all. */
const MOST_INDICATOR_NOTICES = 3;

/**
 * Price alerts in the widget: the alerts panel and its list, the sources an alert can follow
 * (the price, an indicator's line), a drawing's alert, and the notices when one fires.
 */
export class WidgetAlerts {
  constructor(private readonly host: AlertsHost) {}

  /** The alerts panel: its code loads when it is first opened. Null with alerts off. */
  panel: LazyPanel<typeof import('./WidgetAlertsPanel.js'), WidgetAlertsPanel> | null = null;

  /** The panel once it is made; what only updates it waits for nothing until then. */
  get alertsPanel(): WidgetAlertsPanel | null {
    return this.panel?.current() ?? null;
  }

  alertNotifier: AlertNotifier | null = null;
  /** The alerts indicators sent themselves that sounded or notified in the task running. */
  private indicatorAlertsNoted = 0;

  /**
   * An indicator's own alert came: whether it sounds or notifies. A script
   * may send many in one go, and only the first few of a task do.
   */
  noteIndicatorAlert(): boolean {
    if (this.indicatorAlertsNoted === 0) {
      queueMicrotask(() => {
        this.indicatorAlertsNoted = 0;
      });
    }
    this.indicatorAlertsNoted += 1;
    return this.indicatorAlertsNoted <= MOST_INDICATOR_NOTICES;
  }

  /** Whether the form can be opened: alerts on, with a panel and a dock to show it. */
  get canOpenForm(): boolean {
    return this.host.featureState.alerts && this.panel !== null && this.host.dock !== null;
  }

  /** The panel with its form, what it watches and compares with chosen as a request says. */
  openForm(request: AlertRequest = {}): void {
    if (!this.canOpenForm) return;
    this.host.dock?.open('alerts');
    this.refreshAlerts();
    const { on, with: other, value, condition, trigger, message, percent, bars, onBarClose } = request;
    const drawing = typeof other === 'object' && other !== null && 'drawing' in other ? other.drawing : undefined;
    const sources = this.buildAlertSources();
    const channelOf = (line: AlertRequest['on'] | undefined): string | undefined => {
      if (typeof line !== 'object' || line === null) return line ?? undefined;
      if ('condition' in line) return `${line.indicator}:${line.condition}`;
      const own = `${line.indicator}:`;
      return line.line !== undefined ? own + line.line : sources.find((s) => s.channel.startsWith(own))?.channel;
    };
    // A drawing in a pane is crossed by the pane's own indicator unless told.
    const paneId = drawing ? this.host.chart.getDrawings().find((d) => d.id === drawing)?.paneId : undefined;
    const target = drawing ? `drawing:${drawing}` : channelOf(other as AlertRequest['on']);
    this.panel?.with((panel) => panel.startForm({ channel: channelOf(on ?? (paneId ? { indicator: paneId } : undefined)), target, value, condition, trigger, message: message ?? undefined, percent, bars, onBarClose }));
  }

  /** A drawing's alert: the form opened on it; where there is none to open, "price crosses this drawing", and said so. */
  addDrawingAlert(id: string): void {
    if (!this.host.featureState.alerts) return;
    if (this.canOpenForm) {
      this.openForm({ with: { drawing: id } });
      return;
    }
    const name = this.drawingName(id);
    if (this.host.chart.addDrawingAlert(id, { label: name })) this.host.say(fill(this.host.t('drawingSettings.alertAdded'), { name }));
  }

  /** A drawing's name: its tool's, with a number from the second of a kind on, in the order they were made. */
  private drawingName(id: string): string {
    const drawings = this.host.chart.getDrawings();
    const drawing = drawings.find((d) => d.id === id);
    if (!drawing) return '';
    const name = this.host.drawingToolName(drawing.type);
    const kind = drawings.filter((d) => d.type === drawing.type).map((d) => d.id).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    const at = kind.indexOf(id);
    return at > 0 ? `${name} ${at + 1}` : name;
  }

  /** Whether an indicator has a line, or says a moment, that an alert can be set on. */
  canWatch(instanceId: string): boolean {
    return this.canOpenForm && this.buildAlertSources().some((s) => s.channel.startsWith(`${instanceId}:`));
  }

  toggleAlerts(): void {
    if (!this.panel || !this.host.featureState.alerts) return;
    this.host.dock?.toggle('alerts');
  }

  /** Refresh the panel while it is open; it is as it opens, too. */
  refreshOpen(): void {
    if (this.alertsPanel?.isOpen()) this.refreshAlerts();
  }

  refreshAlerts(): void {
    if (!this.alertsPanel) return;
    const sources = this.buildAlertSources();
    this.alertsPanel.setSources(sources);
    this.alertsPanel.setAlerts(this.host.chart.getAlerts().map((a) => this.alertListItem(a, sources)));
  }

  private alertListItem(a: AlertListItem, sources: readonly AlertSource[]): AlertListItem {
    const source = sources.find((s) => s.channel === a.channel);
    return {
      id: a.id,
      price: a.price,
      condition: a.condition,
      message: a.message,
      triggered: a.triggered,
      channel: a.channel,
      label: (a.autoLabel ? source?.label : undefined) ?? a.label ?? (a.drawingId && a.channel === 'price' ? undefined : source?.label),
      onPriceScale: source !== undefined && a.channel !== 'price' && source.kind === undefined && source.scale === undefined,
      drawingId: a.drawingId,
      target: a.target,
      targetLabel: a.drawingId ? this.drawingName(a.drawingId) : a.target ? sources.find((s) => s.channel === a.target)?.label : undefined,
      trigger: a.trigger,
      repeating: a.repeating,
      percent: a.percent,
      bars: a.bars,
      onBarClose: a.onBarClose,
      expiresAt: a.expiresAt,
      expired: a.expired,
      whenTrue: isConditionAlert(a, sources),
    };
  }

  /** An alert in words, for a toast or a notification: "Price crossing EMA 20", "RSI greater than 70". */
  alertText(p: AlertListItem): string {
    return describeAlert(this.alertListItem(p, this.buildAlertSources()), this.host.t, (price) => this.host.formatAlertPrice(price), true);
  }

  /** Price, every active indicator line and every condition an indicator says, as selectable alert sources, and the drawings to cross. */
  private buildAlertSources(): AlertSource[] {
    const panes = this.host.chart.getIndicatorPanes();
    const scaleOf = (id: string) => panes.find((p) => p.instanceIds.includes(id))?.instanceId ?? (this.host.chart.getIndicatorScale(id) === 'left' ? 'left' : undefined);
    const indicators = this.host.chart.getActiveIndicators().map((ind) => {
      const series = this.host.chart.getIndicatorOutput(ind.instanceId)?.series;
      return { instanceId: ind.instanceId, descriptor: ind.descriptor, point: series && series.length > 0 ? series[series.length - 1] : null, ...(ind.descriptor.shortName ? { title: widgetIndicatorLabel(ind, this.host.t) } : {}), scale: scaleOf(ind.instanceId) };
    });
    const drawings = this.host.chart.getDrawings()
      .filter((d) => this.host.chart.canAddDrawingAlert(d.id))
      .map((d) => ({ id: d.id, label: this.drawingName(d.id), ...(d.paneId !== undefined ? { paneId: d.paneId } : {}) }));
    return alertSources(this.host.t('alerts.source.price'), indicators, drawings);
  }

  /** Latest value for an alert source channel (price or indicator line). */
  getAlertChannelValue(channel: string): number | null {
    const data = this.host.chart.getData();
    // The price as the chart shows it: on its tick grid, or at its precision.
    if (channel === 'price') return data.length > 0 ? this.host.chart.roundPrice(data[data.length - 1].close) : null;
    const sep = channel.indexOf(':');
    if (sep < 0 || data.length === 0) return null;
    const instanceId = channel.slice(0, sep);
    const key = channel.slice(sep + 1);
    // The line's last value: on Renko and the like its series ends at the last brick, not the last bar.
    const v = indicatorPointAt(this.host.chart.getIndicatorOutput(instanceId)?.series, null)?.[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  }
}
