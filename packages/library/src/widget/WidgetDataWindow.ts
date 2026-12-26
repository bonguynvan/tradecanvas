import { smallValueDecimals } from '@tradecanvas/commons';
import { createIcon } from './icons.js';
import { EN_TRANSLATOR, type Translator } from './i18n.js';
import { markPart } from './widgetFeatures.js';
import { coarsePointer } from './formControls.js';

/** Decimals the change's percentage shows. */
export const PERCENT_DECIMALS = 2;

export interface DataWindowIndicator {
  name: string;
  /** `text`: the value as the legend writes it; without it, a figure the panel rounds itself. */
  values: { key: string; value: number; text?: string }[];
}

export interface DataWindowModel {
  ohlc: { open: number; high: number; low: number; close: number; volume: number } | null;
  change: number;
  /** The change as the prices are written (no sign); without it, `formatPrice` writes it. */
  changeText?: string;
  changePct: number;
  indicators: DataWindowIndicator[];
}

export interface DataWindowCallbacks {
  formatPrice: (price: number) => string;
  /**
   * The change's percentage in the number locale the prices are in, a fall's
   * with its minus (the panel adds the + of a rise); without it, two decimals.
   */
  formatPercent?: (pct: number) => string;
  /** The volume in the number locale the prices are in; without it, shortened to K, M and B. */
  formatVolume?: (volume: number) => string;
  /** Its close button: the dock it sits in shuts. Without it, the panel hides itself. */
  onClose?: () => void;
}

/**
 * Data Window — a floating readout of the exact O/H/L/C/V, change, and every
 * active indicator value at the hovered bar. Updated from `crosshairMove`.
 */
export class WidgetDataWindow {
  private el: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private callbacks: DataWindowCallbacks;
  private open = false;
  /** What the rows shown list (their labels, in order); null before the first. */
  private shape: string | null = null;
  /** The figures shown, in the rows' order: each one's element and what was written in it. */
  private values: { el: HTMLSpanElement; value: string; tone: string }[] = [];

  constructor(host: HTMLElement, callbacks: DataWindowCallbacks, private readonly t: Translator = EN_TRANSLATOR) {
    this.callbacks = callbacks;

    this.el = document.createElement('div');
    this.el.className = 'tcw-datawin';
    markPart(this.el, 'dataWindow');
    this.el.hidden = true;

    const header = document.createElement('div');
    header.className = 'tcw-datawin-header';
    const title = document.createElement('span');
    title.textContent = this.t('dataWindow.title');
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'tcw-datawin-close';
    closeBtn.setAttribute('aria-label', this.t('common.close'));
    closeBtn.innerHTML = createIcon('x', 14);
    closeBtn.addEventListener('click', () => (this.callbacks.onClose ? this.callbacks.onClose() : this.close()));
    header.appendChild(title);
    header.appendChild(closeBtn);
    this.el.appendChild(header);

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'tcw-datawin-body';
    this.el.appendChild(this.bodyEl);

    host.appendChild(this.el);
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
  }

  close(): void {
    this.open = false;
    this.el.hidden = true;
  }

  destroy(): void {
    this.el.remove();
  }

  render(model: DataWindowModel): void {
    if (!this.open) return;
    const lines = this.lines(model);
    // The pointer went to another bar: the same rows, other figures. Building every row again at
    // each move was most of what the panel cost while the crosshair is followed.
    const shape = lines.map((l) => ('value' in l ? `v:${l.label}` : `${l.kind}:${l.text}`)).join('\n');
    if (shape !== this.shape) {
      this.shape = shape;
      this.build(lines);
      return;
    }
    let at = 0;
    for (const line of lines) {
      if (!('value' in line)) continue;
      const shown = this.values[at++];
      // Against what was written, not what the page holds: nothing is read back from it.
      if (shown.value !== line.value) shown.el.textContent = shown.value = line.value;
      if (shown.tone !== line.tone) shown.el.className = valueClass((shown.tone = line.tone));
    }
  }

  /** What the panel lists for `model`, top to bottom. */
  private lines(model: DataWindowModel): DataWindowLine[] {
    // A finger has no hover: it touches the chart to put the crosshair on a bar.
    if (!model.ohlc) return [{ kind: 'empty', text: this.t(coarsePointer() ? 'dataWindow.touch' : 'dataWindow.hover') }];
    const fp = this.callbacks.formatPrice;
    const o = model.ohlc;
    const tone = model.change > 0 ? 'up' : model.change < 0 ? 'down' : '';
    const sign = model.change > 0 ? '+' : '';
    const pct = this.callbacks.formatPercent?.(model.changePct) ?? model.changePct.toFixed(PERCENT_DECIMALS);
    const changeText = model.changeText ?? fp(model.change);
    const lines: DataWindowLine[] = [
      { label: this.t('dataWindow.open'), value: fp(o.open), tone: '' },
      { label: this.t('dataWindow.high'), value: fp(o.high), tone: '' },
      { label: this.t('dataWindow.low'), value: fp(o.low), tone: '' },
      { label: this.t('dataWindow.close'), value: fp(o.close), tone: '' },
      { label: this.t('dataWindow.change'), value: `${sign}${changeText} (${sign}${pct}%)`, tone },
      { label: this.t('dataWindow.volume'), value: (this.callbacks.formatVolume ?? shortVolume)(o.volume), tone: '' },
    ];
    for (const ind of model.indicators) {
      lines.push({ kind: 'head', text: ind.name });
      for (const v of ind.values) lines.push({ label: v.key, value: v.text ?? formatNumber(v.value), tone: '' });
    }
    return lines;
  }

  /** The rows built anew: what the panel lists changed. */
  private build(lines: readonly DataWindowLine[]): void {
    this.values = [];
    this.bodyEl.replaceChildren(...lines.map((line) => {
      if ('value' in line) return this.row(line.label, line.value, line.tone);
      const el = document.createElement('div');
      el.className = line.kind === 'empty' ? 'tcw-datawin-empty' : 'tcw-datawin-sub';
      el.textContent = line.text;
      return el;
    }));
  }

  private row(label: string, value: string, tone: string): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'tcw-datawin-row';
    const l = document.createElement('span');
    l.className = 'tcw-datawin-label';
    l.textContent = label;
    const v = document.createElement('span');
    v.className = valueClass(tone);
    v.textContent = value;
    this.values.push({ el: v, value, tone });
    row.appendChild(l);
    row.appendChild(v);
    return row;
  }
}

/** A line of the panel: a figure with its label, an indicator's name over its figures, or the hint with no bar. */
type DataWindowLine = { label: string; value: string; tone: string } | { kind: 'head' | 'empty'; text: string };

/** A figure's class, with its tone (`up`, `down`) when it has one. */
function valueClass(tone: string): string {
  return `tcw-datawin-value${tone ? ` tcw-${tone}` : ''}`;
}

function formatNumber(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1000) return v.toFixed(2);
  if (abs >= 1) return v.toFixed(4);
  // Four figures in plain decimals: `toPrecision` writes a value under a millionth as "7.855e-8".
  return v.toFixed(smallValueDecimals(v));
}

/** A volume shortened to K, M and B. */
export function shortVolume(v: number): string {
  if (v >= 1_000_000_000) return (v / 1_000_000_000).toFixed(2) + 'B';
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(2) + 'M';
  if (v >= 1_000) return (v / 1_000).toFixed(2) + 'K';
  return v.toFixed(0);
}
