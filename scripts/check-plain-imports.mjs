#!/usr/bin/env node
/**
 * (T1339 item 1) Plain-node import check for the deploy/ workers. A `.js` / `.mjs` file under deploy/ runs under PLAIN node (no
 * bundler, no TypeScript resolver): every relative import it makes, and every relative import of the files those reach, must
 * resolve to a file exactly as written. caught (T1337, 2026-11-30): data-worker.js gained `import ... "app/packages/core/src/
 * gaugeShards"` (no extension; vitest bundles that happily): only a Python-wrapped node test, 18 minutes into before_pr.sh,
 * showed it. This reads the import graph (no module is executed) and resolves each specifier the way node does
 * (the file exactly as written); a miss is named with the file and line. A second miss kind: a TS-only form plain node cannot strip
 * (`import type` is skipped; an `enum` or a namespace is not looked for here).
 *
 *   node scripts/check-plain-imports.mjs [file ...]     default: every tracked .js/.mjs under deploy/
 * exit 0 ok, 1 an import that does not resolve, 2 usage. ~0.2 s.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// static `import x from "s"`, `import "s"`, `export ... from "s"`, and a literal `import("s")`; `import type` is erased by node
const SPEC = /(?:^|[\n;])\s*(?:import(?!\s+type\b)(?:[\s\S]*?\sfrom)?|export(?!\s+type\b)[^;'"`]*?\sfrom)\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g;

export function specifiersOf(text) {
  const out = [];
  for (const m of text.matchAll(SPEC)) {
    const s = m[1] ?? m[2];
    const line = text.slice(0, m.index + (m[0].length - m[0].trimStart().length)).split("\n").length;
    out.push({ spec: s, line });
  }
  return out;
}

/** every unresolved relative import reachable from `files`: [{ file, line, spec }] */
export function unresolved(files) {
  const seen = new Set(), bad = [], todo = files.map((f) => resolve(f));
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    if (!existsSync(f)) continue;
    for (const { spec, line } of specifiersOf(readFileSync(f, "utf8"))) {
      if (!spec.startsWith(".") && !spec.startsWith("/")) continue;   // node: builtins and packages are not this check's
      // node's ESM rule for a relative specifier: the file exactly as written (no extension search, no directory index)
      const path = spec.startsWith("/") ? spec : resolve(dirname(f), spec);
      if (!existsSync(path) || !statSync(path).isFile()) { bad.push({ file: f, line, spec }); continue; }
      if (/\.(m?js|ts|mts)$/.test(path)) todo.push(path);
    }
  }
  return bad;
}

function main(argv) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const files = argv.length ? argv
    : execFileSync("git", ["ls-files", "deploy/**/*.js", "deploy/**/*.mjs"], { cwd: root, encoding: "utf8" })
      .split("\n").filter(Boolean).map((f) => resolve(root, f));
  const bad = unresolved(files);
  for (const b of bad) {
    console.error(`check-plain-imports: ${b.file.replace(root + "/", "")}:${b.line} imports "${b.spec}", which plain node cannot resolve ` +
      "(write the extension, e.g. .ts or .js; vitest hides this)");
  }
  if (!bad.length) console.log(`check-plain-imports: ${files.length} plain-JS file(s) under deploy/ resolve every relative import`);
  return bad.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
