#!/usr/bin/env node
/**
 * (T1791) A PLATFORM PAIR KEEPS THE PROMISE OF ITS SHARED DECLARATION. `x.web.ts` and `x.native.ts` (or `x.ios.ts` and
 * `x.android.ts`) are typed for every caller by one `x.d.ts`. TypeScript never compares the three: a caller is checked
 * against the declaration, each side against itself, so a side that takes another argument or answers another shape
 * compiles everywhere and breaks on that platform only. check-platform.mjs compares the NAMES; this compares the TYPES.
 *
 *   a value (function, const, class)   the side's type must be assignable to the declared one
 *   a type (interface, type)           the side's and the declared one must be assignable both ways
 *   a name                             a declared value must be on every side (a type may live in the declaration alone),
 *                                      and a side exports no name the declaration lacks
 *   an import                          must be found: what it brings is `any` otherwise, and `any` fits everything
 *
 * What TypeScript itself lets through passes here too: an `any` written on a side, a method's wider or narrower argument,
 * a side that ignores an option.
 *
 *   node tools/check-pair-types.mjs
 */
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOTS = ["packages", "apps/mobile/src"];
/** "Cannot find module", "could not find a declaration file for module", "cannot find name" / "namespace"
 *  (`skipLibCheck` off below: with it on, TypeScript says nothing about a .d.ts file, ours included) */
const UNFOUND = new Set([2307, 7016, 2304, 2503]);
const SIDE = /^(.+)\.(web|native|ios|android)\.tsx?$/;

/** Every platform pair under `dirs`: its stem (a path without suffix) and the file of each side. */
export function pairs(dirs) {
  const out = new Map();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === "dist") continue;
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const m = SIDE.exec(p);
        if (m && !m[1].endsWith(".test")) out.set(m[1], { ...out.get(m[1]), [m[2]]: p });
      }
    }
  };
  dirs.forEach(walk);
  return out;
}

/** What is wrong between each pair and its declaration, one line each; paths relative to `root`. */
export function mismatches(found, root) {
  const out = [];
  const typed = [...found].filter(([stem]) => {
    if (existsSync(`${stem}.d.ts`)) return true;
    out.push(`${relative(root, stem)}: no ${relative(dirname(stem), stem)}.d.ts, so nothing types its callers`);
    return false;
  });
  const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
                    strict: true, noUncheckedIndexedAccess: true, skipLibCheck: false, jsx: ts.JsxEmit.ReactJSX, noEmit: true };
  const program = ts.createProgram(typed.flatMap(([stem, sides]) => [`${stem}.d.ts`, ...Object.values(sides)]), options);
  const checker = program.getTypeChecker();
  for (const file of typed.flatMap(([stem, sides]) => [`${stem}.d.ts`, ...Object.values(sides)]))
    for (const d of program.getSemanticDiagnostics(program.getSourceFile(file)))
      if (UNFOUND.has(d.code)) out.push(`${relative(root, file)}: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`);
  const names = (file) => {
    const mod = checker.getSymbolAtLocation(program.getSourceFile(file));
    return new Map((mod ? checker.getExportsOfModule(mod) : []).map((s) => [s.name, s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s]));
  };
  const show = (t) => checker.typeToString(t, undefined, ts.TypeFormatFlags.NoTruncation);
  for (const [stem, sides] of typed) {
    const declared = names(`${stem}.d.ts`);
    for (const file of Object.values(sides)) {
      const at = relative(root, file), side = names(file);
      for (const name of side.keys()) if (!declared.has(name)) out.push(`${at}: exports \`${name}\`, which the declaration does not name`);
      for (const [name, want] of declared) {
        const have = side.get(name);
        if (!have) {
          if (want.flags & ts.SymbolFlags.Value) out.push(`${at}: \`${name}\` is declared and not exported`);
          continue;
        }
        if (want === have) continue; // re-exported from the same place
        for (const [kind, type, bothWays] of [[ts.SymbolFlags.Value, (s) => checker.getTypeOfSymbol(s), false],
                                              [ts.SymbolFlags.Type, (s) => checker.getDeclaredTypeOfSymbol(s), true]]) {
          if (!(want.flags & kind)) continue;
          if (!(have.flags & kind)) {
            out.push(`${at}: \`${name}\` is declared as a ${bothWays ? "type" : "value"} and is not one here`);
            continue;
          }
          const w = type(want), h = type(have);
          if (!checker.isTypeAssignableTo(h, w) || (bothWays && !checker.isTypeAssignableTo(w, h)))
            out.push(`${at}: \`${name}\` does not fit its declaration\n    declared: ${show(w)}\n    here:     ${show(h)}`);
        }
      }
    }
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = pairs(ROOTS.map((r) => join(APP, r)));
  const wrong = mismatches(found, APP);
  for (const w of wrong) console.error(`✗ ${w}`);
  if (wrong.length) {
    console.error(`\n${wrong.length} platform pair fault(s): the declaration, the web side and the phone side must agree (app/README.md "Web and native code")`);
    process.exit(1);
  }
  console.log(`✓ ${found.size} platform pairs fit their declarations, type by type`);
}
