#!/usr/bin/env node
/**
 * (T1155) THE PHONE'S STYLE AGAINST MAPBOX'S OWN STYLE RULES, run by hand on the owner's Mac during the Mapbox trial.
 *
 * Mapbox's validator (`@mapbox/mapbox-gl-style-spec`) is licensed only to holders of a Mapbox account, for Mapbox
 * products, so it is NOT a dependency of this repo and never runs in CI (owner 2026-12-03, T1155 "## Owner": "Mac-only
 * script"). This script installs the pinned version into a cache folder outside the repo the first time
 * (`~/.cache/canifishthis/mapbox-style-spec`), under the owner's account licence.
 *
 * What it checks: every phone look of `tools/style-golden.test.ts`, composed by the Mapbox engine's own dialect
 * (`native/style.ts` `mapboxSpelling`): the test writes them when `MAPBOX_STYLE_DUMP` names a file, so this checks the very
 * styles a Mapbox build draws, never a copy of the composition.
 *
 *   node app/tools/mapbox-style-check.mjs        exit 0: no error in any look; 1: the errors, each once, with its looks
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const VERSION = "14.36.1";
const CACHE = join(homedir(), ".cache", "canifishthis", "mapbox-style-spec");
const PKG = join(CACHE, "node_modules", "@mapbox", "mapbox-gl-style-spec");
const APP = resolve(import.meta.dirname, "..");

const installed = () => existsSync(join(PKG, "package.json"))
  && JSON.parse(readFileSync(join(PKG, "package.json"), "utf8")).version === VERSION;
if (!installed()) {
  console.log(`installing @mapbox/mapbox-gl-style-spec@${VERSION} into ${CACHE} (Mapbox account licence; not in the repo)`);
  mkdirSync(CACHE, { recursive: true });
  execFileSync("npm", ["install", "--prefix", CACHE, "--no-save", "--no-audit", "--no-fund",
    `@mapbox/mapbox-gl-style-spec@${VERSION}`], { stdio: "inherit" });
  if (!installed()) throw new Error(`mapbox-style-check: @mapbox/mapbox-gl-style-spec@${VERSION} is not in ${PKG} after npm install`);
}
const spec = await import(pathToFileURL(join(PKG, JSON.parse(readFileSync(join(PKG, "package.json"), "utf8")).main)).href);
const validate = spec.validate ?? spec.default?.validate;
if (typeof validate !== "function") throw new Error(`mapbox-style-check: no validate() exported by ${PKG}`);

/** The Mapbox engine's styles, composed by the golden test (it fails, and so does this, if any look is wrong). */
const dir = mkdtempSync(join(tmpdir(), "mapbox-style-check-"));
const dump = join(dir, "styles.json");
try {
  execFileSync("pnpm", ["exec", "vitest", "run", "tools/style-golden.test.ts"],
    { cwd: APP, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, MAPBOX_STYLE_DUMP: dump } });
} catch (e) {
  rmSync(dir, { recursive: true, force: true });
  throw new Error(`mapbox-style-check: tools/style-golden.test.ts failed, so its styles are not checked (${e.message})`);
}
if (!existsSync(dump)) throw new Error(`mapbox-style-check: the golden test wrote no ${dump} (MAPBOX_STYLE_DUMP)`);
const styles = JSON.parse(readFileSync(dump, "utf8"));
rmSync(dir, { recursive: true, force: true });
const looks = Object.keys(styles);
if (!looks.length) throw new Error("mapbox-style-check: the golden test composed no phone look for Mapbox");
/** error message -> the looks it is found in */
const found = new Map();
for (const name of looks)
  for (const e of validate(styles[name])) {
    const looksOf = found.get(e.message) ?? [];
    looksOf.push(name);
    found.set(e.message, looksOf);
  }

console.log(`${looks.length} phone looks checked against Mapbox's style spec ${VERSION}`);
if (!found.size) { console.log("no errors"); process.exit(0); }
for (const [message, looksOf] of found)
  console.log(`✗ ${message}\n    in ${looksOf.length} look(s), e.g. ${looksOf[0]}`);
process.exit(1);
