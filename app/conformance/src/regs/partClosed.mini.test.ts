/**
 * (T623 F4) THE KEEP TAB WARNS THAT PART OF THE WATER IS CLOSED: the whole tab built for an open part of the invented
 * release, with one closure added on a stretch the map can't draw. The warning is there and leads the tab.
 * MUTATION: `keepOf` `partClosed ? [partClosed] : []` -> `[]` (the river reads simply open).
 */
import { describe, expect, it } from "vitest";
import { buildModel, FISH, keepOf, makePlace, ruleView, settle, type ExportRule, type RegsInputs, type RuleFacts } from "@app/core";
import { loadRegsInputs, openRegsStore } from "@app/data/regs";
import { openMiniRelease } from "@app/data/release/node";

const DAY = { month: 6, day: 20 };

/** the first part of the invented release that is open on `DAY`: its inputs */
async function openPart(): Promise<RegsInputs> {
  const store = await openRegsStore(openMiniRelease()), water = await store.water();
  const parts = await water.all("SELECT s.text item, p.part_ix ix FROM part p JOIN item i USING (item_ord) JOIN str s ON s.id = i.item_id WHERE p.akey IS NOT NULL ORDER BY 1, 2");
  for (const p of parts) {
    const inp = await loadRegsInputs(store, { kind: "part", item: String(p.item), partIx: Number(p.ix) }, DAY, "Saturday", 2026);
    if (settle(inp, makePlace(inp)).status?.status === "own") return inp;
  }
  throw new Error("the invented release has no part open on June 20");
}

describe("an open water with a closed part the map can't draw", () => {
  it("leads the Keep tab with the warning, and only then", async () => {
    const inp = await openPart(), place = makePlace(inp), settled = settle(inp, place), card = buildModel(inp, place, settled);
    const bay = ruleView(-1, { entry_id: "e", rule_id: "r", type: "t", family: "closure", label: "No fishing — in part: the bay", verbatim: "No Fishing",
      parts: { what: "No fishing" }, fields: { undrawn_part: "the bay" }, prov: { rank: 0 } } as unknown as ExportRule,
      { kind: "gate", closure: true, book: [] } as unknown as RuleFacts, inp.statics.exportSpecies, "reach");
    const warning = (inpart: typeof settled.inpart) => {
      const keep = keepOf(inp, { place, settled: { ...settled, inpart }, card, fish: FISH, today: DAY, tot: "a" });
      const ix = keep.caveats.findIndex((c) => c.kind === "partclosed"), c = keep.caveats[ix];
      return c ? [c.title, c.items.map((i) => i.where), keep.order.findIndex((b) => typeof b === "object" && "caveat" in b && b.caveat === ix)] : null;
    };
    expect(settled.inpart).toEqual([]);
    expect([warning([{ rule: bay, now: true }]), warning([])]).toEqual([["Part of this river is closed today", ["Where: The bay"], 0], null]);
  });
});
