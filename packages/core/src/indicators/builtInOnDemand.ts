import type { DataSeries, IndicatorOutput, IndicatorPlugin } from '@tradecanvas/commons';
import type { IndicatorEngine } from './IndicatorEngine.js';
import { IndicatorBase } from './IndicatorBase.js';
import { IndicatorValueMap } from './IndicatorValueMap.js';
import { BUILT_IN_PLUGINS } from './builtIns.js';
import { BUILT_IN_CATALOG, type BuiltInEntry } from './builtInCatalog.js';

/**
 * Built-in indicators whose code loads the first time one is added: a page
 * that shows none downloads none, and one that shows two downloads those two.
 * The code of each is loaded once for the page and kept: a chart made after
 * it is in has the indicator at once.
 */

/** Each built-in's maker once its code is in, for every chart on the page. */
const made = new Map<BuiltInEntry, () => IndicatorPlugin>();
/** Each built-in's code on its way. */
const loading = new Map<BuiltInEntry, Promise<() => IndicatorPlugin>>();

/** A built-in, its code loaded first: a new instance of it. */
export async function loadBuiltIn(entry: BuiltInEntry): Promise<IndicatorPlugin> {
  const make = made.get(entry) ?? await loadCode(entry);
  return builtIn(make);
}

/** A built-in whose code is in already: a new instance of it, now; null while it is not. */
export function loadedBuiltIn(entry: BuiltInEntry): IndicatorPlugin | null {
  const make = made.get(entry);
  return make ? builtIn(make) : null;
}

function loadCode(entry: BuiltInEntry): Promise<() => IndicatorPlugin> {
  let pending = loading.get(entry);
  if (!pending) {
    pending = entry.load().then(
      (first) => {
        // The first instance tells how to make the next ones, with no load.
        const Kind = first.constructor as new () => IndicatorPlugin;
        const make = () => new Kind();
        made.set(entry, make);
        loading.delete(entry);
        return make;
      },
      (error: unknown) => {
        loading.delete(entry);
        throw error;
      },
    );
    loading.set(entry, pending);
  }
  return pending;
}

function builtIn(make: () => IndicatorPlugin): IndicatorPlugin {
  const plugin = make();
  BUILT_IN_PLUGINS.add(plugin);
  return plugin;
}

/**
 * Stands in for a built-in whose code is not in yet: it has the built-in's
 * descriptor, so it is listed, added, named and styled as the built-in is,
 * and its output is `pending` till the engine has the code and puts the
 * built-in in its place (`IndicatorEngine`).
 */
export class BuiltInStandIn extends IndicatorBase {
  readonly descriptor;

  constructor(readonly entry: BuiltInEntry) {
    super();
    this.descriptor = entry.descriptor;
  }

  calculate(data: DataSeries): IndicatorOutput {
    return { values: new IndicatorValueMap(), series: new Array(data.length).fill(null), pending: true };
  }
}

/**
 * Register every built-in indicator on `engine`, each one's code loaded the
 * first time an instance of it is computed: what a chart does. The code of
 * one already in (another chart loaded it, or `preloadBuiltInIndicators`) is
 * there at once. `registerBuiltInIndicators` has them all in at once.
 */
export function registerBuiltInIndicatorsOnDemand(engine: IndicatorEngine, catalog: readonly BuiltInEntry[] = BUILT_IN_CATALOG): void {
  for (const entry of catalog) {
    const make = made.get(entry);
    engine.register(make ? builtIn(make) : new BuiltInStandIn(entry));
  }
}

/**
 * Load the code of the built-in indicators now, every one when no ids are
 * given, for a chart that wants their values at once. A failure is left for
 * the indicator to say when it is added.
 */
export async function preloadBuiltInIndicators(ids?: readonly string[]): Promise<void> {
  const entries = ids ? BUILT_IN_CATALOG.filter((entry) => ids.includes(entry.descriptor.id)) : BUILT_IN_CATALOG;
  await Promise.all(entries.map((entry) => (made.has(entry) ? null : loadCode(entry).catch(() => null))));
}
