import type { IndicatorDescriptor, IndicatorValue } from '@tradecanvas/commons';
import type { AlertSource } from './WidgetAlertsPanel.js';

/** The level a condition's field crosses as it turns true: between its 0 and its 1. */
export const CONDITION_LEVEL = 0.5;

/** An alert as it says what it watches. */
interface WatchingAlert {
  channel?: string;
  condition: string;
  price: number;
  target?: string;
}

/**
 * Whether an alert is on one of an indicator's own conditions: told so by
 * the sources while its indicator is on the chart, and by its shape (crossing
 * up to the condition's level on an indicator's field, nothing compared)
 * once it is gone, so its words stay the condition's name.
 */
export function isConditionAlert(alert: WatchingAlert, sources: readonly AlertSource[]): boolean {
  const source = sources.find((s) => s.channel === alert.channel);
  if (source) return source.kind === 'condition';
  return !!alert.channel && alert.channel !== 'price' && !alert.target && alert.condition === 'crossingUp' && alert.price === CONDITION_LEVEL;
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
