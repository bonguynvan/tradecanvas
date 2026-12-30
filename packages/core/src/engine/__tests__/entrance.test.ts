import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Entrance, ENTRANCE_MS } from '../entrance.js';

const AREA = { x: 10, y: 0, width: 300, height: 200 };

/** A canvas that can be animated, with what it was asked to play. */
function canvas() {
  const animation = { startTime: null as number | null, cancel: vi.fn(), onfinish: null as (() => void) | null, effect: { setKeyframes: vi.fn() } };
  const animate = vi.fn((_frames: Keyframe[], _timing: KeyframeAnimationOptions) => animation);
  return { el: { animate } as unknown as HTMLCanvasElement, animate, animation };
}
const pathsOf = (c: ReturnType<typeof canvas>): string[] => c.animate.mock.calls[0][0].map((f) => String(f.clipPath));

beforeEach(() => vi.stubGlobal('document', { timeline: { currentTime: 120 } }));
afterEach(() => vi.unstubAllGlobals());

describe('Entrance', () => {
  it('uncovers the plots from their left edge to their right, once', () => {
    const c = canvas();
    const entrance = new Entrance();
    expect(entrance.play([c.el], AREA)).toBe(true);
    const [from, to] = pathsOf(c);
    // The hole is the whole of the plots at first, and has no width at the end.
    expect(from).toContain('10px 0px,310px 0px,310px 200px,10px 200px');
    expect(to).toContain('310px 0px,310px 0px,310px 200px,310px 200px');
    expect(c.animate.mock.calls[0][1]).toMatchObject({ duration: ENTRANCE_MS });
    entrance.play([c.el], AREA);
    expect(c.animate).toHaveBeenCalledTimes(1);
  });

  it('is over once played, and says so to the next frame', () => {
    const c = canvas();
    const entrance = new Entrance();
    entrance.play([c.el], AREA);
    c.animation.onfinish!();
    expect(entrance.play([c.el], AREA)).toBe(false);
    expect(c.animate).toHaveBeenCalledTimes(1);
  });

  it('takes in a canvas that comes while it plays, counting from the same start', () => {
    const [first, gpu] = [canvas(), canvas()];
    const entrance = new Entrance();
    entrance.play([first.el], AREA);
    expect(first.animation.startTime).toBe(120);
    vi.stubGlobal('document', { timeline: { currentTime: 300 } });
    entrance.play([first.el, gpu.el], AREA);
    expect(gpu.animation.startTime).toBe(120);
  });

  it('follows the plots when they change size, without starting over', () => {
    const c = canvas();
    const entrance = new Entrance();
    entrance.play([c.el], AREA);
    entrance.play([c.el], AREA);
    expect(c.animation.effect.setKeyframes).not.toHaveBeenCalled();
    entrance.play([c.el], { ...AREA, width: 280 });
    expect(c.animation.effect.setKeyframes).toHaveBeenCalledTimes(1);
    expect(c.animate).toHaveBeenCalledTimes(1);
  });

  it('plays nothing for a reader who asked for less motion, or where a canvas cannot be animated', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const c = canvas();
    expect(new Entrance().play([c.el], AREA)).toBe(false);
    expect(c.animate).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    expect(new Entrance().play([{} as HTMLCanvasElement], AREA)).toBe(false);
  });

  it('stops when told to, leaving the canvases whole', () => {
    const c = canvas();
    const entrance = new Entrance();
    entrance.play([c.el], AREA);
    entrance.stop();
    expect(c.animation.cancel).toHaveBeenCalledTimes(1);
    expect(entrance.play([c.el], AREA)).toBe(false);
  });
});
