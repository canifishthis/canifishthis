/**
 * (T1425, 0.12.0) NO TWO WATERS OF ONE NAME READ ALIKE on the release under test: every shared-name line (card, search row,
 * web title) is unique within its name. Caught late: the 0.12.0 staging site build refused 8 pairs of web titles ("Wild Goose
 * Lakes (Thompson-Nicola · 38.2 km W of 70 Mile House)" twice) after the release was promoted; the release's follows stage
 * runs this on the candidate, before the promote (AGENTS 20a).
 */
import { describe, expect, it } from "vitest";
import { sameNameOfIndex } from "@app/core";
import { makeReleaseSource } from "@app/data/release";
import { openReleaseDir } from "@app/data/release/node";
import { liveReleaseAt } from "../../conformance/src/fixtureRelease";

const at = liveReleaseAt();
it(`T1425 shared-name lines on the release under test${at.dir ? "" : ` — SKIPPED: ${at.reason}`}`, () => {
  if (!at.dir) console.warn(`T1425 skipped: ${at.reason}`);
});

describe.skipIf(!at.dir)("(T1425) waters that share a name never read alike", () => {
  it("every shared-name line is unique within its name", async () => {
    const src = makeReleaseSource(openReleaseDir(at.dir!));
    const ix = await src.searchIndex();
    const lines = sameNameOfIndex(ix.waters, await src.itemPoints(), ix.places);
    const name = new Map(ix.waters.map((w) => [w.item, w.name]));
    const seen = new Map<string, string>(), alike: string[] = [];
    for (const [item, line] of lines) {
      const k = `${name.get(item)} (${line})`, was = seen.get(k);
      if (was) alike.push(`${k}: ${was} and ${item}`);
      seen.set(k, item);
    }
    expect(lines.size).toBeGreaterThan(0);
    expect(alike).toEqual([]);
  }, 300_000);
});
