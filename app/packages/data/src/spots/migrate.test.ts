/**
 * (T1317) THE ONE-TIME CONVERSION of an older app's spots into a spot + its visits, pinned on SAVED FILES:
 *
 *   dev/spots/sim-*.json    written by the real app on the iOS test-bed simulators (0.9 / 0.10 builds, 2026-11-15..20):
 *                           spots from before visits (no `visits`), one rated, one with three photos, one captured live
 *   dev/spots/app-*.json    written by the 0.10.0 app's own code (origin/main 42e8c1d7c `captureSpot`, `captureVisit`,
 *                           `addVisit`, `rateVisit`, `withVisit`, `removeVisit`, run under vitest with the fakes of
 *                           visits.test.ts): one visit typed and photographed at capture; three visits (rated, one
 *                           backdated with that day's flow and panel, parking); the first of those removed (`visitId`)
 *   OLD_HANDLES (below)     app-one with what an app before 2026-10-20 also wrote (a `section`, a trace `path`, a panel
 *                           row `route`), the `smallWater` warning and a `regulation` (before 2026-09-23): hand-added,
 *                           no app of this repo can write them any more
 *
 * Owner 2026-11-30: NO saved spot, visit or photo may be lost. Every old field is checked against where it went
 * (`accountedFor`), every photo reference is unchanged, converting twice is converting once, and the store converts an
 * old file (or a restored backup) into a new one without ever changing the old.
 */
import { afterEach, describe, expect, it } from "vitest";
import simRated from "../../dev/spots/sim-rated.json";
import simPhotos from "../../dev/spots/sim-photos.json";
import simCaptured from "../../dev/spots/sim-captured.json";
import appOne from "../../dev/spots/app-one.json";
import appThree from "../../dev/spots/app-three.json";
import appPromoted from "../../dev/spots/app-promoted.json";
import { isRating, setFailureSink } from "@app/core";
import { convertSpots, readSpots } from "./migrate";
import { openSpotsWith, SpotsCorrupt, type SpotsFs } from "./core";
import { allPhotos } from "./photos";
import type { Spot, Visit } from "./model";

type Raw = Record<string, unknown>;
/** The saved files, as the app wrote them (each a whole `spots.spots`, kept as .json to be imported). */
const SAVED: Record<string, unknown> = { "sim-rated.spots": simRated, "sim-photos.spots": simPhotos,
  "sim-captured.spots": simCaptured, "app-one.spots": appOne, "app-three.spots": appThree, "app-promoted.spots": appPromoted };
const file = (name: string) => JSON.stringify(SAVED[name]);
const FILES = Object.keys(SAVED);
const old = (name: string) => JSON.parse(file(name)) as Raw[];
const conv = (x: unknown) => convertSpots(x).spots;

let reported: string[] = [];
const stop = setFailureSink((e) => { reported.push(e instanceof Error ? e.message : String(e)); });
afterEach(() => { reported = []; });
void stop;

const OLD_HANDLES: Raw = (() => {
  const s = old("app-one.spots")[0]!;
  const panel = s.panel as { rows: Raw[] };
  return { ...s, section: 4417, trace: { ...(s.trace as Raw), path: [11, 12, 13, 14] },
           panel: { ...panel, rows: panel.rows.map((r) => ({ ...r, route: { path: [11, 12], metres: 900 } })) },
           smallWater: "Tamihi Creek is small next to its gauge.", regulation: { outcome: "open", provenance: "general", on: "2026-09-02" } };
})();

const FIELDS_OF_THE_SPOT = ["id", "createdAt", "updatedAt", "lat", "lon", "item", "waterName", "title", "parking"];
const RECORD = ["visitedAt", "createdAt", "reading", "weather", "trace", "panel", "leadUp", "dayFlow", "panelDay", "regulation"];

/** A record's trace and panel as they must come out: a trace `path` as its count, no panel row `route`. */
function handless(r: Raw): { trace: unknown; panel: unknown } {
  const t = r.trace as Raw | null | undefined, p = r.panel as { rows: Raw[] } | null | undefined;
  const trace = t && "path" in t ? (({ path, ...rest }) => ({ ...rest, reaches: (path as unknown[]).length }))(t) : t;
  const panel = p && Array.isArray(p.rows) ? { ...p, rows: p.rows.map(({ route: _r, ...row }) => row) } : p;
  return { trace, panel };
}

/** Where every field of one old spot went: each checked against the converted spot, none left over. */
function accountedFor(o: Raw, n: Spot): void {
  const nn = n as unknown as Raw;
  const visits = n.visits as unknown as Raw[];
  const promoted = o.visitId !== undefined;
  const firstId = (o.visitId ?? o.id) as string;
  const first = visits.find((v) => v.id === firstId)!;
  const later = (o.visits ?? []) as Raw[];
  const seen = new Set<string>();
  const at = (k: string) => { seen.add(k); return o[k]; };
  for (const k of FIELDS_OF_THE_SPOT) if (k in o) expect(nn[k], k).toEqual(at(k));
  // an unpromoted spot's notes are its `about`; a promoted first visit keeps its own
  expect([n.about, first.notes]).toEqual(promoted ? ["", at("notes") ?? ""] : [at("notes") ?? "", ""]);
  for (const k of RECORD) if (k in o && k !== "trace" && k !== "panel") expect(first[k], k).toEqual(at(k));
  expect(first.trace).toEqual(handless(o).trace);
  expect(first.panel).toEqual(handless(o).panel);
  expect(first.photos).toEqual(at("photos") ?? []);
  expect(first.rating).toBe(isRating(at("rating")) ? o.rating : null);
  // `smallWater` laid over every visit, as the 0.10.0 page showed it
  for (const v of visits) expect(v.smallWater).toEqual(at("smallWater"));
  expect(visits.map((v) => v.id).sort()).toEqual([firstId, ...later.map((v) => v.id as string)].sort());
  for (const lv of later) {
    const nv = visits.find((v) => v.id === lv.id)!;
    for (const [k, val] of Object.entries(lv)) {
      if (k === "rating" || k === "section") continue;
      expect(nv[k], `visit ${String(lv.id)} ${k}`).toEqual(k === "trace" || k === "panel" ? handless(lv)[k] : val);
    }
    expect(nv.rating).toBe(isRating(lv.rating) ? lv.rating : null);
  }
  at("visits"); at("visitId"); at("trace"); at("panel"); at("section");
  expect(Object.keys(o).filter((k) => !seen.has(k))).toEqual([]);           // every old field has been looked at
  // nothing carried on a clean file; no clarity said, in no folder; visits oldest first, never empty
  expect([nn.kept, ...visits.map((v) => v.visitKept)].filter((k) => k !== undefined)).toEqual([]);
  expect(visits.map((v) => v.clarity)).toEqual(visits.map(() => null));
  expect(n.folder).toBeNull();
  expect(visits.map((v) => v.visitedAt)).toEqual([...visits.map((v) => v.visitedAt as number)].sort((a, b) => a - b));
}

/** Every photo reference an old spot holds, across all its visits. */
const oldPhotos = (o: Raw) => [...((o.photos ?? []) as string[]), ...((o.visits ?? []) as Raw[]).flatMap((v) => v.photos as string[])];

describe("the conversion, on saved files: every field accounted for, every photo reference unchanged", () => {
  for (const name of FILES) {
    it(name, () => {
      const before = old(name);
      const { spots: after, said } = convertSpots(before);
      expect(said).toEqual([]);                                                  // a clean file says nothing
      expect(after.map((s) => s.id)).toEqual(before.map((s) => s.id));
      after.forEach((n, i) => {
        accountedFor(before[i]!, n);
        expect(allPhotos(n).sort()).toEqual(oldPhotos(before[i]!).sort());
      });
      expect(JSON.stringify(conv(JSON.parse(JSON.stringify(after))))).toBe(JSON.stringify(after));  // twice = once
      expect(readSpots(JSON.parse(JSON.stringify(after)))).toEqual(after);                       // the new file reads it
    });
  }

  it("a spot from before visits (simulator): one visit, its id the spot's, its rating and its words kept", () => {
    const [n] = conv(old("sim-rated.spots"));
    expect(n!.visits.map((v) => [v.id, v.rating, v.notes])).toEqual([["play-spot", 4, ""]]);
    expect(n!.about).toBe("Fished the tail-out below the bridge from 7 to 10. Three rainbow on a small pheasant tail, "
      + "one bull trout on a streamer. Water a little tea-coloured, still dropping.");
    const [p] = conv(old("sim-photos.spots"));
    expect(p!.visits[0]!.photos).toEqual(["photos/l6-a.jpg", "photos/l6-b.jpg", "photos/l6-c.jpg"]);
  });

  it("three visits: oldest first (the backdated one first), the first visit's notes the spot's, the others their own", () => {
    const [n] = conv(old("app-three.spots"));
    expect(n!.visits.map((v) => [v.id, v.rating, v.notes, v.photos])).toEqual([
      ["visit_back", 2, "Backdated: blown out.", ["photos/visit_back-1-b1.jpg"]],
      ["spot_three", 4, "", ["photos/spot_three-1-a1.jpg"]],
      ["visit_late", null, "Evening: one on a streamer.", []]]);
    expect([n!.about, n!.parking]).toEqual(["Park at the pull-out; wade only below 60.", { lat: 49.1005, lon: -121.9512 }]);
    expect([n!.visits[0]!.dayFlow?.state, n!.visits[0]!.panelDay]).toEqual(["filled", { state: "day", date: "2026-10-20" }]);
  });

  it("a promoted first visit keeps its id (its photos are filed under it) AND its own notes; the spot's about is empty", () => {
    const [n] = conv(old("app-promoted.spots"));
    expect(n!.visits.map((v) => [v.id, v.notes, v.photos])).toEqual([
      ["visit_back", "Backdated: blown out.", ["photos/visit_back-1-b1.jpg"]], ["visit_late", "Evening: one on a streamer.", []]]);
    expect(n!.about).toBe("");
    expect(n).not.toHaveProperty("visitId");
  });

  it("a later visit at the same instant as the first sorts after it (the first visit first)", () => {
    const one = old("app-one.spots")[0]!;
    const [n] = conv([{ ...one, visits: [{ ...(old("app-three.spots")[0]!.visits as Raw[])[1]!, visitedAt: one.visitedAt }] }]);
    expect(n!.visits.map((v) => v.id)).toEqual(["spot_one", "visit_late"]);
  });

  it("a rating outside 1–5 (or not whole) reads as not rated, as the 0.10.0 screen read it", () => {
    const one = old("app-one.spots")[0]!;
    expect([0, 6, 2.5, "4", null, 5].map((rating) => conv([{ ...one, rating }])[0]!.visits[0]!.rating))
      .toEqual([null, null, null, null, null, 5]);
  });

  it("section handles are dropped (the trace keeps its count); the warning goes on every visit; a regulation carries", () => {
    const later = { ...(old("app-three.spots")[0]!.visits as Raw[])[1]!, section: 9, trace: { station: "08MH001", path: [1, 2] } };
    const [n] = conv([{ ...OLD_HANDLES, visits: [later] }]);
    accountedFor({ ...OLD_HANDLES, visits: [later] }, n!);
    expect(JSON.stringify(n)).not.toMatch(/"section"|"path"|"route"/);
    expect(n!.visits.map((v) => (v.trace as unknown as Raw).reaches)).toEqual([4, 2]);
    expect(n!.visits.map((v) => v.smallWater)).toEqual(["Tamihi Creek is small next to its gauge.", "Tamihi Creek is small next to its gauge."]);
    expect(n!.visits.find((v) => v.id === "spot_one")!.regulation).toEqual(OLD_HANDLES.regulation);
    expect(n!.visits.find((v) => v.id === "visit_late")).not.toHaveProperty("regulation");
  });
});

describe("no lock-out (T1317 review): every oddity converts, is carried, and is said", () => {
  const one = () => old("app-one.spots")[0]!;
  const later = () => (old("app-three.spots")[0]!.visits as Raw[])[1]!;

  it("as 0.10.0 tolerated: photos null or not a list read as none, notes null as \"\"; what is not text is kept", () => {
    const got = convertSpots([{ ...one(), photos: "photos/x.jpg", notes: null, visits: [{ ...later(), notes: 7, photos: [null, "photos/v.jpg"] }] }]);
    const n = got.spots[0]!;
    expect([n.about, n.visits[0]!.photos, n.visits[0]!.visitKept]).toEqual(["", [], { photos: "photos/x.jpg" }]);
    expect([n.visits[1]!.notes, n.visits[1]!.photos, n.visits[1]!.visitKept]).toEqual(["", ["photos/v.jpg"], { notes: 7, photos: [null] }]);
    expect(got.said).toEqual([
      "spot spot_one's photos are not a list: kept as they were",
      "spot spot_one's visit 1's notes are not text: kept as they were",
      "spot spot_one's visit 1 holds a photo entry that is not a reference: kept as it was"]);
    expect(conv([{ ...one(), photos: null }])[0]!.visits[0]!.photos).toEqual([]);
  });

  it("a key no app of ours wrote is carried verbatim on its spot or visit, and said naming both", () => {
    const got = convertSpots([{ ...one(), kept: { a: [1, { b: 2 }] }, visits: [{ ...later(), mood: "great" }] }]);
    const n = got.spots[0]!;
    expect([n.kept, n.visits[1]!.visitKept]).toEqual([{ kept: { a: [1, { b: 2 }] } }, { mood: "great" }]);
    expect(got.said).toEqual(['spot spot_one holds "kept", unknown to this app: carried as it was',
                              `spot spot_one's visit 1 holds "mood", unknown to this app: carried as it was`]);
    expect(conv(JSON.parse(JSON.stringify(got.spots)))).toEqual(got.spots);    // carried untouched through a round trip
  });

  it("a visit with no id or no day is kept (a derived id, the spot's createdAt); one that is not a visit stays on the spot", () => {
    const o = one();
    const got = convertSpots([{ ...o, visits: [{ notes: "no id", visitedAt: 5, photos: [] }, { id: "v-nd", notes: "no day", photos: [] }, 3] }]);
    const n = got.spots[0]!;
    expect(n.visits.map((v) => [v.id, v.visitedAt, v.notes])).toEqual([
      ["spot_one-v2", 5, "no id"], ["spot_one", o.visitedAt, ""], ["v-nd", o.createdAt, "no day"]]);
    expect(o.createdAt).toBe(o.visitedAt);                                       // the tie keeps the first visit first
    expect(n.kept).toEqual({ visits: [3] });
    expect(got.said).toEqual(["spot spot_one's visit 1 has no id: kept as spot_one-v2",
      "spot spot_one's visit 2 has no day: kept with the spot's", "spot spot_one's visit 3 is not a visit: kept as it was"]);
    expect(conv(JSON.parse(JSON.stringify(got.spots)))).toEqual(got.spots);
  });

  it("two visits with one id: the later renamed, the same way every time", () => {
    const got = convertSpots([{ ...one(), visits: [{ ...later(), id: "spot_one" }, { ...later(), id: "spot_one", visitedAt: 9e12 }] }]);
    expect(got.spots[0]!.visits.map((v) => v.id)).toEqual(["spot_one", "spot_one-2", "spot_one-3"]);
    expect(got.said).toEqual(["spot spot_one has two visits spot_one: the later kept as spot_one-2",
                              "spot spot_one has two visits spot_one: the later kept as spot_one-3"]);
  });

  it("a spot with no id is kept under one; visits not a list are kept on it; an entry that is not a spot stays in the old file", () => {
    const { id: _id, ...noId } = one();
    const got = convertSpots([noId, { ...one(), visits: "nope" }, 3]);
    expect(got.spots.map((s) => [s.id, s.kept])).toEqual([["spot-1", undefined], ["spot_one", { visits: "nope" }]]);
    expect(got.said).toEqual(["entry 1 has no id: kept as spot spot-1", "spot spot_one's visits are not a list: kept as they were",
                              "entry 3 is not a spot: left in the old file"]);
  });

  it("an old entry with no day of its own but a visits list is still an old spot: converted, its notes and photos kept", () => {
    const { visitedAt: _d, ...o }: Raw = { ...old("app-one.spots")[0]!, visits: [later()] };
    const got = convertSpots([o]);
    const n = got.spots[0]!;
    expect([n.about, n.visits.map((v) => v.id), allPhotos(n)]).toEqual(["Two on a bead under the rapids.",
      ["spot_one", "visit_late"], ["photos/spot_one-1-mwhy.jpg"]]);
    expect(n).not.toHaveProperty("notes");
    expect(got.said).toEqual(["spot spot_one has no day: kept with the spot's"]);
  });

  it("two spots with one id: the later renamed, the same way every time, its visits and photo names unchanged", () => {
    const a = old("app-one.spots")[0]!;
    const got = convertSpots([a, { ...a, photos: ["photos/spot_one-9-zz.jpg"] }, a]);
    expect(got.spots.map((s) => [s.id, s.visits[0]!.id, s.visits[0]!.photos])).toEqual([
      ["spot_one", "spot_one", ["photos/spot_one-1-mwhy.jpg"]], ["spot_one-2", "spot_one", ["photos/spot_one-9-zz.jpg"]],
      ["spot_one-3", "spot_one", ["photos/spot_one-1-mwhy.jpg"]]]);
    expect(got.said).toEqual(["two spots spot_one: the later kept as spot_one-2", "two spots spot_one: the later kept as spot_one-3"]);
    expect(convertSpots(got.spots)).toEqual({ spots: got.spots, said: [] });
  });

  it("only a list that is not one is refused", () => {
    expect(() => convertSpots({ spots: [] })).toThrow("The saved spots could not be converted: the file is not a list.");
  });

  it("the new file's reader refuses a spot of the old shape and a visit with no id; (T1317 E) a spot with no visit is a spot", () => {
    const n = conv([one()])[0]!;
    expect(() => readSpots([one()])).toThrow("The saved spots could not be converted: entry 1 is not a spot.");
    const { id: _id, ...noId } = n.visits[0]!;
    expect(() => readSpots([n, { ...n, visits: [noId] }])).toThrow("entry 2 is not a spot");
    expect(() => readSpots({})).toThrow("the file is not a list");
    expect(readSpots([n, { ...n, id: "bare", visits: [] }]).map((s) => [s.id, s.visits.length])).toEqual([[n.id, 1], ["bare", 0]]);
  });

  it("(T1317 E) a spot with no visit is kept as it is by the conversion: never read as an older app's spot", () => {
    const n = conv([one()])[0]!;
    const bare: Spot = { ...n, id: "bare", visits: [] };
    expect(convertSpots([bare])).toEqual({ spots: [bare], said: [] });
    // an older app's spot always holds its first visit's fields: converted, whatever its `visits`
    const old = { ...one(), visits: [] };
    expect(convertSpots([old]).spots[0]!.visits.length).toBe(1);
  });
});

// ——— the store: an old file converted once into a new one, never changed ———

function memFs(init: Record<string, string> = {}) {
  const files = new Map(Object.entries(init));
  const fs: SpotsFs & { files: Map<string, string> } = {
    files,
    exists: (n) => files.has(n),
    read: (n) => { const t = files.get(n); if (t === undefined) throw new Error(`no ${n}`); return t; },
    write: (n, t) => { files.set(n, t); },
    rename: (a, b) => { const t = files.get(a)!; files.delete(a); files.set(b, t); },
    remove: (n) => { files.delete(n); },
  };
  return fs;
}
const NEW = "spots-v2.spots", OLD = "spots.spots", MARK = "spots-v2.converted";
const open = (fs: SpotsFs, removed: string[] = []) =>
  openSpotsWith(fs, NEW, () => 99, { remove: async (r) => { removed.push(r); } }, { name: OLD, marker: MARK });

describe("the store converts an older app's file once (T1317)", () => {
  it("an old backup restored onto a phone (old file, no new one) converts on its first load; the old is untouched", async () => {
    const three = file("app-three.spots"), one = file("app-one.spots");
    const fs = memFs({ [OLD]: three, [`${OLD}.bak`]: one });
    const removed: string[] = [];
    const store = open(fs, removed);
    expect(await store.list()).toEqual(conv(JSON.parse(three)));
    expect(JSON.parse(fs.files.get(NEW)!)).toEqual(conv(JSON.parse(three)));
    expect(fs.files.get(MARK)).toBe("99");
    expect([fs.files.get(OLD), fs.files.get(`${OLD}.bak`)]).toEqual([three, one]);
    // a save after it: the new file only; no photo deleted by the conversion or the save of the same visits
    await store.put({ ...(await store.get("spot_three"))!, title: "Renamed" });
    expect(removed).toEqual([]);
    expect([fs.files.get(OLD), fs.files.get(`${OLD}.bak`)]).toEqual([three, one]);
    expect((await open(fs).get("spot_three"))!.title).toBe("Renamed");
  });

  it("each oddity the conversion carried is reported once, naming the spot and the key", async () => {
    const fs = memFs({ [OLD]: JSON.stringify([{ ...old("app-one.spots")[0]!, mood: "great" }]) });
    expect((await open(fs).get("spot_one"))!.kept).toEqual({ mood: "great" });
    await open(fs).list();
    expect(reported).toEqual(['Spots converted: spot spot_one holds "mood", unknown to this app: carried as it was']);
  });

  it("once the new file exists only it is read: an old file beside it is never converted again", async () => {
    const fs = memFs({ [OLD]: file("app-three.spots"), [NEW]: JSON.stringify(conv(old("app-one.spots"))) });
    expect((await open(fs).list()).map((s) => s.id)).toEqual(["spot_one"]);
    for (const n of [`${NEW}.writing`, `${NEW}.bak`]) {
      const only = memFs({ [OLD]: file("app-three.spots"), [n]: JSON.stringify(conv(old("app-one.spots"))) });
      expect((await open(only).list()).map((s) => s.id)).toEqual(["spot_one"]);
    }
  });

  it("reads the older app's files as it did: its whole .writing first, a torn one passed over, then the file, then .bak", async () => {
    const one = file("app-one.spots"), three = file("app-three.spots");
    expect((await open(memFs({ [`${OLD}.writing`]: three, [OLD]: one })).list()).map((s) => s.id)).toEqual(["spot_three"]);
    const torn = memFs({ [`${OLD}.writing`]: three.slice(0, 40), [OLD]: one });
    expect((await open(torn).list()).map((s) => s.id)).toEqual(["spot_one"]);
    expect(torn.files.get(`${OLD}.writing`)).toBe(three.slice(0, 40));          // not even a torn file is removed
    expect((await open(memFs({ [`${OLD}.bak`]: three })).list()).map((s) => s.id)).toEqual(["spot_three"]);
    const none = memFs();
    expect(await open(none).list()).toEqual([]);
    expect(none.files.size).toBe(0);                                             // nothing to convert: nothing written
  });

  it.each([
    ["the file", OLD, "[{\"id\":\"s1\",\"visitedAt\":"],
    ["the file", OLD, "{\"spots\":[]}"],
    ["a whole .writing", `${OLD}.writing`, "{\"spots\":[]}"],
  ])("an old %s that is not a list: kept as it is, a copy aside once, said on EVERY load, so no save can hide it", async (_w, at, bad) => {
    const fs = memFs({ [at]: bad, ...(at === OLD ? {} : { [OLD]: file("app-one.spots") }) });
    const store = open(fs);
    const err = await store.list().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SpotsCorrupt);
    const kept = (err as SpotsCorrupt).keptAt;
    const prefix = `${at}.corrupt-`;
    expect([kept.startsWith(prefix), kept.slice(prefix.length)]).toEqual([true, expect.stringMatching(/^[0-9a-f]{8}$/)]);
    expect([fs.files.get(at), fs.files.get(kept)]).toEqual([bad, bad]);
    await expect(store.list()).rejects.toThrow(SpotsCorrupt);
    await expect(store.put(conv(old("app-one.spots"))[0]!)).rejects.toThrow(SpotsCorrupt);
    expect(fs.files.has(NEW) || fs.files.has(MARK)).toBe(false);                 // no new file, no marker
  });

  it("converted once: a new file SET ASIDE (said then) leaves no spots, as the v1 store did; the old file is not read", async () => {
    const fs = memFs({ [OLD]: file("app-one.spots") });
    await open(fs).list();
    fs.files.set(NEW, "[{\"id\":");
    fs.files.delete(`${NEW}.bak`);
    await expect(open(fs).list()).rejects.toThrow("kept as spots-v2.spots.corrupt-99");
    expect(fs.files.get(`${NEW}.set-aside`)).toBe(`${NEW}.corrupt-99`);
    reported = [];
    expect(await open(fs).list()).toEqual([]);
    expect(reported).toEqual([]);
    expect(fs.files.get(`${NEW}.corrupt-99`)).toBe("[{\"id\":");
    // the next save starts the new file again; the note goes with it
    await open(fs).put(conv(old("app-three.spots"))[0]!);
    expect(fs.files.has(`${NEW}.set-aside`)).toBe(false);
  });

  it("converted once, then the new file GONE with nothing set aside (a backup without it): the old file read again, said", async () => {
    const fs = memFs({ [OLD]: file("app-one.spots") });
    await open(fs).list();
    for (const n of [NEW, `${NEW}.bak`, `${NEW}.writing`]) fs.files.delete(n);
    reported = [];
    expect((await open(fs).list()).map((x) => x.id)).toEqual(["spot_one"]);
    expect(reported).toEqual(["Spots: spots-v2.spots was gone after the conversion, with nothing set aside; the older "
      + "app's file (spots.spots) is read again"]);
    expect(fs.files.has(NEW)).toBe(true);
  });

  it("(T1317 review) remove takes one spot of two once sharing an id, and only that spot's photos", async () => {
    const a = old("app-one.spots")[0]!;
    const fs = memFs({ [OLD]: JSON.stringify([a, { ...a, photos: ["photos/spot_one-9-zz.jpg"] }]) });
    const removed: string[] = [];
    await open(fs).list();
    await open(fs, removed).remove("spot_one-2");
    expect((await open(fs).list()).map((x) => x.id)).toEqual(["spot_one"]);
    expect(removed).toEqual(["photos/spot_one-9-zz.jpg"]);
    // a photo two spots hold is never deleted with one of them
    const shared = memFs({ [OLD]: JSON.stringify([a, a]) });
    const gone: string[] = [];
    await open(shared).list();
    await open(shared, gone).remove("spot_one-2");
    expect(gone).toEqual([]);
  });

  it("a whole .writing of the new file that the reader refuses is kept aside and said, never removed", async () => {
    const bad = JSON.stringify([{ id: "x", visits: [] }]);
    const fs = memFs({ [`${NEW}.writing`]: bad, [MARK]: "1" });
    await expect(open(fs).list()).rejects.toThrow("kept as spots-v2.spots.writing.corrupt-99");
    expect(fs.files.get(`${NEW}.writing.corrupt-99`)).toBe(bad);
  });

  it("put refuses a spot the reader would refuse: nothing saved, no photo deleted", async () => {
    const fs = memFs({ [OLD]: file("app-one.spots") });
    const removed: string[] = [];
    const store = open(fs, removed);
    const before = fs.files.get(NEW);
    const s = (await store.get("spot_one"))!;
    const { visitedAt: _day, ...undated } = s.visits[0]!;
    await expect(store.put({ ...s, visits: [undated as Visit] })).rejects.toThrow(
      "a spot must hold its visits as a list (it may be empty), each with an id, a day and its photos");
    await expect(store.patch("spot_one", (x) => ({ ...x, visits: [undated as Visit] }))).rejects.toThrow("a spot must hold");
    expect([fs.files.get(NEW) === before || fs.files.get(NEW) === JSON.stringify([s]), removed]).toEqual([true, []]);
    expect((await store.get("spot_one"))!.visits[0]!.photos).toEqual(s.visits[0]!.photos);
  });

  it("a conversion the device cannot store is said whole, never a bare storage error; nothing changed", async () => {
    const fs = memFs({ [OLD]: file("app-one.spots") });
    const write = fs.write;
    fs.write = (n, t) => { if (n.startsWith(NEW)) throw new Error("QuotaExceededError"); write(n, t); };
    await expect(open(fs).list()).rejects.toThrow("Your saved spots could not be moved to this version's file: this device "
      + "would not store them (QuotaExceededError). Nothing was changed; they are still in spots.spots.");
    expect([...fs.files.keys()]).toEqual([OLD]);
  });

  it("(T1317 E) a spot with no visit is written, read back whole, and survives a later save of another spot", async () => {
    const [s] = conv([OLD_HANDLES]);
    const bare: Spot = { ...s!, id: "bare", about: "Park at the gate.", folder: "folder_a", parking: { lat: 49.1, lon: -121.9 },
                         gauge: { members: null, station: "08MH001", trace: null, smallWater: "Small next to its gauge." },
                         visits: [] };
    const fs = memFs({ [MARK]: "1" });
    await open(fs).put(bare);
    await open(fs).put(s!);
    expect(await open(fs).get("bare")).toEqual(bare);
    expect(JSON.parse(fs.files.get(NEW)!).find((x: Spot) => x.id === "bare").visits).toEqual([]);
    // the phone backup carries the files as they are (`backupRecords`): a phone restored from them reads it whole
    const restored = memFs(Object.fromEntries(fs.files));
    expect(await open(restored).list()).toEqual(expect.arrayContaining([bare, s]));
    expect(await open(restored).get("bare")).toEqual(bare);
  });

  it("every new field round-trips through the new file", async () => {
    const [s] = conv([OLD_HANDLES]);
    const full: Spot = { ...s!, about: "Park at the gate.", folder: "folder_a", parking: { lat: 49.1, lon: -121.9 },
                         kept: { mood: "great" },
                         visits: s!.visits.map((v) => ({ ...v, rating: 3, clarity: 5, visitKept: { x: [1] } })) };
    const fs = memFs({ [MARK]: "1" });
    await open(fs).put(full);
    expect(await open(fs).get(full.id)).toEqual(full);
  });
});
