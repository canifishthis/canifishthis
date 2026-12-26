// @vitest-environment jsdom
/** (T2039) An unfinished spot is kept on the phone, offered at the next start, and opened as it was. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import type { Spot } from "@app/data/spots";
import { draftHere, draftText, readDraft, useSpotDraft, type SpotDraft } from "./spotDraft";

afterEach(cleanup);
const DRAFT: SpotDraft = {
  id: "spot_a", step: 3, visitOf: null, picked: false, point: { lat: 49.1, lon: -121.9 },
  water: { section: 7 as never, item: "gnis:3062" as never, name: "Vedder River", lit: [7, 8] as never },
  title: "Crossing", about: "Path on the left", parking: null, folder: null, notes: "Two coho", rating: 4, clarity: null, visitedAt: 1000,
  photos: ["photo:spot_a-1"],
};
const river = (item: string | null) => ({ waterFor: async () => (item ? { item: item as never, name: "x", kind: "stream" } : null) });
const shelf = (text: string | null) => { const s = { text, read: () => s.text, write: (t: string) => { s.text = t; } }; return s; };
const failures = async (run: () => void | Promise<void>) => {
  const seen: string[] = [], undo = setFailureSink((e) => seen.push((e as Error).message));
  try { await run(); } finally { undo(); }
  return seen;
};

describe("the kept text", () => {
  it("comes back as it was; an empty one is none; any other is refused by the part that is wrong", () => {
    expect([readDraft(draftText(DRAFT)), readDraft(""), readDraft(null)]).toEqual([DRAFT, null, null]);
    const bad = (over: object) => { try { readDraft(JSON.stringify({ v: 1, ...DRAFT, ...over })); return "read"; } catch (e) { return (e as Error).message; } };
    expect([bad({ v: 2 }), bad({ step: 4 }), bad({ point: { lat: "49" } }), bad({ water: { section: 7 } }), bad({ photos: [1] })])
      .toEqual(["v", "step", "point", "water", "photos"].map((k) => `the kept spot cannot be read: ${k}`));
  });
  it("keeps its water only where the section is still that water's; else the water is picked again", async () => {
    const again = { ...DRAFT, water: null, step: 1 };
    expect([await draftHere(river("gnis:3062"), DRAFT), await draftHere(river("gnis:9"), DRAFT), await draftHere(river(null), DRAFT)]).toEqual([DRAFT, again, again]);
    const visit = { ...DRAFT, visitOf: "s1" };
    expect(await draftHere(river(null), visit)).toBe(visit);     // a visit's water is its spot's
  });
});

describe("the offer at the next start", () => {
  const start = (store: ReturnType<typeof shelf>, spots: Spot[] = [], removed: string[] = []) =>
    renderHook(({ held, adding }) => useSpotDraft(store, river("gnis:3062"), { remove: async (r) => { removed.push(r); } }, spots, held, adding),
               { initialProps: { held: false, adding: false } });
  it("waits while anything else is up; Keep adding opens the page with it, and the page after that opens empty", async () => {
    const h = start(shelf(draftText(DRAFT)));
    h.rerender({ held: true, adding: false });
    const seen = [h.result.current.offered?.id ?? null];
    h.rerender({ held: false, adding: false });
    seen.push(h.result.current.offered?.id ?? null);
    const opened: string[] = [];
    await act(async () => { await h.result.current.keepAdding((d) => opened.push(d.id)); });
    seen.push(h.result.current.offered?.id ?? null);
    h.rerender({ held: true, adding: true });
    expect([seen, opened, h.result.current.resume]).toEqual([[null, "spot_a", null], ["spot_a"], DRAFT]);
    h.rerender({ held: false, adding: false });
    expect(h.result.current.resume).toBeNull();
  });
  it("closing it keeps it for the next start; Discard deletes it and its photos", async () => {
    const store = shelf(draftText(DRAFT)), removed: string[] = [];
    const h = start(store);
    act(() => h.result.current.later());
    expect([h.result.current.offered, readDraft(store.text)]).toEqual([null, DRAFT]);
    const next = start(store, [], removed);
    await act(async () => { await next.result.current.discard(); });
    expect([next.result.current.offered, store.text, removed]).toEqual([null, "", ["photo:spot_a-1"]]);
  });
  it("one that was saved after all is not offered; one that cannot be read is reported once and let go", async () => {
    const saved = { id: "spot_a", visits: [] } as unknown as Spot;
    expect(start(shelf(draftText(DRAFT)), [saved]).result.current.offered).toBeNull();
    const store = shelf("{\"v\":1}");
    expect(await failures(() => { expect(start(store).result.current.offered).toBeNull(); })).toEqual(["the kept spot cannot be read: id"]);
    expect(store.text).toBe("");
  });
});
