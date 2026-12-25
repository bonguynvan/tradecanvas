// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { isKeyTarget, registerKeyRoot } from '../keyTarget.js';

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  document.body.innerHTML = '';
});

const box = () => document.body.appendChild(document.createElement('div'));
const press = (el: Element) => el.dispatchEvent(new Event('pointerdown', { bubbles: true }));

describe('keyTarget', () => {
  it('a press elsewhere on the page leaves the keys to the page; one in the widget’s own layer keeps them', () => {
    const root = box();
    const layer = box();
    const page = box();
    stops.push(registerKeyRoot(root, [layer]));
    press(root);
    expect(isKeyTarget(root, true)).toBe(true);
    press(page);
    expect(isKeyTarget(root, true)).toBe(false);
    press(layer);
    expect(isKeyTarget(root, true)).toBe(true);
  });

  it('a press in one widget sends the keys to it, not to the other', () => {
    const a = box();
    const b = box();
    stops.push(registerKeyRoot(a), registerKeyRoot(b));
    press(a);
    expect([isKeyTarget(a, true), isKeyTarget(b, true)]).toEqual([true, false]);
    press(b);
    expect([isKeyTarget(a, true), isKeyTarget(b, true)]).toEqual([false, true]);
  });

  it('a press on a grid’s own bar sends the keys to the chart the grid names', () => {
    const grid = box();
    const bar = grid.appendChild(document.createElement('div'));
    const a = grid.appendChild(document.createElement('div'));
    const b = grid.appendChild(document.createElement('div'));
    stops.push(registerKeyRoot(a), registerKeyRoot(b), registerKeyRoot(grid, [], () => b));
    press(bar);
    expect([isKeyTarget(a), isKeyTarget(b)]).toEqual([false, true]);
    // The grid's own key (its Ctrl+S) is still its own.
    expect(isKeyTarget(grid, true)).toBe(true);
    press(a);
    expect([isKeyTarget(a), isKeyTarget(b)]).toEqual([true, false]);
  });

  it('with nothing pressed, the keys go to the chart a grid names, not to its first', () => {
    const grid = box();
    const a = grid.appendChild(document.createElement('div'));
    const b = grid.appendChild(document.createElement('div'));
    stops.push(registerKeyRoot(a), registerKeyRoot(b), registerKeyRoot(grid, [], () => b));
    expect([isKeyTarget(a), isKeyTarget(b)]).toEqual([false, true]);
    // Not for a key the page may want: nothing here was pressed or holds focus.
    expect([isKeyTarget(a, true), isKeyTarget(b, true), isKeyTarget(grid, true)]).toEqual([false, false, false]);
  });

  it('focus in a chart its grid added later sends the keys to that chart', () => {
    const grid = box();
    const a = grid.appendChild(document.createElement('div'));
    stops.push(registerKeyRoot(a), registerKeyRoot(grid, [], () => a));
    const later = grid.appendChild(document.createElement('div'));
    stops.push(registerKeyRoot(later));
    const button = later.appendChild(document.createElement('button'));
    button.focus();
    expect([isKeyTarget(a, true), isKeyTarget(later, true)]).toEqual([false, true]);
  });

  it('a grid that names a chart no longer on the page leaves the keys where they were', () => {
    const grid = box();
    const a = grid.appendChild(document.createElement('div'));
    const gone = document.createElement('div');
    stops.push(registerKeyRoot(a), registerKeyRoot(grid, [], () => gone));
    expect(isKeyTarget(a)).toBe(true);
  });
});
