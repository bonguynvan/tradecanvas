// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TOOLTIP_DELAY_MS, TOOLTIP_WARM_MS, WidgetTooltip } from '../WidgetTooltip.js';

// jsdom has no PointerEvent.
if (typeof globalThis.PointerEvent === 'undefined') {
  class PointerEventShim extends MouseEvent {
    readonly pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? 'mouse';
    }
  }
  (globalThis as { PointerEvent?: unknown }).PointerEvent = PointerEventShim;
}

let root: HTMLDivElement;
let tooltip: WidgetTooltip;

const button = (title: string, text = '') => {
  const b = document.createElement('button');
  b.title = title;
  b.textContent = text;
  // jsdom has no layout: count every attached element as on screen.
  b.getClientRects = () => (b.isConnected && !b.hidden ? [{} as DOMRect] : []) as unknown as DOMRectList;
  root.appendChild(b);
  return b;
};
const tip = () => root.querySelector<HTMLElement>('.tcw-tooltip')!;
const visible = () => tip().classList.contains('tcw-tooltip--visible');
const over = (el: Element) => el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
const out = (el: Element, to: Element | null = null) =>
  el.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: to }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 16) as unknown as number);
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  root = document.createElement('div');
  document.body.appendChild(root);
  tooltip = new WidgetTooltip(root);
});

afterEach(() => {
  tooltip.destroy();
  root.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('WidgetTooltip', () => {
  it('lifts the title only while the pointer is on the control', () => {
    const icon = button('Screenshot');
    over(icon);
    expect(icon.hasAttribute('title')).toBe(false); // the browser's tooltip can't show
    expect(icon.dataset.tip).toBe('Screenshot');
    out(icon, root);
    expect(icon.getAttribute('title')).toBe('Screenshot');
    expect(icon.dataset.tip).toBeUndefined();
  });

  it('shows after a short pause, then at once for the next control', () => {
    const a = button('Undo');
    const b = button('Redo');
    over(a);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS - 50);
    expect(visible()).toBe(false);
    vi.advanceTimersByTime(60);
    expect(visible()).toBe(true);
    expect(tip().textContent).toBe('Undo');

    out(a, b);
    over(b);
    expect(visible()).toBe(true);
    expect(tip().textContent).toBe('Redo');
    expect(a.getAttribute('title')).toBe('Undo');

    out(b, root);
    vi.advanceTimersByTime(TOOLTIP_WARM_MS + 10);
    over(a);
    expect(visible()).toBe(false); // cold again
  });

  it('hides when the control is pressed and stays hidden until the pointer leaves', () => {
    const a = button('Settings');
    over(a);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    a.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(visible()).toBe(false);
    expect(a.hasAttribute('title')).toBe(false); // still lifted while hovered
    over(a);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS * 2);
    expect(visible()).toBe(false);
    out(a, root);
    expect(a.getAttribute('title')).toBe('Settings');
  });

  it('hides on a key press', () => {
    const a = button('Alerts');
    over(a);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(visible()).toBe(false);
  });

  it('goes when its control is removed or hidden while it shows', () => {
    const a = button('Bid 101.5');
    over(a);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    expect(visible()).toBe(true);
    a.remove(); // e.g. a live depth ladder redrawing its rows
    vi.advanceTimersByTime(20);
    expect(visible()).toBe(false);

    const b = button('Play');
    over(b);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    b.hidden = true;
    vi.advanceTimersByTime(20);
    expect(visible()).toBe(false);
  });

  it('follows a title the code changes while it shows', async () => {
    const magnet = button('Magnet OFF');
    over(magnet);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    magnet.title = 'Magnet ON';
    await Promise.resolve(); // mutation observer
    expect(magnet.hasAttribute('title')).toBe(false);
    expect(tip().textContent).toBe('Magnet ON');
    out(magnet, root);
    expect(magnet.getAttribute('title')).toBe('Magnet ON');
  });

  it('keeps the browser tooltip off a control that renames itself when clicked', async () => {
    const eye = button('Hide');
    over(eye);
    eye.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    eye.title = 'Show'; // the click toggled it
    await Promise.resolve(); // mutation observer
    expect(eye.hasAttribute('title')).toBe(false);
    out(eye, root);
    expect(eye.getAttribute('title')).toBe('Show');
  });

  it('shows none where a closed dialog left focus and the pointer, until the pointer moves on', () => {
    const compare = button('Compare');
    const legend = button('ETH perpetual · Hyperliquid');
    const next = button('Indicators');
    const field = button('Search');
    over(field);
    field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    // The dialog closed: its field went with it, and focus was put back on the button that opened it.
    field.remove();
    compare.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: null }));
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    expect(visible()).toBe(false);
    over(legend);
    over(legend.appendChild(document.createElement('span')));
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    expect(visible()).toBe(false);
    expect(legend.getAttribute('title')).toBe('ETH perpetual · Hyperliquid');
    over(next);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    expect(visible()).toBe(true);
    expect(tip().textContent).toBe('Indicators');
  });

  it('knows focus put back from a dialog in the layer outside the widget', () => {
    tooltip.destroy();
    const layer = document.createElement('div');
    document.body.appendChild(layer);
    tooltip = new WidgetTooltip(root, layer);
    const symbol = button('Ether / Tether · Binance');
    const field = document.createElement('input');
    layer.appendChild(field);
    // A dialog in the layer had focus; it went, and focus came back to the button that opened it.
    field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    field.remove();
    symbol.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: null }));
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    expect(visible()).toBe(false);
    // The pointer was never over the widget: its first control shows its tooltip.
    over(symbol);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    expect(tip().textContent).toBe('Ether / Tether · Binance');
    layer.remove();
  });

  it('names what a focused control says now when its title changes while the tooltip shows', async () => {
    const before = button('Interval');
    const symbol = button('BTCUSDT');
    symbol.matches = ((q: string) => q === ':focus-visible') as typeof symbol.matches;
    // Tabbed to from the control before it.
    symbol.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: before }));
    expect(tip().textContent).toBe('BTCUSDT');
    symbol.title = 'SOLUSDT';
    await Promise.resolve();
    expect(tip().textContent).toBe('SOLUSDT');
  });

  it('shows tooltips as ever when focus comes back from outside the page', () => {
    const compare = button('Compare');
    const legend = button('BTCUSDT');
    over(compare);
    compare.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    out(compare, legend);
    // The window had focus again: from nothing, onto what still shows.
    compare.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: null }));
    over(legend);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    expect(visible()).toBe(true);
  });

  it('shows the first control’s tooltip when the pointer comes back over the widget after a dialog closed', () => {
    const field = button('Search');
    const compare = button('Compare');
    over(field);
    field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    root.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    field.remove();
    compare.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: null }));
    over(compare);
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS);
    expect(visible()).toBe(true);
  });

  it('ignores touch, which has no hover', () => {
    const a = button('Alerts');
    a.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'touch' }));
    vi.advanceTimersByTime(TOOLTIP_DELAY_MS * 2);
    expect(visible()).toBe(false);
    expect(a.getAttribute('title')).toBe('Alerts');
  });

  it('puts every lifted title back when destroyed', () => {
    const a = button('Fullscreen');
    over(a);
    tooltip.destroy();
    expect(a.getAttribute('title')).toBe('Fullscreen');
    tooltip = new WidgetTooltip(root); // for afterEach
  });
});
