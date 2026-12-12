import type { AlertCondition } from '@tradecanvas/core';
import { smallValueDecimals } from '@tradecanvas/commons';
import type { IndicatorAlertPayload } from '@tradecanvas/commons';
import { fill, type MessageKey, type Translator } from './i18n.js';

// What an alert is, in words: read by the toasts and notices as well as the alerts panel, whose
// code loads when it is first opened.

export interface AlertListItem {
  id: string;
  price: number;
  condition: string;
  message?: string;
  triggered: boolean;
  channel?: string;
  label?: string;
  /** Set for an alert on a drawing: its price follows the drawing's line. */
  drawingId?: string;
  /** Another line it compares with. */
  target?: string;
  /** The name of that line, or of the drawing. */
  targetLabel?: string;
  /** How often it fires; unset: once, or each time (`repeating`). */
  trigger?: string;
  repeating?: boolean;
  /** Its label is its line's name: the line's now, where it is on the chart. */
  autoLabel?: boolean;
  /** What it watches is on the price scale: its value reads as a price. */
  onPriceScale?: boolean;
  percent?: number;
  bars?: number;
  onBarClose?: boolean;
  expiresAt?: number;
  expired?: boolean;
  /** On an indicator's own condition: it fires as the condition turns true, and its name says all. */
  whenTrue?: boolean;
}

/**
 * What an alert watches, in words: "RSI crossing 70", "Price crossing EMA 20",
 * "Price up 5% within 10 bars". `named` names the price too ("Price crossing
 * 105"), for words read away from the list (a toast, a notification).
 */
export function describeAlert(alert: AlertListItem, t: Translator, formatPrice: (price: number) => string, named = false): string {
  const source = alert.label ?? t('alerts.source.price');
  if (alert.whenTrue) return source;
  const conditionKey = CONDITION_KEY.get(alert.condition as AlertCondition);
  const condition = conditionKey ? t(conditionKey) : alert.condition;
  if (MOVES.includes(alert.condition)) {
    return `${source} ${condition} ${fill(t('alerts.moveSummary'), { percent: alert.percent ?? 0, bars: alert.bars ?? 0 })}`;
  }
  if (alert.target) return `${source} ${condition} ${alert.targetLabel ?? alert.target}`;
  const isIndicator = alert.channel && alert.channel !== 'price';
  // One named after its drawing says where that is now; one on a line, or on the price by name, what it crosses.
  const crossesDrawing = alert.drawingId !== undefined && (isIndicator || source === t('alerts.source.price'));
  if (crossesDrawing && alert.targetLabel) return `${source} ${condition} ${alert.targetLabel}`;
  const valueStr = !Number.isFinite(alert.price) ? '—'
    : isIndicator && !alert.onPriceScale ? formatPlain(alert.price) : formatPrice(alert.price);
  const prefix = (isIndicator || alert.drawingId) && alert.label ? `${alert.label} ` : named ? `${source} ` : '';
  return `${prefix}${condition} ${valueStr}`;
}

/**
 * An alert an indicator sent itself, in words for a toast or a notification:
 * who sent it, the name it gives the alert when it gives one, and its own
 * words ("RSI alert: Overbought — RSI closed at 71.2").
 */
export function indicatorAlertText({ name, title, message }: Pick<IndicatorAlertPayload, 'name' | 'title' | 'message'>): string {
  return `${title ? `${name}: ${title}` : name} — ${message}`;
}

export const CONDITION_OPTIONS: { value: AlertCondition; key: MessageKey }[] = [
  { value: 'crossing', key: 'alerts.condition.crossing' },
  { value: 'crossingUp', key: 'alerts.condition.crossingUp' },
  { value: 'crossingDown', key: 'alerts.condition.crossingDown' },
  { value: 'greaterThan', key: 'alerts.condition.greaterThan' },
  { value: 'lessThan', key: 'alerts.condition.lessThan' },
  { value: 'movesUp', key: 'alerts.condition.movesUp' },
  { value: 'movesDown', key: 'alerts.condition.movesDown' },
];

export const MOVES: readonly string[] = ['movesUp', 'movesDown'];

const CONDITION_KEY = new Map(CONDITION_OPTIONS.map((o) => [o.value, o.key]));

/** A value off the price scale: two decimals, or four figures under 1. */
export function formatPlain(v: number): string {
  const abs = Math.abs(v);
  // Under 1, four figures in plain decimals: `toPrecision` writes a value under a millionth as "7.855e-8".
  return abs >= 1 ? v.toFixed(2) : v.toFixed(smallValueDecimals(v));
}
