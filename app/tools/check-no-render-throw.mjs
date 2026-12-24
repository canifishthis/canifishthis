#!/usr/bin/env node
/**
 * (T1164) NO `throw` IN A RENDER PATH. A throw while a component draws, or a hook or an effect runs, is caught only by a
 * boundary (`ui-native` `ScreenBoundary`): the screen, page or panel is lost, the fault reported. Better never to throw
 * there: a state that can be reached is DRAWN (a line, `ErrorState`), a state that cannot be reached is made unreachable
 * by the types.
 *
 * WHAT IT FLAGS (typescript compiler API, no new dependency), a `throw` statement whose nearest enclosing function is:
 *   - a React component (a capital name: `function Foo`, `const Foo = () =>`, a `memo` / `forwardRef` of one, an anonymous
 *     `export default function` in a .tsx file), a hook (`useX`), or, in a class extending `Component` / `PureComponent`,
 *     its `render`, `constructor` or `getDerivedStateFromProps`;
 *   - a callback React runs while drawing: `useMemo`, a `useState` / `useReducer` initialiser or reducer;
 *   - an EFFECT callback: `useEffect` / `useLayoutEffect` / `useInsertionEffect`. React hands a throw in an effect to the
 *     nearest boundary too, so the gate treats it as a render path. (Its cleanup function, returned from it, is not looked at.)
 *   - an array-method callback (`map`, `filter`, `flatMap`, `reduce`, `forEach`, `some`, `every`, `find`, `sort`, …) inside one
 *     of the above: it runs while the component draws;
 *   - a plain helper function declared in the same file (lowercase, not `async`, not named `onX`) that one of the above
 *     CALLS by its name, directly or through other such helpers (like Shell's own `screen`, `layered`, `withGuide`).
 * WHAT IT SKIPS: an event handler (an `on*` prop's arrow, or a helper named `onX`), `useCallback`, `.then` callbacks, anything
 * `async`, a function only handed on as a value (called by name from nowhere in a render path).
 * ACROSS FILES (T1164 follow-up, `calledThrows`): the app is read as one TypeScript program and each call (or `new`) in a
 * render path is followed to the function it names, in any app file (core's presenters, the map's style readers, a hook's
 * helper), and on from there; a throw so reached is `file::function`, listed in CALLED. A call or throw inside a `try` of
 * the function on the way is not followed (the `try` catches it).
 * WHAT IT CANNOT SEE: a call through a callback prop or a value typed by an interface (no body to follow), a throw in a
 * render-prop function child. It is a net, not a proof of no throw.
 *
 * What is left is listed in ALLOWED (CALLED for the throws reached across files): each `file::function` with how many throws it holds and why. A new throw, or a second
 * one in a listed function, fails here: draw the state instead, or, only when it is a programmer-error assertion that the
 * boundary should catch, list it with its count and reason.
 *
 *   node tools/check-no-render-throw.mjs [--list]
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOTS = ["packages/ui/src", "packages/ui-native/src", "packages/map/src", "apps/mobile/src"];
const SKIP = /\.test\.tsx?$|\.d\.ts$|\.generated\.tsx?$|\.fixture\.ts$|\/test\//;

/** The hooks whose callback (argument 0) React runs while drawing or as an effect. */
const RENDER_CALLBACK = new Set(["useMemo", "useState", "useReducer", "useEffect", "useLayoutEffect", "useInsertionEffect"]);
const ARRAY_METHODS = new Set(["map", "filter", "flatMap", "reduce", "reduceRight", "forEach", "some", "every", "find", "findIndex",
  "findLast", "findLastIndex", "sort", "toSorted"]);
const CLASS_METHODS = new Set(["render", "constructor", "getDerivedStateFromProps"]);

/** Each allowed function: `file::function` -> how many throws it holds, and why. */
export const ALLOWED = {
  // (T810) an assertion of a contract the host keeps and a test pins: a page that draws a trout table is always handed its
  // sources (`WaterViews` / `troutSourcesOf`). Drawing a table without its Source line would be a silent fallback (W46), so
  // the fault is left to the screen's boundary: the regulations view says it could not be drawn, and it is reported.
  "packages/ui-native/src/regs/KeepTab.tsx::KeepTab": { count: 1, why: "a trout table with no sources is a programming error (the host's contract)" },
  // the wider gate (helpers called from a render path, effects) found these; each is a contract assertion left to the boundary:
  "packages/ui/src/frameView.ts::middleOf": { count: 1, why: "a part with no part_geo row is a data-contract defect; never its first section said as its middle" },
  "packages/ui/src/waterMap.ts::waterMapView": { count: 2, why: "a state outside its group (a part, a mark) is a programming error: never clamped to a neighbour" },
  "packages/ui/src/waterMap.ts::waterMapStartIx": { count: 1, why: "a part not in its group is thrown, never clamped to the first" },
  "packages/ui-native/src/regs/AdiposeArt.tsx::adiposeArt": { count: 1, why: "a palette no theme wears has no printed hatch drawing: thrown, not drawn in guessed colours (pnpm adipose:build)" },
  "packages/map/src/web/useMapInstance.ts::useMapInstance>useEffect": { count: 1, why: "a map constructor failure that is not 'no WebGL' is a defect, thrown on to the boundary (no-WebGL is said on the map)" },
};

/**
 * (T1164 follow-up) The throws a render path reaches ACROSS FILES (`calledThrows`): core's presenters, the map's style
 * readers, the theme. Found by the gate when it learned to follow calls (2026-12-17), read one by one, and all of one kind:
 * a contract assertion, where drawing on would be a silent fallback (W46) or a guessed colour. Left to the screen's
 * boundary: that screen says it could not be drawn, and the fault is reported. A new one fails here like a new direct throw.
 */
const RELEASE = "the release breaks a contract the pipeline checks before it ships (a part, a place fact, a rule, a chain the answer names): thrown to the boundary and reported, never a guessed answer";
const THEME = "a theme or style token the build writes is missing (pnpm style:build, the theme tests): a build defect, never painted in a guessed colour";
const BUILT = "a value built into the app (an icon path, an imagery endpoint, a sprite sheet, a style ramp) breaks its own shape: a build defect a test pins";
const ARG = "a caller passes a value outside the function's contract (asked first, or pinned by a test): a programming error, never clamped";
const NEVER = "a state the types or the loop's bound make unreachable: an assertion, never a branch drawn";
const HOST = "a page that draws a trout table is always handed its sources sheet (the host's contract, as KeepTab's)";
const RETHROW = "rethrows what is not the refusal it catches (TroutRefused is drawn): any other fault goes on to the boundary";
const SEMVER = "reached only after parseSemver accepted both strings (releaseAllowed); an unparsed one is refused before it";
const BYTES = "the phone's own byte counts disagree (parts over the total): a measuring defect, never a negative 'other' row";
const HOLIDAYS = "a forecast run past the generated holiday years (to 2035): an error, never a guessed working day";

export const CALLED = {
  "packages/core/src/appUpdate.ts::appUpdateChannel": { count: 2, why: BUILT },
  "packages/core/src/appVersion.ts::compareSemver": { count: 1, why: SEMVER },
  "packages/core/src/basinDays.ts::forecastRowVM": { count: 1, why: RELEASE },
  "packages/core/src/conditions.ts::unreachable": { count: 1, why: NEVER },
  "packages/core/src/ends.ts::endWords": { count: 1, why: RELEASE },
  "packages/core/src/ends.ts::spanName": { count: 1, why: RELEASE },
  "packages/core/src/offline.ts::breakdownOf": { count: 1, why: BYTES },
  "packages/core/src/place/compose.ts::area": { count: 1, why: RELEASE },
  "packages/core/src/place/compose.ts::joinFacts": { count: 2, why: RELEASE },
  "packages/core/src/place/compose.ts::scopeName": { count: 1, why: RELEASE },
  "packages/core/src/regs/card.ts::storedLead": { count: 1, why: RELEASE },
  "packages/core/src/regs/header.ts::composedName": { count: 1, why: RELEASE },
  "packages/core/src/regs/header.ts::partNameOf": { count: 3, why: RELEASE },
  "packages/core/src/regs/header.ts::subtitleOf": { count: 1, why: RELEASE },
  "packages/core/src/regs/licence.ts::termsOf": { count: 2, why: RELEASE },
  "packages/core/src/regs/others.ts::tableCovers": { count: 1, why: RELEASE },
  "packages/core/src/regs/plainrow.ts::YearWords.runTxt": { count: 1, why: NEVER },
  "packages/core/src/regs/sheets/allsources.ts::drawnCitations": { count: 1, why: RELEASE },
  "packages/core/src/regs/tap.ts::bisect": { count: 2, why: RELEASE },
  "packages/core/src/regs/tap.ts::profileIndex": { count: 3, why: RELEASE },
  "packages/core/src/regs/tap.ts::tapDay": { count: 1, why: ARG },
  "packages/core/src/regs/trout.ts::troutOf": { count: 1, why: RETHROW },
  "packages/core/src/regs/withSalmon.ts::closedWithSalmon": { count: 2, why: RELEASE },
  "packages/core/src/regs/withSalmon.ts::partYear": { count: 1, why: RELEASE },
  "packages/core/src/salmon.ts::finfishDayLabels": { count: 1, why: RELEASE },
  "packages/core/src/salmon.ts::salmonBankLabels": { count: 1, why: RELEASE },
  "packages/core/src/salmon.ts::salmonChainStatus": { count: 1, why: RELEASE },
  "packages/core/src/salmon.ts::salmonDayStatus": { count: 1, why: RELEASE },
  "packages/core/src/salmon.ts::salmonStripOf": { count: 2, why: RELEASE },
  "packages/core/src/staleness.ts::forecastDueBy": { count: 1, why: HOLIDAYS },
  "packages/core/src/tabSources.ts::authorityUrl": { count: 1, why: BUILT },
  "packages/core/src/tabSources.ts::lineSourcesOf": { count: 2, why: RELEASE },
  "packages/core/src/tabSources.ts::regsSourcesOf": { count: 1, why: RELEASE },
  "packages/core/src/tabSources.ts::troutSourcesOf": { count: 1, why: HOST },
  "packages/core/src/waterNav.ts::entry": { count: 1, why: RELEASE },
  "packages/core/src/waterNav.ts::placeName": { count: 1, why: RELEASE },
  "packages/data/src/spots/visits.ts::visitSpot": { count: 1, why: ARG },
  "packages/map/src/access-icons.ts::flatten": { count: 1, why: BUILT },
  "packages/map/src/chrome.ts::amount": { count: 1, why: THEME },
  "packages/map/src/chrome.ts::colour": { count: 1, why: THEME },
  "packages/map/src/endpoints.ts::imageryTiles": { count: 3, why: BUILT },
  "packages/map/src/look-a.ts::tk": { count: 1, why: THEME },
  "packages/map/src/native/tile-hold.ts::TileHold.constructor": { count: 1, why: ARG },
  "packages/map/src/on-imagery.ts::num": { count: 1, why: THEME },
  "packages/map/src/paint.ts::bookClosed": { count: 1, why: THEME },
  "packages/map/src/paint.ts::fadeByOrder": { count: 1, why: BUILT },
  "packages/map/src/paint.ts::onBankChain": { count: 1, why: THEME },
  "packages/map/src/paint.ts::sideChannelFactor": { count: 1, why: THEME },
  "packages/map/src/paint.ts::streamWidths": { count: 1, why: BUILT },
  "packages/map/src/paint.ts::veilPaint": { count: 1, why: THEME },
  "packages/map/src/png.ts::pngBytes": { count: 1, why: ARG },
  "packages/map/src/style.ts::closedCueColour": { count: 1, why: THEME },
  "packages/map/src/style.ts::colorExpression": { count: 4, why: THEME },
  "packages/map/src/style.ts::defaultView": { count: 1, why: THEME },
  "packages/map/src/style.ts::gaugeOnlyColours": { count: 1, why: THEME },
  "packages/map/src/style.ts::gearEdgeColour": { count: 1, why: THEME },
  "packages/map/src/style.ts::issueStripeColours": { count: 1, why: THEME },
  "packages/map/src/style.ts::notFishingColours": { count: 1, why: THEME },
  "packages/map/src/style.ts::onImageryTokens": { count: 2, why: THEME },
  "packages/map/src/style.ts::regionEdgeStyle": { count: 1, why: THEME },
  "packages/map/src/style.ts::resolveTheme": { count: 3, why: THEME },
  "packages/map/src/style.ts::runStateColour": { count: 1, why: THEME },
  "packages/map/src/style.ts::salmonStatusColour": { count: 1, why: THEME },
  "packages/map/src/style.ts::shadeHex": { count: 2, why: BUILT },
  "packages/map/src/style.ts::tempBandColour": { count: 1, why: THEME },
  "packages/map/src/style.ts::tidalColours": { count: 1, why: THEME },
  "packages/map/src/style.ts::waterStatusColour": { count: 1, why: THEME },
  "packages/ui-native/src/coho.ts::cohoSheet": { count: 1, why: BUILT },
  "packages/ui-native/src/theme.ts::rampColour": { count: 1, why: THEME },
  "packages/ui/src/sprite.ts::spriteGridStaircase": { count: 2, why: ARG },
  "packages/ui/src/sprite.ts::spriteStaircase": { count: 1, why: ARG },
};

const isComponentName = (n) => /^[A-Z]/.test(n);
const isHookName = (n) => /^use[A-Z0-9]/.test(n);
const isAsync = (fn) => !!fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword);
const isFn = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n)
  || ts.isGetAccessor(n) || ts.isSetAccessor(n) || ts.isConstructorDeclaration(n);

/** The name a function answers to, looking through `memo(...)` / `forwardRef(...)` wrappers. */
function nameOf(fn) {
  if (ts.isConstructorDeclaration(fn)) return "constructor";
  if (fn.name && (ts.isIdentifier(fn.name))) return fn.name.text;
  let p = fn.parent;
  while (p && ts.isCallExpression(p) && ((ts.isIdentifier(p.expression) && /^(memo|forwardRef)$/.test(p.expression.text))
    || (ts.isPropertyAccessExpression(p.expression) && /^(memo|forwardRef)$/.test(p.expression.name.text)))) p = p.parent;
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
  return null;
}

const isReactClass = (c) => ts.isClassLike(c) && !!c.heritageClauses?.some((h) => /\b(Pure)?Component\b/.test(h.getText()));
const nearestFn = (n) => { let f = n.parent; while (f && !isFn(f)) f = f.parent; return f ?? null; };

/** A render path on its own account: a component, a hook, a React class's lifecycle, a default-exported anonymous function. */
function ownLabel(fn, tsx) {
  if (isAsync(fn)) return null;
  if ((ts.isMethodDeclaration(fn) || ts.isConstructorDeclaration(fn)) && isReactClass(fn.parent)) {
    const m = ts.isConstructorDeclaration(fn) ? "constructor" : fn.name.getText();
    return CLASS_METHODS.has(m) ? `${fn.parent.name?.text ?? "class"}.${m}` : null;
  }
  const name = nameOf(fn);
  if (name && (isComponentName(name) || isHookName(name))) return name;
  if (!name && tsx && !isFn(fn.parent) && ts.isFunctionDeclaration(fn) && fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) return "default";
  if (!name && tsx && ts.isExportAssignment(fn.parent)) return "default";
  return null;
}

/** Every render-path `throw` in one source text: `{ at: "file::function", line }`. */
export function renderThrows(file, text) {
  const tsx = file.endsWith("x");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, tsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const { R, throws } = renderPaths(sf, tsx);
  return throws.flatMap((t) => {
    const fn = nearestFn(t);
    const label = fn && R.get(fn);
    return label ? [{ at: `${file}::${label}`, line: sf.getLineAndCharacterOfPosition(t.getStart()).line + 1 }] : [];
  });
}

/** The render paths one parsed file holds by itself (`fn -> label`), and every `throw` statement in it. */
function renderPaths(sf, tsx) {
  const fns = [], calls = new Map(), throws = [];
  const visit = (n) => {
    if (isFn(n)) fns.push(n);
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const list = calls.get(n.expression.text) ?? [];
      list.push(nearestFn(n));
      calls.set(n.expression.text, list);
    }
    if (ts.isThrowStatement(n)) throws.push(n);
    ts.forEachChild(n, visit);
  };
  visit(sf);

  const R = new Map();
  const callbackLabel = (fn) => {
    if (isAsync(fn)) return null;
    const call = fn.parent;
    if (!call || !ts.isCallExpression(call)) return null;
    const outer = nearestFn(call);
    const outerLabel = outer && R.get(outer);
    if (!outerLabel) return null;
    if (ts.isIdentifier(call.expression) && RENDER_CALLBACK.has(call.expression.text) && call.arguments[0] === fn) return `${outerLabel}>${call.expression.text}`;
    if (ts.isPropertyAccessExpression(call.expression) && ARRAY_METHODS.has(call.expression.name.text) && call.arguments[0] === fn) return `${outerLabel}>${call.expression.name.text}`;
    return null;
  };
  const helperLabel = (fn) => {
    if (isAsync(fn) || ts.isMethodDeclaration(fn)) return null;
    const name = nameOf(fn);
    if (!name || isComponentName(name) || isHookName(name) || /^on[A-Z]/.test(name)) return null;
    return (calls.get(name) ?? []).some((e) => e && e !== fn && R.has(e)) ? name : null;
  };
  // a hook's own callback is a render path where the enclosing function is one: found in rounds until nothing new
  for (let changed = true; changed;) {
    changed = false;
    for (const fn of fns) {
      if (R.has(fn)) continue;
      const label = ownLabel(fn, tsx) ?? callbackLabel(fn) ?? helperLabel(fn);
      if (label) { R.set(fn, label); changed = true; }
    }
  }
  return { R, throws };
}

/** Is `n` inside the `try` block (not the catch or finally) of a `try` statement within `fn`? A throw there is caught. A
 *  catch that rethrows only what it does not handle (`troutOf`: anything but `TroutRefused`) is read as catching too: which
 *  errors a catch lets through is not seen. */
function caughtIn(n, fn) {
  for (let c = n, p = n.parent; p && c !== fn; c = p, p = p.parent) if (ts.isTryStatement(p) && p.tryBlock === c) return true;
  return false;
}

/** The function node a call or `new` reaches, through an import alias: one with a body, not async; else null. */
function calleeOf(checker, call) {
  const e = call.expression;
  const at = ts.isPropertyAccessExpression(e) ? e.name : e;
  let sym = checker.getSymbolAtLocation(at);
  if (sym && sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
  const d = sym?.valueDeclaration ?? sym?.declarations?.[0];
  if (!d) return null;
  let fn = d;
  if (ts.isNewExpression(call)) fn = ts.isClassLike(d) ? d.members.find(ts.isConstructorDeclaration) ?? null : null;
  else if (ts.isVariableDeclaration(d) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) fn = d.initializer;
  return fn && isFn(fn) && fn.body && !isAsync(fn) ? fn : null;
}

/** The label of a function reached across files: its name, `Class.method` for a method, `Class.constructor`. */
function calleeLabel(fn) {
  const cls = fn.parent && ts.isClassLike(fn.parent) ? `${fn.parent.name?.text ?? "class"}.` : "";
  return `${cls}${nameOf(fn) ?? (fn.name ? fn.name.getText() : "anonymous")}`;
}

/** The calls and throws a function runs as it is called: its own body and its array-method callbacks, never a nested
 *  function only handed on (a handler, a `.then`), and never what a `try` of its own wraps. */
function runsOf(fn) {
  const calls = [], throws = [];
  const visit = (n) => {
    if (n !== fn && isFn(n)) {
      const call = n.parent;
      const arrayCb = !isAsync(n) && call && ts.isCallExpression(call) && call.arguments[0] === n
        && ts.isPropertyAccessExpression(call.expression) && ARRAY_METHODS.has(call.expression.name.text);
      if (!arrayCb) return;
    }
    if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && !caughtIn(n, fn)) calls.push(n);
    if (ts.isThrowStatement(n) && !caughtIn(n, fn)) throws.push(n);
    ts.forEachChild(n, visit);
  };
  visit(fn);
  return { calls, throws };
}

/**
 * (T1164 follow-up) A THROW IN ANOTHER FILE THAT A RENDER PATH CALLS: core's presenters and every other app helper. The
 * app's sources are read as one TypeScript program; from every render path the per-file pass finds, each call (and `new`)
 * is followed to the function it names (through imports), and from there on, call by call. A throw in a function so
 * reached is reported as `file::function` (`Class.method` for a method), unless a `try` in a function on the way wraps it
 * (the caller's or its own). It cannot see a call through a callback or a value whose type has no body (an interface).
 */
export function calledThrows(roots = ROOTS) {
  return calledThrowsIn(roots.flatMap((r) => sources(join(APP, r))), APP);
}

/** (T1715) How each build picks a platform file: `./x` is `x.web.ts` on the web and `x.ios.ts` or `x.native.ts` on a phone. */
const PLATFORMS = [[".web", ""], [".ios", ".native", ""], [".android", ".native", ""]];

/** `calledThrows` over a list of render-path files (absolute), following calls into any file under `base`: once for each
 *  platform's own files, a throw found on several said once. */
export function calledThrowsIn(files, base) {
  const found = new Map(PLATFORMS.flatMap((suffixes) => calledThrowsOn(files, base, suffixes)).map((f) => [`${f.at}:${f.line}`, f]));
  return [...found.values()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.line - b.line));
}

function calledThrowsOn(files, base, moduleSuffixes) {
  const program = ts.createProgram(files, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX, noEmit: true, skipLibCheck: true,
    resolveJsonModule: true, allowJs: false, moduleSuffixes });
  const checker = program.getTypeChecker();
  const mine = (sf) => !sf.isDeclarationFile && !sf.fileName.includes("/node_modules/") && sf.fileName.startsWith(base)
    && !SKIP.test(sf.fileName);
  const own = new Set();
  const queue = [];
  for (const f of files) {
    const sf = program.getSourceFile(f);
    if (!sf) continue;
    for (const fn of renderPaths(sf, f.endsWith("x")).R.keys()) { own.add(fn); queue.push(fn); }
  }
  const reached = new Map();
  while (queue.length) {
    for (const call of runsOf(queue.pop()).calls) {
      const fn = calleeOf(checker, call);
      if (!fn || own.has(fn) || reached.has(fn) || !mine(fn.getSourceFile())) continue;
      reached.set(fn, `${relative(base, fn.getSourceFile().fileName)}::${calleeLabel(fn)}`);
      queue.push(fn);
    }
  }
  const found = [];
  for (const [fn, at] of reached) {
    const sf = fn.getSourceFile();
    for (const t of runsOf(fn).throws) found.push({ at, line: sf.getLineAndCharacterOfPosition(t.getStart()).line + 1 });
  }
  return found;
}

function sources(dir, out = []) {
  for (const f of readdirSync(dir)) {
    if (f === "node_modules" || f === "dist" || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (/apps\/mobile\/(ios|android)$/.test(p)) continue;
    if (statSync(p).isDirectory()) sources(p, out);
    else if (/\.tsx?$/.test(f) && !SKIP.test(p)) out.push(p);
  }
  return out;
}

/** The verdict on a list of found throws against an allow-list: new ones, wrong counts, stale entries. */
export function judge(found, allowed = ALLOWED) {
  const counts = {};
  for (const f of found) counts[f.at] = (counts[f.at] ?? 0) + 1;
  const problems = [];
  for (const f of found) if (!(f.at in allowed)) problems.push(`${f.at}:${f.line}: a throw in a render path (a fault ends that screen; draw the state instead, or list it in ALLOWED with its count and reason)`);
  for (const [k, v] of Object.entries(allowed)) {
    if (!(k in counts)) problems.push(`${k}: listed in ALLOWED but no longer throws; remove it`);
    else if (counts[k] !== v.count) problems.push(`${k}: ${counts[k]} throw(s) found, ALLOWED says ${v.count}; a new one is not listed (or one was fixed: lower the count)`);
  }
  return problems;
}

/** The scan over the app: every render-path throw found, and the problems (new throw, wrong count, stale entry). */
export function scan() {
  const found = [];
  for (const root of ROOTS) for (const p of sources(join(APP, root))) found.push(...renderThrows(relative(APP, p), readFileSync(p, "utf8")));
  const called = calledThrows();
  return { found, called, problems: [...judge(found), ...judge(called, CALLED)] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { found, called, problems } = scan();
  if (process.argv.includes("--list")) { for (const f of [...found, ...called]) console.log(`${f.at}:${f.line}`); process.exit(0); }
  for (const m of problems) console.error(m);
  if (problems.length) process.exit(1);
  console.log(`no-render-throw: ${found.length} listed render-path throw(s) in ${Object.keys(ALLOWED).length} function(s), `
    + `${called.length} reached across files in ${Object.keys(CALLED).length}, no new ones`);
}
