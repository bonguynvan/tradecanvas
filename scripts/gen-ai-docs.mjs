// Docs that AI tools and the docs site read, generated from the code so they
// cannot drift from it:
//   demo/src/lib/generated/indicators.json        the docs site's indicator catalog
//   skills/tradecanvas/references/indicators.md   the agent skill's indicator reference
//   skills/tradecanvas/references/style-keys.md   every style key and its kind
//   skills/tradecanvas/references/events.md       every chart event, its payload and when it comes
//   skills/tradecanvas/references/api.md          every public method of Chart, ChartWidget and ChartWidgetGrid
//   packages/commons/src/types/builtInIndicators.ts  their ids, inputs and lines as types
//                                                 (build again after it changes)
//   packages/core/src/indicators/builtInCatalog.ts   their descriptors, and where each one's code is,
//                                                 for a chart that loads it when first added
//                                                 (build again after it changes)
//   demo/static/llms.txt, demo/static/llms-full.txt
//   packages/library/README.md                    the npm page: the root README, links made absolute
//   packages/mcp/src/catalog.json                 what the MCP server answers from (scripts/mcp-catalog.mjs)
//
//   node scripts/gen-ai-docs.mjs           write them (after `pnpm build`)
//   node scripts/gen-ai-docs.mjs --check   fail if any is out of date
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { buildMcpCatalog } from './mcp-catalog.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://tradecanvas.dev';
const REPO = 'https://github.com/bonguynvan/tradecanvas';
const check = process.argv.includes('--check');

const core = await import(pathToFileURL(join(ROOT, 'packages/core/dist/index.js')).href);
const commons = await import(pathToFileURL(join(ROOT, 'packages/commons/dist/index.js')).href);
const engine = new core.IndicatorEngine();
core.registerBuiltInIndicators(engine);
const descriptors = engine.getAvailableIndicators();
/** Each built-in's own input specs, for what it declares beyond its kind. */
const specs = new Map(descriptors.map((d) => [d.id, d.inputs ?? {}]));

/**
 * The catalog: each built-in indicator's id, name, group, inputs (each with
 * the kind of value it takes and its limits, as the settings dialog reads
 * them), lines and levels.
 */
const catalog = descriptors.map((d) => ({
  id: d.id,
  name: d.name,
  shortName: d.shortName ?? d.id.toUpperCase(),
  placement: d.placement,
  category: core.indicatorCategory(d),
  params: d.defaultConfig,
  inputs: Object.fromEntries(core.describeInputs(d).map(({ name, default: _, ...input }) => [name, input])),
  plots: (d.plots ?? []).map((p) => ({ key: p.key, title: p.title, kind: p.kind ?? 'line' })),
  ...(d.levels?.length ? { levels: d.levels } : {}),
  ...(d.scale ? { scale: d.scale } : {}),
}));

/**
 * A built-in input's type: one of its choices (offered as you type, any text
 * still taken, as it was), on or off, a number, or text (a price or a line too).
 */
function inputType(input) {
  if (input.kind === 'choice') return `${input.options.map((o) => `'${o}'`).join(' | ')} | (string & {})`;
  if (input.kind === 'boolean') return 'boolean';
  return input.kind === 'int' || input.kind === 'number' ? 'NumberParam' : 'string';
}

/** What an input's note says: its label, its range, where a source may come from, and its default. */
function inputNote(value, input, spec = {}) {
  const parts = [];
  if (input.label) parts.push(`${input.label}.`);
  if (input.kind === 'source') parts.push("A price (`'close'`, `'hl2'` …) or another indicator's line (`indicatorSource(instanceId, key)`).");
  // The step is said only when the indicator declares one: a whole number steps by 1 anyway.
  const range = [input.min != null && `at least ${input.min}`, input.max != null && `at most ${input.max}`, spec.step != null && `in steps of ${spec.step}`]
    .filter(Boolean).join(', ');
  if (input.kind === 'int') parts.push(range ? `A whole number, ${range}.` : 'A whole number.');
  else if (range) parts.push(`${range[0].toUpperCase()}${range.slice(1)}.`);
  parts.push(`Default ${typeof value === 'string' ? `\`'${value}'\`` : value}.`);
  return parts.join(' ');
}

/** `BuiltInIndicators`: each built-in's inputs and lines as types, for `addIndicator` and an editor's hints. */
/**
 * The built-ins as a chart lists them before their code is in: each one's descriptor, and the
 * module its class comes from, read from builtInFactories.ts in the order the registry has them.
 */
function builtInCatalogTs() {
  const factories = readFileSync(join(ROOT, 'packages/core/src/indicators/builtInFactories.ts'), 'utf8');
  const modules = new Map();
  for (const [, names, from] of factories.matchAll(/import \{([^}]+)\} from '(\.\/[^']+)';/g)) {
    for (const name of names.split(',').map((n) => n.trim()).filter((n) => n && !n.startsWith('type '))) modules.set(name, from);
  }
  const classes = [...factories.slice(factories.indexOf('BUILT_IN_FACTORIES')).matchAll(/\(\) => new (\w+)\(\)/g)].map((m) => m[1]);
  if (classes.length !== descriptors.length) throw new Error(`builtInFactories.ts makes ${classes.length} indicators, the registry has ${descriptors.length}`);
  const indent = (text, by) => text.split('\n').join(`\n${' '.repeat(by)}`);
  const out = [
    '// Generated by scripts/gen-ai-docs.mjs from builtInFactories.ts and the indicators. Do not edit by hand.',
    "import type { IndicatorDescriptor, IndicatorPlugin } from '@tradecanvas/commons';",
    '',
    '/** A built-in indicator as a chart lists it before its code is in: what it is, and where its code is. */',
    'export interface BuiltInEntry {',
    '  readonly descriptor: IndicatorDescriptor;',
    '  /** Its code, loaded the first time it is asked for: a new instance of it. */',
    '  readonly load: () => Promise<IndicatorPlugin>;',
    '}',
    '',
    '/** Every built-in indicator, in the order the chart lists them. */',
    'export const BUILT_IN_CATALOG: readonly BuiltInEntry[] = [',
  ];
  descriptors.forEach((descriptor, i) => {
    const name = classes[i];
    const from = modules.get(name);
    if (!from) throw new Error(`builtInFactories.ts makes ${name} but imports it from nowhere`);
    out.push('  {');
    out.push(`    descriptor: ${indent(JSON.stringify(descriptor, null, 2), 4)},`);
    out.push(`    load: () => import('${from}').then((m) => new m.${name}()),`);
    out.push('  },');
  });
  out.push('];', '');
  return out.join('\n');
}

function indicatorTypes() {
  const out = [
    '// Generated by scripts/gen-ai-docs.mjs from the indicator registry. Do not edit by hand.',
    "import type { NumberParam } from './indicator.js';",
    '',
    '/**',
    ` * The ${catalog.length} built-in indicators, by id: the inputs`,
    ' * `chart.addIndicator(id, params)` takes, each optional (its default in its',
    ' * note), and the keys of the lines it draws, as',
    ' * `chart.getIndicatorOutput(instanceId)` and `indicatorSource(instanceId, key)`',
    " * name them (an output may hold a few more, such as Supertrend's `trend`).",
    ' * The chart adds five that read other symbols, `compareSymbol` (on the',
    ' * price pane), `compareSymbolPane` (in a pane of its own), `spread`,',
    ' * `correlation` and `correlationlog`; they take any inputs.',
    ' */',
    'export interface BuiltInIndicators {',
  ];
  for (const ind of catalog) {
    const where = ind.placement === 'overlay' ? 'on the price pane' : 'in a pane of its own';
    const lines = ind.plots.map((p) => `\`${p.key}\` (${p.title})`).join(', ');
    const levels = ind.levels?.length ? ` Levels at ${ind.levels.join(', ')}.` : '';
    out.push(`  /** ${ind.name}, ${where}. ${lines ? `Lines: ${lines}.` : 'No lines.'}${levels} */`);
    out.push(`  ${ind.id}: {`);
    const params = Object.entries(ind.params);
    out.push(params.length ? '    params: {' : '    params: {};');
    for (const [key, value] of params) {
      const input = ind.inputs[key];
      out.push(`      /** ${inputNote(value, input, specs.get(ind.id)?.[key])} */`);
      out.push(`      ${key}?: ${inputType(input)};`);
    }
    if (params.length) out.push('    };');
    out.push(`    lines: ${ind.plots.length ? ind.plots.map((p) => `'${p.key}'`).join(' | ') : 'never'};`);
    out.push('  };');
  }
  out.push('}', '');
  return out.join('\n');
}

/** What a style key's kind takes, as the reference says it. */
const STYLE_VALUES = {
  color: 'a CSS colour',
  lineStyle: "`'solid'`, `'dashed'` or `'dotted'`",
  width: 'a width, px',
  boolean: '`true` or `false`',
};

/** The skill's list of every style key, grouped by the part of the chart it styles. */
function styleKeysMarkdown() {
  const groups = new Map();
  for (const [key, kind] of Object.entries(commons.CHART_STYLE_KEYS)) {
    const [head, second] = key.split('.');
    const group = head === 'series' ? `series.${second}` : head;
    groups.set(group, [...(groups.get(group) ?? []), [key, kind]]);
  }
  return [
    '<!-- Generated by scripts/gen-ai-docs.mjs from CHART_STYLE_KEYS. Do not edit by hand. -->',
    '',
    '# Style keys',
    '',
    `${Object.keys(commons.CHART_STYLE_KEYS).length} keys, each one part of the chart's look apart from its theme:`,
    "`chart.applyOverrides({ 'grid.vertical.visible': false })`, `overrides` in the chart's options, or the",
    "React/Vue/Svelte `overrides` prop. A value sets a key and `null` takes it away. `CHART_STYLE_KEYS`, exported",
    'from `@tradecanvas/chart`, holds them with their kinds; `chart.getStyleValue(key)` is what one resolves to now.',
    '',
    '- **Candles**: `series.candlestick.upColor` and `downColor` colour the bodies, and the wicks with them;',
    '  `wickUpColor` and `wickDownColor` give the wicks colours of their own.',
    '- **Other chart types** (`series.<type>.*`) take their up and down colours from `series.candlestick.*`',
    "  when they have none, line colours and widths from `series.line.*`, area fills from `series.area.*`,",
    "  then from the theme.",
    '- Values: ' + Object.entries(STYLE_VALUES).map(([kind, text]) => `${kind} is ${text}`).join('; ') + '.',
    '',
    ...[...groups].flatMap(([group, keys]) => [
      `## ${group}`,
      '',
      '| Key | Kind |',
      '|---|---|',
      ...keys.map(([key, kind]) => `| \`${key}\` | ${kind} |`),
      '',
    ]),
  ].join('\n');
}

/**
 * Every chart event, read from `ChartEventMap` in the source: its name, the
 * fields of its payload and the note above it, so the list can't miss one.
 */
function eventsMarkdown() {
  const file = join(ROOT, 'packages/commons/src/types/events.ts');
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const declared = new Map();
  source.forEachChild((node) => {
    if ((ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && node.name) declared.set(node.name.text, node);
  });
  // A payload type's note starts by naming its event: the table names it already.
  const note = (node) => (node.jsDoc ?? []).map((doc) => ts.getTextOfJSDocComment(doc.comment) ?? '').join(' ').replace(/\s+/g, ' ').trim().replace(/^Payload for `\w+`[.:]\s*/, '');
  /** A payload as its fields: `{ a, b? }` for an object type, written or named in this file; the type as written otherwise. */
  const fieldsOf = (members) => `{ ${members.filter(ts.isPropertySignature).map((m) => m.name.getText(source) + (m.questionToken ? '?' : '')).join(', ')} }`;
  const payload = (type) => {
    if (ts.isTypeLiteralNode(type)) return type.members.length ? fieldsOf(type.members) : '—';
    // One of several shapes: each shown by its fields.
    if (ts.isUnionTypeNode(type)) return type.types.map(payload).join(' | ');
    const written = type.getText(source).replace(/\s+/g, ' ');
    if (written === 'Record<string, never>') return '—';
    const named = ts.isTypeReferenceNode(type) ? declared.get(type.typeName.getText(source)) : undefined;
    if (named && ts.isInterfaceDeclaration(named) && !named.heritageClauses) return fieldsOf(named.members);
    if (named && ts.isTypeAliasDeclaration(named) && (ts.isTypeLiteralNode(named.type) || ts.isUnionTypeNode(named.type))) return payload(named.type);
    return written;
  };
  const map = declared.get('ChartEventMap');
  if (!map) throw new Error('ChartEventMap not found in events.ts');
  const rows = map.members.filter(ts.isPropertySignature).map((m) => {
    const name = m.name.getText(source);
    const named = ts.isTypeReferenceNode(m.type) ? declared.get(m.type.typeName.getText(source)) : undefined;
    // The event's own note when it has one: a payload type's note mostly says the same again.
    const text = note(m) || (named ? note(named) : '');
    return `| \`${name}\` | \`${cell(payload(m.type))}\` | ${cell(text)} |`;
  });
  return [
    '<!-- Generated by scripts/gen-ai-docs.mjs from ChartEventMap. Do not edit by hand. -->',
    '',
    '# Chart events',
    '',
    `${rows.length} events. \`chart.on(name, (e) => …)\` gives \`e.payload\`, typed by \`ChartEventMap\`; \`chart.off(name, listener)\``,
    'takes one away. The payload is shown by its fields (`?`: not always there); the note says when the event comes.',
    'The published types say more about each field.',
    '',
    '| Event | Payload | When |',
    '|---|---|---|',
    ...rows,
    '',
  ].join('\n');
}

/** A note's first sentence: what a list of hundreds of methods has room for. */
function firstSentence(text) {
  const flat = text.replace(/```[\s\S]*?```/g, '').replace(/\s+/g, ' ').trim();
  // Not at an abbreviation's stop: `e.g.`, `i.e.`, `etc.`, `vs.`.
  const end = flat.search(/(?<!\b(?:e\.g|i\.e|etc|vs))[.](\s|$)/);
  return end < 0 ? flat : flat.slice(0, end + 1);
}

/**
 * Every public method of the classes a page uses, read from their source:
 * the signature and the first sentence of the note above it. The docs pages
 * explain the parts; this is the list that misses none.
 */
function apiMarkdown() {
  const classes = [
    ['Chart', 'packages/library/src/Chart.ts', 'The chart: `new Chart(host, options)`.'],
    ['ChartWidget', 'packages/library/src/widget/ChartWidget.ts', 'The chart with its toolbar, panels and dialogs: `new ChartWidget(host, options)`. `widget.getChart()` is its `Chart`.'],
    ['ChartWidgetGrid', 'packages/library/src/widget/ChartWidgetGrid.ts', 'Several widgets in a grid: `new ChartWidgetGrid(host, options)`.'],
  ];
  const sections = classes.map(([name, rel, intro]) => {
    const file = join(ROOT, rel);
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    let cls = null;
    source.forEachChild((node) => { if (ts.isClassDeclaration(node) && node.name?.text === name) cls = node; });
    if (!cls) throw new Error(`class ${name} not found in ${rel}`);
    const hidden = (m) => (ts.getCombinedModifierFlags(m) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) !== 0
      || ts.isPrivateIdentifier(m.name) || (m.jsDoc ?? []).some((d) => (d.tags ?? []).some((t) => t.tagName.text === 'internal'));
    const seen = new Set();
    const rows = [];
    for (const m of cls.members) {
      const getter = ts.isGetAccessorDeclaration(m);
      if (!(ts.isMethodDeclaration(m) || getter) || hidden(m)) continue;
      const isStatic = (ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static) !== 0;
      const method = (isStatic ? `${name}.` : '') + m.name.getText(source);
      // Overloads: the first one written, once.
      if (seen.has(method)) continue;
      seen.add(method);
      const params = m.parameters.map((p) => p.name.getText(source).replace(/^_/, '') + (p.questionToken || p.initializer ? '?' : '')).join(', ');
      // The note right above it: a one-line note further up (a feature switch's guard) is not what it does.
      const last = (m.jsDoc ?? []).at(-1);
      const doc = last ? ts.getTextOfJSDocComment(last.comment) ?? '' : '';
      const deprecated = (m.jsDoc ?? []).some((d) => (d.tags ?? []).some((t) => t.tagName.text === 'deprecated'));
      const text = (deprecated ? '**Deprecated.** ' : '') + firstSentence(doc);
      rows.push(`| \`${getter ? method : `${method}(${params})`}\` | ${cell(text)} |`);
    }
    return [`## ${name}`, '', intro, '', '| Method | What it does |', '|---|---|', ...rows, ''].join('\n');
  });
  return [
    '<!-- Generated by scripts/gen-ai-docs.mjs from the classes\' source. Do not edit by hand. -->',
    '',
    '# API: every method',
    '',
    'Each public method and getter, with the first sentence of its note (`?`: an argument that may be left out; `Class.name`: called on the class). The published',
    'types have the whole note and the types of each argument; SKILL.md and the docs say how the parts fit together.',
    '',
    ...sections,
  ].join('\n');
}

const cell = (s) => String(s).replace(/\|/g, '\\|');
const paramsText = (params) => Object.entries(params).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ') || '—';
const sourceNote = (ind) => (Object.values(ind.inputs).some((i) => i.kind === 'source') ? ' ✓' : '');

function indicatorsMarkdown() {
  const section = (placement, title, blurb) => {
    const rows = catalog.filter((i) => i.placement === placement);
    return [
      `## ${title} (${rows.length})`,
      '',
      blurb,
      '',
      '| id | Name | Default params | Lines (key: title) | Levels | Source |',
      '|---|---|---|---|---|---|',
      ...rows.map((i) => `| \`${i.id}\` | ${cell(i.name)} | ${cell(paramsText(i.params))} | ${cell(i.plots.map((p) => `${p.key}: ${p.title}`).join(', ') || '—')} | ${i.levels?.join(', ') ?? '—'} |${sourceNote(i)} |`),
      '',
    ].join('\n');
  };
  return [
    '<!-- Generated by scripts/gen-ai-docs.mjs from the indicator registry. Do not edit by hand. -->',
    '',
    '# Built-in indicators',
    '',
    `${catalog.length} indicators. Add one with \`chart.addIndicator(id, params)\`; params you leave out take the defaults below.`,
    'An indicator\'s values at bar `i` are `chart.getIndicatorOutput(instanceId).series[i]`, an object keyed by the line keys listed here. Read them after `await chart.whenIndicatorsReady()`: at once in 3.x, it waits from 4.0 for the code a built-in loads when first added.',
    '"Source ✓" means it has a `source` input: a price (`close`, `open`, `high`, `low`, `hl2`, `hlc3`, `ohlc4`, `hlcc4`) or another indicator\'s line (`indicatorSource(instanceId, key)`).',
    '',
    section('overlay', 'On the price pane', 'Drawn over the candles, on the price scale.'),
    section('panel', 'In a pane of their own', 'Drawn in a pane under the chart (`addIndicator(id, params, \'bottom\' | \'top\')`), with their own scale and levels.'),
  ].join('\n');
}

function llmsTxt() {
  return [
    '# TradeCanvas',
    '',
    '> Trading chart library for the web, drawn with Canvas 2D or WebGL (TypeScript, no runtime dependencies): candlestick, Heikin-Ashi, Renko and other chart types, '
      + `${catalog.length} indicators, drawing tools, live exchange feeds, orders and positions on the chart, alerts, replay and backtesting. `
      + 'npm: @tradecanvas/chart (Chart and the ChartWidget UI), @tradecanvas/react, @tradecanvas/vue, @tradecanvas/svelte, @tradecanvas/analytics, @tradecanvas/script (indicators written bar by bar).',
    '',
    'Use `ChartWidget` (`@tradecanvas/chart/widget`) for a complete trading UI, or `Chart` (`@tradecanvas/chart`) to build your own around it. '
      + 'Both need a sized DOM element and run in the browser only.',
    '',
    '## Docs',
    '',
    `- [Getting started](${SITE}/docs/getting-started): install, the widget, the headless chart`,
    `- [Moving to 2.0](${SITE}/docs/migration): from 1.x: the new default look and the option that keeps the old one, each removed name and what to use, what changed without a name changing`,
    `- [Moving to 3.0](${SITE}/docs/migration-3): from 2.x, while 3.0 is in development: each behaviour that changed and the option that keeps the old one`,
    `- [Moving from TradingView](${SITE}/docs/from-tradingview): an app on TradingView's charting library or Lightweight Charts: its datafeed kept as it is (feedFromJsApi, udfFeed for a UDF server), the MCP tools that map its options, featuresets, overrides, studies, drawings and methods, what changes and what does not carry over`,
    `- [API reference](${SITE}/docs/api): Chart and ChartWidget methods, options and events`,
    `- [Indicators](${SITE}/docs/indicators): every built-in indicator with its id, inputs and lines`,
    `- [Styling](${SITE}/docs/styling): the widget's look as tokens: the Print (default, kept to the golden ratio), Studio, Terminal, Capsule and Desk presets, your own theme, CSS variables`,
    `- [Customization](${SITE}/docs/customization): every way to customise: themes, looks, style overrides, the widget's ${mcpCatalog.widgetFeatures.length} feature switches, your own toolbar, sidebar, status bar, menu entries and shortcuts, your own CSS`,
    `- [Chart types](${SITE}/docs/chart-types): candlestick, Heikin-Ashi, Renko, Kagi, point & figure and more`,
    `- [Drawing tools](${SITE}/docs/drawing-tools): trend lines, Fibonacci, Gann, patterns, text`,
    `- [Realtime and replay](${SITE}/docs/realtime): data adapters (Binance, Coinbase, Bybit, Kraken, WebSocket, polling) and replay`,
    `- [Trading](${SITE}/docs/trading): orders, positions, brackets and execution adapters on the chart`,
    `- [Frameworks](${SITE}/docs/frameworks): React, Vue and Svelte components`,
    `- [Plugins](${SITE}/docs/plugins): custom indicators, drawings and chart types`,
    `- [Analytics](${SITE}/docs/analytics): strategy backtester and risk metrics`,
    '',
    '## Install for the user',
    '',
    "If you are an agent asked to install TradeCanvas, do only the steps below. Say what each command will run and wait for the user to confirm the scope first. Installing changes none of the user's code: add a chart only when asked.",
    '',
    "1. The package, with the project's own package manager: `npm install @tradecanvas/chart`, and `@tradecanvas/react`, `@tradecanvas/vue` or `@tradecanvas/svelte` beside it for a component in that framework.",
    '2. The agent skill, which teaches the API and the rules that avoid most bugs. In Claude Code: `/plugin marketplace add bonguynvan/tradecanvas`, then `/plugin install tradecanvas@tradecanvas`. In other agents: `npx skills add bonguynvan/tradecanvas`, for this project, or with `-g` for every project; `-a <agent>` picks the agent (`claude-code`, `cursor`, `codex`, `github-copilot`…).',
    `3. Optional, the MCP server, which looks names up in the library's catalog and checks options: \`claude mcp add tradecanvas -- npx -y @tradecanvas/mcp\` (other clients: ${SITE}/docs/getting-started#ai).`,
    '',
    '## Agent skill',
    '',
    `- [SKILL.md](${REPO}/blob/main/skills/tradecanvas/SKILL.md): how to build with TradeCanvas, the rules that avoid most bugs, worked examples`,
    `- [Indicator reference](${REPO}/blob/main/skills/tradecanvas/references/indicators.md): ids, default params, lines and levels`,
    `- [Recipes](${REPO}/blob/main/skills/tradecanvas/references/recipes.md): live data, custom adapters, indicators on indicators, custom indicators, layouts`,
    `- [Events](${REPO}/blob/main/skills/tradecanvas/references/events.md): every chart event, its payload and when it comes`,
    `- [API](${REPO}/blob/main/skills/tradecanvas/references/api.md): every method of Chart, ChartWidget and ChartWidgetGrid`,
    '',
    '## Optional',
    '',
    `- [Everything in one file](${SITE}/llms-full.txt): the library README, the skill and its references`,
    `- [Source](${REPO})`,
    '',
  ].join('\n');
}

/**
 * The README npm shows: the root one, with its relative links and images made
 * absolute, since npm has no repository to resolve them against.
 */
function npmReadme() {
  const RAW = 'https://raw.githubusercontent.com/bonguynvan/tradecanvas/main';
  const ABSOLUTE = /^([a-z][a-z0-9+.-]*:|#|\/\/)/i;
  const absolute = (url) => {
    if (ABSOLUTE.test(url)) return url;
    const path = url.replace(/^\.?\//, '');
    if (/\.(png|jpe?g|gif|svg|webp)$/i.test(path.split(/[?#]/)[0])) return `${RAW}/${path}`;
    return `${REPO}/${path.endsWith('/') ? 'tree' : 'blob'}/main/${path}`;
  };
  // Link targets `](url)` (with an optional <> and title) and src/href attributes.
  const LINK = /\]\((<?)([^)\s>]+)(>?)(\s+"[^"]*")?\)/g;
  const ATTR = /(?<![\w-])(src|href)="([^"]+)"/g;
  const rewrite = (text) => text
    .replace(LINK, (_, lt, url, gt, title = '') => `](${lt}${absolute(url)}${gt}${title})`)
    .replace(ATTR, (_, attr, url) => `${attr}="${absolute(url)}"`);
  // Code (fenced blocks, inline spans) is left as written: `handlers[type](event)` isn't a link.
  const CODE = /(```[\s\S]*?```|`[^`\n]*`)/;
  const prose = (md) => md.split(CODE).filter((_, i) => i % 2 === 0).join('\n');
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
  const out = readme.split(CODE).map((part, i) => (i % 2 ? part : rewrite(part))).join('');
  const left = [...prose(out).matchAll(LINK)].map((m) => m[2])
    .concat([...prose(out).matchAll(ATTR)].map((m) => m[2]))
    .filter((url) => !ABSOLUTE.test(url));
  if (left.length) throw new Error(`relative links left in the npm README: ${left.join(', ')}`);
  return out;
}

function llmsFullTxt(indicatorsMd, eventsMd, readmeMd) {
  const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n').trim();
  const part = (title, body) => `\n\n${'='.repeat(78)}\n${title}\n${'='.repeat(78)}\n\n${body}`;
  return [
    llmsTxt().trim(),
    part('skills/tradecanvas/SKILL.md', read('skills/tradecanvas/SKILL.md')),
    part('skills/tradecanvas/references/recipes.md', read('skills/tradecanvas/references/recipes.md')),
    part('skills/tradecanvas/references/indicators.md', indicatorsMd.trim()),
    part('skills/tradecanvas/references/events.md', eventsMd.trim()),
    part('packages/library/README.md', readmeMd.trim()),
  ].join('') + '\n';
}

const mcpCatalog = await buildMcpCatalog(ROOT, catalog);
const indicatorsMd = indicatorsMarkdown();
const eventsMd = eventsMarkdown();
const readmeMd = npmReadme();
const outputs = [
  ['demo/src/lib/generated/indicators.json', JSON.stringify(catalog, null, 2) + '\n'],
  ['skills/tradecanvas/references/indicators.md', indicatorsMd],
  ['skills/tradecanvas/references/style-keys.md', styleKeysMarkdown()],
  ['skills/tradecanvas/references/events.md', eventsMd],
  ['skills/tradecanvas/references/api.md', apiMarkdown()],
  ['packages/commons/src/types/builtInIndicators.ts', indicatorTypes()],
  ['packages/core/src/indicators/builtInCatalog.ts', builtInCatalogTs()],
  ['demo/static/llms.txt', llmsTxt()],
  ['demo/static/llms-full.txt', llmsFullTxt(indicatorsMd, eventsMd, readmeMd)],
  ['packages/library/README.md', readmeMd],
  ['packages/mcp/src/catalog.json', JSON.stringify(mcpCatalog, null, 2) + '\n'],
];

let stale = 0;
for (const [rel, content] of outputs) {
  const path = join(ROOT, rel);
  const current = existsSync(path) ? readFileSync(path, 'utf8').replace(/\r\n/g, '\n') : null;
  if (current === content) continue;
  if (check) {
    console.error(`out of date: ${rel} (run \`pnpm docs:gen\`)`);
    stale++;
    continue;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  console.log(`wrote ${rel}`);
}
if (stale) process.exit(1);
if (check) console.log(`AI docs up to date (${catalog.length} indicators)`);
