import { describe, expect, it } from 'vitest';
import { WHEEL_NOTCH_PX, WheelGesture, wheelNotches } from '../WheelGesture.js';

const PIXELS = 0;
const LINES = 1;
const PAGES = 2;

interface More {
  deltaMode?: number;
  shiftKey?: boolean;
  ctrlKey?: boolean;
}

const step = (deltaX: number, deltaY: number, timeStamp = 0, more: More = {}) => ({
  deltaX,
  deltaY,
  deltaMode: more.deltaMode ?? PIXELS,
  shiftKey: more.shiftKey ?? false,
  ctrlKey: more.ctrlKey ?? false,
  timeStamp,
});

/** A swipe of `count` events 16 ms apart from `from`, each going `dx`, `dy`; what the last one read as. */
const swipe = (wheel: WheelGesture, from: number, count: number, dx: number, dy: number) => {
  let last = wheel.read(step(dx, dy, from));
  for (let i = 1; i < count; i++) last = wheel.read(step(dx, dy, from + i * 16));
  return last;
};

describe('WheelGesture — how far a wheel event went', () => {
  it('takes a wheel told in pixels as it is', () => {
    expect(new WheelGesture().read(step(0, 40))).toMatchObject({ x: 0, y: 40 });
  });

  it('counts three lines as a notch, so a notch is the same in every browser', () => {
    const travel = new WheelGesture().read(step(0, 3, 0, { deltaMode: LINES }));
    expect(travel.y).toBeCloseTo(WHEEL_NOTCH_PX);
  });

  it('counts a page as a notch', () => {
    const travel = new WheelGesture().read(step(0, -1, 0, { deltaMode: PAGES }));
    expect(travel.y).toBeCloseTo(-WHEEL_NOTCH_PX);
  });

  it('turns the wheel sideways while Shift is held', () => {
    expect(new WheelGesture().read(step(0, 100, 0, { shiftKey: true }))).toMatchObject({ x: 100, y: 0, along: 'x' });
  });

  it('leaves a wheel the browser already turned sideways as it is', () => {
    expect(new WheelGesture().read(step(100, 0, 0, { shiftKey: true }))).toMatchObject({ x: 100, y: 0 });
  });
});

describe('WheelGesture — a swipe along one axis', () => {
  it('says which way a plain wheel goes', () => {
    expect(new WheelGesture().read(step(0, 100)).along).toBe('y');
    expect(new WheelGesture().read(step(100, 0)).along).toBe('x');
  });

  it('drops the up and down of a sideways swipe', () => {
    const wheel = new WheelGesture();
    wheel.read(step(30, 0, 0));
    expect(wheel.read(step(30, 4, 16))).toEqual({ x: 30, y: 0, along: 'x' });
  });

  it('drops the sideways drift of a swipe up or down', () => {
    const wheel = new WheelGesture();
    wheel.read(step(0, 30, 0));
    expect(wheel.read(step(5, 30, 16))).toEqual({ x: 0, y: 30, along: 'y' });
  });

  it('still knows the swipe in an event that only strays', () => {
    const wheel = new WheelGesture();
    wheel.read(step(30, 0, 0));
    expect(wheel.read(step(0, 4, 16))).toEqual({ x: 0, y: 0, along: 'x' });
  });

  it('goes by how far the swipe went in all: an up and down that cancel out are a stray', () => {
    const wheel = new WheelGesture();
    // On the slant so far: both are kept.
    expect(wheel.read(step(30, -20, 0))).toMatchObject({ x: 30, y: -20, along: null });
    // The same event the other way would be on the slant by itself; with the one before, it went sideways only.
    expect(wheel.read(step(30, 20, 4))).toEqual({ x: 30, y: 0, along: 'x' });
  });

  it('keeps both of a swipe on the slant', () => {
    expect(new WheelGesture().read(step(20, 20, 0))).toEqual({ x: 20, y: 20, along: null });
  });

  it('forgets the swipe once the wheel has rested', () => {
    const wheel = new WheelGesture();
    wheel.read(step(300, 0, 0));
    // Later, a swipe on the slant: the sideways one before it says nothing about this one.
    expect(wheel.read(step(10, 10, 600))).toMatchObject({ x: 10, y: 10, along: null });
  });

  it('still goes by the swipe while its events keep coming', () => {
    const wheel = new WheelGesture();
    wheel.read(step(300, 0, 0));
    expect(wheel.read(step(10, 10, 60))).toMatchObject({ x: 10, y: 0, along: 'x' });
  });

  it('lets a swipe up or down take over soon after a long sideways one, with no rest between', () => {
    const wheel = new WheelGesture();
    // Two thousand pixels sideways in under a second, then straight down at once.
    swipe(wheel, 0, 50, 40, 0);
    // Its first event is still the sideways swipe's stray; four events on (a fifteenth of a second) it is read.
    expect(wheel.read(step(0, 40, 800)).y).toBe(0);
    expect(swipe(wheel, 816, 4, 0, 40).y).toBe(40);
    // And a third of a second on, it is plainly a swipe down.
    expect(swipe(wheel, 880, 16, 0, 40)).toEqual({ x: 0, y: 40, along: 'y' });
  });
});

describe('WheelGesture — a pinch', () => {
  it('is never a stray: Ctrl + wheel right after a sideways swipe is read whole', () => {
    const wheel = new WheelGesture();
    wheel.read(step(300, 0, 0));
    expect(wheel.read(step(0, -8, 20, { ctrlKey: true }))).toEqual({ x: 0, y: -8, along: null });
  });

  it('ends the swipe before it', () => {
    const wheel = new WheelGesture();
    wheel.read(step(300, 0, 0));
    wheel.read(step(0, -8, 20, { ctrlKey: true }));
    expect(wheel.read(step(10, 10, 40))).toMatchObject({ x: 10, y: 10, along: null });
  });
});

describe('wheelNotches', () => {
  it('is the travel in notches', () => {
    expect(wheelNotches(50)).toBeCloseTo(0.5);
    expect(wheelNotches(-100)).toBeCloseTo(-1);
  });

  it('is a notch at most for one event, either way', () => {
    expect(wheelNotches(480)).toBe(1);
    expect(wheelNotches(-480)).toBe(-1);
  });

  it('is nothing for a travel that is not a number', () => {
    expect(wheelNotches(Number.NaN)).toBe(0);
  });
});
