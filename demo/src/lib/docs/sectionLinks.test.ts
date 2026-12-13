import { describe, expect, it } from 'vitest';

// Every docs page as text, by its path from here (`./ja/api.svelte`).
const PAGES = import.meta.glob<string>('./*/*.svelte', { query: '?raw', import: 'default', eager: true });
const FILES = Object.keys(PAGES);
/** A link to a section of a docs page, as a page writes it: `href('/docs/api#dock')`, in any quotes. */
const SECTION_LINK = /href\((['"`])\/docs\/([\w-]+)\/?#([\w-]+)\1\)/g;
/** A link to a section of the page it is on: `href="#dock"`. */
const OWN_SECTION_LINK = /href=(['"])#([^'"]+)\1/g;
/** A link to a docs page written as a bare path: it leaves the reader's language and the site's base path. */
const BARE_LINK = /href=['"]\/docs\//;
/** Whether a page has a heading or a part with this id. */
const hasId = (page: string, id: string): boolean => page.includes(`id="${id}"`) || page.includes(`id='${id}'`);

const langOf = (file: string): string => file.split('/')[1];

describe('links between the docs pages', () => {
  it('finds the pages', () => {
    expect(FILES.length).toBeGreaterThan(100);
    expect([...FILES.map(langOf)].filter((lang, i, all) => all.indexOf(lang) === i).sort()).toEqual(['en', 'es', 'ja', 'ko', 'vi', 'zh']);
  });

  it.each(FILES)('%s names sections its own language has', (file) => {
    for (const [, , page, section] of PAGES[file].matchAll(SECTION_LINK)) {
      const target = PAGES[`./${langOf(file)}/${page}.svelte`];
      expect(target, `${file} links to /docs/${page}, which has no page`).toBeDefined();
      expect(hasId(target, section), `${file} links to #${section}, which /docs/${page} has not`).toBe(true);
    }
  });

  it.each(FILES)('%s names sections of its own that it has', (file) => {
    for (const [, , section] of PAGES[file].matchAll(OWN_SECTION_LINK)) {
      expect(hasId(PAGES[file], section), `${file} links to its own #${section}, which it has not`).toBe(true);
    }
  });

  it('reads the links it checks', () => {
    const all = FILES.map((file) => PAGES[file]).join('\n');
    expect([...all.matchAll(SECTION_LINK)].length).toBeGreaterThan(50);
    expect([...all.matchAll(OWN_SECTION_LINK)].length).toBeGreaterThan(50);
  });

  it.each(FILES)('%s goes through href() to another docs page', (file) => {
    expect(BARE_LINK.test(PAGES[file])).toBe(false);
  });
});
