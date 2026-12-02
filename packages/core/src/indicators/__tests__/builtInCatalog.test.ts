import { describe, it, expect } from 'vitest';
import { BUILT_IN_FACTORIES } from '../builtInFactories.js';
import { BUILT_IN_CATALOG } from '../builtInCatalog.js';

// The catalog is written by `pnpm docs:gen` from the built-ins: run it again when one changes.
describe('the built-in indicators’ catalog', () => {
  const plugins = BUILT_IN_FACTORIES.map((make) => make());

  it('lists every built-in, in the order the chart lists them', () => {
    expect(BUILT_IN_CATALOG.map((entry) => entry.descriptor.id)).toEqual(plugins.map((p) => p.descriptor.id));
  });

  it('holds each one’s descriptor as the indicator has it', () => {
    for (const [i, plugin] of plugins.entries()) {
      expect(BUILT_IN_CATALOG[i].descriptor, plugin.descriptor.id).toEqual(plugin.descriptor);
    }
  });

  it('loads each one’s code: the indicator itself, made new', async () => {
    const loaded = await Promise.all(BUILT_IN_CATALOG.map((entry) => entry.load()));
    for (const [i, plugin] of loaded.entries()) {
      expect(plugin.constructor, plugins[i].descriptor.id).toBe(plugins[i].constructor);
      expect(plugin).not.toBe(plugins[i]);
    }
  });
});
