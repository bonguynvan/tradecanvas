// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WidgetToLatest, type ToLatestActions } from '../WidgetToLatest.js';
import { EN_TRANSLATOR } from '../i18n.js';

let host: HTMLDivElement;
let away: boolean;
let plot: { x: number; y: number; width: number; height: number };
let actions: ToLatestActions;
let part: WidgetToLatest;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  away = false;
  plot = { x: 0, y: 0, width: 600, height: 300 };
  actions = { isAway: () => away, go: vi.fn(), plotRect: () => plot };
  part = new WidgetToLatest(host, actions, EN_TRANSLATOR);
});

afterEach(() => {
  part.destroy();
  host.remove();
});

const el = () => host.querySelector<HTMLElement>('.tcw-to-latest')!;
const button = () => el().querySelector<HTMLButtonElement>('button')!;

describe('WidgetToLatest', () => {
  it('is there only while the newest bar is off the plot, in the corner by the price axis', () => {
    expect(el().hidden).toBe(true);
    away = true;
    part.update();
    expect(el().hidden).toBe(false);
    expect([el().style.left, el().style.top]).toEqual(['600px', '300px']);
    // The plot made smaller by a pane under it: it goes along.
    plot = { x: 40, y: 0, width: 500, height: 200 };
    part.update();
    expect([el().style.left, el().style.top]).toEqual(['540px', '200px']);
    away = false;
    part.update();
    expect(el().hidden).toBe(true);
  });

  it('goes to the newest bar on a press, and says so', () => {
    away = true;
    part.update();
    expect(button().getAttribute('aria-label')).toBe('Go to the latest bar');
    button().click();
    expect(actions.go).toHaveBeenCalledTimes(1);
  });

  it('stands over what sits along the plot’s foot', () => {
    away = true;
    part.update();
    part.setLift(26);
    expect(el().style.top).toBe('274px');
    part.setLift(0);
    expect(el().style.top).toBe('300px');
  });

  it('keeps its presses from the chart', () => {
    const chart = vi.fn();
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'dblclick']) host.addEventListener(type, chart);
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'dblclick']) button().dispatchEvent(new Event(type, { bubbles: true }));
    expect(chart).not.toHaveBeenCalled();
  });
});
