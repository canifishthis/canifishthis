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
    const named = files.filter((f) => CACHE_CONTROLS.test(readFileSync(f, "utf8"))).map((f) => f.slice(APP.length));
    expect(named, "a file names the map engine's tile cache controls: the privacy words (core imagery.ts IMAGERY_KEPT_*) must change with it").toEqual([]);
  });
});
