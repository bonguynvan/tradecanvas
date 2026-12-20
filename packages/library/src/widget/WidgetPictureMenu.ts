import { WidgetContextMenu, type ContextMenuEntry } from './WidgetContextMenu.js';
import type { Translator } from './i18n.js';

/** What the camera's menu reads of the widget, and asks of it. */
export interface PictureMenuHost {
  /** Where the menu opens (the widget's root). */
  root: HTMLElement;
  t: Translator;
  /** Whether copying the picture is switched on. */
  canCopy: () => boolean;
  /** The keys that save the picture at once, where they work ("Alt+S"): written beside Save image. */
  saveKeys: () => string | undefined;
  save: () => void;
  copy: () => void;
  print: () => void;
  pdf: () => void;
}

/**
 * The toolbar camera's menu: save the chart as an image, copy it, print it or
 * save it as a PDF. The camera saved a file at once and said nothing, so a
 * press seemed to do nothing, and copying it was in the command palette only.
 */
export class WidgetPictureMenu {
  private menu: WidgetContextMenu | null = null;

  constructor(private readonly host: PictureMenuHost) {}

  /** Open under `anchor`, or close it when it is open. */
  toggle(anchor: HTMLElement): void {
    if (this.menu?.isOpen()) {
      this.menu.close();
      return;
    }
    const { t } = this.host;
    this.menu ??= new WidgetContextMenu(this.host.root, t('toolbar.screenshot'));
    const entries: ContextMenuEntry[] = [{ id: 'save', label: t('grid.picture.save'), icon: 'download', shortcut: this.host.saveKeys() }];
    if (this.host.canCopy()) entries.push({ id: 'copy', label: t('grid.picture.copy'), icon: 'copy' });
    entries.push(
      { id: 'print', label: t('grid.picture.print'), icon: 'printer' },
      { id: 'pdf', label: t('grid.picture.pdf'), icon: 'file' },
    );
    this.menu.openUnder(entries, anchor, (id) => this.take(id));
  }

  destroy(): void {
    this.menu?.destroy();
    this.menu = null;
  }

  private take(id: string): void {
    if (id === 'save') this.host.save();
    else if (id === 'copy') this.host.copy();
    else if (id === 'print') this.host.print();
    else if (id === 'pdf') this.host.pdf();
  }
}
