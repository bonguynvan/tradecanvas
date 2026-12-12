import type { IndicatorAlert, IndicatorAlertPayload } from '@tradecanvas/commons';

/**
 * The alerts an indicator sends itself (a script's `alert()`), as the chart
 * tells them. A plugin is code the chart did not write: what it sends is
 * read here before it reaches a listener, a toast or a notification.
 */

/** The most alerts one telling of a plugin's is taken for: a script's bar sends at most 100, a new bar two bars' worth. */
export const MOST_INDICATOR_ALERTS = 200;
/** An alert's words past this many characters are cut. */
export const MOST_INDICATOR_ALERT_TEXT = 4096;

type Sender = Pick<IndicatorAlertPayload, 'instanceId' | 'id' | 'name'>;

const cut = (text: string): string => (text.length > MOST_INDICATOR_ALERT_TEXT ? text.slice(0, MOST_INDICATOR_ALERT_TEXT) : text);

/**
 * `alert` as the `indicatorAlert` event says it, for the instance that sent
 * it: its words cut to a length, its title kept when it is a text. Null
 * for what is no alert: no time, or words that are no text.
 */
export function indicatorAlertPayload(alert: IndicatorAlert, sender: Sender): IndicatorAlertPayload | null {
  if (typeof alert !== 'object' || alert === null) return null;
  const { time, message, title } = alert;
  if (typeof time !== 'number' || !Number.isFinite(time) || typeof message !== 'string') return null;
  return { ...sender, time, message: cut(message), ...(typeof title === 'string' && title !== '' ? { title: cut(title) } : {}) };
}
