// @vitest-environment jsdom
/** (T2039) An unfinished spot is kept on the phone, offered at the next start, and opened as it was. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import type { Spot } from "@app/data/spots";
import { draftHere, forgetDraft, keepDraft, readDrafts, useSpotDraft, type SpotDraft } from "./spotDraft";

afterEach(cleanup);
const DRAFT: SpotDraft = {
  id: "spot_a", step: 3, visitOf: null, picked: false, point: { lat: 49.1, lon: -121.9 },
  water: { section: 7 as never, item: "gnis:3062" as never, name: "Vedder River", lit: [7, 8] as never },
  title: "Crossing", about: "Path on the left", parking: null, folder: null, notes: "Two coho", rating: 4, clarity: null, visitedAt: 1000,
  photos: ["photo:spot_a-1"], moved: false, coords: "", handles: "map one",
};
const B: SpotDraft = { ...DRAFT, id: "spot_b", title: "Pool", photos: [] };
const kept = (...drafts: SpotDraft[]) => JSON.stringify({ v: 1, drafts });
const shelf = (text: string | null) => { const s = { text, read: () => s.text, write: (t: string) => { s.text = t; } }; return s; };
const failures = async (run: () => void | Promise<void>) => {
  const seen: string[] = [], undo = setFailureSink((e) => seen.push((e as Error).message));
  try { await run(); } finally { undo(); }
  return seen;
};

describe("the kept text", () => {
  it("comes back as it was; an empty one is none; any other is refused by the part that is wrong", () => {
    expect([readDrafts(kept(DRAFT, B)), readDrafts(""), readDrafts(null)]).toEqual([[DRAFT, B], [], []]);
    const bad = (text: string) => { const got = readDrafts(text); return got instanceof Error ? got.message : "read"; };
    const but = (over: object) => bad(kept({ ...DRAFT, ...over } as SpotDraft));
    expect([bad("null"), bad("{\"v\":2,\"drafts\":[]}"), but({ step: 4 }), but({ point: { lat: "49" } }), but({ water: { section: 7 } }), but({ photos: [1] })])
      .toEqual(["v", "v", "step", "point", "water", "photos"].map((k) => `the kept spots cannot be read: ${k}`));
  });
  it("one writing takes the place of its own last one, never of another spot that was put off", () => {
    const store = shelf(null);
    keepDraft(store, DRAFT);
    keepDraft(store, B);
    keepDraft(store, { ...DRAFT, notes: "Three coho" });
    expect((readDrafts(store.text) as SpotDraft[]).map((d) => [d.id, d.notes])).toEqual([["spot_a", "Three coho"], ["spot_b", "Two coho"]]);
    forgetDraft(store, "spot_a");
    expect(readDrafts(store.text)).toEqual([B]);
    forgetDraft(store, "spot_b");
    expect(store.text).toBe("");
  });
  it("keeps its water only on the same numbering of the sections; else the water is picked again", () => {
    const again = { ...DRAFT, water: null, step: 1 };
    expect([draftHere({ handles: "map one" }, DRAFT), draftHere({ handles: "map two" }, DRAFT), draftHere({}, { ...DRAFT, handles: null })])
      .toEqual([DRAFT, again, { ...again, handles: null }]);
    const visit = { ...DRAFT, visitOf: "s1" };
    expect(draftHere({ handles: "map two" }, visit)).toBe(visit);     // a visit's water is its spot's
  });
});

describe("the offer at the next start", () => {
  const start = (store: ReturnType<typeof shelf>, spots: Spot[] | null = [], removed: string[] = []) =>
    renderHook(({ held, adding, list }) => useSpotDraft(store, { handles: "map one" }, { remove: async (r) => { removed.push(r); } }, list, held, adding),
               { initialProps: { held: false, adding: false, list: spots } });
  const on = { held: false, adding: false, list: [] as Spot[] | null };
  it("waits while anything else is up; Keep adding opens the page with it, and the page after that opens empty", () => {
    const h = start(shelf(kept(DRAFT)));
    h.rerender({ ...on, held: true });
    const seen = [h.result.current.offered?.id ?? null];
    h.rerender(on);
    seen.push(h.result.current.offered?.id ?? null);
    const opened: string[] = [];
    act(() => h.result.current.keepAdding((d) => opened.push(d.id)));
    seen.push(h.result.current.offered?.id ?? null);
    h.rerender({ ...on, held: true, adding: true });
    expect([seen, opened, h.result.current.resume]).toEqual([[null, "spot_a", null], ["spot_a"], DRAFT]);
    h.rerender(on);
    expect(h.result.current.resume).toBeNull();
  });
  it("closing it keeps it for the next start; Discard deletes it and its photos, and no other", async () => {
    const store = shelf(kept(DRAFT, B)), removed: string[] = [];
    const h = start(store);
    act(() => h.result.current.later());
    expect([h.result.current.offered, readDrafts(store.text)]).toEqual([null, [DRAFT, B]]);
    const next = start(store, [], removed);
    await act(async () => { await next.result.current.discard(); });
    expect([next.result.current.offered, readDrafts(store.text), removed]).toEqual([null, [B], ["photo:spot_a-1"]]);
  });
  it("nothing is offered before the spots are read; one that was saved after all never is: it is let go and its photos stay", () => {
    const store = shelf(kept(DRAFT)), removed: string[] = [];
    const h = start(store, null, removed);
    expect([h.result.current.offered, readDrafts(store.text)]).toEqual([null, [DRAFT]]);
    h.rerender({ ...on, list: [{ id: "spot_a", visits: [] } as unknown as Spot] });
    expect([h.result.current.offered, store.text, removed]).toEqual([null, "", []]);
  });
  it("the app made again with the add page open: the page opens with its own spot, never another's, and not one whose save is under way (T2087)", () => {
    const store = shelf(kept(B));
    const open = () => renderHook(({ adding }) => useSpotDraft(store, { handles: "map one" }, undefined, [], true, adding), { initialProps: { adding: true } });
    const seen = (h: ReturnType<typeof open>) => [h.result.current.resume?.id ?? null, h.result.current.offered?.id ?? null];
    expect(seen(open())).toEqual([null, null]);        // B was put off with "Not now": an empty page stays empty
    keepDraft(store, DRAFT);
    const h = open();
    expect([h.result.current.resume, h.result.current.offered]).toEqual([DRAFT, null]);
    h.rerender({ adding: false });
    expect(seen(h)).toEqual([null, null]);
    keepDraft(store, DRAFT, true);
    expect(seen(open())).toEqual([null, null]);
    forgetDraft(store, DRAFT.id);
    expect(seen(open())).toEqual([null, null]);
  });
  it("one that a visit's page took up and threw away is not offered after it; one it changed is offered as it is now (T2121)", () => {
    const store = shelf(kept(DRAFT)), h = start(store);
    h.rerender({ ...on, adding: true, held: true });
    keepDraft(store, { ...DRAFT, notes: "Three coho" });
    h.rerender(on);
    expect(h.result.current.offered?.notes).toBe("Three coho");
    h.rerender({ ...on, adding: true, held: true });
    forgetDraft(store, DRAFT.id);
    h.rerender(on);
    expect(h.result.current.offered).toBeNull();
  });
  // MUTATION: a failed read let go like torn text -> one busy moment at the start erases every waiting spot and note
  it("a store that cannot be read at the start offers nothing and is left as it is", async () => {
    const wrote: string[] = [], busy = { read: (): string | null => { throw new Error("busy"); }, write: (t: string) => { wrote.push(t); } };
    expect(await failures(() => { expect(start(busy as never).result.current.offered).toBeNull(); })).toEqual(["busy"]);
    expect(wrote).toEqual([]);
  });
  it("one that cannot be read is reported once and let go", async () => {
    const store = shelf("{\"v\":1,\"drafts\":[{}]}");
    expect(await failures(() => { expect(start(store).result.current.offered).toBeNull(); })).toEqual(["the kept spots cannot be read: id"]);
    expect(store.text).toBe("");
    const torn = shelf("{\"v\":1,\"dra");
    expect(await failures(() => { expect(start(torn).result.current.offered).toBeNull(); })).toHaveLength(1);
    expect(torn.text).toBe("");
  });
});
