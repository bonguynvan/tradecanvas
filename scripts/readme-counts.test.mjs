// The counts the READMEs and the Getting started pages give (indicators,
// drawing tools, chart types), and the widget's feature switches and the
// chart's style keys wherever a page counts them, are the ones the code has. The banner carries
// no counts, as an image never follows a release; the text does, and this
// keeps it current in every language.
// Needs `pnpm build` first, as CI runs it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMcpCatalog } from './mcp-catalog.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const indicators = JSON.parse(readFileSync(join(ROOT, 'demo/src/lib/generated/indicators.json'), 'utf8'));
const catalog = await buildMcpCatalog(ROOT, []);

const COUNTS = {
  indicators: indicators.length,
  drawingTools: catalog.drawingTools.length,
  chartTypes: catalog.chartTypes.length,
};

// How each README writes a count: the number, then the words for what it counts.
const WORDS = {
  'README.md': { indicators: 'indicators', drawingTools: 'drawing tools', chartTypes: 'chart types' },
  'README.vi.md': { indicators: 'chỉ báo', drawingTools: 'công cụ vẽ', chartTypes: 'loại biểu đồ' },
  'README.zh-CN.md': { indicators: '个指标', drawingTools: '种画线工具', chartTypes: '种图表' },
  'README.ja.md': { indicators: '(?:種類の|の)インジケーター', drawingTools: '(?:種類の|の)描画ツール', chartTypes: '種類のチャート' },
  'README.ko.md': { indicators: '개 지표', drawingTools: '(?:개|가지) (?:그리기|드로잉) 도구', chartTypes: '가지 차트' },
  'README.es.md': { indicators: 'indicadores', drawingTools: 'herramientas de dibujo', chartTypes: 'tipos de gráfico' },
};

/** Every number a file gives for `what`, in the order it gives them, across a line break too. */
function countsIn(text, words) {
  return [...text.matchAll(new RegExp(`(\\d+)\\s*${words}`, 'g'))].map((m) => Number(m[1]));
}

test('reads a count in each language\'s wording', () => {
  assert.deepEqual(countsIn('134 indicators, 73 drawing tools', WORDS['README.md'].drawingTools), [73]);
  assert.deepEqual(countsIn('134개 지표, 69가지 드로잉 도구', WORDS['README.ko.md'].drawingTools), [69]);
  assert.deepEqual(countsIn('18 種類のチャート、134 のインジケーター', WORDS['README.ja.md'].indicators), [134]);
});

// The docs' Getting started page in each language: the first page a search
// lands on, so it says what the library has as its README does.
const DOCS = { en: 'README.md', vi: 'README.vi.md', zh: 'README.zh-CN.md', ja: 'README.ja.md', ko: 'README.ko.md', es: 'README.es.md' };
const PAGES = Object.fromEntries(
  Object.entries(DOCS).map(([lang, readme]) => [`demo/src/lib/docs/${lang}/getting-started.svelte`, WORDS[readme]]),
);

for (const [file, words] of Object.entries({ ...WORDS, ...PAGES })) {
  test(`${file} gives the counts the code has`, () => {
    const text = readFileSync(join(ROOT, file), 'utf8');
    for (const [what, count] of Object.entries(COUNTS)) {
      const found = countsIn(text, words[what]);
      assert.ok(found.length > 0, `${file} gives no count of ${what}`);
      assert.deepEqual(found, found.map(() => count), `${file}: ${what} is ${count}, the file says ${found.join(', ')}`);
    }
  });
}

// The widget's feature switches and the chart's style keys: a count each
// README, docs page and Feature Lab string gives, in its own wording. A new
// switch or key is easy to add and these were left behind more than once.
const SWITCHES = catalog.widgetFeatures.length;
const STYLE_KEYS = Object.keys(catalog.styleKeys).length;
const DOCS_SWITCHES = {
  en: /(\d+) switches/g, vi: /(\d+) công tắc/g, zh: /(\d+) 个开关/g,
  ja: /(\d+) 個のスイッチ/g, ko: /스위치 (\d+)개|(\d+)개 스위치/g, es: /(\d+) interruptores/g,
};
const SWITCH_COUNTS = {
  'README.md': /(\d+) feature switches/g,
  'README.vi.md': /(\d+) công tắc/g,
  'README.zh-CN.md': /(\d+) 个开关/g,
  'README.ja.md': /(\d+) のスイッチ/g,
  'README.ko.md': /(\d+)개 스위치/g,
  'README.es.md': /(\d+) interruptores/g,
  ...Object.fromEntries(Object.entries(DOCS_SWITCHES).flatMap(([lang, words]) =>
    ['api', 'customization'].map((page) => [`demo/src/lib/docs/${lang}/${page}.svelte`, words]))),
};

/** Every number `pattern` finds in `text`, from whichever of its groups matched. */
const numbersIn = (text, pattern) => [...text.matchAll(pattern)].map((m) => Number(m.slice(1).find((g) => g !== undefined)));

for (const [file, pattern] of Object.entries(SWITCH_COUNTS)) {
  test(`${file} gives the feature switches' count the code has`, () => {
    const found = numbersIn(readFileSync(join(ROOT, file), 'utf8'), pattern);
    assert.ok(found.length > 0, `${file} gives no count of the feature switches`);
    assert.deepEqual(found, found.map(() => SWITCHES), `${file}: there are ${SWITCHES} switches, the file says ${found.join(', ')}`);
  });
}

test('README.md gives the style keys\' count the code has', () => {
  const found = numbersIn(readFileSync(join(ROOT, 'README.md'), 'utf8'), /(\d+) style keys/g);
  assert.deepEqual(found, [STYLE_KEYS]);
});

// The Feature Lab says it in each of its languages: the stat of the style
// overrides' scene and of the parts' scene, and the audit page's rows that
// name applyOverrides (the keys) and setFeatures (the switches).
const LAB = join(ROOT, 'demo/src/lib/i18n/locales');
for (const file of readdirSync(LAB).filter((f) => f.endsWith('.ts'))) {
  test(`the Feature Lab in ${file} gives the counts the code has`, () => {
    const text = readFileSync(join(LAB, file), 'utf8');
    const stat = (scene) => text.match(new RegExp(`\\n {4}${scene}: \\{[^]*?stat: '([^']*)'`))?.[1] ?? '';
    const row = (marker) => text.split('\n').find((line) => line.includes(marker)) ?? '';
    const counts = {
      'the overrides scene': [stat('overrides'), STYLE_KEYS],
      'the parts scene': [stat('parts'), SWITCHES],
      'the applyOverrides row': [row('applyOverrides'), STYLE_KEYS],
      'the setFeatures row': [row('setFeatures'), SWITCHES],
    };
    for (const [where, [said, count]] of Object.entries(counts)) {
      const numbers = (said.match(/\b\d{2,}\b/g) ?? []).map(Number);
      assert.deepEqual(numbers, [count], `${file}, ${where}: "${said.trim()}" should count ${count}`);
    }
  });
}
