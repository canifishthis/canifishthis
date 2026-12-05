#!/usr/bin/env node
/**
 * (T1411) WHICH MAP ENGINE A PHONE BUNDLE CARRIES, read from its source maps: `node tools/bundle-engine.mjs <export dir>
 * <engine>` after `expo export --platform android --platform ios --source-maps`. Each platform's bundle must hold the
 * engine's own files (`packages/map/src/native/<engine>/index.ts`, `packages/core/src/engine-imagery/<engine>.ts`, which
 * Metro picks: `apps/mobile/map-engine.js` `engineResolver`) and no other engine's; it prints the engine per platform, or
 * fails naming what it found. CI's bundles job runs it for every engine (`.github/workflows/app-ci.yml`).
 *
 * (T1411 review) It also fails a bundle that carries a test-bed-only file (`TEST_BED_ONLY`): the corridor seed is
 * `require`d behind EXPO_PUBLIC_PAN_PROBE, which only the test bed's builds set, so no other bundle may hold it.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { MAP_ENGINES } = createRequire(import.meta.url)("../apps/mobile/map-engine.js");

/** Each engine's own files in a bundle's sources. */
export const engineFiles = (engine) => [`packages/map/src/native/${engine}/index.ts`, `packages/core/src/engine-imagery/${engine}.ts`];

/** Files only a test-bed build (EXPO_PUBLIC_PAN_PROBE=1) may carry. */
export const TEST_BED_ONLY = ["packages/ui-native/src/corridors/native/bench.ts"];
/** The test-bed-only files a bundle's sources carry. */
export const testBedFiles = (sources) =>
  TEST_BED_ONLY.filter((f) => sources.some((s) => s.replace(/\\/g, "/").endsWith(f)));

/** The engines a bundle's sources carry, and what is missing of the one asked for. */
export function bundleEngines(sources, engine) {
  const has = (f) => sources.some((s) => s.replace(/\\/g, "/").endsWith(f));
  return { carried: MAP_ENGINES.filter((e) => engineFiles(e).some(has)), missing: engineFiles(engine).filter((f) => !has(f)) };
}

function main([dir, engine]) {
  if (!dir || !MAP_ENGINES.includes(engine)) {
    console.error(`usage: bundle-engine.mjs <export dir> <engine: ${MAP_ENGINES.join(" | ")}>`); return 2;
  }
  let fails = 0;
  for (const platform of ["android", "ios"]) {
    const at = join(dir, "_expo/static/js", platform);
    const maps = readdirSync(at).filter((f) => f.endsWith(".map"));
    if (maps.length !== 1) { console.error(`bundle-engine: ${at} holds ${maps.length} source maps, not 1 (export with --source-maps)`); fails++; continue; }
    const sources = JSON.parse(readFileSync(join(at, maps[0]), "utf8")).sources;
    const { carried, missing } = bundleEngines(sources, engine);
    const bed = testBedFiles(sources);
    if (bed.length) { console.error(`bundle-engine: the ${platform} bundle carries test-bed-only code: ${bed.join(", ")}`); fails++; }
    if (missing.length || carried.length !== 1) {
      console.error(`bundle-engine: the ${platform} bundle built for ${engine} carries [${carried.join(", ")}]; missing: ${missing.join(", ") || "nothing"}`);
      fails++;
    } else console.log(`bundle-engine: ${platform} bundle, map engine ${engine} (${engineFiles(engine).join(", ")})`);
  }
  return fails ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
