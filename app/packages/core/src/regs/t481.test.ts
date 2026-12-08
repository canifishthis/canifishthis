/**
 * T481 (owner 2026-11-07, "here-max + one breadcrumb") — core's half over the store's new fields (`water_max`, a tier's
 * `short`, an own tier's `within` / `fish`; pipeline test_answers_t481_pin.py pins them): "Fishing more than one water
 * today? ›" under the region's total, and its sheet in the water's own numbers; no link under a water's own total.
 * (T810 cutover) The pin bar's group line left with the bar (owner 2026-11-17 23:29).
 */
import { describe, expect, it } from "vitest";
import type { GroupTotal, TreeTier } from "../answers.generated";
import { groupHeadOf, headCtx } from "./grouphead";
import type { KeepEnv } from "./keep";
import type { SheetCtx } from "./model";
import { parseSheetKey } from "./sheetKey";
import { sheetLines, sheetOf } from "./sheets";
import { cardOf, GROUP, INP, OWN, ROOT, SHARE, TROUT_ROW } from "./testing/keepFixtures";

const OWN481 = { ...OWN, within: "total", fish: "hatchery rainbow", short: "up to 4 hatchery rainbow trout" } as TreeTier;
const SHARE481 = { ...SHARE, says: "Up to 2 of the 4 from streams", short: "up to 2 from streams" } as TreeTier;
const VEDDER = (o: Partial<GroupTotal> = {}) => GROUP({ tree: [{ ...ROOT, children: [SHARE481, OWN481] }], water_max: 4, ...o });
const ctxOf = (g: GroupTotal) => headCtx(0, cardOf([{ ...TROUT_ROW, group: g }]), INP())!;
const sheetCtx = (g: GroupTotal): SheetCtx => {
  const ctx = ctxOf(g);
  return { inp: ctx.inp, page: {} as SheetCtx["page"], today: { m: 10, d: 10 } as unknown as SheetCtx["today"],
    env: { card: ctx.card } as unknown as KeepEnv } as SheetCtx;
};

describe("T481 the region's total, said once: \"Fishing more than one water today? ›\"", () => {
  it("under the region's total, opening the row's multi sheet", () => {
    const h = groupHeadOf(ctxOf(VEDDER()), { tot: "a" });
    expect(h.multi).toEqual([{ t: "link", s: "Fishing more than one water today? ›", open: "multi:r0" }]);
    expect(parseSheetKey("multi:r0")).toBe("multi:r0");
  });
  it("no link under a water's own total", () => {
    const own = { ...ROOT, says: "This lake’s rule: up to 8 a day per angler", whose: "This lake’s rule", n: 8, children: [] } as TreeTier;
    expect(groupHeadOf(ctxOf(GROUP({ tree: [own] })), { tot: "a" }).multi).toBeNull();
  });
  it("(T1407, owner 2026-12-07 'A: three lines') a one-region total: every water of the region together, the share inside it, Who says so ›", () => {
    const l = sheetLines(sheetOf(sheetCtx(VEDDER()), "multi:r0")!);
    expect([l.title, l.lines]).toEqual(["Fishing more than one water today", [
      "In one day, you may keep up to 4 trout and char from all waters in Region 2 together.",
      "No more than 2 of the 4 may come from streams.",
      "At each water, also keep to that water’s own daily limit.",
      "Possession limits are a different rule.",
      "Who says so › B.C. Synopsis p.21 ↗"]]);
    expect(sheetOf(sheetCtx(VEDDER()), "multi:r1")).toBeNull();
  });
  it("(T1407, owner 2026-12-07 'A: Talk about this lake') a total from two regions' tables says this water's own number only", () => {
    const two = (kind: string) => {
      const g = VEDDER({ tree: [{ ...ROOT, says: "4 a day per angler across Regions 2 and 8", children: [SHARE481, OWN481] }] });
      const ctx = headCtx(0, cardOf([{ ...TROUT_ROW, group: g, scope: { ...TROUT_ROW.scope!, both: "Regions 2 and 8" } }]), INP())!;
      const inp = { ...ctx.inp, item: null, key: { kind } } as SheetCtx["inp"];
      return sheetLines(sheetOf({ inp, page: {} as SheetCtx["page"], today: { m: 10, d: 10 } as unknown as SheetCtx["today"],
        env: { card: ctx.card } as unknown as KeepEnv } as SheetCtx, "multi:r0")!).lines;
    };
    // (T1407 review) the share line talks about other waters, so a two-region row drops it: the owner's three lines only
    const rest = ["At each water, also keep to that water’s own daily limit.", "Possession limits are a different rule.",
      "Who says so › B.C. Synopsis p.21 ↗"];
    expect(two("lake")).toEqual(["On this lake: up to 4 trout and char a day.", ...rest]);
    expect(two("wetland")).toEqual(["On this water: up to 4 trout and char a day.", ...rest]);
  });
});
