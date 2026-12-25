// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { placeMenu } from '../placeMenu.js';

function rect(top: number, height: number, left = 100, width = 120): DOMRect {
  return { top, bottom: top + height, left, right: left + width, width, height, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

afterEach(() => { document.body.innerHTML = ''; });

describe('placeMenu', () => {
  it('opens above a button low in the window, overriding a stylesheet top', () => {
    Object.defineProperty(window, 'innerHeight', { value: 600, configurable: true });
    const anchor = document.createElement('button');
    anchor.getBoundingClientRect = () => rect(500, 30);
    const panel = document.createElement('div');
    Object.defineProperty(panel, 'scrollHeight', { value: 300 });
    document.body.append(anchor, panel);
    placeMenu(panel, anchor);
    expect(panel.style.top).toBe('auto');
    expect(panel.style.bottom).toBe(`${600 - 500 + 6}px`);
  });

  it('opens below with room there, its bottom left free', () => {
    Object.defineProperty(window, 'innerHeight', { value: 600, configurable: true });
    const anchor = document.createElement('button');
    anchor.getBoundingClientRect = () => rect(40, 30);
    const panel = document.createElement('div');
    Object.defineProperty(panel, 'scrollHeight', { value: 300 });
    document.body.append(anchor, panel);
    placeMenu(panel, anchor);
    expect(panel.style.top).toBe('76px');
    expect(panel.style.bottom).toBe('auto');
  });

  it('keeps a tall menu inside the window with its frame counted: its padding and border are outside its max height', () => {
    Object.defineProperty(window, 'innerHeight', { value: 600, configurable: true });
    const anchor = document.createElement('button');
    anchor.getBoundingClientRect = () => rect(420, 30);
    const panel = document.createElement('div');
    panel.style.padding = '4px';
    panel.style.border = '1px solid';
    Object.defineProperty(panel, 'scrollHeight', { value: 800 });
    document.body.append(anchor, panel);
    placeMenu(panel, anchor);
    // 420 above the button, less the gap to it (6) and the room kept at the window's edge (8), less the frame (10).
    expect(panel.style.bottom).toBe(`${600 - 420 + 6}px`);
    expect(panel.style.maxHeight).toBe('396px');
    // A menu sized with its frame inside takes the whole room.
    panel.style.boxSizing = 'border-box';
    placeMenu(panel, anchor);
    expect(panel.style.maxHeight).toBe('406px');
  });
});
