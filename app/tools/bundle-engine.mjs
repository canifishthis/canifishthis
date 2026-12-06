#!/usr/bin/env node
/**
 * (T1411, T1433) WHAT A PHONE BUNDLE CARRIES OF THE MAP, read from its source maps: `node tools/bundle-engine.mjs
 * <export dir>` after `expo export --platform android --platform ios --source-maps`. Each platform's bundle must hold
 * the phone map's own files (`PHONE_MAP`: the phone map, the Mapbox engine's set-up and its imagery,
 * `engine-imagery/index.native.ts`, which Metro picks by platform) and none of the web map's (`WEB_MAP`); it prints what
 * it found per platform, or fails naming it. CI's bundles job runs it (`.github/workflows/app-ci.yml`).
 *
 * (T1411 review) It also fails a bundle that carries a test-bed-only file (`TEST_BED_ONLY`): the corridor seed is
 * `require`d behind EXPO_PUBLIC_PAN_PROBE, which only the test bed's builds set, so no other bundle may hold it.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The phone map's own files: every phone bundle carries each. */
export const PHONE_MAP = ["packages/map/src/native/PhoneMap.tsx", "packages/map/src/native/mapbox/setup.ts",
                          "packages/core/src/engine-imagery/index.native.ts"];
/** The web map's own files: no phone bundle carries any. */
export const WEB_MAP = ["packages/map/src/Map.web.tsx", "packages/map/src/web/WebMap.tsx", "packages/core/src/engine-imagery/index.web.ts"];

/** Files only a test-bed build (EXPO_PUBLIC_PAN_PROBE=1) may carry. */
export const TEST_BED_ONLY = ["packages/ui-native/src/corridors/native/bench.ts"];
const carries = (sources, f) => sources.some((s) => s.replace(/\\/g, "/").endsWith(f));
/** The test-bed-only files a bundle's sources carry. */
export const testBedFiles = (sources) => TEST_BED_ONLY.filter((f) => carries(sources, f));

/** What a phone bundle's sources miss of the phone map, and carry of the web map's. */
export function phoneMap(sources) {
  return { missing: PHONE_MAP.filter((f) => !carries(sources, f)), web: WEB_MAP.filter((f) => carries(sources, f)) };
}

function main([dir]) {
  if (!dir) { console.error("usage: bundle-engine.mjs <export dir>"); return 2; }
  let fails = 0;
  for (const platform of ["android", "ios"]) {
    const at = join(dir, "_expo/static/js", platform);
    const maps = readdirSync(at).filter((f) => f.endsWith(".map"));
    if (maps.length !== 1) { console.error(`bundle-engine: ${at} holds ${maps.length} source maps, not 1 (export with --source-maps)`); fails++; continue; }
    const sources = JSON.parse(readFileSync(join(at, maps[0]), "utf8")).sources;
    const { missing, web } = phoneMap(sources);
    const bed = testBedFiles(sources);
    if (bed.length) { console.error(`bundle-engine: the ${platform} bundle carries test-bed-only code: ${bed.join(", ")}`); fails++; }
    if (missing.length || web.length) {
      console.error(`bundle-engine: the ${platform} bundle misses [${missing.join(", ")}] and carries the web map's [${web.join(", ")}]`);
      fails++;
    } else console.log(`bundle-engine: ${platform} bundle, the phone map (${PHONE_MAP.join(", ")})`);
  }
  return fails ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
