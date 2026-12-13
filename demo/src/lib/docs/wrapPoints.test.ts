import { describe, expect, it } from 'vitest';
import { wrapPoints, wrapPointsAfterMarks } from './wrapPoints.js';

// The pages the places are added to, as they are written: by `zh/api.svelte`.
const PAGES = Object.entries(import.meta.glob<string>(['./zh/*.svelte', './ja/*.svelte'], { query: '?raw', import: 'default', eager: true }))
  .map(([file, source]) => ({ name: file.replace('./', ''), source }));

describe('a place to wrap after a mark that a code value follows', () => {
  it('is added after each closing mark right before a code value', () => {
    expect(wrapPointsAfterMarks("<code>'1x1'</code>、<code>'1x2'</code>，<code>'2x1'</code>。<code>a</code>；<code>b</code>：<code>c</code>"))
      .toBe("<code>'1x1'</code>、<wbr /><code>'1x2'</code>，<wbr /><code>'2x1'</code>。<wbr /><code>a</code>；<wbr /><code>b</code>：<wbr /><code>c</code>");
  });

  it('is added after a closing bracket, a middle dot and a wide slash before a code value', () => {
    expect(wrapPointsAfterMarks('（左）<code>a</code>・<code>b</code>／<code>c</code>'))
      .toBe('（左）<wbr /><code>a</code>・<wbr /><code>b</code>／<wbr /><code>c</code>');
  });

  it('is added nowhere else', () => {
    for (const kept of [
      '网格、布局，以及 <code>areas</code>',
      '（<code>position</code>）、其他',
      "<code>'a'</code>, <code>'b'</code>",
      '<code>a</code>、文字',
      '、<strong>粗体</strong>',
    ]) expect(wrapPointsAfterMarks(kept), kept).toBe(kept);
  });

  it('is added to the Chinese and the Japanese docs pages, whichever way their path is written, and to no other file', () => {
    const { markup } = wrapPoints();
    const content = '<p>、<code>a</code></p>';
    const wrapped = { code: '<p>、<wbr /><code>a</code></p>' };
    expect(markup({ content, filename: 'C:\\repo\\demo\\src\\lib\\docs\\zh\\api.svelte' })).toEqual(wrapped);
    expect(markup({ content, filename: '/repo/demo/src/lib/docs/ja/scripts.svelte' })).toEqual(wrapped);
    for (const filename of ['/repo/demo/src/lib/docs/en/api.svelte', '/repo/demo/src/lib/docs/ko/api.svelte', '/repo/demo/src/routes/+page.svelte', '/repo/demo/src/lib/docs/zh/nested/x.svelte', undefined]) {
      expect(markup({ content, filename }), String(filename)).toBeUndefined();
    }
  });

  it('reads the pages of both languages', () => {
    expect(PAGES.filter(({ name }) => name.startsWith('zh/')).length).toBeGreaterThan(10);
    expect(PAGES.filter(({ name }) => name.startsWith('ja/')).length).toBeGreaterThan(10);
  });

  it('adds lines to no page, so an error is still reported on the line it is on', () => {
    for (const { name, source } of PAGES) {
      expect(wrapPointsAfterMarks(source).split('\n').length, name).toBe(source.split('\n').length);
    }
  });

  it('touches no code sample of the pages it is added to', () => {
    for (const { name, source } of PAGES) {
      for (const sample of source.match(/<pre>[\s\S]*?<\/pre>/g) ?? []) expect(wrapPointsAfterMarks(sample), name).toBe(sample);
    }
  });

  it('finds the runs that did not wrap on the pages as they are written', () => {
    const api = PAGES.find(({ name }) => name === 'zh/api.svelte')!.source;
    expect(wrapPointsAfterMarks(api)).toContain('</code>、<wbr /><code>');
  });
});
