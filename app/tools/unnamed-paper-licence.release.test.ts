/**
 * (T1970, isbug-r76-hand-1) A water with no name says the same paper licence line as a named one. A named part stores its
 * record duties; a section has no part facts, so core reads them from its rule set and its stored year
 * (`sectionPaperRules`). Every part of the current mini release is asked twice, as itself and as the same water with no
 * name: the two pages must say the same.
 */
import { describe, expect, it } from "vitest";
import { buildRegsPage, tapDay, type RegsInputs, type Who } from "@app/core";
import { openMiniRelease } from "@app/data/release/node";
import { loadRegsInputs, openRegsStore } from "@app/data/regs";

const WHO: Who = { residency: "resident", age: "adult" };
const DAY = { month: 7, day: 10, year: 2026 };

const paperLines = (inp: RegsInputs): string[] =>
  (buildRegsPage(inp, { today: DAY, who: WHO }).licence?.blocks ?? [])
    .flatMap((b) => b.cls === "paper" ? [`${b.lead}${b.strong}${b.tail}`] : []);

describe("the paper licence line of a water with no name", () => {
  it("equals the named water's, on every part of the mini release", async () => {
    const store = await openRegsStore(openMiniRelease());
    const said = new Set<string>();
    for (const row of await (await store.core()).all("SELECT item_id FROM item ORDER BY ord")) {
      const item = String(row.item_id), ord = await store.itemOrd(item);
      if (ord === null) continue;
      const parts = await store.parts(ord);
      for (let partIx = 0; partIx < parts.length; partIx++) {
        const inp = await loadRegsInputs(store, { kind: "part", item, partIx }, DAY, tapDay(DAY, DAY.year).weekday, DAY.year);
        const named = paperLines(inp), unnamed = paperLines({ ...inp, item: null });
        expect({ item, partIx, lines: unnamed }).toEqual({ item, partIx, lines: named });
        named.forEach((l) => said.add(l));
      }
    }
    expect([...said]).not.toEqual([]);
  }, 60_000);
});
