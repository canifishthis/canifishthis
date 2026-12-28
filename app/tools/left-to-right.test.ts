/**
 * (T1756) On an Android phone set to a right-to-left language the months of the calendar ran backwards over a bar that did
 * not. The plugin (`apps/mobile/plugins/with-left-to-right.js`) turns right to left off; this pins the manifest it writes
 * and that app.json applies it.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error -- plain CommonJS run by `expo prebuild` (no types)
import { setManifest } from "../apps/mobile/plugins/with-left-to-right.js";

/** the template's <application>, as far as it matters here */
const manifest = (more: Record<string, string> = {}) => ({ manifest: {
  $: { "xmlns:android": "http://schemas.android.com/apk/res/android" },
  application: [{ $: { "android:name": ".MainApplication", "android:supportsRtl": "true", ...more } }],
} });

describe("with-left-to-right (T1756)", () => {
  it("turns right to left off, and keeps that line over a library's", () => {
    expect(setManifest(manifest())).toEqual({ manifest: {
      $: { "xmlns:android": "http://schemas.android.com/apk/res/android", "xmlns:tools": "http://schemas.android.com/tools" },
      application: [{ $: { "android:name": ".MainApplication", "android:supportsRtl": "false", "tools:replace": "android:supportsRtl" } }],
    } });
  });
  it("keeps what another plugin already replaces, and a second run changes nothing", () => {
    const once = setManifest(manifest({ "tools:replace": "android:allowBackup" }));
    expect(once.manifest.application[0].$["tools:replace"]).toBe("android:allowBackup,android:supportsRtl");
    expect(setManifest(structuredClone(once))).toEqual(once);
  });
  it("app.json applies the plugin", () => {
    const app = JSON.parse(readFileSync(resolve(__dirname, "../apps/mobile/app.json"), "utf8")).expo;
    expect(app.plugins).toContain("./plugins/with-left-to-right");
  });
});
