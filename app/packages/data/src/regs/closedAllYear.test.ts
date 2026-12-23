/**
 * (reads over the invented release) A PART CLOSED ALL YEAR SAYS SO, and a classified water's licence changes on the first day
 * of its period.
 * MUTATION: `parts` `n(p.closed_all_year) === 1` -> `false` (no part is ever closed all year); `mayNeedOf` `start <= day` ->
 * `start < day` (a period's first day reads the period before; January 1 throws).
 */
import { describe, expect, it } from "vitest";
import { openMiniRelease } from "../sql/drivers/releaseDir";
import { mayNeedOf } from "./inputs";
import type { CarriedNote } from "./reads";
import { openRegsStore } from "./store";

describe("a part's stored 'closed all year'", () => {
  it("is read as the release holds it, for every part of every water", async () => {
    const store = await openRegsStore(openMiniRelease()), water = await store.water();
    const rows = await water.all("SELECT item_ord, part_ix, closed_all_year shut FROM part WHERE ord IS NOT NULL ORDER BY item_ord, part_ix");
    const got = [];
    for (const ord of new Set(rows.map((r) => Number(r.item_ord))))
      for (const p of await store.parts(ord)) if (p.facts) got.push([ord, p.partIx, p.facts.closed_all_year]);
    expect(got).toEqual(rows.map((r) => [Number(r.item_ord), Number(r.part_ix), Number(r.shut) === 1]));
    // both answers are in the invented release, so a constant cannot pass
    expect(new Set(got.map(([, , shut]) => shut))).toEqual(new Set([true, false]));
  });
});

describe("the licence of a classified water, by day", () => {
  it("each period's answer holds from its first day", () => {
    const note = { unitName: "Test River", classified: "II", when: null, through: [], year: [[1, "winter"], [92, "summer"], [305, "winter"]] } as unknown as CarriedNote;
    const on = (day: number) => mayNeedOf(new Map([[5, note]]), [5], day).map((m) => m.licence);
    expect([1, 91, 92, 304, 305, 366].map(on)).toEqual([["winter"], ["winter"], ["summer"], ["summer"], ["winter"], ["winter"]]);
  });
});
