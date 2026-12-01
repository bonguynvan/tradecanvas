import { MAX_ALERT_BARS, MIN_ALERT_BARS, type AlertCondition, type AlertOptions, type AlertTrigger } from '@tradecanvas/core';
import { smallValueDecimals } from '@tradecanvas/commons';
import { createIcon } from './icons.js';
import { EN_TRANSLATOR, fill, type MessageKey, type Translator } from './i18n.js';
import { escapeHtml } from './escapeHtml.js';
import { markPart } from './widgetFeatures.js';
import { CONDITION_LEVEL } from './alertSources.js';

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

/** What the form asks for. */
export interface AlertSpec {
  /** The level (NaN when comparing with a line or measuring a move). */
  price: number;
  condition: AlertCondition;
  message: string | undefined;
  channel: string;
  label: string;
  options: AlertOptions;
}

export interface AlertSource {
  /** `'price'`, `<instanceId>:<key>`, or `drawing:<id>` for a drawing to cross. */
  channel: string;
  label: string;
  /**
   * `'condition'`: one of an indicator's own conditions (its
   * `alertConditions`), 1 where it holds: an alert on it fires as it turns
   * true, with nothing to compare. `'drawing'`: only to compare with. Unset:
   * a line, compared as the form says.
   */
  kind?: 'line' | 'condition' | 'drawing';
  /** The scale it is on (`'price'`, a pane's id): a drawing is crossed by what is on its own. */
  scale?: string;
  /** A condition's own message: the alert's unless one is typed. */
  message?: string;
}

/** What the form starts with, where it is opened for something. */
export interface AlertFormStart {
  channel?: string;
  /** What it is compared with: a line's channel, or a drawing's. */
  target?: string;
  value?: number;
  condition?: AlertCondition;
  trigger?: AlertTrigger;
  message?: string;
  percent?: number;
  bars?: number;
  onBarClose?: boolean;
}

export interface AlertsPanelCallbacks {
  /** Add the alert; false when the chart turned it down (the form stays as it is). */
  onAdd: (spec: AlertSpec) => boolean | void;
  onRemove: (id: string) => void;
  onClear: () => void;
  /** Latest value for a source channel, used to prefill the add form. */
  getChannelValue: (channel: string) => number | null;
  formatPrice: (price: number) => string;
  /** A time, for "until …". */
  formatTime?: (ms: number) => string;
  /** Now, in ms (an expiry is counted from it). */
  now?: () => number;
  /** Its close button: the dock it sits in shuts. Without it, the panel hides itself. */
  onClose?: () => void;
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

const CONDITION_OPTIONS: { value: AlertCondition; key: MessageKey }[] = [
  { value: 'crossing', key: 'alerts.condition.crossing' },
  { value: 'crossingUp', key: 'alerts.condition.crossingUp' },
  { value: 'crossingDown', key: 'alerts.condition.crossingDown' },
  { value: 'greaterThan', key: 'alerts.condition.greaterThan' },
  { value: 'lessThan', key: 'alerts.condition.lessThan' },
  { value: 'movesUp', key: 'alerts.condition.movesUp' },
  { value: 'movesDown', key: 'alerts.condition.movesDown' },
];

const MOVES: readonly string[] = ['movesUp', 'movesDown'];

/** How long an alert lasts, from the form's choice. */
const EXPIRY_MS: Readonly<Record<string, number>> = {
  hour: 3_600_000,
  day: 86_400_000,
  week: 7 * 86_400_000,
  month: 30 * 86_400_000,
};

/** The value the "compared with" choice has when it is a level, not a line. */
const VALUE = '';

/** The move the form starts with. */
const DEFAULT_MOVE = { percent: 1, bars: 10 } as const;

/** How often an alert fires, as the form offers it. */
const TRIGGERS: { value: AlertTrigger; key: MessageKey }[] = [
  { value: 'once', key: 'alerts.trigger.once' },
  { value: 'oncePerBar', key: 'alerts.trigger.oncePerBar' },
  { value: 'oncePerBarClose', key: 'alerts.trigger.oncePerBarClose' },
  { value: 'everyTime', key: 'alerts.trigger.everyTime' },
];

/** What the list says of how often, for what is not once. */
const TRIGGER_NOTES: Readonly<Record<string, MessageKey>> = {
  oncePerBar: 'alerts.noteOncePerBar',
  oncePerBarClose: 'alerts.noteOncePerBarClose',
  everyTime: 'alerts.noteEveryTime',
};

/** The conditions a drawing takes: its lines move, so only crossings. */
const CROSSINGS: readonly string[] = ['crossing', 'crossingUp', 'crossingDown'];

/** A drawing among what an alert is compared with. */
const DRAWING_PREFIX = 'drawing:';

const CONDITION_KEY = new Map(CONDITION_OPTIONS.map((o) => [o.value, o.key]));

function roundForInput(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}

function formatPlain(v: number): string {
  const abs = Math.abs(v);
  // Under 1, four figures in plain decimals: `toPrecision` writes a value under a millionth as "7.855e-8".
  return abs >= 1 ? v.toFixed(2) : v.toFixed(smallValueDecimals(v));
}

/**
 * Floating price-alerts panel. Lists current alerts (with condition, price,
 * message, and a delete control) and an inline form to add a new one prefilled
 * with the current price. Toggled from the toolbar bell button; the host wires
 * add/remove back to the chart's `AlertManager`.
 */
export class WidgetAlertsPanel {
  private el: HTMLDivElement;
  private listEl: HTMLDivElement;
  private priceInput: HTMLInputElement;
  private conditionSelect: HTMLSelectElement;
  private sourceSelect: HTMLSelectElement;
  private targetSelect: HTMLSelectElement;
  private percentInput: HTMLInputElement;
  private barsInput: HTMLInputElement;
  private levelRow: HTMLDivElement;
  private moveRow: HTMLDivElement;
  private closeCheck: HTMLInputElement;
  private closeLabel: HTMLLabelElement;
  private triggerSelect: HTMLSelectElement;
  private expirySelect: HTMLSelectElement;
  private messageInput: HTMLInputElement;
  private emptyEl: HTMLDivElement;
  private callbacks: AlertsPanelCallbacks;
  private open = false;
  private alerts: AlertListItem[] = [];
  private sources: AlertSource[];
  private formEl!: HTMLFormElement;
  private newBtn!: HTMLButtonElement;
  /** The form shown (true) or folded (false) by hand; null: by whether there are alerts. */
  private formChoice: boolean | null = null;

  constructor(host: HTMLElement, callbacks: AlertsPanelCallbacks, private readonly t: Translator = EN_TRANSLATOR) {
    this.callbacks = callbacks;
    this.sources = [{ channel: 'price', label: this.t('alerts.source.price') }];

    this.el = document.createElement('div');
    this.el.className = 'tcw-alerts-panel';
    markPart(this.el, 'alerts');
    this.el.hidden = true;

    // Header
    const header = document.createElement('div');
    header.className = 'tcw-alerts-header';
    const title = document.createElement('span');
    title.textContent = this.t('alerts.title');
    const closeBtn = document.createElement('button');
    closeBtn.className = 'tcw-alerts-close';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', this.t('alerts.close'));
    closeBtn.innerHTML = createIcon('x', 14);
    closeBtn.addEventListener('click', () => (this.callbacks.onClose ? this.callbacks.onClose() : this.close()));
    // The form's button: the list is what the panel shows, the form comes when asked for.
    this.newBtn = document.createElement('button');
    this.newBtn.className = 'tcw-alerts-new';
    this.newBtn.type = 'button';
    this.newBtn.setAttribute('aria-label', this.t('alerts.add'));
    this.newBtn.title = this.t('alerts.add');
    this.newBtn.innerHTML = createIcon('plus', 14);
    this.newBtn.addEventListener('click', () => this.showForm(this.formEl.hidden));
    header.appendChild(title);
    header.appendChild(this.newBtn);
    header.appendChild(closeBtn);
    this.el.appendChild(header);

    // Add form
    const form = document.createElement('form');
    this.formEl = form;
    form.className = 'tcw-alerts-form';
    // The panel checks the fields itself (and marks the one that's wrong).
    form.noValidate = true;

    this.sourceSelect = document.createElement('select');
    this.sourceSelect.className = 'tcw-alerts-source';
    this.sourceSelect.setAttribute('aria-label', this.t('alerts.source'));
    this.sourceSelect.addEventListener('change', () => {
      this.renderTargets();
      this.prefillPrice();
    });

    this.conditionSelect = document.createElement('select');
    this.conditionSelect.className = 'tcw-alerts-condition';
    this.conditionSelect.setAttribute('aria-label', this.t('alerts.conditionLabel'));
    for (const opt of CONDITION_OPTIONS) {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = this.t(opt.key);
      this.conditionSelect.appendChild(o);
    }
    this.conditionSelect.addEventListener('change', () => this.showFields());

    // A level, or another line to compare with.
    this.levelRow = document.createElement('div');
    this.levelRow.className = 'tcw-alerts-row-fields';
    this.targetSelect = document.createElement('select');
    this.targetSelect.className = 'tcw-alerts-target';
    this.targetSelect.setAttribute('aria-label', this.t('alerts.compareWith'));
    this.targetSelect.addEventListener('change', () => this.showFields());
    this.priceInput = document.createElement('input');
    this.priceInput.type = 'number';
    this.priceInput.step = 'any';
    this.priceInput.placeholder = this.t('alerts.value');
    this.priceInput.setAttribute('aria-label', this.t('alerts.value'));
    this.priceInput.className = 'tcw-alerts-price';
    this.levelRow.append(this.targetSelect, this.priceInput);

    // A move: percent within bars.
    this.moveRow = document.createElement('div');
    this.moveRow.className = 'tcw-alerts-row-fields';
    this.percentInput = this.numberField('tcw-alerts-percent', this.t('alerts.percent'), String(DEFAULT_MOVE.percent), '0.01');
    this.barsInput = this.numberField('tcw-alerts-bars', this.t('alerts.bars'), String(DEFAULT_MOVE.bars), '1');
    this.barsInput.min = String(MIN_ALERT_BARS);
    this.barsInput.max = String(MAX_ALERT_BARS);
    this.moveRow.append(this.percentInput, this.barsInput);

    // How often; on bar close, and an end.
    const timesRow = document.createElement('div');
    timesRow.className = 'tcw-alerts-row-fields tcw-alerts-times';
    this.triggerSelect = document.createElement('select');
    this.triggerSelect.className = 'tcw-alerts-trigger';
    this.triggerSelect.setAttribute('aria-label', this.t('alerts.trigger'));
    for (const { value, key } of TRIGGERS) {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = this.t(key);
      this.triggerSelect.appendChild(o);
    }
    this.triggerSelect.addEventListener('change', () => this.showFields());
    const optionsRow = document.createElement('div');
    optionsRow.className = 'tcw-alerts-row-fields tcw-alerts-options';
    this.closeLabel = document.createElement('label');
    this.closeLabel.className = 'tcw-alerts-check';
    this.closeCheck = document.createElement('input');
    this.closeCheck.type = 'checkbox';
    this.closeLabel.append(this.closeCheck, document.createTextNode(this.t('alerts.onBarClose')));
    this.expirySelect = document.createElement('select');
    this.expirySelect.className = 'tcw-alerts-expiry';
    this.expirySelect.setAttribute('aria-label', this.t('alerts.expires'));
    for (const value of ['never', 'hour', 'day', 'week', 'month']) {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = this.t(`alerts.expires.${value}` as MessageKey);
      this.expirySelect.appendChild(o);
    }
    timesRow.append(this.triggerSelect);
    optionsRow.append(this.closeLabel, this.expirySelect);

    this.messageInput = document.createElement('input');
    this.messageInput.type = 'text';
    this.messageInput.placeholder = this.t('alerts.note');
    this.messageInput.setAttribute('aria-label', this.t('alerts.note'));
    this.messageInput.className = 'tcw-alerts-message';

    const addBtn = document.createElement('button');
    addBtn.type = 'submit';
    addBtn.className = 'tcw-alerts-add';
    addBtn.innerHTML = `${createIcon('plus', 14)}<span>${escapeHtml(this.t('alerts.add'))}</span>`;

    form.append(this.sourceSelect, this.conditionSelect, this.levelRow, this.moveRow, timesRow, optionsRow, this.messageInput, addBtn);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.submitForm();
    });
    this.el.appendChild(form);

    // List
    this.listEl = document.createElement('div');
    this.listEl.className = 'tcw-alerts-list';
    this.el.appendChild(this.listEl);

    this.emptyEl = document.createElement('div');
    this.emptyEl.className = 'tcw-alerts-empty';
    this.emptyEl.textContent = this.t('alerts.empty');
    this.listEl.appendChild(this.emptyEl);

    this.renderSources();
    this.showFields();
    this.placeForm();
    host.appendChild(this.el);
  }

  /**
   * The form shown or folded away: as the reader last chose, else shown only
   * while there is no alert, when adding one is the next thing to do.
   */
  private placeForm(): void {
    const shown = this.formChoice ?? this.alerts.length === 0;
    this.formEl.hidden = !shown;
    this.newBtn.setAttribute('aria-expanded', String(shown));
  }

  /** Show or fold the form by hand; shown, it starts at the price now with the pointer in it. */
  private showForm(shown: boolean): void {
    if (shown) {
      this.startForm();
      return;
    }
    this.formChoice = false;
    this.placeForm();
  }

  private numberField(className: string, label: string, value: string, step: string): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'number';
    input.step = step;
    input.min = '0';
    input.value = value;
    input.className = className;
    input.placeholder = label;
    input.setAttribute('aria-label', label);
    return input;
  }

  /** The source chosen, when it is one of an indicator's own conditions. */
  private chosenCondition(): AlertSource | null {
    const channel = this.sourceSelect.value || 'price';
    return this.sources.find((s) => s.channel === channel && s.kind === 'condition') ?? null;
  }

  /** A move asks for percent and bars; a level for a value or another line; a condition for nothing. */
  private showFields(): void {
    const condition = this.chosenCondition();
    const drawing = this.targetSelect.value.startsWith(DRAWING_PREFIX);
    if (drawing && !CROSSINGS.includes(this.conditionSelect.value)) this.conditionSelect.value = CROSSINGS[0];
    for (const option of this.conditionSelect.options) option.hidden = option.disabled = drawing && !CROSSINGS.includes(option.value);
    // Once may wait for a close; the others say themselves when a bar counts.
    this.closeLabel.hidden = this.triggerSelect.value !== 'once';
    const move = !condition && MOVES.includes(this.conditionSelect.value);
    this.conditionSelect.hidden = condition !== null;
    this.moveRow.hidden = !move;
    this.levelRow.hidden = move || condition !== null;
    this.priceInput.hidden = this.targetSelect.value !== VALUE;
    this.messageInput.placeholder = condition?.message ?? this.t('alerts.note');
  }

  /** "Compared with": a value, or any line but the one watched. */
  private renderTargets(): void {
    const current = this.targetSelect.value;
    const watched = this.sourceSelect.value || 'price';
    const scale = this.sources.find((s) => s.channel === watched)?.scale ?? 'price';
    this.targetSelect.replaceChildren();
    const value = document.createElement('option');
    value.value = VALUE;
    value.textContent = this.t('alerts.compare.value');
    this.targetSelect.appendChild(value);
    for (const src of this.sources) {
      // A condition is 0 or 1: nothing a line is compared with.
      if (src.channel === watched || src.kind === 'condition' || (src.kind === 'drawing' && src.scale !== scale)) continue;
      const o = document.createElement('option');
      o.value = src.channel;
      o.textContent = src.label;
      this.targetSelect.appendChild(o);
    }
    this.targetSelect.value = [...this.targetSelect.options].some((o) => o.value === current) ? current : VALUE;
    this.showFields();
  }

  /** Replace the alert-source options (price + indicator lines). */
  setSources(sources: AlertSource[]): void {
    this.sources = sources.length > 0 ? sources : [{ channel: 'price', label: this.t('alerts.source.price') }];
    this.renderSources();
  }

  private renderSources(): void {
    const current = this.sourceSelect.value || 'price';
    this.sourceSelect.replaceChildren();
    for (const src of this.sources) {
      if (src.kind === 'drawing') continue;
      const o = document.createElement('option');
      o.value = src.channel;
      o.textContent = src.label;
      this.sourceSelect.appendChild(o);
    }
    // Keep the prior selection if it still exists, else default to price.
    const kept = this.sources.some((s) => s.channel === current);
    this.sourceSelect.value = kept ? current : 'price';
    this.renderTargets();
    // What was watched is gone: a value of the price's, not of its.
    if (!kept) this.prefillPrice();
  }

  /** The panel, for the dock to hold. */
  get element(): HTMLElement {
    return this.el;
  }

  isOpen(): boolean {
    return this.open;
  }

  toggle(): void {
    this.open ? this.close() : this.openPanel();
  }

  openPanel(): void {
    this.open = true;
    this.el.hidden = false;
    if (this.priceInput.value === '') this.prefillPrice();
  }

  /** The form, opened for something: what it watches and compares with chosen, the rest as it starts. */
  startForm(start: AlertFormStart = {}): void {
    this.sourceSelect.value = start.channel ?? 'price';
    this.renderTargets();
    this.targetSelect.value = start.target ?? VALUE;
    this.conditionSelect.value = start.condition ?? 'crossing';
    this.triggerSelect.value = start.trigger ?? 'once';
    this.messageInput.value = start.message ?? '';
    this.closeCheck.checked = start.onBarClose === true;
    this.percentInput.value = String(start.percent ?? DEFAULT_MOVE.percent);
    this.barsInput.value = String(start.bars ?? DEFAULT_MOVE.bars);
    this.expirySelect.value = 'never';
    this.showFields();
    this.formChoice = true;
    this.placeForm();
    this.prefillPrice();
    if (start.value !== undefined) this.priceInput.value = String(start.value);
    if (!this.priceInput.hidden && !this.levelRow.hidden) {
      // Picked, so typing takes its place.
      this.priceInput.focus();
      this.priceInput.select();
    } else (this.conditionSelect.hidden ? this.messageInput : this.conditionSelect).focus();
  }

  /** Fill the value input with the selected source's current value. */
  private prefillPrice(): void {
    const channel = this.sourceSelect.value || 'price';
    const v = this.callbacks.getChannelValue(channel);
    this.priceInput.value = v === null ? '' : channel === 'price' ? String(roundForInput(v)) : String(Number(formatPlain(v)));
  }

  close(): void {
    this.open = false;
    this.el.hidden = true;
  }

  /** Replace the displayed alert list. */
  setAlerts(alerts: AlertListItem[]): void {
    this.alerts = alerts;
    // With none left, the form is the way on again, whatever was chosen before.
    if (alerts.length === 0) this.formChoice = null;
    this.renderList();
    this.placeForm();
  }

  destroy(): void {
    this.el.remove();
  }

  private submitForm(): void {
    const whenTrue = this.chosenCondition();
    // A condition's field goes from 0 to 1 as it turns true: an alert crossing up between them.
    const condition = whenTrue ? 'crossingUp' : (this.conditionSelect.value as AlertCondition);
    const message = this.messageInput.value.trim() || whenTrue?.message || undefined;
    const channel = this.sourceSelect.value || 'price';
    const label = this.sources.find((s) => s.channel === channel)?.label ?? this.t('alerts.source.price');
    const options: AlertOptions = channel === 'price' || whenTrue ? {} : { autoLabel: true };
    let price = Number.NaN;
    if (whenTrue) {
      price = CONDITION_LEVEL;
      options.whenTrue = true;
    } else if (MOVES.includes(condition)) {
      options.percent = Number(this.percentInput.value);
      options.bars = Number(this.barsInput.value);
      const barsOk = Number.isInteger(options.bars) && options.bars >= MIN_ALERT_BARS && options.bars <= MAX_ALERT_BARS;
      if (!(options.percent > 0) || !barsOk) {
        this.markInvalid(!(options.percent > 0) ? this.percentInput : this.barsInput);
        return;
      }
    } else if (this.targetSelect.value.startsWith(DRAWING_PREFIX)) {
      options.drawing = this.targetSelect.value.slice(DRAWING_PREFIX.length);
    } else if (this.targetSelect.value !== VALUE) {
      options.target = this.targetSelect.value;
    } else {
      price = Number(this.priceInput.value);
      if (this.priceInput.value.trim() === '' || !Number.isFinite(price)) {
        this.markInvalid(this.priceInput);
        return;
      }
    }
    if (this.closeCheck.checked && !this.closeLabel.hidden) options.onBarClose = true;
    const trigger = this.triggerSelect.value as AlertTrigger;
    if (trigger !== 'once') options.trigger = trigger;
    const span = EXPIRY_MS[this.expirySelect.value];
    if (span) options.expiresAt = (this.callbacks.now ?? Date.now)() + span;
    if (this.callbacks.onAdd({ price, condition, message, channel, label, options }) === false) return;
    this.messageInput.value = '';
    this.prefillPrice();
    // Added: the list, with the new alert on top, is what to look at now. The keyboard stays
    // in the panel, on the button that brings the form back, where it would fall to the page.
    const hadFocus = this.formEl.contains(document.activeElement);
    this.formChoice = false;
    this.placeForm();
    if (hadFocus) this.newBtn.focus();
  }

  private markInvalid(input: HTMLInputElement): void {
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'), { once: true });
  }

  private describe(alert: AlertListItem): string {
    return describeAlert(alert, this.t, this.callbacks.formatPrice);
  }

  private renderList(): void {
    // Clear rows but keep the empty placeholder reference.
    this.listEl.replaceChildren();

    if (this.alerts.length === 0) {
      this.listEl.appendChild(this.emptyEl);
      return;
    }

    // Show most recent first.
    for (const alert of [...this.alerts].reverse()) {
      const row = document.createElement('div');
      row.className = 'tcw-alerts-row' + (alert.triggered ? ' tcw-alerts-triggered' : '') + (alert.expired ? ' tcw-alerts-expired' : '');

      const info = document.createElement('div');
      info.className = 'tcw-alerts-info';
      const main = document.createElement('div');
      main.className = 'tcw-alerts-row-main';
      main.textContent = this.describe(alert);
      info.appendChild(main);
      // On bar close, until when.
      const notes: string[] = [];
      const often = TRIGGER_NOTES[alert.trigger ?? (alert.repeating ? 'everyTime' : 'once')];
      if (often) notes.push(this.t(often));
      if (alert.onBarClose && alert.trigger !== 'oncePerBarClose') notes.push(this.t('alerts.onClose'));
      if (alert.expiresAt !== undefined && !alert.expired) {
        const when = this.callbacks.formatTime?.(alert.expiresAt) ?? new Date(alert.expiresAt).toISOString();
        notes.push(fill(this.t('alerts.until'), { time: when }));
      }
      if (notes.length > 0) {
        const meta = document.createElement('div');
        meta.className = 'tcw-alerts-row-meta';
        meta.textContent = notes.join(' · ');
        info.appendChild(meta);
      }
      if (alert.message) {
        const note = document.createElement('div');
        note.className = 'tcw-alerts-row-note';
        note.textContent = alert.message;
        info.appendChild(note);
      }
      if (alert.triggered || alert.expired) {
        const badge = document.createElement('span');
        badge.className = 'tcw-alerts-badge';
        badge.textContent = this.t(alert.expired ? 'alerts.expired' : 'alerts.triggered');
        main.appendChild(badge);
      }

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'tcw-alerts-del';
      del.setAttribute('aria-label', this.t('alerts.delete'));
      del.innerHTML = createIcon('trash', 14);
      del.addEventListener('click', () => this.callbacks.onRemove(alert.id));

      row.appendChild(info);
      row.appendChild(del);
      this.listEl.appendChild(row);
    }
  }
}
