/**
 * T841 — the header's classified-water badge over hand-built licence answers shaped like the 2026 release's (Skeena River
 * Section 4: Class II Jul 1–Dec 31; the Dean's Class I and Class II units; the Elk: Class II whenever open; lower Coal
 * Creek: "Not a Classified Water").
 */
import { describe, expect, it } from "vitest";
import { classBadgeOf } from "./classBadge";
import { headerOf } from "./header";
import type { RegsInputs } from "./inputs";

const dated = (cls: "I" | "II", unit: string, fm: number, fd: number, tm: number, td: number) => ({
  entry_id: unit, record_id: "r1", kind: "designation", label: `Class ${cls} Classified Water`, verbatim: "", placement: "sections",
  fields: { classified: cls, unit_name: unit },
  period: { kind: "dates", dates: [{ from_month: fm, from_day: fd, to_month: tm, to_day: td }], says: `Classified (Class ${cls}) …` },
  prov: {},
});
const LICS = new Map<number, unknown>([
  [77, dated("II", "Skeena River Section 4", 7, 1, 12, 31)],
  [51, dated("I", "Dean River Class I", 6, 1, 9, 30)],
  [53, dated("II", "Dean River Class II", 6, 16, 10, 31)],
  [23, { entry_id: "elk", record_id: "r1", kind: "designation", label: "", verbatim: "", placement: "sections",
         fields: { classified: "II", unit_name: "Elk River" }, period: { kind: "when_open", says: "Classified (Class II) whenever this water is open" }, prov: {} }],
  [21, { entry_id: "coal", record_id: "r1", kind: "not_classified", label: "Not a Classified Water.", verbatim: "", placement: "sections", fields: {}, prov: {} }],
  [89, { entry_id: "p", record_id: "r9", kind: "requirement", label: "Anglers 16 and over need a Classified Waters Licence", verbatim: "",
         placement: "province", fields: {}, prov: {} }],
  // a requirement placed on a designation, its fields naming the class it needs the licence on: a requirement, not a designation
  [92, { entry_id: "d", record_id: "r2", kind: "requirement", label: "Anglers 16 and over need a Classified Waters Licence", verbatim: "",
         placement: "on_designation", fields: { classified: "I" }, prov: {} }],
]);
const GLOSS = { version: 1, terms: [{ id: "classified_waters", term: "Classified waters" }] };

function inputs(designations: number[], considered: number[], o: { glossary?: boolean } = {}): RegsInputs {
  return {
    day: { month: 8, day: 15 }, weekday: "Saturday", partIx: 0, item: null, place: { label: "Region 6", name: "Unnamed stream" },
    frames: { licence: { holds: { holds: [], designations, considered, stamp_period: false, contested: false, wrong_water: [], waived: [],
                                  not_yet_mapped: [], displaced: {}, also_printed: {} }, profiles: [] } },
    lics: LICS,
    statics: { glossary: o.glossary === false ? { version: 1, terms: [] } : GLOSS, ends: {} },
  } as unknown as RegsInputs;
}

describe("look A (in period only)", () => {
  it("a classified day: the badge says the class, opens the classified-waters term", () => {
    expect(classBadgeOf(inputs([77], [77, 89]), "in_period"))
      .toEqual({ cls: "II", label: "Class II", period: null, inForce: true, term: "classified_waters", line: "Class II water · Classified Waters Licence", aria: "Class II water · Classified Waters Licence" });
  });
  it("out of period (the designation only considered): no badge", () => {
    expect(classBadgeOf(inputs([], [77, 89]), "in_period")).toBeNull();
  });
  it("not classified (lower Coal Creek: a not_classified record, the province's requirement): no badge", () => {
    expect(classBadgeOf(inputs([], [21, 89]), "in_period")).toBeNull();
  });
  it("only a designation makes a badge: a requirement naming a class does not", () => {
    expect(classBadgeOf(inputs([92], [92, 89]), "in_period")).toBeNull();
    expect(classBadgeOf(inputs([], [92, 89]), "year_round")).toBeNull();
  });
  it("two units in force with different classes: the highest, Class I, is said", () => {
    expect(classBadgeOf(inputs([53, 51], [51, 53]), "in_period")?.label).toBe("Class I");
    expect(classBadgeOf(inputs([53], [51, 53]), "in_period")?.label).toBe("Class II");
  });
  it("no glossary term in the release: the badge opens nothing", () => {
    expect(classBadgeOf(inputs([77], [77], { glossary: false }), "in_period")?.term).toBeNull();
  });
  it("no frame (outside B.C., a tidal piece, a hand-built page): no badge", () => {
    expect(classBadgeOf({ ...inputs([77], [77]), frames: null }, "in_period")).toBeNull();
    expect(classBadgeOf({ ...inputs([77], [77]), frames: { licence: { holds: { tidal: {} }, profiles: [] } } } as unknown as RegsInputs, "in_period")).toBeNull();
  });
});

describe("(T1940, owner 2026-12-24: \"Why does this creek not have a cw license badge at top??\") a class that is the law's word", () => {
  it("the line under the name, as on every classified water: the creek holds its river's designation plainly", () => {
    const law = { byLaw: { unitName: "Stellako River", through: [["gnis:1", "Endako River"]] } };
    expect(classBadgeOf({ ...inputs([77], [77, 89]), ...law } as unknown as RegsInputs)?.line).toBe("Class II water · Classified Waters Licence · Jul 1–Dec 31");
  });
});

describe("(T1879) a licence that is not needed until steelhead fishing reopens (the Bella Coola, p.43)", () => {
  const NOTE = "NOTE: Classified Waters Licence or Steelhead Stamp not required until reopened to steelhead fishing";
  const sleeper = { ...dated("II", "Atnarko/Bella Coola Rivers", 3, 1, 5, 31),
    fields: { classified: "II", unit_name: "Atnarko/Bella Coola Rivers", suspended_while: [{ rule_id: "r13", verbatim: NOTE }] } };
  const LINE = "Class II water · Mar 1–May 31 · no Classified Waters Licence needed until steelhead fishing reopens";
  /** Apr 1 or Dec 24; `closure`: the dates of the row's steelhead closure (none: all year), null: the store has no such rule */
  const page = (designations: number[], day: { month: number; day: number }, closure: readonly (readonly [number, number])[] | null = [],
    extra: readonly [number, unknown][] = []): RegsInputs => ({
    ...inputs(designations, [46, ...extra.map(([ix]) => ix), 89]), day, lics: new Map([...LICS, [46, sleeper], ...extra]),
    rules: { byKey: (k: string) => (closure && k === "Atnarko/Bella Coola Rivers::r13" ? { missing: false, wins: closure } : null) },
  } as unknown as RegsInputs);
  const APR1 = { month: 4, day: 1 }, DEC24 = { month: 12, day: 24 };
  it("the line says it is not needed, with the season's dates beside the class, in and out of those dates", () => {
    for (const day of [APR1, DEC24]) expect(classBadgeOf(page([], day)))
      .toEqual({ cls: "II", label: "Class II", period: "Mar 1–May 31", inForce: false, notNow: true, term: "classified_waters", line: LINE, aria: LINE });
  });
  it("(T2207) the closure of another row (Sitkatapa Creek: Burnt Bridge Creek's licence, the Atnarko's closure): the same line", () => {
    const own = { rule_id: "r2", verbatim: NOTE }, other = { rule_id: "r13", entry_id: "Atnarko/Bella Coola Rivers", verbatim: NOTE };
    const under = (...suspended_while: unknown[]) => ({ ...dated("II", "Burnt Bridge Creek", 3, 1, 5, 31), fields: { classified: "II", unit_name: "Burnt Bridge Creek", suspended_while } });
    expect(classBadgeOf(page([], DEC24, [], [[46, under(own, other)]]))).toMatchObject({ inForce: false, notNow: true });
    expect(classBadgeOf(page([], DEC24, [], [[46, under(own)]]))).not.toHaveProperty("notNow");
  });
  it("steelhead fishing open again: the licence is in force and the line asks for it", () => {
    expect(classBadgeOf(page([46], APR1))).toMatchObject({ inForce: true, line: "Class II water · Classified Waters Licence · Mar 1–May 31" });
    expect(classBadgeOf(page([46], APR1))).not.toHaveProperty("notNow");
  });
  it("out of its dates, under a closure that has dates of its own: nothing is promised, the usual line", () => {
    expect(classBadgeOf(page([], DEC24, [[401, 531]]))).toMatchObject({ line: "Class II water · Classified Waters Licence · Mar 1–May 31" });
    expect(classBadgeOf(page([], DEC24, null))).toMatchObject({ line: "Class II water · Classified Waters Licence · Mar 1–May 31" });
  });
  it("beside another licence of the same class that is only out of its season: the usual line", () => {
    expect(classBadgeOf(page([], APR1, [], [[77, LICS.get(77)]]))).not.toHaveProperty("notNow");
  });
});

describe("look B (year round, with the period)", () => {
  it("in period: the class with the book's dates, in force", () => {
    expect(classBadgeOf(inputs([77], [77, 89]), "year_round"))
      .toEqual({ cls: "II", label: "Class II", period: "Jul 1–Dec 31", inForce: true, term: "classified_waters", line: "Class II water · Classified Waters Licence · Jul 1–Dec 31", aria: "Class II water · Classified Waters Licence · Jul 1–Dec 31" });
  });
  it("out of period: the same words, not in force (drawn muted)", () => {
    expect(classBadgeOf(inputs([], [77, 89]), "year_round"))
      .toEqual({ cls: "II", label: "Class II", period: "Jul 1–Dec 31", inForce: false, term: "classified_waters", line: "Class II water · Classified Waters Licence · Jul 1–Dec 31", aria: "Class II water · Classified Waters Licence · Jul 1–Dec 31" });
  });
  it("a period with no dates (the Elk: whenever this water is open): the class alone", () => {
    expect(classBadgeOf(inputs([23], [23, 89]), "year_round")).toMatchObject({ label: "Class II", period: null, inForce: true, aria: "Class II water · Classified Waters Licence" });
  });
  it("the Dean: Class II in force beats Class I out of period; neither in force, Class I with its dates", () => {
    expect(classBadgeOf(inputs([53], [51, 53]), "year_round")).toMatchObject({ label: "Class II", period: "Jun 16–Oct 31", inForce: true });
    expect(classBadgeOf(inputs([], [51, 53]), "year_round")).toMatchObject({ label: "Class I", period: "Jun 1–Sep 30", inForce: false });
  });
  it("not classified: no badge on any day", () => {
    expect(classBadgeOf(inputs([], [21, 89]), "year_round")).toBeNull();
  });
});

describe("the header carries it (look B, the app's default: owner 2026-11-17 21:38 \"B: always, with dates\")", () => {
  const h = (i: RegsInputs) => headerOf(i, { today: { month: 8, day: 15 }, status: "open" });
  it("a classified day: `classed` set, in force", () => {
    expect([h(inputs([77], [77])).classed?.label, h(inputs([77], [77])).classed?.inForce]).toEqual(["Class II", true]);
  });
  it("a classified water out of its period: still shown, not in force (drawn muted)", () => {
    expect([h(inputs([], [77])).classed?.label, h(inputs([], [77])).classed?.inForce]).toEqual(["Class II", false]);
  });
  it("a water with no designation at all: no `classed` key (the frozen headers stay equal)", () => {
    expect("classed" in h(inputs([], []))).toBe(false);
  });
});
