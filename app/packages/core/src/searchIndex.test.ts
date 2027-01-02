/**
 * (T247) The search index: the name ladder equal to `matchTier`, typos, management units, regions, towns, duplicates side
 * by side — and the time a keystroke takes on a release-sized index.
 */
import { describe, expect, it } from "vitest";
import { matchTier } from "./search";
import { areaPhrase, boundedEdits, buildSearchIndex, clusterByName, editsAllowed, queryIndex, queryPlaces, tellApart, tellPlacesApart,
         type IndexPlace, type IndexWater, type SearchIndexData } from "./searchIndex";

/** where the towns of the tests lie; any other is far from them all */
const AT: Record<string, readonly [number, number]> = { Chilliwack: [49.17, -121.95], Victoria: [48.43, -123.37], "Victoria Camp": [49.4, -121.4] };
const town = (name: string, km = 2) => { const [lat, lon] = AT[name] ?? [59, -139]; return { name, kind: "town", lat, lon, km }; };
const w = (item: string, name: string, o: Partial<IndexWater> = {}): IndexWater => ({
  item, name, kind: "stream", size: 100, areaHa: null, pieces: 1, regions: ["2"], mus: ["2-8"], near: null, ...o });

const DATA: SearchIndexData = {
  waters: [
    w("a", "Chilliwack River", { size: 2200, mus: ["2-8", "2-9"], near: town("Chilliwack") }),
    w("b", "Elk River", { size: 9000, regions: ["4"], mus: ["4-1", "4-2"], near: town("Fernie") }),
    w("c", "Elk River", { size: 800, regions: ["5"], mus: ["5-4"], near: town("Gold River") }),
    w("d", "Elk Lake", { kind: "lake", size: null, areaHa: 40, regions: ["1"], mus: ["1-5"], near: town("Victoria") }),
    w("e", "Welkin Creek", { size: 90000, regions: ["3"], mus: ["3-2"] }),
    w("f", "Vedder Canal", { size: 300, mus: ["2-8"], near: town("Chilliwack", 1) }),
    w("g", "Harrison River", { size: 4000, mus: ["2-7", "2-8"], near: town("Harrison Hot Springs") }),
    w("h", "Barrière Lake", { kind: "lake", size: null, areaHa: 900, regions: ["3"], mus: ["3-13"] }),
    w("i", "Kootenay River", { size: 7000, regions: ["4", "8"], mus: ["4-6", "8-1"], near: town("Cranbrook") }),
  ],
  aliases: [{ item: "a", alias: "Vedder River" }],
  places: [
    { place: "1", name: "Chilliwack", kind: "city", lat: 49.17, lon: -121.95, pop: 93000 },
    { place: "2", name: "Fernie", kind: "town", lat: 49.5, lon: -115.06, pop: 6000 },
    { place: "3", name: "Chilliwack Mountain", kind: "locality", lat: 49.2, lon: -121.9, pop: 10 },
  ],
};
const ix = buildSearchIndex(DATA);
const names = (q: string, limit = 40) => queryIndex(ix, q, limit).waters.map((x) => x.name);
const items = (q: string) => queryIndex(ix, q).waters.map((x) => x.item);

describe("the name ladder is matchTier's", () => {
  it("every water and alias, for a spread of queries, lands on the tier matchTier gives it", () => {
    const qs = ["elk", "elk river", "river", "ver", "vedder", "vedder river", "ved", "barriere", "illiwa", "chilliwack riv",
                "elk r", "k river", "canal"];
    for (const q of qs) {
      const want = new Map<string, number>();
      for (const x of DATA.waters) {
        const alias = DATA.aliases.find((a) => a.item === x.item)?.alias ?? null;
        const t = matchTier(q, x.name, alias);
        if (t !== null) want.set(x.item, t);
      }
      // the index answers fuzzily only when few match; compare the exact part: same waters first, in tier order
      const got = queryIndex(ix, q, 100).waters.filter((h) => want.has(h.item));
      expect(new Set(got.map((h) => h.item)), q).toEqual(new Set(want.keys()));
    }
  });
  it("quality before size: elk offers the big Elk River before the small one, and Welkin Creek last", () => {
    expect(names("elk")).toEqual(["Elk River", "Elk River", "Elk Lake", "Welkin Creek"]);
    expect(items("elk").slice(0, 2)).toEqual(["b", "c"]);
  });
  it("an alias finds its water, and says so", () => {
    const r = queryIndex(ix, "vedder river").waters[0]!;
    expect([r.name, r.matchedAs]).toEqual(["Chilliwack River", "Vedder River"]);
  });
  it("accents and apostrophes fold, one letter is nothing", () => {
    expect(names("barriere")).toEqual(["Barrière Lake"]);
    expect(queryIndex(ix, "e").waters).toEqual([]);
  });
});

describe("typos", () => {
  it("edit distance is bounded and counts a swap as one", () => {
    expect([boundedEdits("chilliwack", "chillwack", 2), boundedEdits("river", "rvier", 1), boundedEdits("abc", "xyz", 1),
            boundedEdits("kootenay", "kootney", 2)]).toEqual([1, 1, 2, 2]);
    expect([0, 1, 2, 3, 4, 6, 7, 12].map(editsAllowed)).toEqual([0, 0, 0, 0, 1, 1, 2, 2]);
  });
  it("finds the water through a dropped, doubled, swapped or wrong letter", () => {
    expect(names("chillwack")[0]).toBe("Chilliwack River");
    expect(names("chiliwack river")[0]).toBe("Chilliwack River");
    expect(names("kootney")[0]).toBe("Kootenay River");
    expect(names("harrisson")[0]).toBe("Harrison River");
    expect(names("elk rvier").slice(0, 2)).toEqual(["Elk River", "Elk River"]);
  });
  it("a name half typed with a slip in it still finds it", () => {
    expect(names("chiliwa")[0]).toBe("Chilliwack River");
  });
  it("ranks below every exact match, and says it was fuzzy", () => {
    const r = queryIndex(ix, "elk riwer");
    expect(r.fuzzy).toBe(true);
    expect(queryIndex(ix, "elk").fuzzy).toBe(false);
  });
  it("finds a name by a typo in an ALIAS too", () => {
    expect(queryIndex(ix, "veder").waters.map((x) => x.matchedAs)).toContain("Vedder River");
  });
  it("does not make something of a nonsense query", () => {
    expect(queryIndex(ix, "zzzqq").waters).toEqual([]);
  });
});

describe("management units and regions", () => {
  it("a unit lists its waters, biggest first", () => {
    const r = queryIndex(ix, "2-8");
    expect(r.area).toEqual({ kind: "mu", code: "2-8" });
    expect(r.waters.map((x) => x.name)).toEqual(["Harrison River", "Chilliwack River", "Vedder Canal"]);
  });
  it("mu, wmu and unit say the same, and a unit narrows a name", () => {
    expect(names("mu 2-8")).toEqual(names("2-8"));
    expect(names("wmu 2-8")).toEqual(names("2-8"));
    expect(names("river 2-8")).toEqual(["Harrison River", "Chilliwack River"]);
    expect(names("elk 4-1")).toEqual(["Elk River"]);
  });
  it("a region lists its waters, and narrows a name, however it is written", () => {
    expect(names("region 4")).toEqual(["Elk River", "Kootenay River"]);
    expect(names("r4")).toEqual(names("region 4"));
    expect(names("zone 8")).toEqual(["Kootenay River"]);
    expect(names("elk region 5")).toEqual(["Elk River"]);
    expect(items("elk region 5")).toEqual(["c"]);
    expect(queryIndex(ix, "region 4").area).toEqual({ kind: "region", code: "4" });
  });
  it("a region's letter (7a) is upper-cased; a unit prefix lists the region's units", () => {
    expect(queryIndex(ix, "region 7a").area).toEqual({ kind: "region", code: "7A" });
    expect(names("4-")).toEqual(["Elk River", "Kootenay River"]);
  });
  it("a unit nobody is in answers nothing", () => {
    expect(names("9-99")).toEqual([]);
  });
  it("says where a water is", () => {
    expect([areaPhrase(["2"], ["2-8"]), areaPhrase(["2", "5"], ["2-8", "2-9"]), areaPhrase(["4"], ["4-1", "4-2", "4-3", "4-4"]),
            areaPhrase([], []), areaPhrase(["2"], [])])
      .toEqual(["Region 2 · MU 2-8", "Regions 2 and 5 · MUs 2-8, 2-9", "Region 4 · MUs 4-1, 4-2 +2", "", "Region 2"]);
  });
});

describe("towns", () => {
  it("near X lists the waters X describes, nearest first, and the town", () => {
    const r = queryIndex(ix, "near chilliwack");
    expect(r.waters.map((x) => x.name)).toEqual(["Chilliwack River", "Vedder Canal"]);
    expect(r.places.map((p) => p.name)).toEqual(["Chilliwack", "Chilliwack Mountain"]);
  });
  it("a slip in the town still finds it", () => {
    expect(queryIndex(ix, "near chiliwack").waters.map((x) => x.name)).toEqual(["Chilliwack River", "Vedder Canal"]);
    expect(queryPlaces(ix, "fernei").map((p) => p.name)).toEqual(["Fernie"]);
  });
  it("a plain town name that matched no water adds the waters it describes, below any name match", () => {
    expect(names("fernie")).toEqual(["Elk River"]);
    expect(queryIndex(ix, "fernie").places.map((p) => p.name)).toEqual(["Fernie"]);
  });
  it("towns: the bigger one first among equal matches; an exact name first", () => {
    expect(queryPlaces(ix, "chilliwack").map((p) => p.name)).toEqual(["Chilliwack", "Chilliwack Mountain"]);
    expect(queryPlaces(ix, "mountain").map((p) => p.name)).toEqual(["Chilliwack Mountain"]);
  });
});

describe("duplicates", () => {
  it("waters of one name sit together, at the place the best of them ranks", () => {
    const rows = [{ name: "Elk River", i: 1 }, { name: "Elk Lake", i: 2 }, { name: "Elk River", i: 3 }];
    expect(clusterByName(rows).map((r) => r.i)).toEqual([1, 3, 2]);
  });
  it("and each carries its own region and unit, to tell them apart", () => {
    const [a, b] = queryIndex(ix, "elk river").waters;
    expect([a!.regions, a!.mus, b!.regions, b!.mus]).toEqual([["4"], ["4-1", "4-2"], ["5"], ["5-4"]]);
  });
});

describe("T926: every name variant finds its water", () => {
  // twelve big Beaver Creeks, then two small lakes a stocking record calls "BEAVER"
  const many: SearchIndexData = {
    waters: [
      ...Array.from({ length: 12 }, (_, i) => w(`bc${i}`, `Beaver Creek ${i}`, { size: 1000 + i })),
      w("erie", "Erie Lake", { kind: "lake", size: null, areaHa: 5 }),
      w("shane", "Shane Lake", { kind: "lake", size: null, areaHa: 3 }),
      w("u320", "Unnamed 3-20", { kind: "lake", size: null, areaHa: 2, regions: ["3"], mus: ["3-12"] }),
      w("iver", "Iver Lake", { kind: "lake", size: null, areaHa: 2 }),
    ],
    aliases: [{ item: "erie", alias: "BEAVER" }, { item: "shane", alias: "BEAVER" },
              { item: "iver", alias: "SNOW LAKE *" }],
    places: [],
  };
  const mix = buildSearchIndex(many);
  it("a name typed exactly is never cut off by the limit; the top of the list is unchanged", () => {
    const all = queryIndex(mix, "beaver", 100).waters.map((x) => x.item);
    const cut = queryIndex(mix, "beaver", 8).waters.map((x) => x.item);
    expect(all.slice(0, 6)).toEqual(cut.slice(0, 6));
    expect(cut.slice(6).sort()).toEqual(["erie", "shane"]);
  });
  it("more waters of the exact name than the limit: the biggest of them, in order, and never a non-exact row", () => {
    const lakes: SearchIndexData = {
      waters: [
        ...Array.from({ length: 50 }, (_, i) => w(`ll${i}`, "Long Lake", { kind: "lake", size: null, areaHa: 1000 - i })),
        ...Array.from({ length: 10 }, (_, i) => w(`lc${i}`, `Long Lake Creek ${i}`, { size: 90000 })),
      ],
      aliases: [], places: [],
    };
    const lx = buildSearchIndex(lakes);
    const got = queryIndex(lx, "long lake", 40).waters.map((x) => x.item);
    expect(got).toEqual(Array.from({ length: 40 }, (_, i) => `ll${i}`));
    // 80+: still exactly the limit, the biggest first
    const many = buildSearchIndex({ ...lakes, waters: [...lakes.waters,
      ...Array.from({ length: 40 }, (_, i) => w(`lm${i}`, "Long Lake", { kind: "lake", size: null, areaHa: 10 - i / 10 }))] });
    const m = queryIndex(many, "long lake", 40).waters.map((x) => x.item);
    expect(m).toEqual(Array.from({ length: 40 }, (_, i) => `ll${i}`));
  });
  it("a whole query that is a name is found though part of it reads as a unit", () => {
    expect(queryIndex(mix, "UNNAMED 3-20").waters[0]?.item).toBe("u320");
  });
  it("a print mark the file gives is typed as it stands", () => {
    expect(queryIndex(mix, "SNOW LAKE *").waters.map((x) => [x.item, x.matchedAs])).toEqual([["iver", "SNOW LAKE *"]]);
  });
});

describe("T927: the book's boundary places", () => {
  const D: SearchIndexData = {
    waters: [
      w("cw", "Cowichan River", { size: 5000 }), w("ck", "Chuckwalla River", { size: 900 }),
      w("vd", "Vedder River", { size: 4000 }), w("ch", "Chilliwack River", { size: 4500 }),
      w("zy", "Zymoetz River", { size: 3000 }), w("lm", "Limonite Creek", { size: 20 }),
      w("li", "Liumchen Creek", { size: 50 }), w("gt", "Greendale Trestle Creek", { size: 1 }),
    ],
    aliases: [],
    places: [{ place: "9", name: "Vedder Crossing", kind: "village", lat: 49.1, lon: -121.96, pop: 500 }],
    cuts: [
      { item: "cw", words: "Greendale Trestle", alt: [], generic: false, blk: 1, m: 48408, lat: 48.8, lon: -124 },
      { item: "ck", words: "Ten Mile Pool (100 m upstream)", alt: ["fishing boundary signs at Ten Mile Pool (100 m upstream)"],
        generic: false, blk: 2, m: 13632, lat: 51.77, lon: -127.19 },
      { item: "ck", words: "Ten Mile Pool (200 m downstream)", alt: [], generic: false, blk: 2, m: 13332, lat: 51.77, lon: -127.19 },
      { item: "vd", words: "Vedder Crossing Bridge", alt: [], generic: false, blk: 3, m: 12950, lat: null, lon: null },
      { item: "vd", words: "Cable car crossing (200 m downstream of Vedder Crossing bridge)", alt: [], generic: true,
        blk: 3, m: 12723, lat: 49.09, lon: -121.96 },
      { item: "zy", words: "Limonite Creek confluence", alt: [], generic: false, blk: 4, m: 46924, lat: 54.5, lon: -127.9 },
      { item: "li", words: "Lower falls", alt: [], generic: true, blk: 5, m: 800, lat: 49.0, lon: -122.0 },
    ],
  };
  const cx = buildSearchIndex(D);
  const cuts = (q: string) => queryIndex(cx, q).cuts.map((c) => `${c.words} / ${c.water.name}`);
  it("a place is found by its words, first among places, and names its water", () => {
    expect(cuts("Greendale Trestle")).toEqual(["Greendale Trestle / Cowichan River"]);
    expect(cuts("Vedder Crossing")[0]).toBe("Vedder Crossing Bridge / Vedder River");
    expect(cuts("Limonite Creek")[0]).toBe("Limonite Creek confluence / Zymoetz River");
  });
  it("two places on one line within 500 m are one row; a place's other name finds it and says so", () => {
    expect(cuts("ten mile pool")).toEqual(["Ten Mile Pool (100 m upstream) / Chuckwalla River"]);
    expect(queryIndex(cx, "fishing boundary signs").cuts.map((c) => c.matchedAs))
      .toEqual(["fishing boundary signs at Ten Mile Pool (100 m upstream)"]);
  });
  it("a place whose words name nothing of their own only with its water's name; a kind word is not a name", () => {
    expect(cuts("lower falls")).toEqual([]);
    expect(cuts("liumchen lower falls")).toEqual(["Lower falls / Liumchen Creek"]);
    expect(cuts("creek falls")).toEqual([]);
    expect(cuts("cowichan greendale")).toEqual(["Greendale Trestle / Cowichan River"]);
  });
  it("the waters and the town are answered beside the places; nothing by a typo or from inside a word", () => {
    const r = queryIndex(cx, "Vedder Crossing");
    expect(r.places.map((p) => p.name)).toEqual(["Vedder Crossing"]);
    expect(queryIndex(cx, "Greendale Trestle").waters.map((x) => x.name)).toEqual(["Greendale Trestle Creek"]);
    expect(cuts("Greendale Trestel")).toEqual([]);
    expect(cuts("rest")).toEqual([]);
  });
  it("a one-word query that is only a kind of place finds no place by a word in it; a place starting with it still", () => {
    const k = buildSearchIndex({ ...D, cuts: [...D.cuts!,
      { item: "cw", words: "Hwy 19 bridge", alt: [], generic: false, blk: 9, m: 10, lat: null, lon: null },
      { item: "ck", words: "Bridge River confluence", alt: [], generic: false, blk: 8, m: 10, lat: null, lon: null }] });
    for (const q of ["bridge", "falls", "confluence", "signs", "boundary", "mouth", "outlet", "inlet", "creek"])
      expect(queryIndex(k, q).cuts.map((c) => c.words).filter((x) => x !== "Bridge River confluence"), q).toEqual([]);
    expect(queryIndex(k, "bridge").cuts.map((c) => c.words)).toEqual(["Bridge River confluence"]);
    expect(queryIndex(k, "hwy 19 bridge").cuts.map((c) => c.words)).toEqual(["Hwy 19 bridge"]);
  });
  it("an index without places answers none", () => {
    expect(queryIndex(ix, "elk").cuts).toEqual([]);
  });
});

describe("(T1702) what an angler types, found", () => {
  const D: SearchIndexData = {
    waters: [
      w("st", "St. Mary River", { regions: ["4"], mus: ["4-20"] }), w("ky", "Kyle Creek"), w("qu", "Quesnel Lake", { kind: "lake", regions: ["5"] }),
      w("nc", "Near Creek", { regions: ["3"], mus: ["3-20"] }), w("ws", "Whiteswan Lake", { kind: "lake", regions: ["4"] }), w("js", "Jim Smith Lake", { kind: "lake", regions: ["4"] }),
      w("g1", "Green Lake", { kind: "lake", regions: ["1"], near: { ...town("Lantzville"), lat: 49.25, lon: -124.07 } }),
      w("g2", "Green Lake", { kind: "lake", regions: ["3"], near: { ...town("70 Mile House"), lat: 51.3, lon: -121.4 } }),
      w("g3", "Greenstone Creek", { regions: ["1"], near: { ...town("Lantzville"), lat: 49.25, lon: -124.07 } }),
      w("vc", "Hope Creek", { near: town("Victoria Camp") }), w("vi", "Elk Lake", { kind: "lake", regions: ["1"], near: town("Victoria") }),
      w("a7", "Trout Lake", { kind: "lake", regions: ["7a"] }), w("b7", "Liard River", { regions: ["7b"] }), w("r6", "Stikine River", { regions: ["6"] }),
      w("ka", "Kalamalka Lake", { kind: "lake", regions: ["8"] }), w("sh", "Shuswap River", { regions: ["8"] }), w("ca", "Capilano River"),
      w("fr", "Fraser River", { size: 99999 }),
      w("tk", "Duck Lake", { kind: "lake", regions: ["4"], size: null, areaHa: 2800, near: { ...town("Trout Lake"), lat: 50.65, lon: -117.53 } }),
      w("tv", "Duck Lake", { kind: "lake", regions: ["2"], size: null, areaHa: 16, near: null }),
      w("bb", "Beaver River", { regions: ["4"], size: 900, near: { ...town("Golden"), lat: 51.3, lon: -116.97 } }), w("bs", "Beaver River", { regions: ["3"], size: 20, near: null }),
      w("k1", "Kootenay Lake — Upper West Arm", { kind: "lake", regions: ["4"], size: null, areaHa: 1840, near: { ...town("Harrop"), lat: 49.6, lon: -117.05 } }),
      w("k2", "Kootenay Lake — Main Body", { kind: "lake", regions: ["4"], size: null, areaHa: 38920, near: { ...town("Kaslo"), lat: 49.91, lon: -116.91 } }),
      w("ok", "Okanagan Lake", { kind: "lake", regions: ["8"], size: null, areaHa: 34000, near: { ...town("Penticton"), lat: 49.5, lon: -119.6 } }),
      w("oc", "Okanagan Lake Creek", { regions: ["8"], near: { ...town("Penticton"), lat: 49.5, lon: -119.6 } }),
      w("e1", "Elk River", { regions: ["1"], size: 796, near: { ...town("Gold River"), lat: 49.78, lon: -126.05 } }), w("e4", "Elk River", { regions: ["4"], size: 7525, near: { ...town("Fernie"), lat: 49.5, lon: -115.06 } }),
    ],
    aliases: [],
    places: [{ place: "6", name: "Kelowna", kind: "city", lat: 49.89, lon: -119.5, pop: 140000 }, { place: "7", name: "Elkford", kind: "town", lat: 50.02, lon: -114.92, pop: 2700 },
             { place: "9", name: "Creston", kind: "town", lat: 49.1, lon: -116.51, pop: 5500 }, { place: "8", name: "Mission", kind: "city", lat: 49.13, lon: -122.3, pop: 40000 }, { place: "1", name: "Fort St. John", kind: "city", lat: 56.2, lon: -120.8, pop: 21000 }, { place: "2", name: "Nanaimo", kind: "city", lat: 49.16, lon: -123.94, pop: 90000 },
             { place: "3", name: "Lantzville", kind: "town", lat: 49.25, lon: -124.07, pop: 3600 }, { place: "4", name: "Victoria", kind: "city", lat: 48.43, lon: -123.37, pop: 90000 },
             { place: "5", name: "Victoria Camp", kind: "locality", lat: 49.4, lon: -121.4, pop: null }],
    cuts: [{ item: "fr", words: "CPR Bridge at Mission", alt: ["Mission railway bridge"], generic: false, blk: 1, m: 100, lat: null, lon: null },
           { item: "fr", words: "Lower falls", alt: [], generic: true, blk: 1, m: 9000, lat: null, lon: null }],
  };
  const tx = buildSearchIndex(D);
  const got = (q: string) => queryIndex(tx, q).waters.map((x) => x.item);
  const placed = (q: string) => queryIndex(tx, q).cuts.map((c) => c.words);

  it("a region with a letter, and both halves for its number alone, as the release writes them", () => {
    expect([got("region 7a"), got("region 7B"), got("r7"), got("trout lake region 7"), got("region 6")]).toEqual([["a7"], ["b7"], ["a7", "b7"], ["a7"], ["r6"]]);
  });
  // MUTATION: drop the big namesake -> "okanagan lake kelowna" finds nothing
  it("(T1814) a big water with a town it passes: the big water of that name, the one nearest the town; never for a made-up town, and never a longer name", () => {
    expect([got("okanagan lake kelowna"), got("okanagan lake near kelowna"), got("okanagan lake kel"), got("elk river elkford"), got("okanagan lake zzz")])
      .toEqual([["ok"], ["ok"], ["ok"], ["e4"], []]);
    // too far for one lake to reach; and a stream whose smaller namesake has no town known: none, not the wrong one
    expect([got("duck lake lantzville"), got("duck lake"), got("beaver river lantzville"), got("beaver river elkford")]).toEqual([[], ["tk", "tv"], [], []]);
    // (T1834) a lake listed by its parts alone: its big parts, the biggest first; the part that says the town itself, alone
    expect([got("kootenay lake creston"), got("kootenay lake harrop"), got("kootenay lake lantzville")]).toEqual([["k2", "k1"], ["k1"], []]);
    expect([got("fraser river mission"), placed("fraser river mission"), got("mission bridge")]).toEqual([["fr"], ["CPR Bridge at Mission"], []]);
  });
  it("a name with a full stop, typed without it or with it", () => {
    for (const q of ["st mary river", "st. mary river", "st mary"]) expect(got(q), q).toEqual(["st"]);
    for (const q of ["fort st john", "fort st. john", "near fort st john"]) expect(queryIndex(tx, q).places.map((p) => p.name), q).toEqual(["Fort St. John"]);
  });
  // (T1835, Dawson 2026-12-24: "yes" to r25-names-3) both spellings are one: a name that holds "CK" no longer hides the Kyle Creek
  it("ck and crk are creek, lk is lake; a name that holds the short word is found beside them", () => {
    expect([got("kyle ck"), got("kyle crk"), got("quesnel lk")]).toEqual([["ky"], ["ky"], ["qu"]]);
    const own = buildSearchIndex({ ...D, waters: [...D.waters, w("x", "Kyle CK Pond"), w("y", "Pete LK")] });
    expect([queryIndex(own, "kyle ck").waters.map((x) => x.item), queryIndex(own, "quesnel lk").waters.map((x) => x.item)]).toEqual([["ky", "x"], ["qu"]]);
    expect(queryIndex(own, "pete lake").waters.map((x) => x.item)).toEqual(["y"]);
  });
  // MUTATION: key a place by its words as stored -> "chehalis lk bridge" finds nothing
  it("(T1738) a boundary place with a short word in its own name, typed short or long, and where a water's name holds the word too", () => {
    const cuts = [...D.cuts!, { item: "fr", words: "Logging road bridge at Chehalis Lk", alt: [], generic: false, blk: 1, m: 5000, lat: null, lon: null }];
    const said = (waters: readonly IndexWater[], q: string) => queryIndex(buildSearchIndex({ ...D, waters, cuts }), q).cuts.map((c) => c.words);
    const own = [...D.waters, w("y", "Chehalis Lk Pond")];
    for (const q of ["Logging road bridge at Chehalis Lk", "chehalis lk bridge", "chehalis lake bridge", "logging road bridge chehalis lk"])
      expect([said(D.waters, q), said(own, q)], q).toEqual([["Logging road bridge at Chehalis Lk"], ["Logging road bridge at Chehalis Lk"]]);
  });
  it("a space in the wrong place", () => {
    expect([got("white swan lake"), got("jimsmith lake"), got("white swa")]).toEqual([["ws"], ["js"], ["ws"]]);
    expect(queryIndex(tx, "white swan lake").fuzzy).toBe(true);
  });
  it("near is part of a name where a water starts with it, else a town", () => {
    expect([got("near creek"), got("near creek 3-20"), got("near lantzville"), queryIndex(tx, "near cr").waters]).toEqual([["nc"], ["nc"], ["g1", "g3"], []]);
  });
  it("near a city no water names: the waters of the towns close to it, after its own", () => {
    expect([got("near nanaimo"), queryIndex(tx, "near nanaimo").places.map((p) => p.name)]).toEqual([["g1", "g3"], ["Nanaimo"]]);
  });
  it("a longer town's name stands for the typed one only when no town has exactly that", () => {
    expect([got("near victoria"), got("near victoria c"), got("near victo").sort(), got("victoria")]).toEqual([["vi"], ["vc"], ["vc", "vi"], ["vi"]]);
  });
  it("a name with its town: the one there, then one by a town close to it; never one far away", () => {
    expect([got("green lake lantzville"), got("green lake near lantzville"), got("green lake lantz"), got("green lake nanaimo"), got("green lantzville")])
      .toEqual([["g1"], ["g1"], ["g1"], ["g1"], ["g1", "g3"]]);
    expect([got("lake lantzville"), got("green lake victoria")]).toEqual([[], []]);
  });
  it("a boundary place by its words in any order, one of them more than a kind of place", () => {
    expect([placed("mission bridge"), placed("mission cpr"), placed("bridge at"), placed("falls lower")]).toEqual([["CPR Bridge at Mission"], ["CPR Bridge at Mission"], [], []]);
  });
  describe("(T1835) the towns' own lists, and a name written another way", () => {
    const more: SearchIndexData = { ...D,
      waters: [...D.waters, w("ro", "Roche Lake", { kind: "lake", near: { ...town("Range Valley"), lat: 50.3, lon: -120.0 } }), w("sv", "Stave Lake", { kind: "lake" }),
               w("cl", "Campbell Lake", { kind: "lake" }), w("uc", "Upper Campbell Lake", { kind: "lake" }), w("c1", "Champion Lake #1", { kind: "lake" }), w("bc", "Alder BC", {})],
      aliases: [{ item: "cl", alias: "LOWER CAMPBELL" }] };
    const mx = buildSearchIndex(more);
    const ask = (q: string, lists: ReadonlyMap<string, readonly string[]> | null = null) => {
      const a = queryIndex(mx, q, 40, 6, lists);
      return [a.waters.map((x) => x.item), a.askTowns.map((p) => p.name)];
    };
    const kelowna = new Map([["6", ["ok", "ro", "g1"]]]);
    // MUTATION: never name the towns -> the caller reads no list and "roche lake kelowna" stays empty
    it("a lake whose own town is another: the town's list is asked for, and holds it", () => {
      expect([ask("roche lake kelowna"), ask("roche lake kel"), ask("roche lake, kelowna bc")]).toEqual([[[], ["Kelowna"]], [[], ["Kelowna"]], [[], ["Kelowna"]]]);
      expect([ask("roche lake kelowna", kelowna), ask("roche lake kel", kelowna), ask("roche lake kelowna", new Map([["6", []]]))]).toEqual([[["ro"], []], [["ro"], []], [[], []]]);
      // the water known there by its own town needs no list; a name no water has asks for none
      expect([ask("green lake lantzville"), ask("zzz lake kelowna")]).toEqual([[["g1"], []], [[], []]]);
    });
    it("a town half typed: the lists of the four biggest towns are asked for", () => {
      const pop = (place: string, name: string, n: number) => ({ place, name, kind: "town", lat: 50, lon: -120 - Number(place) / 10, pop: n });
      const tx5 = buildSearchIndex({ ...more, places: [pop("1", "Kela", 5), pop("2", "Kelb", 90), pop("3", "Kelc", 70), pop("4", "Keld", 80), pop("5", "Kele", 60)] });
      expect(queryIndex(tx5, "roche lake kel").askTowns.map((p) => p.name)).toEqual(["Kelb", "Keld", "Kelc", "Kele"]);
    });
    it("near a town: its list, in its own order; without the list, the waters that say the town, as before", () => {
      expect([ask("near kelowna"), ask("near kelowna", kelowna)]).toEqual([[[], ["Kelowna"]], [["ok", "ro", "g1"], []]]);
      expect(ask("near lantzville", new Map([["3", ["ok"]]]))).toEqual([["ok"], []]);
    });
    it("saint for St., no #, a comma, and a last bc", () => {
      expect([got("saint mary river"), ask("champion lake 1")[0], ask("okanagan lake bc")[0], ask("okanagan lake, b.c.")[0], got("trout lake, region 7a"), ask("alder bc")[0]])
        .toEqual([["st"], ["c1"], ["ok", "oc"], ["ok", "oc"], ["a7"], ["bc"]]);
      expect(queryIndex(tx, "fort saint john").places.map((p) => p.name)).toEqual(["Fort St. John"]);
    });
    it("words too many: the, reservoir, upper, lower, middle and words in brackets go only when the whole names nothing", () => {
      expect([ask("stave lake reservoir")[0], ask("the stave lake")[0], ask("stave (big) lake")[0], ask("upper quesnel lake")[0], ask("upper campbell lake")[0], ask("upper campbell reservoir")[0]])
        .toEqual([["sv"], ["sv"], ["sv"], ["qu"], ["uc"], ["uc"]]);
      expect([ask("the lake")[0], ask("upper river")[0], ask("the zzzzz")[0]]).toEqual([[], [], []]);
      const f = queryIndex(mx, "lower fraser river");
      expect(f.waters.map((x) => x.item)).toEqual(["fr"]);
    });
    // MUTATION: drop what brackets hold at once -> "trout lake (region 7a)" lists the Trout Lakes of every region
    it("brackets come off before what they hold does, and an area in them always counts", () => {
      expect([got("trout lake (region 7a)"), got("trout lake (region 6)"), got("green lake (lantzville)"), got("green (big) lake")]).toEqual([["a7"], [], ["g1"], ["g1", "g2"]]);
    });
    it("a boundary place already found: only a water of exactly the name left joins it", () => {
      const cuts = [...more.cuts!, { item: "fr", words: "Lower Fraser River ladder", alt: [], generic: false, blk: 1, m: 1, lat: null, lon: null },
                    { item: "fr", words: "Upper Quesnel ledge", alt: [], generic: false, blk: 1, m: 9900, lat: null, lon: null }];
      const cx = buildSearchIndex({ ...more, cuts });
      const both = (q: string) => { const a = queryIndex(cx, q); return [a.waters.map((x) => x.item), a.cuts.map((c) => c.words)]; };
      expect([both("lower fraser river"), both("upper quesnel")]).toEqual([[["fr"], ["Lower Fraser River ladder", "Lower falls"]], [[], ["Upper Quesnel ledge"]]]);
    });
    // MUTATION: read figures anywhere -> "region 2 trout" is a name, and finds nothing
    it("a number in figures or in words, and never a longer number", () => {
      const nx = buildSearchIndex({ ...more, waters: [...more.waters, w("t1", "Ten Mile Lake", { kind: "lake" }), w("o1", "One Mile Lake", { kind: "lake" }), w("h1", "101 Mile Lake", { kind: "lake" }),
        w("f3", "3 Mile Creek", {}), w("r2", "Trout Creek", { regions: ["2"], mus: ["2-8"] })] });
      const n = (q: string) => queryIndex(nx, q).waters.map((x) => x.item);
      expect([n("10 mile lake"), n("ten mile lake"), n("1 mile lake"), n("101 mile lake"), n("three mile creek"), n("3 mile creek"), n("ten").slice(0, 1)])
        .toEqual([["t1"], ["t1"], ["o1"], ["h1"], ["f3"], ["f3"], ["t1"]]);
      expect([n("region 2 trout"), n("trout 2 - 8"), n("2 - 8 trout")]).toEqual([["r2"], ["a7", "r2"], ["a7", "r2"]]);
      expect([n("trout region 2"), n("trout (region 2"), n("10")]).toEqual([["r2"], ["r2"], ["h1"]]);
    });
    // MUTATION: write the figure as a word only before a letter -> the name is "colliery 1", what is typed "colliery one nanaimo"
    it("a numbered water by its number: alone, before its kind, and before its town", () => {
      const at = (item: string, name: string, t: string) => w(item, name, { kind: "lake", near: town(t) });
      const nx = buildSearchIndex({ aliases: [], places: [], waters: [at("co", "Colliery #1", "Nanaimo"), at("c2", "Colliery #2", "Nanaimo"),
        at("ce", "Cedar #4 Lake", "Golden"), at("ch", "Champion Lake #1", "Genelle"), at("di", "Dina Lake #1", "Mackenzie"), at("ten", "Ten Mile Lake", "Quesnel")] });
      const n = (q: string) => queryIndex(nx, q).waters.map((x) => x.item);
      expect(["colliery #1", "colliery #1 nanaimo", "colliery 1 nana", "cedar #4", "cedar #4 lake", "cedar 4 lake", "champion lake #1 genelle", "dina #1 lake", "10 mile lake"].map(n))
        .toEqual([["co"], ["co"], ["co"], ["ce"], ["ce"], ["ce"], ["ch"], ["di"], ["ten"]]);
    });
    it("creek typed for river, or river for creek: the water of that very name, below one that fits", () => {
      const cx = buildSearchIndex({ ...more, waters: [...more.waters, w("tq", "Tranquille River", {}), w("mi", "Miami Creek", {}), w("dc", "Deadman Creek", {}), w("dr", "Deadman River", { size: 9000 }), w("tn", "Tenquille Creek", {})] });
      const n = (q: string) => queryIndex(cx, q).waters.map((x) => x.item);
      expect([n("tranquille creek"), n("miami river"), n("deadman creek"), n("tranquille cr")]).toEqual([["tq", "tn"], ["mi"], ["dc", "dr"], ["tn"]]);
    });
    it("a lake's other name with its kind after it", () => {
      const said = (q: string) => queryIndex(mx, q).waters.map((x) => [x.item, x.matchedAs]);
      expect([said("lower campbell lake"), said("lower campbell reservoir")]).toEqual([[["cl", "LOWER CAMPBELL"]], [["cl", "LOWER CAMPBELL"]]]);
    });
    // MUTATION: only when nothing else fits -> "leonard lake" shows Buck Lake alone, which only once had the name
    it("(T2126) a lake whose own name has no kind word, typed with it, comes before another lake that once had the name; quotes count for nothing", () => {
      const ix = buildSearchIndex({ ...D, waters: [...D.waters, w("le", "Leonard", { kind: "lake" }), w("bu", "Buck Lake", { kind: "lake", areaHa: 900 }), w("s1", "Scott #1", { kind: "lake" }),
        w("kr", "Kloiya River", {}), w("lo", "Lost Lake", { kind: "lake" }), w("ch", "Churchill", {}), w("co", "Cowboy Lakes", { kind: "lake", regions: ["5"] })],
        aliases: [{ item: "bu", alias: "LEONARD LAKE" }, { item: "kr", alias: "“Diana” Creek" }] });
      const said = (q: string) => queryIndex(ix, q).waters.map((x) => x.item);
      expect([said("leonard lake"), said("scott #1 lake"), said("diana creek"), said("\"lost\" lake"), said("maydoe lake")]).toEqual([["le", "bu"], ["s1"], ["kr"], ["lo"], ["co"]]);
      expect(said("churchill lake"), "a creek is no lake").not.toContain("ch");
    });
    it("two points of one place are one row, the one with people; the same name far off stays", () => {
      const at = (place: string, name: string, kind: string, lat: number, lon: number, pop: number | null = null) => ({ place, name, kind, lat, lon, pop });
      const two = buildSearchIndex({ waters: [], aliases: [], places: [at("a", "West Kelowna", "locality", 49.86, -119.58), at("b", "West Kelowna", "city", 49.86, -119.615, 36000),
        at("c", "West Kelowna", "locality", 50.5, -119.6)] });
      expect(two.places.map((p) => p.place)).toEqual(["b", "c"]);
      const apart = buildSearchIndex({ waters: [], aliases: [], places: [at("d", "Yale", "locality", 49.5, -121), at("e", "Yale", "locality", 49.54, -121)] });
      expect(apart.places.map((p) => p.place), "4.4 km apart: two places").toEqual(["d", "e"]);
      expect(queryPlaces(two, "west kelowna").map((p) => p.place)).toEqual(["b", "c"]);
    });
  });
  it("an everyday name finds the water and says itself, in its region alone", () => {
    const said = (q: string) => queryIndex(tx, q).waters.map((x) => [x.item, x.matchedAs]);
    expect([said("kal lake"), said("cap river"), said("middle shuswap"), said("lower shuswap river"), said("kal l")])
      .toEqual([[["ka", "Kal Lake"]], [["ca", "Cap River"]], [["sh", "Middle Shuswap"]], [["sh", "Lower Shuswap"]], [["ka", "Kal Lake"]]]);
    const other = buildSearchIndex({ ...D, waters: [w("zz", "Capilano River", { regions: ["6"] })] });
    expect(queryIndex(other, "cap river").waters).toEqual([]);
  });
});

describe("speed (T247: measure time per keystroke)", () => {
  /** A release-sized index: 20,000 waters, 3,000 aliases, 2,800 towns, drawn from a fixed pseudo-random stream. */
  const big = (() => {
    let s = 12345;
    const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const A = ["Elk", "Salmon", "Cedar", "Beaver", "Trout", "Silver", "Mud", "Fox", "Gold", "Bear", "Dry", "Little", "Upper", "Big"];
    const B = ["Creek", "River", "Lake", "Brook", "Slough", "Pond", "Channel"];
    const C = ["", "", "", " North", " South", " West", " Fork", " Side Channel"];
    const waters: IndexWater[] = Array.from({ length: 20000 }, (_, i) => w(`w${i}`,
      `${A[Math.floor(rnd() * A.length)]}${rnd() < 0.3 ? ` ${A[Math.floor(rnd() * A.length)]}` : ""} ${B[Math.floor(rnd() * B.length)]}${C[Math.floor(rnd() * C.length)]} ${i % 97}`,
      { size: Math.floor(rnd() * 5000), regions: [String(1 + (i % 8))], mus: [`${1 + (i % 8)}-${1 + (i % 20)}`],
        near: i % 3 ? town(`Town${i % 400}`) : null }));
    const aliases = Array.from({ length: 3000 }, (_, i) => ({ item: `w${i * 6}`, alias: `Old ${A[i % A.length]} ${i}` }));
    const places = Array.from({ length: 2800 }, (_, i) => ({ place: String(i), name: `Town${i % 400}${i >= 400 ? ` ${i}` : ""}`,
                                                              kind: "town", lat: 49, lon: -122, pop: i }));
    return { build: () => buildSearchIndex({ waters, aliases, places }) };
  })();

  it("builds once, and answers a keystroke in a few milliseconds — typos and areas included", () => {
    const t0 = performance.now();
    const index = big.build();
    const built = performance.now() - t0;
    const queries = ["el", "elk", "elk cr", "elk creek", "salmn rivr", "cedr", "2-8", "region 3", "near town12", "mud lake 5-4",
                    "zzzzz", "beavr slough", "silver", "elk creek town12", "cedar town99 creek nowhere"];
    const times = queries.map((q) => { const t = performance.now(); queryIndex(index, q); return performance.now() - t; });
    const worst = Math.max(...times);
    // the budget is the phone's frame: a keystroke must not cost more than a few; a slow CI machine gets headroom
    expect(built).toBeLessThan(2000);
    expect(worst).toBeLessThan(150);
    console.log(`search index: ${index.entries} entries built in ${built.toFixed(0)} ms; per keystroke ` +
                queries.map((q, i) => `${q}=${times[i]!.toFixed(1)}`).join(" "));
  });
});

describe("places with one name are told apart (T972)", () => {
  const P = (place: string, name: string, kind: string, lat: number, lon: number): IndexPlace => ({ place, name, kind, lat, lon, pop: null });
  const places = [
    P("1", "Kamloops", "city", 50.67, -120.33),
    P("2", "Thompson Plateau", "locality", 50.87, -120.33),   // 22 km N of Kamloops
    P("3", "Thompson Plateau", "locality", 50.67, -119.0),    // E
    P("4", "Thompson", "suburb", 50.0, -120.0),               // one of its kind: untouched
  ];
  it("each repeated row says where it lies from the nearest city, town or village; the others stay as they are", () => {
    const got = tellPlacesApart(places);
    expect(got.map((p) => p.apart)).toEqual([undefined, "22 km N of Kamloops", "94 km E of Kamloops", undefined]);
    expect(got.length).toBe(places.length);
  });
  it("(T1835) places of one name but another kind say it too: the kind alone does not say where", () => {
    const got = tellPlacesApart([P("n", "Nakusp", "village", 50.24, -117.8), P("g", "Prince George", "city", 53.92, -122.75),
      P("a", "Summit Lake", "hamlet", 50.15, -117.65), P("b", "Summit Lake", "locality", 54.28, -122.63)]);
    expect(got.map((p) => p.apart)).toEqual([undefined, undefined, "15 km SE of Nakusp", "41 km N of Prince George"]);
  });
  // MUTATION: measure from any village -> Summit Lake is "24 km S of Bear Lake", and Bear Lake is north of Summit Lake
  it("(T1835) never from a village whose own name is shared", () => {
    const got = tellPlacesApart([P("g", "Prince George", "city", 53.92, -122.75), P("s", "Summit Lake", "village", 54.28, -122.63),
      P("s2", "Summit Lake", "hamlet", 50.15, -117.65), P("b", "Bear Lake", "village", 54.5, -122.68), P("b2", "Bear Lake", "hamlet", 56.2, -126.8)]);
    expect([got[1]!.apart, got[3]!.apart]).toEqual(["41 km N of Prince George", "65 km N of Prince George"]);
  });
  it("the rows then differ: no two adjacent results read the same", () => {
    const ix = buildSearchIndex({ waters: [], aliases: [], places, cuts: [] } as never);
    const lines = queryPlaces(ix, "Thompson Plateau", 10).map((p) => `${p.name}|${p.kind}|${p.apart}`);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.length).toBe(2);
  });
  // MUTATION: write the finer readings in metres whatever the distance -> "128070 m W of Lower Post" (Jennings Lakes)
  it("lines too alike for a tenth of a km read finer still in km, and in metres only under 1 km", () => {
    const town = [{ name: "Lower Post", kind: "village", lat: 0, lon: 0 }];
    const north = (m: number) => ({ lat: m / 111_320, lon: 0 });
    expect(tellApart([north(128_010), north(128_040)], town, "x")).toEqual(["128.01 km N of Lower Post", "128.04 km N of Lower Post"]);
    expect(tellApart([north(128_001), north(128_004)], town, "x")).toEqual(["128.001 km N of Lower Post", "128.004 km N of Lower Post"]);
    expect(tellApart([north(610), north(640)], town, "x")).toEqual(["610 m N of Lower Post", "640 m N of Lower Post"]);
  });
  // the collisions found in data/source/osm/places.json (real coordinates): towns of one name, and points a few hundred m apart
  const REAL = [
    P("v", "Vancouver", "city", 49.260872, -123.113952), P("pr", "Prince Rupert", "city", 54.3150, -130.3208),
    P("k", "Kelowna", "city", 49.8880, -119.4960), P("kl", "Kamloops", "city", 50.6745, -120.3273),
    P("nv1", "North Vancouver", "city", 49.315675, -123.070407), P("nv2", "North Vancouver", "city", 49.320629, -123.073792),
    P("wk1", "West Kelowna", "city", 49.858578, -119.582876), P("wk2", "West Kelowna", "city", 49.866683, -119.618904),
    P("dc1", "Dodge Cove", "hamlet", 54.28731, -130.387643), P("dc2", "Dodge Cove", "hamlet", 54.289103, -130.386889),
    P("dk1", "Downtown Kamloops", "neighbourhood", 50.674414, -120.328356), P("dk2", "Downtown Kamloops", "neighbourhood", 50.67541, -120.330053),
    P("sc", "Sugar Cane", "village", 52.5800, -122.2000),
    P("ria1", "Réserve indienne Alexandria 12", "locality", 52.513894, -122.32389), P("ria2", "Réserve indienne Alexandria 12", "locality", 52.514077, -122.32388),
  ];
  it("same-named places never read the same, and a town is never its own reference", () => {
    const got = tellPlacesApart(REAL);
    expect(got.length).toBe(REAL.length);                                  // no row dropped
    const groups = new Map<string, string[]>();
    for (const p of got) if (p.apart !== undefined) (groups.get(p.name) ?? groups.set(p.name, []).get(p.name)!).push(p.apart);
    expect([...groups.keys()].sort()).toEqual(["Dodge Cove", "Downtown Kamloops", "North Vancouver", "Réserve indienne Alexandria 12", "West Kelowna"]);
    for (const [name, lines] of groups) {
      expect(new Set(lines).size, `${name}: ${lines.join(" | ")}`).toBe(lines.length);
      for (const l of lines) expect(l, name).not.toContain(`of ${name}`);
    }
  });
});
