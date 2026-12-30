/**
 * The page's answer to "is the main pointer a finger", asked once: its `matches` follows the
 * screen. The legend asks at every frame it draws, and a query asked anew each time is parsed anew.
 * `asked` is the page's `matchMedia` it came from, so one put in its place (a test's) is asked again.
 */
let coarseQuery: { asked: typeof matchMedia; list: { readonly matches: boolean } } | null = null;

/** Whether the screen's main pointer is a finger: a touch screen. False where there is no page to ask. */
export const coarsePointer = (): boolean => {
  if (typeof matchMedia !== 'function') return false;
  if (coarseQuery?.asked !== matchMedia) coarseQuery = { asked: matchMedia, list: matchMedia('(pointer: coarse)') };
  return coarseQuery.list.matches;
};
