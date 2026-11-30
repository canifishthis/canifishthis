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
import { describe, expect, it } from "vitest";
import simRated from "../../dev/spots/sim-rated.json";
import simPhotos from "../../dev/spots/sim-photos.json";
import simCaptured from "../../dev/spots/sim-captured.json";
import appOne from "../../dev/spots/app-one.json";
import appThree from "../../dev/spots/app-three.json";
import appPromoted from "../../dev/spots/app-promoted.json";
import { isRating } from "@app/core";
import { convertSpots, readSpots } from "./migrate";
import { openSpotsWith, SpotsCorrupt, type SpotsFs } from "./core";
import { allPhotos } from "./photos";
import type { Spot } from "./model";

type Raw = Record<string, unknown>;
/** The saved files, as the app wrote them (each a whole `spots.spots`, kept as .json to be imported). */
const SAVED: Record<string, unknown> = { "sim-rated.spots": simRated, "sim-photos.spots": simPhotos,
  "sim-captured.spots": simCaptured, "app-one.spots": appOne, "app-three.spots": appThree, "app-promoted.spots": appPromoted };
const file = (name: string) => JSON.stringify(SAVED[name]);
const FILES = Object.keys(SAVED);
const old = (name: string) => JSON.parse(file(name)) as Raw[];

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
  const firstId = (o.visitId ?? o.id) as string;
  const first = visits.find((v) => v.id === firstId)!;
  const later = (o.visits ?? []) as Raw[];
  const seen = new Set<string>();
  const at = (k: string) => { seen.add(k); return o[k]; };
  for (const k of FIELDS_OF_THE_SPOT) if (k in o) expect(nn[k], k).toEqual(at(k));
  expect(n.about).toBe(at("notes") ?? "");
  expect(first.notes).toBe("");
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
  // what starts new: no clarity said, in no folder; visits oldest first, never empty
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
      const after = convertSpots(before);
      expect(after.map((s) => s.id)).toEqual(before.map((s) => s.id));
      after.forEach((n, i) => {
        accountedFor(before[i]!, n);
        expect(allPhotos(n).sort()).toEqual(oldPhotos(before[i]!).sort());
      });
      expect(JSON.stringify(convertSpots(JSON.parse(JSON.stringify(after))))).toBe(JSON.stringify(after));  // twice = once
      expect(readSpots(JSON.parse(JSON.stringify(after)))).toEqual(after);                                  // the new file reads it
    });
  }

  it("a spot from before visits (simulator): one visit, its id the spot's, its rating and its words kept", () => {
    const [n] = convertSpots(old("sim-rated.spots"));
    expect(n!.visits.map((v) => [v.id, v.rating, v.notes])).toEqual([["play-spot", 4, ""]]);
    expect(n!.about).toBe("Fished the tail-out below the bridge from 7 to 10. Three rainbow on a small pheasant tail, "
      + "one bull trout on a streamer. Water a little tea-coloured, still dropping.");
    const [p] = convertSpots(old("sim-photos.spots"));
    expect(p!.visits[0]!.photos).toEqual(["photos/l6-a.jpg", "photos/l6-b.jpg", "photos/l6-c.jpg"]);
  });

  it("three visits: oldest first (the backdated one first), the first visit's notes the spot's, the others their own", () => {
    const [n] = convertSpots(old("app-three.spots"));
    expect(n!.visits.map((v) => [v.id, v.rating, v.notes, v.photos])).toEqual([
      ["visit_back", 2, "Backdated: blown out.", ["photos/visit_back-1-b1.jpg"]],
      ["spot_three", 4, "", ["photos/spot_three-1-a1.jpg"]],
      ["visit_late", null, "Evening: one on a streamer.", []]]);
    expect([n!.about, n!.parking]).toEqual(["Park at the pull-out; wade only below 60.", { lat: 49.1005, lon: -121.9512 }]);
    expect([n!.visits[0]!.dayFlow?.state, n!.visits[0]!.panelDay]).toEqual(["filled", { state: "day", date: "2026-10-20" }]);
  });

  it("a promoted first visit keeps the id its photos are filed under (`visitId`); its notes became the spot's", () => {
    const [n] = convertSpots(old("app-promoted.spots"));
    expect(n!.visits.map((v) => [v.id, v.notes, v.photos])).toEqual([
      ["visit_back", "", ["photos/visit_back-1-b1.jpg"]], ["visit_late", "Evening: one on a streamer.", []]]);
    expect(n!.about).toBe("Backdated: blown out.");
    expect(n).not.toHaveProperty("visitId");
  });

  it("section handles are dropped (the trace keeps its count); the warning goes on every visit; a regulation carries", () => {
    const later = { ...(old("app-three.spots")[0]!.visits as Raw[])[1]!, section: 9, trace: { station: "08MH001", path: [1, 2] } };
    const [n] = convertSpots([{ ...OLD_HANDLES, visits: [later] }]);
    accountedFor({ ...OLD_HANDLES, visits: [later] }, n!);
    const text = JSON.stringify(n);
    expect(text).not.toMatch(/"section"|"path"|"route"/);
    expect(n!.visits.map((v) => (v.trace as unknown as Raw).reaches)).toEqual([4, 2]);
    expect(n!.visits.map((v) => v.smallWater)).toEqual(["Tamihi Creek is small next to its gauge.", "Tamihi Creek is small next to its gauge."]);
    expect(n!.visits.find((v) => v.id === "spot_one")!.regulation).toEqual(OLD_HANDLES.regulation);
    expect(n!.visits.find((v) => v.id === "visit_late")).not.toHaveProperty("regulation");
  });

  it("photos stored as null (S1 read it as none) are none; nothing else is guessed", () => {
    const [n] = convertSpots([{ ...old("app-one.spots")[0]!, photos: null }]);
    expect(n!.visits[0]!.photos).toEqual([]);
  });
});

describe("the conversion refuses what it cannot carry, by name (nothing quietly cut short)", () => {
  const one = () => old("app-one.spots")[0]!;
  const later = () => (old("app-three.spots")[0]!.visits as Raw[])[1]!;
  it.each([
    ["a key no app wrote", [{ ...one(), mood: "great" }], 'spot spot_one holds "mood", unknown to this app'],
    ["a later visit's unknown key", [{ ...one(), visits: [{ ...later(), clarity: 3 }] }], `spot spot_one's visit 1 holds "clarity", unknown to this app`],
    ["a visit that is not one", [{ ...one(), visits: [3] }], "spot spot_one's visit 1 is not a visit"],
    ["visits not a list", [{ ...one(), visits: "nope" }], "spot spot_one's visits are not a list"],
    ["two visits with one id", [{ ...one(), visits: [{ ...later(), id: "spot_one" }] }], "spot spot_one has two visits with one id"],
    ["notes that are not text", [{ ...one(), notes: 7 }], "spot spot_one's notes are not text"],
    ["photos that are not a list", [{ ...one(), photos: "photos/x.jpg" }], "spot spot_one's photos are not a list"],
    ["a spot with no day", [{ ...one(), visitedAt: "today" }], "entry 1 has no id or day"],
    ["not a list", { spots: [] }, "the file is not a list"],
  ])("%s", (_what, input, said) => {
    expect(() => convertSpots(input)).toThrow(`The saved spots could not be converted: ${said}.`);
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
const NEW = "spots-v2.spots", OLD = "spots.spots";
const open = (fs: SpotsFs, removed: string[] = []) =>
  openSpotsWith(fs, NEW, () => 99, { remove: async (r) => { removed.push(r); } }, OLD);

describe("the store converts an older app's file once (T1317)", () => {
  it("an old backup restored onto a phone (old file, no new one) converts on its first load; the old is untouched", async () => {
    const three = file("app-three.spots"), one = file("app-one.spots");
    const fs = memFs({ [OLD]: three, [`${OLD}.bak`]: one });
    const removed: string[] = [];
    const store = open(fs, removed);
    expect(await store.list()).toEqual(convertSpots(JSON.parse(three)));
    expect(JSON.parse(fs.files.get(NEW)!)).toEqual(convertSpots(JSON.parse(three)));
    expect([fs.files.get(OLD), fs.files.get(`${OLD}.bak`)]).toEqual([three, one]);
    // a save after it: the new file only; no photo deleted by the conversion or the save of the same visits
    await store.put({ ...(await store.get("spot_three"))!, title: "Renamed" });
    expect(removed).toEqual([]);
    expect([fs.files.get(OLD), fs.files.get(`${OLD}.bak`)]).toEqual([three, one]);
    expect((await open(fs).get("spot_three"))!.title).toBe("Renamed");
  });

  it("once the new file exists only it is read: an old file beside it is never converted again", async () => {
    const fs = memFs({ [OLD]: file("app-three.spots"), [NEW]: JSON.stringify(convertSpots(old("app-one.spots"))) });
    expect((await open(fs).list()).map((s) => s.id)).toEqual(["spot_one"]);
    for (const n of [`${NEW}.writing`, `${NEW}.bak`]) {
      const only = memFs({ [OLD]: file("app-three.spots"), [n]: JSON.stringify(convertSpots(old("app-one.spots"))) });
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
    ["does not parse", "[{\"id\":\"s1\",\"visitedAt\":"],
    ["holds what cannot be carried", JSON.stringify([{ ...old("app-one.spots")[0]!, mood: "great" }])],
  ])("an old file that %s: kept as it is, a copy aside once, and said on EVERY load, so no save can hide it", async (_w, bad) => {
    const fs = memFs({ [OLD]: bad });
    const store = open(fs);
    const err = await store.list().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SpotsCorrupt);
    const kept = (err as SpotsCorrupt).keptAt;
    expect(kept).toMatch(/^spots\.spots\.corrupt-[0-9a-f]{8}$/);
    expect([fs.files.get(OLD), fs.files.get(kept)]).toEqual([bad, bad]);
    await expect(store.list()).rejects.toThrow(SpotsCorrupt);
    await expect(store.put(convertSpots(old("app-one.spots"))[0]!)).rejects.toThrow(SpotsCorrupt);
    expect([...fs.files.keys()].sort()).toEqual([OLD, kept].sort());             // no new file, one copy
  });

  it("a new file that cannot be read is kept aside and said; the next load converts the old file again (nothing lost)", async () => {
    const fs = memFs({ [OLD]: file("app-one.spots"), [NEW]: "[{\"id\":" });
    await expect(open(fs).list()).rejects.toThrow("kept as spots-v2.spots.corrupt-99");
    expect((await open(fs).list()).map((s) => s.id)).toEqual(["spot_one"]);
    expect(fs.files.get(`${NEW}.corrupt-99`)).toBe("[{\"id\":");
  });

  it("every new field round-trips through the new file", async () => {
    const [s] = convertSpots([OLD_HANDLES]);
    const full: Spot = { ...s!, about: "Park at the gate.", folder: "folder_a", parking: { lat: 49.1, lon: -121.9 },
                         visits: s!.visits.map((v) => ({ ...v, rating: 3, clarity: 5 })) };
    const fs = memFs();
    await open(fs).put(full);
    expect(await open(fs).get(full.id)).toEqual(full);
  });
});
