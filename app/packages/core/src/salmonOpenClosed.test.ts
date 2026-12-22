/**
 * SALMON OPEN OR CLOSED, over an invented salmon file (no golden, no release): the answers a page gives where two of its
 * facts meet. Each is asked through the function the card or the map reads.
 * MUTATION (one test each): `strictestIx` `a.s === "open" && b.s === "open"` -> `true` (closed + open reads open);
 * `salmonCard` `u.d || shut(u.chain)` -> `true` (an open part of a closed region is never said); `inWindow` `day <= b!` ->
 * `true` (a size outlives its season); `notesOf` without `v.n` (the notice behind a limit is not named); `chains.every(…tbdOn…)`
 * -> `some` (a row the app could not read is said to be DFO's "to be determined").
 */
import { describe, expect, it } from "vitest";
import { salmonCard, type SalmonFacts } from "./salmon";
import { composeChain, type SalmonFeed, type SalmonFeedTables } from "./salmonFeed";

const V = [
  { s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 },
  { s: "closed", t: "No fishing for chinook" },
  { s: "release", t: "Catch and release" },
  { s: "check", t: "Dates unparsed — check DFO: 2 per day" },
  { s: "open", t: "4 per day (Sep 1–Dec 31)" },
  { s: "open", t: "2 per day (Sep 1–Dec 31)", n: "FN0939",
    tree: { by: 0, children: [], id: "t1", n: 2, node: "tier", says: "2 a day", species: ["CO"], tier: "count" } },
  { s: "check", t: "To be determined (Apr 1–Mar 31)" },
  { s: "closed", t: "There is no fishing for salmon in Region 4 until further notice.", c: "4:closed:a" },
] as const;
const [NOT_LISTED, CLOSED, RELEASE, CHECK, OPEN, OPEN_BY_NOTICE, TBD, REGION_SHUT] = [0, 1, 2, 3, 4, 5, 6, 7] as const;
/** one species' year on one verdict; the file's five species in order: chinook, coho, sockeye, pink, chum */
const all = (v: number) => [0, v];
const five = (o: { ch?: number; co?: number; so?: number } = {}) =>
  [all(o.ch ?? NOT_LISTED), all(o.co ?? NOT_LISTED), all(o.so ?? NOT_LISTED), all(NOT_LISTED), all(NOT_LISTED)];
const OCT10 = new Date(2026, 9, 10);

describe("one place in two DFO regions: the stricter region speaks", () => {
  const feed = (a: number, b: number) => ({ format: "", at: "", regions: {}, verdicts: V, gears: [], locs: {
    "4:a": { r: "4", sp: five({ ch: a }), g: [0, -1] }, "8:b": { r: "8", sp: five({ ch: b }), g: [0, -1] } } }) as unknown as SalmonFeed;
  /** the chinook verdict of the two regions' chain, either region first */
  const chinook = (a: number, b: number) => {
    const t = { verdicts: [...V], gears: [] } as unknown as SalmonFeedTables;
    const c = composeChain(["4:a", "8:b"], feed(a, b), [], false, [[0], [1]], t);
    return t.verdicts[c.sp[0]![1]!];
  };
  it.each([["closed and open", CLOSED, OPEN], ["catch and release and open", RELEASE, OPEN], ["a row to check and open", CHECK, OPEN],
           ["closed and catch and release", CLOSED, RELEASE]] as const)("%s: never the looser one", (_name, strict, loose) => {
    expect([chinook(strict, loose), chinook(loose, strict)]).toEqual([V[strict], V[strict]]);
  });
});

/** an invented file: chain 0 is the unlisted one, the page's section `n` is on chain `n` */
const facts = (chains: object[], more: object = {}, region: object = {}): SalmonFacts => {
  const chain = (o: object) => ({ r: ["4"], w: "Test River", l: ["4:test"], sp: five(), g: [0, -1], m: [0, 3], ...o });
  const payload = { format: "salmon/4", credit: "DFO", default: 0, verdicts: V, gears: [], unmapped: [],
    regions: { "4": { name: "Kootenays", asof: "2026-08-01", url: "https://dfo.example/4", shared: [], sizes: [], notes: [], ...region } },
    scopes: { "4": { test: ["gnis:1"] } },
    p: { "4:test": { r: "4", water: "Test River" }, "4:up": { r: "4", water: "Test River", sec: "above the bridge" } },
    chains: [chain({ r: [], w: "", l: [] }), ...chains.map(chain)], ...more };
  return { handles: "x", chains: payload.chains.length, payload, loaded: [], chainOf: (sid: number) => sid } as unknown as SalmonFacts;
};
const page = (sids: number[], item: string | null = "gnis:1") => ({ sids, item });
const row = (f: SalmonFacts, sids: number[], label: string, on = OCT10) => salmonCard(f, page(sids), on).rows.find((r) => r.label === label)!;

describe("a region closed to salmon with one part of the water open", () => {
  const note = { id: "4:closed:a", k: "closed", t: V[REGION_SHUT].t, fold: "closure" };
  const shut = Array.from({ length: 5 }, () => all(REGION_SHUT));
  const water = (part: number) => facts(
    [{ sp: shut, c: ["4:closed:a"], u: ["4:up"] }, { l: ["4:up"], w: "Test River above the bridge", sp: five({ co: part }), m: [0, 1], n: [0, 1] }],
    { unmapped: [{ items: ["gnis:1"], r: "4", w: "Test River — above the bridge", chain: 2 }] }, { notes: [note] });
  it("says the open part is there", () => {
    const card = salmonCard(water(OPEN), page([1]), OCT10);
    expect([card.headline, card.caveat?.title, card.caveat?.items.map((i) => i.where)])
      .toEqual(["Closed today · open in part", "Closed today · open in part", ["Where: Test River — above the bridge"]]);
  });
  it("says closed, and nothing more, on the water with no other part", () => {
    const card = salmonCard(facts([{ sp: shut, c: ["4:closed:a"] }], {}, { notes: [note] }), page([1]), OCT10);
    expect(card.headline).toBe("Closed today");
  });
});

describe("a size the region's page gives for one season", () => {
  const SEP1 = 244, NOV30 = 334;
  const sizes = [{ sp: ["CO"], w: ["test"], min: { min_cm: 62 }, on: [[SEP1, NOV30]] }, { sp: ["CO"], min: { min_cm: 30 } }];
  const size = (on: Date) => row(facts([{ sp: five({ co: OPEN_BY_NOTICE }) }], {}, { sizes }), [1], "Coho", on).sizes;
  it("holds in its season, and not after its last day", () => {
    expect([OCT10, new Date(2026, 10, 30), new Date(2026, 11, 1), new Date(2026, 11, 15)].map(size)).toEqual([62, 62, 30, 30]
      .map((cm) => `Sizes (DFO): coho ${cm} cm or more to keep`));
  });
});

describe("what a salmon row says of DFO's own words", () => {
  it("names the fishery notice its limit comes from", () => {
    expect(row(facts([{ sp: five({ co: OPEN_BY_NOTICE }) }]), [1], "Coho").notes).toEqual(["2 per day (Sep 1–Dec 31) · FN0939"]);
  });
  it("says 'to be determined' only where DFO says it on every stretch of the page", () => {
    const f = facts([{ sp: five({ so: TBD }) }, { sp: five({ so: CHECK }) }]);
    expect([[1], [2], [1, 2]].map((sids) => row(f, sids, "Sockeye").statusLabel))
      .toEqual(["To be determined", "Check DFO", "Check DFO"]);
  });
});
