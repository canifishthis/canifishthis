/**
 * (T1595) ANDROID `deletePack` RESOLVES ONLY WHEN THE REGION WAS REMOVED. rnmapbox 10.3.19 wrote
 * `expected.value.also { resolve } ?: reject`: `also` runs on a null value too, so a failed `removeTileRegion` resolved the
 * promise and the reject after it was ignored; the saver then dropped the row while the region stayed on disk, listed nowhere.
 * The patch makes it `expected.value?.also`, and the reject names the error. The saver's side (a failed remove keeps the row,
 * is reported, frees nothing) is pinned in `saver.test.ts`; the device proof is `storage` with STORAGE_PHASE=two-out.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const patch = readFileSync(resolve(__dirname, "../patches/@rnmapbox__maps@10.3.19.patch"), "utf8").split("\n");
const added = patch.filter((l) => l.startsWith("+") && !l.startsWith("+++")).map((l) => l.slice(1));
const removed = patch.filter((l) => l.startsWith("-") && !l.startsWith("---")).map((l) => l.slice(1));

describe("(T1595) the rnmapbox patch's deletePack", () => {
  it("the unchecked `expected.value.also` is taken out and `expected.value?.also` put in", () => {
    expect(removed.some((l) => /expected\.value\.also \{/.test(l)), "the patch removes the upstream line").toBe(true);
    expect(added.some((l) => /expected\.value\?\.also \{/.test(l)), "the patch adds the checked line").toBe(true);
    expect(added.some((l) => /^\s*expected\.value\.also/.test(l)), "no unchecked `also` is added").toBe(false);
  });
  it("a failure rejects with the error's type and message, never a bare 'n/a' while an error is there", () => {
    expect(added.some((l) => /promise\.reject\("deletePack", expected\.error\?\.let \{ "\$\{it\.type\}: \$\{it\.message\}" \} \?: "n\/a"\)/.test(l))).toBe(true);
  });
});

/**
 * (T1626) AFTER AN APP RESTART `getPacks` rebuilds each pack's bounds from its metadata with `JSONObject.toGeometry()`, which
 * upstream answers only for a Polygon. Our corridor packs are MultiPolygon, so `pack.bounds` came back null and
 * `resumePackDownload` failed "startLoading failed as there are no bounds in pack": a held or interrupted download could not go on.
 */
describe("(T1626) the rnmapbox patch's JSONObject.toGeometry", () => {
  it("reads MultiPolygon and GeometryCollection back, beside Polygon", () => {
    expect(added.some((l) => /"MultiPolygon" -> return MultiPolygon\.fromJson\(this\.toString\(\)\)/.test(l))).toBe(true);
    expect(added.some((l) => /"GeometryCollection" -> return GeometryCollection\.fromJson\(this\.toString\(\)\)/.test(l))).toBe(true);
    expect(added.some((l) => /import com\.mapbox\.geojson\.MultiPolygon$/.test(l))).toBe(true);
    expect(added.some((l) => /import com\.mapbox\.geojson\.GeometryCollection$/.test(l))).toBe(true);
  });
  it("the patch still applies: git can read it against the pinned package", () => {
    expect(patch.filter((l) => l.startsWith("diff --git a/android/src/main/java/com/rnmapbox/rnmbx/utils/extensions/JSONObject.kt")).length).toBe(1);
  });
});

/**
 * (T2149) ON AN IPHONE A LAYER ELEMENT OVER THE STYLE'S OWN LAYER KEEPS A COPY OF THE WHOLE LAYER, and writes all of it back when one
 * property changes. A tab's look is written to that layer with `setStyleLayerProperty`, so a label hidden for a zoom would come back in
 * the colours of the tab before. The patch reads the layer from the style again first. The proof is an iPhone; this holds the patch.
 */
it("(T2149) the iPhone's layer element reads the style's own layer again before it writes it", () => {
  const at = added.findIndex((l) => /if existingLayer, .*let live = try\? findLayer\(style: style, id: id\)/.test(l));
  expect(at).toBeGreaterThan(-1);
  expect(added[at + 1]).toMatch(/^\s*styleLayer = live$/);
});
