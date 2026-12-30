/**
 * caveats.ts, store-free, over hand-built inputs (real rule rows from testing/ruleRows.ts where a rule's words matter).
 * No v38 state draws a boat-only or not-today in-part block, or the timed (b)/(c) items — they are
 * pinned here. The 134-state parity against the golden is app/conformance/src/regs/caveats.parity.test.ts (retired, T439).
 */
import { describe, expect, it } from "vitest";
import type { Moment } from "../answers.generated";
import type { HydRes } from "./card";
import {
  anglerOf, answerTxt, barredOf, caveatsOf, closedAtDayHours, closesAtNoon, closedToAgeYear, daysTxt, gearInPart, inPartOf, KEEP_FAMS, mayNotBeForAll, momentTxt, oneBarred, openNotForAll, partClosedOf,
  placeRulesOf, sideOf, timedOf,
} from "./caveats";
import type { DisplayFrame, ExportRule, RegsInputs, RuleFacts, RuleIndex, RuleView, RowsValue } from "./inputs";
import type { CaveatVM } from "./model";
import type { Verdict } from "./ladder";
import { plain } from "./line";
import { noRule, ruleView } from "./rules";
import type { Settled } from "./settle";
import { BOOK } from "./testing/speciesBook";
import { RULE_ROWS } from "./testing/ruleRows";

const view = (rix: number, base: number, exp: Partial<ExportRule> = {}, fields: Record<string, unknown> = {}, facts: Partial<RuleFacts> = {}): RuleView => {
  const [e, f] = RULE_ROWS[base]!;
  return ruleView(rix, { ...e, rule_id: `${e.rule_id}#${rix}`, ...exp, fields: { ...e.fields, ...fields } }, f && { ...f, ...facts }, BOOK, "reach");
};
const indexOf = (views: readonly RuleView[]): RuleIndex => {
  const m = new Map(views.map((v) => [v.rix, v]));
  return { get: (rix) => m.get(rix) ?? noRule(rix), has: (rix) => m.has(rix), size: m.size };
};
const OPEN = { status: "own", closing: [], strip: 0 } as unknown as DisplayFrame;
/** (T810 S) no fish the trout table covers */
const NONE: ReadonlySet<string> = new Set();
const settled = (o: Partial<Settled>): Settled =>
  ({ s: 0, day: { month: 10, day: 10 }, status: OPEN, inpart: [], side: [], anglerclosed: [], L: null, ...o }) as unknown as Settled;
const W = (...d: string[]) => d;
const WEEKDAY = W("Monday", "Tuesday", "Wednesday", "Thursday", "Friday"), WEEKEND = W("Saturday", "Sunday");
const ALL7 = [...WEEKDAY, ...WEEKEND];

describe("time words (page v36 daysTxt, momentTxt, answerTxt)", () => {
  it("daysTxt: runs of days, Monday first", () => {
    expect(daysTxt(["Saturday", "Sunday"])).toBe("Sat–Sun");
    expect(daysTxt(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"])).toBe("Mon–Fri");
    expect(daysTxt(["Sunday", "Friday", "Saturday"])).toBe("Fri–Sun");
    expect(daysTxt(["Saturday"])).toBe("Sat");
    expect(daysTxt(["Monday", "Wednesday", "Thursday"])).toBe("Mon, Wed–Thu");
  });
  it("momentTxt: its weekdays (none for all 7), its hours or 'other hours'", () => {
    const h = { start: { solar: "sunset", offset_min: 60 }, end: { solar: "sunrise", offset_min: -60 } };
    expect(momentTxt({ weekdays: WEEKEND, hours: null } as unknown as Moment)).toBe("Sat–Sun");
    expect(momentTxt({ weekdays: ALL7, hours: { ...h, in: true } } as unknown as Moment)).toBe("60 min after sunset–60 min before sunrise");
    expect(momentTxt({ weekdays: WEEKDAY, hours: { ...h, in: false } } as unknown as Moment)).toBe("Mon–Fri, other hours");
    expect(momentTxt(null)).toBe("");
  });
  it("answerTxt: the stored answer in a word or two", () => {
    const r = (status: string, daily: number | null) => ({ status, daily }) as unknown as HydRes;
    expect([answerTxt(r("keep", 5)), answerTxt(r("nolimit", Infinity)), answerTxt(r("release", null)), answerTxt(r("closed", null)), answerTxt(null)])
      .toEqual(["5 a day", "no limit", "release", "closed", "no rule"]);
  });
});

describe("(T623 F4) partClosedOf: a closure of a part of the water the map can't draw", () => {
  // the Shuswap's p.32 closures (the real rows' words): Salmon Arm Bay Sep 1–Dec 31, the map B area Mar 15–May 14
  const bay = view(11, 522, { label: "No fishing, Sep 1-Dec 31 — in part: Salmon Arm Bay", parts: { what: "No fishing" } },
    { undrawn_part: "Salmon Arm Bay, west of line between Engineer's Point and Sunnybrae Point",
      when: { dates: [{ from_month: 9, from_day: 1, to_month: 12, to_day: 31 }] } }, { book: [] });
  const albas = view(12, 522, { label: "No fishing, Mar 15-May 14 — in part: entire area north of Albas (map B)", parts: { what: "No fishing" } },
    { undrawn_part: "entire area north of Albas (map B)", when: { dates: [{ from_month: 3, from_day: 15, to_month: 5, to_day: 14 }] } }, { book: [] });
  const release = view(13, 3351, { label: "Rainbow trout and Char — release all", parts: { what: "Rainbow trout and Char — release all" } },
    { undrawn_part: "the bay (map A)" }, { book: [] });
  const lake = { item: { kind: "lake" } } as unknown as RegsInputs;
  const NOV10 = { month: 11, day: 10 };
  const lines = (c: CaveatVM | null) => c && [c.kind, c.title, c.calm, c.hot, ...c.items.map((i) => `${plain(i.what)} | ${i.where}`),
    c.later?.map((i) => `${plain(i.what)} | ${i.where}`) ?? null];
  it("in force on the day: 'Part of this lake is closed today', that closure first, the others under Other dates", () => {
    const s = settled({ day: NOV10, inpart: [{ rule: albas, now: false }, { rule: bay, now: true }, { rule: release, now: true }] });
    expect(lines(partClosedOf(s, lake, NOV10))).toEqual(["partclosed", "Part of this lake is closed today",
      "The map cannot show that part yet. This page shows the rest of the lake.", true,
      "No fishing · Sep 1–Dec 31 | Where: Salmon Arm Bay, west of line between Engineer's Point and Sunnybrae Point",
      ["No fishing · Mar 15–May 14 | Where: Entire area north of Albas (map B in the regulations)"]]);
    // another day than today says the day
    expect(partClosedOf(s, lake, { month: 11, day: 11 })!.title).toBe("Part of this lake is closed on Nov 10");
  });
  it("(T1801) every closed part red on the map: the page says so; one the map cannot show keeps the older words", () => {
    const red = (r: typeof bay) => ({ ...r, export: { ...r.export, not_yet_mapped: { part: r.part!, drawn: true } } });
    const calm = (...rules: (typeof bay)[]) => partClosedOf(settled({ day: NOV10, inpart: rules.map((rule) => ({ rule, now: rule.rix === 11 })) }), lake, NOV10)!.calm;
    expect(calm(red(bay), red(albas))).toBe("The red part of the map is closed at those times. This page shows the rest of the lake.");
    // a day none of them is closed: the map has no red, so the page names none
    expect(calm(red(albas))).toBe("This page shows the rest of the lake.");
    expect(calm(red(bay), albas)).toBe("The map cannot show that part yet. This page shows the rest of the lake.");
  });
  it("not in force on the day: a standing warning, every closure listed with its dates", () => {
    const s = settled({ day: { month: 7, day: 1 }, inpart: [{ rule: albas, now: false }, { rule: bay, now: false }] });
    expect(lines(partClosedOf(s, { item: { kind: "stream" } } as unknown as RegsInputs, { month: 7, day: 1 }))).toEqual(["partclosed",
      "Part of this river closes at times", "The map cannot show that part yet. This page shows the rest of the river.", false,
      "No fishing · Mar 15–May 14 | Where: Entire area north of Albas (map B in the regulations)",
      "No fishing · Sep 1–Dec 31 | Where: Salmon Arm Bay, west of line between Engineer's Point and Sunnybrae Point", null]);
  });
  it("no closure of a part (a release only), a closed day, tidal water: no warning", () => {
    expect(partClosedOf(settled({ inpart: [{ rule: release, now: true }] }), lake, NOV10)).toBeNull();
    for (const status of ["closed", "tidal"])
      expect(partClosedOf(settled({ inpart: [{ rule: bay, now: true }], status: { status } as unknown as DisplayFrame }), lake, NOV10)).toBeNull();
  });
  it("the in-part block no longer repeats a closure the warning says; it keeps the release", () => {
    const s = settled({ inpart: [{ rule: bay, now: true }, { rule: release, now: true }] });
    expect(inPartOf(s, lake, KEEP_FAMS)!.items.map((i) => plain(i.what))).toEqual(["Rainbow trout and Char — release all"]);
    expect(inPartOf(settled({ inpart: [{ rule: bay, now: true }] }), lake, KEEP_FAMS)).toBeNull();
  });
});

describe("(T797 item 4) the Pitt Lake head: the in-part caveat says which fish (wild), from the rule's stored conditions", () => {
  // pitt_lake.r3 as the release holds it (r-46e4355a7277): the book's "Wild trout/char catch and release … north of fishing
  // boundary signs (east and west shores) near the head of the lake" (p.25)
  const PART = "north of fishing boundary signs (east and west shores) near the head of the lake";
  const pitt = (p: Record<string, string>) => view(21, 3351, {
    label: `Trout and char — release all, wild only — in part: ${PART}`, parts: { ...p, in_part: PART } },
    { undrawn_part: PART, origin: "wild", species: ["TROUT_CHAR"] }, { book: [] });
  const items = (r: RuleView) => inPartOf(settled({ inpart: [{ rule: r, now: true }] }), { item: { kind: "lake" } } as unknown as RegsInputs, KEEP_FAMS)!
    .items.map((i) => `${plain(i.what)} | ${i.where}`);
  it("its words then its conditions: 'Trout and char — release all, wild only'", () => {
    expect(items(pitt({ what: "Trout and char — release all", conditions: "wild only" })))
      .toEqual([`Trout and char — release all, wild only | Where: North of fishing boundary signs (east and west shores) near the head of the lake`]);
  });
  // MUTATION: drop the size -> "Dolly Varden/bull trout" with no limit (Upper Arrow Lake, François Lake)
  it("(T1671) its size after its words: a bound in brackets, a class attached", () => {
    expect([items(pitt({ what: "Dolly Varden/bull trout", size: "no more than 1, none under 60 cm" })), items(pitt({ what: "Release all", size: "over 50 cm", conditions: "wild only" }))]
      .map(([l]) => l!.split(" | ")[0])).toEqual(["Dolly Varden/bull trout (no more than 1, none under 60 cm)", "Release all over 50 cm, wild only"]);
  });
  it("a rule with no conditions says its words alone", () => {
    expect(items(pitt({ what: "Trout and char — release all" })).map((l) => l.split(" | ")[0])).toEqual(["Trout and char — release all"]);
  });
});

describe("inPartOf: rules of parts the map can't draw", () => {
  const spot = view(1, 3351, { label: "No fishing — in part: a bay", parts: { what: "No fishing — in part: a bay" } }, { undrawn_part: "various spots" }, { book: [[32, 34]] });
  const dated = view(2, 3351, { label: "Rainbow trout — release all" }, { undrawn_part: "the bay (map B)", when: { dates: [{ from_month: 5, from_day: 15, to_month: 3, to_day: 14 }] } }, { book: [] });
  const boat = view(3, 78, { family: "vessel" }, { undrawn_part: "east arm" }, { book: [] });
  const inp = { item: { kind: "lake" } } as unknown as RegsInputs;
  const lines = (c: ReturnType<typeof inPartOf>) => c && [c.title, c.calm, c.hot, ...c.items.map((i) => [plain(i.what), i.where, plain(i.book)]),
    c.later?.map((i) => plain(i.what)) ?? null];
  it("hot: a non-boat rule in force today; the rest fold under 'Other dates'", () => {
    expect(lines(inPartOf(settled({ inpart: [{ rule: dated, now: true }, { rule: spot, now: false }] }), inp, KEEP_FAMS))).toEqual([
      "Fishing is different in some spots {day}", "Everywhere else, follow this page.", true,
      ["Rainbow trout — release all · May 15–Mar 14", "Where: The bay (map B in the regulations)", ""], ["No fishing"]]);
  });
  it("boat rules only today: the lake/river calm words; none today: the later list is the items, no fold", () => {
    expect(lines(inPartOf(settled({ inpart: [{ rule: boat, now: true }] }), inp, ["vessel"]))!.slice(0, 3))
      .toEqual(["Boat rules in some spots", "Fishing rules are the same everywhere on this lake.", false]);
    expect(inPartOf(settled({ inpart: [{ rule: boat, now: true }] }), { item: { kind: "stream" } } as unknown as RegsInputs, ["vessel"])!.calm)
      .toBe("Fishing rules are the same everywhere on this river.");
    // (T116) a marsh is a wetland, not a river
    expect(inPartOf(settled({ inpart: [{ rule: boat, now: true }] }), { item: { kind: "wetland" } } as unknown as RegsInputs, ["vessel"])!.calm)
      .toBe("Fishing rules are the same everywhere on this wetland.");
    // (T116 review) an unnamed section has no item: its key says what water it is
    expect(inPartOf(settled({ inpart: [{ rule: boat, now: true }] }), { item: null, key: { kind: "lake" } } as unknown as RegsInputs, ["vessel"])!.calm)
      .toBe("Fishing rules are the same everywhere on this lake.");
    expect(lines(inPartOf(settled({ inpart: [{ rule: spot, now: false }] }), inp, KEEP_FAMS))).toEqual([
      "Some spots have their own rules", "These rules do not apply {day}. The map cannot show these places yet. Check where you are.", false,
      ["No fishing", "In some spots. Buoys and signs mark these spots. Look for the signs.", "B.C. Synopsis p.32 ↗"], null]);
  });
  it("a place the book leaves vague reads 'some spots … look for signs' (various / do not identify / buoys and signs)", () => {
    for (const p of ["at various locations", "the regulations do not identify it", "areas marked by buoys and signs"]) {
      const r = view(8, 3351, {}, { undrawn_part: p }, { book: [] });
      expect(inPartOf(settled({ inpart: [{ rule: r, now: false }] }), inp, KEEP_FAMS)!.items[0]!.where, p)
        .toBe("In some spots. Buoys and signs mark these spots. Look for the signs.");
    }
  });
  it("T208: an area rule reads 'Outlet area only (see map 1): …', set apart, with the map's synopsis page linked", () => {
    const fr = view(4, 3351, { label: "Char — 2 per day" }, { undrawn_part: "the area at the outlet of François Lake described on map 1" }, { book: [[51, 57]] });
    const withMap = ruleView(4, { ...fr.export, not_yet_mapped: { part: fr.part!, identified: true, map: { name: "map 1", page: 51, cite: "map 1 on p.51" } } }, fr.facts, BOOK, "reach");
    const whole = view(5, 3351, { label: "Trout — 2 per day" }, { undrawn_part: "east arm" }, { book: [] });
    const win = { item: { kind: "lake" }, statics: { pdfPages: { 51: 57 } } } as unknown as RegsInputs;
    const c = inPartOf(settled({ inpart: [{ rule: withMap, now: true }, { rule: whole, now: true }] }), win, KEEP_FAMS)!;
    expect(plain(c.items[0]!.what)).toBe("Char — 2 per day");
    expect(c.items[0]!.area).toEqual({ tag: "Outlet area only (see map 1)", map: [{ t: "text", s: "See map 1 · " }, { t: "book", printed: 51, pdf: 57, bare: true }] });
    expect(c.items[1]!.area).toBeUndefined();   // not an outlet/inlet or a mapped part: as before
    // the block's head says the area (never only behind the fold); in force today → it opens unfolded
    expect([c.areas, c.areaNow]).toEqual([["Outlet area only (see map 1)"], true]);
    const later = inPartOf(settled({ inpart: [{ rule: withMap, now: false }] }), win, KEEP_FAMS)!;
    expect([later.title, later.areas, later.areaNow]).toEqual(["Some spots have their own rules", ["Outlet area only (see map 1)"], false]);
    const plainSpot = inPartOf(settled({ inpart: [{ rule: whole, now: true }] }), win, KEEP_FAMS)!;
    expect(["areas" in plainSpot, "areaNow" in plainSpot]).toEqual([false, false]);   // no area: the block as before
  });
  it("T208: an outlet / inlet rule the book gives no map for names its area and claims no map; an unnamed book map says 'see the map'", () => {
    const win = { item: { kind: "lake" }, statics: { pdfPages: { 28: 30 } } } as unknown as RegsInputs;
    const ruby = view(4, 3351, { label: "No fishing" }, { undrawn_part: "in the outlet bay within 100 m of the head of Ruby Creek" }, { book: [] });
    const inlet = view(5, 3351, { label: "No fishing" }, { undrawn_part: "within 100 m of the mouth of the inlet stream" }, { book: [] });
    const m = view(6, 3351, { label: "No fishing" }, { undrawn_part: "within fishing boundary signs at the western tip of the lake" }, { book: [] });
    const mahood = ruleView(6, { ...m.export, not_yet_mapped: { part: m.part!, identified: true, map: { name: null, page: 28, cite: "the map on p.28" } } } as never, m.facts, BOOK, "reach");
    const c = inPartOf(settled({ inpart: [{ rule: ruby, now: true }, { rule: inlet, now: true }, { rule: mahood, now: true }] }), win, KEEP_FAMS)!;
    expect(c.items.map((x) => [x.area?.tag, x.area?.map ? plain(x.area.map) : null])).toEqual([
      ["Outlet area only", null], ["Inlet area only", null], ["Part of this lake only (see the map)", "See the map · p.28 ↗"]]);
  });
  it("another family's rules are not this block's; none → null", () => {
    expect(inPartOf(settled({ inpart: [{ rule: boat, now: true }] }), inp, KEEP_FAMS)).toBeNull();
  });
  it("(T209, owner 2026-11-12) the day's in-part VESSEL rules are the vessel section's, never this block's; gear stays", () => {
    const okanagan = view(7, 78, { family: "vessel", type: "vessel_rule" }, { aspect: "propulsion", level: "none", undrawn_part: "various locations (as buoyed and signed)" }, { book: [] });
    const bait = view(8, 3351, { label: "Bait ban" }, { undrawn_part: "within signs at the western tip" }, { book: [] });
    const withGear = { item: { kind: "lake" }, rules: indexOf([okanagan, bait]),
      frames: { gear: { in_part: [7, 8], vessel: { active: [], timed: [] } } } } as unknown as RegsInputs;
    expect(gearInPart(withGear).map((x) => x.item.rule)).toEqual([bait.key]);
    expect(inPartOf(settled({}), withGear, KEEP_FAMS)!.items.map((i) => i.rule)).toEqual([bait.key]);
  });
});

describe("sideOf / anglerOf", () => {
  it("side: the data's words, else '<side> half only', then ' · ' and where", () => {
    const a = view(4, 3351, { label: "No fishing", parts: { what: "No fishing", where: "near the outfall" } }, { side: "West" }, { book: [[51, 53]] });
    const c = sideOf(settled({ side: [a] }), KEEP_FAMS)!;
    expect([c.title, plain(c.items[0]!.what), c.items[0]!.where, plain(c.items[0]!.book)])
      .toEqual(["⚠ On one side of the channel only", "No fishing", "West half only · near the outfall", "B.C. Synopsis p.51 ↗"]);
    expect(sideOf(settled({ side: [] }), KEEP_FAMS)).toBeNull();
  });
  it("angler: the rule's label, no where", () => {
    const a = view(5, 3351, { label: "Angling closed to guided anglers" }, {}, { book: [[50, 52]] });
    const c = anglerOf(settled({ anglerclosed: [a] }))!;
    expect([c.title, plain(c.items[0]!.what), c.items[0]!.where, c.items[0]!.rule]).toEqual(["⚠ Closed to some anglers", "Angling closed to guided anglers", null, a.key]);
    expect(c.hot).toBe(false);
  });
  it("(T1885, owner 2026-12-24) a closure to people from outside Canada says it applies on the page's day", () => {
    const label = "People from outside Canada may not fish here on Saturdays and Sundays, Sep 1–Oct 31, without a licensed guide";
    const c = anglerOf(settled({ anglerclosed: [view(7, 3351, { label }, { closed_to: { residency: ["non_resident_alien"], guidance: ["non_guided"] } })] }))!;
    expect(plain(c.items[0]!.what)).toBe(`${label} (applies {day})`);
  });
  // MUTATION: read the words, or any angler closure, as a closure to an age -> the Skeena's weekend zones turn red
  it("(T1750) hot only where a rule closes the water to an age, read from its stored `closed_to`", () => {
    const youth = view(6, 3351, { label: "Angling closed to anglers 16 and over" }, { closed_to: { age: ["16_plus"] } });
    const alien = view(7, 3351, { label: "Angling closed to non-residents" }, { closed_to: { residency: ["non_resident_alien"], guidance: ["non_guided"] } });
    const hot = (...r: RuleView[]) => anglerOf(settled({ anglerclosed: r }))!.hot;
    expect([hot(youth), hot(alien), hot(alien, youth)]).toEqual([true, false, true]);
  });
  // MUTATION: say it under every angler closure -> the Skeena's weekend zones speak of a companion
  it("(T2140) an age closure that lets a companion fish says last, once, who an authorized angler is", () => {
    const f = { closed_to: { age: ["16_plus"] }, closed_to_except: [{ residency: ["resident"], status: ["disabled"] }, { role: ["companion"] }] };
    const youth = (n: number) => view(n, 3351, { label: "Closed to anglers 16 and over" }, f), bare = view(8, 3351, { label: "Closed to anglers 16 and over" }, { closed_to: f.closed_to });
    const alien = view(9, 3351, { label: "Closed to non-residents" }, { closed_to: { residency: ["non_resident_alien"] } });
    const lines = (...r: RuleView[]) => anglerOf(settled({ anglerclosed: r }))!.items.map((x) => plain(x.what));
    const SAYS = "An authorized angler is someone under 16 or a disabled B.C. resident. Each may have up to two companions.";
    expect(lines(youth(6), youth(7), alien).slice(3)).toEqual([SAYS]);
    expect([...lines(bare), ...lines(alien)]).not.toContain(SAYS);
  });
  // MUTATION: every closure bars everybody -> a resident loses the mark on the Skeena; one axis alone -> a child is barred by an adult visitors' rule
  it("(T2088) barredOf: a closure bars the angler it names on every axis the app asks (age, home), whatever else it names", () => {
    const bars = (closed_to: object, more: object = {}) => (["adult", "u16"] as const).flatMap((age) =>
      (["resident", "non_resident", "non_resident_alien"] as const).filter((residency) =>
        barredOf(settled({ anglerclosed: [view(6, 3351, {}, { closed_to, ...more })] }), { age, residency }) !== null).map((r) => `${age} ${r}`));
    // a disabled resident and a companion may still fish: the app does not ask, so an adult is taken for barred (never said "Closed" for it)
    expect(bars({ age: ["16_plus"] }, { closed_to_except: [{ residency: ["resident"], status: ["disabled"] }, { role: ["companion"] }] }))
      .toEqual(["adult resident", "adult non_resident", "adult non_resident_alien"]);
    expect(bars({ residency: ["non_resident_alien"], guidance: ["non_guided"] })).toEqual(["adult non_resident_alien", "u16 non_resident_alien"]);
    expect(bars({ residency: ["non_resident_alien"], age: ["16_plus"] })).toEqual(["adult non_resident_alien"]);
    expect(barredOf(settled({}), { age: "adult", residency: "non_resident_alien" })).toBeNull();
  });
  // MUTATION: "(applies today)" said over days that are not today; a rule of other anglers listed; a sentence said once a day
  it("(T2088) for a saved spot: the same note, only this angler's rules, no rule to open; several days' notes are one, each sentence once", () => {
    const WEEKEND = "People from outside Canada may not fish here on Saturdays and Sundays, Sep 1–Oct 31, without a licensed guide";
    const YOUTH = "Angling closed to anglers 16 and over, except disabled B.C. residents and companions of an authorized angler";
    const alien = view(7, 3351, { label: WEEKEND }, { closed_to: { residency: ["non_resident_alien"], guidance: ["non_guided"] } }, { book: [[50, 52]] });
    const youth = view(6, 3351, { label: YOUTH }, { closed_to: { age: ["16_plus"] } }, { book: [[50, 52]] });
    const of = (...r: RuleView[]) => barredOf(settled({ anglerclosed: r }), { age: "adult", residency: "non_resident_alien" })!;
    const line = (s: string) => ({ what: [{ t: "text", s }], where: null, rule: null, fish: null, book: [] });
    expect(of(alien)).toEqual({ kind: "angler", hot: false, title: "⚠ Closed to some anglers", calm: null, later: null, items: [line(WEEKEND)] });
    expect(barredOf(settled({ anglerclosed: [alien, youth] }), { age: "adult", residency: "resident" })).toMatchObject({ hot: true, items: [line(YOUTH)] });
    expect(oneBarred([of(alien), of(alien), of(youth, alien)])).toEqual({ ...of(alien), hot: true, items: [line(WEEKEND), line(YOUTH)] });
    expect(oneBarred([])).toBeNull();
  });
});

describe("timedOf: the day reads differently by moment", () => {
  // One day, two moments: weekdays (segment 0) and the weekend (segment 1). Day 283 = Oct 10.
  const M = [{ weekdays: WEEKDAY, hours: null }, { weekdays: WEEKEND, hours: null }] as unknown as Moment[];
  const ko = view(10, 1366, {}, {}, { book: [[9, 11]] }), rel = view(11, 1367), angler = view(12, 3351, { label: "Angling closed (weekends)" }, {}, { kind: "anglerclosure" });
  const closer = view(13, 522, {}, {}, { book: [[23, 25]] });
  const R = indexOf([ko, rel, angler, closer]);
  const rows = (status: "keep" | "release", win: number, daily: number | null): RowsValue => ({ spp: ["KO"], steelhead_line: null, rows: [],
    fish: { KO: { hatchery: { status, win, daily, narrow: null, lines: [], roles: [], lift_notes: [] }, wild: null, lead: "hatchery" } } }) as unknown as RowsValue;
  const inputs = (o: { display?: DisplayFrame[]; rows?: RowsValue[]; moments?: Moment[] | null } = {}) => ({
    day: { month: 10, day: 10 }, calendarYear: 2026, rules: R, ruleset: null, key: { tidal: false }, item: null,
    statics: { exportSpecies: { ...BOOK, groups: { ...BOOK.groups } }, fish: ["KO", "RB"] },
    year: { segStarts: [1, 1], moments: o.moments === undefined ? M : o.moments, displayBySeg: o.display ?? [OPEN, OPEN],
      rowsBySeg: o.rows ?? [rows("release", 11, null), rows("keep", 10, 5)], ladderBySeg: [null, null], cells: [], displayByDay: [] },
  }) as unknown as RegsInputs;
  const L = (speaks: number[]) => new Map([["KO", { none: new Map(speaks.map((ix) => [ix, { state: "speaks", partly: null } as Verdict])) }]]);
  const at = (Ls: Map<string, unknown>[]) => (j: number) => settled({ s: j, L: Ls[j] as Settled["L"] });
  const lines = (c: ReturnType<typeof timedOf>) => c && [c.title, ...c.items.map((i) => [plain(i.what), i.where, i.rule, i.fish, plain(i.book)])];

  it("(b) a fish whose stored answer differs: its answers by days, and today's", () => {
    expect(lines(timedOf(inputs(), settled({ s: 0 }), at([L([]), L([])]), NONE))).toEqual(["⚠ At certain times",
      ["Kokanee: release Mon–Fri; 5 a day Sat–Sun", "{day} (Mon–Fri): release", null, "KO", ""]]);
  });
  it("(c) an angler closure speaking at another moment, not the card's: its own sentence (T800: as the 'some anglers' note says it) and the days", () => {
    const same = rows("release", 11, null);
    // (T800) the stored label, whole, brackets and all: the printed text cut at its first bracket named nobody
    expect(lines(timedOf(inputs({ rows: [same, same] }), settled({ s: 0 }), at([L([]), L([12])]), NONE))).toEqual(["⚠ At certain times",
      ["Angling closed (weekends)", "Sat–Sun", angler.key, null, "B.C. Synopsis p.9 ↗"]]);
    expect(timedOf(inputs({ rows: [same, same] }), settled({ s: 1 }), at([L([]), L([12])]), NONE)).toBeNull();   // speaks on the card's own moment
  });
  // MUTATION: say the stored label again -> "downstream of the Limonite Creek confluence" on a creek that has no such place
  it("(T1882) on a river's side creek the line names the river, in the same words as the 'some anglers' note", () => {
    const zym = ruleView(12, { entry_id: "r6:zymoetz_river@6-1", rule_id: "r1", type: "angler_closure", family: "access", verbatim: "", fields: {},
      label: "Angling closed to some — downstream of the Limonite Creek confluence",
      parts: { what: "Angling closed to some", where: "downstream of the Limonite Creek confluence" }, prov: { rank: 0, entry_name: "Zymoetz River" } } as unknown as ExportRule,
      { kind: "anglerclosure", title: "", book: [], applies: "" } as unknown as RuleFacts, BOOK, "trib");
    const same = rows("release", 11, null), inp = { ...inputs({ rows: [same, same] }), rules: indexOf([ko, rel, zym, closer]) } as RegsInputs;
    const said = "Angling closed to some: Zymoetz River’s side creeks, downstream of the Limonite Creek confluence";
    const timed = timedOf(inp, settled({ s: 0 }), at([L([]), L([12])]), NONE)!, some = anglerOf(settled({ anglerclosed: [zym] }))!;
    expect([timed, some].map((c) => c.items.map((i) => plain(i.what)))).toEqual([[said], [said]]);
  });
  it("(a) a closed moment while the card's is open: its stored closure, unless the card's moment has it too", () => {
    const shut = { status: "closed", closing: [[13, ["KO", "RB"]]], strip: 1 } as unknown as DisplayFrame;
    const same = rows("release", 11, null);
    expect(lines(timedOf(inputs({ display: [OPEN, shut], rows: [same, same] }), settled({ s: 0 }), at([L([]), L([])]), NONE))).toEqual(["⚠ At certain times",
      ["No fishing for any game fish", "Sat–Sun", closer.key, null, "B.C. Synopsis p.23 ↗"]]);
    const both = { status: "own", closing: [[13, ["KO"]]], strip: 0 } as unknown as DisplayFrame;
    expect(lines(timedOf(inputs({ display: [both, shut], rows: [same, same] }), settled({ s: 0 }), at([L([]), L([])]), NONE))).toEqual(["⚠ At certain times",
      ["Missing from the answers file: the closure that closes it Sat–Sun", null, null, null, ""]]);
  });
  it("no moments, or one segment that day → null", () => {
    expect(timedOf(inputs({ moments: null }), settled({ s: 0 }), at([L([]), L([])]), NONE)).toBeNull();
  });
});

describe("(T2098) closedAtDayHours: no fishing at some hours of the day, not only at night", () => {
  const SHUT = { status: "closed", closing: [], strip: 1 } as unknown as DisplayFrame;
  const sun = (solar: string, offset_min = 0) => ({ solar, offset_min }), clock = (at: string) => ({ at });
  /** Saturday, October 10, 2026: the day outside the window, and inside it */
  const day = (start: object, end: object, o: { shut?: "in" | "out"; days?: string[]; frames?: unknown[]; moments?: unknown } = {}) => closedAtDayHours({
    day: { month: 10, day: 10 }, weekday: "Saturday", calendarYear: 2026,
    year: { segStarts: [1, 1], moments: o.moments === undefined ? [false, true].map((inside) => ({ weekdays: o.days ?? ALL7, hours: { start, end, in: inside } })) : o.moments,
            displayBySeg: o.frames ?? (o.shut === "out" ? [SHUT, OPEN] : [OPEN, SHUT]) } } as unknown as RegsInputs);
  it("noon to midnight, or any window by the clock, closes hours of the day", () => {
    expect([day(clock("12:00"), clock("00:00")), day(clock("22:00"), clock("06:00")), day(clock("12:00"), sun("sunrise"))]).toEqual([true, true, true]);
  });
  it("(T2125) closesAtNoon: every closure of the day is from noon to midnight; another hour, a second closure, no closure or a doubt is not", () => {
    const at = (start: object, end: object, frames: unknown[] = [OPEN, SHUT], inside = true) => closesAtNoon({ day: { month: 10, day: 10 }, weekday: "Saturday", calendarYear: 2026,
      year: { segStarts: [1, 1], moments: [!inside, inside].map((i) => ({ weekdays: ALL7, hours: { start, end, in: i } })), displayBySeg: frames } } as unknown as RegsInputs);
    const NOON = clock("12:00"), MIDNIGHT = clock("00:00");
    expect([at(NOON, MIDNIGHT), at(MIDNIGHT, NOON, [OPEN, SHUT], false)]).toEqual([true, true]);
    expect([at(clock("11:00"), MIDNIGHT), at(NOON, clock("18:00")), at(NOON, sun("sunrise")), at(MIDNIGHT, NOON), at(NOON, MIDNIGHT, [SHUT, SHUT]), at(NOON, MIDNIGHT, [OPEN, OPEN]), at(NOON, MIDNIGHT, [OPEN, null]),
      closesAtNoon({ year: null } as unknown as RegsInputs)]).toEqual(Array(8).fill(false));
  });
  it("sunset to sunrise, or up to an hour from them, is the night alone; from sunrise, or hours before sunset, is not", () => {
    expect([day(sun("sunset"), sun("sunrise")), day(sun("sunset", 60), sun("sunrise", -60)), day(sun("sunset", -30), sun("sunrise", 30))]).toEqual([false, false, false]);
    expect([day(sun("sunrise"), sun("sunset")), day(sun("sunset", -180), sun("sunrise")), day(sun("sunset"), sun("sunrise", 180))]).toEqual([true, true, true]);
  });
  it("a closure outside a window is read as the hours from its end to its start", () => {
    expect([day(sun("sunrise"), sun("sunset"), { shut: "out" }), day(clock("06:00"), clock("12:00"), { shut: "out" })]).toEqual([false, true]);
  });
  it("hours that close nothing, or on other weekdays, and a closure of whole days, are none", () => {
    expect(day(clock("12:00"), clock("00:00"), { frames: [OPEN, OPEN] })).toBe(false);
    expect(day(clock("12:00"), clock("00:00"), { days: WEEKDAY })).toBe(false);
    expect(day(clock("12:00"), clock("00:00"), { moments: [{ weekdays: WEEKDAY, hours: null }, { weekdays: WEEKEND, hours: null }] })).toBe(false);
    expect(closedAtDayHours({ day: { month: 10, day: 10 }, weekday: "Saturday", calendarYear: 2026, year: { segStarts: [1, 200], moments: null, displayBySeg: [OPEN, OPEN] } } as unknown as RegsInputs)).toBe(false);
  });
  it("in doubt it says yes: no rules, no moments, no frame", () => {
    expect([closedAtDayHours({ year: null } as unknown as RegsInputs), day(clock("12:00"), clock("00:00"), { moments: null }),
            day(sun("sunset"), sun("sunrise"), { frames: [OPEN, null] })]).toEqual([true, true, true]);
  });
});

describe("caveatsOf: renderCard's order, open keyed days only", () => {
  const a = view(5, 3351, { label: "Angling closed to guided anglers" });
  const s = view(4, 3351, { label: "No fishing" }, { side: "West" });
  const inp = { item: null, rules: indexOf([]), year: null } as unknown as RegsInputs;
  it("side before angler; none on a closed, tidal or unkeyed day", () => {
    expect(caveatsOf(inp, settled({ side: [s], anglerclosed: [a] }), () => settled({}), NONE).map((c) => c.kind)).toEqual(["side", "angler"]);
    for (const status of [{ status: "closed" }, { status: "tidal" }, null])
      expect(caveatsOf(inp, settled({ side: [s], status: status as unknown as DisplayFrame }), () => settled({}), NONE)).toEqual([]);
  });
});

describe("(T1722) placeRulesOf: the rules of an area another authority runs, listed together", () => {
  const cited = { link: "gazette.gc.ca", url: "https://gazette.gc.ca/x", quote: "q", body: "Canadian Wildlife Service", place: "wildlife_area" as const };
  const at = "r2:widgeon_valley_nwa_local@2-8";
  const prov = { rank: -1, entry_name: "Widgeon Valley National Wildlife Area" };
  const shore = view(1, 529, { entry_id: at, prov, parts: { what: "No angling (from shore)", where: "within the area" } }, {}, { cited, closure: undefined });
  const lead = view(2, 529, { entry_id: at, prov, parts: { where: "within the area" } }, {}, { cited, closure: undefined, title: "No lead sinkers" });
  const night = view(3, 529, { entry_id: at, prov, parts: { what: "No fishing" } }, {}, { cited, closure: true });
  const book = view(4, 529, {}, {}, { closure: undefined });
  const inp = (...reach: number[]) => ({ rules: indexOf([shore, lead, night, book]), ruleset: { reach, trib: [] } }) as unknown as RegsInputs;
  it("each rule in its own words, one source link under the last; a closure and the book's rules are not here", () => {
    const [c, ...more] = placeRulesOf(inp(1, 4, 2, 3)) as [CaveatVM, ...CaveatVM[]];
    expect(more).toEqual([]);
    expect([c.kind, c.title, c.items.map((x) => [plain(x.what), x.rule, x.book])]).toEqual(["place", "Rules in Widgeon Valley National Wildlife Area", [
      ["No angling (from shore)", shore.key, []], ["No lead sinkers", lead.key, [{ t: "web", s: "gazette.gc.ca", url: cited.url }]]]]);
  });
  it("none where only a closure, or only the book, speaks; none with no rule set", () => {
    expect([placeRulesOf(inp(3, 4)), placeRulesOf({ ...inp(), ruleset: null })]).toEqual([[], []]);
  });
  it("(T1947) a federal law's duty is no area's rule: no block (the fish's own line says it)", () => {
    const law = view(6, 529, { entry_id: "z1:steelhead_stop_law", prov: { rank: 3, entry_name: "Steelhead" }, parts: { what: "Stop" } }, {},
                     { cited: { ...cited, place: "federal_law" }, closure: undefined });
    expect(placeRulesOf({ rules: indexOf([law]), ruleset: { reach: [6], trib: [] } } as unknown as RegsInputs)).toEqual([]);
  });
  it("two areas on one part: a block each, under its own name with its own link", () => {
    const other = view(5, 529, { entry_id: "r2:park_local@2-8", prov: { rank: -1, entry_name: "Swan Park" }, parts: { what: "No boats" } }, {},
                       { cited: { ...cited, link: "swan.ca", url: "https://swan.ca/x", place: "city_park" }, closure: undefined });
    const both = { rules: indexOf([shore, other]), ruleset: { reach: [1, 5], trib: [] } } as unknown as RegsInputs;
    expect(placeRulesOf(both).map((c) => [c.title, plain(c.items[0]!.what), c.items[0]!.book, c.land ?? null])).toEqual([
      ["Rules in Widgeon Valley National Wildlife Area", "No angling (from shore)", [{ t: "web", s: "gazette.gc.ca", url: cited.url }], "park"],
      ["Rules in Swan Park", "No boats", [{ t: "web", s: "swan.ca", url: "https://swan.ca/x" }], null]]);
  });
});

describe("(T2101) openNotForAll: open, but not to everyone, not on both sides or not all of it", () => {
  const alien = view(7, 3351, {}, { closed_to: { residency: ["non_resident_alien"] } }, { kind: "anglerclosure" });
  const half = view(8, 3351, {}, { side: "West" }, { kind: "gate", closure: true } as never), slow = view(9, 3351, {}, { side: "West" }, { kind: "gate", closure: null } as never);
  const bay = view(10, 3351, { not_yet_mapped: { part: "the bay" } }, {}, { kind: "gate", closure: true } as never);
  const says = (speaks: number[], beside: number[], undrawn: number[] = []) => { const v = [speaks, beside, [], undrawn, [], []];
    return openNotForAll({ key: {}, rules: indexOf([alien, half, slow, bay]), ruleset: null, item: null, partIx: 0, s: 0, day: { month: 1, day: 1 }, statics: { ladderReasons: [], ladderReasonState: [] },
      year: { segStarts: [1], moments: null, ladderBySeg: [{ common: v, rows: [["RB", v, v, v]] }], displayBySeg: [OPEN] } } as unknown as RegsInputs); };
  /** a year of two halves, the bay closed in the first */
  const bayOn = (day: { month: number; day: number }) => { const half = (u: number[]) => { const v = [[], [], [], u, [], []]; return { common: v, rows: [["RB", v, v, v]] }; };
    return openNotForAll({ key: {}, rules: indexOf([bay]), ruleset: null, item: null, partIx: 0, s: day.month < 7 ? 0 : 1, day, statics: { ladderReasons: [], ladderReasonState: [] },
      year: { segStarts: [1, 183], moments: null, ladderBySeg: [half([10]), half([])], displayBySeg: [OPEN, OPEN] } } as unknown as RegsInputs); };
  it("a closure to any anglers that speaks, or a closure of one side; not another rule of one side", () => {
    expect([says([7], []), says([], [8]), says([], [9]), says([], [])]).toEqual([true, true, false, false]);
    expect([alien, half, slow].map(mayNotBeForAll)).toEqual([true, true, false]);
  });
  // MUTATION: without `x.now` a bay closed in another season takes the answer away all year
  it("a closure of a part no map draws, on its days alone: the page says \"Open, except some parts\"", () => {
    const shut = { month: 1, day: 1 }, open = { month: 7, day: 1 };
    expect([says([], [], [10]), says([], [], [9]), bayOn(shut), bayOn(open)]).toEqual([true, false, true, false]);
    expect(mayNotBeForAll(bay)).toBe(true);
  });
});

describe("(T1985) closedToAgeYear: the days of the book year a closure to an age speaks on", () => {
  // three segments, from Jan 1, Apr 1 and Oct 1 (days 1, 92 and 275 of the leap calendar)
  const youth = view(6, 3351, {}, { closed_to: { age: ["16_plus"] } }, { kind: "anglerclosure" });
  const alien = view(7, 3351, {}, { closed_to: { residency: ["non_resident_alien"] } }, { kind: "anglerclosure" });
  const speaks = (...ix: number[]) => { const v = [ix, [], [], [], [], []]; return { common: v, rows: [["RB", v, v, v]] }; };
  const inp = (bySeg: unknown[], segStarts = [1, 92, 275]) => ({
    key: {}, rules: indexOf([youth, alien]), ruleset: null, item: null, partIx: 0, day: { month: 1, day: 1 }, statics: { ladderReasons: [], ladderReasonState: [] },
    year: { segStarts, moments: null, ladderBySeg: bySeg, displayBySeg: bySeg.map(() => OPEN) },
  }) as unknown as RegsInputs;
  it("runs from Jan 1 over 365 days, the stored verdicts' own", () => {
    expect(closedToAgeYear(inp([speaks(), speaks(6), speaks()]))).toEqual([{ closed: false, days: 90 }, { closed: true, days: 183 }, { closed: false, days: 92 }]);
    expect(closedToAgeYear(inp([speaks(6)], [1]))).toEqual([{ closed: true, days: 365 }]);
  });
  it("a day it speaks at only some moments of counts", () => {
    expect(closedToAgeYear(inp([speaks(), speaks(6)], [1, 1]))).toEqual([{ closed: true, days: 365 }]);
  });
  it("null: no such closure, or a closure to other anglers", () => {
    expect(closedToAgeYear(inp([speaks(), speaks(7), speaks()]))).toBeNull();
  });
});
