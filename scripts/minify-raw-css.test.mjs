import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { minifyCss, minifyRawCss } from './minify-raw-css.mjs';

const CSS = `/* Why the toolbar is this tall: a finger's press. */
.tcw-toolbar {
  height: var(--tcw-control-h);   /* a token, not a number */
  color: #ffffff;
}

@media (pointer: coarse) {
  .tcw-toolbar { height: 32px; }
}
`;

// Awaited before the folder goes: a read still on its way would find no file.
async function withCss(run) {
  const dir = mkdtempSync(join(tmpdir(), 'tc-css-'));
  try {
    const file = join(dir, 'Widget.css');
    writeFileSync(file, CSS);
    return await run(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The string a module of `export default "…"` gives. */
const exported = (code) => JSON.parse(code.replace(/^export default /, '').replace(/;\s*$/, ''));

test('a stylesheet read as text is given without its comments and spaces', async () => {
  await withCss(async (file) => {
    const css = exported(await minifyRawCss().load(`${file}?raw`));
    assert.equal(css, '.tcw-toolbar{height:var(--tcw-control-h);color:#ffffff}@media (pointer:coarse){.tcw-toolbar{height:32px}}');
  });
});

test('what a space or a value means is kept: descendants, strings, tokens, functions', () => {
  // A space before a pseudo-class is a descendant; one after a combinator is nothing.
  assert.equal(minifyCss('.a :is(.b, .c) > .d { x: 1 }'), '.a :is(.b,.c) > .d{x:1}');
  // Strings as written, comment marks and spaces inside them included.
  assert.equal(minifyCss(`.a::after { content: "/* a  b */"; font-family: 'A  B', sans-serif; }`), `.a::after{content:"/* a  b */";font-family:'A  B',sans-serif}`);
  assert.equal(minifyCss(`.a { content: "say \\"hi\\";" }`), `.a{content:"say \\"hi\\";"}`);
  // Tokens and numbers as written: nothing turned into another unit.
  assert.equal(minifyCss(':root { --tcw-dur: 180ms; --tcw-a: 0.15; --tcw-sp:  0 0 8px  rgba(0, 0, 0, 0.5); }'), ':root{--tcw-dur:180ms;--tcw-a:0.15;--tcw-sp:0 0 8px rgba(0,0,0,0.5)}');
  // Spaces that calc() needs around its operators are kept.
  assert.equal(minifyCss('.a { width: calc(100% - 2 * var(--x)); }'), '.a{width:calc(100% - 2 * var(--x))}');
  // At-rules, !important and an empty rule as they mean.
  assert.equal(minifyCss('@supports (display: grid) { .a { display: grid !important; } }\n.b {}'), '@supports (display:grid){.a{display:grid !important}}.b{}');
});

test('other files and other queries are left to the bundler', async () => {
  await withCss(async (file) => {
    const plugin = minifyRawCss();
    assert.equal(await plugin.load(file), null);
    assert.equal(await plugin.load(`${file}?inline`), null);
    assert.equal(await plugin.load(file.replace(/\.css$/, '.ts?raw')), null);
  });
});
