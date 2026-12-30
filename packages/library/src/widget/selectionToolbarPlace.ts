import { browserStorage } from './pageEnv.js';

/** A place in the widget (px from its left and its top). */
export interface ToolbarPlace {
  left: number;
  top: number;
}

/** Where the place the selection toolbar was dragged to is kept, in this browser. */
const PLACE_KEY = 'tcw:selectionToolbarPlace';

/** The place kept, or null: none kept, storage refused, or what is there is no place. */
export function readToolbarPlace(): ToolbarPlace | null {
  try {
    const kept: unknown = JSON.parse(browserStorage()?.getItem(PLACE_KEY) ?? 'null');
    if (typeof kept !== 'object' || kept === null) return null;
    const { left, top } = kept as Record<string, unknown>;
    return typeof left === 'number' && typeof top === 'number' && Number.isFinite(left) && Number.isFinite(top) ? { left, top } : null;
  } catch {
    return null; // not JSON, or storage refused: the toolbar waits where it always does
  }
}

/** Keep `place`, or with null forget the one kept. */
export function writeToolbarPlace(place: ToolbarPlace | null): void {
  try {
    if (place) browserStorage()?.setItem(PLACE_KEY, JSON.stringify(place));
    else browserStorage()?.removeItem(PLACE_KEY);
  } catch { /* storage full or refused: the place lasts this page */ }
}
