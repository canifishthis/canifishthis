/**
 * T182: A SEARCH ROW'S "NEAR X" FROM CORE ALONE. The release ships per water the ring town(s) at the smallest distance
 * + kind handicap (pipeline `build.core_near` → core `item_near`), weighed by the contract's handicaps; the app's
 * `describeBy` weighs by its own. They must be ONE table, or core would ship a town the app would not have named.
 * And the reader: with `item_near` the first search opens core only; a core cut before it reads every ring from near.
 */
import { describe, expect, it } from "vitest";
import { describeBy, HANDICAP_KM, NEAR_NEVER, UNKNOWN_HANDICAP_KM } from "@app/core";
import { NEAR_HANDICAP_KM, NEAR_HANDICAP_UNKNOWN_KM, NEAR_NEVER as RELEASE_NEVER } from "../pack.generated";
import { memoryRelease, type MemorySeed } from "../sql/drivers/memoryRelease";
import { encodeNear } from "./packed";
import { makeReleaseSource } from "./source";

describe("the release's town handicaps are the app's", () => {
  it("contract NEAR_HANDICAP_KM = @app/core HANDICAP_KM, and the unknown kind's too", () => {
    expect({ ...HANDICAP_KM }).toEqual(NEAR_HANDICAP_KM);
    expect(UNKNOWN_HANDICAP_KM).toBe(NEAR_HANDICAP_UNKNOWN_KM);
    expect(NEAR_NEVER).toEqual(RELEASE_NEVER);
  });

  it("mutation: a town the release ships at the smallest cost is the one describeBy names from every ring", () => {
    // the Elk at Fernie: Mosquito Flats (a locality) 0.1 km off, Fernie (a city) 4.4 km — Fernie (4.4 < 6.1)
    const rings = [{ name: "Mosquito Flats", kind: "locality", lat: 0, lon: 0, km: 0.1 },
                   { name: "Fernie", kind: "city", lat: 0, lon: 0, km: 4.4 }];
    expect(describeBy(rings)?.name).toBe("Fernie");
    const cost = (r: { kind: string; km: number }) => Math.round(r.km * 100) + Math.round((NEAR_HANDICAP_KM[r.kind]
      ?? NEAR_HANDICAP_UNKNOWN_KM) * 100);
    const best = Math.min(...rings.map(cost));
    expect(rings.filter((r) => cost(r) === best).map((r) => r.name)).toEqual(["Fernie"]);
  });
});

/** core: the Elk (ord 1) and a lake (ord 2); places Fernie (1), Mosquito Flats (2); near: every ring. */
const seed = (withNear: boolean): MemorySeed => ({
  core: (d) => {
    d.exec("INSERT INTO item (ord, item_id, name, kind, pieces, area_ha) VALUES (1, 'gnis:1', 'Elk River', 'stream', 3, NULL), " +
           "(2, 'wbk:2', 'Elk Lake', 'lake', 1, 40)");
    d.exec("INSERT INTO place (place_id, osm, name, kind, pop, lat, lon) VALUES (1, 'a', 'Fernie', 'city', 5000, 49.5, -115.06), " +
           "(2, 'b', 'Mosquito Flats', 'locality', NULL, 49.4, -115.0)");
    if (withNear) d.exec("INSERT INTO item_near (ord, place_id, ckm) VALUES (1, 1, 440), (2, 2, 30)");
    else d.exec("DROP TABLE item_near");
  },
  // (T686) near/2: one packed row per town — Mosquito Flats (2): the Elk 0.1 km, the lake 0.3; Fernie (1): 4.4, 9.0
  near: (d) => {
    const put = d.prepare("INSERT INTO place_water (place_id, b) VALUES (?, ?)");
    put.run(2, encodeNear([[10, 1], [30, 2]]));
    put.run(1, encodeNear([[900, 2], [440, 1]]));
  },
});

describe("searchNames: each result's town", () => {
  it("from core's item_near — the first search opens core and nothing else", async () => {
    const loader = memoryRelease(seed(true));
    const hits = await makeReleaseSource(loader).searchNames("elk", 10);
    expect(hits.map((h) => [h.item, h.near?.name, h.near?.km]).sort()).toEqual(
      [["gnis:1", "Fernie", 4.4], ["wbk:2", "Mosquito Flats", 0.3]]);
    expect(loader.opened()).toEqual(["core"]);
  });

  it("a core cut before item_near: the same towns, from every ring in near (core + near)", async () => {
    const loader = memoryRelease(seed(false));
    const hits = await makeReleaseSource(loader).searchNames("elk", 10);
    expect(hits.map((h) => [h.item, h.near?.name, h.near?.km]).sort()).toEqual(
      [["gnis:1", "Fernie", 4.4], ["wbk:2", "Mosquito Flats", 0.3]]);
    expect(loader.opened()).toEqual(["core", "near"]);
  });
});

describe("(T686) near/2: a town's waters and a water's towns read from the packed rows", () => {
  it("watersNear: the town's blob, nearest first, each with how many towns it comes near", async () => {
    const hits = await makeReleaseSource(memoryRelease(seed(true))).watersNear("1" as never);
    expect(hits.map((h) => [h.item, h.km, h.signals.towns])).toEqual([["gnis:1", 4.4, 2], ["wbk:2", 9, 2]]);
  });
  it("locate: a water's towns, from every town's blob inverted (near/1's scan)", async () => {
    const fix = await makeReleaseSource(memoryRelease(seed(true))).locate("wbk:2" as never);
    expect(fix.near.map((r) => [r.lat, r.km])).toEqual([[49.4, 0.3], [49.5, 9]]);   // Mosquito Flats, then Fernie
  });
});

describe("(T1835) a town's waters leave out the ones that are tidal where they pass it", () => {
  /** Two towns by the Elk (part 0 tidal, no key; part 1 with rules, 30 km up): Fernie beside part 0, Mosquito Flats beside part 1. */
  const tidal = (boxed = true): MemorySeed => ({ ...seed(true),
    water: (d) => d.exec("INSERT INTO part (item_ord, part_ix, akey) VALUES (1, 0, NULL), (1, 1, 7), (2, 0, 8)"),
    geo: (d) => d.exec(`INSERT INTO part_geo (ord, part_ix, w, s, e, n) VALUES (1, 0, -115100000, 49450000, -115000000, 49550000), (1, 1, ${boxed
      ? "-115100000, 49300000, -114950000, 49405000" : "NULL, NULL, NULL, NULL"}), (2, 0, -115100000, 49450000, -115000000, 49550000)`) });
  const near = async (s: MemorySeed, town: string) => (await makeReleaseSource(memoryRelease(s)).watersNear(town as never)).map((h) => h.item);

  // MUTATION: keep every stored row -> the Elk is offered at Fernie, and opens on a part far from it
  it("the river is offered where a part with rules passes the town, and not where only its tidal part does", async () => {
    expect([await near(tidal(), "1"), await near(tidal(), "2")]).toEqual([["wbk:2"], ["gnis:1", "wbk:2"]]);
  });
  it("a part with rules and no box may pass the town: the river stays; a wholly tidal one does not", async () => {
    expect(await near(tidal(false), "1")).toEqual(["gnis:1", "wbk:2"]);
    const whole = { ...tidal(), water: (d: Parameters<NonNullable<MemorySeed["water"]>>[0]) => d.exec("INSERT INTO part (item_ord, part_ix, akey) VALUES (1, 0, NULL), (1, 1, NULL), (2, 0, 8)") };
    expect([await near(whole, "1"), await near(whole, "2")]).toEqual([["wbk:2"], ["wbk:2"]]);
  });
});
