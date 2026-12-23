/** (T1330) The resume note: written before the restart, read once on the next launch; a corrupt one is reported. */
import { afterEach, describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import type { Held, ItemId, StationId } from "@app/data";
import { HOME, type Route } from "./route";
import { readResumeNote, resumeNoteOf, resumeNoteText, takeResumeNote, type ResumeStore } from "./resume";

const BEFORE: Held = { tiles: null, basemap: "b-1", assets: null, release: "r-old", files: {} };
const AT = 1_764_500_000_000;
const water = (o: Partial<{ view: "regs" | "map" | "conditions"; part: number | null; whole: boolean }> = {}): Route => ({
  mode: "water", from: HOME,
  stack: [{ item: "gnis:3062" as ItemId, part: o.part ?? null, tapSid: null, at: null, view: o.view ?? "regs",
            ...(o.whole ? { whole: true } : {}) }] });

/** a store as the platform keeps it: `take` removes the note */
const memory = (): ResumeStore & { text: string | null } => {
  const s = { text: null as string | null,
              take() { const t = s.text; s.text = null; return t; },
              put(t: string) { s.text = t; } };
  return s;
};

let reported: string[] = [];
setFailureSink((e) => reported.push((e as Error).message));
afterEach(() => { reported = []; });

describe("the resume note (T1330)", () => {
  it("the open water, its view and part, the day and horizon: written, then taken once", () => {
    const store = memory();
    const day = new Date("2026-12-05T08:00:00.000Z");
    store.put(resumeNoteText(resumeNoteOf(water({ view: "conditions", part: 2 }), { day, horizon: 3 }, BEFORE, AT)));
    expect(takeResumeNote(store)).toEqual({
      open: { item: "gnis:3062", view: "conditions", part: 2, theme: null, day, past: false, horizon: 3, regs: null, who: null,
              whole: false },
      before: BEFORE, at: AT });
    expect(takeResumeNote(store)).toBeNull();           // once: the next launch opens as any other
    expect(reported).toEqual([]);
  });

  it("(T1698) the open part is kept as a place on its river, not by a number the new release may give another part", () => {
    const store = memory();
    const place = { blk: 356363114, m: 2000 };
    const n = resumeNoteOf(water({ view: "map", part: 1 }), null, BEFORE, AT, place);
    store.put(resumeNoteText(n));
    expect(takeResumeNote(store)).toEqual(n);
    expect(n.open).toMatchObject({ item: "gnis:3062", view: "map", part: null, place, resumed: true });
    // a place that could not be read: the whole water on the Map, never a number the new release may give another part
    const unread = resumeNoteOf(water({ view: "regs", part: 1 }), null, BEFORE, AT, "unread");
    expect(unread.open).toMatchObject({ item: "gnis:3062", view: "map", part: null, whole: true });
    expect(resumeNoteOf(water({ view: "regs", part: null }), null, BEFORE, AT, "unread")).toEqual(resumeNoteOf(water({ view: "regs", part: null }), null, BEFORE, AT));
    store.put(resumeNoteText(n).replace("2000", '"far"'));
    expect([takeResumeNote(store), reported.map((r) => r.slice(0, 40))]).toEqual([null, ["resume note: its place does not read: {\""]]);
  });

  it("a gauge page, the map on a day, and nothing to reopen", () => {
    const gauge: Route = { mode: "gauge", station: "08MH001" as StationId, from: HOME };
    expect(resumeNoteOf(gauge, null, null, AT).open).toEqual({ gauge: "08MH001", day: null, past: false, horizon: 0 });
    const day = new Date("2026-12-05T08:00:00.000Z");
    expect(resumeNoteOf(HOME, { day, horizon: 0 }, null, AT).open).toEqual({ home: true, day, past: false, horizon: 0 });
    expect(resumeNoteOf(HOME, { day: null, horizon: 0 }, BEFORE, AT)).toEqual({ open: null, before: BEFORE, at: AT });
    expect(resumeNoteOf(null, null, null, AT)).toEqual({ open: null, before: null, at: AT });
    // each reads back as it was written
    for (const n of [resumeNoteOf(gauge, null, null, AT), resumeNoteOf(HOME, { day, horizon: 0 }, null, AT),
                     resumeNoteOf(water({ view: "map", whole: true }), null, BEFORE, AT)])
      expect(readResumeNote(resumeNoteText(n))).toEqual(n);
  });

  it("no note is an ordinary launch: nothing reported", () => {
    expect(takeResumeNote(memory())).toBeNull();
    expect(reported).toEqual([]);
  });

  it("a note that does not read is reported, never swallowed, and taken (it is not read again)", () => {
    const store = memory();
    store.put("{not json");
    expect(takeResumeNote(store)).toBeNull();
    expect(reported).toHaveLength(1);
    expect(reported[0]).toMatch(/^resume note: not JSON \(/);
    expect(store.text).toBeNull();
    store.put(JSON.stringify({ v: 1, at: AT, before: null, open: { item: "not an item", view: "regs", part: null, day: null, horizon: 0 } }));
    expect(takeResumeNote(store)).toBeNull();
    expect(reported[1]).toBe(`resume note: its water is not an item id: ${JSON.stringify({ v: 1, at: AT, before: null,
      open: { item: "not an item", view: "regs", part: null, day: null, horizon: 0 } })}`);
  });

  it("a store that cannot be read is reported", () => {
    expect(takeResumeNote({ take: () => { throw new Error("storage blocked"); }, put: () => {} })).toBeNull();
    expect(reported).toEqual(["storage blocked"]);
  });
});
