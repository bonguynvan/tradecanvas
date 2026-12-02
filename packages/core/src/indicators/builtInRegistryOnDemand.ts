import type { IndicatorEngine } from './IndicatorEngine.js';
import { BUILT_IN_CATALOG, type BuiltInEntry } from './builtInCatalog.js';
import { BuiltInStandIn, builtIn, loadCode, made } from './builtInOnDemand.js';

// The built-ins by their catalog: what reads it is kept apart from the stand-in the engine knows,
// so that a chart with every built-in in at once does not carry the catalog too.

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
