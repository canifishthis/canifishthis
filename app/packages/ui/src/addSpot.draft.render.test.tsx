// @vitest-environment jsdom
/** (T2087) A half-written spot: written down before the camera opens, and "All saved spots" asks before it is thrown away. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import type { PickedPhoto, Spot } from "@app/data/spots";
import { useAddSpot, type AddSpotOptions } from "./addSpot";
import type { SpotPhotos } from "./photos";
import { readDrafts, type SpotDraft } from "./spotDraft";

afterEach(cleanup);
const SAVED = { id: "s", lat: 49, lon: -121, title: "Old", waterName: null, visits: [] } as unknown as Spot;
const TAKEN: PickedPhoto = { uri: "file:///cache/a.jpg" };

/** The page, with a picker that answers when the test says so, and what is on the phone: the kept text and the photo files. */
function open(over: Partial<AddSpotOptions> = {}, phone = { text: "", files: new Set<string>() }, pending?: SpotPhotos["pending"]) {
  const calls: string[] = [];
  let answer: { ok: (p: readonly PickedPhoto[]) => void; no: (e: Error) => void } | null = null;
  const h = renderHook(() => useAddSpot({
    source: {} as never, at: { lat: 49.1, lon: -121.9 }, visitOf: null, spots: [SAVED], locate: null,
    photos: {
      sources: ["camera"], pick: () => new Promise((ok, no) => { answer = { ok, no }; }), ...(pending ? { pending } : {}),
      store: { add: async (id, _p, taken) => { const ref = `photos/${id}-${taken.length + 1}.jpg`; phone.files.add(ref); return ref; },
               remove: async (ref) => { phone.files.delete(ref); }, uri: async () => null },
    },
    draftStore: { read: () => phone.text, write: (t) => { phone.text = t; } },
    onSaved: () => { calls.push("saved"); }, onVisitSaved: () => { calls.push("visit saved"); },
    onCancel: () => { calls.push("cancel"); }, onAllSpots: () => { calls.push("spots list"); }, ...over,
  }));
  const api = () => h.result.current;
  return {
    phone, calls, api, close: () => h.unmount(),
    kept: () => readDrafts(phone.text) as SpotDraft[],
    /** steps 1 and 2 done, the visit's notes typed */
    write: () => {
      act(() => api().setView({ kind: "steps" }));
      act(() => api().next()); act(() => api().next());
      act(() => { api().setTitle("Crossing"); api().setNotes("Two coho"); });
    },
    camera: () => { act(() => { void api().cap.photos.add("camera"); }); },
    answer: (p: PickedPhoto | null | Error) => act(async () => { if (p instanceof Error) answer!.no(p); else answer!.ok(p ? [p] : []); }),
  };
}

describe("the camera and a half-written spot (T2087)", () => {
  it("a new spot is written down before the camera opens, and with the photo when it comes back; Discard leaves nothing", async () => {
    const p = open();
    p.write();
    p.camera();
    expect(p.kept().map((d) => [d.title, d.notes, d.step, d.photos, d.picking])).toEqual([["Crossing", "Two coho", 3, [], true]]);
    await p.answer(TAKEN);
    const ref = p.api().cap.photos.refs[0]!;
    expect(p.kept().map((d) => [d.photos, d.picking])).toEqual([[[ref], undefined]]);
    await act(async () => { p.api().discard(); });
    expect([p.phone.text, [...p.phone.files], p.calls]).toEqual(["", [], ["cancel"]]);
  });
  it("a visit with nothing in it yet is written down too; closing the camera and going back leaves nothing to offer", async () => {
    const p = open({ at: null, visitOf: "s" });
    p.camera();
    expect(p.kept().map((d) => [d.visitOf, d.step, d.picking])).toEqual([["s", 3, true]]);
    await p.answer(null);
    expect(p.kept().map((d) => d.picking)).toEqual([undefined]);
    p.close();                                    // nothing typed: the route's own back closes the page
    expect(p.phone.text).toBe("");
  });
  it("a page the phone takes away under the camera keeps its spot, and so does one with something typed", async () => {
    const p = open({ at: null, visitOf: "s" });
    p.camera();
    p.close();
    expect(p.kept().map((d) => [d.visitOf, d.picking])).toEqual([["s", true]]);
    await p.answer(TAKEN);                        // an answer to a page that is gone: no file without a spot, the text as it was
    expect([p.kept().map((d) => d.picking), [...p.phone.files]]).toEqual([[true], []]);
    const q = open();
    q.write();
    q.camera();
    await q.answer(null);
    q.close();
    expect(q.kept().map((d) => d.notes)).toEqual(["Two coho"]);
  });
  it("a pin alone is marked as nothing to offer when the app goes away, not when Open Settings kept it", () => {
    const p = open();
    act(() => p.api().away(true));
    expect(p.kept().map((d) => d.bare)).toEqual([true]);
    act(() => { p.api().away(false); p.api().keep(); });
    act(() => p.api().away(true));
    expect(p.kept().map((d) => d.bare)).toEqual([undefined]);
  });
  it("a spot saved after the camera is not offered again", async () => {
    const p = open({ source: { water: async () => null, waterFor: async () => null } as never });
    p.write();
    p.camera();
    await p.answer(TAKEN);
    expect(p.kept()).toHaveLength(1);
    await act(async () => { await p.api().save(); });
    expect([p.api().cap.error, p.calls, p.phone.text]).toEqual([null, ["saved"], ""]);
  });
});

describe("the photo Android still holds (T2087)", () => {
  const under = () => { const p = open(); p.write(); p.camera(); p.close(); return p; };
  it("is added when the spot that asked for it is taken up again, once", async () => {
    const was = under();
    const q = open({ resume: was.kept()[0]! }, was.phone, async () => [TAKEN]);
    await act(async () => {});
    expect([q.api().notes, q.api().cap.photos.refs, q.api().cap.photos.busy]).toEqual(["Two coho", [...q.phone.files], false]);
    expect(q.kept().map((d) => [d.photos, d.picking])).toEqual([[[...q.phone.files], undefined]]);
    expect(q.phone.files.size).toBe(1);
  });
  it("is never asked for by a spot that was not at the camera, and none held changes nothing", async () => {
    const was = under(), draft = was.kept()[0]!;
    let asked = 0;
    const { picking: _p, ...calm } = draft;
    open({ resume: calm }, { text: "", files: new Set() }, async () => { asked++; return [TAKEN]; });
    await act(async () => {});
    expect(asked).toBe(0);
    const q = open({ resume: draft }, was.phone, async () => []);
    await act(async () => {});
    expect([q.api().cap.photos.refs, q.api().cap.photos.error, q.kept().map((d) => d.picking)]).toEqual([[], null, [undefined]]);
  });
  it("one that cannot be read is said on the page and reported", async () => {
    const was = under(), seen: string[] = [], undo = setFailureSink((e) => seen.push((e as Error).message));
    const q = open({ resume: was.kept()[0]! }, was.phone, async () => { throw new Error("no file"); });
    await act(async () => {});
    undo();
    expect([seen, q.api().cap.photos.error !== null, q.api().notes]).toEqual([["no file"], true, "Two coho"]);
  });
});

describe("All saved spots and a half-written spot (T2087)", () => {
  const toFirst = async () => {
    const p = open();
    p.write();
    p.camera();
    await p.answer(TAKEN);
    act(() => p.api().back()); act(() => p.api().back());
    act(() => p.api().allSpots());
    return p;
  };
  it("asks first; Discard goes to the list and deletes the photo's file", async () => {
    const p = await toFirst();
    expect([p.api().nav.step, p.api().asking, p.calls, p.phone.files.size]).toEqual([1, true, [], 1]);
    await act(async () => { p.api().discard(); });
    expect([p.calls, p.phone.files.size, p.phone.text]).toEqual([["spots list"], 0, ""]);
  });
  it("Keep adding stays, and a later Cancel is a Cancel", async () => {
    const p = await toFirst();
    act(() => p.api().keepAdding());
    expect([p.api().asking, p.api().notes, p.calls]).toEqual([false, "Two coho", []]);
    act(() => p.api().cancel());
    await act(async () => { p.api().discard(); });
    expect(p.calls).toEqual(["cancel"]);
  });
  it("with nothing typed it goes at once", () => {
    const p = open({ at: null });
    act(() => p.api().allSpots());
    expect([p.api().asking, p.calls]).toEqual([false, ["spots list"]]);
  });
});

describe("a note stays with its own spot (T2121)", () => {
  const OTHER = { ...SAVED, id: "o", title: "Other" } as Spot;
  const two = { at: null, spots: [SAVED, OTHER] };
  const form = (p: ReturnType<typeof open>) => [p.api().notes, p.api().rating, p.api().clarity, p.api().cap.photos.refs.length];
  /** at "Old" (s): a note, stars, clarity and a photo */
  const atFirst = async (p: ReturnType<typeof open>) => {
    act(() => p.api().visitTo("s"));
    act(() => { p.api().setNotes("Two coho"); p.api().setRating(4); p.api().setClarity(2); });
    p.camera();
    await p.answer(TAKEN);
  };
  it("the form of another spot starts empty, and the first note stands there again at its own spot, with its stars and photo", async () => {
    const p = open(two);
    await atFirst(p);
    act(() => p.api().back());
    act(() => p.api().visitTo("o"));
    expect(form(p)).toEqual(["", null, null, 0]);
    act(() => p.api().setNotes("Nothing"));
    act(() => p.api().back()); act(() => p.api().visitTo("s"));
    expect([form(p), p.phone.files.size]).toEqual([["Two coho", 4, 2, 1], 1]);
    act(() => p.api().back()); act(() => p.api().visitTo("o"));
    expect(form(p)).toEqual(["Nothing", null, null, 0]);
  });
  it("saving the other spot's visit saves its own words; the first note and its photo wait, for the next page and the next start", async () => {
    const saved: [string, string, readonly string[]][] = [];
    const p = open({ ...two, source: { water: async () => null, waterFor: async () => null } as never,
                     onVisitSaved: (id, change) => { const v = change(OTHER).visits.at(-1)!; saved.push([id, v.notes, v.photos]); } });
    await atFirst(p);
    act(() => p.api().back()); act(() => p.api().visitTo("o"));
    act(() => p.api().setNotes("Nothing"));
    await act(async () => { await p.api().save(); });
    expect([p.api().cap.error, saved]).toEqual([null, [["o", "Nothing", []]]]);
    expect(p.kept().map((d) => [d.visitOf, d.notes, d.photos.length])).toEqual([["s", "Two coho", 1]]);
    p.close();
    const q = open({ ...two, visitOf: "s" }, p.phone);              // "Add a visit" on its own page
    expect([form(q), q.phone.files.size]).toEqual([["Two coho", 4, 2, 1], 1]);
    act(() => q.api().back());
    expect(q.api().asking).toBe(true);                              // back is the spot's page: it asks, as for any typed visit
    await act(async () => { q.api().discard(); });
    expect([q.phone.text, q.phone.files.size, q.calls]).toEqual(["", 0, ["cancel"]]);
  });
  it("a new spot half written gives its note to no saved spot, and is as it was when the reader comes back to it", async () => {
    const p = open({ spots: [SAVED, OTHER] });
    p.write();
    p.camera();
    await p.answer(TAKEN);
    act(() => p.api().back()); act(() => p.api().back());
    act(() => p.api().visitTo("s"));
    expect(form(p)).toEqual(["", null, null, 0]);
    act(() => p.api().back());                                      // nothing put in at "Old": nothing is asked, nothing is kept of it
    expect([form(p), p.api().title, p.api().asking, p.kept().map((d) => d.visitOf)]).toEqual([["Two coho", null, null, 1], "Crossing", false, [null]]);
    await act(async () => { p.api().cancel(); });
    expect(p.api().asking).toBe(true);
    await act(async () => { p.api().discard(); });
    expect([p.phone.text, p.phone.files.size]).toEqual(["", 0]);
  });
  it("a phone that refuses to write keeps the page on the note, and says so", async () => {
    const seen: string[] = [], undo = setFailureSink((e) => seen.push((e as Error).message));
    const p = open({ ...two, draftStore: { read: () => "", write: () => { throw new Error("disk full"); } } });
    act(() => p.api().visitTo("s"));
    act(() => p.api().setNotes("Two coho"));
    act(() => p.api().back());
    undo();
    expect([p.api().nav.step, p.api().notes, p.api().noPoint, seen]).toEqual(
      [3, "Two coho", "This spot was not saved (disk full). It is still on screen; try again.", ["disk full"]]);
    // MUTATION: only stay -> Back never leaves a page that a full phone cannot write down
    expect([p.api().asking, p.api().losing]).toEqual([true, "draftVisit"]);
    act(() => p.api().discard());
    expect(p.calls).toEqual(["cancel"]);
  });
  it("a store that cannot be read now is not written over: the other notes stay", () => {
    const undo = setFailureSink(() => {}), wrote: string[] = [];
    const p = open({ ...two, draftStore: { read: () => { throw new Error("busy"); }, write: (t) => { wrote.push(t); } } });
    act(() => p.api().visitTo("s"));
    act(() => p.api().setNotes("Two coho"));
    act(() => { p.api().keep(); });
    undo();
    expect(wrote).toEqual([]);
  });
  it("an older version's draft of a visit and a new spot: opened from another new spot, both are kept, each as its own", () => {
    const was = open();
    was.write();
    const both = { ...(act(() => was.api().keep()), was.kept()[0]!), id: "old", visitOf: "s", photos: ["photos/old-1.jpg"] };
    was.close();
    const p = open(two, { text: JSON.stringify({ v: 1, drafts: [both] }), files: new Set(both.photos) });
    act(() => p.api().visitTo("s"));
    expect(form(p)).toEqual(["Two coho", null, null, 1]);
    act(() => p.api().setNotes("Three coho"));
    act(() => { p.api().keep(); });
    expect(p.kept().map((d) => [d.visitOf, d.title, d.notes, d.photos.length])).toEqual([["s", "", "Three coho", 1], [null, "Crossing", "", 0]]);
  });
});
