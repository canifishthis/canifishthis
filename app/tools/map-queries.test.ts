/**
 * (T1423) "Directions" opens a `geo:` link and Android lists the map apps that answer it. Android 11+ hides apps unless
 * the manifest asks; the plugin asks for the `geo` VIEW intent, once. The iPhone's three schemes are pinned whole.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import mapApps from "../packages/core/src/mapApps.json";

// @ts-expect-error -- plain CommonJS run by `expo prebuild` (no types)
import { setManifest } from "../apps/mobile/plugins/with-map-queries.js";

const app = JSON.parse(readFileSync(resolve(__dirname, "../apps/mobile/app.json"), "utf8")).expo;

describe("with-map-queries (T1423)", () => {
  it("adds the geo VIEW query beside the others, and only once", () => {
    const other = { package: [{ $: { "android:name": "x" } }] };
    const once = setManifest({ queries: [other] });
    expect(once.queries).toEqual([other, { intent: [{ action: [{ $: { "android:name": "android.intent.action.VIEW" } }], data: [{ $: { "android:scheme": "geo" } }] }] }]);
    expect(setManifest(once)).toBe(once);
  });
  it("the table is the one place: the plugin asks for its Android scheme; the config hands the iPhone its schemes (no list in app.json)", () => {
    expect(app.plugins).toContain("./plugins/with-map-queries");
    expect(app.ios.infoPlist).toBeUndefined();
    expect(setManifest({}).queries[0].intent[0].data[0].$["android:scheme"]).toBe(mapApps.android.scheme);
    const resolved = require("../apps/mobile/app.config.js")({ config: app });
    expect(resolved.ios.infoPlist.LSApplicationQueriesSchemes).toEqual(["maps", "comgooglemaps", "waze"]);
  });
});
