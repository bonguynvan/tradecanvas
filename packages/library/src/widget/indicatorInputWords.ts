import type { IndicatorDescriptor } from '@tradecanvas/commons';
import { englishSwitchWords, indicatorChipLabel, type SwitchWords } from '../indicatorLabel.js';
import { EN_MESSAGES, fill, type MessageKey, type Translator } from './i18n.js';
import { compareIndicatorLabel } from './widgetCompare.js';

/**
 * Words for an indicator's inputs in the widget's language: an input named
 * `anchor` is `indicatorInput.anchor`, its choice `'week'` is
 * `indicatorInput.anchor.week`. Only inputs the widget has words for; any
 * other keeps its own label and its values as they are.
 */

/** Whether the widget has a message under `key`, one built from an input's name. */
function isMessageKey(key: string): key is MessageKey {
  return Object.prototype.hasOwnProperty.call(EN_MESSAGES, key);
}

/** An input's label in the widget's language, or null for one it has no word for. */
export function inputLabel(name: string, t: Translator): string | null {
  const key = `indicatorInput.${name}`;
  return isMessageKey(key) ? t(key) : null;
}

/** A choice of an input in the widget's language, or null for one it has no word for. */
export function choiceLabel(name: string, choice: string | number, t: Translator): string | null {
  const key = `indicatorInput.${name}.${choice}`;
  return isMessageKey(key) ? t(key) : null;
}

/** An indicator on the chart, as the widget names it. */
export interface NamedIndicator {
  id: string;
  params: Record<string, unknown>;
  descriptor: Pick<IndicatorDescriptor, 'defaultConfig' | 'shortName' | 'inputs'>;
}

/**
 * A switch away from its default in the widget's language: its word
 * (`indicatorSwitch.<name>`, else the English one) when on, and that word
 * in `indicatorSwitch.off` when off.
 */
export function switchWordsIn(t: Translator): SwitchWords {
  return (name, spec, on) => {
    const key = `indicatorSwitch.${name}`;
    const word = isMessageKey(key) ? t(key) : englishSwitchWords(name, spec, true);
    return on ? word : fill(t('indicatorSwitch.off'), { name: word });
  };
}

/**
 * The indicator's name in the legend, the chips and the Objects panel: its
 * chip label ('EMA 21'), then the word for each choice off its default (the
 * indicator's own label for it, else the widget's), so two read apart
 * ('VWAP', 'VWAP Week'). The CSV column keeps the chip label.
 */
export function widgetIndicatorLabel(ind: NamedIndicator, t: Translator, mainSymbol = ''): string {
  // One that reads another symbol is named as the compare dialog added it: see compareIndicatorLabel.
  const compare = compareIndicatorLabel(ind, t, mainSymbol);
  if (compare !== null) return compare;
  const { defaultConfig, shortName, inputs } = ind.descriptor;
  const words = Object.entries(inputs ?? {}).flatMap(([name, spec]) => {
    const value = ind.params[name];
    if (!spec.options || (typeof value !== 'string' && typeof value !== 'number') || value === defaultConfig[name]) return [];
    const own = spec.options.find((option) => option !== null && typeof option === 'object' && String(option.value) === String(value));
    return (typeof own === 'object' ? own.label : undefined) ?? choiceLabel(name, value, t) ?? [];
  });
  return [indicatorChipLabel(ind.id, ind.params, defaultConfig, shortName, inputs, switchWordsIn(t)), ...words].join(' ');
}

/**
 * Where an indicator's own name ends in its label, the inputs after it: 3 in "EMA 21". The whole
 * label for one on another symbol, whose ticker is as much its name.
 */
export function indicatorNameLength(ind: NamedIndicator, label: string): number {
  const name = ind.descriptor.shortName ?? ind.id.toUpperCase();
  const readsSymbol = typeof ind.params.symbol === 'string' && ind.params.symbol !== '';
  return !readsSymbol && label.startsWith(`${name} `) ? name.length : label.length;
}
