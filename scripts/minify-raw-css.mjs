import { readFile } from 'node:fs/promises';

const RAW_CSS = /\.css\?raw$/;

/** Where a space beside it means nothing: the edges of a block and of a declaration, and a list's commas. */
const TIGHT = new Set(['{', '}', ';', ',']);

/**
 * A stylesheet written short: its comments gone, its runs of spaces one space, and no space
 * where it means nothing (around braces, semicolons and commas, after a colon). Nothing else
 * is rewritten: strings, numbers, units and tokens stay as written, and a space before a colon
 * stays, since there it says a descendant (`.a :hover`).
 */
export function minifyCss(css) {
  let out = '';
  let space = false;
  const put = (text) => {
    const last = out.at(-1);
    if (space && out !== '' && !TIGHT.has(last) && last !== ':' && !TIGHT.has(text[0])) out += ' ';
    space = false;
    // A block's last declaration needs no semicolon.
    if (text === '}' && last === ';') out = out.slice(0, -1);
    out += text;
  };
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 1;
      space = true;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < css.length && css[j] !== c) j += css[j] === '\\' ? 2 : 1;
      put(css.slice(i, j + 1));
      i = j;
    } else if (/\s/.test(c)) {
      space = true;
    } else {
      put(c);
    }
  }
  return out;
}

/**
 * A Vite plugin that writes short the stylesheets imported as text (`./Widget.css?raw`).
 * The widget injects its CSS from such strings, which Vite leaves as written, comments and
 * all: a third of the widget's code before this.
 */
export function minifyRawCss() {
  return {
    name: 'tradecanvas:minify-raw-css',
    enforce: 'pre',
    async load(id) {
      if (!RAW_CSS.test(id)) return null;
      const source = await readFile(id.replace(/\?raw$/, ''), 'utf8');
      return `export default ${JSON.stringify(minifyCss(source))};`;
    },
  };
}
