// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DARK_THEME, LIGHT_THEME, LayerType, VN_COLORS, resolveChartTheme } from '@tradecanvas/commons';
import type { DataSeries, Theme, ViewportState } from '@tradecanvas/commons';
import { RenderEngine } from '../RenderEngine.js';
import type { RenderContext } from '../RenderEngine.js';
import { PriceAxis } from '../../axis/PriceAxis.js';
import { CurrentPriceLine } from '../../realtime/CurrentPriceLine.js';
import { SessionBreaks } from '../../ui/SessionBreaks.js';
import { AXIS_LABEL_HEIGHT } from '../../ui/axisValueLabels.js';

/** jsdom has no 2D context: a recorder that accepts any call or assignment. */
function fakeContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const store: Record<string | symbol, unknown> = { canvas };
  return new Proxy(store, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      if (prop === 'measureText') return () => ({ width: 10 });
      return () => {};
    },
    set: (target, prop, value) => {
      target[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

let frames: FrameRequestCallback[];
let container: HTMLDivElement;
let engine: RenderEngine;

const runFrame = () => {
  const pending = frames;
  frames = [];
  for (const cb of pending) cb(0);
};

function makeContext(): {
  ctx: RenderContext;
  scene: ReturnType<typeof vi.fn>;
  top: ReturnType<typeof vi.fn>;
} {
  const scene = vi.fn();
  const top = vi.fn();
  const viewport = {
    chartRect: { x: 0, y: 0, width: 300, height: 200 },
    priceRange: { min: 0, max: 100 },
  } as unknown as ViewportState;
  const ctx: RenderContext = {
    chartRenderer: { render: scene } as unknown as RenderContext['chartRenderer'],
    gridRenderer: null,
    priceAxis: null,
    timeAxis: null,
    crosshairHandler: {
      render: top,
      renderAxisLabels: () => {},
      getPosition: () => null,
    } as unknown as RenderContext['crosshairHandler'],
    indicatorEngine: null,
    drawingRenderer: null,
    tradingRenderer: null,
    currentPriceLine: null,
    chartLegend: null,
    volumeRenderer: null,
    volumeProfile: null,
    marketProfile: null,
    depthHeatmap: null,
    periodLevels: null,
    pivotMarkers: null,
    watermark: null,
    barCountdown: null,
    sessionBreaks: null,
    sessionShading: null,
    compareRenderer: null,
    alertManager: null,
    signalMarkerManager: null,
    measureOverlay: null,
    tradeZoneManager: null,
    panels: [],
    viewport,
    theme: { font: { family: 'sans-serif', sizeSmall: 10 } } as unknown as Theme,
    data: [],
  };
  return { ctx, scene, top };
}

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.push(cb);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return fakeContext(this) as never;
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  engine = new RenderEngine(container);
});

afterEach(() => {
  engine.destroy();
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** An indicator engine drawing `overlays` in the plot and `panes` (id → draw) in panes. */
function fakeIndicators(overlays: ((c: CanvasRenderingContext2D) => void)[], panes: Record<string, (c: CanvasRenderingContext2D) => void> = {}) {
  return {
    // The backgrounds' pass draws nothing here: these overlays have none.
    renderOverlayTables: () => undefined,
    renderPanelTables: () => undefined,
    overlayDraws: (_viewport: unknown, _left: unknown, layer?: string) => (layer === 'background' || layer === 'bars' ? [] : overlays),
    getLatestOverlayValues: () => [],
    getLatestValues: () => [],
    getPanelIndicators: () => Object.keys(panes).map((instanceId) => ({ instanceId, descriptor: { name: instanceId.toUpperCase() } })),
    isVisible: () => true,
    isShown: () => true,
    getLevels: () => [30, 70],
    getLevelLooks: () => undefined,
    peekOutput: () => null,
    renderPanel: (c: CanvasRenderingContext2D, id: string, _viewport: unknown, layer?: string) => (layer === 'background' ? undefined : panes[id]?.(c)),
  } as unknown as RenderContext['indicatorEngine'];
}

describe('RenderEngine — two canvases', () => {
  it('paints into a scene canvas and a top canvas', () => {
    const canvases = [...container.querySelectorAll('canvas')];
    expect(canvases.map((c) => c.style.zIndex)).toEqual(['0', '1']);
    const scene = engine.layerManager.getLayer(LayerType.Main)!.canvas;
    const top = engine.layerManager.getLayer(LayerType.Hover)!.canvas;
    expect(top).not.toBe(scene);
    for (const type of [LayerType.Background, LayerType.Panel, LayerType.Overlay, LayerType.UI]) {
      expect(engine.layerManager.getLayer(type)!.canvas).toBe(scene);
    }
  });

  // The heatmap's bid and ask cells are the candles' colours: a profile in the same two read as more of the book.
  it.each([
    ['in a neutral colour over the liquidity heatmap', true, true, true],
    ['in its own colours with no heatmap', false, true, false],
    ['in its own colours with the heatmap on but no book in it yet', true, false, false],
  ])('draws the volume profile %s', (_, heatmap, books, neutral) => {
    const { ctx } = makeContext();
    const profile = vi.fn();
    ctx.volumeProfile = { render: profile, isVisible: () => true } as unknown as RenderContext['volumeProfile'];
    ctx.depthHeatmap = { render: () => {}, isVisible: () => heatmap, hasData: () => books } as unknown as RenderContext['depthHeatmap'];
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(profile).toHaveBeenCalled();
    expect(profile.mock.calls.at(-1)![4]).toEqual({ neutral });
  });

  it('a hover repaints only the top canvas', () => {
    const { ctx, scene, top } = makeContext();
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(scene).toHaveBeenCalledTimes(1);
    expect(top).toHaveBeenCalledTimes(1);

    engine.requestRender(LayerType.Hover);
    runFrame();
    expect(scene).toHaveBeenCalledTimes(1);
    expect(top).toHaveBeenCalledTimes(2);
  });

  it('any other change repaints both canvases', () => {
    const { ctx, scene, top } = makeContext();
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();

    for (const type of [LayerType.Background, LayerType.Main, LayerType.Overlay, LayerType.UI]) {
      engine.requestRender(type);
      runFrame();
    }
    expect(scene).toHaveBeenCalledTimes(5);
    expect(top).toHaveBeenCalledTimes(5);
  });

  it('a hover leaves the scene canvas untouched', () => {
    const { ctx } = makeContext();
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    const sceneClear = vi.fn();
    engine.layerManager.getLayer(LayerType.Main)!.ctx.clearRect = sceneClear;
    engine.requestRender(LayerType.Hover);
    runFrame();
    expect(sceneClear).not.toHaveBeenCalled();
  });

  it('puts pointer-tied visuals and overlay/ui plugins on the top canvas', () => {
    const { ctx } = makeContext();
    const legend = vi.fn();
    const plugins: [CanvasRenderingContext2D, string][] = [];
    ctx.chartLegend = { render: legend } as unknown as RenderContext['chartLegend'];
    ctx.renderOverlayPlugins = (c, layer) => plugins.push([c, layer]);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    const sceneCtx = engine.layerManager.getLayer(LayerType.Main)!.ctx;
    const topCtx = engine.layerManager.getLayer(LayerType.Hover)!.ctx;
    const canvasOf = (c: CanvasRenderingContext2D) => (c === sceneCtx ? 'scene' : c === topCtx ? 'top' : '?');
    expect(canvasOf(legend.mock.calls[0][0])).toBe('top');
    expect(plugins.map(([c, layer]) => `${layer}:${canvasOf(c)}`)).toEqual(['main:scene', 'overlay:top', 'ui:top']);
  });

  it('draws the legend around the trading tags, so a tag under it stays whole', () => {
    const { ctx } = makeContext();
    const order: string[] = [];
    // Two tags that overlap, as one that did not fit lies under another: each is cut out on its own.
    const tags = [{ x: 120, y: 4, width: 80, height: 20 }, { x: 150, y: 10, width: 60, height: 20 }];
    ctx.tradingRenderer = { render: () => {}, renderAxisBadges: () => {}, axisBadgeLines: () => [], axisTagYs: () => [], tagRects: () => tags } as unknown as RenderContext['tradingRenderer'];
    ctx.chartLegend = { render: () => order.push('legend') } as unknown as RenderContext['chartLegend'];
    engine.setRenderContext(ctx);
    const top = engine.layerManager.getLayer(LayerType.Hover)!.ctx as unknown as Record<string, unknown>;
    top.save = () => order.push('save');
    top.restore = () => order.push('restore');
    top.rect = (...a: number[]) => order.push(`rect ${a.join(' ')}`);
    top.clip = (rule?: string) => order.push(`clip ${rule}`);
    engine.start();
    runFrame();
    const at = order.indexOf('legend');
    // The plot less one tag, then less the other: clips meet, so where the tags overlap stays out.
    expect(order.slice(at - 7, at + 2)).toEqual([
      'save',
      'rect 0 0 300 200', 'rect 120 4 80 20', 'clip evenodd',
      'rect 0 0 300 200', 'rect 150 10 60 20', 'clip evenodd',
      'legend', 'restore',
    ]);
  });

  it('skips painting while the plot has no size', () => {
    const { ctx, scene, top } = makeContext();
    ctx.viewport = { ...ctx.viewport, chartRect: { x: 0, y: 0, width: 0, height: 0 } };
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(scene).not.toHaveBeenCalled();
    expect(top).not.toHaveBeenCalled();
  });

  it('draws session break lines under the series, and no labels over the indicators', () => {
    const { ctx, scene } = makeContext();
    const order: string[] = [];
    scene.mockImplementation(() => order.push('series'));
    ctx.compareRenderer = { render: () => order.push('compare') } as unknown as RenderContext['compareRenderer'];
    ctx.indicatorEngine = fakeIndicators([() => order.push('overlay')]);
    ctx.sessionBreaks = {
      renderLines: () => order.push('lines'),
      isVisible: () => true,
    } as unknown as RenderContext['sessionBreaks'];
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(order).toEqual(['lines', 'series', 'compare', 'overlay']);
  });

  it('draws the backgrounds of indicators behind the series, and their lines over it', () => {
    const { ctx, scene } = makeContext();
    const order: string[] = [];
    scene.mockImplementation(() => order.push('series'));
    ctx.indicatorEngine = {
      ...fakeIndicators([() => order.push('overlay')]),
      renderOverlayTables: () => undefined,
      renderPanelTables: () => undefined,
      overlayDraws: (_viewport: unknown, _left: unknown, layer?: string) => [() => order.push(layer ?? 'front')],
    } as unknown as RenderContext['indicatorEngine'];
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    // Backgrounds behind the series, the bars painted right over it, every line after.
    expect(order).toEqual(['background', 'series', 'bars', 'front']);
  });

  describe('the last price’s line and tag', () => {
    const bars = [
      { time: 1, open: 10, high: 12, low: 9, close: 11, volume: 1 },
      { time: 2, open: 11, high: 11, low: 8, close: 9, volume: 1 },
    ];
    function told(renderer: Record<string, unknown> | null, data = bars): unknown[] {
      const { ctx } = makeContext();
      ctx.data = data;
      ctx.chartRenderer = renderer as unknown as RenderContext['chartRenderer'];
      const given: unknown[] = [];
      ctx.currentPriceLine = {
        renderLine: (...args: unknown[]) => given.push(args[4]),
        renderTag: (...args: unknown[]) => given.push(args[4]),
        isVisible: () => false,
        getPrice: () => null,
        getTag: () => null,
      } as unknown as RenderContext['currentPriceLine'];
      engine.setRenderContext(ctx);
      engine.start();
      runFrame();
      return given;
    }

    it('are told how the series draws its newest bar, whose colour they take', () => {
      const asked: unknown[] = [];
      const given = told({ render: () => undefined, rises: (data: unknown, index: number) => { asked.push([data, index]); return false; } });
      expect(given).toEqual([false, false]);
      expect(asked[0]).toEqual([bars, 1]);
    });

    it('are told nothing by a series with no bars in two colours (a line), by none shown, or with no bars yet', () => {
      expect(told({ render: () => undefined })).toEqual([undefined, undefined]);
      expect(told(null)).toEqual([undefined, undefined]);
      expect(told({ render: () => undefined, rises: () => true }, [])).toEqual([undefined, undefined]);
    });
  });

  it('draws the last price, bid, ask, high and low lines under the order and position labels, and their axis tags over them', () => {
    const { ctx } = makeContext();
    const order: string[] = [];
    ctx.tradingRenderer = {
      render: () => order.push('trading labels'),
      renderAxisBadges: () => order.push('trading badges'),
      axisTagYs: () => [],
      axisBadgeLines: () => [],
    } as unknown as RenderContext['tradingRenderer'];
    ctx.currentPriceLine = {
      renderLine: () => order.push('price line'),
      renderTag: () => order.push('price tag'),
      isVisible: () => false,
      getPrice: () => null,
      getTag: () => null,
    } as unknown as RenderContext['currentPriceLine'];
    ctx.priceLines = {
      render: () => order.push('quote lines'),
      renderAxisTags: () => order.push('quote tags'),
      levels: () => [],
    } as unknown as RenderContext['priceLines'];
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(order).toEqual(['quote lines', 'price line', 'trading labels', 'trading badges', 'quote tags', 'price tag']);
  });

  it('draws the breaks of intraday bars as lines, with no dates on either canvas', () => {
    const { ctx } = makeContext();
    // 1h bars from Sat Oct 10 2026 UTC, a pixel each: Mondays Oct 12 and 19 on screen.
    const start = Date.UTC(2026, 9, 10);
    const data: DataSeries = Array.from({ length: 240 }, (_, i) => ({
      time: start + i * 3_600_000, open: 1, high: 1, low: 1, close: 1, volume: 1,
    }));
    const breaks = new SessionBreaks();
    breaks.setVisible(true);
    breaks.setTimezone(0);
    ctx.data = data;
    ctx.viewport = {
      ...ctx.viewport,
      visibleRange: { from: 0, to: data.length - 1 },
      barWidth: 0.5,
      barSpacing: 0.5,
      offset: 0,
    };
    ctx.sessionBreaks = breaks;
    engine.setRenderContext(ctx);
    const sceneCtx = engine.layerManager.getLayer(LayerType.Main)!.ctx;
    const topCtx = engine.layerManager.getLayer(LayerType.Hover)!.ctx;
    const lines = vi.fn();
    const sceneText = vi.fn();
    const topText = vi.fn();
    sceneCtx.moveTo = lines;
    sceneCtx.fillText = sceneText;
    topCtx.fillText = topText;
    engine.start();
    runFrame();
    expect(lines).toHaveBeenCalled();
    expect(sceneText).not.toHaveBeenCalled();
    expect(topText).not.toHaveBeenCalled();
  });

  it('several requests in one frame paint each canvas once', () => {
    const { ctx, scene, top } = makeContext();
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();

    engine.requestRender(LayerType.Overlay);
    engine.requestRender(LayerType.UI);
    engine.requestRender(LayerType.Hover);
    runFrame();
    expect(scene).toHaveBeenCalledTimes(2);
    expect(top).toHaveBeenCalledTimes(2);
  });
});

describe('RenderEngine — a GPU layer under the scene', () => {
  /**
   * A recorder whose steps run on a context of its own; step `i` (counted
   * over the frame) is kept when `keep(i)`.
   */
  function fakeRecorder(keep: (i: number) => boolean = () => true) {
    const canvas = document.createElement('canvas');
    const recording = fakeContext(canvas);
    let i = 0;
    const regions: { clip: { x: number; y: number; width: number; height: number }; options?: { text?: boolean }; drawText: ReturnType<typeof vi.fn> }[] = [];
    const recorder = {
      region: (clip: { x: number; y: number; width: number; height: number }, options?: { text?: boolean }) => {
        const drawText = vi.fn();
        regions.push({ clip, options, drawText });
        return {
          step: (draw: (c: CanvasRenderingContext2D) => void) => {
            if (!keep(i++)) return false;
            draw(recording);
            return true;
          },
          drawText,
        };
      },
    };
    return { recorder, recording, regions };
  }

  function fakeGpu(drawn: Record<string, boolean> = { series: true, volume: true, background: true, recorded: true, under: true }, rec = fakeRecorder()) {
    const canvas = document.createElement('canvas');
    let lostCallback: (() => void) | null = null;
    let restoredCallback: (() => void) | null = null;
    const gpu = {
      canvas,
      label: 'test GPU',
      render: vi.fn(() => drawn as { series: boolean; volume: boolean; background: boolean; recorded?: boolean }),
      recorder: vi.fn(() => rec.recorder),
      onLost: (cb: () => void) => { lostCallback = cb; },
      onRestored: (cb: () => void) => { restoredCallback = cb; },
      destroy: vi.fn(() => canvas.remove()),
    };
    return { gpu, lose: () => lostCallback?.(), restore: () => restoredCallback?.(), rec };
  }

  /** The plot drawn by steps that say on which context they ran. */
  function stepContext() {
    const { ctx } = makeContext();
    const calls: [string, CanvasRenderingContext2D][] = [];
    const step = (name: string) => (c: CanvasRenderingContext2D) => { calls.push([name, c]); };
    ctx.chartRenderer = { render: (c: CanvasRenderingContext2D) => step('series')(c) } as unknown as RenderContext['chartRenderer'];
    ctx.compareRenderer = { render: (c: CanvasRenderingContext2D) => step('compare')(c) } as unknown as RenderContext['compareRenderer'];
    ctx.indicatorEngine = fakeIndicators([step('ema'), step('bands')], { rsi: step('rsi') });
    return { ctx, calls };
  }

  const sceneCtx = () => engine.layerManager.getLayer(LayerType.Main)!.ctx;

  it('records a series of another kind, compare and overlays for the GPU, in order', () => {
    const { ctx, calls } = stepContext();
    const { gpu, rec } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(calls.map(([name, c]) => [name, c === rec.recording])).toEqual([['series', true], ['compare', true], ['ema', true], ['bands', true]]);
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ candles: false, recorded: rec.recorder }));
    // Their text goes on the scene, in the plot.
    expect(rec.regions[0].clip).toEqual(ctx.viewport.chartRect);
    expect(rec.regions[0].drawText.mock.calls[0][0]).toBe(sceneCtx());
  });

  it('draws with Canvas 2D from the first step the GPU cannot take, keeping the order', () => {
    const { ctx, calls } = stepContext();
    const { gpu, rec } = fakeGpu(undefined, fakeRecorder((i) => i !== 1));
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    const plot = calls.filter(([name]) => name !== 'rsi');
    expect(plot.map(([name, c]) => [name, c === rec.recording ? 'gpu' : c === sceneCtx() ? 'scene' : '?'])).toEqual([
      ['series', 'gpu'],
      ['compare', 'scene'],
      ['ema', 'scene'],
      ['bands', 'scene'],
    ]);
  });

  it('draws every step with Canvas 2D when the GPU did not draw what was recorded', () => {
    const { ctx, calls } = stepContext();
    ctx.panels = [{ instanceId: 'rsi', rect: { x: 0, y: 200, width: 300, height: 100 }, viewport: ctx.viewport }];
    const { gpu, rec } = fakeGpu({ series: false, volume: false, background: true, recorded: false });
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    const onScene = calls.filter(([, c]) => c === sceneCtx()).map(([name]) => name);
    expect(onScene).toEqual(['series', 'compare', 'ema', 'bands', 'rsi']);
    expect(rec.regions.every((r) => r.drawText.mock.calls.length === 0)).toBe(true);
  });

  it('draws every step with Canvas 2D for a GPU renderer that records nothing', () => {
    const { ctx, calls } = stepContext();
    const { gpu } = fakeGpu();
    const bare = { ...gpu, recorder: undefined };
    engine.attachGpu(bare);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(calls.filter(([, c]) => c === sceneCtx()).map(([name]) => name)).toEqual(['series', 'compare', 'ema', 'bands']);
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ recorded: null }));
  });

  it('draws a pane’s levels in their looks: plain first, faint and dashed, then each look whole', () => {
    const { ctx } = makeContext();
    ctx.indicatorEngine = {
      ...fakeIndicators([], { rsi: () => {} }),
      getLevels: () => [30, 50, 70],
      getLevelLooks: () => [{ price: 70, color: '#ef4444', lineStyle: 'solid' }, { price: 30, color: '#22c55e' }],
    } as unknown as RenderContext['indicatorEngine'];
    ctx.panels = [{ instanceId: 'rsi', rect: { x: 0, y: 200, width: 300, height: 100 }, viewport: ctx.viewport }];
    engine.setRenderContext(ctx);
    const scene = engine.layerManager.getLayer(LayerType.Main)!.ctx;
    const strokes: [unknown, number, number[]][] = [];
    const dash = scene.setLineDash.bind(scene);
    scene.setLineDash = (d: number[]) => {
      strokes.push([scene.strokeStyle, scene.globalAlpha, [...d]]);
      dash(d);
    };
    engine.start();
    runFrame();
    expect(strokes.filter(([, , d]) => d.length === 0 || d.join() === '4,4').slice(-3)).toEqual([
      [ctx.theme.axisLabel, 0.45, [4, 4]],
      ['#22c55e', 1, [4, 4]],
      ['#ef4444', 1, []],
    ]);
  });

  it('draws a level as wide as its look says, a pixel for the others', () => {
    const { ctx } = makeContext();
    ctx.indicatorEngine = {
      ...fakeIndicators([], { rsi: () => {} }),
      getLevels: () => [30, 70],
      getLevelLooks: () => [{ price: 70, color: '#ef4444', lineStyle: 'solid', width: 3 }],
    } as unknown as RenderContext['indicatorEngine'];
    ctx.panels = [{ instanceId: 'rsi', rect: { x: 0, y: 200, width: 300, height: 100 }, viewport: ctx.viewport }];
    engine.setRenderContext(ctx);
    const scene = engine.layerManager.getLayer(LayerType.Main)!.ctx;
    const widths: [unknown, number][] = [];
    const stroke = scene.stroke.bind(scene);
    // Read as the path is stroked: what adds a line to it may set the pen's width again.
    scene.stroke = ((...args: []) => {
      widths.push([scene.strokeStyle, scene.lineWidth]);
      stroke(...args);
    }) as typeof scene.stroke;
    engine.start();
    runFrame();
    expect(widths).toContainEqual([ctx.theme.axisLabel, 1]);
    expect(widths).toContainEqual(['#ef4444', 3]);
  });

  it('draws no levels in the pane of an indicator not shown on this interval', () => {
    const { ctx } = makeContext();
    const getLevels = vi.fn(() => [30, 70]);
    ctx.indicatorEngine = { ...fakeIndicators([], { rsi: () => {} }), isShown: () => false, getLevels } as unknown as RenderContext['indicatorEngine'];
    ctx.panels = [{ instanceId: 'rsi', rect: { x: 0, y: 200, width: 300, height: 100 }, viewport: ctx.viewport }];
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(getLevels).not.toHaveBeenCalled();
  });

  it('records a pane: its background, levels and indicator; the header stays on the scene', () => {
    const { ctx, calls } = stepContext();
    ctx.panels = [{ instanceId: 'rsi', rect: { x: 0, y: 200, width: 300, height: 100 }, viewport: { ...ctx.viewport, chartRect: { x: 0, y: 220, width: 300, height: 80 } } }];
    const { gpu, rec } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    const fillRect = vi.fn();
    const fillText = vi.fn();
    sceneCtx().fillRect = fillRect;
    sceneCtx().fillText = fillText;
    runFrame();
    expect(calls.find(([name]) => name === 'rsi')?.[1]).toBe(rec.recording);
    // The pane's background and its inner part are regions of their own.
    expect(rec.regions.map((r) => r.clip)).toEqual([
      ctx.viewport.chartRect,
      { x: 0, y: 200, width: 300, height: 100 },
      { x: 0, y: 220, width: 300, height: 80 },
    ]);
    // On the scene: the divider and the title, not the background.
    expect(fillRect.mock.calls).toContainEqual([0, 200, 300, 3]);
    expect(fillRect.mock.calls).not.toContainEqual([0, 200, 300, 100]);
    expect(fillText).toHaveBeenCalledWith('RSI', 6, 206);
    expect(rec.regions[2].drawText.mock.calls[0][0]).toBe(sceneCtx());
  });

  async function candleContext() {
    const { CandlestickRenderer } = await import('../../charts/CandlestickRenderer.js');
    const { ctx } = makeContext();
    const candles = new CandlestickRenderer();
    const series = vi.spyOn(candles, 'render').mockImplementation(() => {});
    const grid = vi.fn();
    const volume = vi.fn();
    ctx.chartRenderer = candles;
    ctx.gridRenderer = { render: grid, isVisible: () => true } as unknown as RenderContext['gridRenderer'];
    ctx.volumeRenderer = { render: volume, isVisible: () => true, getHeightRatio: () => 0.15 } as unknown as RenderContext['volumeRenderer'];
    return { ctx, series, grid, volume };
  }

  /** Each canvas by role, bottom to top: by z-index, then document order. */
  const stack = (gpu?: { canvas: HTMLCanvasElement }) => {
    const scene = engine.layerManager.getLayer(LayerType.Main)!.canvas;
    const top = engine.layerManager.getLayer(LayerType.Hover)!.canvas;
    const nameOf = (c: HTMLCanvasElement) => (c === scene ? 'scene' : c === top ? 'top' : c === gpu?.canvas ? 'gpu' : 'back');
    return [...container.querySelectorAll('canvas')]
      .map((c, i) => ({ c, z: Number(c.style.zIndex), i }))
      .sort((a, b) => a.z - b.z || a.i - b.i)
      .map(({ c }) => nameOf(c));
  };
  /** Whether `c` is the 2D canvas under the GPU's. */
  const isBack = (c: CanvasRenderingContext2D, gpu: { canvas: HTMLCanvasElement }) =>
    c.canvas !== gpu.canvas && c.canvas !== engine.layerManager.getLayer(LayerType.Main)!.canvas && c.canvas !== engine.layerManager.getLayer(LayerType.Hover)!.canvas;

  it('stacks the GPU canvas under the scene and the top, leaving their z-index as it was', () => {
    const { gpu } = fakeGpu();
    engine.attachGpu(gpu);
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
    // Page elements stacked over the chart stay over it.
    expect(engine.layerManager.getLayer(LayerType.Main)!.canvas.style.zIndex).toBe('0');
    expect(engine.layerManager.getLayer(LayerType.Hover)!.canvas.style.zIndex).toBe('1');
  });

  it('tells the GPU when a bar of the same series was replaced (its revision)', async () => {
    const { ctx } = await candleContext();
    const { gpu } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext({ ...ctx, seriesRevision: 7 });
    engine.start();
    runFrame();
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ seriesRevision: 7 }));
  });

  it('gives the grid every mark of the time axis, and the axis’s starts of periods where the look rules those', async () => {
    const { MARK_WEIGHT } = await import('../../axis/timeMarks.js');
    const { DARK_THEME, resolveChartTheme } = await import('@tradecanvas/commons');
    const marks = [
      { index: 3, time: 0, weight: MARK_WEIGHT.day },
      { index: 9, time: 0, weight: MARK_WEIGHT.dayOfFive },
      { index: 20, time: 0, weight: MARK_WEIGHT.month },
      { index: 41, time: 0, weight: MARK_WEIGHT.year },
    ];
    const slotsDrawn = (theme: RenderContext['theme']): unknown => {
      const { ctx } = makeContext();
      const grid = vi.fn();
      ctx.gridRenderer = { render: grid, isVisible: () => true } as unknown as RenderContext['gridRenderer'];
      ctx.timeAxis = { marks: () => marks.map((mark) => ({ ...mark })), periodMarks: () => [marks[2], marks[3]], render: () => {}, labelColumns: () => [] } as unknown as RenderContext['timeAxis'];
      engine.setRenderContext({ ...ctx, theme });
      engine.renderNow();
      return (grid.mock.calls[0][3] as { slots?: number[] }).slots;
    };
    expect(slotsDrawn(resolveChartTheme(DARK_THEME, 'candlestick', {}))).toEqual([3, 9, 20, 41]);
    expect(slotsDrawn(resolveChartTheme(DARK_THEME, 'candlestick', { 'grid.vertical.periodsOnly': true }))).toEqual([20, 41]);
  });

  it('leaves candles, volume and the grid to the GPU', async () => {
    const { ctx, series, grid, volume } = await candleContext();
    const { gpu } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ candles: true, volume: { heightRatio: 0.15 }, background: expect.objectContaining({ grid: true, rects: [] }) }));
    expect(series).not.toHaveBeenCalled();
    expect(volume).not.toHaveBeenCalled();
    expect(grid).not.toHaveBeenCalled();
    // Nothing else under the bars: no canvas for it.
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
  });

  it('gives session shading and break lines to the GPU, and draws no break labels over the bars', async () => {
    const { ctx } = await candleContext();
    const shade = { x: 0, y: 0, width: 50, height: 200, color: 'rgba(0,0,0,0.28)', alpha: 1 };
    const dash = { x: 99.5, y: 0, width: 1, height: 6, color: '#333', alpha: 0.22 };
    const lines = vi.fn();
    const labels = vi.fn();
    ctx.sessionShading = { render: vi.fn(), rects: () => [shade], isVisible: () => true } as unknown as RenderContext['sessionShading'];
    ctx.sessionBreaks = { renderLines: lines, renderLabels: labels, lineRects: () => [dash], isVisible: () => true } as unknown as RenderContext['sessionBreaks'];
    const { gpu } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ background: expect.objectContaining({ grid: true, rects: [shade, dash] }) }));
    expect(lines).not.toHaveBeenCalled();
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
    expect(labels).not.toHaveBeenCalled();
  });

  it('draws the background under the GPU canvas when there is more than the grid', async () => {
    const { ctx, grid } = await candleContext();
    const watermark = vi.fn();
    ctx.watermark = { render: watermark, isVisible: () => true } as unknown as RenderContext['watermark'];
    const { gpu } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ background: null }));
    expect(stack(gpu)).toEqual(['back', 'gpu', 'scene', 'top']);
    // The grid goes under the watermark, on the canvas under the GPU's.
    expect(grid).toHaveBeenCalledTimes(1);
    expect(isBack(grid.mock.calls[0][0] as CanvasRenderingContext2D, gpu)).toBe(true);
    expect(isBack(watermark.mock.calls[0][0] as CanvasRenderingContext2D, gpu)).toBe(true);
  });

  it('drops the background canvas once nothing needs it', async () => {
    const { ctx } = await candleContext();
    let watermark = true;
    ctx.watermark = { render: vi.fn(), isVisible: () => watermark } as unknown as RenderContext['watermark'];
    const { gpu } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(stack(gpu)).toEqual(['back', 'gpu', 'scene', 'top']);
    watermark = false;
    engine.requestRender();
    runFrame();
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
  });

  it('draws the grid with Canvas 2D when the GPU does not', async () => {
    const { ctx, grid } = await candleContext();
    const { gpu } = fakeGpu({ series: true, volume: true, background: false });
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(grid).toHaveBeenCalledTimes(1);
    expect(isBack(grid.mock.calls[0][0] as CanvasRenderingContext2D, gpu)).toBe(true);
  });

  it('records a depth heatmap under the bars, with no background canvas', async () => {
    const { ctx } = await candleContext();
    const heat = vi.fn();
    ctx.depthHeatmap = { render: heat, isVisible: () => true } as unknown as RenderContext['depthHeatmap'];
    const { gpu, rec } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(heat.mock.calls[0][0]).toBe(rec.recording);
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ under: rec.recorder, background: expect.objectContaining({ grid: true, rects: [] }) }));
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
    // Clipped to the plot, as on the background canvas, and with no text:
    // nothing could put it between the GPU's background and its bars.
    expect(rec.regions[0].clip).toEqual(ctx.viewport.chartRect);
    expect(rec.regions[0].options).toEqual({ text: false });
  });

  it('puts a market profile that writes text on the background canvas, with all under the bars, unrecorded', async () => {
    const { ctx, volume } = await candleContext();
    const profile = vi.fn();
    const drawsText = vi.fn(() => true);
    ctx.marketProfile = { render: profile, isVisible: () => true, drawsText } as unknown as RenderContext['marketProfile'];
    const { gpu, rec } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(rec.regions.some((r) => r.options?.text === false)).toBe(false);
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ under: null, background: null, volume: null }));
    expect(stack(gpu)).toEqual(['back', 'gpu', 'scene', 'top']);
    const last = <T extends { mock: { calls: unknown[][] } }>(f: T) => f.mock.calls.at(-1)![0] as CanvasRenderingContext2D;
    expect(isBack(last(volume), gpu)).toBe(true);
    expect(isBack(last(profile), gpu)).toBe(true);
    // Without text it goes to the GPU.
    drawsText.mockReturnValue(false);
    engine.requestRender(LayerType.Main);
    runFrame();
    expect(rec.regions.some((r) => r.options?.text === false)).toBe(true);
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
  });

  it('puts only what goes under the bars on the background canvas when the GPU drew the background but not them', async () => {
    const { ctx, grid } = await candleContext();
    const heat = vi.fn();
    ctx.depthHeatmap = { render: heat, isVisible: () => true } as unknown as RenderContext['depthHeatmap'];
    const { gpu } = fakeGpu({ series: true, volume: true, background: true, recorded: true, under: false });
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(stack(gpu)).toEqual(['back', 'gpu', 'scene', 'top']);
    expect(isBack(heat.mock.calls.at(-1)![0] as CanvasRenderingContext2D, gpu)).toBe(true);
    // The grid once, by the GPU.
    expect(grid.mock.calls.some(([c]) => isBack(c as CanvasRenderingContext2D, gpu))).toBe(false);
  });

  it('records the backgrounds of indicators under the bars, behind a depth heatmap', async () => {
    const { ctx } = await candleContext();
    const order: [string, unknown][] = [];
    ctx.depthHeatmap = { render: (c: unknown) => order.push(['heatmap', c]), isVisible: () => true } as unknown as RenderContext['depthHeatmap'];
    ctx.indicatorEngine = {
      ...fakeIndicators([(c) => order.push(['overlay', c])]),
      renderOverlayTables: () => undefined,
      renderPanelTables: () => undefined,
      overlayDraws: (_viewport: unknown, _left: unknown, layer?: string) =>
        [(c: unknown) => order.push([layer === 'background' ? 'background' : 'overlay', c])],
    } as unknown as RenderContext['indicatorEngine'];
    const { gpu, rec } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    const under = order.filter(([, c]) => c === rec.recording).map(([name]) => name);
    expect(under.slice(0, 2)).toEqual(['background', 'heatmap']);
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ under: rec.recorder }));
  });

  it('records volume under a volume profile, in the order Canvas 2D draws them', async () => {
    const { ctx, volume } = await candleContext();
    const order: string[] = [];
    volume.mockImplementation(() => order.push('volume'));
    ctx.volumeProfile = { render: () => order.push('profile'), isVisible: () => true } as unknown as RenderContext['volumeProfile'];
    const { gpu, rec } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    // The GPU's own volume would go over the profile: none, it's recorded.
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ volume: null }));
    expect(order).toEqual(['volume', 'profile']);
    expect(volume.mock.calls[0][0]).toBe(rec.recording);
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
  });

  it('draws what goes under the bars on the background canvas when the GPU cannot take all of it', async () => {
    const { ctx, volume } = await candleContext();
    const heat = vi.fn();
    const profile = vi.fn();
    ctx.depthHeatmap = { render: heat, isVisible: () => true, hasData: () => true } as unknown as RenderContext['depthHeatmap'];
    ctx.volumeProfile = { render: profile, isVisible: () => true } as unknown as RenderContext['volumeProfile'];
    // The second of the steps under the bars (volume) can't be recorded.
    const { gpu } = fakeGpu(undefined, fakeRecorder((i) => i !== 1));
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ under: null, background: null }));
    expect(stack(gpu)).toEqual(['back', 'gpu', 'scene', 'top']);
    const last = <T extends { mock: { calls: unknown[][] } }>(f: T) => f.mock.calls.at(-1)![0] as CanvasRenderingContext2D;
    expect(isBack(last(heat), gpu)).toBe(true);
    expect(isBack(last(volume), gpu)).toBe(true);
    expect(isBack(last(profile), gpu)).toBe(true);
  });

  it('asks for no grid when it is hidden', async () => {
    const { ctx } = await candleContext();
    ctx.gridRenderer = { render: vi.fn(), isVisible: () => false } as unknown as RenderContext['gridRenderer'];
    const { gpu } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ background: { grid: false, rects: [] } }));
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
  });

  it('draws with Canvas 2D what the GPU leaves', async () => {
    const { ctx, series } = await candleContext();
    const { gpu } = fakeGpu({ series: false, volume: true, background: true });
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(series).toHaveBeenCalledTimes(1);
  });

  it('asks the GPU for no candles when the series is drawn some other way', () => {
    const { ctx } = makeContext();
    const { gpu } = fakeGpu({ series: false, volume: false, background: true });
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    expect(gpu.render).toHaveBeenCalledWith(expect.objectContaining({ candles: false, volume: null }));
  });

  it('goes back to Canvas 2D when the GPU context is lost', async () => {
    const { ctx, series } = await candleContext();
    const { gpu, lose } = fakeGpu();
    const lost = vi.fn();
    engine.onGpuLost = lost;
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    lose();
    expect(lost).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll('canvas')).toHaveLength(2);
    runFrame();
    expect(series).toHaveBeenCalledTimes(1);
  });

  it('draws with the GPU again once its context comes back', async () => {
    const { ctx, series } = await candleContext();
    const { gpu, lose, restore } = fakeGpu();
    const restored = vi.fn();
    engine.onGpuRestored = restored;
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    lose();
    // Kept, waiting for its context.
    expect(gpu.destroy).not.toHaveBeenCalled();
    expect(engine.getGpu()).toBeNull();
    runFrame();
    expect(series).toHaveBeenCalledTimes(1);
    restore();
    expect(restored).toHaveBeenCalledTimes(1);
    expect(engine.getGpu()).toBe(gpu);
    expect(stack(gpu)).toEqual(['gpu', 'scene', 'top']);
    gpu.render.mockClear();
    runFrame();
    expect(gpu.render).toHaveBeenCalledTimes(1);
    expect(series).toHaveBeenCalledTimes(1);
  });

  it('lets go of a GPU waiting for its context when it is detached or replaced', async () => {
    const { ctx } = await candleContext();
    const first = fakeGpu();
    const restored = vi.fn();
    engine.onGpuRestored = restored;
    engine.attachGpu(first.gpu);
    engine.setRenderContext(ctx);
    engine.start();
    first.lose();
    engine.detachGpu();
    expect(first.gpu.destroy).toHaveBeenCalledTimes(1);
    first.restore();
    expect(restored).not.toHaveBeenCalled();
    expect(engine.getGpu()).toBeNull();

    const second = fakeGpu();
    const third = fakeGpu();
    engine.attachGpu(second.gpu);
    second.lose();
    engine.attachGpu(third.gpu);
    expect(second.gpu.destroy).toHaveBeenCalledTimes(1);
    second.restore();
    expect(engine.getGpu()).toBe(third.gpu);
  });

  it('detaches, leaving the two canvases', async () => {
    const { ctx } = await candleContext();
    ctx.watermark = { render: vi.fn(), isVisible: () => true } as unknown as RenderContext['watermark'];
    const { gpu } = fakeGpu();
    engine.attachGpu(gpu);
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    engine.detachGpu();
    expect(gpu.destroy).toHaveBeenCalled();
    expect(stack(gpu)).toEqual(['scene', 'top']);
  });
});

describe('RenderEngine — the day’s price limits', () => {
  /** The texts the scene canvas got in one frame, with the limits drawn on a 98,000 to 100,000 view. */
  function limitTexts(patch: Partial<RenderContext>, viewport: Partial<ViewportState> = {}): string[] {
    const { ctx } = makeContext();
    Object.assign(ctx, patch);
    ctx.viewport = { ...ctx.viewport, priceRange: { min: 98_000, max: 100_000 }, ...viewport };
    engine.setRenderContext(ctx);
    engine.start();
    engine.requestRender(LayerType.Main);
    const fillText = vi.fn();
    engine.layerManager.getLayer(LayerType.Main)!.ctx.fillText = fillText;
    runFrame();
    return fillText.mock.calls.map((call) => String(call[0]));
  }
  const limits = { ceiling: 99_800, floor: 98_100, reference: 98_937 };

  it('writes them in the market’s decimals and the number locale, on the line and on the axis', () => {
    const texts = limitTexts({ priceLimits: limits }, { pricePrecision: 1, numberLocale: 'de-DE' });
    expect(texts).toContain('REF 98.937,0');
    expect(texts).toContain('CE 99.800,0');
    expect(texts).toContain('FL 98.100,0');
    expect(texts).toContain('98.937,0');
  });

  it('writes them as the chart writes a price', () => {
    const texts = limitTexts({ priceLimits: limits, formatPrice: (p) => `$${Math.round(p)}` });
    expect(texts).toContain('REF $98937');
    expect(texts).toContain('$98937');
  });

  it('hides the scale’s label under a limit’s tag on the axis, as the last price’s does', () => {
    const axis = new PriceAxis();
    const onTick = { ceiling: 105_000, floor: 90_000, reference: 99_000 };
    expect(limitTexts({ priceAxis: axis })).toContain('99,000');
    const texts = limitTexts({ priceAxis: axis, priceLimits: onTick });
    expect(texts).toContain('REF 99,000.00');
    expect(texts).not.toContain('99,000');
    expect(texts).toContain('99,500');
  });
});

describe('RenderEngine — the price limits’ colours', () => {
  /** WCAG relative luminance of a #rrggbb or rgb() colour. */
  function luminance(color: string): number {
    const hex = /^#([0-9a-f]{6})$/i.exec(color);
    const rgb = hex ? [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) : color.match(/\d+/g)!.slice(0, 3).map(Number);
    const [r, g, b] = rgb.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  /** Each text the scene canvas wrote with the limits drawn, and the fill it was written in. */
  function limitInks(theme: Theme, colors?: { ceiling: string; floor: string; reference: string }): { text: string; fill: string }[] {
    const { ctx } = makeContext();
    ctx.theme = theme;
    ctx.priceLimits = { ceiling: 99_800, floor: 98_100, reference: 98_937, colors };
    ctx.viewport = { ...ctx.viewport, priceRange: { min: 98_000, max: 100_000 } };
    engine.setRenderContext(ctx);
    engine.start();
    engine.requestRender(LayerType.Main);
    const layer = engine.layerManager.getLayer(LayerType.Main)!.ctx;
    const inks: { text: string; fill: string }[] = [];
    layer.fillText = (text: string) => { inks.push({ text, fill: String(layer.fillStyle) }); };
    runFrame();
    return inks;
  }
  const label = (inks: { text: string; fill: string }[], name: string) => inks.find((i) => i.text.startsWith(`${name} `))!.fill;

  it('writes the names in colours that read at 4.5:1 on the light theme, the market’s or the theme’s own', () => {
    for (const colors of [VN_COLORS, undefined]) {
      const inks = limitInks(LIGHT_THEME, colors);
      for (const name of ['CE', 'FL', 'REF']) {
        expect(contrast(label(inks, name), LIGHT_THEME.background), `${name} ${colors ? 'market' : 'theme'}`).toBeGreaterThanOrEqual(4.5);
      }
      // The price on each axis tag reads on the tag, too.
      for (const ink of inks.filter((i) => !/^[A-Z]/.test(i.text))) expect(ink.fill).toBe(LIGHT_THEME.background);
    }
  });

  /** Each limit's axis tag as drawn: what it was filled with, the ink and the font of its figure. */
  function limitTags(theme: Theme, colors?: { ceiling: string; floor: string; reference: string }): { text: string; fill: string; ink: string; font: string }[] {
    const { ctx } = makeContext();
    ctx.theme = theme;
    ctx.priceLimits = { ceiling: 99_800, floor: 98_100, reference: 98_937, colors };
    ctx.viewport = { ...ctx.viewport, priceRange: { min: 98_000, max: 100_000 } };
    engine.setRenderContext(ctx);
    engine.start();
    engine.requestRender(LayerType.Main);
    const layer = engine.layerManager.getLayer(LayerType.Main)!.ctx;
    const tags: { text: string; fill: string; ink: string; font: string }[] = [];
    let filled = '';
    layer.fillRect = () => { filled = String(layer.fillStyle); };
    layer.fill = () => { filled = String(layer.fillStyle); };
    layer.fillText = (text: string) => { if (!/^[A-Z]/.test(text)) tags.push({ text, fill: filled, ink: String(layer.fillStyle), font: layer.font }); };
    runFrame();
    return tags.filter((tag) => /^9[89],/.test(tag.text) && /937|800|100/.test(tag.text));
  }

  it('fills a limit’s tag a shade deeper where no ink reads on the colour a host gave, as every filled tag on the axis is', () => {
    // Colours of a middle lightness: white is about 4:1 on each, dark ink no better.
    const host = { ceiling: '#d93f45', floor: '#0b8f6f', reference: '#d93f45' };
    for (const theme of [LIGHT_THEME, DARK_THEME]) {
      const tags = limitTags(theme, host);
      expect(tags).toHaveLength(3);
      for (const tag of tags) expect(contrast(tag.ink, tag.fill), `${theme.name} ${tag.text}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('writes a limit’s figure in the theme’s small size, as the tags beside it are', async () => {
    const { GRAPHITE_DARK_THEME } = await import('@tradecanvas/commons');
    for (const theme of [DARK_THEME, GRAPHITE_DARK_THEME]) {
      const tags = limitTags(theme);
      expect(tags).toHaveLength(3);
      for (const tag of tags) expect(tag.font, theme.name).toContain(`${theme.font.sizeSmall}px`);
    }
  });

  /**
   * The figures written on the price axis (not the names on the lines) with the last price at `last`, each
   * one's font, and whether the last price's own tag wrote it (`lastPrice`): its font is a limit's too.
   */
  function axisFigures(last: number, overrides: Record<string, unknown>): { text: string; font: string; lastPrice: boolean }[] {
    const { ctx } = makeContext();
    ctx.theme = resolveChartTheme(DARK_THEME, 'candlestick', overrides as never) as Theme;
    ctx.priceLimits = { ceiling: 99_800, floor: 98_100, reference: 98_937 };
    // Room over the ceiling and under the floor: a tag by the plot's edge is pushed off it, limit or not.
    ctx.viewport = { ...ctx.viewport, priceRange: { min: 96_000, max: 102_000 } };
    const line = new CurrentPriceLine();
    line.setPrice(last, 98_937);
    let writing = false;
    const renderTag = line.renderTag.bind(line);
    line.renderTag = (...args: Parameters<CurrentPriceLine['renderTag']>) => {
      writing = true;
      try { return renderTag(...args); } finally { writing = false; }
    };
    ctx.currentPriceLine = line;
    engine.setRenderContext(ctx);
    engine.start();
    engine.requestRender(LayerType.Main);
    const layer = engine.layerManager.getLayer(LayerType.Main)!.ctx;
    const figures: { text: string; font: string; lastPrice: boolean }[] = [];
    layer.fillText = (text: string) => { if (!/^[A-Z]/.test(text)) figures.push({ text, font: layer.font, lastPrice: writing }); };
    runFrame();
    return figures;
  }

  it('writes a limit’s price once where the last price sits on it in the limit’s colour: the limit’s own tag gives way', () => {
    const count = (figures: { text: string }[], text: string) => figures.filter((f) => f.text === text).length;
    for (const [last, text] of [[99_800, '99,800.00'], [98_100, '98,100.00'], [98_937, '98,937.00']] as const) {
      // The key off: the limit's tag and the last price's, each with the figure.
      expect(count(axisFigures(last, {}), text), `${text} off`).toBe(2);
      const on = axisFigures(last, { 'lastPrice.limitColors': true });
      expect(count(on, text), `${text} on`).toBe(1);
      // The one left is the last price's own tag, plain as every figure on the axis is.
      const left = on.find((f) => f.text === text)!;
      expect(left.lastPrice, text).toBe(true);
      expect(left.font, text).not.toMatch(/bold|\d00 /);
      // The other two limits keep their tags.
      for (const other of ['99,800.00', '98,100.00', '98,937.00']) if (other !== text) expect(count(on, other), `${other} beside ${text}`).toBe(1);
    }
  });

  it('keeps a limit’s tag where the last price has gone through it, or is hidden', () => {
    // Through the ceiling, far enough for the two tags to stand apart: the limit is still named at its own price.
    const through = axisFigures(101_500, { 'lastPrice.limitColors': true });
    expect(through.filter((f) => f.text === '99,800.00')).toHaveLength(1);
    expect(through.filter((f) => f.text === '101,500.00')).toHaveLength(1);
    const hidden = axisFigures(99_800, { 'lastPrice.limitColors': true, 'lastPrice.visible': false });
    expect(hidden.filter((f) => f.text === '99,800.00')).toHaveLength(1);
    expect(hidden.find((f) => f.text === '99,800.00')!.font).not.toContain('bold');
  });

  it('takes the light colours for a light theme of its own that gives none', () => {
    const { priceLimits: _none, ...plain } = LIGHT_THEME;
    const inks = limitInks({ ...plain, background: '#fbfaf7' } as Theme);
    expect([label(inks, 'CE'), label(inks, 'FL'), label(inks, 'REF')]).toEqual(['#a21caf', '#0e7490', '#8a6a00']);
  });

  it('keeps the dark theme’s look: the market’s colours as they are', () => {
    const inks = limitInks(DARK_THEME, VN_COLORS);
    expect([label(inks, 'CE'), label(inks, 'FL'), label(inks, 'REF')]).toEqual([VN_COLORS.ceiling, VN_COLORS.floor, VN_COLORS.reference]);
    const own = limitInks(DARK_THEME);
    expect([label(own, 'CE'), label(own, 'FL'), label(own, 'REF')]).toEqual(['#FF00FF', '#00FFFF', '#FFD700']);
  });
});

describe('RenderEngine — overlay value tags on the price axis', () => {
  /** The texts the scene canvas got with an overlay line at 110, on a 0 to 200 view, in `numberLocale`. */
  function tagTexts(viewport: Partial<ViewportState>, numberLocale?: string): string[] {
    const { ctx } = makeContext();
    if (numberLocale) ctx.numberLocale = numberLocale;
    ctx.indicatorEngine = {
      ...fakeIndicators([]),
      getLatestOverlayValues: () => [{ value: 110, color: '#f00' }],
    } as unknown as RenderContext['indicatorEngine'];
    ctx.viewport = { ...ctx.viewport, priceRange: { min: 0, max: 200 }, ...viewport };
    engine.setRenderContext(ctx);
    engine.start();
    engine.requestRender(LayerType.Main);
    const fillText = vi.fn();
    engine.layerManager.getLayer(LayerType.Main)!.ctx.fillText = fillText;
    runFrame();
    return fillText.mock.calls.map((call) => String(call[0]));
  }

  it('writes them as prices on a regular scale', () => {
    expect(tagTexts({})).toContain('110.00');
  });

  it('writes them in the decimals the price has: the market’s, or as many as a small price needs', () => {
    expect(tagTexts({ pricePrecision: 0 })).toContain('110');
    expect(tagTexts({ pricePrecision: 4 })).toContain('110.0000');
  });

  it('writes them in percent on a percent scale, and indexed on an indexed one, as the scale reads', () => {
    expect(tagTexts({ scaleMode: 'percentage', scaleBaseline: 100 })).toContain('+10.00%');
    expect(tagTexts({ scaleMode: 'indexedTo100', scaleBaseline: 50 })).toContain('220.00');
  });

  it('writes the percent in the number locale, as the legend writes a compare’s change', () => {
    expect(tagTexts({ scaleMode: 'percentage', scaleBaseline: 100 }, 'de-DE')).toContain('+10,00%');
  });
});

describe('RenderEngine — compare lines on the left scale', () => {
  /**
   * A frame with two compare lines: B, its last close 12.5, on the left
   * scale (0 to 20) when `own`, and C, its last close 51.5, which stays on
   * the price scale; the renderer's calls and the texts written.
   */
  function frame(own: boolean, more?: (ctx: RenderContext) => void): { calls: unknown[][]; texts: string[]; left: ViewportState } {
    const { ctx } = makeContext();
    const left = { ...ctx.viewport, priceRange: { min: 0, max: 20 } } as ViewportState;
    const render = vi.fn();
    ctx.data = [{ time: 0, open: 50, high: 50, low: 50, close: 50, volume: 1 }];
    ctx.compareRenderer = {
      render,
      valuesAt: () => [
        { id: 'b', label: 'B', color: '#f00', visible: true, close: 12.5, change: null, stale: false },
        { id: 'c', label: 'C', color: '#0f0', visible: true, close: 51.5, change: null, stale: false },
      ],
      onOwnScale: (id: string) => id === 'b',
    } as unknown as RenderContext['compareRenderer'];
    if (own) Object.assign(ctx, { leftViewport: left, compareViewport: left, leftAxisWidth: 60 });
    more?.(ctx);
    engine.setRenderContext(ctx);
    engine.start();
    engine.requestRender(LayerType.Main);
    const fillText = vi.fn();
    engine.layerManager.getLayer(LayerType.Main)!.ctx.fillText = fillText;
    runFrame();
    return { calls: render.mock.calls, texts: fillText.mock.calls.map((call) => String(call[0])), left };
  }

  it('draws them on the left scale when they have it, and tags there the latest close of those on it alone', () => {
    const { calls, texts, left } = frame(true);
    expect(calls[0][4]).toBe(left);
    expect(texts).toContain('12.50');
    expect(texts).not.toContain('51.50');
  });

  it('gives the left scale’s labels room under its tags, as the price scale’s do', () => {
    const axisRender = vi.fn();
    const { left } = frame(true, (ctx) => { ctx.leftPriceAxis = { render: axisRender } as unknown as RenderContext['leftPriceAxis']; });
    const avoid = axisRender.mock.calls[0][4] as { y: number; half: number }[];
    expect(avoid).toHaveLength(1);
    expect(avoid[0].y).toBeCloseTo(left.chartRect.y + left.chartRect.height * (1 - 12.5 / 20), 0);
  });

  it('tags another symbol’s line on the left scale, as a compare line, with the overlays’ value tags off', () => {
    const asked: unknown[][] = [];
    const { texts } = frame(true, (ctx) => {
      ctx.indicatorValueLabels = false;
      ctx.indicatorEngine = {
        ...fakeIndicators([]),
        getLatestOverlayValues: (...args: unknown[]) => {
          asked.push(args);
          return args[0] === 'left' && args[1] === true ? [{ value: 7, color: '#00f' }] : [];
        },
      } as unknown as RenderContext['indicatorEngine'];
    });
    expect(asked).toContainEqual(['left', true]);
    expect(texts).toContain('7.00');
  });

  it('draws them on the price scale, with no tag, when they do not', () => {
    const { calls, texts } = frame(false);
    expect(calls[0]).toHaveLength(4);
    expect(texts).not.toContain('12.50');
  });
});

describe('RenderEngine — tags on the price axis', () => {
  /** The last price, the bid and ask and a position, all at about 50 (y 100 on this plot). */
  function crowded(align?: boolean) {
    const { ctx } = makeContext();
    const placed: { quote?: ReadonlyMap<string, number>; trading?: readonly number[] } = {};
    ctx.currentPriceLine = {
      isVisible: () => true, getPrice: () => 50, getTag: () => null, renderLine: () => {}, renderTag: () => {},
    } as unknown as RenderContext['currentPriceLine'];
    ctx.priceLines = {
      levels: () => [{ kind: 'bid', price: 50 }, { kind: 'ask', price: 50.5 }],
      render: () => {},
      renderAxisTags: (_c: unknown, _v: unknown, _t: unknown, _d: unknown, at?: ReadonlyMap<string, number>) => { placed.quote = at; },
    } as unknown as RenderContext['priceLines'];
    ctx.tradingRenderer = {
      render: () => {},
      axisBadgeLines: () => [100],
      axisTagYs: () => [100],
      renderAxisBadges: (_c: unknown, _v: unknown, _t: unknown, at?: readonly number[]) => { placed.trading = at; },
    } as unknown as RenderContext['tradingRenderer'];
    if (align !== undefined) ctx.alignAxisLabels = align;
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    return placed;
  }

  it('moves the tags apart so none covers another, the last price staying on its line', () => {
    const placed = crowded();
    const spans = [
      { top: 90, bottom: 110 }, // the last price, which stays
      ...['bid', 'ask'].map((k) => ({ top: placed.quote!.get(k)! - 8, bottom: placed.quote!.get(k)! + 8 })),
      { top: placed.trading![0] - AXIS_LABEL_HEIGHT / 2, bottom: placed.trading![0] + AXIS_LABEL_HEIGHT / 2 },
    ].sort((a, b) => a.top - b.top);
    for (let i = 1; i < spans.length; i++) expect(spans[i].top).toBeGreaterThanOrEqual(spans[i - 1].bottom - 1e-9);
  });

  it('leaves each tag on its line with alignAxisLabels off, orders and positions spreading among themselves', () => {
    const placed = crowded(false);
    expect(placed.quote!.get('bid')).toBe(100);
    expect(placed.trading).toBeUndefined();
  });
});

describe('RenderEngine — a pane’s scale', () => {
  // RSI's "0" and a correlation's "−1.0" were written across the border with the pane under them.
  it('writes no label that would run past the pane’s edges', () => {
    const { ctx } = makeContext();
    const pane = { x: 0, y: 200, width: 300, height: 100 };
    ctx.panels = [{ instanceId: 'rsi', rect: pane, viewport: { ...ctx.viewport, chartRect: pane, priceRange: { min: 0, max: 100 } } as ViewportState }];
    engine.setRenderContext(ctx);
    engine.start();
    const written: { text: string; y: number }[] = [];
    for (const type of [LayerType.Background, LayerType.Main, LayerType.Panel, LayerType.Overlay, LayerType.UI, LayerType.Hover]) {
      const layer = engine.layerManager.getLayer(type);
      if (layer) layer.ctx.fillText = ((text: string, _x: number, y: number) => written.push({ text, y })) as CanvasRenderingContext2D['fillText'];
    }
    runFrame();
    const onPane = written.filter((w) => w.y >= pane.y - 10 && w.y <= pane.y + pane.height + 10 && /^\d+$/.test(w.text));
    expect(onPane.length).toBeGreaterThan(0);
    expect(onPane.map((w) => w.text)).not.toContain('0');
    expect(onPane.map((w) => w.text)).not.toContain('100');
  });

  it('leaves out a label a value’s tag would half cover', () => {
    const written = (value: number | null) => {
      const { ctx } = makeContext();
      const pane = { x: 0, y: 200, width: 300, height: 100 };
      ctx.panels = [{ instanceId: 'rsi', rect: pane, viewport: { ...ctx.viewport, chartRect: pane, priceRange: { min: 0, max: 100 } } as ViewportState }];
      ctx.indicatorEngine = {
        ...fakeIndicators([]), getLatestValues: () => (value === null ? [] : [{ value, color: '#f00' }]),
      } as unknown as RenderContext['indicatorEngine'];
      engine.setRenderContext(ctx);
      engine.start();
      const texts: string[] = [];
      engine.layerManager.getLayer(LayerType.Main)!.ctx.fillText = ((text: string) => texts.push(text)) as CanvasRenderingContext2D['fillText'];
      engine.requestRender();
      runFrame();
      return texts;
    };
    expect(written(null)).toContain('50');
    expect(written(56)).toContain('56.00');
    expect(written(56)).not.toContain('50');
    expect(written(80)).toContain('50');
  });
});

describe('RenderEngine: a pane’s divider under the pointer', () => {
  type Lit = NonNullable<RenderContext['litDivider']>;
  /** The rects filled in the band's colour with `lit` the divider to light: [x, y, width, height]. */
  function bands(lit: Lit | null | undefined, paneAt: { x: number; y: number; width: number; height: number }): number[][] {
    const { ctx } = makeContext();
    ctx.panels = [{ instanceId: 'rsi', rect: paneAt, viewport: { ...ctx.viewport, chartRect: paneAt, priceRange: { min: 0, max: 100 } } as ViewportState }];
    ctx.litDivider = lit;
    ctx.theme = { ...ctx.theme, text: '#d0d0d0' };
    engine.setRenderContext(ctx);
    engine.start();
    const filled: number[][] = [];
    for (const type of [LayerType.Background, LayerType.Main, LayerType.Panel, LayerType.Overlay, LayerType.UI, LayerType.Hover]) {
      const layer = engine.layerManager.getLayer(type);
      if (!layer) continue;
      const target = layer.ctx;
      target.fillRect = ((x: number, y: number, w: number, h: number) => { if (String(target.fillStyle).startsWith('rgba(208')) filled.push([x, y, w, h]); }) as CanvasRenderingContext2D['fillRect'];
    }
    runFrame();
    return filled;
  }
  const under = { x: 0, y: 200, width: 300, height: 100 };

  it('is lit by a band about the pane’s bar, for a pane under the chart', () => {
    // The divider is the 4 px about the pane's top; its bar is drawn from 200 to 203: the band 9 px about the bar.
    expect(bands({ rect: { x: 0, y: 198, width: 300, height: 4 }, orientation: 'horizontal' }, under)).toEqual([[0, 197, 300, 9]]);
  });

  it('is lit at a top pane’s lower edge, where it is dragged, not at the pane’s top', () => {
    const over = { x: 0, y: 0, width: 300, height: 60 };
    // No pane starts at this line: the band is about the line itself.
    expect(bands({ rect: { x: 0, y: 58, width: 300, height: 4 }, orientation: 'horizontal' }, over)).toEqual([[0, 56, 300, 9]]);
  });

  it('is lit along a side pane’s edge by an upright band', () => {
    const side = { x: 0, y: 0, width: 80, height: 300 };
    expect(bands({ rect: { x: 78, y: 0, width: 4, height: 320 }, orientation: 'vertical' }, side)).toEqual([[76, 0, 9, 320]]);
  });

  it('has no band at rest', () => {
    expect(bands(null, under)).toEqual([]);
    expect(bands(undefined, under)).toEqual([]);
  });
});

describe('RenderEngine — the crosshair in the panes', () => {
  /** A pointer in an RSI pane under the chart, with the crosshair drawing lines or not. */
  function paneUnderPointer(drawsLines: boolean, mode = 'normal') {
    const { ctx } = makeContext();
    ctx.indicatorEngine = fakeIndicators([], { rsi: () => {} });
    ctx.panels = [{ instanceId: 'rsi', rect: { x: 0, y: 200, width: 300, height: 100 }, viewport: { ...ctx.viewport, chartRect: { x: 0, y: 200, width: 300, height: 100 } } }];
    ctx.crosshairHandler = {
      render: () => {},
      renderAxisLabels: () => {},
      getPosition: () => ({ x: 150, y: 250 }),
      drawsLines: () => drawsLines,
      getMode: () => mode,
    } as unknown as RenderContext['crosshairHandler'];
    engine.setRenderContext(ctx);
    engine.start();
    const top = engine.layerManager.getLayer(LayerType.Hover)!.ctx;
    const lineTo = vi.fn();
    const fillText = vi.fn();
    top.lineTo = lineTo;
    top.fillText = fillText;
    runFrame();
    return { lineTo, fillText };
  }

  it('draws the lines in the pane under the pointer', () => {
    expect(paneUnderPointer(true).lineTo).toHaveBeenCalled();
  });

  it('draws none with the arrow cursor or a hidden crosshair', () => {
    expect(paneUnderPointer(false).lineTo).not.toHaveBeenCalled();
    expect(paneUnderPointer(false, 'hidden').lineTo).not.toHaveBeenCalled();
  });

  it('keeps the pane’s price at the pointer with the arrow, and drops it when the crosshair is hidden', () => {
    expect(paneUnderPointer(false, 'normal').fillText).toHaveBeenCalled();
    const hidden = paneUnderPointer(false, 'hidden').fillText.mock.calls.map(([t]) => t);
    expect(hidden.filter((t) => /^-?[\d.,]+$/.test(String(t)))).toEqual([]);
  });
});

describe('RenderEngine — a drawing’s span on the axes', () => {
  function spans(on: boolean | undefined) {
    const { ctx } = makeContext();
    const span = { prices: [10, 20], times: [], color: '#ff8800', viewport: ctx.viewport };
    const renderSpan = vi.fn();
    ctx.drawingRenderer = { render: () => {}, renderHover: () => {}, axisSpans: () => [span] } as unknown as RenderContext['drawingRenderer'];
    ctx.crosshairHandler = { render: () => {}, renderAxisLabels: () => {}, getPosition: () => null, renderSpan } as unknown as RenderContext['crosshairHandler'];
    if (on !== undefined) ctx.drawingAxisSpans = on;
    engine.setRenderContext(ctx);
    engine.start();
    runFrame();
    return { renderSpan, span, ctx };
  }

  it('marks the span on the scene, after the axes', () => {
    const { renderSpan, span, ctx } = spans(undefined);
    const [canvas, given, main] = renderSpan.mock.calls[0];
    expect(canvas).toBe(engine.layerManager.getLayer(LayerType.Main)!.ctx);
    expect(given).toBe(span);
    expect(main).toBe(ctx.viewport);
  });

  it('marks none when switched off', () => {
    expect(spans(false).renderSpan).not.toHaveBeenCalled();
  });
});

describe('RenderEngine — the frame on a context of the caller’s', () => {
  /** A context of the caller's own: a stand-in, as the layers' are here. */
  const own = () => fakeContext(document.createElement('canvas'));

  it('draws the scene and what is over it there, and leaves its own canvases as they are', () => {
    const { ctx, scene, top } = makeContext();
    engine.setRenderContext(ctx);
    const cleared = [LayerType.Main, LayerType.Hover].map((type) => vi.spyOn(engine.layerManager.getLayer(type)!, 'clear'));
    const target = own();
    engine.renderTo(target);
    expect(scene).toHaveBeenCalledTimes(1);
    expect(scene.mock.calls[0][0]).toBe(target);
    expect(top).toHaveBeenCalledTimes(1);
    expect(top.mock.calls[0][0]).toBe(target);
    for (const clear of cleared) expect(clear).not.toHaveBeenCalled();
    // No frame was asked of the loop either.
    expect(frames).toEqual([]);
  });

  it('draws it all in Canvas 2D where the chart itself draws with the GPU', () => {
    const { ctx, scene } = makeContext();
    const grid = vi.fn();
    ctx.gridRenderer = { isVisible: () => true, render: grid } as unknown as RenderContext['gridRenderer'];
    const canvas = document.createElement('canvas');
    const gpu = { canvas, label: 'test GPU', render: vi.fn(() => ({ series: true, volume: true, background: true })), onLost: () => {}, onRestored: () => {}, destroy: () => canvas.remove() };
    engine.attachGpu(gpu as never);
    engine.setRenderContext(ctx);
    const target = own();
    engine.renderTo(target);
    expect(gpu.render).not.toHaveBeenCalled();
    expect(scene.mock.calls[0][0]).toBe(target);
    expect(grid.mock.calls[0][0]).toBe(target);
  });

  it('draws nothing before it has a frame to draw', () => {
    expect(() => engine.renderTo(own())).not.toThrow();
  });
});

describe('RenderEngine.setEntrance', () => {
  const BAR = { time: 1, open: 1, high: 1, low: 1, close: 1, volume: 1 };
  let animated: HTMLCanvasElement[];
  let clips: string[];
  const cancel = vi.fn();

  beforeEach(() => {
    animated = [];
    clips = [];
    cancel.mockClear();
    // jsdom has no page timeline, and animates nothing.
    Object.defineProperty(document, 'timeline', { configurable: true, value: { currentTime: 0 } });
    HTMLCanvasElement.prototype.animate = function (this: HTMLCanvasElement, keyframes) {
      animated.push(this);
      clips.push(String((keyframes as Keyframe[])[0].clipPath));
      return { startTime: 0, cancel, onfinish: null, effect: null } as unknown as Animation;
    };
  });
  afterEach(() => {
    delete (HTMLCanvasElement.prototype as { animate?: unknown }).animate;
    delete (document as { timeline?: unknown }).timeline;
  });

  const draw = (data: DataSeries): void => {
    engine.setRenderContext({ ...makeContext().ctx, data });
    engine.requestRender();
    runFrame();
  };

  it('waits for the first bars, then opens the scene and leaves the top canvas whole', () => {
    engine.setEntrance(true);
    engine.start();
    draw([]);
    expect(animated).toEqual([]);
    draw([BAR]);
    draw([BAR, BAR]);
    expect(animated).toEqual([container.querySelectorAll('canvas')[0]]);
  });

  it('covers the panes under the plot with it, and is put away with the chart', () => {
    engine.setEntrance(true);
    engine.start();
    const { ctx } = makeContext();
    const pane = { instanceId: 'rsi', rect: { x: 0, y: 205, width: 300, height: 95 }, viewport: ctx.viewport };
    engine.setRenderContext({ ...ctx, data: [BAR], panels: [pane] });
    engine.requestRender();
    runFrame();
    expect(clips[0]).toContain('0px 0px,300px 0px,300px 300px,0px 300px');
    engine.destroy();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('does not start on a frame drawn for a picture', () => {
    engine.setEntrance(true);
    engine.setRenderContext({ ...makeContext().ctx, data: [BAR] });
    engine.renderNow();
    expect(animated).toEqual([]);
  });

  it('plays nothing unless asked', () => {
    engine.start();
    draw([BAR]);
    expect(animated).toEqual([]);
  });
});
