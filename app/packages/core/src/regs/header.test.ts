/**
 * header.ts over hand-built inputs (no store, no golden). The 134-state parity against the golden header is
 * app/conformance/src/regs/header.parity.test.ts (retired, T439).
 */
import { describe, expect, it } from "vitest";
import { headerOf, pagePlaceChips, partLabels, partNameOf, partsOthersOf, placeDrainIds, subtitleOf } from "./header";
import { entryNames, mergeNav, waterGroup, type ItemNavRows } from "../waterNav";
import { setFailureSink } from "../failure";
import type { Choice, PartFacts, RegsInputs } from "./inputs";
import type { Day } from "./model";

const D = (month: number, day: number): Day => ({ month, day });
const ENDS = { mouth: ["Mouth"], cable: ["Cable car crossing"], bridge: ["Bridge"], falls: ["falls"], lake: ["lake"],
               source: ["Source"], c: ["C"], b: ["B"] };
/** A part's facts: its label and its two end TOKENS (`display.ends` above says them); none — the water's name. */
const part = (label: string, lo: string | null, hi: string | null, o: Partial<PartFacts> = {}) =>
  ({ label, lo, hi, runs: "", place: null, ...o }) as unknown as PartFacts;
const choice = (parts: number[], text: string, sections: number, closed = false) =>
  ({ parts, text, sections, closed, heading: "" }) as Choice;
function inputs(o: { parts?: (PartFacts | null)[]; choices?: Choice[]; partIx?: number; day?: Day; weekday?: string;
                     name?: string; kind?: string; sections?: number; partSections?: number[]; unnamed?: boolean } = {}): RegsInputs {
  const parts = o.parts ?? [part("From the mouth up to the falls", "mouth", "falls", { runs: "From the mouth up to the falls" }),
                            part("From the falls up to the lake", "falls", "lake", { runs: "From the falls up to the lake" })];
  return {
    day: o.day ?? D(10, 10), weekday: o.weekday ?? "Saturday", partIx: o.partIx ?? 0,
    item: o.unnamed ? null : { id: "gnis:1", name: o.name ?? "Test River", kind: o.kind ?? "stream", sections: o.sections ?? 9,
      parts, partSections: o.partSections ?? parts.map(() => 3),
      picker: o.choices === undefined ? { choices: [choice([0], "From the mouth up to the falls", 4), choice([1], "Upper river", 5)], headed: false }
        : o.choices.length ? { choices: o.choices, headed: false } : null },
    place: o.unnamed ? { label: "Region 5", name: "Unnamed stream" } : null,
    // (T517) the release's `display.ends`: what a part's end tokens say
    statics: { ends: ENDS },
    // a keyed, non-tidal part (the rule key's own fields this file reads)
    key: { kind: o.kind ?? "stream", tidal: false },
  } as unknown as RegsInputs;
}
const today = D(10, 10);

describe("subtitleOf (page v36's subtitle)", () => {
  it("several parts: the choice's sections, then the part's runs", () => {
    expect(subtitleOf(inputs())).toBe("stream · 4 sections · From the mouth up to the falls");
  });
  it("a place before the runs; runs cut at 150 characters with an ellipsis", () => {
    const long = "word ".repeat(40).trim();
    expect(subtitleOf(inputs({ parts: [part("a", null, null, { place: "Upstream of X", runs: long }), part("b", null, null)] })))
      .toBe(`stream · 4 sections · Upstream of X · ${long.slice(0, 150).replace(/\s+\S*$/, "")}…`);
  });
  it("a closed choice of stretches: 'closed all year'; one part: the part's sections, no tail; 1 section", () => {
    expect(subtitleOf(inputs({ choices: [choice([0, 1], "Closed all year · 2 stretches", 8, true)] }))).toBe("stream · 8 sections · closed all year");
    expect(subtitleOf(inputs({ parts: [part("Whole water", null, null)], choices: [], kind: "lake", partSections: [1] }))).toBe("lake · 1 section");
  });
  it("an OPEN choice of two stretches says the part's runs; a one-part water counts its own sections, not its choice's", () => {
    expect(subtitleOf(inputs({ choices: [choice([0, 1], "Both stretches", 8)] }))).toBe("stream · 8 sections · From the mouth up to the falls");
    expect(subtitleOf(inputs({ parts: [part("Whole water", null, null)], choices: [choice([0], "Whole water", 7)], partSections: [1] })))
      .toBe("stream · 1 section");
  });
});

describe("partLabels (prototype hereLabel / shortLabel)", () => {
  it("the subtitle says the long label: full = long; short = the first part's name (`partNameOf`)", () => {
    expect(partLabels(inputs())).toEqual({ full: "From the mouth up to the falls", short: "Mouth → falls" });
  });
  it("the subtitle does not say it: full = the part's name too — no stored label stands in (T517)", () => {
    expect(partLabels(inputs({ partIx: 1 }))).toEqual({ full: "falls → lake", short: "falls → lake" });
    const p = inputs({ partIx: 1, parts: [part("a", null, null), part("b", "b", "c", { runs: "the runs" })] });
    expect(partLabels(p)).toEqual({ full: "B → C", short: "B → C" });
  });
  it("no picker: the part's name; no ends — the water's name, so the slot is empty (T16)", () => {
    const one = inputs({ parts: [part("Mouth to source", "mouth", "source")], choices: [] });
    expect(partLabels(one)).toEqual({ full: "Mouth → Source", short: "Mouth → Source" });
    expect(headerOf(one, { today, status: "open" }).place).toEqual({ full: "Mouth → Source", short: "Mouth → Source" });
    const lake = inputs({ parts: [part("Whole lake", null, null)], choices: [], kind: "lake" });
    expect([partLabels(lake), headerOf(lake, { today, status: "open" }).place]).toEqual([
      { full: "Test River", short: "Test River" }, null]);
    expect(partLabels(inputs({ unnamed: true }))).toBeNull();
  });
  // (T1140, owner 2026-11-25: "\"<water> outside B.C.\" (Recommended)") it was said as its bare water
  it("an unkeyed part (no facts: outside B.C.) is '<water> outside B.C.'; a part the water lacks throws", () => {
    expect(partLabels(inputs({ parts: [part("a", "mouth", "falls"), null], choices: [], partIx: 1 })))
      .toEqual({ full: "Test River outside B.C.", short: "Test River outside B.C." });
    expect(() => partLabels(inputs({ choices: [], partIx: 5 }))).toThrow("regs: gnis:1 has no part 5");
  });
});

describe("(T517) a part is said as the water's map names the entry holding it (one name, every screen)", () => {
  // (T517, owner 2026-11-09) each piece ships its two end tokens and no short: its own name is composed (`spanName`)
  const pieces = [part("From the mouth up to the bridge", "mouth", "cable"), part("From the mouth up to the bridge", "cable", "bridge")];
  // the map's names (`@app/core` `entryNames` over `mergeNav(group, live salmon key)`): the live salmon reads the two
  // pieces alike (one entry, the run's name), or apart (two entries, each by its own ends)
  const joined = new Map([[0, "Mouth → Bridge"], [1, "Mouth → Bridge"]]);
  const apart = new Map([[0, "Mouth → Cable car crossing"], [1, "Cable car crossing → Bridge"]]);
  it("no picker: either piece of a joined entry says the entry's name, in the header's place slot whole", () => {
    for (const partIx of [0, 1])
      expect(headerOf(inputs({ parts: pieces, choices: [], partIx }), { today, status: "open", names: joined }).place)
        .toEqual({ full: "Mouth → Bridge", short: "Mouth → Bridge" });
  });
  it("the Dean's part 6 shape: a piece the live salmon keeps apart says its OWN entry's name, never the run's", () => {
    expect(headerOf(inputs({ parts: pieces, choices: [], partIx: 1 }), { today, status: "open", names: apart }).place)
      .toEqual({ full: "Cable car crossing → Bridge", short: "Cable car crossing → Bridge" });
  });
  it("before the map's group is read (no names): each piece by its own ends (the one name function), as the map lists it unjoined", () => {
    expect(headerOf(inputs({ parts: pieces, choices: [], partIx: 1 }), { today, status: "open" }).place)
      .toEqual({ full: "Cable car crossing → Bridge", short: "Cable car crossing → Bridge" });
  });
  it("one choice holding both pieces, joined on the map: the joined entry's name", () => {
    expect(partLabels(inputs({ parts: pieces, choices: [choice([0, 1], "Lower river", 8)], partIx: 1 }), joined))
      .toEqual({ full: "Mouth → Bridge", short: "Mouth → Bridge" });
  });
  // (T700, owner phone 2026-11-13, Capilano River part 3 of 3) one picker choice holds two parts the map lists apart —
  // closed all year below AND above Capilano Lake: the header named the CHOICE'S FIRST part ("Cable Pool Bridge
  // footbridge → Capilano Lake outlet") on the page of the part above the lake ("Capilano Lake → Source")
  it("(T700) one choice of two parts the map lists apart: each part's page says ITS OWN entry's name, never the first's", () => {
    const capilano = [part("From the Cable Pool Bridge footbridge up to the Capilano Lake outlet", "cable", "lake"),
                      part("From Capilano Lake up to the top of the river", "lake", "source")];
    const closed = [choice([0, 1], "Closed all year · 2 stretches", 10, true)];
    const map = new Map([[0, "Cable car crossing → lake outlet"], [1, "lake → Source"]]);
    for (const [partIx, own] of [[0, "Cable car crossing → lake outlet"], [1, "lake → Source"]] as const) {
      expect(headerOf(inputs({ parts: capilano, choices: closed, partIx }), { today, status: "closed", names: map }).place)
        .toEqual({ full: own, short: own });
      // before the map's group is read: the part's own ends, never the choice's first part's
      expect(partLabels(inputs({ parts: capilano, choices: closed, partIx }))!.short)
        .toBe(partIx === 0 ? "Cable car crossing → lake" : "lake → Source");
    }
  });
});

describe("headerOf", () => {
  it("today: 'Today' + the date; another day: its weekday; the dot from the strip's status", () => {
    const h = headerOf(inputs(), { today, status: "open" });
    expect([h.name, h.dayWord, h.date, h.dateAria, h.dot]).toEqual(["Test River", "Today", "Oct 10", "Today Oct 10, change date", "open"]);
    const h2 = headerOf(inputs({ day: D(6, 15), weekday: "Monday" }), { today, status: "closed" });
    expect([h2.dayWord, h2.date, h2.dot]).toEqual(["Mon", "Jun 15", "closed"]);
    expect(["tidal", "outside", "unknown"].map((s) => headerOf(inputs(), { today, status: s as "tidal" }).dot))
      .toEqual(["faint", "faint", "faint"]);
  });
  it("(owner call 3: T71 Map, T150 Parts) the header has no action — a water of many parts keeps only its part's name", () => {
    // the whole VM: no `action` key at all (a Parts or Map button coming back is a new key here and fails this)
    expect(headerOf(inputs(), { today, status: "open" })).toEqual({
      name: "Test River", dayWord: "Today", date: "Oct 10", dateAria: "Today Oct 10, change date", dot: "open",
      place: { full: "From the mouth up to the falls", short: "Mouth → falls" },
      tabs: [{ tab: "keep", label: "Keep" }, { tab: "gear", label: "Gear" }, { tab: "methods", label: "Methods" },
             { tab: "licence", label: "Licence" }] });
    // one part, a picker of one choice, an old caller's `canMap`: still no action key
    for (const inp of [inputs({ parts: [part("Whole water", null, null)], choices: [] }),
                       inputs({ parts: [part("Whole water", null, null)], choices: [choice([0], "Whole water", 1)] })])
      expect(Object.keys(headerOf(inp, { today, status: "open" }))).not.toContain("action");
    expect(Object.keys(headerOf(inputs(), { today, status: "open", canMap: true } as Parameters<typeof headerOf>[1])))
      .toEqual(["name", "dayWord", "date", "dateAria", "dot", "place", "tabs"]);
  });
  it("a label that is the water's own name leaves the slot empty", () => {
    const h = headerOf(inputs({ name: "Kootenay Lake — Lower West Arm", parts: [part("x", null, null), part("y", "b", "c")] }),
                       { today, status: "open" });
    expect(h.place).toBeNull();
  });
  it("a one-part water: the label slot is empty only when the label is the water's name", () => {
    const h = headerOf(inputs({ name: "Wilkes Creek", parts: [part("Wilkes Creek", null, null)], choices: [] }),
                       { today, status: "open" });
    expect(h.place).toBeNull();
  });
  it("an unnamed section: the place's name, no label (D11); always the four tabs", () => {
    const h = headerOf(inputs({ unnamed: true }), { today, status: "open" });
    expect([h.name, h.place, h.tabs.map((t) => `${t.tab}:${t.label}`)]).toEqual(["Unnamed stream", null,
      ["keep:Keep", "gear:Gear", "methods:Methods", "licence:Licence"]]);
  });
  it("(T53) an unnamed section that flows into a named water: the label slot says which — a stream is its tributary", () => {
    const of = (kind: string | null, downstream: string | null | undefined, unnamed = true) => {
      const inp = { ...inputs({ unnamed }), key: kind === null ? null : { kind } } as unknown as RegsInputs;
      return headerOf(inp, { today, status: "open", downstream }).place;
    };
    expect([of("stream", "Eve River"), of("lake", "Salmon River"), of("wetland", "Fraser River"), of(null, "Eve River"),
            of("stream", null), of("stream", undefined)]).toEqual([
      { full: "Tributary of Eve River", short: "Tributary of Eve River" },
      { full: "Flows into Salmon River", short: "Flows into Salmon River" },
      { full: "Flows into Fraser River", short: "Flows into Fraser River" },
      { full: "Flows into Eve River", short: "Flows into Eve River" },
      null, null]);
    // a named water's label slot is its part's, never the downstream water's
    expect([of("stream", "Eve River", false), of("stream", null, false)]).toEqual([
      { full: "From the mouth up to the falls", short: "Mouth → falls" },
      { full: "From the mouth up to the falls", short: "Mouth → falls" }]);
  });
});

// (T1140, owner 2026-11-25: /water/squamish-river opened "Closed all year" on one of its parts, and nothing said it was
// one part; then: "there should be no partt x of n nameas anywhewre in the app") THE HEAD NAMES THE PART (its place row)
// and, where other parts have other rules, says so in one line; it never numbers a part
describe("(T1140) headerOf: the line to the other parts, never a count", () => {
  const side = [part("2 side channels, joining 11.6 km from the mouth", null, null), part("From the tidal boundary up to the top of the river", "mouth", "source")];
  const sq = (partIx: number) => inputs({ name: "Squamish River", parts: side, choices: [], partIx });
  const differ = new Map([[0, { differs: true }], [1, { differs: true }]]);
  it("a part whose water has other parts with other rules: the line, and no number anywhere in the head", () => {
    const h = headerOf(sq(1), { today, status: "open", places: differ });
    expect([h.others, h.place?.short]).toEqual(["Other parts of this water have different rules", "Mouth → Source"]);
    expect(/\bpart \d+ of \d+\b/i.test(JSON.stringify(h))).toBe(false);
  });
  it("a part whose others share its rules: no line", () => {
    const same = new Map([[0, { differs: false }], [1, { differs: false }]]);
    expect(Object.keys(headerOf(sq(1), { today, status: "open", places: same }))).not.toContain("others");
  });
  // (owner 2026-11-25 evening: "Drop the repeat (Recommended)") under the water's name, a part named "<water> <words>"
  it("a part named '<water> <words>' is shown by its words under the water's name; the full name is the screen reader's", () => {
    const names = new Map([[0, "Squamish River inside Baynes Island Ecological Reserve"], [1, "Mouth → Source"]]);
    const h = headerOf(sq(0), { today, status: "closed", names });
    expect([h.name, h.place]).toEqual(["Squamish River", { full: "Inside Baynes Island Ecological Reserve",
      short: "Inside Baynes Island Ecological Reserve", aria: "Squamish River inside Baynes Island Ecological Reserve" }]);
    // a part named by its ends is exactly as it was: no `aria` key at all
    expect(headerOf(sq(1), { today, status: "open", names }).place).toStrictEqual({ full: "Mouth → Source", short: "Mouth → Source" });
  });
  it("a part with no ends of a water of several is said by the release's own words for it (before the map is read too)", () => {
    const own = [part("x", null, null, { runs: "Side channel, joining 12 km from the mouth" }), part("From the mouth", "mouth", "source")];
    expect(headerOf(inputs({ name: "Comox Creek", parts: own, choices: [], partIx: 0 }), { today, status: "closed" }).place)
      .toEqual({ full: "Side channel, joining 12 km from the mouth", short: "Side channel, joining 12 km from the mouth" });
  });
  it("a part with no facts that is not tidal is outside B.C.: '<water> outside B.C.'", () => {
    const out = inputs({ name: "Kettle River", parts: [part("From the mouth", "mouth", "source"), null], choices: [], partIx: 1 });
    // under the water's name, by its words ("Drop the repeat"); the full name is the screen reader's
    expect(headerOf(out, { today, status: "outside" }).place).toEqual({ full: "Outside B.C.", short: "Outside B.C.", aria: "Kettle River outside B.C." });
    const tidal = { ...out, tidalPart: true } as typeof out;
    expect(headerOf(tidal, { today, status: "tidal" }).place).toBeNull();
  });
  it("A WATER OF ONE PART (no places, or a map of one entry) keeps its header exactly: no new key at all", () => {
    const one = inputs({ parts: [part("Whole river", null, null)], choices: [], partIx: 0 });
    const before = headerOf(one, { today, status: "open" });
    expect(headerOf(one, { today, status: "open", places: new Map() })).toStrictEqual(before);
    expect(headerOf(one, { today, status: "open", places: null })).toStrictEqual(before);
    expect(Object.keys(before)).not.toContain("others");
  });
  it("a KEYED page's part the map's places do not hold: no line, never a throw (it is drawn), and REPORTED once", () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const missing = new Map([[0, { differs: true }]]);
      expect(headerOf(sq(1), { today, status: "open", places: missing }).others).toBeUndefined();
      expect(partsOthersOf(sq(1), missing)).toBeNull();                          // the same defect again: reported once
      expect(got.map(String)).toEqual(["Error: regs header: the map lists no part 1 of gnis:1"]);
    } finally { undo(); }
  });
  it("a TIDAL stretch or a part outside B.C. (never in the map's list): no line, no throw, nothing reported", () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const listed = new Map([[0, { differs: true }]]);
      const tidal = { ...sq(1), tidalPart: true } as RegsInputs;
      const tidalKey = { ...sq(1), key: { kind: "stream", tidal: true } } as unknown as RegsInputs;
      const outside = { ...sq(1), key: null } as RegsInputs;
      expect([partsOthersOf(tidal, listed), partsOthersOf(tidalKey, listed), partsOthersOf(outside, listed)]).toEqual([null, null, null]);
      expect(headerOf(tidal, { today, status: "tidal", places: listed }).others).toBeUndefined();
      expect(got).toEqual([]);
    } finally { undo(); }
  });
});

// (T1191) SEO and a page before its map is read name a part with NO map names: where the release ships the place facts,
// the one place composer over the water's unjoined parts (tidal pieces out), with each part's km span.
// MUTATION: return null first in `composedName` -> the eco reserve parts read by their ends; keep the tidal piece ->
// the one-part water gains a locator ("Mouth → Source").
describe("(T1191) partNameOf with no map names composes the unjoined parts", () => {
  const AREAS = { "er:s": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" } } as const;
  const f = (x: object = {}) => ({ v: 1, shape: "stem", ch: 0, areas: [], why: [], rb: { lo: null, hi: null }, ...x });
  const ins = f({ areas: [{ a: "er:s", in: "whole", binds: "closes" }], why: [{ kind: "area", a: "er:s" }] });
  const page = (parts: (PartFacts | null)[], facts: object[], partIx: number) =>
    ({ ...inputs({ parts, partIx, name: "Skeena River" }),
       partPlace: { fact: facts[partIx], areas: AREAS, parts: new Map(facts.map((x, k) => [k, x])) } }) as unknown as RegsInputs;
  it("alike parts by their km; the names are the composer's", async () => {
    const { partNameOf } = await import("./header");
    const inp = page([part("", "mouth", "b", { km: 63.5 }), part("", "b", "b", { km: 66.6 }), part("", "b", "b", { km: 72.25 })],
                     [f(), ins, ins], 1);
    expect([0, 1, 2].map((k) => partNameOf(inp, k, null))).toEqual(["Mouth → B", "Inside Skeena River Eco Reserve (km 63.5–66.6)",
                                                                    "Inside Skeena River Eco Reserve (km 66.6–72.3)"]);
  });
  it("a tidal piece is left out, as the map leaves it: a water of one other part is its own name (no locator)", async () => {
    const { partNameOf } = await import("./header");
    const inp = page([part("", "mouth", "source", { km: 10 }), null], [f(), f({ shape: "tidal" })], 0);
    expect(partNameOf(inp, 0, null)).toBe("Skeena River");
  });
});

// (T1191) THE SUBTITLE ON THE COMPOSER: where the release ships the place facts, the part is said by its composed name
// (`partNameOf`, no map joins), never Python's `place` and `runs`; a release without them reads exactly as before.
// MUTATION (run 2026-12-08): disable the `inp.partPlace?.parts` branch in `subtitleOf` -> the faceted page reads Python's
// words and the first and third tests fail; take that branch with no facts (`else if (dp)`) -> 7 tests fail, the
// older-release one and the original subtitle tests among them.
describe("(T1191) subtitleOf on the place composer", () => {
  const AREAS = { "er:s": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" } } as const;
  const f = (x: object = {}) => ({ v: 1, shape: "stem", ch: 0, areas: [], why: [], rb: { lo: null, hi: null }, ...x });
  const ins = f({ areas: [{ a: "er:s", in: "whole", binds: "closes" }], why: [{ kind: "area", a: "er:s" }] });
  const parts = [part("From the mouth up to the falls", "mouth", "falls", { runs: "From the mouth up to the falls", place: "Upstream of X" }),
                 part("From the falls up to the lake", "falls", "lake", { runs: "From the falls up to the lake" })];
  const faceted = (facts: object[], partIx: number) =>
    ({ ...inputs({ parts, partIx }), partPlace: { fact: facts[partIx], areas: AREAS, parts: new Map(facts.map((x, k) => [k, x])) } }) as unknown as RegsInputs;
  it("the part's composed name, Python's place and runs not said", () => {
    expect(subtitleOf(faceted([f(), f()], 0))).toBe("stream · 4 sections · Mouth → falls");
    expect(subtitleOf(faceted([f(), ins], 1))).toBe("stream · 5 sections · Inside Skeena River Eco Reserve");
  });
  it("a release without the facts reads exactly as before", () => {
    expect(subtitleOf(inputs({ parts }))).toBe("stream · 4 sections · Upstream of X · From the mouth up to the falls");
  });
  it("partLabels: the choice's words are the full label only where the subtitle says them", () => {
    // the subtitle now says the composed name, never the choice's words, so the place row says the one name
    expect(partLabels(faceted([f(), f()], 0))).toEqual({ full: "Mouth → falls", short: "Mouth → falls" });
  });
});

// (T1191, owner P3: "area names plus ranked chips") THE PAGE'S PLACE CHIPS: the part's, or the span the map joined; closed
// all year only where every piece is; a side part names the water it drains to; none in a release without the facts.
// MUTATION (run 2026-12-08, each fails the test named): `ix.some` for `ix.every` in `pageFact` -> the joined open + closed
// span says "Closed all year" (second); `[inp.partIx]` always for `ix` -> the joined span keeps "Creston Valley WMA rules"
// whole (second); the fact's `why` emptied before `placeChips` -> "Drains to Powell Lake" is missing (third).
describe("(T1191) pagePlaceChips", () => {
  const AREAS = {
    "er:s": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" },
    "wma:c": { kind: "wma", long: "Creston Valley Wildlife Management Area", short: "Creston Valley WMA" },
    "pp:s": { kind: "provincial_park", long: "Strathcona Park", short: "Strathcona Park" },
  } as const;
  const f = (x: object = {}) => ({ v: 1, shape: "stem", ch: 0, areas: [], why: [], rb: { lo: null, hi: null }, ...x });
  const page = (facts: object[], partIx: number, closed: boolean[] = facts.map(() => false)) =>
    ({ ...inputs({ parts: facts.map((_x, k) => part("", k ? "falls" : "mouth", k ? "lake" : "falls", { closed_all_year: closed[k] })), partIx }),
       partPlace: { fact: facts[partIx], areas: AREAS, parts: new Map(facts.map((x, k) => [k, x])) } }) as unknown as RegsInputs;
  const nm = (id: string) => ({ "gnis:9": "Powell Lake" }[id] ?? `?${id}`);
  const text = (inp: RegsInputs, pieces: number[] | null = null) => pagePlaceChips(inp, pieces, nm).map((c) => c.text);
  it("the part's own: closed by an area first, then wholly in a park", () => {
    const p = page([f({ areas: [{ a: "pp:s", in: "whole", binds: null }, { a: "er:s", in: "whole", binds: "closes" }] }), f()], 0, [true, false]);
    expect(text(p)).toEqual(["Closed: Skeena River Eco Reserve", "In Strathcona Park"]);
  });
  it("a joined span: an area whole in one piece only is 'partly in'; closed all year only where every piece is", () => {
    const p = page([f({ areas: [{ a: "wma:c", in: "whole", binds: "rules" }] }), f()], 0, [true, false]);
    expect(text(p)).toEqual(["Closed all year", "Creston Valley WMA rules"]);
    expect(text(p, [0, 1])).toEqual(["Partly in Creston Valley WMA"]);
  });
  it("a side part says the water it drains to (the name asked by id); a release without the facts: none", () => {
    const p = page([f(), f({ shape: "side", ch: 2, why: [{ kind: "drains", w: "gnis:9" }] })], 1);
    expect(placeDrainIds(p, null)).toEqual(["gnis:9"]);
    expect(text(p)).toEqual(["Drains to Powell Lake"]);
    expect(pagePlaceChips(inputs(), null, nm)).toEqual([]);
  });
});

// (T1612) THE HEADER AND THE WATER MAP NAME A PART FROM THE SAME LIST OF ENTRIES. The map names the entries `mergeNav` has
// joined; the header's subtitle said the raw parts' names (no names handed down), so two pieces joined into one entry inside an
// area read "Inside <area> (km 63.5–66.6)" in the subtitle and "Inside <area>" on the map. Both now go through `nameEntries`,
// and the subtitle reads the map's names where it has them. MUTATION: have `subtitleOf` read `partNameOf(inp, partIx, null)` (ignore the names) -> the joined parts' subtitle reads
// the km name and the first test fails.
describe("(T1612) a join that changes the count reads one name in the header and on the map", () => {
  const AREAS = { "er:s": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" } } as const;
  const f = (x: object = {}) => ({ v: 1, shape: "stem", ch: 0, areas: [], why: [], rb: { lo: null, hi: null }, ...x });
  const ins = f({ areas: [{ a: "er:s", in: "whole", binds: "closes" }], why: [{ kind: "area", a: "er:s" }] });
  const facts = [f(), ins, ins];
  const kms = [63.5, 66.6, 72.25] as const;
  const spans = [[0, 63.5], [63.5, 66.6], [66.6, 72.25]] as const;
  const toks = [["mouth", "b"], ["b", "b"], ["b", "b"]] as const;
  const rows = (): ItemNavRows => {
    const parts = facts.map((place, partIx) => ({ partIx, label: "", lo: toks[partIx]![0], hi: toks[partIx]![1], grp: partIx === 0 ? 0 : 1, run: 0,
                                                    place, km: spans[partIx] }));
    return { ord: 1, item: "gnis:1", name: "Skeena River", kind: "stream", tidal: [], parts,
      geo: parts.map((p) => ({ partIx: p.partIx, box: [p.partIx, 0, p.partIx + 1, 1] as const, mid: [p.partIx + 0.5, 0.5] as const })),
      marks: [{ lon: 1, lat: 0.5, token: "b", down: 0, up: [1] }, { lon: 2, lat: 0.5, token: "b", down: 1, up: [2] }],
      sections: parts.map((p) => ({ sid: p.partIx + 1, partIx: p.partIx })), exit: null } as unknown as ItemNavRows;
  };
  const page = (partIx: number): RegsInputs =>
    ({ ...inputs({ parts: kms.map((km, k) => part("", toks[k]![0], toks[k]![1], { km })), partIx, name: "Skeena River",
                   choices: [choice([0], "Lower", 3), choice([1, 2], "Inside the reserve", 6)] }),
       partPlace: { fact: facts[partIx], areas: AREAS, parts: new Map(facts.map((x, k) => [k, x])) } }) as unknown as RegsInputs;

  it("the joined entry is one name on the map, and the header says it where it is handed the map's names", () => {
    const joined = mergeNav(waterGroup([rows()], ENDS, AREAS as never), () => "closed");
    expect(joined.parts.map((p) => p.pieces)).toEqual([[0], [1, 2]]);
    const names = entryNames(joined, "gnis:1");
    expect([0, 1, 2].map((k) => names.get(k))).toEqual(["Mouth → B", "Inside Skeena River Eco Reserve", "Inside Skeena River Eco Reserve"]);
    for (const k of [1, 2]) {
      expect(partLabels(page(k), names)).toEqual({ full: "Inside Skeena River Eco Reserve", short: "Inside Skeena River Eco Reserve" });
      expect(subtitleOf(page(k), names)).toBe("stream · 6 sections · Inside Skeena River Eco Reserve");
    }
  });
  it("with no reading nothing joins: map and header both name the raw parts, by km", () => {
    const g = waterGroup([rows()], ENDS, AREAS as never);
    const names = entryNames(g, "gnis:1");
    const raw = [0, 1, 2].map((k) => partNameOf(page(k), k, null));
    expect(raw).toEqual(["Mouth → B", "Inside Skeena River Eco Reserve (km 63.5–66.6)", "Inside Skeena River Eco Reserve (km 66.6–72.3)"]);
    expect([0, 1, 2].map((k) => names.get(k))).toEqual(raw);
  });
});
