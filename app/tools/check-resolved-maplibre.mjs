#!/usr/bin/env node
/**
 * T1326 — the iPhone archive carries the PINNED MapLibre iOS package. Run by deploy/staging/build-ios-testflight.sh after
 * `xcodebuild archive`:
 *   node app/tools/check-resolved-maplibre.mjs <Package.resolved> <version> <tag commit>
 * Package.resolved (what Xcode resolved for the workspace) must hold exactly one `maplibre-gl-native-distribution` pin, at
 * `<version>` (an exact-version package spec, so the version is the proof; the distribution repo's revision is not the
 * tag's source commit and is not compared). Exit 1, naming what differs; a missing or unreadable file, or no such pin, is a failure, never a pass.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** pure: the problem (one line) with `resolved` (parsed Package.resolved) against the pinned version, or null. */
export function resolvedProblem(resolved, version) {
  const pins = (resolved?.pins ?? resolved?.object?.pins ?? []).filter((p) => /maplibre-gl-native-distribution/i.test(p.location ?? p.repositoryURL ?? ""));
  if (pins.length !== 1) return `Package.resolved holds ${pins.length} maplibre-gl-native-distribution pins, not exactly 1`;
  const got = pins[0].state?.version;
  if (got !== version) return `Package.resolved has MapLibre iOS ${got ?? "(no version)"}, not the pinned ${version}`;
  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, version, commit] = process.argv.slice(2);
  if (!file || !version || !commit) { console.error("usage: check-resolved-maplibre.mjs <Package.resolved> <version> <commit>"); process.exit(2); }
  try {
    const problem = resolvedProblem(JSON.parse(readFileSync(file, "utf8")), version);
    if (problem) { console.error(`FAIL ${file}: ${problem} (app/tools/maplibre-ios/pin.env, T1326)`); process.exit(1); }
    console.log(`MapLibre iOS ${version} resolved (the pin's source tag commit ${commit.slice(0, 7)})`);
  } catch (e) {
    console.error(`FAIL ${file}: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
