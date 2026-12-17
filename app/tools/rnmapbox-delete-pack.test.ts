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
