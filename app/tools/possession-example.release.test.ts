/**
 * (T1971, isbug-r76-hand-2 and q-words-120) The Possession page over every part of the current mini release: its trout and
 * char example has the numbers of that water (its card's headline), there is none where every trout and char goes back, and
 * the line on two regions is always there.
 */
import { describe, expect, it } from "vitest";
import { buildRegsPage, sheetLines, sheetOf, tapDay, type Who } from "@app/core";
import { openMiniRelease } from "@app/data/release/node";
import { loadRegsInputs, openRegsStore } from "@app/data/regs";

const WHO: Who = { residency: "resident", age: "adult" };
const DAY = { month: 7, day: 10, year: 2026 };

describe("the Possession page", () => {
  it("counts with the water's own trout and char limit", async () => {
    const store = await openRegsStore(openMiniRelease());
    const said = new Map<string, Set<string>>();
    for (const row of await (await store.core()).all("SELECT item_id FROM item ORDER BY ord")) {
      const item = String(row.item_id), ord = await store.itemOrd(item);
      if (ord === null) continue;
      const parts = await store.parts(ord);
      for (let partIx = 0; partIx < parts.length; partIx++) {
        const inp = await loadRegsInputs(store, { kind: "part", item, partIx }, DAY, tapDay(DAY, DAY.year).weekday, DAY.year);
        const page = buildRegsPage(inp, { today: DAY, who: WHO });
        const sheet = sheetOf({ inp, page, today: DAY }, "pos:pos");
        if (!sheet) continue;
        const lead = inp.trout?.table.top.lead ?? "", lines = sheetLines(sheet).lines.filter((l) => /^(With|Fished) /.test(l));
        said.set(lead, (said.get(lead) ?? new Set()).add(lines.join(" | ")));
      }
    }
    const regions = "Fished in two regions? You can’t have a full quota from each.";
    expect(Object.fromEntries([...said].map(([lead, lines]) => [lead, [...lines]]))).toEqual({
      "Keep 4 trout and char {day}": [`With 4 trout and char a day you may have 8: 2 days’ fish. | ${regions}`],
      "Keep 2 trout and char {day}": [`With 2 trout and char a day you may have 4: 2 days’ fish. | ${regions}`],
      "Keep 1 trout and char {day}": [`With 1 trout and char a day you may have 2: 2 days’ fish. | ${regions}`],
      "Release every trout and char {day}": [regions],
    });
  }, 60_000);
});
