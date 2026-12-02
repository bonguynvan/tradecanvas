import { lazyModule } from './lazyPart.js';

/**
 * The widget's dialogs whose code loads when one is first opened, or when the page has a moment
 * to spare once the chart is up. Shared by every widget on the page: loaded once, built per widget.
 */
export const DIALOGS = {
  settings: lazyModule(() => import('./WidgetSettings.js')),
  indicatorSettings: lazyModule(() => import('./WidgetIndicatorSettings.js')),
  drawingSettings: lazyModule(() => import('./WidgetDrawingSettings.js')),
  goToDate: lazyModule(() => import('./WidgetGoToDate.js')),
  hotkeySheet: lazyModule(() => import('./WidgetHotkeySheet.js')),
  indicatorPicker: lazyModule(() => import('./WidgetIndicatorPicker.js')),
  commandPalette: lazyModule(() => import('./WidgetCommandPalette.js')),
  symbolSearch: lazyModule(() => import('./WidgetSymbolSearch.js')),
  alertsPanel: lazyModule(() => import('./WidgetAlertsPanel.js')),
  objectTree: lazyModule(() => import('./WidgetObjectTree.js')),
  accountPanel: lazyModule(() => import('./WidgetAccountPanel.js')),
  symbolInfo: lazyModule(() => import('./WidgetSymbolInfo.js')),
  tape: lazyModule(() => import('./WidgetTape.js')),
  orderTicket: lazyModule(() => import('./WidgetOrderTicket.js')),
  depthLadder: lazyModule(() => import('./WidgetDepthLadder.js')),
};

/** A dialog's or a panel's name among those whose code loads when first opened. */
export type DialogName = keyof typeof DIALOGS;

/** The dialogs every widget has; the panels are a widget's when it was made with them. */
export const BASE_DIALOGS: readonly DialogName[] = [
  'settings', 'indicatorSettings', 'drawingSettings', 'goToDate', 'hotkeySheet', 'indicatorPicker', 'commandPalette', 'symbolSearch',
];

/** Loads the code of the dialogs and panels named; a failure is left for the part to report when it is opened. */
export async function preloadParts(names: readonly DialogName[]): Promise<void> {
  await Promise.all(names.map((name) => DIALOGS[name].load().catch(() => null)));
}

/** Loads the code of every dialog and panel. Takes no arguments: tests hand it to `beforeAll`. */
export function preloadDialogs(): Promise<void> {
  return preloadParts(Object.keys(DIALOGS) as DialogName[]);
}
