import { chartFont } from '../ui/chartType.js';
import type { ViewportState, Theme, Point } from '@tradecanvas/commons';
import { priceToY } from '../viewport/ScaleMapping.js';
import { Emitter } from '../realtime/Emitter.js';
import { UI_ICONS, priceTagText } from '@tradecanvas/commons';
import { drawIcon } from '../ui/drawIcon.js';
import { hLine } from '../charts/pixelGrid.js';

import {
  checkedOptions,
  crossed,
  isPriceLevelAlert,
  levelMet,
  MAX_ALERT_BARS,
  MOVES,
  readAlertOptions,
  type AlertCondition,
  type AlertOptions,
  type PriceAlert,
} from './alertRules.js';

export { isPriceLevelAlert, MAX_ALERT_BARS, MIN_ALERT_BARS, readAlertOptions } from './alertRules.js';
export type { AlertCondition, AlertOptions, AlertTrigger, PriceAlert } from './alertRules.js';

/** An alert as it is asked for: what `replaceAlert` puts in another's place. */
export interface AlertFields {
  /** The level; NaN where it compares with a line or a drawing, or measures a move. */
  price: number;
  condition: AlertCondition;
  message?: string;
  channel: string;
  label?: string;
  options: AlertOptions;
}

/** Where a drawing's lines are: at a time, or now. */
export type DrawingLevels = (drawingId: string, time?: number) => number[] | null;

/** The bell beside an alert line's price, px, and the space between them. */
const LABEL_ICON_SIZE = 12;
const LABEL_ICON_GAP = 3;

interface AlertEvents {
  triggered: PriceAlert;
  added: PriceAlert;
  removed: string;
  updated: PriceAlert;
  /** It reached its `expiresAt` without firing. */
  expired: PriceAlert;
  [key: string]: unknown;
}

/** A channel's value on each bar (the latest seen while it formed), oldest first. */
interface BarValue {
  time: number;
  value: number;
}

let alertId = 1;

/** The longest a timer can wait (setTimeout's limit). */
const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * Manages price alerts. Renders alert lines on the chart overlay.
 * Checks each price update against configured alerts and emits 'triggered'.
 */
export class AlertManager extends Emitter<AlertEvents> {
  private alerts: PriceAlert[] = [];
  private lastValues = new Map<string, number>();
  /** Per drawing alert, which side of each of its lines the price was on (-1, 0, 1). */
  private drawingSides = new Map<string, number[]>();
  private drawingLevels: DrawingLevels | null = null;
  /** Per alert that fires once a bar, the bar it fired on. */
  private firedBars = new Map<string, number>();
  private requestRender: (() => void) | null = null;
  /** Decimals of the alert's price; null follows the axis. */
  private pricePrecision: number | null = null;
  /** The forming bar's time, for moves over bars and bar closes. */
  private barTime: number | null = null;
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;
  private history = new Map<string, BarValue[]>();
  /** Per alert on another line, this line minus that one when last seen (a crossing needs two). */
  private lastDiffs = new Map<string, number>();

  /** The time of the bar forming now: values come per bar from here on. */
  setBarTime(time: number | null): void {
    this.barTime = time;
  }

  setRequestRender(cb: () => void): void {
    this.requestRender = cb;
  }

  setPricePrecision(precision: number | null): void {
    this.pricePrecision = precision;
  }

  addAlert(
    price: number,
    condition: AlertCondition = 'crossing',
    message?: string,
    repeating = false,
    channel = 'price',
    label?: string,
    options: AlertOptions = {},
  ): string {
    const alert = this.made(`tc_alert_${alertId++}`, { price, condition, message, channel, label, options }, repeating);
    this.alerts.push(alert);
    if (alert.expiresAt !== undefined) this.scheduleExpiry();
    this.emit('added', alert);
    this.requestRender?.();
    return alert.id;
  }

  /** An alert as asked for, its options checked. */
  private made(id: string, fields: AlertFields, repeating: boolean): PriceAlert {
    const { condition, message, channel, label } = fields;
    const { drawing, ...extra } = checkedOptions(condition, channel, fields.options);
    const alert: PriceAlert = {
      id,
      price: fields.price,
      condition,
      message,
      triggered: false,
      repeating: extra.trigger === undefined ? repeating : extra.trigger !== 'once',
      channel,
      label,
      ...extra,
    };
    if (drawing === undefined) return alert;
    return { ...alert, price: this.drawingLevels?.(drawing)?.[0] ?? Number.NaN, drawingId: drawing };
  }

  /**
   * Another alert in an alert's place, under its id, armed anew: what it saw
   * before crosses nothing. False for no such alert; a RangeError, and the
   * alert as it was, for options that don't fit together.
   */
  replaceAlert(id: string, fields: AlertFields): boolean {
    const at = this.alerts.findIndex((a) => a.id === id);
    if (at < 0) return false;
    const alert = this.made(id, fields, this.alerts[at].repeating);
    this.forget(id);
    this.alerts[at] = alert;
    this.scheduleExpiry();
    this.emit('updated', { ...alert });
    this.requestRender?.();
    return true;
  }

  /** What an alert saw. */
  private forget(id: string): void {
    this.drawingSides.delete(id);
    this.lastDiffs.delete(id);
    this.firedBars.delete(id);
  }

  /**
   * Where a drawing's lines are, at the time asked or at the latest bar: its
   * values, or null when it is gone or doesn't reach that time. Drawing
   * alerts need it.
   */
  setDrawingLevels(resolver: DrawingLevels | null): void {
    this.drawingLevels = resolver;
  }

  /** Alert when the price crosses a drawing's line(s). Throws a RangeError for a non-crossing condition. */
  addDrawingAlert(
    drawingId: string,
    condition: AlertCondition = 'crossing',
    message?: string,
    repeating = false,
    label?: string,
    options: AlertOptions = {},
  ): string {
    return this.addAlert(Number.NaN, condition, message, repeating, 'price', label, { ...options, drawing: drawingId });
  }

  /** Remove every alert on a drawing (it was deleted). */
  removeDrawingAlerts(drawingId: string): void {
    for (const alert of this.alerts.filter((a) => a.drawingId === drawingId)) this.removeAlert(alert.id);
  }

  /**
   * Remove a drawing's alerts and hand them over, to put back with
   * `restoreAlerts` if the drawing comes back (an undo).
   */
  takeDrawingAlerts(drawingId: string): PriceAlert[] {
    const taken = this.alerts.filter((a) => a.drawingId === drawingId);
    for (const alert of taken) this.removeAlert(alert.id);
    return taken.map((a) => ({ ...a }));
  }

  /** Put alerts back (from `takeDrawingAlerts`); ones already here are skipped. */
  restoreAlerts(alerts: readonly PriceAlert[]): void {
    for (const alert of alerts) {
      if (this.alerts.some((a) => a.id === alert.id)) continue;
      const restored = { ...alert };
      this.alerts.push(restored);
      this.emit('added', restored);
    }
    this.scheduleExpiry();
    this.requestRender?.();
  }

  /** Remove alerts on drawings that aren't in `drawingIds`. Returns how many went. */
  pruneDrawingAlerts(drawingIds: ReadonlySet<string>): number {
    const orphans = this.alerts.filter((a) => a.drawingId !== undefined && !drawingIds.has(a.drawingId));
    for (const alert of orphans) this.removeAlert(alert.id);
    return orphans.length;
  }

  removeAlert(id: string): void {
    this.forget(id);
    const timed = this.alerts.some((a) => a.id === id && a.expiresAt !== undefined);
    this.alerts = this.alerts.filter((a) => a.id !== id);
    if (timed) this.scheduleExpiry();
    this.emit('removed', id);
    this.requestRender?.();
  }

  getAlerts(): PriceAlert[] {
    return [...this.alerts];
  }

  /** First alert whose line is within `tolerance` px of `point.y`, or null. */
  getAlertAtPoint(point: Point, viewport: ViewportState, tolerance = 6): PriceAlert | null {
    const { chartRect } = viewport;
    if (point.y < chartRect.y || point.y > chartRect.y + chartRect.height) return null;
    let best: PriceAlert | null = null;
    let bestDist = tolerance;
    for (const alert of this.alerts) {
      if (!isPriceLevelAlert(alert)) continue; // only price levels have a chart line
      const dist = Math.abs(priceToY(alert.price, viewport) - point.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = alert;
      }
    }
    return best;
  }

  /** Move an alert to a new price (used by drag). Re-arms a triggered alert. */
  updateAlertPrice(id: string, price: number): void {
    const alert = this.alerts.find((a) => a.id === id);
    if (!alert || !Number.isFinite(price)) return;
    alert.price = price;
    alert.triggered = false;
    if (alert.expiresAt !== undefined) this.scheduleExpiry(); // armed again: it can expire again
    this.emit('updated', { ...alert });
    this.requestRender?.();
  }

  clearAlerts(): void {
    this.alerts = [];
    this.lastDiffs.clear();
    this.drawingSides.clear();
    this.firedBars.clear();
    this.scheduleExpiry();
    this.requestRender?.();
  }

  /** Call on each price update to check price-channel alerts and alerts on drawings. */
  checkPrice(price: number): void {
    this.checkChannel('price', price);
  }

  /** Alerts on drawings, against the price (`checkChannels` covers them with the others). */
  checkDrawings(price: number): void {
    if (!Number.isFinite(price)) return;
    for (const alert of this.alerts) {
      if (!alert.drawingId || alert.channel !== 'price' || alert.onBarClose || alert.expired) continue;
      this.settle(alert, this.drawingMet(alert, price), { value: price, time: this.barTime });
    }
  }

  /** Alerts past their `expiresAt` stop, and say so (a one-shot that already fired is done, not expired). */
  private expire(): void {
    const now = Date.now();
    const due = this.alerts.filter((a) => !a.expired && a.expiresAt !== undefined && now >= a.expiresAt && !(a.triggered && !a.repeating));
    if (due.length === 0) return;
    for (const alert of due) alert.expired = true;
    try {
      for (const alert of due) {
        this.emit('expired', { ...alert });
        this.emit('updated', { ...alert });
      }
    } finally {
      // A listener that throws doesn't stop the others' timer.
      this.requestRender?.();
      this.scheduleExpiry();
    }
  }

  /** Wake up at the next expiry, so an alert expires without ticks too. */
  private scheduleExpiry(): void {
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    this.expiryTimer = null;
    const next = Math.min(...this.alerts
      .filter((a) => !a.expired && a.expiresAt !== undefined && !(a.triggered && !a.repeating))
      .map((a) => a.expiresAt as number));
    if (!Number.isFinite(next)) return;
    // setTimeout holds at most ~24.8 days; a later expiry wakes up and waits again.
    const wait = Math.min(Math.max(0, next - Date.now()), MAX_TIMER_MS);
    this.expiryTimer = setTimeout(() => {
      this.expiryTimer = null;
      this.expire();
      if (!this.expiryTimer) this.scheduleExpiry();
    }, wait);
  }

  /** Stop the expiry timer (the chart is going). */
  dispose(): void {
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    this.expiryTimer = null;
  }

  /** A value against the lines of the alert's drawing, where they are now: one crossed since the value before. */
  private drawingMet(alert: PriceAlert, value: number): boolean {
    const levels = alert.drawingId ? this.drawingLevels?.(alert.drawingId) : null;
    if (!levels || levels.length === 0) {
      // Not on the chart at this time: a crossing needs two sides seen in a row.
      this.drawingSides.delete(alert.id);
      return false;
    }
    const sides = levels.map((level) => Math.sign(value - level));
    const before = this.drawingSides.get(alert.id);
    this.drawingSides.set(alert.id, sides);
    const at = before?.length === sides.length ? sides.findIndex((side, i) => crossed(before[i], side, alert.condition)) : -1;
    // Kept as its level, for lists: the line crossed, else the first.
    alert.price = levels[Math.max(0, at)];
    return at >= 0;
  }

  /** As the bar at `at` closed: a line of the drawing crossed since the bar before, each where the drawing was on it. */
  private closedDrawingMet(alert: PriceAlert, bars: readonly BarValue[], at: number): boolean {
    const id = alert.drawingId;
    if (!id || at < 1) return false;
    const levels = this.drawingLevels?.(id, bars[at].time);
    const before = this.drawingLevels?.(id, bars[at - 1].time);
    if (!levels || !before || levels.length !== before.length) return false;
    const line = levels.findIndex((level, i) => crossed(Math.sign(bars[at - 1].value - before[i]), Math.sign(bars[at].value - level), alert.condition));
    if (levels.length > 0) alert.price = levels[Math.max(0, line)];
    return line >= 0;
  }

  /**
   * Evaluate every alert on `channel` (or comparing with it) against `value`,
   * e.g. the latest indicator-line value. The previous value per channel is
   * kept for crossings, and one value per bar (`setBarTime`) for moves over
   * bars and for alerts that look only at closed bars. To compare lines at
   * the same moment, give them together with `checkChannels`.
   */
  checkChannel(channel: string, value: number): void {
    this.checkChannels(new Map([[channel, value]]));
  }

  /**
   * Take the latest value of several channels at once (the price and the
   * indicator lines alerts watch), then evaluate the alerts on them: a line
   * against another line compares values of the same moment. With
   * `together`, an alert comparing two lines waits for a call that gives
   * both (otherwise it takes the other's latest value).
   */
  checkChannels(
    values: ReadonlyMap<string, number> | Readonly<Record<string, number>>,
    options: { together?: boolean } = {},
  ): void {
    const entries = values instanceof Map ? [...values.entries()] : Object.entries(values);
    const fresh = entries.filter(([, v]) => Number.isFinite(v));
    if (fresh.length === 0) return;
    this.expire();
    const prevs = new Map<string, number | undefined>();
    const closed = new Map<string, { channel: string; time: number }>();
    for (const [channel, value] of fresh) {
      prevs.set(channel, this.lastValues.get(channel));
      const bar = this.recordBar(channel, value);
      if (bar) closed.set(channel, bar);
      this.lastValues.set(channel, value);
    }

    for (const alert of this.alerts) {
      if (alert.expired) continue;
      const own = prevs.has(alert.channel);
      const other = alert.target !== undefined && prevs.has(alert.target);
      if (!own && !other) continue;
      if (alert.target !== undefined && options.together && !(own && other)) continue;
      let met: boolean;
      let at = { value: this.lastValues.get(alert.channel) ?? Number.NaN, time: this.barTime };
      if (alert.onBarClose) {
        // Only when a bar closed, and by its values.
        const bar = closed.get(alert.channel) ?? (alert.target ? closed.get(alert.target) : undefined);
        if (!bar) continue;
        met = this.closedBarMet(alert, bar);
        at = { value: this.history.get(alert.channel)?.find((b) => b.time === bar.time)?.value ?? Number.NaN, time: bar.time };
      } else if (alert.drawingId) {
        met = this.drawingMet(alert, this.lastValues.get(alert.channel) as number);
      } else if (alert.target) {
        met = this.targetMet(alert);
      } else if (MOVES.includes(alert.condition)) {
        if (!own) continue;
        met = this.moveMet(alert, this.history.get(alert.channel) ?? []);
      } else {
        const prev = prevs.get(alert.channel);
        if (!own || prev === undefined) continue; // the first value only seeds
        met = levelMet(prev, this.lastValues.get(alert.channel) as number, alert.price, alert.condition);
      }
      this.settle(alert, met, at);
    }
  }

  /**
   * Fire once on entering the condition; a repeating alert re-arms once it
   * leaves, one that fires once a bar on each bar, and one that fires as bars
   * close on each that closes.
   */
  private settle(alert: PriceAlert, met: boolean, at: { value: number; time: number | null }): void {
    if (met) {
      const perBar = alert.trigger === 'oncePerBar' && this.barTime !== null;
      const armed = perBar ? this.firedBars.get(alert.id) !== this.barTime : alert.trigger === 'oncePerBarClose' || !alert.triggered;
      if (!armed) return;
      if (perBar) this.firedBars.set(alert.id, this.barTime as number);
      alert.triggered = true;
      alert.fired = at;
      this.emit('triggered', { ...alert });
    } else if (alert.repeating) {
      alert.triggered = false;
    }
  }

  /** The line against the other one, tick by tick: their difference crossing zero. */
  private targetMet(alert: PriceAlert): boolean {
    const a = this.lastValues.get(alert.channel);
    const b = alert.target ? this.lastValues.get(alert.target) : undefined;
    if (a === undefined || b === undefined) return false;
    const diff = a - b;
    const before = this.lastDiffs.get(alert.id);
    this.lastDiffs.set(alert.id, diff);
    // Kept as the target's level, for lists.
    alert.price = b;
    return levelMet(before, diff, 0, alert.condition);
  }

  /** `percent` up from the lowest (or down from the highest) value of the last `bars` bars. */
  private moveMet(alert: PriceAlert, bars: readonly BarValue[], end = bars.length): boolean {
    const count = alert.bars ?? 1;
    const window = bars.slice(Math.max(0, end - count), end);
    if (window.length < 2 || alert.percent === undefined) return false;
    const now = window[window.length - 1].value;
    const values = window.map((b) => b.value);
    if (alert.condition === 'movesUp') {
      const low = Math.min(...values);
      return low !== 0 && ((now - low) / Math.abs(low)) * 100 >= alert.percent;
    }
    const high = Math.max(...values);
    return high !== 0 && ((high - now) / Math.abs(high)) * 100 >= alert.percent;
  }

  /** On the bar that just closed (`closed` in the history of the alert's channel). */
  private closedBarMet(alert: PriceAlert, closed: { channel: string; time: number }): boolean {
    const bars = this.history.get(alert.channel) ?? [];
    const at = bars.findIndex((b) => b.time === closed.time);
    if (at < 0) return false;
    if (alert.drawingId) return this.closedDrawingMet(alert, bars, at);
    if (MOVES.includes(alert.condition)) return this.moveMet(alert, bars, at + 1);
    const valueAt = (channel: string, index: number) => {
      const own = this.history.get(channel) ?? [];
      const time = bars[index]?.time;
      return time === undefined ? undefined : own.find((b) => b.time === time)?.value;
    };
    let now = bars[at].value;
    let before = at > 0 ? bars[at - 1].value : undefined;
    let level = alert.price;
    if (alert.target) {
      const b = valueAt(alert.target, at);
      const bBefore = at > 0 ? valueAt(alert.target, at - 1) : undefined;
      if (b === undefined) return false;
      now -= b;
      before = before !== undefined && bBefore !== undefined ? before - bBefore : undefined;
      level = 0;
      alert.price = b;
    }
    return levelMet(before, now, level, alert.condition);
  }

  /**
   * Keep `value` as the forming bar's on `channel`. Returns the bar that just
   * closed when this value starts a new one.
   */
  private recordBar(channel: string, value: number): { channel: string; time: number } | null {
    const time = this.barTime;
    if (time === null) return null;
    let bars = this.history.get(channel) ?? [];
    let last = bars[bars.length - 1];
    if (last && time < last.time) {
      // Back in time: what came after is not history any more, and no bar closed.
      bars = bars.filter((b) => b.time < time);
      bars.push({ time, value });
      this.history.set(channel, bars);
      return null;
    }
    if (last && last.time === time) {
      bars[bars.length - 1] = { time, value };
      return null;
    }
    last = bars[bars.length - 1];
    bars.push({ time, value });
    const keep = Math.min(MAX_ALERT_BARS + 2, Math.max(3, ...this.alerts.map((a) => (a.bars ?? 1) + 2)));
    if (bars.length > keep) bars.splice(0, bars.length - keep);
    this.history.set(channel, bars);
    return last ? { channel, time: last.time } : null;
  }

  /**
   * Take `value` as `channel`'s latest without checking an alert: where a new
   * series starts (its last close), so the first live value after it can
   * cross a level.
   */
  seedLastValue(channel: string, value: number): void {
    if (Number.isFinite(value)) this.lastValues.set(channel, value);
  }

  /**
   * The lines of indicator `instanceId` are other ones now: alerts on one
   * (its channel `<instanceId>:<key>`) follow it to the key `heirOf` gives,
   * and stay where they are when that is null. Its values before are
   * forgotten, so the first of the new line crosses nothing.
   */
  followLines(instanceId: string, heirOf: (key: string) => string | null): void {
    const prefix = `${instanceId}:`;
    const moved = (channel: string): string => {
      const to = channel.startsWith(prefix) ? heirOf(channel.slice(prefix.length)) : null;
      return to === null ? channel : prefix + to;
    };
    for (const values of [this.lastValues, this.history]) {
      for (const channel of [...values.keys()]) if (channel.startsWith(prefix)) values.delete(channel);
    }
    for (const alert of this.alerts) {
      if (!alert.channel.startsWith(prefix) && !alert.target?.startsWith(prefix)) continue;
      this.lastDiffs.delete(alert.id);
      const channel = moved(alert.channel);
      const target = alert.target === undefined ? undefined : moved(alert.target);
      if (channel === alert.channel && target === alert.target) continue;
      alert.channel = channel;
      if (target !== undefined) alert.target = target;
      this.emit('updated', { ...alert });
    }
  }

  /**
   * Forget per-channel previous values. Call on a data context change (symbol /
   * timeframe switch) so the first value of the new context seeds cleanly
   * instead of crossing against a stale previous value.
   */
  clearLastValues(): void {
    this.lastValues.clear();
    this.drawingSides.clear();
    this.history.clear();
    this.lastDiffs.clear();
    this.firedBars.clear();
  }

  saveToStorage(key: string): void {
    try {
      const data = this.alerts.map(a => ({
        id: a.id, price: a.price, condition: a.condition,
        message: a.message, triggered: a.triggered, repeating: a.repeating,
        channel: a.channel, label: a.label, drawingId: a.drawingId,
        target: a.target, percent: a.percent, bars: a.bars, onBarClose: a.onBarClose,
        expiresAt: a.expiresAt, expired: a.expired, whenTrue: a.whenTrue, trigger: a.trigger, autoLabel: a.autoLabel,
      }));
      localStorage.setItem(key, JSON.stringify(data));
    } catch { /* storage unavailable or full */ }
  }

  loadFromStorage(key: string): void {
    try {
      const json = localStorage.getItem(key);
      if (!json) return;
      const data = JSON.parse(json);
      if (!Array.isArray(data)) return;
      for (const a of data) {
        // One that fired and fires again is armed again.
        if (!a.condition || (a.triggered && !a.repeating) || a.expired) continue;
        const options = readAlertOptions(a);
        // A line, a drawing or a move needs no level of its own.
        const needsLevel = !options.target && !options.drawing && !MOVES.includes(a.condition);
        const price = typeof a.price === 'number' && Number.isFinite(a.price) ? a.price : Number.NaN;
        if (needsLevel && Number.isNaN(price)) continue;
        try {
          this.addAlert(price, a.condition, a.message, a.repeating ?? false, a.channel ?? 'price', a.label, options);
        } catch { /* not an alert this version can keep */ }
      }
    } catch { /* storage unavailable or corrupt data */ }
  }

  render(ctx: CanvasRenderingContext2D, viewport: ViewportState, theme: Theme): void {
    const { chartRect } = viewport;

    for (const alert of this.alerts) {
      // Indicator, drawing, line-against-line and move alerts have no line of their own.
      if (!isPriceLevelAlert(alert)) continue;
      const y = priceToY(alert.price, viewport);
      if (y < chartRect.y || y > chartRect.y + chartRect.height) continue;

      // Armed: blue. Triggered: amber. Expired: grey.
      const color = alert.expired ? '#8a93a3' : alert.triggered ? '#f2a93b' : '#4c8dff';

      // Alert line
      ctx.setLineDash([2, 6]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      hLine(ctx, chartRect.x, chartRect.x + chartRect.width, Math.round(y) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      // The bell of the icon set, then the price (and the alert's message).
      ctx.font = chartFont(theme, 1);
      ctx.fillStyle = color;
      ctx.textBaseline = 'bottom';
      ctx.textAlign = 'right';
      const label = `${priceTagText(alert.price, viewport, this.pricePrecision ?? undefined)}${alert.message ? ` - ${alert.message}` : ''}`;
      const right = chartRect.x + chartRect.width - 4;
      ctx.fillText(label, right, y - 2);
      const iconX = right - ctx.measureText(label).width - LABEL_ICON_GAP - LABEL_ICON_SIZE;
      // A long message leaves no room for the bell on the plot: the text alone.
      if (iconX >= chartRect.x) drawIcon(ctx, UI_ICONS.bell, iconX, y - 2 - LABEL_ICON_SIZE, LABEL_ICON_SIZE, color);
    }
  }
}
