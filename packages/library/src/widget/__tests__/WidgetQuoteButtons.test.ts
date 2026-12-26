// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WidgetQuoteButtons, QUOTE_BUTTON_HEIGHT } from '../WidgetQuoteButtons.js';

let host: HTMLDivElement;
let buttons: WidgetQuoteButtons;
const onTrade = vi.fn();

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  buttons = new WidgetQuoteButtons(host, { onTrade, formatPrice: (p) => p.toFixed(2) });
});

afterEach(() => {
  buttons.destroy();
  host.remove();
  vi.clearAllMocks();
});

const el = () => host.querySelector<HTMLElement>('.tcw-quote-buttons')!;
const sell = () => el().querySelector<HTMLButtonElement>('.tcw-quote-sell')!;
const buy = () => el().querySelector<HTMLButtonElement>('.tcw-quote-buy')!;
const spread = () => el().querySelector<HTMLElement>('.tcw-quote-spread')!;

describe('WidgetQuoteButtons', () => {
  it('is a named group, away until it is shown', () => {
    expect(el().hidden).toBe(true);
    expect(el().getAttribute('role')).toBe('group');
    expect(el().getAttribute('aria-label')).toBe('New order');
    expect(buttons.place(10, 20)).toBe(0);
    buttons.setShown(true);
    expect(el().hidden).toBe(false);
    expect(buttons.isShown()).toBe(true);
  });

  it('quotes the bid on Sell and the ask on Buy, with the spread between them', () => {
    buttons.setShown(true);
    buttons.update({ bid: 99.5, ask: 100.25 });
    expect(sell().textContent).toBe('Sell99.50');
    expect(buy().textContent).toBe('Buy100.25');
    expect(spread().textContent).toBe('0.75');
    expect(spread().hidden).toBe(false);
  });

  it('shows no spread where both are the last price', () => {
    buttons.update({ bid: 100, ask: 100 });
    expect(spread().hidden).toBe(true);
    expect(sell().textContent).toBe('Sell100.00');
  });

  it('is off with no price to trade at', () => {
    buttons.update({ bid: null, ask: Number.NaN });
    expect(sell().disabled).toBe(true);
    expect(buy().disabled).toBe(true);
    expect(sell().textContent).toBe('Sell');
    buttons.update({ bid: 5, ask: 6 });
    expect(sell().disabled).toBe(false);
  });

  it('asks for a trade on the side pressed', () => {
    buttons.update({ bid: 99, ask: 100 });
    sell().click();
    buy().click();
    expect(onTrade.mock.calls).toEqual([['sell'], ['buy']]);
  });

  it('goes where it is put, and says how much room it takes', () => {
    buttons.setShown(true);
    expect(buttons.place(12.4, 40.6)).toBe(QUOTE_BUTTON_HEIGHT + 4);
    expect(el().style.left).toBe('12px');
    expect(el().style.top).toBe('41px');
  });

  describe('its height, where the page tells of a change of size', () => {
    let told: (() => void) | null;
    let watched: ResizeObserverOptions | undefined;
    let reads: number;
    let height: number;
    const onResize = vi.fn();

    beforeEach(() => {
      told = null;
      reads = 0;
      height = 26;
      vi.stubGlobal('ResizeObserver', class {
        constructor(callback: () => void) { told = callback; }
        observe(_el: Element, options?: ResizeObserverOptions): void { watched = options; }
        disconnect(): void { told = null; }
      });
      buttons.destroy();
      buttons = new WidgetQuoteButtons(host, { onTrade, formatPrice: (p) => p.toFixed(2), onResize });
      Object.defineProperty(el(), 'offsetHeight', { get: () => { reads++; return height; }, configurable: true });
      buttons.setShown(true);
    });

    afterEach(() => vi.unstubAllGlobals());

    it('is read from the layout once, not at each placing: a read at every frame laid the page out again', () => {
      for (let i = 0; i < 5; i++) expect(buttons.place(10 + i, 20)).toBe(26 + 4);
      expect(reads).toBe(1);
    });

    it('follows a change of size, and says so for what is stacked under it', () => {
      buttons.place(10, 20);
      height = 34;
      told!();
      expect(onResize).toHaveBeenCalledTimes(1);
      expect(buttons.place(10, 20)).toBe(34 + 4);
      // Told again at the same size: nothing moved.
      told!();
      expect(onResize).toHaveBeenCalledTimes(1);
    });

    it('is measured anew once shown again', () => {
      buttons.place(10, 20);
      buttons.setShown(false);
      height = 0;
      told!();
      buttons.setShown(true);
      height = 30;
      expect(buttons.place(10, 20)).toBe(30 + 4);
    });

    it('watches its whole box: padding a stylesheet adds moves what is under it too', () => {
      expect(watched).toEqual({ box: 'border-box' });
    });

    it('stops listening once destroyed', () => {
      buttons.destroy();
      expect(told).toBeNull();
    });
  });

  describe('instant orders', () => {
    const onQuantity = vi.fn();
    const field = () => el().querySelector<HTMLInputElement>('.tcw-quote-quantity input')!;
    const fieldBox = () => el().querySelector<HTMLElement>('.tcw-quote-quantity')!;
    const type = (text: string) => {
      field().value = text;
      field().dispatchEvent(new Event('input'));
    };

    beforeEach(() => {
      buttons.destroy();
      buttons = new WidgetQuoteButtons(host, { onTrade, formatPrice: (p) => p.toFixed(2), onQuantity });
      buttons.setShown(true);
      buttons.update({ bid: 99, ask: 100 });
    });

    it('are off until asked for: no quantity on the chart, the spread between the buttons', () => {
      expect(fieldBox().hidden).toBe(true);
      expect(spread().hidden).toBe(false);
      expect(buttons.quantity()).toBeNull();
      expect(buttons.isInstant()).toBe(false);
      expect(el().hasAttribute('data-instant')).toBe(false);
      expect(buy().title).toBe('');
    });

    it('put a quantity between the buttons, in the spread’s place, and say what a press does', () => {
      buttons.setInstant({ quantity: 2, step: () => 1 });
      expect(buttons.isInstant()).toBe(true);
      expect(fieldBox().hidden).toBe(false);
      expect(field().value).toBe('2');
      expect(field().getAttribute('aria-label')).toBe('Quantity');
      expect(spread().hidden).toBe(true);
      expect(el().hasAttribute('data-instant')).toBe(true);
      expect(buy().title).toBe('Buy at the market');
      expect(sell().title).toBe('Sell at the market');
      expect(buttons.quantity()).toBe(2);
      // A spread that changes stays away while the quantity has its place.
      buttons.update({ bid: 98, ask: 100 });
      expect(spread().hidden).toBe(true);
    });

    it('take the quantity typed, and mark a field that holds none', () => {
      buttons.setInstant({ quantity: 1, step: () => 1 });
      type('2.5');
      expect(buttons.quantity()).toBe(2.5);
      expect(onQuantity).toHaveBeenLastCalledWith(2.5);
      expect(field().hasAttribute('aria-invalid')).toBe(false);
      for (const none of ['', '0', '-3', 'abc']) {
        type(none);
        expect(buttons.quantity()).toBeNull();
        expect(onQuantity).toHaveBeenLastCalledWith(null);
        expect(field().getAttribute('aria-invalid')).toBe('true');
      }
    });

    it('step the quantity by the market’s lot with the arrow keys', () => {
      buttons.setInstant({ quantity: 100, step: () => 100 });
      field().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }));
      expect(buttons.quantity()).toBe(200);
      field().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      expect(buttons.quantity()).toBe(100);
    });

    it('keep a press to the buttons: Enter in the field sends nothing', () => {
      buttons.setInstant({ quantity: 1, step: () => 1 });
      field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      expect(onTrade).not.toHaveBeenCalled();
      buy().click();
      expect(onTrade.mock.calls).toEqual([['buy']]);
    });

    it('take no press while an order sent awaits its answer', () => {
      buttons.setInstant({ quantity: 1, step: () => 1 });
      buttons.setBusy(true);
      expect([sell().disabled, buy().disabled]).toEqual([true, true]);
      expect(el().getAttribute('aria-busy')).toBe('true');
      // A new price does not wake them.
      buttons.update({ bid: 101, ask: 102 });
      expect([sell().disabled, buy().disabled]).toEqual([true, true]);
      buttons.setBusy(false);
      expect([sell().disabled, buy().disabled]).toEqual([false, false]);
      expect(el().hasAttribute('aria-busy')).toBe(false);
      // With no price there is still nothing to trade at.
      buttons.update({ bid: null, ask: null });
      buttons.setBusy(false);
      expect([sell().disabled, buy().disabled]).toEqual([true, true]);
    });

    it('hold no press of the ticket’s buttons: busy is of the buttons that send', () => {
      buttons.setInstant({ quantity: 1, step: () => 1 });
      buttons.setBusy(true);
      buttons.setInstant(null);
      expect([sell().disabled, buy().disabled]).toEqual([false, false]);
      expect(el().hasAttribute('aria-busy')).toBe(false);
      buttons.setInstant({ quantity: 1, step: () => 1 });
      expect([sell().disabled, buy().disabled]).toEqual([true, true]);
    });

    it('give the keyboard back to the button pressed once it takes a press again, unless focus went elsewhere', () => {
      buttons.setInstant({ quantity: 1, step: () => 1 });
      buy().focus();
      buttons.setBusy(true);
      buttons.setBusy(false);
      expect(document.activeElement).toBe(buy());
      // Moved to the quantity meanwhile: it stays there.
      buttons.setBusy(true);
      const field = el().querySelector<HTMLInputElement>('.tcw-quote-quantity input')!;
      field.focus();
      buttons.setBusy(false);
      expect(document.activeElement).toBe(field);
    });

    it('go back to the ticket’s buttons', () => {
      buttons.setInstant({ quantity: 3, step: () => 1 });
      buttons.setInstant(null);
      expect(fieldBox().hidden).toBe(true);
      expect(spread().hidden).toBe(false);
      expect(buttons.quantity()).toBeNull();
      expect(buy().title).toBe('');
      expect(el().hasAttribute('data-instant')).toBe(false);
    });

    it('keep what was typed when asked for again with the same market', () => {
      buttons.setInstant({ quantity: 1, step: () => 1 });
      type('7');
      buttons.setInstant({ quantity: 7, step: () => 1 });
      expect(field().value).toBe('7');
    });
  });

  it('reads left to right in any widget, as prices do', () => {
    expect(el().dir).toBe('ltr');
  });
});
