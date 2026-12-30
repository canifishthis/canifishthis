import { describe, expect, it } from "vitest";
import { CORRIDOR_SAVE_WORDS, PACK_LIMIT, CORRIDOR_PICTURE_ZOOM, corridorPictureTiles, riverPoint, corridorEstimate, corridorFromRecord, corridorHeldBytes, corridorOf, corridorPacks,
         corridorPartWords, corridorPiece, corridorRecord, corridorRegions, corridorSaveVM, corridorSavedVM, corridorScope, corridorIsHere, corridorPieceSlowly, corridorReplaces, corridorCover, corridorUnread, linesKm, wholeStart, wholeKm,
         type CorridorSaveInput } from "./corridorSave";
import { corridorShape, corridorStore, type Corridor, type LonLat } from "./corridors";

// a made-up straight river, 0.2° of longitude at 49° N (about 14.6 km), widened as a save widens it
const line: LonLat[] = [[-123.3, 49.1], [-123.1, 49.1]];
const river = (over: Partial<Corridor> = {}): Corridor => ({
  id: "a", item: "item-a", name: "River A", detail: "standard", noun: "river", part: "whole", km: 15, state: "kept",
  bytes: null, of: null, progress: null, ...corridorShape([line])!, ...over });

describe("(T1411 PR 2) a corridor's part and length", () => {
  it("measures its lines", () => {
    expect(linesKm([line]).toFixed(1)).toBe("14.6");
    expect([wholeKm(0.2), wholeKm(14.6), wholeKm(45.4)]).toEqual([1, 15, 45]);
  });

  it("says the part whole", () => {
    expect([corridorPartWords({ noun: "river", part: "whole", km: 45 }), corridorPartWords({ noun: "river", part: "lowest", km: 12 }),
            corridorPartWords({ noun: "creek", part: "highest", km: 3 }), corridorPartWords({ noun: "river", part: "middle", km: 7 }),
            corridorPartWords({ noun: "lake", part: "middle", km: null }), corridorPartWords({ noun: "lake", part: "whole", km: null })])
      .toEqual(["whole river", "lowest 12 km", "highest 3 km", "7 km part", "part of the lake", "whole lake"]);
  });
});

describe("(T1411 PR 2) the corridor a Download starts", () => {
  it("a corridor from its piece: the river's length, a lake's none, its size every pack it touches", () => {
    const p = corridorPiece([line])!;
    const c = corridorOf(p, { id: "x", item: "i", name: "River A", kind: "stream", part: "lowest", detail: "standard" });
    expect([c.noun, c.km, c.state, c.bytes, c.progress, c.of, c.shape === p.shape]).toEqual(
      ["river", 15, "downloading", 0, 0, 2 * Z11, true]);
    expect(corridorOf(p, { id: "y", item: "j", name: "Lake B", kind: "lake", part: "whole", detail: "closeup" }))
      .toMatchObject({ noun: "lake", km: null, of: 2 * Z11 + 3 * Z12 });
    expect(corridorPiece([])).toBeNull();
  });

  it("(pick A) the length is the one the reader was shown for the stretch, not its lines' with the side channels", () => {
    const p = corridorPiece([line])!;
    expect(corridorOf(p, { id: "x", item: "i", name: "River A", kind: "stream", part: "middle", detail: "standard", km: 6.4 }).km)
      .toBe(6);
  });
});

/** The measured packs (the Mamquam River on the test phone): a z11 pack (z11-13) and a z12 pack (z14-15), bytes. */
const Z11 = Math.round(22_573_474 / 4), Z12 = Math.round(129_601_696 / 7);

describe("(T1411 PR 2) tile packs and the size", () => {
  it("a corridor fetches every pack its outline touches: z11 for Standard, z11 and z12 for Close-up", () => {
    const std = [...corridorPacks(river())].sort(), close = [...corridorPacks(river({ detail: "closeup" }))].sort();
    expect(std).toEqual(["11/322/702", "11/323/702"]);
    expect(close.filter((p) => p.startsWith("12/"))).toEqual(["12/645/1404", "12/646/1404", "12/647/1404"]);
    expect(close.filter((p) => p.startsWith("11/"))).toEqual(std);
  });

  it("the size is the new packs times each band's measured pack; packs another corridor holds are not counted", () => {
    expect(corridorEstimate(river(), [])).toEqual({ packs: 2, bytes: 2 * Z11, full: false });
    expect(corridorEstimate(river({ detail: "closeup" }), [river()])).toEqual({ packs: 3, bytes: 3 * Z12, full: false });
    expect(corridorEstimate(river(), [river({ detail: "closeup" })]).packs).toBe(0);
    // a failed one holds only what came: its packs are fetched again
    expect(corridorEstimate(river(), [river({ state: "failed" })]).packs).toBe(2);
  });

  it("storage used counts a pack two areas share once: Standard then Close-up of one river, one river saved twice", () => {
    const std = river({ bytes: 2 * Z11 }), close = river({ id: "b", detail: "closeup", bytes: 2 * Z11 + 3 * Z12 });
    expect(corridorHeldBytes([std])).toBe(2 * Z11);
    // the Close-up adds what its window said it would: its z12 packs alone
    expect(corridorHeldBytes([std, close])).toBe(2 * Z11 + 3 * Z12);
    expect(corridorHeldBytes([close, std])).toBe(2 * Z11 + 3 * Z12);
    expect(corridorHeldBytes([std, river({ id: "c", bytes: 2 * Z11 })])).toBe(2 * Z11);
    // a download still coming adds only its share past what is done; an unread area counts whole
    expect(corridorHeldBytes([std, river({ id: "d", detail: "closeup", state: "downloading", bytes: 1_000_000 })]))
      .toBe(2 * Z11 + Math.round(1_000_000 * (3 * Z12) / (2 * Z11 + 3 * Z12)));
    expect(corridorHeldBytes([std, corridorUnread("x", 5_000)])).toBe(2 * Z11 + 5_000);
  });

  it("past the engine's limit it is refused before a download", () => {
    // tiny corridors, each at the middle of its own z11 tile far from River A: one pack each
    const lon = (x: number) => ((x + 0.5) / 2048) * 360 - 180;
    const lat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / 2048))) * 180) / Math.PI;
    const held = (n: number) => Array.from({ length: n }, (_, i) => {
      const x = 200 + (i % 50), y = 600 + Math.floor(i / 50);
      return river({ id: `m${i}`, ...corridorShape([[[lon(x), lat(y)], [lon(x) + 0.001, lat(y)]]])! });
    });
    expect(new Set(held(PACK_LIMIT - 2).flatMap((c) => [...corridorPacks(c)])).size).toBe(PACK_LIMIT - 2);
    expect(corridorEstimate(river(), held(PACK_LIMIT - 2)).full).toBe(false);   // 748 + 2 = 750: the limit itself
    expect(corridorEstimate(river(), held(PACK_LIMIT - 1)).full).toBe(true);
  });
});

describe("(T1411, owner 2026-12-06) the window's live pictures", () => {
  it("look at a point ON the river: the middle vertex of its longest line", () => {
    const long: [number, number][] = [[-123, 49], [-123.01, 49.01], [-123.02, 49.02], [-123.03, 49.03], [-123.04, 49.04]];
    expect(riverPoint([[[-122, 49], [-122.001, 49]], long])).toEqual([-123.02, 49.02]);
    expect(riverPoint([])).toBeNull();
    expect(corridorPiece([long])!.at).toEqual([-123.02, 49.02]);
  });

  it("(pick A, side by side) both at camera zoom 14, each from only the tiles its detail saves", () => {
    expect([CORRIDOR_PICTURE_ZOOM, corridorPictureTiles("standard"), corridorPictureTiles("closeup")]).toEqual([16, 13, 15]);
  });

  it("the picture that did not load says so, in plain words", () => {
    expect(CORRIDOR_SAVE_WORDS.pictureFailed).toBe("The picture did not load. Check your internet.");
  });
});

const input = (over: Partial<CorridorSaveInput> = {}): CorridorSaveInput => ({
  name: "Cowichan River", noun: "river", lake: false, stretch: { at: [0, 45.4], total: 45.4, fromMouth: true }, replacing: false, detail: "standard",
  estimate: { standard: { packs: 4, bytes: 3_400_000, full: false }, closeup: { packs: 11, bytes: 26_000_000, full: false } },
  ...over });

describe("(T1411, pick A) the save window under the map", () => {
  it("opens on the whole river, every word whole", () => {
    expect(corridorSaveVM(input())).toEqual({
      open: "Save satellite for offline", head: "Save satellite for offline · Cowichan River", cancel: "Cancel",
      range: "Whole river: 0 km to 45 km", length: "45 km of 45 km",
      hint: "Slide the two ends to save less. You can also drag the rings on the map.",
      rings: ["Start of the part", "End of the part"], ringValues: ["0 km from the mouth", "45 km from the mouth"],
      replaces: null, detailHead: "Detail", pick: "The same spot, zoomed in. Tap one.",
      details: [{ k: "standard", t: "Standard", size: "about 3.4 MB", label: "Standard, about 3.4 MB. Bends, roads and trails" },
                { k: "closeup", t: "Close-up", size: "about 26.0 MB", label: "Close-up, about 26.0 MB. Gravel bars and fast water" }],
      size: { line: "About 3.4 MB on this device", sub: "Parts you already saved are not downloaded again." },
      pictureWait: "Finding the river on the map…",
      note: "Saved satellite works with no internet. Remove it any time in More, Offline maps.",
      download: { label: "Download", enabled: true },
      held: null,
    });
  });

  it("a stretch: from x km to y km, n km of N km, the rings named", () => {
    const v = corridorSaveVM(input({ stretch: { at: [8, 21], total: 39.3, fromMouth: true }, detail: "closeup" }));
    expect([v.range, v.length, v.rings, v.ringValues, v.size.line, v.download.enabled]).toEqual([
      "From 8 km to 21 km", "13 km of 39 km", ["Start of the part", "End of the part"],
      ["8 km from the mouth", "21 km from the mouth"], "About 26.0 MB on this device", true]);
    // the top end is the river's top
    expect(corridorSaveVM(input({ stretch: { at: [30, 39.3], total: 39.3, fromMouth: true } })).range).toBe("From 30 km to 39 km");
  });

  it("(review 3) no mouth placed: km 0 may be the top, so the rings never say \"from the mouth\"", () => {
    const v = corridorSaveVM(input({ stretch: { at: [8, 21], total: 39.3, fromMouth: false } }));
    expect([v.range, v.ringValues]).toEqual(["From 8 km to 21 km", ["8 km", "21 km"]]);
  });

  it("(owner 2026-12-06) opened from \"Choose another part\": it says what happens to the part saved", () => {
    expect(corridorSaveVM(input({ replacing: true })).replaces).toBe("When the new part is saved, the old part is removed.");
  });

  it("a short river says tenths", () => {
    const v = corridorSaveVM(input({ noun: "creek", stretch: { at: [0.5, 2.3], total: 3.84, fromMouth: true } }));
    expect([v.range, v.length]).toEqual(["From 0.5 km to 2.3 km", "1.8 km of 3.8 km"]);
  });

  it("before the river is read: no km words yet, the size being found", () => {
    const v = corridorSaveVM(input({ stretch: null, estimate: null }));
    expect([v.range, v.length, v.hint, v.rings, v.size.line, v.download.enabled])
      .toEqual([null, null, null, null, "Finding the size…", false]);
  });

  it("while sizing, already held, and past the limit", () => {
    const sizing = corridorSaveVM(input({ estimate: null }));
    expect([sizing.size, sizing.download.enabled, sizing.details[0]]).toEqual([
      { line: "Finding the size…", sub: null }, false,
      { k: "standard", t: "Standard", size: "", label: "Standard. Bends, roads and trails" }]);
    const nothing = { estimate: { standard: { packs: 0, bytes: 0, full: false }, closeup: { packs: 3, bytes: 1, full: false } } };
    // (T1958) every picture came with another water: this one is still to be saved, for satellite is drawn only where a saved water is
    const free = corridorSaveVM(input(nothing));
    expect([free.size, free.held, free.download.enabled]).toEqual([{ line: "0 MB, uses pictures you already have", sub: null }, "0 MB, uses pictures you already have", true]);
    const held = corridorSaveVM(input({ ...nothing, covered: true }));
    // nothing to fetch: Download is greyed (the button's own disabled look, no new one)
    expect([held.size, held.held, held.download.enabled]).toEqual([{ line: "It is already on this device.", sub: null }, "It is already on this device.", false]);
    const full = corridorSaveVM(input({ estimate: { standard: { packs: 4, bytes: 1, full: true }, closeup: { packs: 9, bytes: 1, full: true } } }));
    expect(full.download.enabled).toBe(false);   // by how much is `corridorFit`'s to say
  });

  it("a water whose lines could not be read says so, and cannot be saved", () => {
    const v = corridorSaveVM(input({ estimate: "unread" }));
    expect([v.size, v.download.enabled]).toEqual([
      { line: "The app could not read this water from the map. This is an error in the app.", sub: null }, false]);
  });

  it("a lake: Whole lake, no rings, no length", () => {
    const v = corridorSaveVM(input({ noun: "lake", lake: true, stretch: null }));
    expect([v.range, v.length, v.hint, v.rings]).toEqual(["Whole lake", null, null, null]);
  });
});

describe("(T1411 PR 2) the record kept with the engine's region", () => {
  it("round-trips, its state and size the engine's", () => {
    const c = river({ of: 8_500_000 });
    const back = corridorFromRecord("a", JSON.parse(JSON.stringify(corridorRecord(c))), { state: "downloading", bytes: 10, progress: 0.5 });
    expect(back).toEqual({ ...JSON.parse(JSON.stringify(c)), stretch: null, replaces: null, area: null, state: "downloading", bytes: 10, progress: 0.5 });
    // (owner 2026-12-06) the stretch saved and the part it replaces are kept with it
    const part = river({ stretch: { from: 10, to: 28, total: 38.2 }, replaces: "old", area: { key: "part:3.7", name: "Falls to lake" } });
    const now = { state: "kept" as const, bytes: 1, progress: 1 };
    expect(corridorFromRecord("a", JSON.parse(JSON.stringify(corridorRecord(part))), now))
      .toMatchObject({ stretch: { from: 10, to: 28, total: 38.2 }, replaces: "old", area: { key: "part:3.7", name: "Falls to lake" } });
    // a record written before them reads as none
    const { stretch: _s, replaces: _r, area: _a, ...before } = corridorRecord(c);
    expect(corridorFromRecord("a", before, now)).toMatchObject({ stretch: null, replaces: null, area: null });
  });

  it("(T1749) a lake saved by app 1.0.0, its middle a hole with an island's band in it, reads as one whole outline", () => {
    const circle = (r: number): LonLat[] => Array.from({ length: 73 }, (_, i) =>
      [-123 + (r / 0.656) * Math.cos((i * Math.PI) / 36), 49 + r * Math.sin((i * Math.PI) / 36)]);
    // as 1.0.0 made it: the shore and the island's shore, each widened, never filled
    const old = corridorShape([circle(0.05), circle(0.005)])!, now = { state: "kept" as const, bytes: 1, progress: 1 };
    const read = (c: Corridor) => corridorFromRecord("a", JSON.parse(JSON.stringify(corridorRecord(c))), now).shape;
    expect(old.shape.map((poly) => poly.length)).toEqual(expect.arrayContaining([2]));
    expect(old.shape.length).toBe(2);
    const shore = old.shape.find((poly) => poly.length === 2)!;
    expect(read(river({ noun: "lake", km: null, ...old }))).toEqual([[shore[0]]]);
    // the same outline a lake saved now gets
    expect(read(river({ noun: "lake", km: null, ...old }))).toEqual(corridorShape([circle(0.05), circle(0.005)], { filled: true })!.shape);
    // two arms apart both stay, and a river that turns round land keeps the land out
    const apart = corridorShape([circle(0.05), circle(0.05).map(([x, y]) => [x + 0.5, y] as const)])!;
    expect(read(river({ noun: "lake", km: null, ...apart }))).toEqual(apart.shape.map((poly) => [poly[0]]));
    expect(read(river(old))).toEqual(old.shape);
  });

  it("refuses a record it cannot read, by name", () => {
    const rec = corridorRecord(river());
    const now = { state: "kept" as const, bytes: null, progress: null };
    expect(() => corridorFromRecord("x", null, now)).toThrow("corridor x: its record is missing");
    expect(() => corridorFromRecord("x", { ...rec, v: 2 }, now)).toThrow("corridor x: its record is version 2, not 1");
    expect(() => corridorFromRecord("x", { ...rec, detail: "huge" }, now)).toThrow("corridor x: its record has detail huge");
    expect(() => corridorFromRecord("x", { ...rec, part: "top" }, now)).toThrow("corridor x: its record has part top");
    expect(() => corridorFromRecord("x", { ...rec, shape: [] }, now)).toThrow("corridor x: its record has no outline");
    expect(() => corridorFromRecord("x", { ...rec, km: undefined }, now)).toThrow("corridor x: its record has km undefined");
    expect(() => corridorFromRecord("x", { ...rec, stretch: { from: 1 } }, now)).toThrow('corridor x: its record has stretch {"from":1}');
    expect(() => corridorFromRecord("x", { ...rec, replaces: 3 }, now)).toThrow("corridor x: its record replaces 3");
    expect(() => corridorFromRecord("x", { ...rec, area: { key: 1 } }, now)).toThrow('corridor x: its record has area {"key":1}');
  });
});

describe("(T1411, owner 2026-12-06) the Map tab's card once a part is saved", () => {
  it("none saved: none", () => {
    expect(corridorSavedVM([river({ item: "other" }), river({ state: "failed" })], river().item)).toBeNull();
  });
  it("a part saved: its km, and the button that opens the rings on it", () => {
    const c = river({ id: "p", part: "middle", km: 18, detail: "closeup", stretch: { from: 10, to: 28, total: 38.2 } });
    expect(corridorSavedVM([c], c.item)).toEqual({ line: "Satellite saved: From 10 km to 28 km", again: "Choose another part",
                                                   id: "p", detail: "closeup", start: { from: 10, to: 28, total: 38.2 } });
  });
  it("the newest is said: a new part still downloading over the one it replaces; a whole river; one saved before the km were kept", () => {
    const old = river({ id: "o", part: "whole" });
    const next = river({ id: "n", part: "lowest", km: 6, state: "downloading", stretch: { from: 0, to: 6, total: 38.2 }, replaces: "o" });
    expect(corridorSavedVM([old, next], old.item)!.line).toBe("Satellite still downloading: From 0 km to 6 km");
    expect(corridorSavedVM([old], old.item)!.line).toBe("Satellite saved: whole river");
    expect(corridorSavedVM([river({ part: "lowest", km: 12 })], old.item)!.line).toBe("Satellite saved: lowest 12 km");
  });
  it("a lake: what is saved, no part to choose", () => {
    const v = corridorSavedVM([river({ noun: "lake", km: null })], river().item);
    expect([v!.line, v!.again]).toEqual(["Satellite saved: whole lake", null]);
  });
});

describe("(T1411 PR 2) the Offline maps rows", () => {
  it("each corridor as an area of satellite, in the order saved", () => {
    expect(corridorRegions([river({ km: 45, bytes: 3_400_000 }),
                            river({ id: "b", name: "Mamquam River", detail: "closeup", part: "lowest", km: 12, state: "downloading",
                                    bytes: 3_600_000, of: 8_000_000, progress: 0.45 }),
                            river({ id: "c", name: "Lake C", noun: "lake", km: null })])).toEqual([
      { id: "a", name: "River A · whole river", bytes: 3_400_000, state: "kept", note: "Standard detail · 45 km", progress: null, of: null },
      { id: "b", name: "Mamquam River · lowest 12 km", bytes: 3_600_000, state: "downloading", note: "Close-up detail · 12 km",
        progress: 0.45, of: 8_000_000 },
      { id: "c", name: "Lake C · whole lake", bytes: null, state: "kept", note: "Standard detail", progress: null, of: null }]);
  });

  it("(W46) a region whose record does not read: a failed row, named plainly, to remove; it draws nothing", () => {
    const u = corridorUnread("x", 1_200_000);
    expect(corridorRegions([u])).toEqual([{ id: "x", name: "Unknown satellite area", bytes: 1_200_000, state: "failed" }]);
    expect(CORRIDOR_SAVE_WORDS.unreadArea).toBe("Unknown satellite area");
    expect(corridorStore([u]).get().plain).toEqual(corridorStore([]).get().plain);
  });

  it("a progress tick keeps the store's order and its plain ground", () => {
    const far = river({ id: "b", ...corridorShape([[[-120, 50], [-119.9, 50]]])! });
    const a = river({ state: "downloading" });
    const s = corridorStore([a, far], () => { throw new Error("no report"); });
    const plain = s.get().plain;
    s.put({ ...a, bytes: 5, progress: 0.1 });
    expect([s.get().corridors.map((c) => c.id), s.get().plain === plain]).toEqual([["a", "b"], true]);
  });
});

/** (T1531, T2158) THE PART OPEN ON THE MAP TAB, by which what is saved is told; the window itself works on the whole water. */
describe("(T1531) the open part, and where the ends open", () => {
  const box: [number, number, number, number] = [-125, 48, -118, 54];
  const partBox: [number, number, number, number] = [-122.1, 50.6, -121.9, 50.8];
  it("is the whole water for a water of one part, and the open part for a water of several", () => {
    expect(corridorScope({ sections: [1, 2], box, partSids: [[1, 2]], selected: [1, 2], partBox }))
      .toEqual({ key: "whole", sections: [1, 2], box, part: false });
    expect(corridorScope({ sections: [7, 3, 1, 2, 9], box, partSids: [[1, 2], [7, 3], [9]], selected: [7, 3], partBox }))
      .toEqual({ key: "part:3.7", sections: [3, 7], box: partBox, part: true });
    // no box for the part: the whole water (never a frame of nothing)
    expect(corridorScope({ sections: [1, 2, 3], box, partSids: [[1], [2, 3]], selected: [2, 3], partBox: null }).key).toBe("whole");
  });

  it("(T2158) a saved stretch opens the ends on it where its km run along the whole water, never one cut from a part alone", () => {
    const whole = { from: 2, to: 9, total: 20 };
    expect([wholeStart(whole), wholeStart({ ...whole, of: "whole" }), wholeStart({ ...whole, of: "part:3.7" }), wholeStart(null)]).toEqual([whole, { ...whole, of: "whole" }, null, null]);
  });

  it("each picture's place before it is drawn", () => {
    const wait = (estimate: CorridorSaveInput["estimate"]) => corridorSaveVM(input({ stretch: null, estimate })).pictureWait;
    expect([wait(null), wait("unread")]).toEqual(["Finding the river on the map…", "The app could not read this water from the map. This is an error in the app."]);
  });

  it("a record keeps the stretch's scope, and one written before it reads as the whole water", () => {
    const c = river({ stretch: { from: 1, to: 5, total: 15, of: "part:3.7" } });
    const now = { state: "kept" as const, bytes: 1, progress: 1 };
    expect(corridorFromRecord("a", corridorRecord(c), now).stretch).toEqual({ from: 1, to: 5, total: 15, of: "part:3.7" });
    expect(corridorFromRecord("a", corridorRecord(river({ stretch: { from: 1, to: 5, total: 15 } })), now).stretch?.of).toBeUndefined();
    expect(() => corridorFromRecord("a", { ...corridorRecord(c), stretch: { from: 1, to: 5, total: 15, of: 7 } }, now)).toThrow(/has stretch/);
  });
});

describe("(T2158) the whole of a long river", () => {
  // two parts end to end, 30 km each way, with a bend between
  const a: LonLat[] = Array.from({ length: 31 }, (_, k) => [-123 + k * 0.0137, 49 + (k % 3) * 0.004]);
  const b: LonLat[] = Array.from({ length: 31 }, (_, k) => [a[30]![0] + (k % 2) * 0.002, a[30]![1] + k * 0.009]);

  it("its outline worked out with pauses is the one made in one go; it stops when it is no longer wanted", async () => {
    let steps = 0;
    expect(await corridorPieceSlowly([a, b], {}, async () => { steps++; return true; })).toEqual(corridorPiece([a, b]));
    expect(steps).toBeGreaterThan(0);
    expect(await corridorPieceSlowly([a, b], {}, async () => false)).toBeNull();
  });

  it("its packs are the tiles its outline touches or holds, a wide lake's middle too", async () => {
    const lake = corridorPiece([[[-123, 49], [-122, 49], [-122, 49.7], [-123, 49.7], [-123, 49]]], { lake: true })!;
    for (const p of [corridorPiece([a, b])!, lake])
      for (const [detail, zooms] of [["standard", [11]], ["closeup", [11, 12]]] as const)
        expect(corridorPacks({ ...p, detail }).size).toBe(zooms.reduce((n, z) => n + corridorCover(p, z), 0));
  });

  // a straight river east along 49° N, `from` to `to` km from its mouth
  const run = (from: number, to: number): LonLat[] => Array.from({ length: Math.round((to - from) * 2) + 1 }, (_, k) => [-123 + ((from + k / 2) * 0.01) / 0.7303, 49]);
  const cutOf = (from: number, to: number, over: Partial<Corridor> = {}) => river({ ...corridorShape([run(from, to)])!, part: "middle", km: to - from, stretch: { from, to, total: 60 }, ...over });
  const next = (from: number, to: number, detail: "standard" | "closeup" = "standard") => ({ detail, at: [from, to] as const, total: 60, stem: [run(from, to)] });

  it("a new save takes the old one's place only where the two have river in common, and never a Close-up for a Standard", () => {
    const old = cutOf(10, 20), part = cutOf(10, 20, { stretch: { from: 0, to: 10, total: 10, of: "part:2" } });   // `part`: saved by an older app, its km the part's own
    const does = (c: Corridor) => [[14, 30], [0, 60], [12, 14], [20, 30], [19, 40], [0, 10], [40, 50]].map(([f, t]) => corridorReplaces(c, next(f!, t!)));
    expect([does(old), does(part)]).toEqual([[true, true, true, false, false, false, false], [true, true, false, false, false, false, false]]);
    // (review 3) the whole river, over a part whose km are mostly side channels
    expect([corridorReplaces({ ...part, km: 40 }, next(0, 60)), corridorReplaces({ ...part, km: 40 }, next(1, 60))]).toEqual([true, false]);
    // (review 2) one short km beside an old part, whose outline reaches into it
    expect([corridorReplaces(part, next(19.4, 20.2)), corridorReplaces(part, next(9.6, 10.4))]).toEqual([false, false]);
    expect([corridorReplaces({ ...old, detail: "closeup" }, next(0, 60)), corridorReplaces({ ...old, detail: "closeup" }, next(0, 60, "closeup"))]).toEqual([false, true]);
    expect(corridorReplaces(river({ part: "whole", stretch: null }), next(5, 9))).toBe(true);
  });

  it("a stretch of the whole river is told of the parts it was saved with, never of another whose box it lies in", () => {
    const part = (n: number, from: number, to: number, name = `Part ${n}`) => ({ key: `part:${n}`, part: true, name,
                                                                                box: [run(from, to)[0]![0], 48.99, run(from, to).at(-1)![0], 49.01] as [number, number, number, number] });
    // part 3 bends back past part 1: its box holds the stretch too
    const here = [part(1, 0, 20), part(2, 20, 40), part(3, 0, 60)];
    const c = cutOf(5, 20, { parts: [{ key: "part:1", name: "Part 1" }] });
    expect(here.map((p) => corridorIsHere(c, p))).toEqual([true, false, false]);
    // a later release numbers the parts anew: the name tells; a part of the same name elsewhere is another
    expect([corridorIsHere(c, { ...here[0]!, key: "part:9" }), corridorIsHere(c, { ...here[1]!, key: "part:1" }), corridorIsHere(c, part(5, 40, 60, "Part 1"))]).toEqual([true, false, false]);
    expect(here.map((p) => corridorIsHere(cutOf(0, 60, { stretch: null, part: "whole" }), p))).toEqual([true, true, true]);
    // kept on the device with it
    const now = { state: "kept" as const, bytes: 1, progress: 1 };
    expect(corridorFromRecord("a", corridorRecord(c), now).parts).toEqual(c.parts);
    expect(() => corridorFromRecord("a", { ...corridorRecord(c), parts: [{ key: 1 }] }, now)).toThrow(/has parts/);
  });

  it("a big size is said in GB", () => {
    const big = { packs: 368, bytes: 5_282_000_000, full: false };
    expect(corridorSaveVM(input({ estimate: { standard: big, closeup: big } })).details[1]!.size).toBe("about 5.3 GB");
  });
});
