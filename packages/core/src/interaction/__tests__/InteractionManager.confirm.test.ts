// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InteractionManager } from '../InteractionManager.js';
import type { DrawingManager } from '../../drawings/DrawingManager.js';

interface Stage {
  el: HTMLDivElement;
  im: InteractionManager;
  /** Whether the chart has something Enter would confirm (a bracket being placed). */
  pending: boolean;
  confirmed: number;
}

let stages: Stage[];

/** A chart on the page with something to confirm, or nothing. */
function chart(pending: boolean): Stage {
  const el = document.createElement('div');
  document.body.appendChild(el);
  el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300, x: 0, y: 0, toJSON: () => ({}) });
  const stage: Stage = { el, im: new InteractionManager(el), pending, confirmed: 0 };
  stage.im.setConfirmHandler(() => {
    if (!stage.pending) return false;
    stage.confirmed++;
    return true;
  }, () => stage.pending);
  stage.im.attach();
  stages.push(stage);
  return stage;
}

const enter = () => {
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
};
const press = (stage: Stage) => stage.el.dispatchEvent(new MouseEvent('mousedown', { clientX: 50, clientY: 50, bubbles: true }));

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  stages = [];
});

afterEach(() => {
  for (const s of stages) {
    s.im.detach();
    s.el.remove();
  }
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('InteractionManager — Enter confirms what a chart is placing', () => {
  it('confirms it, and keeps the key from the page', () => {
    const a = chart(true);
    const event = enter();
    expect(a.confirmed).toBe(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('leaves Enter to the page when there is nothing to confirm', () => {
    const a = chart(false);
    const event = enter();
    expect(a.confirmed).toBe(0);
    expect(event.defaultPrevented).toBe(false);
  });

  it('confirms nothing from a text field elsewhere on the page: Enter there is typing', () => {
    const a = chart(true);
    const field = document.body.appendChild(document.createElement('input'));
    field.focus();
    const event = enter();
    expect(a.confirmed).toBe(0);
    expect(event.defaultPrevented).toBe(false);
    const note = document.body.appendChild(document.createElement('textarea'));
    note.focus();
    enter();
    expect(a.confirmed).toBe(0);
  });

  it('with two charts placing, confirms only the one pressed last', () => {
    const a = chart(true);
    const b = chart(true);
    press(b);
    enter();
    expect([a.confirmed, b.confirmed]).toEqual([0, 1]);
    press(a);
    enter();
    expect([a.confirmed, b.confirmed]).toEqual([1, 1]);
  });

  it('with two charts placing and neither pressed, confirms neither: an order is not sent on a guess', () => {
    const a = chart(true);
    const b = chart(true);
    enter();
    expect([a.confirmed, b.confirmed]).toEqual([0, 0]);
  });

  it('the one chart placing takes Enter whichever chart was pressed last (its bracket was started from a toolbar)', () => {
    const a = chart(true);
    const b = chart(false);
    press(b);
    enter();
    expect([a.confirmed, b.confirmed]).toEqual([1, 0]);
  });

  it('a chart taken off the page no longer counts among those placing', () => {
    const a = chart(true);
    const b = chart(true);
    b.im.detach();
    enter();
    expect(a.confirmed).toBe(1);
  });
});

describe('InteractionManager — the chart in use takes the drawing keys', () => {
  /** A chart whose drawings count the keys they are given. */
  function withDrawings(stage: Stage): { keys: string[] } {
    const seen = { keys: [] as string[] };
    const dm = {
      setModifiers: () => {},
      onPointerDown: () => false,
      onPointerMove: () => false,
      onPointerUp: () => false,
      onKeyDown: (key: string) => { seen.keys.push(key); return true; },
      beginCopyDrag: () => false,
      hoverCursorAt: () => null,
      getActiveTool: () => null,
      isDragging: () => false,
      isEraser: () => false,
      drawingAt: () => null,
      justFinished: () => false,
    } as unknown as DrawingManager;
    stage.im.setDrawingManager(dm, () => null);
    return seen;
  }
  const undo = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }));

  it('a chart that claims the keys has them, though another was pressed last on its surface', () => {
    const a = chart(false);
    const b = chart(false);
    const onA = withDrawings(a);
    const onB = withDrawings(b);
    press(a);
    undo();
    expect([onA.keys, onB.keys]).toEqual([['z'], []]);
    // A press on the second chart's toolbar, beside its surface: its widget claims the keys for it.
    b.im.claimKeys();
    undo();
    expect([onA.keys, onB.keys]).toEqual([['z'], ['z']]);
  });
});
