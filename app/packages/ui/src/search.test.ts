import { describe, expect, it } from "vitest";
import { buildSearchIndex, queryIndex } from "@app/core";
import type { ItemId, PlaceId, SectionId } from "@app/data";
import type { NameHit, PlaceHit, WaterSource } from "@app/data";
import {
  NO_PICK, focusFor, isSelected, resultGroups, searchSheet, searchStep, subjectOf, targetKey,
  type Located, type SearchPick, type SearchTarget, type TownView,
} from "./search";
import type { CutHit } from "./hooks";
import { searchWaters } from "./hooks/water";

const sid = (n: number) => n as SectionId;
const chilliwack: Located = {
  item: "gnis:8634" as ItemId, name: "Chilliwack River",
  sections: [sid(1), sid(2), sid(3)],
  extent: { bbox: [-122, 49.05, -121.4, 49.12], basis: "exact" },
};
const smithers: TownView = {
  place: { place: "76" as PlaceId, name: "Smithers", kind: "town", lat: 54.779,
           lon: -127.176, pop: 5316 },
  near: [{ item: "gnis:1" as ItemId, name: "Bulkley River", kind: "stream", km: 1.48,
           signals: { mag: 16673, areaHa: null, pieces: 76, towns: 42, gauged: true, stocked: false,
                      listed: true } },
         { item: "gnis:2" as ItemId, name: "Lake Kathlyn", kind: "lake", km: 7.9,
           signals: { mag: null, areaHa: 240, pieces: 1, towns: 7, gauged: true, stocked: false,
                      listed: true } }],
  sections: [sid(10), sid(11), sid(12)],
};

describe("what the search map shows", () => {
  it("nothing chosen, nothing matched: the map stays put", () => {
    expect(focusFor({ town: null, best: null })).toBeNull();
  });

  it("a water: the WHOLE water lit, its box, and a refine", () => {
    const f = focusFor({ town: null, best: chilliwack })!;
    expect(f.key).toBe("item:gnis:8634");
    expect(f.highlight).toEqual([1, 2, 3]);
    expect(f.bbox).toEqual(chilliwack.extent!.bbox);
    expect(f.refine).toBe(true);
    expect(f.outline).toBeUndefined();   // (T1742) placed by evidence: no box of its own to read its line in
    expect(f.marker).toBeNull();
    expect(f.caption).toBe("Chilliwack River");
  });

  it("a water placed by its OUTLINE opens on exactly that box, named, with nothing to refine", () => {
    const kooryet: Located = { item: "wbk:328972518" as ItemId, name: "Kooryet Lake", sections: [sid(7)],
      extent: { bbox: [-130.043061, 53.333981, -129.902673, 53.361987], basis: "outline" } };
    expect(focusFor({ town: null, best: kooryet })).toEqual({
      key: "item:wbk:328972518", bbox: [-130.043061, 53.333981, -129.902673, 53.361987], highlight: [7],
      refine: false, outline: [-130.043061, 53.333981, -129.902673, 53.361987], marker: null, caption: "Kooryet Lake" });
  });

  it("a water the bundle cannot place is still lit, and says so", () => {
    const f = focusFor({ town: null, best: { ...chilliwack, extent: null } })!;
    expect(f.bbox).toBeNull();
    expect(f.highlight.length).toBe(3);
    expect(f.caption).toBe("Chilliwack River: the map cannot show this water yet");
  });

  it("a town wins over the water: every water near it lit, the town marked", () => {
    const f = focusFor({ town: smithers, best: chilliwack })!;
    expect(f.key).toBe("place:76");
    expect(f.highlight).toEqual([10, 11, 12]);
    expect(f.refine).toBe(false);
    expect(f.marker).toEqual({ lat: 54.779, lon: -127.176 });
    expect(f.caption).toBe("2 waters within 25 km of Smithers");
    // The box holds the farthest water listed.
    const [w, s, e, n] = f.bbox!;
    expect(n - s).toBeGreaterThan((2 * 7.9) / 111.32);
    expect(w < -127.176 && e > -127.176).toBe(true);
  });

  it("a town with nothing near it says that, rather than showing an empty map", () => {
    const f = focusFor({ town: { ...smithers, near: [], sections: [] }, best: null })!;
    expect(f.caption).toBe("No named water within 25 km of Smithers");
    expect(f.highlight).toEqual([]);
  });

  it("the key names the subject, so the same water never re-moves the camera", () => {
    const a = focusFor({ town: null, best: chilliwack })!;
    const b = focusFor({ town: null, best: { ...chilliwack, sections: [...chilliwack.sections] } })!;
    expect(a.key).toBe(b.key);
  });
});

describe("select, then go", () => {
  const water: SearchTarget = { kind: "water", item: "gnis:8634" as ItemId,
                                name: "Chilliwack River" };
  const other: SearchTarget = { kind: "water", item: "gnis:1" as ItemId, name: "Bulkley River" };
  const place: SearchTarget = { kind: "place", place: smithers.place };
  const sel = (t: SearchTarget) => searchStep(NO_PICK, { t: "select", target: t }).pick;

  it("the first tap on a water row selects it and never leaves", () => {
    const r = searchStep(NO_PICK, { t: "select", target: water });
    expect(r.leave).toBeNull();
    expect(r.pick.selected).toEqual(water);
    expect(r.pick.town).toBeNull();
    expect(isSelected(r.pick, water)).toBe(true);
  });

  it("(T48) the first tap on a place row SHOWS it: its list of water near it opens at once — no eye", () => {
    expect([searchStep(NO_PICK, { t: "select", target: place }), searchStep(sel(water), { t: "select", target: place })])
      .toEqual([{ pick: { selected: null, town: smithers.place }, leave: null },
                { pick: { selected: null, town: smithers.place }, leave: null }]);
  });

  it("tapping the selected row again keeps it selected and does not navigate", () => {
    const r = searchStep(sel(water), { t: "select", target: water });
    expect(r).toEqual({ pick: { selected: water, town: null }, leave: null });
  });

  it("tapping another row moves the selection", () => {
    const r = searchStep(sel(water), { t: "select", target: other });
    expect(isSelected(r.pick, other)).toBe(true);
    expect(isSelected(r.pick, water)).toBe(false);
    expect(r.leave).toBeNull();
  });

  it("only the selected row shows the go button", () => {
    const p = sel(water);
    expect([water, other, place].map((t) => isSelected(p, t))).toEqual([true, false, false]);
    expect([water, other, place].map((t) => isSelected(sel(place), t))).toEqual([false, false, false]);
    expect(isSelected(NO_PICK, water)).toBe(false);
  });

  it("go on the selected water leaves for that water", () => {
    const r = searchStep(sel(water), { t: "go", target: water });
    expect(r.leave).toBe("gnis:8634");
  });

  it("go on a row that is NOT selected only selects it — nothing opens by accident", () => {
    const r = searchStep(sel(water), { t: "go", target: other });
    expect(r.leave).toBeNull();
    expect(isSelected(r.pick, other)).toBe(true);
    expect(searchStep(NO_PICK, { t: "go", target: water }).leave).toBeNull();
  });

  it("go on a place (Enter on its row) stays, and opens what is near it", () => {
    const r = searchStep(NO_PICK, { t: "go", target: place });
    expect(r.leave).toBeNull();
    // The selection is dropped: the map now shows the town and its waters.
    expect(r.pick).toEqual({ selected: null, town: smithers.place });
  });

  it("inside a town's list, a tap selects the water and keeps the town", () => {
    const inTown: SearchPick = { selected: null, town: smithers.place };
    const r = searchStep(inTown, { t: "select", target: water });
    expect(r.leave).toBeNull();
    expect(r.pick.town).toBe(smithers.place);
    expect(r.pick.selected).toEqual(water);
  });

  it("typing and going back forget both", () => {
    const busy: SearchPick = { selected: water, town: smithers.place };
    expect(searchStep(busy, { t: "typed" })).toEqual({ pick: NO_PICK, leave: null });
    expect(searchStep(busy, { t: "back" })).toEqual({ pick: NO_PICK, leave: null });
  });

  it("a row's key is the key of the focus it produces, so the lit row is the shown one", () => {
    expect(targetKey(water)).toBe(focusFor({ town: null, best: chilliwack })!.key);
    expect(targetKey(place)).toBe(focusFor({ town: smithers, best: null })!.key);
  });
});

describe("what the pinned map is about", () => {
  const water: SearchTarget = { kind: "water", item: "gnis:1" as ItemId, name: "Bulkley River" };

  it("a tapped row is the subject", () => {
    expect(subjectOf({ selected: water, town: null })).toEqual({ item: "gnis:1", place: null, pin: null, cut: null });
    expect(subjectOf({ selected: { kind: "place", place: smithers.place }, town: null }))
      .toEqual({ item: null, place: smithers.place, pin: null, cut: null });
  });

  it("an open town is the subject until one of its waters is tapped, which keeps it pinned", () => {
    const inTown: SearchPick = { selected: null, town: smithers.place };
    expect(subjectOf(inTown)).toEqual({ item: null, place: smithers.place, pin: null, cut: null });
    expect(subjectOf({ ...inTown, selected: water }))
      .toEqual({ item: "gnis:1", place: null, pin: smithers.place, cut: null });
  });

  it("a water shown with its town pinned marks the town", () => {
    const f = focusFor({ town: null, best: chilliwack, pin: smithers.place })!;
    expect(f.key).toBe("item:gnis:8634");
    expect(f.marker).toEqual({ lat: 54.779, lon: -127.176 });
  });
});

describe("places are their own group", () => {
  const hit = (item: string, name: string): NameHit => ({
    item: item as ItemId, name, kind: "stream", matchedAs: null, pieces: 1, size: null,
    areaHa: null, near: null,
  } as NameHit);

  const towns = (...names: string[]) => names.map((name, i) => ({ ...smithers.place, place: `${70 + i}` as PlaceId, name }));
  /** each group as it reads: its heading, its names, and the line that lists every place */
  const read = (g: ReturnType<typeof resultGroups>) => g.map((x) =>
    x.kind === "places" ? [x.title, x.places.map((p) => p.name), x.more] : x.kind === "waters" ? [x.title, x.waters.map((w) => w.hit.name)] : [x.title]);
  /** what the index answers (`queryIndex`), as the rows get it */
  const found = (q: string, waters: NameHit[], places: PlaceHit[], aliases: { item: string; alias: string }[] = []) => {
    const a = queryIndex(buildSearchIndex({ waters: waters.map((w) => ({ regions: [], mus: [], ...w })) as never, places, aliases }), q);
    return { ...a, waters: a.waters as unknown as NameHit[], cuts: [] };
  };
  const FRASER = ["Fraser", "Fraser Lake", "Fraser Mills", "Fraser River Debris Trap", "Fraser Heights", "Fraserview"];

  it("(T2100, owner 2026-12-28 \"A: Best match\") the water of the very name typed, then the town of it, then the other waters", () => {
    const waters = [hit("a", "Fraser River"), hit("b", "Fraser Lake"), hit("c", "Fraser Creek")];
    const ask = (query: string, places: string[]) => read(resultGroups({ ...found(query, waters, towns(...places)), waters }));
    expect(ask("fraser", FRASER)).toEqual([["Place", ["Fraser"], "Show all 6 places"],
                                           ["3 named waters", ["Fraser River", "Fraser Lake", "Fraser Creek"]]]);
    expect(ask("Fraser  lake", FRASER.slice(0, 2))).toEqual([["3 named waters", ["Fraser Lake"]], ["Place", ["Fraser Lake"], null],
                                                      ["Other waters", ["Fraser River", "Fraser Creek"]]]);
    expect(ask("fraser river", ["Fraser River Debris Trap"])).toEqual([["3 named waters", ["Fraser River"]], ["Places", [], "Show 1 place"],
                                                                       ["Other waters", ["Fraser Lake", "Fraser Creek"]]]);
    // no place between them: one list, as before
    expect(ask("fraser river", [])).toEqual([["3 named waters", ["Fraser River", "Fraser Lake", "Fraser Creek"]]]);
    // the other name typed is its name too
    expect(read(resultGroups(found("vedder river", [hit("a", "Vedder River Slough"), hit("b", "Chilliwack River")], towns("Vedder River"),
                                   [{ item: "b", alias: "Vedder River" }])))[0]).toEqual(["2 named waters", ["Chilliwack River"]]);
  });

  it("(T2100) two places at most, of one name too; the line's press lists every one", () => {
    const places = towns("Fraser", "Fraser", "Fraser", "Fraser Mills");
    const r = { waters: [hit("a", "Fraser River")], places, named: true, exact: new Set(places.slice(0, 3).map((p) => p.place)) };
    expect(read(resultGroups(r))[0]).toEqual(["Places", ["Fraser", "Fraser"], "Show all 4 places"]);
    expect(read(resultGroups(r, true))[0]).toEqual(["Places", ["Fraser", "Fraser", "Fraser", "Fraser Mills"], null]);
    const all = searchStep(NO_PICK, { t: "places" }).pick;
    const town = searchStep(all, { t: "select", target: { kind: "place", place: smithers.place } }).pick;
    // kept into a town and back, forgotten with the text
    expect([all.allPlaces, town.allPlaces, searchStep(town, { t: "back" }).pick, searchStep(all, { t: "typed" }).pick])
      .toEqual([true, true, { ...NO_PICK, allPlaces: true }, NO_PICK]);
  });

  it("(T2100) no water found as typed: the first two places are listed, whatever their name", () => {
    expect(read(resultGroups(found("fras", [], towns(...FRASER))))).toEqual([["Places", ["Fraser", "Fraserview"], "Show all 6 places"]]);
    expect(read(resultGroups(found("fraser m", [hit("a", "Frazer Mill Creek")], towns("Fraser Mills")))))
      .toEqual([["Place", ["Fraser Mills"], null], ["1 named water, some with similar spelling", ["Frazer Mill Creek"]]]);
  });

  // MUTATION: count the waters near a town as found by name -> "near hope" and "prince geor" show no town, only "Show 1 place"
  it("(T2100) a town asked for stands on top, whole or half typed, over the waters listed only for being near it", () => {
    const by = (item: string, name: string, town: string) => ({ ...hit(item, name), near: { name: town, kind: "town", lat: 49.4, lon: -121.4, km: 3 } });
    const near = [by("a", "Silver Lake", "Hope"), by("b", "Shane Lake", "Prince George"), by("c", "Lake of the Woods", "Hope")];
    const top = (q: string) => read(resultGroups(found(q, near, towns("Hope", "Hope Mountain", "Hopetown", "Prince George"))))[0];
    expect([top("near hope"), top("near Hop"), top("prince geor")]).toEqual([
      ["Places", ["Hope", "Hopetown"], "Show all 3 places"], ["Places", ["Hope", "Hopetown"], "Show all 3 places"],
      ["Place", ["Prince George"], null]]);
  });

  // MUTATION: compare the text by `searchKey` -> "Fort St. John", "Nelson" and "Cultus Lake" are not the name typed
  it("(T2100) the very name is the index's to say: no full stop, \"bc\" after it, \"lk\" and \"r\" for lake and river", () => {
    const waters = [hit("a", "Fort St. John Creek"), hit("b", "Nelson Creek"), hit("c", "Cultus Lake"), hit("d", "Fraser River")];
    const ask = (q: string, place: string) => read(resultGroups(found(q, waters, towns(place))))[0];
    expect([ask("fort st john", "Fort St. John"), ask("nelson bc", "Nelson"), ask("cultus lk", "Cultus Lake"), ask("fraser r", "Fraser River Debris Trap")])
      .toEqual([["Place", ["Fort St. John"], null], ["Place", ["Nelson"], null], ["1 named water", ["Cultus Lake"]], ["1 named water", ["Fraser River"]]]);
  });

  // MUTATION: read `fuzzy` for "not found as typed" -> Bulkley House stands above the Bulkley River
  it("(T2100) a close spelling beside a water found as typed: another name's place stays behind its line", () => {
    const r = found("bulkley", [hit("a", "Bulkley River"), hit("b", "Buckley Creek")], towns("Bulkley House"));
    expect([r.fuzzy, read(resultGroups(r)).map((g) => g.slice(0, 3))]).toEqual([true, [
      ["Places", [], "Show 1 place"], ["2 named waters, some with similar spelling", ["Bulkley River", "Buckley Creek"]]]]);
  });

  it("no places, no places group — and one place is singular", () => {
    expect(resultGroups({ waters: [hit("a", "X Creek")], places: [] }).map((x) => x.kind))
      .toEqual(["waters"]);
    const one = resultGroups({ waters: [], places: [smithers.place] });
    expect(one.map((x) => x.title)).toEqual(["Place"]);
  });

  it("(owner 2026-10-22) a group name that only points sits between the places and the waters, with its line", () => {
    const tee = { entry: "r8:tee_pee_lakes@8-6", name: "Tee Pee Lakes",
                  see: [{ name: "Friday Lake", item: "wbk:329520049" as ItemId },
                        { name: "Saturday Lake", item: "wbk:329520046" as ItemId }] };
    const g = resultGroups({ waters: [hit("wbk:329520017", "Tepee Lakes")], places: [smithers.place], pointers: [tee], named: true });
    expect(g.map((x) => [x.kind, x.title])).toEqual([["places", "Places"], ["see", "In the regulations"],
                                                     ["waters", "1 named water"]]);
    expect(g[1]!.kind === "see" && g[1]!.pointers).toEqual([
      { hit: tee, line: "Tee Pee Lakes: see Friday Lake, Saturday Lake" }]);
    // none found: no group
    expect(resultGroups({ waters: [], places: [], pointers: [] })).toEqual([]);
  });

  it("flags the waters whose names repeat, so they carry a where", () => {
    const g = resultGroups({ waters: [hit("a", "Elk River"), hit("b", "Elk River"),
                                      hit("c", "Bull River")], places: [] });
    const w = g[0]!.kind === "waters" ? g[0]!.waters : [];
    expect(w.map((x) => x.dup)).toEqual([true, true, false]);
  });
});

describe("(T48) the results sheet over the main map: full while typing, half while looking", () => {
  const water: SearchTarget = { kind: "water", item: "gnis:1" as ItemId, name: "Bulkley River" };
  it("nothing picked: full (the map dimmed under it); a water framed or a town's list open: half, the map clear", () => {
    expect([searchSheet(NO_PICK), searchSheet({ selected: water, town: null }),
            searchSheet({ selected: null, town: smithers.place }), searchSheet({ selected: water, town: smithers.place })])
      .toEqual(["full", "half", "half", "half"]);
  });

  it("the main map follows what the reader PICKED, never the typing (the full sheet covers it): no auto subject", () => {
    expect(subjectOf(NO_PICK)).toEqual({ item: null, place: null, pin: null, cut: null });
  });
});

describe("(T927) the book's boundary places", () => {
  const trestle: CutHit = { item: "gnis:12227" as ItemId, water: "Cowichan River", words: "Greendale Trestle",
                            matchedAs: null, at: { blk: 354155148, m: 48408 }, point: { lat: 48.83, lon: -124.05 } };
  const cut: SearchTarget = { kind: "cut", cut: trestle };
  const water = (item: string, name: string): NameHit => ({ item: item as ItemId, name, kind: "stream", matchedAs: null,
    pieces: 1, size: null, areaHa: null, near: null } as NameHit);

  it("come after the waters, also when the waters were found only by a close spelling", () => {
    const typed = resultGroups({ waters: [water("a", "Greendale Creek")], places: [smithers.place], cuts: [trestle], named: true });
    expect(typed.map((g) => [g.kind, g.title])).toEqual(
      [["places", "Places"], ["waters", "1 named water"], ["cuts", "Where rules change"]]);
    const fuzzy = resultGroups({ waters: [water("a", "Greendale Creek")], places: [], cuts: [trestle], fuzzy: true });
    expect(fuzzy.map((g) => [g.kind, g.title])).toEqual(
      [["waters", "1 named water, some with similar spelling"], ["cuts", "Where rules change"]]);
    expect(resultGroups({ waters: [], places: [], cuts: [trestle] }).map((g) => g.kind)).toEqual(["cuts"]);
  });

  it("a tap selects it: its water is the subject, the map opens on its mark, marks it and lights the water", () => {
    const pick = searchStep(NO_PICK, { t: "select", target: cut });
    expect(pick.leave).toBeNull();
    expect(targetKey(cut)).toBe("cut:gnis:12227:354155148:48408");
    const s = subjectOf(pick.pick);
    expect([s.item, s.cut]).toEqual(["gnis:12227", trestle]);
    const f = focusFor({ town: null, best: { ...chilliwack, item: trestle.item, name: "Cowichan River" },
                         spot: { key: targetKey(cut), point: trestle.point, words: trestle.words } })!;
    expect([f.key, f.marker, f.highlight, f.refine, f.caption]).toEqual(
      [targetKey(cut), trestle.point, [1, 2, 3], false, "Greendale Trestle, on the Cowichan River"]);
    expect(f.bbox![0]).toBeLessThan(-124.05);
    expect(f.bbox![2]).toBeGreaterThan(-124.05);
    // go on the selected place leaves for its water
    expect(searchStep(pick.pick, { t: "go", target: cut }).leave).toBe("gnis:12227");
  });

  it("a place with no mark frames its water, unmarked", () => {
    const f = focusFor({ town: null, best: chilliwack, spot: { key: "cut:x", point: null, words: "Lower falls" } })!;
    expect([f.bbox, f.marker]).toEqual([chilliwack.extent!.bbox, null]);
  });
});

describe("(T1835) searchWaters: the towns' lists are read when the index asks for them", () => {
  const town = { place: "6", name: "Kelowna", kind: "city", lat: 49.89, lon: -119.5, pop: 140000 };
  const lake = { item: "ro", name: "Roche Lake", kind: "lake", size: null, areaHa: 100, pieces: 1, regions: ["3"], mus: [], near: null };
  const source = (read: () => Promise<unknown>) => ({ searchIndex: async () => ({ waters: [lake], aliases: [], places: [town] }), watersNear: read }) as unknown as WaterSource;
  const row = { item: "ro", name: "Roche Lake", kind: "lake", km: 20, signals: { mag: null, areaHa: 100, pieces: 1, towns: 1, gauged: false, stocked: false, listed: true } };

  it("a name and its town, and near the town", async () => {
    const src = source(async () => [row]);
    for (const q of ["roche lake kelowna", "near kelowna"]) expect((await searchWaters(src, q, 40, 6)).waters.map((w) => w.item), q).toEqual(["ro"]);
  });
  it("near a town: the order of the town's own row, the big lake before the nearer creek", async () => {
    const creek = { ...lake, item: "cr", name: "Mill Creek", kind: "stream", size: 1, areaHa: null }, big = { ...lake, item: "ok", name: "Okanagan Lake", areaHa: 34000 };
    const src = { searchIndex: async () => ({ waters: [creek, big], aliases: [], places: [town] }),
      watersNear: async () => [{ ...row, item: "cr", name: "Mill Creek", kind: "stream", km: 0.1, signals: { ...row.signals, mag: 1, areaHa: null } },
                               { ...row, item: "ok", name: "Okanagan Lake", km: 1, signals: { ...row.signals, areaHa: 34000, pieces: 20, towns: 30 } }] } as unknown as WaterSource;
    expect((await searchWaters(src, "near kelowna", 40, 6)).waters.map((w) => w.item)).toEqual(["ok", "cr"]);
  });
  it("a plain name reads no list; a list that cannot be read fails the search", async () => {
    const down = source(async () => { throw new Error("near: 503"); });
    expect((await searchWaters(down, "roche lake", 40, 6)).waters.map((w) => w.item)).toEqual(["ro"]);
    await expect(searchWaters(down, "roche lake kelowna", 40, 6)).rejects.toThrow("near: 503");
  });
});
