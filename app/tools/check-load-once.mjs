#!/usr/bin/env node
/**
 * (T1792) SOMETHING LOADED ONCE IS KEPT BY ONE HELPER. A promise kept by hand keeps its failure too, unless each place
 * remembers to let it go: six did not, and a few seconds with no signal left a part broken until the app was started
 * again (T1680, T1682). `loadOnce`, `loadOnceBy` and `loadOnceFor` (`packages/core/src/loadOnce.ts`) hold it instead. This refuses a
 * place that is written to hold a promise by hand:
 *
 *   let x: Promise<…> | null          a variable, a class field, a type's member that is not `readonly`
 *   null as Promise<…> | null         the same, its type written at the value
 *   new Map<string, Promise<…>>()     a Map, WeakMap, Lru or Record whose values are, or carry, a promise (its type at the name or
 *                                     at the value)
 *   useRef<Promise<…> | null>(null)   the same in a component (useState too)
 *
 * It reads the types as written: a promise behind a type's own name (`type P = Promise<…>`), one whose type is not written
 * (`let p = load()`), and one read as its file loads (`const p: Promise<…> = load()`) are not seen.
 * Holding a promise is right where the thing is not a loaded answer: a turn-taking line, a write under way. Those are
 * in ALLOWED, each with its reason, by file and name; a line there that matches nothing is refused too.
 *
 *   node tools/check-load-once.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOTS = ["packages", "apps/mobile/src"];
const HELPER = "packages/core/src/loadOnce.ts";

/** `file: name` -> why it holds a promise by hand. */
export const ALLOWED = {
  "packages/core/src/failure.ts: later": "one report's second look; its end is handed to the sink",
  "packages/data/src/feed/depthCharts.ts: held": "an index read again by age; a failed read answers the device's copy",
  "packages/data/src/feed/depthCharts.ts: p": "the same",
  "packages/data/src/feed/http.ts: inflight": "requests in the air only, taken out as each ends; the answers are kept by age in `cache`",
  "packages/data/src/feed/inseason.ts: held": "a feed read again by age; a failed read answers the phone's copy",
  "packages/data/src/feed/inseason.ts: p": "the same",
  "packages/data/src/feed/runtiming.ts: held": "a feed read again by age; a failed read answers the phone's copy",
  "packages/data/src/feed/runtiming.ts: p": "the same",
  "packages/data/src/feed/salmon.ts: held": "a feed read again by age; a failed read answers the phone's copy",
  "packages/data/src/feed/salmon.ts: p": "the same",
  "packages/data/src/feed/stocking.ts: held": "a feed read again by age; a failed read answers the device's copy",
  "packages/data/src/feed/stocking.ts: p": "the same",
  "packages/data/src/mapguard/guard.ts: inflight": "an ask under way, let go of as it ends; asked again by the clock",
  "packages/data/src/net/gate.ts: promise": "a request waiting for its turn, taken out as it ends",
  "packages/data/src/net/share.ts: p": "a request in the air, taken out at its headers",
  "packages/data/src/notify/check.ts: underWay": "a line: the next check starts when this one ends",
  "packages/data/src/notify/push.ts: chain": "a line: one registration at a time",
  "packages/data/src/release/boot.ts: kept": "what a boot hands back: the late answer to its one ask for the manifest",
  "packages/data/src/release/boot.ts: update": "what a boot hands back, one per launch; nothing asks it again",
  "packages/data/src/release/boot.ts: staging": "a download under way, let go of as it ends",
  "packages/data/src/release/drivers/serial.ts: tail": "a line: one database call at a time",
  "packages/data/src/release/drivers/source.web.ts: inflight": "downloads under way only, taken out as each ends; the bytes are in the browser's cache",
  "packages/data/src/release/install.ts: inFlight": "the look under way, waited for at the end",
  "packages/data/src/release/install.ts: queue": "a line: one install or prune at a time",
  "packages/data/src/release/loader.ts: raw": "a connection that is closed while idle and opened again; let go of when it fails",
  "packages/data/src/release/replaced.ts: reading": "a pointer read under way; the next ask must read it afresh",
  "packages/data/src/release/replaced.ts: readingPrev": "the same, for the previous release's pointer",
  "packages/data/src/report/outbox.ts: flushing": "a send under way, let go of as it ends",
  "packages/data/src/spots/backupSet.native.ts: busy": "a line: one backup at a time",
  "packages/data/src/spots/idbCleared.ts: db": "a connection the browser can close under it; let go of then, and when it fails",
  "packages/data/src/spots/queue.ts: tail": "a line: one change to the spots at a time",
  "packages/data/src/update/service.ts: staging": "a download under way, let go of as it ends",
  "packages/data/src/update/service.ts: inflight": "a check under way, let go of as it ends",
  "packages/data/src/update/service.ts: queued": "the reader's own check, waiting for the one under way",
  "packages/map/src/archive-source.ts: answer": "a range in the air, taken out as it ends, or when its last asker leaves",
  "packages/map/src/trace-geometry.ts: tiles": "kept beside the sections in one cache of a set size; a failed tile is taken out",
  "packages/ui/src/answers.ts: promise": "answers kept by age and read at once (`peekAnswer`); a failed one is taken out",
  "packages/ui/src/crashReport.ts: lane": "a line: one report at a time",
  "packages/ui/src/crashReport.ts: handed": "every send so far, waited for before a reload",
  "packages/ui/src/pressCue.ts: p": "one tap's lookup, gone with the tap",
  "packages/ui/src/share.ts: link": "the link for what is on screen, made again at each move",
  "packages/data/src/release/chartPacks.ts: line": "a line per region: a stopped download ends before the next one touches its file",
  "packages/data/src/release/chartPacks.ts: writes": "a line: one write of the record at a time",
  "packages/ui-native/src/corridors/native/saver.ts: started": "also says whether the list was read; let go of when it fails",
  "packages/ui-native/src/corridors/native/saver.ts: saving": "saves under way, each taken out as it ends",
  "packages/ui-native/src/corridors/native/saver.ts: freeing": "a line: one clean-up at a time",
  "packages/ui-native/src/corridors/native/saver.ts: calls": "a line: one notification call at a time",
  "packages/ui-native/src/regs/synopsisPdf.native.ts: opening": "a line: one opening of the book at a time",
};

/** Whether a value of the written type `t` is a promise or carries one (a function that answers one does not). */
function holdsPromise(t) {
  if (!t || ts.isFunctionTypeNode(t) || ts.isMethodSignature(t)) return false;
  if (ts.isTypeReferenceNode(t) && t.typeName.getText() === "Promise") return true;
  return ts.forEachChild(t, (c) => holdsPromise(c) || undefined) ?? false;
}

/** The value type of a written `Map<K, V>` / `WeakMap<K, V>`, or null. */
const mapValue = (name, args) => (/^((Weak)?Map|Lru|Record)$/.test(name) && args?.length === 2 ? args[1] : null);

/** The value type of the first such map in a written type (`Map<…> | null` too), or null. */
const mapIn = (t) => {
  if (ts.isTypeReferenceNode(t)) return mapValue(t.typeName.getText(), t.typeArguments);
  return ts.isUnionTypeNode(t) ? t.types.map(mapIn).find(Boolean) ?? null : null;
};

/** `null as Promise<…> | null`, `new Map() as Map<…, Promise<…>>`: a place made empty, its type written at the value. */
const holdsHere = (n) => {
  const made = n.expression.kind === ts.SyntaxKind.NullKeyword || n.expression.getText() === "undefined";
  return made ? holdsPromise(n.type) : ts.isNewExpression(n.expression) && holdsPromise(mapIn(n.type));
};

/** The names in `text` that hold a promise by hand, with their lines. */
export function heldByHand(path, text) {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.ES2022, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out = [];
  const found = (node, name) => {
    const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    if (!out.some((f) => f.name === name && f.line === line)) out.push({ name, line });
  };
  /** the name a value is given: its variable, field or property */
  const named = (node) => {
    for (let n = node.parent; n; n = n.parent) {
      if ((ts.isVariableDeclaration(n) || ts.isPropertyDeclaration(n) || ts.isPropertyAssignment(n)) && n.name) return n.name.getText();
      if (ts.isStatement(n)) break;
    }
    return "(no name)";
  };
  const visit = (n) => {
    const readonly = (d) => ts.getCombinedModifierFlags(d) & ts.ModifierFlags.Readonly;
    if (ts.isVariableDeclaration(n) && n.type) {
      const v = mapIn(n.type);
      if (v ? holdsPromise(v) : !(ts.getCombinedNodeFlags(n) & ts.NodeFlags.Const) && holdsPromise(n.type)) found(n, n.name.getText());
    } else if ((ts.isPropertyDeclaration(n) || ts.isPropertySignature(n)) && n.type && holdsPromise(readonly(n) ? mapIn(n.type) : n.type)) {
      found(n, n.name.getText());
    } else if (ts.isAsExpression(n) && !ts.isAsExpression(n.parent) && holdsHere(n)) {
      found(n, named(n));
    } else if (ts.isNewExpression(n)) {
      const v = mapValue(n.expression.getText(), n.typeArguments);
      if (v && holdsPromise(v)) found(n, named(n));
    } else if (ts.isCallExpression(n) && /(^|\.)use(Ref|State)$/.test(n.expression.getText()) && n.typeArguments?.some(holdsPromise)) {
      found(n, named(n));
    }
    ts.forEachChild(n, visit);
  };
  visit(file);
  return out;
}

/** What is wrong: each place not in `allowed`, and each line of `allowed` that matches nothing. */
export function problems(files, allowed) {
  const out = [], used = new Set();
  for (const [path, text] of files) {
    for (const { name, line } of heldByHand(path, text)) {
      const key = `${path}: ${name}`;
      if (key in allowed) used.add(key);
      else out.push(`${path}:${line}: ${name} holds a promise by hand; use loadOnce, loadOnceBy or loadOnceFor of @app/core`);
    }
  }
  for (const key of Object.keys(allowed)) if (!used.has(key)) out.push(`ALLOWED names "${key}", which holds no promise now: take the line out`);
  return out;
}

/** The app's own code under `root`: no tests, no declarations, not the helper. */
export function sources(root) {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === "dist") continue;
      const p = join(dir, e.name), rel = relative(root, p);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$|\.d\.ts$/.test(e.name) && rel !== HELPER) out.push([rel, readFileSync(p, "utf8")]);
    }
  };
  ROOTS.forEach((r) => walk(join(root, r)));
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = sources(APP), bad = problems(files, ALLOWED);
  if (bad.length) {
    console.error(`load-once: ${bad.length} to fix\n${bad.map((b) => `  ${b}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`load-once: ${files.length} files, ${Object.keys(ALLOWED).length} places hold a promise by hand, each with its reason`);
}
