/**
 * (T1784, owner 2026-12-22: "it shouldnt need rules... just does facts???") A FISH OPENED FROM FACTS SHOWS WHAT IT LOOKS LIKE AND NO RULE, on
 * any day and any water, and the salmon file (DFO's closures) is never asked for. The hooks under it are stubbed.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { factsFishKey, type SheetKey, type SheetVM } from "@app/core";

const tabs = [{ label: "Identification", open: "tf:RB|id", on: true }, { label: "Sources", open: "tf:RB", on: false }];
const looks = { k: "head", text: "What to look for" }, hatchery = { k: "link", line: [{ t: "link", s: "How to tell a hatchery fish ›", open: "hatch" }] };
const sheet = (key: SheetKey): SheetVM | null =>
  key === "sp:BB" ? null : ({ key, title: "Rainbow trout", sub: null, blocks: [], ...(key.startsWith("sp:") ? { tabs, sub: "Hatchery only", blocks: [looks, hatchery] } : {}) }) as never;
let regs: unknown;
const salmonAsked = vi.fn();
const ready = (value: unknown) => ({ state: "ready", value, error: null });
vi.mock("@app/ui", async (real) => ({
  ...(await real<object>()),
  useRegsStore: () => ready(null), useRegsTarget: () => ready(null), useRegulations: () => ready({}), useAnglerProfile: () => [null],
  useDownstreamWater: () => ready(null), useMapEntries: () => ({ entries: null }), useRegsPage: () => regs,
  useSalmonCard: () => { salmonAsked(); return ready(null); },
}));
const { useFishSheets } = await import("./useFishSheets");
const run = (on = true) => renderHook(() => useFishSheets({ on, source: {} as never, item: null, section: null, part: null, loader: null })).result.current;
afterEach(cleanup);

describe("what a Facts fish row opens", () => {
  it("the looks alone on open, closed and tidal water: no Sources tab, no label from the rules, no hatchery page, and no answer behind another key", () => {
    for (const status of ["own", "open", "closed", "tidal"]) {
      regs = { status, sheet };
      const page = run()!;
      expect([factsFishKey(page.sheet, "RB"), page.sheet("sp:RB")]).toEqual(["sp:RB", { key: "sp:RB", title: "Rainbow trout", sub: null, blocks: [looks] }]);
      expect([page.sheet("tf:RB"), page.sheet("tf:RB|id"), page.sheet("sp:RB|src"), page.sheet("other:o0"), page.sheet("hatch")]).toEqual([null, null, null, null, null]);
      cleanup();
    }
    expect(salmonAsked).not.toHaveBeenCalled();
  });
  it("a fish with no picture opens nothing; no page read yet, or no fish list: nothing opens", () => {
    regs = { status: "open", sheet };
    expect(factsFishKey(run()!.sheet, "BB")).toBeNull();
    expect(run(false)).toBeNull();
    regs = null;
    expect(run()).toBeNull();
  });
});
