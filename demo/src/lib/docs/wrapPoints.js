// A place to wrap in the docs pages written with no space between words.
//
// In Chinese and Japanese a list of code values is joined by marks alone
// (`'1x1'、'1x2'`), and a browser does not wrap between a closing mark and
// the quote a value starts with. A run of them stayed on one line as wide as
// it took, and the page scrolled sideways on a phone. A `<wbr>` after the
// mark is a place to wrap, where a reader of those languages expects one: no
// mark starts a line for it.

/** A mark a line may end on, right before a code value. */
const MARK_BEFORE_CODE = /([、，；：。）・／])(<code>)/g;
/** The docs pages of the languages written so, by their path on any system. */
const UNSPACED_DOCS = /[\\/]src[\\/]lib[\\/]docs[\\/](?:zh|ja)[\\/][^\\/]+\.svelte$/;

/**
 * The markup with a place to wrap after each closing mark that a code value follows.
 * @param {string} markup
 * @returns {string}
 */
export function wrapPointsAfterMarks(markup) {
  return markup.replace(MARK_BEFORE_CODE, '$1<wbr />$2');
}

/**
 * A Svelte preprocessor that adds those places to the Chinese and the Japanese docs pages.
 * @returns {{ name: string, markup(input: { content: string, filename?: string }): { code: string } | undefined }}
 */
export function wrapPoints() {
  return {
    name: 'docs-wrap-points',
    markup({ content, filename }) {
      if (!filename || !UNSPACED_DOCS.test(filename)) return undefined;
      return { code: wrapPointsAfterMarks(content) };
    },
  };
}
