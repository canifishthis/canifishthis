#!/usr/bin/env node
/**
 * (T1100, owner 2026-12-07: "A: in the page") THE OPEN-SOURCE NOTICES: every package and font the app ships, its licence and
 * the licence text, generated from the lockfile, never kept by hand (AGENTS 40's spirit: a value is derived, not typed twice).
 *
 *   node tools/build-notices.mjs           -> `pnpm notices:build`: writes the list and the texts
 *   node tools/build-notices.mjs --check   -> `pnpm notices` (in `pnpm check`): writes nothing; fails when the committed list or a
 *                                             text differs from what the lockfile and the installed packages give now
 *
 * WHAT SHIPS: every `dependencies` entry of every workspace package that is not one of ours (`@app/*`) — the phone app, the web
 * bundle, the packages they import. Dev tools are not listed (nothing of them ships). Each is read in the lockfile's
 * `importers` (name, version) and then from the INSTALLED package of that version (its `license`, its licence file). It FAILS,
 * and never guesses, on: a package not installed at the lockfile's version; a licence not in `ALLOWED`; a licence with no
 * text (no LICENSE file, no upstream copy in tools/notices-upstream and no `author` to compose the standard text from).
 *
 * ONLY DIRECT DEPENDENCIES are listed (what the lockfile's importers name). The packages those bundle in turn (React Native's
 * own tree, Expo's modules' dependencies) are not: a transitive list is a separate, much longer decision.
 *
 * THE TEXTS ARE OURS: `LICENSES/packages/<slug>.txt`, copied into the site by the SEO build and linked as
 * `<site>/licences/<slug>.txt` ("self-host everything"), never a third party's page.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = fileURLToPath(new URL("..", import.meta.url));
const OUT_TS = join(APP, "packages/core/src/notices.generated.ts");
const OUT_DIR = join(APP, "LICENSES/packages");
/** A package that ships no licence file: its upstream repository's own LICENSE, copied verbatim (checked on GitHub 2026-12-07:
 *  protomaps/PMTiles `LICENSE`, protomaps/basemaps `LICENSE.md`). Without a file here the standard text is composed from `author`. */
const UPSTREAM = join(APP, "tools/notices-upstream");

/** The licences the app may ship. A package under any other is a decision for the owner, so it fails here. */
const ALLOWED = new Set(["MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "MIT AND OFL-1.1", "OFL-1.1", "0BSD"]);

/** The standard words of the two licences a package may ship without a file of its own (composed with its `author`). */
const STANDARD = {
  "MIT": (who) => `MIT License\n\nCopyright (c) ${who}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n`,
  "BSD-3-Clause": (who) => `BSD 3-Clause License\n\nCopyright (c) ${who}\nAll rights reserved.\n\nRedistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:\n\n1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.\n\n2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.\n\n3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.\n\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.\n`,
};

const slugOf = (name) => name.replace(/^@/, "").replace(/\//g, "__");

/** The lockfile's importers: `{ "apps/mobile": { "expo": "58.0.19", ... } }`, dependencies only. Fails on a shape it does not know. */
export function lockedDependencies(lockText) {
  const lines = lockText.split("\n");
  const at = lines.indexOf("importers:");
  if (at < 0) throw new Error("pnpm-lock.yaml: no `importers:` section");
  const out = {};
  let importer = null, section = null, name = null;
  for (const line of lines.slice(at + 1)) {
    if (line && !line.startsWith(" ")) break;                                  // the next top-level key: importers are done
    const m = line.match(/^( *)(\S.*?):\s*(.*)$/);
    if (!m) continue;
    const [, indent, key, value] = m;
    const n = indent.length;
    if (n === 2) { importer = key.replace(/^'|'$/g, ""); section = null; out[importer] = {}; }
    else if (n === 4) section = key;
    else if (n === 6 && section === "dependencies") name = key.replace(/^'|'$/g, "");
    else if (n === 8 && section === "dependencies" && key === "version") {
      if (value.startsWith("link:")) continue;                                  // a workspace package: ours
      out[importer][name] = value.replace(/\(.*$/, "");                         // 5.10.1(react-native@...) -> 5.10.1
    }
  }
  return out;
}

const LICENCE_FILE = /^(licen[sc]e|copying)([-_.].*)?$/i;

/** The installed package a workspace package resolves `name` to, at the version the lockfile names. */
function installed(importerDir, name, version) {
  let dir = importerDir;                                          // node's lookup, by hand: a package's `exports` may hide its package.json
  while (!existsSync(join(dir, "node_modules", name, "package.json"))) {
    if (dirname(dir) === dir) throw new Error(`notices: ${name} is not installed for ${importerDir}; run pnpm install`);
    dir = dirname(dir);
  }
  dir = join(dir, "node_modules", name);
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  if (pkg.version !== version) throw new Error(`notices: ${name} is installed at ${pkg.version} but the lockfile names ${version}; run pnpm install`);
  return { dir, pkg };
}

/** One package's row and its licence text. */
function noticeOf(importerDir, name, version) {
  const { dir, pkg } = installed(importerDir, name, version);
  const licence = typeof pkg.license === "string" ? pkg.license : null;
  if (!licence || !ALLOWED.has(licence)) throw new Error(`notices: ${name}@${version} is under "${licence ?? "no licence"}", which is not one the app may ship (tools/build-notices.mjs ALLOWED)`);
  const files = readdirSync(dir).filter((f) => LICENCE_FILE.test(f)).sort();
  let text;
  if (files.length) text = files.map((f) => `${files.length > 1 ? `== ${f} ==\n\n` : ""}${readFileSync(join(dir, f), "utf8").trim()}\n`).join("\n");
  else if (existsSync(join(UPSTREAM, `${slugOf(name)}.txt`))) text = readFileSync(join(UPSTREAM, `${slugOf(name)}.txt`), "utf8");
  else {
    const who = (typeof pkg.author === "string" ? pkg.author : pkg.author?.name ?? "").replace(/\s*[<(].*$/, "").trim();
    const compose = STANDARD[licence];
    if (!compose || !who) throw new Error(`notices: ${name}@${version} ships no licence file and no text can be composed for "${licence}" with author "${who}"`);
    text = `${compose(who)}\n(${name} ships no licence file. This is the standard ${licence} text with the copyright holder its package.json names.)\n`;
  }
  return { row: { name, version, licence, slug: slugOf(name) }, text };
}

/** Everything the lockfile and the installed packages give now: the module's source and each text. */
export function build() {
  const locked = lockedDependencies(readFileSync(join(APP, "pnpm-lock.yaml"), "utf8"));
  const byName = new Map();
  for (const [importer, deps] of Object.entries(locked)) {
    if (importer === ".") continue;                                             // the root's are dev tools
    for (const [name, version] of Object.entries(deps)) {
      const have = byName.get(name);
      if (have && have.version !== version) throw new Error(`notices: ${name} is at ${have.version} and ${version} in different packages; list one`);
      if (!have) byName.set(name, { version, importer });
    }
  }
  if (!byName.size) throw new Error("notices: the lockfile names no shipped package");
  const made = [...byName].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([name, { version, importer }]) => noticeOf(join(APP, importer), name, version));
  const rows = made.map((m) => m.row);
  const texts = new Map(made.map((m) => [`${m.row.slug}.txt`, m.text]));
  const ts = `/**
 * GENERATED by \`pnpm notices:build\` (tools/build-notices.mjs) from pnpm-lock.yaml and the installed packages. Do not edit.
 *
 * (T1100) Every package and font the app ships, its licence, and the slug of its licence text (\`LICENSES/packages/<slug>.txt\`,
 * served by the site at \`/licences/<slug>.txt\`). \`pnpm notices\` fails when this file or a text is stale.
 */
export const NOTICES = ${JSON.stringify(rows, null, 2)} as const;
`;
  return { ts, texts };
}

const stale = [];
function main(check) {
  const { ts, texts } = build();
  const same = (file, want) => existsSync(file) && readFileSync(file, "utf8") === want;
  if (check) {
    if (!same(OUT_TS, ts)) stale.push(`${OUT_TS} differs from the lockfile`);
    const have = existsSync(OUT_DIR) ? readdirSync(OUT_DIR) : [];
    for (const [f, t] of texts) if (!same(join(OUT_DIR, f), t)) stale.push(`LICENSES/packages/${f} is missing or differs`);
    for (const f of have) if (!texts.has(f)) stale.push(`LICENSES/packages/${f} is no package's text any more`);
    if (stale.length) {
      console.error(`notices: the open-source list is stale (run \`pnpm notices:build\`):\n  ${stale.join("\n  ")}`);
      process.exit(1);
    }
    console.log(`notices: ${texts.size} packages, list and texts current`);
    return;
  }
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });
  for (const [f, t] of texts) writeFileSync(join(OUT_DIR, f), t);
  writeFileSync(OUT_TS, ts);
  console.log(`notices: wrote ${texts.size} packages`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { main(process.argv.includes("--check")); } catch (e) { console.error(String(e instanceof Error ? e.message : e)); process.exit(1); }
}
