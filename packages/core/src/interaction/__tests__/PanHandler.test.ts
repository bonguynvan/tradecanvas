import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PanHandler } from '../PanHandler.js';

describe('PanHandler — 2D drag deltas', () => {
  it('reports both horizontal and vertical deltas, sign = (last - current)', () => {
    const cb = vi.fn();
    const h = new PanHandler(cb);

    h.onPointerDown({ x: 100, y: 100 });
    h.onPointerMove({ x: 90, y: 80 }); // moved left 10, up 20

    expect(cb).toHaveBeenCalledWith(10, 20);
  });

  it('fires the onStart hook on every pointer-down (per-gesture reset point)', () => {
    const onStart = vi.fn();
    const h = new PanHandler(vi.fn(), onStart);

    h.onPointerDown({ x: 0, y: 0 });
    h.onPointerUp();
    h.onPointerDown({ x: 5, y: 5 });

    expect(onStart).toHaveBeenCalledTimes(2);
  });

  it('ignores moves when not dragging', () => {
    const cb = vi.fn();
    const h = new PanHandler(cb);

    h.onPointerMove({ x: 10, y: 10 });

    expect(cb).not.toHaveBeenCalled();
  });

  it('accumulates deltas relative to the previous sample, not the start', () => {
    const cb = vi.fn();
    const h = new PanHandler(cb);

    h.onPointerDown({ x: 0, y: 0 });
    h.onPointerMove({ x: -5, y: -5 }); // (0 - -5) = 5, 5
    h.onPointerMove({ x: -5, y: -12 }); // (-5 - -5) = 0, (-5 - -12) = 7

    expect(cb).toHaveBeenNthCalledWith(1, 5, 5);
    expect(cb).toHaveBeenNthCalledWith(2, 0, 7);
  });
});

describe('PanHandler — release momentum', () => {
  let frames: FrameRequestCallback[] = [];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Drag left by `step` px every 16 ms, `count` times. */
  function flick(h: PanHandler, step: number, count: number): void {
    h.onPointerDown({ x: 500, y: 100 });
    for (let i = 1; i <= count; i++) {
      vi.advanceTimersByTime(16);
      h.onPointerMove({ x: 500 - step * i, y: 100 });
    }
  }

  it('coasts after a flick', () => {
    const cb = vi.fn();
    const h = new PanHandler(cb);
    flick(h, 10, 6);
    cb.mockClear();
    h.onPointerUp();
    expect(frames.length).toBe(1);
    frames.shift()!(0);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0][0]).toBeGreaterThan(0); // keeps scrolling the same way
  });

  it('does not coast when the pointer came to rest before release', () => {
    const cb = vi.fn();
    const h = new PanHandler(cb);
    flick(h, 10, 6);
    vi.advanceTimersByTime(200); // hold still, then let go
    h.onPointerUp();
    expect(frames.length).toBe(0);
  });

  it('caps the coasting speed of a violent flick', () => {
    const cb = vi.fn();
    const h = new PanHandler(cb);
    h.onPointerDown({ x: 1000, y: 100 });
    vi.advanceTimersByTime(1);
    h.onPointerMove({ x: 0, y: 100 }); // 1000 px in 1 ms
    cb.mockClear();
    h.onPointerUp();
    frames.shift()!(0);
    expect(Math.abs(cb.mock.calls[0][0])).toBeLessThanOrEqual(60);
  });

  it('a new press stops coasting', () => {
    const h = new PanHandler(vi.fn());
    flick(h, 10, 6);
    h.onPointerUp();
    expect(frames.length).toBe(1);
    h.onPointerDown({ x: 0, y: 0 });
    expect(frames.length).toBe(0);
  });
});

describe('PanHandler — momentum by the clock', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** How far and how long a flick coasts when frames come every `frameMs`. */
  function coast(frameMs: number): { distance: number; ms: number } {
    vi.useFakeTimers({ toFake: ['Date'] });
    let frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
    let distance = 0;
    const h = new PanHandler((dx) => { distance += dx; });
    h.onPointerDown({ x: 500, y: 100 });
    for (let i = 1; i <= 6; i++) {
      vi.advanceTimersByTime(16);
      h.onPointerMove({ x: 500 - 10 * i, y: 100 });
    }
    distance = 0;
    h.onPointerUp();
    let t = 1000;
    let ms = 0;
    for (let i = 0; i < 2000 && frames.length > 0; i++) {
      const next = frames.shift()!;
      t += frameMs;
      ms += frameMs;
      next(t);
    }
    vi.useRealTimers();
    vi.unstubAllGlobals();
    return { distance, ms };
  }

  it('coasts as far and as long on a 120 Hz screen as on a 60 Hz one', () => {
    const at60 = coast(1000 / 60);
    const at120 = coast(1000 / 120);
    expect(at60.distance).toBeGreaterThan(50);
    expect(Math.abs(at120.distance - at60.distance) / at60.distance).toBeLessThan(0.1);
    expect(Math.abs(at120.ms - at60.ms) / at60.ms).toBeLessThan(0.15);
  });

  it('does not coast for someone who asked for less motion', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
    vi.useFakeTimers({ toFake: ['Date'] });
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    const h = new PanHandler(vi.fn());
    h.onPointerDown({ x: 500, y: 100 });
    for (let i = 1; i <= 6; i++) {
      vi.advanceTimersByTime(16);
      h.onPointerMove({ x: 500 - 10 * i, y: 100 });
    }
    h.onPointerUp();
    expect(frames).toHaveLength(0);
  });
});


describe('PanHandler — the end of a pan', () => {
  let frames: FrameRequestCallback[] = [];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Drag left by `step` px every 16 ms, `count` times. */
  function drag(h: PanHandler, step: number, count: number): void {
    h.onPointerDown({ x: 500, y: 100 });
    for (let i = 1; i <= count; i++) {
      vi.advanceTimersByTime(16);
      h.onPointerMove({ x: 500 - step * i, y: 100 });
    }
  }

  it('is over when the pointer is let go at rest', () => {
    const onEnd = vi.fn();
    const h = new PanHandler(vi.fn(), undefined, onEnd);
    drag(h, 10, 6);
    expect(h.isPanning()).toBe(true);
    vi.advanceTimersByTime(200);
    h.onPointerUp();
    expect(h.isPanning()).toBe(false);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('is over once a flick stops coasting, not when the pointer is let go', () => {
    const onEnd = vi.fn();
    const h = new PanHandler(vi.fn(), undefined, onEnd);
    drag(h, 10, 6);
    h.onPointerUp();
    expect(h.isPanning()).toBe(true);
    expect(onEnd).not.toHaveBeenCalled();
    for (let i = 0; i < 500 && frames.length > 0; i++) frames.shift()!(i * 16);
    expect(h.isPanning()).toBe(false);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('goes on through a press while it coasts, as the chart presses: coasting stopped, then a drag', async () => {
    const onEnd = vi.fn();
    const h = new PanHandler(vi.fn(), undefined, onEnd);
    drag(h, 10, 6);
    h.onPointerUp();
    h.cancelMomentum();
    h.onPointerDown({ x: 0, y: 0 });
    await Promise.resolve();
    expect(onEnd).not.toHaveBeenCalled();
    expect(h.isPanning()).toBe(true);
  });

  it('is over when coasting is cancelled by a press that does not drag', async () => {
    const onEnd = vi.fn();
    const h = new PanHandler(vi.fn(), undefined, onEnd);
    drag(h, 10, 6);
    h.onPointerUp();
    h.cancelMomentum();
    expect(h.isPanning()).toBe(false);
    await Promise.resolve();
    expect(onEnd).toHaveBeenCalledTimes(1);
    // Nothing to cancel: no second end.
    h.cancelMomentum();
    await Promise.resolve();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe('PanHandler — a sideways wheel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('moves the chart by as far as the wheel went, and not up or down', () => {
    const cb = vi.fn();
    new PanHandler(cb).onWheel(40);
    expect(cb).toHaveBeenCalledWith(40, 0);
  });

  it('does nothing for a wheel that went nowhere', () => {
    const cb = vi.fn();
    const onStart = vi.fn();
    new PanHandler(cb, onStart).onWheel(0);
    expect(cb).not.toHaveBeenCalled();
    expect(onStart).not.toHaveBeenCalled();
  });

  it('is one pan from its first event until the wheel has rested', () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    const h = new PanHandler(vi.fn(), onStart, onEnd);
    h.onWheel(20);
    vi.advanceTimersByTime(60);
    h.onWheel(20);
    vi.advanceTimersByTime(60);
    h.onWheel(20);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();
    expect(h.isPanning()).toBe(true);
    vi.advanceTimersByTime(200);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(h.isPanning()).toBe(false);
  });

  it('starts a new pan after the rest', () => {
    const onStart = vi.fn();
    const h = new PanHandler(vi.fn(), onStart, vi.fn());
    h.onWheel(20);
    vi.advanceTimersByTime(500);
    h.onWheel(20);
    expect(onStart).toHaveBeenCalledTimes(2);
  });

  it('leaves the chart to a drag going on', () => {
    const cb = vi.fn();
    const h = new PanHandler(cb);
    h.onPointerDown({ x: 100, y: 100 });
    h.onWheel(40);
    expect(cb).not.toHaveBeenCalled();
  });

  it('goes on through a press: the drag ends the pan, not the wheel at rest', () => {
    const onEnd = vi.fn();
    const h = new PanHandler(vi.fn(), vi.fn(), onEnd);
    h.onWheel(20);
    h.onPointerDown({ x: 100, y: 100 });
    vi.advanceTimersByTime(500);
    expect(onEnd).not.toHaveBeenCalled();
    h.onPointerUp();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
