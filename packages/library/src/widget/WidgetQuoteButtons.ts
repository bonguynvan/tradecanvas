import type { OrderSide } from '@tradecanvas/commons';
import { EN_TRANSLATOR, fill, type Translator } from './i18n.js';
import { stepperField } from './settingsControls.js';

export interface QuoteButtonsCallbacks {
  /** Sell or Buy was pressed: the order ticket opens on that side. */
  onTrade: (side: OrderSide) => void;
  formatPrice: (price: number) => string;
  /** The buttons changed height (a look, a finger's size, a font come in): what is stacked under them is placed again. */
  onResize?: () => void;
  /** The quantity field was typed in (instant orders); null when what is there is no quantity. */
  onQuantity?: (quantity: number | null) => void;
}

/** Instant orders on the buttons: the quantity the field starts with, and what its − and + move it by. */
export interface QuoteButtonsInstant {
  quantity: number;
  step: (quantity: number) => number;
}

/** What the buttons quote: the best bid and ask, or the last price for both where the feed gives none. */
export interface TradeQuote {
  /** What a sell gets. */
  bid: number | null;
  /** What a buy pays. */
  ask: number | null;
}

/** The room the buttons leave under them before what comes next on the chart. */
const GAP_BELOW = 4;

/**
 * Sell and Buy on the chart, under its legend, each with the price it would
 * trade at now and the spread between them. A press opens the order ticket
 * on that side.
 *
 * With instant orders on (`setInstant`), a quantity field takes the spread's
 * place and a press asks for an order at the market for it: the buttons say
 * so, and take no press while an order sent awaits its answer (`setBusy`).
 * What a press does is the host's (`onTrade`) either way.
 */
export class WidgetQuoteButtons {
  private readonly el: HTMLDivElement;
  private readonly sell: HTMLButtonElement;
  private readonly buy: HTMLButtonElement;
  private readonly sellPrice: HTMLSpanElement;
  private readonly buyPrice: HTMLSpanElement;
  private readonly spread: HTMLSpanElement;
  private readonly quantityEl: HTMLDivElement;
  private readonly quantityInput: HTMLInputElement;
  private quantityStep: (quantity: number) => number = () => 1;
  private instant = false;
  /** An order sent awaits its answer: no press is taken. */
  private busy = false;
  /** The button the keyboard was on when the buttons went busy: a button that is off loses it. */
  private focusBack: HTMLButtonElement | null = null;
  /** Whether each side has a price to trade at. */
  private priced = { sell: false, buy: false };
  /** The spread as written, kept while the quantity has its place. */
  private gap = '';
  private shown = false;
  private placed = '';
  /**
   * The buttons' height as laid out; null until it is known. Kept, and followed by an observer:
   * read from the layout at each placing, it laid the page out again on every frame the legend was drawn.
   */
  private height: number | null = null;
  private readonly resize: ResizeObserver | null;

  constructor(host: HTMLElement, private readonly callbacks: QuoteButtonsCallbacks, private readonly t: Translator = EN_TRANSLATOR) {
    this.el = document.createElement('div');
    this.el.className = 'tcw-quote-buttons';
    this.el.setAttribute('role', 'group');
    this.el.setAttribute('aria-label', this.t('account.newOrder'));
    // Prices read left to right in any widget.
    this.el.dir = 'ltr';
    this.el.hidden = true;
    [this.sell, this.sellPrice] = this.button('sell');
    [this.buy, this.buyPrice] = this.button('buy');
    this.spread = document.createElement('span');
    this.spread.className = 'tcw-quote-spread';
    [this.quantityEl, this.quantityInput] = this.quantityField();
    this.el.append(this.sell, this.spread, this.quantityEl, this.buy);
    host.appendChild(this.el);
    this.resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.onSize());
    // Its border box: padding or a border changed by a stylesheet moves what is under it as much as its content does.
    this.resize?.observe(this.el, { box: 'border-box' });
  }

  /** The page laid the buttons out at another size. */
  private onSize(): void {
    const height = this.el.offsetHeight;
    if (height === this.height || (height === 0 && this.height === null)) return;
    // Hidden, they have no height: it is measured anew when they show.
    this.height = height > 0 ? height : null;
    if (this.shown && height > 0) this.callbacks.onResize?.();
  }

  /** The height the buttons take, 0 before they are laid out. */
  private measured(): number {
    // No observer to say when it changes (an old browser): measured each time.
    if (!this.resize) return this.el.offsetHeight;
    if (this.height === null) {
      const height = this.el.offsetHeight;
      if (height > 0) this.height = height;
      return height;
    }
    return this.height;
  }

  private button(side: OrderSide): [HTMLButtonElement, HTMLSpanElement] {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tcw-quote-btn tcw-quote-${side}`;
    btn.dataset.side = side;
    const name = document.createElement('span');
    name.className = 'tcw-quote-name';
    name.textContent = this.t(side === 'buy' ? 'ticket.buy' : 'ticket.sell');
    const price = document.createElement('span');
    price.className = 'tcw-quote-price';
    btn.append(name, price);
    btn.addEventListener('click', () => this.callbacks.onTrade(side));
    return [btn, price];
  }

  /** The quantity of an instant order, between the buttons: a number field with a − and a +, away until asked for. */
  private quantityField(): [HTMLDivElement, HTMLInputElement] {
    const name = this.t('ticket.quantity');
    const input = document.createElement('input');
    input.type = 'number';
    input.className = 'tcw-indi-input';
    input.step = 'any';
    input.min = '0';
    input.setAttribute('aria-label', name);
    input.title = name;
    input.addEventListener('input', () => {
      this.markQuantity();
      this.callbacks.onQuantity?.(this.quantity());
    });
    const stepper = stepperField(input, {
      step: (value) => this.quantityStep(value),
      // An empty field steps from nothing: + writes one step.
      fallback: () => 0,
      labels: { down: fill(this.t('ticket.stepDown'), { field: name }), up: fill(this.t('ticket.stepUp'), { field: name }) },
    });
    const box = document.createElement('div');
    box.className = 'tcw-quote-quantity';
    box.hidden = true;
    box.appendChild(stepper.element);
    return [box, input];
  }

  /**
   * Instant orders on the buttons, or `null` for the ticket's. On, the quantity field shows with
   * `quantity` unless it holds that already (what was typed is not written over), and the
   * buttons say that a press sends at the market.
   */
  setInstant(instant: QuoteButtonsInstant | null): void {
    this.instant = instant !== null;
    this.el.toggleAttribute('data-instant', this.instant);
    this.quantityEl.hidden = !this.instant;
    if (instant) {
      this.quantityStep = instant.step;
      if (this.quantity() !== instant.quantity) this.quantityInput.value = String(instant.quantity);
    }
    this.markQuantity();
    this.sell.title = this.instant ? this.t('order.sellMarket') : '';
    this.buy.title = this.instant ? this.t('order.buyMarket') : '';
    this.showSpread();
    this.enable();
  }

  isInstant(): boolean {
    return this.instant;
  }

  /** The quantity in the field; null with instant orders off, or when what is there is none (empty, zero, not a number). */
  quantity(): number | null {
    if (!this.instant) return null;
    const text = this.quantityInput.value.trim();
    const typed = text === '' ? Number.NaN : Number(text);
    return Number.isFinite(typed) && typed > 0 ? typed : null;
  }

  /**
   * An order sent awaits its answer (or no longer): the buttons that send take no press
   * meanwhile, so one press is one order. The ticket's buttons are not held: a press on them
   * sends nothing.
   */
  setBusy(busy: boolean): void {
    if (busy && !this.busy) {
      const focused = document.activeElement;
      this.focusBack = focused === this.sell || focused === this.buy ? (focused as HTMLButtonElement) : null;
    }
    this.busy = busy;
    this.enable();
    if (busy) return;
    // The keyboard goes back to the button it pressed, unless it went somewhere else since.
    const back = this.focusBack;
    this.focusBack = null;
    const lost = document.activeElement === null || document.activeElement === document.body || document.activeElement === back;
    if (back && lost && !back.disabled && this.shown) back.focus();
  }

  /** A field with no quantity is marked: a press then sends nothing, and says why. */
  private markQuantity(): void {
    const missing = this.instant && this.quantity() === null;
    if (missing) this.quantityInput.setAttribute('aria-invalid', 'true');
    else this.quantityInput.removeAttribute('aria-invalid');
    this.quantityEl.toggleAttribute('data-invalid', missing);
  }

  /** Each button takes a press with a price to trade at, and, where a press sends, no order on its way. */
  private enable(): void {
    const held = this.busy && this.instant;
    if (held) this.el.setAttribute('aria-busy', 'true');
    else this.el.removeAttribute('aria-busy');
    this.sell.disabled = held || !this.priced.sell;
    this.buy.disabled = held || !this.priced.buy;
  }

  /** The spread between the buttons, where the quantity is not. */
  private showSpread(): void {
    this.spread.hidden = this.instant || this.gap === '';
  }

  /** Show the buttons, or take them away (no trading, or the buttons switched off). */
  setShown(shown: boolean): void {
    if (shown !== this.shown) this.height = null;
    this.shown = shown;
    this.el.hidden = !shown;
  }

  isShown(): boolean {
    return this.shown;
  }

  /** The prices to quote. With none there is nothing to trade at: the buttons wait, off. */
  update(quote: TradeQuote): void {
    const write = (price: HTMLSpanElement, value: number | null): boolean => {
      const text = value !== null && Number.isFinite(value) ? this.callbacks.formatPrice(value) : '';
      if (price.textContent !== text) price.textContent = text;
      return text !== '';
    };
    this.priced = { sell: write(this.sellPrice, quote.bid), buy: write(this.buyPrice, quote.ask) };
    this.enable();
    const { bid, ask } = quote;
    const gap = bid !== null && ask !== null && Number.isFinite(bid) && Number.isFinite(ask) && ask > bid ? this.callbacks.formatPrice(ask - bid) : '';
    if (this.spread.textContent !== gap) this.spread.textContent = gap;
    this.gap = gap;
    this.showSpread();
  }

  /**
   * Put the buttons at a place on the chart (its legend's foot). Returns the
   * height they take with the room under them, for what is stacked below; 0
   * when they are not shown.
   */
  place(left: number, top: number): number {
    if (!this.shown) return 0;
    const at = `${Math.round(left)},${Math.round(top)}`;
    if (at !== this.placed) {
      this.placed = at;
      this.el.style.left = `${Math.round(left)}px`;
      this.el.style.top = `${Math.round(top)}px`;
    }
    return (this.measured() || QUOTE_BUTTON_HEIGHT) + GAP_BELOW;
  }

  destroy(): void {
    this.resize?.disconnect();
    this.el.remove();
  }
}

/** The buttons' height where the layout cannot be measured (before the first paint): the styles' own. */
export const QUOTE_BUTTON_HEIGHT = 24;
