import { describe, expect, it } from 'vitest';
import type { IndicatorConfig, IndicatorDrawing, IndicatorOutput, IndicatorPluginHost } from '@tradecanvas/commons';
import { createScriptHandler, defineScript, scriptIndicator, scriptWorkerIndicator } from '../index.js';
import type { Script, ScriptInputs, ScriptWorkerLike } from '../index.js';
import { seededBars } from './bars.js';

const BARS = seededBars(30);

/** What a script in plain JS may give for a look, past what the types allow. */
const loose = (value: unknown) => value as never;

const looks = defineScript({
  id: 'looks',
  name: 'Looks',
  overlay: true,
  inputs: {},
  setup({ drawings }) {
    const draw = drawings();
    return (bar) => {
      if (bar.index !== 20) return;
      draw.label({ at: { bar: bar.index, value: bar.high }, text: 'High\n101.5', font: 'monospace', bold: true, italic: true });
      draw.label({ at: { bar: bar.index, value: bar.low }, text: 'odd', font: loose('Comic Sans MS, url(x)'), bold: loose('yes'), italic: loose(1) });
      draw.box({ from: { bar: 10, value: bar.high }, to: { bar: 20, value: bar.low }, text: 'A long note', textFont: 'monospace', textBold: true, textItalic: true, textWrap: true });
      const table = draw.table({ position: 'top-right', columns: 2, rows: 1 });
      table.cell(0, 0, { text: '1.25', font: 'monospace', bold: true, italic: true });
      table.cell(1, 0, { text: 'odd', font: loose({ family: 'x' }), bold: loose(1), italic: loose('true') });
      draw.box({ from: { bar: 1, value: bar.high }, to: { bar: 2, value: bar.low }, text: 'odd', textFont: loose('serif'), textBold: loose('1'), textItalic: loose(0), textWrap: loose('yes') });
    };
  },
});

/** A worker on this thread: what it is sent and what it answers go through a structured clone a task later, as a real one's do. */
class InProcessWorker implements ScriptWorkerLike {
  private listeners: ((event: MessageEvent) => void)[] = [];
  private readonly handle;

  constructor(scripts: readonly Script<ScriptInputs>[]) {
    this.handle = createScriptHandler(scripts, (message) => {
      const copy = structuredClone(message);
      queueMicrotask(() => { for (const listen of this.listeners) listen({ data: copy } as MessageEvent); });
    });
  }

  postMessage(message: unknown): void {
    const copy = structuredClone(message);
    queueMicrotask(() => this.handle(copy as never));
  }

  addEventListener(_type: 'message', listener: (event: MessageEvent) => void): void {
    this.listeners.push(listener);
  }

  terminate(): void {}
}

const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

const config: IndicatorConfig = { id: 'looks', instanceId: 'l1', params: {} };
const host: IndicatorPluginHost = { recompute: () => {} };
const drawingsOf = (out: IndicatorOutput) => out.drawings as IndicatorDrawing[];

describe("the look of a script's text", () => {
  it('goes with its labels, boxes and cells as the script gave it', () => {
    const [label, , box, table] = drawingsOf(scriptIndicator(looks).calculate(BARS, config));
    expect(label).toMatchObject({ kind: 'label', font: 'monospace', bold: true, italic: true });
    expect(box).toMatchObject({ kind: 'box', textFont: 'monospace', textBold: true, textItalic: true, textWrap: true });
    expect(table).toMatchObject({ kind: 'table', cells: [{ text: '1.25', font: 'monospace', bold: true, italic: true }, { text: 'odd' }] });
  });

  it('comes from a worker as it does on the page, and nothing that is not a look with it', async () => {
    const plugin = scriptWorkerIndicator(looks, { spawn: () => new InProcessWorker([looks]) });
    plugin.connect!(host);
    plugin.calculate(BARS, config);
    await settle();
    const [label, odd, box, table, oddBox] = drawingsOf(plugin.calculate(BARS, config));
    expect(label).toMatchObject({ kind: 'label', font: 'monospace', bold: true, italic: true });
    expect(box).toMatchObject({ kind: 'box', textFont: 'monospace', textBold: true, textItalic: true, textWrap: true });
    expect(table).toMatchObject({ kind: 'table', cells: [{ text: '1.25', font: 'monospace', bold: true, italic: true }, { text: 'odd' }] });
    // A face of the script's own choosing, or a flag that is not one, is left behind.
    expect(odd).toMatchObject({ kind: 'label', text: 'odd' });
    expect(odd).not.toHaveProperty('font');
    expect(odd).not.toHaveProperty('bold');
    expect(odd).not.toHaveProperty('italic');
    expect(oddBox).toMatchObject({ kind: 'box', text: 'odd' });
    for (const key of ['textFont', 'textBold', 'textItalic', 'textWrap']) expect(oddBox, key).not.toHaveProperty(key);
    const oddCell = (table as unknown as { cells: Record<string, unknown>[] }).cells[1];
    expect(oddCell).toMatchObject({ text: 'odd' });
    for (const key of ['font', 'bold', 'italic']) expect(oddCell, key).not.toHaveProperty(key);
  });
});
