/**
 * (T1784, owner 2026-12-22: yes) DFO'S SALMON FILE DID NOT COME AND NO COPY IS SAVED: the page the Facts fish rows open from
 * answers no fish ("Keep" may be wrong: DFO may close the water to all fishing), and says it is unchecked. The hooks under it are
 * stubbed; what is read is what this hook makes of them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { SheetKey, SheetVM } from "@app/core";

const tabs = [{ label: "Identification", open: "tf:RB|id", on: true }, { label: "Sources", open: "tf:RB", on: false }];
const sheet = (key: SheetKey): SheetVM => ({ key, title: "Rainbow trout", sub: null, blocks: [], ...(key.startsWith("sp:") ? { tabs, sub: "Hatchery only" } : {}) }) as never;
let regs: unknown, salmon: unknown, offline: boolean;
const asks: number[] = [];
const ready = (value: unknown) => ({ state: "ready", value, error: null });
vi.mock("@app/ui", async (real) => ({
  ...(await real<object>()),
  useRegsStore: () => ready(null), useRegsTarget: () => ready(null), useRegulations: () => ready(INPUTS), useAnglerProfile: () => [null],
  useDownstreamWater: () => ready(null), useMapEntries: () => ({ entries: null }), useRegsPage: () => regs, usePageSubject: () => SUBJECT,
  useNet: () => ({ mode: { offline, low: false } }),
  useSalmonCard: (_l: unknown, _s: unknown, _p: unknown, _d: unknown, n: number) => { asks.push(n); return salmon; },
}));
const SUBJECT = { kind: "part", item: "w", partIx: 0 };
const INPUTS = { rules: [], statics: { pdfPages: {} }, key: { akey: null } };
const { useFishSheets } = await import("./useFishSheets");

const loader = { manifest: { files: { salmon: {} } } };
const run = (l: unknown = loader) =>
  renderHook(() => useFishSheets({ on: true, source: {} as never, item: null, section: null, part: null, loader: l as never }));
beforeEach(() => {
  regs = { status: "own", keep: { banner: null }, sheet };
  salmon = { state: "failed", value: null, error: new Error("lost") };
  offline = false;
  asks.length = 0;
});
afterEach(cleanup);

describe("the Facts fish rows without DFO's salmon file", () => {
  it("a fish opens what it looks like, with no Sources tab and no answer", () => {
    const { page, unchecked } = run().result.current;
    expect(unchecked).toBe(true);
    expect(page!.sheet("sp:RB")).toEqual({ key: "sp:RB", title: "Rainbow trout", sub: null, blocks: [] });
    expect([page!.sheet("tf:RB"), page!.sheet("tf:RB|id"), page!.sheet("other:o0")]).toEqual([null, null, null]);
  });
  it("still coming: no page yet, and nothing is said", () => {
    salmon = { state: "loading", value: null, error: null };
    expect(run().result.current).toMatchObject({ page: null, unchecked: false });
  });
  it("tidal water and a release with no salmon expect no DFO file: the page's own answers", () => {
    salmon = ready(null);
    for (const [status, l] of [["tidal", loader], ["own", { manifest: { files: {} } }]] as const) {
      regs = { status, keep: { banner: null }, sheet };
      const { page, unchecked } = run(l).result.current;
      expect([unchecked, page!.sheet("sp:RB")!.tabs]).toEqual([false, tabs]);
      cleanup();
    }
  });
  it("a saved copy answers, online or not: the page's own answers, and nothing is said", () => {
    salmon = ready({ finfish: [], finfishYear: undefined, actions: [], species: [], rows: [], closures: [], book: [] });
    for (const off of [false, true]) {
      offline = off;
      const { page, unchecked } = run().result.current;
      expect([unchecked, page!.sheet("sp:RB")!.tabs]).toEqual([false, tabs]);
      cleanup();
    }
  });
  it("while it is asked again the line and the looks stay; the card in, they go", () => {
    const h = run();
    salmon = { state: "loading", value: null, error: null };
    h.rerender();
    expect([h.result.current.unchecked, h.result.current.page!.sheet("sp:RB")!.tabs]).toEqual([true, undefined]);
    salmon = ready({ finfish: [], finfishYear: undefined, actions: [], species: [], rows: [], closures: [], book: [] });
    h.rerender();
    expect([h.result.current.unchecked, h.result.current.page!.sheet("sp:RB")!.tabs]).toEqual([false, tabs]);
  });
  it("the line coming back asks nothing again where the file is there", () => {
    salmon = ready({ finfish: [], finfishYear: undefined, actions: [], species: [], rows: [], closures: [], book: [] });
    offline = true;
    const h = run();
    offline = false;
    h.rerender();
    expect(new Set(asks)).toEqual(new Set([0]));
  });
  it("it is asked again on Try again, and when the line comes back", () => {
    offline = true;
    const h = run();
    act(() => h.result.current.retry());
    expect(asks.at(-1)).toBe(1);
    offline = false;
    h.rerender();
    expect(asks.at(-1)).toBe(2);
  });
});
