// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { LazyPanel, LazyPart, lazyModule } from '../lazyPart';

type Part = { name: string; destroy: () => void };
const part = (name: string): Part => ({ name, destroy: vi.fn() });
const module = (name = 'a') => lazyModule(async () => ({ make: () => part(name) }));
const lazy = (ref = module(), onError?: (e: Error) => void) =>
  new LazyPart(ref, (m) => m.make(), (p) => p.destroy(), onError);

describe('lazyModule', () => {
  it('imports once however often it is asked for, and holds the module after', async () => {
    const importer = vi.fn(async () => ({ x: 1 }));
    const ref = lazyModule(importer);
    expect(ref.get()).toBeNull();
    const [one, two] = await Promise.all([ref.load(), ref.load()]);
    expect(one).toBe(two);
    expect(ref.get()).toBe(one);
    expect(importer).toHaveBeenCalledTimes(1);
  });

  it('imports again after a failure', async () => {
    let fail = true;
    const ref = lazyModule(async () => {
      if (fail) throw new Error('offline');
      return { x: 1 };
    });
    await expect(ref.load()).rejects.toThrow('offline');
    fail = false;
    expect(await ref.load()).toEqual({ x: 1 });
  });
});

describe('LazyPart', () => {
  it('has nothing until it is loaded', async () => {
    const p = lazy();
    expect(p.get()).toBeNull();
    expect(p.now()).toBeNull();
    const loaded = await p.load();
    expect(loaded?.name).toBe('a');
    expect(p.get()).toBe(loaded);
  });

  it('is made at once where another widget loaded its module', async () => {
    const ref = module();
    await lazy(ref).load();
    const second = lazy(ref);
    expect(second.now()?.name).toBe('a');
  });

  it('is made once however often it is asked for', async () => {
    const build = vi.fn((m: { make: () => Part }) => m.make());
    const p = new LazyPart(module(), build, (x) => x.destroy());
    const [one, two] = await Promise.all([p.load(), p.load()]);
    expect(one).toBe(two);
    p.now();
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('says whether a load is under way', async () => {
    const p = lazy();
    const loading = p.load();
    expect(p.isLoading()).toBe(true);
    await loading;
    expect(p.isLoading()).toBe(false);
  });

  it('destroys what it made and gives nothing after', async () => {
    const p = lazy();
    const loaded = await p.load();
    p.destroy();
    expect(loaded!.destroy).toHaveBeenCalledTimes(1);
    expect(p.get()).toBeNull();
    expect(p.now()).toBeNull();
    expect(await p.load()).toBeNull();
  });

  it('makes nothing when its owner went while the module loaded', async () => {
    const build = vi.fn((m: { make: () => Part }) => m.make());
    const p = new LazyPart(module(), build, (x) => x.destroy());
    const loading = p.load();
    p.destroy();
    expect(await loading).toBeNull();
    expect(build).not.toHaveBeenCalled();
  });

  it('reports a failed load and tries again on the next ask', async () => {
    const onError = vi.fn();
    let fail = true;
    const ref = lazyModule(async () => {
      if (fail) throw new Error('offline');
      return { make: () => part('a') };
    });
    const p = lazy(ref, onError);
    expect(await p.load()).toBeNull();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'offline' }));
    fail = false;
    expect((await p.load())?.name).toBe('a');
  });
});

describe('LazyPanel', () => {
  type Panel = { element: HTMLElement; calls: string[]; destroy: () => void };
  const panelModule = () => lazyModule(async () => ({ make: (): Panel => ({ element: { id: 'made' } as unknown as HTMLElement, calls: [], destroy: vi.fn() }) }));
  const make = (ref = panelModule(), placed: Panel[] = [], onError?: (e: Error) => void) =>
    new LazyPanel(ref, (m) => m.make(), (p) => placed.push(p), onError);

  it('holds a slot until the panel is made, and is not made by being looked at', () => {
    const lazy = make();
    expect(lazy.slot).toBeDefined();
    expect(lazy.current()).toBeNull();
  });

  it('runs what is asked of it in order once the panel is made, which is placed first', async () => {
    const placed: Panel[] = [];
    const lazy = make(panelModule(), placed);
    lazy.with((p) => p.calls.push('open'));
    lazy.with((p) => p.calls.push('form'));
    expect(lazy.current()).toBeNull();
    const panel = await lazy.ready();
    expect(panel?.calls).toEqual(['open', 'form']);
    expect(placed).toEqual([panel]);
    // Made: at once from now on.
    lazy.with((p) => p.calls.push('now'));
    expect(panel?.calls).toEqual(['open', 'form', 'now']);
  });

  it('is made at once where its code is in already', async () => {
    const ref = panelModule();
    await ref.load();
    const placed: Panel[] = [];
    const lazy = make(ref, placed);
    let ran = false;
    lazy.with(() => { ran = true; });
    expect(ran).toBe(true);
    expect(placed).toHaveLength(1);
  });

  it('drops what waited when its code failed, and tries again on the next ask', async () => {
    let fail = true;
    const ref = lazyModule(async () => {
      if (fail) throw new Error('offline');
      return { make: (): Panel => ({ element: {} as HTMLElement, calls: [], destroy: vi.fn() }) };
    });
    const errors: Error[] = [];
    const lazy = make(ref as ReturnType<typeof panelModule>, [], (e) => errors.push(e));
    const ran: string[] = [];
    lazy.with(() => ran.push('first'));
    expect(await lazy.ready()).toBeNull();
    expect(errors.map((e) => e.message)).toEqual(['offline']);
    fail = false;
    lazy.with(() => ran.push('second'));
    await lazy.ready();
    expect(ran).toEqual(['second']);
  });

  it('tells what waited that its code failed, so the caller can undo what it set going', async () => {
    const ref = lazyModule(async (): Promise<{ make: () => Panel }> => { throw new Error('offline'); });
    const lazy = make(ref as ReturnType<typeof panelModule>);
    const said: string[] = [];
    lazy.with(() => said.push('ran'), () => said.push('failed'));
    lazy.with(() => said.push('ran too'));
    await lazy.ready();
    expect(said).toEqual(['failed']);
  });

  it('runs nothing that waited once it is destroyed, and destroys a panel made', async () => {
    const lazy = make();
    const ran: string[] = [];
    lazy.with(() => ran.push('late'));
    lazy.destroy();
    expect(await lazy.ready()).toBeNull();
    expect(ran).toEqual([]);
    const made = make();
    const panel = await made.ready();
    made.destroy();
    expect(panel?.destroy).toHaveBeenCalledTimes(1);
    expect(made.current()).toBeNull();
  });
});
