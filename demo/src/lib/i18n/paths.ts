import { DEFAULT_LANG, isSiteLang } from './languages';

/**
 * `path` (from the site root, e.g. `/docs/api`) in `lang`: English stays at
 * the root, the others under their code (`/ja/docs/api`). No base path.
 */
export function localizePath(lang: string, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (lang === DEFAULT_LANG) return clean;
  return clean === '/' ? `/${lang}/` : `/${lang}${clean}`;
}

/** Where a path's query or section starts: what comes after belongs to no folder. */
const AFTER_PATH = /[?#]/;

/**
 * `path` as the site serves its pages: ending with a slash. The slash goes
 * before a query or a section (`/docs/api#dock` is `/docs/api/#dock`): after
 * them it would be part of the section's name, and no heading has that id.
 * A path that is only a section (`#top`) is left as it is.
 */
export function pagePath(path: string): string {
  const end = path.search(AFTER_PATH);
  const page = end < 0 ? path : path.slice(0, end);
  const rest = end < 0 ? '' : path.slice(end);
  if (page === '' || page.endsWith('/')) return path;
  return `${page}/${rest}`;
}

/** The language a site path (without the base path) is in, and the path without it. */
export function splitLang(path: string): { lang: string; path: string } {
  const match = /^\/([^/]+)(\/.*)?$/.exec(path);
  if (match && match[1] !== DEFAULT_LANG && isSiteLang(match[1])) {
    return { lang: match[1], path: match[2] ?? '/' };
  }
  return { lang: DEFAULT_LANG, path: path || '/' };
}

/** The same page in another language. `path` is without the base path. */
export function switchLang(path: string, lang: string): string {
  return localizePath(lang, splitLang(path).path);
}
