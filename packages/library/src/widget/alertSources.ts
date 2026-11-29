import type { IndicatorDescriptor, IndicatorValue } from '@tradecanvas/commons';
import type { AlertSource } from './WidgetAlertsPanel.js';

/** The level a condition's field crosses as it turns true: between its 0 and its 1. */
export const CONDITION_LEVEL = 0.5;

/** An alert as it says what it watches. */
interface WatchingAlert {
  channel?: string;
  /** Set on an alert made on a condition, and kept with it (`AlertOptions.whenTrue`). */
  whenTrue?: boolean;
}

/**
 * Whether an alert is on one of an indicator's own conditions: it says so
 * itself (made on one, kept so in a layout and once its indicator is
 * gone), or its source is one (an alert set on the field by code).
 */
export function isConditionAlert(alert: WatchingAlert, sources: readonly AlertSource[]): boolean {
  if (alert.whenTrue) return true;
  return sources.some((s) => s.channel === alert.channel && s.kind === 'condition');
}

/** An indicator on the chart, as the alert form reads it. */
export interface AlertSourceIndicator {
  instanceId: string;
  descriptor: Pick<IndicatorDescriptor, 'name' | 'alertConditions'>;
  /** Its latest point: the lines it has a value on. */
  point: IndicatorValue | null;
}

/**
 * What an alert can watch: the price, each indicator's lines (those with a
 * value at its latest point: a MACD's lines all come once it is warmed up),
 * then each condition an indicator says (`alertConditions`), which are not
 * lines to compare but moments to be told of.
 */
export function alertSources(priceLabel: string, indicators: readonly AlertSourceIndicator[]): AlertSource[] {
  const sources: AlertSource[] = [{ channel: 'price', label: priceLabel }];
  const conditions: AlertSource[] = [];
  for (const { instanceId, descriptor, point } of indicators) {
    const said = descriptor.alertConditions ?? [];
    const conditionKeys = new Set(said.map((c) => c.key));
    const keys = point ? Object.keys(point).filter((k) => typeof point[k] === 'number' && !conditionKeys.has(k)) : [];
    for (const key of keys) {
      const label = keys.length > 1 ? `${descriptor.name} ${key}` : descriptor.name;
      sources.push({ channel: `${instanceId}:${key}`, label });
    }
    for (const condition of said) {
      conditions.push({
        channel: `${instanceId}:${condition.key}`,
        label: `${descriptor.name}: ${condition.title}`,
        kind: 'condition',
        ...(condition.message ? { message: condition.message } : {}),
      });
    }
  }
  return [...sources, ...conditions];
}
