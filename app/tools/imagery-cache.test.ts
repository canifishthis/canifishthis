/**
 * (T1148, owner 2026-11-26 "Keep cache, reword the page") THE PRIVACY WORDS AND THE MAP'S DEVICE CACHE MOVE TOGETHER.
 *
 * The phone's map SDK (MapLibre Native until T1433, Mapbox since) keeps the satellite pictures in its own ambient
 * cache on the phone. The app never sets, sizes or clears that cache, so the privacy page and the Sources line say the pictures
 * "may be kept" on the device. Two halves, each failing without the other:
 *
 *   - the words: the privacy page and the app's Sources line carry core's sentences, whole, and neither says the
 *     imagery is "not stored" / "never stored";
 *   - the setting: no source of ours (packages, the mobile shell, its plugins and modules, the patches) names the
 *     engine's cache controls. A change that turns the cache off, sizes it or clears it fails here, and is fixed by
 *     changing `IMAGERY_KEPT_PRIVACY` / `IMAGERY_KEPT_SOURCES` (the owner clears the words) and this list together.
 *
 * (T1581, owner 2026-12-15 "A: keep the words (Recommended)") ONE CLEAR IS ALLOWED: Remove frees a removed satellite area's
 * pictures at once through Mapbox's `clearAmbientCache` (rnmapbox patch → `corridorPacks.free`). The words stay as they are.
 * That one name is allowed in `ONE_CLEAR`'s files alone; anywhere else it fails, and every other control (sizing the cache,
 * turning it off, resetting it) fails everywhere, those files too. (T1581 review) The one clear is pinned exactly: one call
 * in `corridorPacks.ts` (its comments and the bridge's typed declaration aside), the patch's own lines counted, and
 * `packs.free(` (the clear's only way in) called from the saver alone. (T1584 step 2) The saver's launch sweep is the
 * same clear, once per phone at the first `start()` (mark `satellite-swept.txt`), in the frees' line with their timeout:
 * it frees the pictures areas removed before T1581 left. It calls the one `packs.free(` the Removes use, so this pin holds.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { IMAGERY_ATTRIBUTION, IMAGERY_KEPT_PRIVACY, IMAGERY_KEPT_SOURCES, IMAGERY_SAVED_PRIVACY, LICENCE_ROWS, licencesVM } from "@app/core";
import { privacyBody } from "./seo/html";

const APP = fileURLToPath(new URL("..", import.meta.url));
const text = (html: string) => html.replace(/<[^>]+>/g, "");

/** the engine's cache controls, by the names they have had: the bindings' JS and the native SDKs (T1148, T1433) */
const CACHE_CONTROLS = /ambientCache|AmbientCacheSize|setMaximumAmbientCache|invalidateAmbientCache|resetDatabase|MLNOfflineStorage|OfflineManager/i;
/** (T1581, owner 2026-12-15) the one clear, and the only files it may be named in (from `app/`) */
const ONE_CLEAR = { name: /\bclearAmbientCache\b/g,
                    files: ["packages/map/src/native/mapbox/corridorPacks.ts", "patches/@rnmapbox__maps@10.3.19.patch"] };
/** (T1581 review) the one clear pinned: calls in corridorPacks.ts's code, the patch's added lines naming it, its two native
 *  calls (Android `tileStore.clearAmbientCache {`, iOS `self.tileStore.clearAmbientCache {`), and where `packs.free(` may be */
const PINNED = { packsCalls: 1, patchLines: 9, patchNativeCalls: 2, freeFrom: ["packages/ui-native/src/corridors/native/saver.ts"] };
/** TS/JS code without its comments (a `//` inside a string is not in these files) */
const code = (body: string) => body.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
const count = (body: string, re: RegExp) => (body.match(re) ?? []).length;
/** a file's text as the guard reads it: the one clear taken out of its own files only */
const guardText = (rel: string, body: string) => (ONE_CLEAR.files.includes(rel) ? body.replace(ONE_CLEAR.name, "") : body);
const SOURCE = /\.(ts|tsx|js|mjs|kt|swift|m|mm|h|cpp|java|patch|pro)$/;
const SKIP = new Set(["node_modules", "dist", ".expo", "build", ".gradle", ".cxx", "Pods"]);
/** the generated native projects are not source (AGENTS 31); a module's own android/ and ios/ folders are, and are read */
const GENERATED = [join(APP, "apps/mobile/android"), join(APP, "apps/mobile/ios")];

function sources(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP.has(e.name) && !GENERATED.includes(join(dir, e.name))) sources(join(dir, e.name), out); }
    else if (SOURCE.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(join(dir, e.name));
  }
  return out;
}

describe("T1148 satellite pictures and the map's device cache", () => {
  it("the privacy page says what may be kept, in core's whole sentence, and never 'not stored'", () => {
    const page = text(privacyBody({ name: "Can I Fish This", origin: "https://example.invalid", contact: null, verification: { google: null, bing: null } }, "2026-11-26"));
    expect(IMAGERY_KEPT_PRIVACY).toBe(
      "Satellite pictures you have looked at may be kept on your device so they load faster; they are not sent anywhere else.");
    expect(page).toContain(`The phone app asks Mapbox; the website asks Esri. That company sees those requests and your IP address. Satellite imagery needs the internet, except areas you save for offline use. The phone app's map is made by Mapbox. Each time the map opens, the app tells Mapbox, with a random number for this install, so Mapbox can count its users. Mapbox's own location data collection is turned off. Saving a satellite area for offline use downloads it from Mapbox. ${IMAGERY_KEPT_PRIVACY} ${IMAGERY_SAVED_PRIVACY}Sharing and directions`);
    // (T1122) the owner's words 2026-12-07: both engines named, Mapbox in the services list, recent searches stay local
    expect(page).toContain("When you turn satellite imagery on, the app asks for picture tiles of the area you are looking at. The phone app asks Mapbox; the website asks Esri. That company sees those requests and your IP address.");
    expect(page).toContain("(Cloudflare, Open-Meteo, Esri, Mapbox, Apple");
    expect(page).toContain("Your recent searches stay on your device.");
    expect(IMAGERY_SAVED_PRIVACY).toBe("Satellite areas you save for offline use stay on your phone until you remove them.");
    expect(page).not.toMatch(/imagery[^.]*\b(not|never) stored/i);
  });

  it("the app's Sources line and licences table say the same, and never 'never stored'", () => {
    // (T1380) the Sources page is ONE list: the satellite row says where it is shown and what may be kept, under its own words
    const row = licencesVM().rows.find((s) => s.k === "imagery")!;
    expect(row.wording).toContain(IMAGERY_ATTRIBUTION);
    expect(row.details).toEqual([IMAGERY_KEPT_SOURCES]);
    expect(IMAGERY_KEPT_SOURCES).toBe("Pictures you have viewed may be kept on this device so they load faster.");
    expect(LICENCE_ROWS.find((s) => s.k === "imagery")!.shows).toBe("The Satellite view on the web app, online only.");
  });

  it("nothing of ours sets, sizes or clears the engine's cache (change the words with it)", () => {
    const files = [...sources(join(APP, "packages")), ...sources(join(APP, "apps/mobile")), ...sources(join(APP, "patches"))];
    expect(files.length).toBeGreaterThan(200);
    expect(files.some((f) => f.endsWith("react-native-pdf@7.0.5.patch")), "the patches are read").toBe(true);
    expect(files.some((f) => f.endsWith("MemoryTrimModule.kt")), "the shell's own native modules are read").toBe(true);
    const named = files.map((f) => f.slice(APP.length)).filter((rel) => CACHE_CONTROLS.test(guardText(rel, readFileSync(join(APP, rel), "utf8"))));
    expect(named, "a file names the map engine's tile cache controls: the privacy words (core imagery.ts IMAGERY_KEPT_*) must change with it").toEqual([]);
  });

  it("(T1581) the one clear is in its own files, and allowed nowhere else; anything else in them still fails", () => {
    for (const rel of ONE_CLEAR.files) expect(readFileSync(join(APP, rel), "utf8"), rel).toMatch(ONE_CLEAR.name);
    expect(CACHE_CONTROLS.test(guardText("packages/map/src/native/mapbox/corridorPacks.ts", "mod.clearAmbientCache()"))).toBe(false);
    expect(CACHE_CONTROLS.test(guardText("packages/ui-native/src/corridors/native/saver.ts", "mod.clearAmbientCache()"))).toBe(true);
    expect(CACHE_CONTROLS.test(guardText("patches/@rnmapbox__maps@10.3.19.patch", "+ tileStore.clearAmbientCache(); OfflineManager.setMaximumAmbientCacheSize(0)"))).toBe(true);
    expect(CACHE_CONTROLS.test(guardText("packages/map/src/native/mapbox/corridorPacks.ts", "resetDatabase()"))).toBe(true);
  });

  it("(T1581 review) the one clear is exactly one: one call in corridorPacks, the patch's lines counted, packs.free( from the saver alone", () => {
    const packs = code(readFileSync(join(APP, ONE_CLEAR.files[0]!), "utf8"));
    expect(count(packs, /\.\s*clearAmbientCache\s*\(/g), "calls of clearAmbientCache in corridorPacks.ts").toBe(PINNED.packsCalls);
    const patch = readFileSync(join(APP, ONE_CLEAR.files[1]!), "utf8").split("\n");
    const named = patch.filter((l) => /clearAmbientCache/.test(l));
    expect(named.every((l) => l.startsWith("+")), "the patch names the clear on its own added lines only").toBe(true);
    expect(named.length, "the patch's lines naming clearAmbientCache").toBe(PINNED.patchLines);
    expect(count(named.join("\n"), /tileStore\.clearAmbientCache\s*\{/g), "the patch's native clear calls").toBe(PINNED.patchNativeCalls);
    // the pin itself: a second call is caught, comments and the typed declaration are not counted
    expect(count(code("mod.clearAmbientCache(); mod.clearAmbientCache()"), /\.\s*clearAmbientCache\s*\(/g)).toBe(2);
    expect(count(code("clearAmbientCache(): Promise<number>; // x.clearAmbientCache()\n/* TileStore.clearAmbientCache(completion:) */"),
      /\.\s*clearAmbientCache\s*\(/g)).toBe(0);
    const files = [...sources(join(APP, "packages")), ...sources(join(APP, "apps/mobile"))].map((f) => f.slice(APP.length));
    const freeing = files.filter((rel) => /\bpacks\.free\s*\(/.test(code(readFileSync(join(APP, rel), "utf8"))));
    expect(freeing, "packs.free( (the one clear's way in) is called from the saver alone").toEqual(PINNED.freeFrom);
  });
});
