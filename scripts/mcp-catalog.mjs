// What @tradecanvas/mcp knows, read from the code so it cannot drift from it:
// the built packages for the catalogs (indicators, drawing tools, feature
// switches, style keys, languages, looks), and the TypeScript sources for
// what the constructors of ChartWidget, Chart and ChartWidgetGrid take: each
// option's name, doc, and the values it allows. scripts/gen-ai-docs.mjs
// writes the result to packages/mcp/src/catalog.json.
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The entry points an agent hands options to, by the class whose constructor takes them. */
const ENTRY_POINTS = [
  ['ChartWidget', 'packages/library/src/widget/ChartWidget.ts'],
  ['Chart', 'packages/library/src/Chart.ts'],
  ['ChartWidgetGrid', 'packages/library/src/widget/ChartWidgetGrid.ts'],
];
/**
 * The functions that take an options object as their second argument: each
 * export of @tradecanvas/chart, the file it is declared in, what it is for
 * in a line, and how it is called. Its options are read off the argument's
 * own type, so what the function takes beyond an options interface (its
 * plugins) is among them.
 */
const FUNCTIONS = [
  [
    'renderPriceChart',
    'packages/library/src/static/renderPriceChart.ts',
    'The price chart drawn on a 2D context of your own, with no page: a picture made in Node or in a worker, for an email, a report or a message from a bot.',
    "import { renderPriceChart } from '@tradecanvas/chart';\nrenderPriceChart(ctx, options, { width: 800, height: 400 }); // one frame on your context; in Node give your canvas library's Path2D as options.path2D",
  ],
];
/**
 * The finance charts: each class of @tradecanvas/chart, the interface its
 * options are declared by, and what it is for in a line. A class that is not
 * exported, or an interface that is not there, stops the build.
 */
const FINANCE_TYPES = 'packages/commons/src/types/finance.ts';
const FINANCE_CHARTS = [
  ['BarChart', 'BarChartOptions', FINANCE_TYPES, 'Bars by category, grouped or stacked, upright or lying: net flows, volumes, sums by period.'],
  ['DonutChart', 'DonutChartOptions', FINANCE_TYPES, 'Shares of a whole as a ring or a pie: an allocation, a breakdown.'],
  ['ScatterChart', 'ScatterChartOptions', FINANCE_TYPES, 'Points on two value axes, bubbles when they have a size: risk against return.'],
  ['HistogramChart', 'HistogramOptions', FINANCE_TYPES, 'How often values fall in each range: a distribution of returns.'],
  ['CalendarChart', 'CalendarChartOptions', FINANCE_TYPES, 'A value a day on a calendar, coloured by a scale: daily returns, sessions.'],
  ['MatrixChart', 'MatrixChartOptions', FINANCE_TYPES, 'A grid of values coloured by a scale: correlations between symbols.'],
  ['HeatmapChart', 'HeatmapOptions', FINANCE_TYPES, 'Cells coloured by change, sized by weight and grouped by sector: a market map.'],
  ['CounterClockChart', 'CounterClockOptions', FINANCE_TYPES, 'Averaged price against averaged volume joined in time: the counter-clockwise cycle.'],
  ['DepthChart', 'DepthChartOptions', FINANCE_TYPES, "An order book's cumulative volume either side of the middle price."],
  ['EquityCurveChart', 'EquityCurveOptions', FINANCE_TYPES, "A value over time, its falls from a peak shaded, against a benchmark: an account's or a strategy's equity."],
  ['WaterfallChart', 'WaterfallOptions', FINANCE_TYPES, 'Steps up and down to a total: a P&L bridge.'],
  ['GaugeChart', 'GaugeOptions', FINANCE_TYPES, 'One value against coloured bands: sentiment, risk, margin use.'],
  ['SparklineChart', 'SparklineOptions', FINANCE_TYPES, "A small line with no axes: a table cell's trend."],
  ['PayoffChart', 'PayoffOptions', FINANCE_TYPES, "What an options position makes or loses at expiry over the underlying's price, with its breakevens: a spread, a straddle, a condor."],
  ['CurveChart', 'CurveChartOptions', FINANCE_TYPES, 'Values against a strike or a tenor, a line for each series: a volatility smile, a term structure, a yield curve.'],
  ['BoxPlotChart', 'BoxPlotOptions', FINANCE_TYPES, "How each group's values spread, as quartiles, whiskers and outliers: returns by weekday or by strategy."],
  ['RadarChart', 'RadarChartOptions', FINANCE_TYPES, "Several measures at once, a spoke each: a strategy's scorecard, factor exposures beside an index's."],
  ['SunburstChart', 'SunburstOptions', FINANCE_TYPES, 'Parts of a whole and the parts inside them, a ring a level: an allocation by asset class, then sector.'],
  ['StackedAreaChart', 'StackedAreaOptions', FINANCE_TYPES, 'Several series one on another over time: what a total is made of, or how its mix changes.'],
  ['SurfaceChart', 'SurfaceChartOptions', FINANCE_TYPES, 'Values over two axes as a sheet in a 3D box that a drag turns: implied volatility by strike and expiry (a volatility surface), a profit by price and day, or as slices, depth over time.'],
  ['Bar3DChart', 'Bar3DChartOptions', FINANCE_TYPES, 'A column for each value in rows a series deep, in a 3D box that a drag turns: returns by quarter and asset class, volume by hour and weekday.'],
  ['PerformanceDashboard', 'PerformanceDashboardOptions', 'packages/library/src/finance/PerformanceDashboard.ts', "A backtest's result as a page: stats, the equity curve, drawdown and monthly returns."],
];
/**
 * Nested objects whose keys are worth checking too, by their own types:
 * `Chart.features`, and ChartWidget's `chartOptions`, a `Partial<ChartOptions>`
 * (so without the `plugins` that only Chart's constructor takes).
 */
const NESTED = [['Chart', 'features'], ['ChartWidget', 'chartOptions'], ['renderPriceChart', 'features']];
/** Docs longer than this are cut at a sentence: the tool answers stay short. */
const MAX_DOC = 360;
/** Type text longer than this is cut: the doc says the rest. */
const MAX_TYPE = 160;

const squash = (text) => text.replace(/\s+/g, ' ').trim();
/** TypeScript reports paths with forward slashes; ask for files the same way. */
const sourcePath = (root, file) => join(root, file).replace(/\\/g, '/');

function shortDoc(text) {
  const doc = squash(text);
  if (doc.length <= MAX_DOC) return doc;
  const cut = doc.lastIndexOf('. ', MAX_DOC);
  return cut > 80 ? doc.slice(0, cut + 1) : `${doc.slice(0, MAX_DOC)}…`;
}

function topLevel(program, file, test, what) {
  let found = null;
  ts.forEachChild(program.getSourceFile(file), (node) => {
    if (!found && test(node)) found = node;
  });
  if (!found) throw new Error(`mcp catalog: no ${what} in ${file}`);
  return found;
}

/** The options parameter of a class's constructor: its second. */
function constructorOptions(program, file, className) {
  const cls = topLevel(program, file, (n) => ts.isClassDeclaration(n) && n.name?.text === className, `class ${className}`);
  const ctor = cls.members.find(ts.isConstructorDeclaration);
  const param = ctor?.parameters[1];
  if (!param) throw new Error(`mcp catalog: ${className}'s constructor takes no options`);
  return param;
}

/** The options parameter of an exported function: its second. */
function functionOptions(program, file, name) {
  const fn = topLevel(program, file, (n) => ts.isFunctionDeclaration(n) && n.name?.text === name, `function ${name}`);
  const param = fn.parameters[1];
  if (!param) throw new Error(`mcp catalog: ${name} takes no options`);
  return param;
}

/** A type without `undefined`: what an option takes when it is set. */
function setTypes(type) {
  return (type.isUnion() ? type.types : [type]).filter((t) => !(t.flags & ts.TypeFlags.Undefined));
}

/** `string & {}`: a union's way to take any string and still complete its literals. */
function isOpenString(type) {
  return type.isIntersection() && type.types.some((t) => t.flags & ts.TypeFlags.String);
}

/**
 * A union's literals and whether it is open (`'a' | 'b' | (string & {})`):
 * the literals are the known values, and others are allowed too.
 */
function knownValues(types) {
  const open = types.some(isOpenString);
  const values = literals(open ? types.filter((t) => !isOpenString(t)) : types);
  return values ? { values, open } : null;
}

/** The string or number literals a type allows, when it allows nothing else; null otherwise. */
function literals(types) {
  if (!types.length || !types.every((t) => t.isStringLiteral() || t.isNumberLiteral())) return null;
  return types.map((t) => t.value);
}

/**
 * The literals a written type lists, in the order they are written (`'a' |
 * 'b'`, or an alias of one); the checker's own order is the order it met them.
 */
function writtenLiterals(checker, node, depth = 0) {
  if (!node || depth > 4) return null;
  if (ts.isParenthesizedTypeNode(node)) return writtenLiterals(checker, node.type, depth);
  if (ts.isLiteralTypeNode(node)) {
    if (ts.isStringLiteral(node.literal)) return [node.literal.text];
    if (ts.isNumericLiteral(node.literal)) return [Number(node.literal.text)];
    return null;
  }
  if (ts.isUnionTypeNode(node)) {
    const out = [];
    for (const member of node.types) {
      if (member.kind === ts.SyntaxKind.UndefinedKeyword) continue;
      const values = writtenLiterals(checker, member, depth + 1);
      if (!values) return null;
      out.push(...values);
    }
    return out;
  }
  if (ts.isTypeReferenceNode(node)) {
    let symbol = checker.getSymbolAtLocation(node.typeName);
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    const alias = symbol?.declarations?.find(ts.isTypeAliasDeclaration);
    return alias ? writtenLiterals(checker, alias.type, depth + 1) : null;
  }
  return null;
}

/** `values` in the written order, when the written type lists exactly them. */
function inWrittenOrder(values, written) {
  if (!written) return values;
  const unique = [...new Set(written)];
  return unique.length === values.length && values.every((v) => unique.includes(v)) ? unique : values;
}

/** The element type node of `T[]`, `readonly T[]` or `Array<T>`. */
function elementNode(node) {
  if (!node) return null;
  if (ts.isTypeOperatorNode(node)) return elementNode(node.type);
  if (ts.isArrayTypeNode(node)) return node.elementType;
  if (ts.isTypeReferenceNode(node) && /^(Readonly)?Array$/.test(node.typeName.getText()) && node.typeArguments?.length === 1) return node.typeArguments[0];
  return null;
}

/** The one plain kind of value a type takes (boolean, number, string, function), if it is that simple. */
function plainKind(checker, types) {
  if (types.every((t) => t.flags & ts.TypeFlags.BooleanLike)) return 'boolean';
  if (types.every((t) => t.flags & ts.TypeFlags.NumberLike)) return 'number';
  if (types.every((t) => t.flags & ts.TypeFlags.String)) return 'string';
  if (types.every((t) => checker.getSignaturesOfType(t, ts.SignatureKind.Call).length > 0)) return 'function';
  return null;
}

function typeText(checker, symbol, declaration, at) {
  const written = declaration?.type ? declaration.type.getText() : checker.typeToString(checker.getTypeOfSymbolAtLocation(symbol, at));
  // Doc comments inside an inline type are docs, not type; `import('./widgetUI.js').WidgetUIPreset`
  // reads as `WidgetUIPreset` to a user of the package.
  const text = squash(written.replace(/\/\*[\s\S]*?\*\//g, '')).replace(/import\([^)]*\)\./g, '');
  return text.length > MAX_TYPE ? `${text.slice(0, MAX_TYPE - 3)}…` : text;
}

function describeProperty(checker, symbol, at) {
  const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
  const types = setTypes(checker.getTypeOfSymbolAtLocation(symbol, at));
  const option = { name: symbol.name, type: typeText(checker, symbol, declaration, at) };
  // Declared without a `?`: the entry point cannot be made without it.
  if (!(symbol.flags & ts.SymbolFlags.Optional)) option.required = true;
  const doc = shortDoc(ts.displayPartsToString(symbol.getDocumentationComment(checker)));
  if (doc) option.doc = doc;
  const known = knownValues(types);
  const values = known?.values ?? null;
  if (values) option.values = inWrittenOrder(values, writtenLiterals(checker, declaration?.type));
  // An array of literals (`chartTypes: ChartType[]`): the values each item may take.
  const arrays = types.filter((t) => checker.isArrayType(t));
  if (arrays.length === types.length && arrays.length) {
    const items = knownValues(setTypes(checker.getTypeArguments(arrays[0])[0]));
    if (items) option.items = inWrittenOrder(items.values, writtenLiterals(checker, elementNode(declaration?.type)));
    if (items?.open) option.open = true;
  }
  if (known?.open) option.open = true;
  const kind = values ? null : plainKind(checker, types);
  if (kind) option.kind = kind;
  return option;
}

function readOptions(root) {
  const ohlc = sourcePath(root, 'packages/commons/src/types/ohlc.ts');
  const declared = new Set(FINANCE_CHARTS.map(([, , file]) => sourcePath(root, file)));
  const files = [...[...ENTRY_POINTS, ...FUNCTIONS].map(([, file]) => sourcePath(root, file)), ...declared, ohlc];
  const program = ts.createProgram(files, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const options = {};
  const nested = {};
  /** What `param` takes, each option described, with the nested objects kept for `owner` beside them. */
  const read = (owner, param) => {
    const type = setTypes(checker.getTypeAtLocation(param.type ?? param))[0];
    const props = checker.getPropertiesOfType(type);
    for (const [, key] of NESTED.filter(([o]) => o === owner)) {
      const symbol = props.find((p) => p.name === key);
      if (!symbol) throw new Error(`mcp catalog: ${owner} has no '${key}' option`);
      const inner = setTypes(checker.getTypeOfSymbolAtLocation(symbol, param))[0];
      nested[`${owner}.${key}`] = checker.getPropertiesOfType(inner).map((p) => describeProperty(checker, p, param));
    }
    return props.map((p) => describeProperty(checker, p, param));
  };
  for (const [entry, file] of ENTRY_POINTS) options[entry] = read(entry, constructorOptions(program, sourcePath(root, file), entry));
  const financeCharts = FINANCE_CHARTS.map(([name, optionsType, file, what]) => {
    const declared = topLevel(program, sourcePath(root, file), (n) => ts.isInterfaceDeclaration(n) && n.name.text === optionsType, `interface ${optionsType}`);
    const props = checker.getPropertiesOfType(checker.getTypeAtLocation(declared));
    return { name, what, options: props.map((p) => describeProperty(checker, p, declared)) };
  });
  const functions = FUNCTIONS.map(([name, file, what, usage]) => ({ name, what, usage, options: read(name, functionOptions(program, sourcePath(root, file), name)) }));
  const known = topLevel(program, ohlc, (n) => ts.isTypeAliasDeclaration(n) && n.name.text === 'KnownTimeFrame', 'KnownTimeFrame');
  const timeframes = writtenLiterals(checker, known.type) ?? [];
  return { options, nested, timeframes, financeCharts, functions };
}

/** Where the guide to writing an indicator is: the skill's recipe, whose code CI type-checks. */
const CUSTOM_INDICATOR_SOURCE = 'skills/tradecanvas/references/recipes.md';
/** The recipe's sections the guide is made of: the chart's own ways, then a script's (`@tradecanvas/script`). */
const CUSTOM_INDICATOR_HEADINGS = ['## A custom indicator', '## An indicator written bar by bar'];

/** One section of the recipe, from its heading up to the next section of its level. */
function recipeSection(text, heading) {
  const start = text.indexOf(`${heading}\n`);
  if (start < 0) throw new Error(`mcp catalog: no "${heading}" in ${CUSTOM_INDICATOR_SOURCE}`);
  const next = text.indexOf('\n## ', start + heading.length);
  return text.slice(start, next < 0 ? undefined : next).trim();
}

/** The guide to writing an indicator: the recipe's sections, in the order named. */
function readCustomIndicatorGuide(root) {
  const text = readFileSync(join(root, CUSTOM_INDICATOR_SOURCE), 'utf8').replace(/\r\n/g, '\n');
  const guide = CUSTOM_INDICATOR_HEADINGS.map((heading) => recipeSection(text, heading)).join('\n\n');
  return { source: CUSTOM_INDICATOR_SOURCE, guide };
}

/** Everything the server answers from, as one JSON-ready object. */
export async function buildMcpCatalog(root, indicators) {
  const load = (rel) => import(pathToFileURL(join(root, rel)).href);
  const [core, commons, widget, locales, library] = await Promise.all([
    load('packages/core/dist/index.js'),
    load('packages/commons/dist/index.js'),
    load('packages/library/dist/widget/index.js'),
    load('packages/library/dist/widget/locales/index.js'),
    load('packages/library/dist/index.js'),
  ]);
  const tools = [];
  core.registerBuiltInDrawingTools({ register: (tool) => tools.push(tool.descriptor) });
  const { options, nested, timeframes, financeCharts, functions } = readOptions(root);
  for (const { name } of [...financeCharts, ...functions]) {
    if (typeof library[name] !== 'function') throw new Error(`mcp catalog: @tradecanvas/chart exports no ${name}`);
  }
  return {
    indicators,
    drawingTools: tools.map((d) => ({
      type: d.type,
      name: d.name,
      anchors: d.requiredAnchors,
      ...(d.creation && d.creation !== 'clicks' ? { creation: d.creation } : {}),
      // Kept to the screen: its anchors are shares of the plot, not times and prices.
      ...(d.anchoring === 'screen' ? { anchoring: 'screen' } : {}),
      ...(d.options ? { options: Object.fromEntries(Object.entries(d.options).map(([k, o]) => [k, { kind: o.kind, label: o.label, default: o.default }])) } : {}),
    })),
    chartTypes: Object.keys(widget.CHART_TYPE_ICONS),
    timeframes,
    widgetFeatures: [...widget.WIDGET_FEATURES],
    styleKeys: commons.CHART_STYLE_KEYS,
    looks: Object.keys(widget.WIDGET_UI_PRESETS),
    // Built in: the tables the widget has before registerWidgetLocales() adds the rest.
    languages: locales.WIDGET_LANGUAGES.map((l) => ({ code: l.code, name: l.name, builtIn: widget.findWidgetLocale(l.code) !== undefined })),
    options,
    nested,
    financeCharts,
    functions,
    customIndicator: readCustomIndicatorGuide(root),
  };
}
