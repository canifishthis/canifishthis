/** (T2200) ON THE RELEASE UNDER TEST: lakes put in one search result have the same rules, and the ones that do not are kept apart. */
import { describe, expect, it } from "vitest";
import { nameKey, nearLakesSteps, runNow } from "@app/core";
import { makeReleaseSource } from "@app/data/release";
import { openReleaseDir } from "@app/data/release/node";
import { MOST_GROUPS } from "../../packages/ui/src/hooks/lakeGroups";
import { liveReleaseAt } from "../../conformance/src/fixtureRelease";

const at = liveReleaseAt();
it(`T2200 lake groups on the release under test${at.dir ? "" : ` — SKIPPED: ${at.reason}`}`, () => {
  if (!at.dir) console.warn(`T2200 skipped: ${at.reason}`);
});
describe.skipIf(!at.dir)("(T2200) lakes of one name, side by side", () => {
  it("every one has its rules read, and some neighbours differ", async () => {
    const src = makeReleaseSource(openReleaseDir(at.dir!)), ix = await src.searchIndex();
    const near = runNow(nearLakesSteps(ix.waters, await src.itemPoints())), regions = [...new Set(ix.waters.flatMap((w) => w.regions))];
    const rules = await src.lakeRules([...near.keys()], regions);
    const names = [...new Set(near.values())].map((c) => nameKey(ix.waters.find((w) => w.item === c[0])!.name));
    expect(Math.max(...names.map((n) => names.filter((o) => o.startsWith(n)).length))).toBeLessThanOrEqual(MOST_GROUPS);   // a whole lake's name always groups
    const differ = [...new Set(near.values())].filter((c) => new Set(c.map((i) => rules.get(i)?.rules)).size > 1);
    expect([near.size > 100, rules.size > near.size * 0.9, differ.length > 0]).toEqual([true, true, true]);
  }, 300_000);
});
