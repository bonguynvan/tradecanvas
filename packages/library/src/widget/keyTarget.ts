/**
 * Which widget the page's keyboard shortcuts go to when several (or a grid of
 * them) share a page: the one pressed last, else the one holding focus, else
 * the first on the page. Roots nest (a grid holds widgets): a press inside a
 * widget counts for it and for the grid around it, and a press on the grid's
 * own bar counts for the grid and for the chart it names (its active one), as
 * does the page's first widget being one of a grid's. A press anywhere else
 * on the page leaves the keys to the page.
 */
const roots: HTMLElement[] = [];
/** Each root's other parts: its layer of dialogs and menus, outside it in the page. */
const parts = new Map<HTMLElement, readonly HTMLElement[]>();
/** A root that holds others (a grid): the one of them its keys go to. */
const leads = new Map<HTMLElement, () => HTMLElement | null>();
let pressed: HTMLElement | null = null;

/** A press outside every widget and its parts: the widget pressed last no longer takes the keys. */
const onPagePress = (e: Event): void => {
  const target = e.target instanceof Node ? e.target : null;
  const inside = target !== null && roots.some((root) => root.contains(target) || parts.get(root)?.some((part) => part.contains(target)));
  if (!inside) pressed = null;
};

/** The innermost root that holds `node`: a chart, not the grid round it, whichever was registered first. */
function innermostRoot(node: Node): HTMLElement | null {
  let found: HTMLElement | null = null;
  for (const root of roots) {
    if (root.contains(node) && (found === null || found.contains(root))) found = root;
  }
  return found;
}

/** The root a grid names for its keys, when it is still on the page. */
function leadOf(root: HTMLElement): HTMLElement | null {
  const lead = leads.get(root)?.() ?? null;
  return lead?.isConnected ? lead : null;
}

/**
 * Follow presses in `root` and in `others` (its layer of dialogs and menus); returns the function that
 * stops it. A root that holds other roots gives `lead`: the one of them the keys go to when the press
 * or the focus is on its own parts, or on nothing.
 */
export function registerKeyRoot(root: HTMLElement, others: readonly HTMLElement[] = [], lead?: () => HTMLElement | null): () => void {
  // Capture order runs outer roots first, so the innermost press is kept.
  const onPress = () => { pressed = root; };
  const all = [root, ...others];
  for (const el of all) el.addEventListener('pointerdown', onPress, true);
  if (roots.length === 0) document.addEventListener('pointerdown', onPagePress, true);
  roots.push(root);
  parts.set(root, others);
  if (lead) leads.set(root, lead);
  return () => {
    for (const el of all) el.removeEventListener('pointerdown', onPress, true);
    const at = roots.indexOf(root);
    if (at >= 0) roots.splice(at, 1);
    parts.delete(root);
    leads.delete(root);
    if (roots.length === 0) document.removeEventListener('pointerdown', onPagePress, true);
    if (pressed === root) pressed = null;
  };
}

/**
 * Whether the page's shortcuts go to `root`. `strict` leaves out the
 * first-on-the-page fallback: for a key the page itself may want (Ctrl+S),
 * the widget must have been pressed or hold focus.
 */
export function isKeyTarget(root: HTMLElement, strict = false): boolean {
  let target: HTMLElement | null = pressed?.isConnected ? pressed : null;
  if (!target) {
    const active = document.activeElement;
    target = active ? innermostRoot(active) : null;
  }
  if (!target && !strict) {
    const first = roots.find((r) => r.isConnected) ?? null;
    // The first widget of a grid stands for the grid: its active chart, not its first.
    const around = first ? roots.find((r) => r !== first && leads.has(r) && r.contains(first)) : undefined;
    target = (around && leadOf(around)) ?? first;
  }
  if (target === null) return false;
  if (root.contains(target)) return true;
  // The grid's own bar was pressed, or holds focus: the chart it names takes the keys with it.
  const named = leadOf(target);
  return named !== null && root.contains(named);
}

/** Focus is in a text field (keys there are typing, not shortcuts). */
export function isTyping(): boolean {
  const active = document.activeElement as HTMLElement | null;
  return !!active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable);
}

/** Focus is in a dialog or a menu (the widget's or the page's): its keys are its own. */
export function inOverlay(): boolean {
  const active = document.activeElement;
  return active instanceof Element && active.closest('[role="dialog"], [aria-modal="true"], [role="menu"]') !== null;
}

/** `keyCode` of a key press that goes to an IME composing text. */
export const IME_KEY_CODE = 229;
