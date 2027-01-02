/**
 * T33 unit cases over hand-built licence answers (the golden parity is conformance/src/regs/licence.parity.test.ts (retired, T439)):
 * the word helpers (priceTxt, actTxt, whoTxt), the angler (profileOf), patchNeeds (the kokanee words and the
 * "Also, only if…" split — and that it never DROPS a document), and buildLicence over a small LicenceValue: draw order,
 * the youth path selecting the stored 16+ profile, asNeeds, no source line (owner 2026-11-04), closed / outside / tidal.
 */
import { describe, expect, it } from "vitest";
import type { LicenceValue, ProfileAnswer } from "../answers.generated";
import type { ByLaw, MayNeed, RegsInputs, RuleView } from "./inputs";
import {
  actTxt, buildLicence, classLawOf, licenceBlockLines, lx, mayWhyTxt, needLine, nymSays, onlyDocuments, patchNeeds, priceTxt, profileOf, whoTxt,
} from "./licence";
import type { NeedItemVM, Who } from "./model";
import type { SpeciesBook } from "./names";
import { ALL_WORDS, LIC } from "./words";
import { classLawSourcesOf, sourcesText } from "../tabSources";

const SP: SpeciesBook = { fish: { ST: { name: "Steelhead" }, SALMON: { name: "Salmon" }, RB: { name: "Rainbow trout" }, CH: { name: "Chinook" },
  WSG: { name: "White sturgeon" } }, groups: {} };

const DIMS = [["residency", ["resident", "non_resident", "non_resident_alien"]], ["age", ["16_plus", "under_16"]],
  ["guidance", ["non_guided", "guided"]], ["status", ["none", "indian_bc_resident", "metis", "disabled", "aged_65_plus"]]] as const;
const PROFILES = DIMS[0][1].flatMap((r) => DIMS[1][1].flatMap((a) => DIMS[2][1].flatMap((g) => DIMS[3][1].map((s) => `${r}/${a}/${g}/${s}`))));
const LABELS = PROFILES.map((p) => `label ${p}`);
const WHO: Record<string, Who> = {
  adult: { age: "adult", residency: "resident" }, adult_non: { age: "adult", residency: "non_resident" }, adult_alien: { age: "adult", residency: "non_resident_alien" },
  u16_res: { age: "u16", residency: "resident" }, u16_non: { age: "u16", residency: "non_resident" }, u16_alien: { age: "u16", residency: "non_resident_alien" },
};

const LICS = new Map<number, unknown>([
  [1, { entry_id: "zp:basic_licence", record_id: "basic_licence", kind: "requirement", label: "Anglers 16 and over need a basic angling licence to fish.", placement: "province", fields: { who: { age: ["16_plus"] } }, prov: {} }],
  [2, { entry_id: "zp:salmon_stamp", record_id: "salmon_stamp", kind: "requirement", label: "Anglers 16 and over need a Conservation Surcharge Stamp for salmon to keep salmon (not kokanee).", placement: "province", fields: {}, prov: {} }],
  [3, { entry_id: "zp:steelhead", record_id: "steelhead_targeting", kind: "requirement", label: "Steelhead stamp to fish for steelhead.", placement: "water", fields: {}, prov: {} }],
  [4, { entry_id: "zp:conduct", record_id: "angling_guide_licence", kind: "requirement", label: "You need an angling guide licence to guide anglers.", placement: "province", fields: {}, prov: {} }],
  [5, { entry_id: "zp:basic_licence", record_id: "under_16_non_resident", kind: "requirement", label: "Under 16 non-residents: be accompanied.", placement: "province", fields: {}, prov: {} }],
  [6, { entry_id: "zp:licence_administration", record_id: "carry_paper_licence", kind: "requirement", label: "Carry your paper licence.", placement: "province", fields: { conduct: ["carry_paper_licence"] }, prov: {} }],
]);
const BASIC = { doc: "basic_licence", when: { act: "fishing" }, base: true, prices: { year: 41.15, day: [11.43], eight_days: [22.86] } } as const;
const ADULT: ProfileAnswer = {
  documents: [BASIC, { doc: "steelhead_stamp", when: { act: "targeting", species: ["ST"] }, base: false, prices: { year: 28.57 } },
    { doc: "salmon_stamp", when: { act: "retaining", species: ["SALMON"] }, base: false, prices: { year: 17.14 } }],
  none_needed: false,
  requirements: [{ req: 3, when: { act: "targeting", species: ["ST"] }, paths: [{ need: ["steelhead_stamp"] }] },
    { req: 1, when: { act: "fishing" }, paths: [{ need: ["basic_licence"] }] },
    { req: 6, when: { act: "retaining_recorded" }, paths: [] },
    { req: 2, when: { act: "retaining", species: ["SALMON"] }, paths: [{ need: ["salmon_stamp"] }] }],
  guiding: [{ req: 4, paths: [{ need: ["angling_guide_licence"] }, { need: ["assistant_angling_guide_licence"] }] }],
};
const ADULT_NON: ProfileAnswer = { ...ADULT, documents: [{ ...BASIC, prices: { year: 62.87, day: [22.86], eight_days: [41.15] } }] };
const U16_NON: ProfileAnswer = { documents: [], none_needed: false, guiding: ADULT.guiding,
  requirements: [{ req: 5, when: { act: "fishing" }, paths: [
    { accompanied_by: { holding: "what_this_fishing_requires", who: { age: ["16_plus"] } }, quota: "counts_to_companion" },
    { as: { age: ["16_plus"], residency: ["non_resident", "non_resident_alien"] }, quota: "own" }] }] };
const U16_RES: ProfileAnswer = { documents: [], none_needed: true, requirements: [] };

/** the stored under-16 summary (pipeline licence.under_16_summary over the profiles above) */
const U16: LicenceValue["under_16"] = [
  { residency: "resident", label: "B.C. resident", none_needed: true, with_adult: null, buy: [], own_limit: true, says: "No licence or stamp needed, and you don’t have to fish with a licence holder. You keep your own limit." },
  { residency: "non_resident", label: "Canadian, other province", none_needed: false, with_adult: { who: "16 or older", counts: true },
    buy: [{ doc: "basic_licence", name: "Basic angling licence", prices: { year: 62.87, day: [22.86], eight_days: [41.15] } }], own_limit: true, says: "Fish with …" },
  { residency: "non_resident_alien", label: "From outside Canada", none_needed: false, with_adult: null, buy: [], own_limit: false, says: "No licence needed." }];

const frame = (over: Partial<Record<keyof typeof WHO, ProfileAnswer>> = {}): LicenceValue => {
  const ps: ProfileAnswer[] = PROFILES.map(() => ({ documents: [], none_needed: false, requirements: [] }));
  const at = (k: keyof typeof WHO, p: ProfileAnswer) => { ps[PROFILES.indexOf(`${WHO[k]!.residency}/${WHO[k]!.age === "u16" ? "under_16" : "16_plus"}/non_guided/none`)] = p; };
  at("adult", ADULT); at("adult_non", ADULT_NON); at("u16_res", U16_RES); at("u16_non", U16_NON);
  for (const [k, p] of Object.entries(over)) at(k as keyof typeof WHO, p!);
  return { holds: { holds: [], designations: [], stamp_period: false, contested: false, considered: [], wrong_water: [], waived: [], not_yet_mapped: [],
    displaced: {}, also_printed: { "3": [9] } }, profiles: ps, under_16: U16 };
};
const RULE = { f: { species: ["CH"], life_stage: "adult" } } as unknown as RuleView;
const INP = (o: { licence?: LicenceValue; key?: unknown; paper?: number[]; lics?: Map<number, unknown> } = {}): RegsInputs => ({
  key: o.key === undefined ? { tidal: false } : o.key, frames: { licence: o.licence ?? frame() }, lics: o.lics ?? LICS, partIx: 0,
  item: { parts: [{ paper_licence: o.paper ?? [7] }] }, rules: { get: () => RULE, has: () => true, size: 1 },
  statics: { profiles: PROFILES, profileDims: DIMS, profileLabels: LABELS, exportSpecies: SP, exportConduct: { carry_paper_licence: "Carry your paper licence" },
    exportLicences: { basic_licence: { name: "basic angling licence" }, salmon_stamp: { name: "Conservation Surcharge Stamp for salmon" },
      steelhead_stamp: { name: "Steelhead Conservation Surcharge Stamp" }, angling_guide_licence: { name: "angling guide licence" },
      assistant_angling_guide_licence: { name: "assistant angling guide licence" } } },
}) as unknown as RegsInputs;
const GLOSS = new Set(["under_16", "steelhead_stamp", "conservation_surcharge", "classified_waters"]);
const onlyIfOf = (vm: ReturnType<typeof buildLicence>): readonly NeedItemVM[] => {
  const b = vm!.blocks[0];
  if (b?.cls !== "needs" || !b.onlyIf) throw new Error("no 'Also, only if…' list first");
  return b.onlyIf.items;
};
const lines = (vm: ReturnType<typeof buildLicence>) => vm!.blocks.map((b) => [b.cls, ...licenceBlockLines(b)]);

describe("words", () => {
  it("priceTxt: year, each day price, each 8-day price, joined by ' · '; nothing for no prices", () => {
    expect(priceTxt({ year: 41.15, day: [11.43], eight_days: [22.86] })).toBe("$41.15 a year · $11.43 a day · $22.86 for 8 days");
    expect(priceTxt({ year: 17.1 })).toBe("$17.10 a year");
    expect(priceTxt({})).toBe("");
  });
  it("actTxt: each act; species by name; lengths over / under / between", () => {
    expect(actTxt({ act: "fishing" }, SP)).toBe("To fish here");
    expect(actTxt({ act: "targeting", species: ["ST"] }, SP)).toBe("To fish for steelhead");
    expect(actTxt({ act: "retaining", species: ["RB"], lengths: [{ min_cm: 50 }] }, SP)).toBe("To keep rainbow trout over 50 cm");
    expect(actTxt({ act: "retaining", lengths: [{ max_cm: 30 } as never, { min_cm: 30, max_cm: 50 } as never] }, SP)).toBe("To keep fish under 30 cm, 30–50 cm");
    expect(actTxt({ act: "retaining_recorded" }, SP)).toBe("When you keep a fish you must record");
    expect(actTxt({ act: "guiding" }, SP)).toBe("To guide anglers");
  });
  it("whoTxt: every angler; axis labels mid-sentence; the status words; lists joined by 'or'", () => {
    expect(whoTxt(null)).toBe("every angler");
    expect(whoTxt({ age: ["16_plus"] })).toBe("16 or older");
    expect(whoTxt({ residency: ["non_resident", "non_resident_alien"] })).toBe("canadian, other province or from outside Canada");
    expect(whoTxt({ residency: "resident", status: ["indian_bc_resident"] })).toBe("B.C. resident, a status First Nations person living in B.C.");
  });
  it("lx: the record's key; a stand-in for a missing record", () => {
    expect(lx(INP(), 2).key).toBe("zp:salmon_stamp::salmon_stamp");
    expect([lx(INP(), 99).key, lx(INP(), 99).label]).toEqual(["#L99", "(licensing record 99: missing from the page’s data)"]);
  });
  it("every fixed licence word is in ALL_WORDS (no-hand-facts)", () => {
    for (const w of [LIC.YOU_NEED, LIC.ONLY_IF_HEAD, LIC.PRICE_NOTE, LIC.NOT_KOKANEE, "B.C. resident", "Under 16", LIC.A_YEAR, "Keep ", "? ", LIC.FOR_8_DAYS, LIC.LOWER_FOLD, LIC.BOOK_FOLD])
      expect(ALL_WORDS.has(w), w).toBe(true);
    expect(ALL_WORDS.has("16_plus")).toBe(false);   // a dimension value is a key, never said
  });
});

describe("the angler", () => {
  it("11. profileOf: adult res/non/alien, u16 res/non/alien = 0, 20, 40, 10, 30, 50", () => {
    const s = INP().statics;
    expect([WHO.adult, WHO.adult_non, WHO.adult_alien, WHO.u16_res, WHO.u16_non, WHO.u16_alien].map((w) => profileOf(w!, s))).toEqual([0, 20, 40, 10, 30, 50]);
  });
});

describe("patchNeeds", () => {
  const it_ = (name: string, when: string): NeedItemVM => ({ name, terms: [], when, price: null, book: [] });
  const BASIC_I = it_("Basic angling licence", "Needed to fish at all"), ST_I = it_("Steelhead Conservation Surcharge Stamp", "Only if you fish for steelhead, even to release them"),
    SA_I = it_("Conservation Surcharge Stamp for salmon", "Only if you keep salmon");
  it("moves the 'Only if' items under 'Also, only if…' and keeps every item (never drops a document)", () => {
    const p = patchNeeds([ST_I, BASIC_I, SA_I], () => false);
    expect([p.items.map((x) => x.name), p.onlyIf?.label, p.onlyIf?.items.map((x) => x.name)]).toEqual([
      ["Basic angling licence"], "Also, only if…", ["Steelhead Conservation Surcharge Stamp", "Conservation Surcharge Stamp for salmon"]]);
  });
  it("no split when none or all are conditional", () => {
    expect(patchNeeds([BASIC_I], () => false).onlyIf).toBeNull();
    expect(patchNeeds([ST_I, SA_I], () => false)).toEqual({ items: [ST_I, SA_I], onlyIf: null });
  });
  it("(not kokanee): only on a salmon item whose record says so, once", () => {
    expect(patchNeeds([BASIC_I, SA_I], (x) => x === SA_I).onlyIf!.items[0]!.when).toBe("Only if you keep salmon (not kokanee)");
    expect(patchNeeds([BASIC_I, SA_I], () => false).onlyIf!.items[0]!.when).toBe("Only if you keep salmon");
    const done = it_("Conservation Surcharge Stamp for salmon", "Only if you keep salmon (not kokanee)");
    expect(patchNeeds([BASIC_I, done], () => true).onlyIf!.items[0]!.when).toBe("Only if you keep salmon (not kokanee)");
    expect(patchNeeds([it_("Basic angling licence", "Needed to fish at all.")], () => true).items[0]!.when).toBe("Needed to fish at all.");
  });
});

describe("buildLicence", () => {
  it("adult resident: choices, label, You need / Also, only if…, paper line, guiding fold; no source line", () => {
    const vm = buildLicence(INP(), WHO.adult!, { closed: false, glossary: GLOSS })!;
    expect([vm.question, vm.questionTerms, vm.label]).toEqual(["Who is fishing?", ["under_16"], "label resident/16_plus/non_guided/none"]);
    expect(vm.axes.map((a) => [a.axis, a.aria, a.options.map((o) => `${o.value}:${o.text}:${o.checked}`)])).toEqual([
      ["age", "Who is fishing?", ["adult:16 or older:true", "u16:Under 16:false"]],
      ["res", "Who is fishing?", ["resident:B.C. resident:true", "non_resident:Canadian, other province:false", "non_resident_alien:From outside Canada:false"]]]);
    expect(lines(vm)).toEqual([
      ["needs", "You need", "Basic angling licence Needed to fish at all $41.15 a year · $11.43 a day · $22.86 for 8 days Get a licence or see today’s prices ↗", "Also, only if…",
        "Steelhead Conservation Surcharge Stamp ⓘ Only if you fish for steelhead, even to release them $28.57 a year",
        "Conservation Surcharge Stamp for salmon ⓘ Only if you keep salmon (not kokanee) $17.14 a year",
        "Prices as printed in the B.C. Synopsis, before tax."],
      ["paper", "Keep an adult chinook? Carry your paper licence (16 and over) and record it right away."],
      ["lostlist lopen", "If you are guiding other anglers", "For every angler:", "You need an angling guide licence to guide anglers.",
        "angling guide licence", "or", "assistant angling guide licence"]]);
    expect("src" in vm).toBe(false);   // (owner 2026-11-04) the licence sources line and its sheet are removed
  });
  it("(not kokanee) only where the salmon stamp's own stored record says it", () => {
    const lics = new Map(LICS); lics.set(2, { ...(LICS.get(2) as object), label: "Anglers 16 and over need a Conservation Surcharge Stamp for salmon to keep salmon." });
    const only = (inp: RegsInputs) => onlyIfOf(buildLicence(inp, WHO.adult!, { closed: false, glossary: GLOSS })).map((x) => x.when);
    expect(only(INP({ lics }))).toEqual(["Only if you fish for steelhead, even to release them", "Only if you keep salmon"]);
    expect(only(INP())).toEqual(["Only if you fish for steelhead, even to release them", "Only if you keep salmon (not kokanee)"]);
  });
  it("a stamp's ⓘ opens its own term; a release without it, the general term", () => {
    const termsOf = (gloss: ReadonlySet<string>) => onlyIfOf(buildLicence(INP(), WHO.adult!, { closed: false, glossary: gloss })).map((x) => x.terms);
    expect(termsOf(new Set([...GLOSS, "stamp_salmon_stamp"]))).toEqual([["steelhead_stamp"], ["stamp_salmon_stamp"]]);
    expect(termsOf(GLOSS)).toEqual([["steelhead_stamp"], ["conservation_surcharge"]]);
  });
  it("the glossary filters every ⓘ", () => {
    const vm = buildLicence(INP(), WHO.adult!, { closed: false, glossary: new Set() })!;
    expect([vm.questionTerms, needLine(onlyIfOf(vm)[0]!)])
      .toEqual([[], "Steelhead Conservation Surcharge Stamp Only if you fish for steelhead, even to release them $28.57 a year"]);
  });
  it("no paper line without the part's paper_licence rules", () => {
    expect(lines(buildLicence(INP({ paper: [] }), WHO.adult!, { closed: false, glossary: GLOSS })).map((l) => l[0])).toEqual(["needs", "lostlist lopen"]);
  });
  // (T1970, isbug-r76-hand-1) a creek with no name has no part facts: its duties are read from its rule set and its stored year
  const creek = (o: { hatchery?: string; reach?: number[]; trib?: number[] } = {}): RegsInputs => {
    const rules: Record<number, unknown> = {
      7: { f: { species: ["CH"], life_stage: "adult", record_retention: true }, species: ["CH"] },
      8: { f: { species: ["ST"], origin: "hatchery", record_retention: true }, species: ["ST"] },
      9: { f: { species: ["ST"], origin: "hatchery", take: 2 }, species: ["ST"] } };
    const seg = (status: string) => ({ fish: { ST: { hatchery: { status }, wild: { status: "release" }, lead: null } } });
    return { ...INP(), item: null, ruleset: { reach: o.reach ?? [9, 8, 7], trib: o.trib ?? [] },
             rules: { get: (i: number) => rules[i] }, year: { rowsBySeg: [seg("closed"), null, seg(o.hatchery ?? "keep")] } } as unknown as RegsInputs;
  };
  const paper = (inp: RegsInputs) => lines(buildLicence(inp, WHO.adult!, { closed: false, glossary: GLOSS })).filter((l) => l[0] === "paper").map((l) => l[1]);
  it("(T1970) a creek with no name: the same paper line, for a fish that may be kept there on some day", () => {
    expect(paper(creek({ reach: [9], trib: [8] }))).toEqual(["Keep a hatchery steelhead? Carry your paper licence (16 and over) and record it right away."]);
  });
  it("(T1970) no line for a steelhead nobody may keep there all year; the adult chinook, which DFO sets, stays", () => {
    expect(paper(creek({ hatchery: "release" }))).toEqual(["Keep an adult chinook? Carry your paper licence (16 and over) and record it right away."]);
    expect(paper(creek({ hatchery: "closed", reach: [9, 8] }))).toEqual([]);
  });
  it("under 16, non-resident: the youth box words the stored under_16 entry (who, counts, buy names, first price)", () => {
    const vm = buildLicence(INP(), WHO.u16_non!, { closed: false, glossary: GLOSS })!;
    expect(lines(vm).slice(0, 2)).toEqual([
      ["classbox youth", "Under 16: no licence needed if you fish with a licensed adult ⓘ Fish with someone 16 or older who holds what this fishing needs (Basic angling licence). What you keep counts toward their limit. Or buy the Basic angling licence yourself to have your own limit."],
      ["needs", "You need", "Nothing, if you fish with a licensed adult (16 or older) What you keep counts toward their limit",
        "Basic angling licence Or, for your own limit: what a 16+ angler buys $62.87 a year · $22.86 a day · $41.15 for 8 days Get a licence or see today’s prices ↗",
        "Prices as printed in the B.C. Synopsis, before tax."]]);
  });
  it("(T789 G10, owner 2026-11-17 'Yes, each its own price.') several documents to buy: each says its own price", () => {
    const u = [{ ...U16[1]!, buy: [
      { doc: "basic_licence", name: "Basic angling licence", prices: { year: 62.87, day: [22.86], eight_days: [41.15] } },
      { doc: "steelhead_stamp", name: "Steelhead stamp", prices: { year: 68.57 } },
      { doc: "classified_waters_licence", name: "Classified Waters Licence", prices: { day: [22.86] } },
      { doc: "unpriced", name: "Unpriced thing", prices: {} }] }];
    const vm = buildLicence(INP({ licence: { ...frame(), under_16: u } }), WHO.u16_non!, { closed: false, glossary: GLOSS })!;
    expect(lines(vm)[1]).toEqual(["needs", "You need", "Nothing, if you fish with a licensed adult (16 or older) What you keep counts toward their limit",
      "Basic angling licence ($62.87 a year · $22.86 a day · $41.15 for 8 days) + Steelhead stamp ($68.57 a year) + Classified Waters Licence ($22.86 a day) + Unpriced thing Or, for your own limit: what a 16+ angler buys Get a licence or see today’s prices ↗",
      "Prices as printed in the B.C. Synopsis, before tax."]);
  });
  // MUTATION: draw the box only where the child buys no document -> a child near Creston is told a permit is all they need
  it("(T1658) under 16, non-resident, with a permit of their own to buy: the permit first, then both ways, the permit once", () => {
    const permit = { doc: "salmon_stamp", name: "Creston Valley permit", prices: { year: 20 } };
    const u = [{ ...U16[1]!, buy: [permit, ...U16[1]!.buy] }];
    const over = { u16_non: { ...U16_NON, documents: [{ doc: "salmon_stamp", when: { act: "fishing" }, base: true, prices: { year: 20 } }] } } as never;
    const vm = buildLicence(INP({ licence: { ...frame(over), under_16: u } }), WHO.u16_non!, { closed: false, glossary: GLOSS })!;
    expect(lines(vm).slice(0, 2)).toEqual([
      ["classbox youth", "Under 16: no licence needed if you fish with a licensed adult ⓘ Fish with someone 16 or older who holds what this fishing needs (Creston Valley permit, Basic angling licence). What you keep counts toward their limit. Or buy the Basic angling licence yourself to have your own limit."],
      ["needs", "You need", "Conservation Surcharge Stamp for salmon ⓘ Needed to fish at all $20.00 a year",
        "Nothing else, if you fish with a licensed adult (16 or older) What you keep counts toward their limit",
        "Basic angling licence Or, for your own limit: what a 16+ angler buys $62.87 a year · $22.86 a day · $41.15 for 8 days Get a licence or see today’s prices ↗",
        "Prices as printed in the B.C. Synopsis, before tax."]]);
  });
  it("under 16, resident (none needed): the box becomes the one 'You need' item; 'Nothing is required' is not said", () => {
    expect(lines(buildLicence(INP(), WHO.u16_res!, { closed: false, glossary: GLOSS }))).toEqual([["needs", "You need",
      "No licence needed to fish here No licence or stamp needed, and you don’t have to fish with a licence holder. You keep your own limit. The fishing rules and limits still apply."]]);
  });
  // MUTATION: say the box's stamp dates to every angler -> a B.C. child reads "No licence needed" and "Steelhead Stamp needed" together
  it("(T1672) under 16, resident, on a Classified Water with a stamp period: no word asks for a stamp; the box stays a box", () => {
    const box = (over: object) => new Map(LICS).set(20, { entry_id: "r6:x", record_id: "x", kind: "designation", label: "Class II", placement: "on_designation",
      fields: { classified: "II", unit_name: "Lakelse River", ...over }, prov: {} });
    const dates = { steelhead_stamp_during: { when: { dates: [{ from: { month: 9, day: 1 }, to: { month: 5, day: 31 } }] } } };
    const f = frame(), licence = { ...f, holds: { ...f.holds, designations: [20], stamp_period: true } } as LicenceValue;
    const of = (who: Who, over: object) => lines(buildLicence(INP({ licence, lics: box(over), paper: [] }), who, { closed: false, glossary: GLOSS }));
    const child = [["classbox", "Class II Classified Water ⓘ Licence unit: Lakelse River."], ["needs", "You need",
      "No licence needed to fish here No licence or stamp needed, and you don’t have to fish with a licence holder. You keep your own limit. The fishing rules and limits still apply."]];
    expect(of(WHO.u16_res!, dates)).toEqual(child);
    expect(of(WHO.u16_res!, { steelhead_stamp_waived: true })).toEqual(child);
    expect(of(WHO.adult!, dates)[0]![1]).toContain("Steelhead Stamp needed");
  });
  it("(T1672) onlyDocuments: none for a B.C. child, the permit alone near Creston; null for an adult and a visiting child", () => {
    const permit = { ...U16_RES, none_needed: false, documents: [{ doc: "creston_permit", when: { act: "fishing" }, base: true, prices: {} }] } as never;
    const of = (who: Who, over = {}) => { const d = onlyDocuments(INP({ licence: frame(over) }), who); return d && [...d]; };
    expect([of(WHO.u16_res!), of(WHO.u16_res!, { u16_res: permit }), of(WHO.adult!), of(WHO.u16_non!)]).toEqual([[], ["creston_permit"], null, null]);
  });
  // MUTATION: leave the 16+ answer's other documents out -> a visiting child buys the basic licence and keeps a salmon with no stamp
  it("(T1672) under 16, non-resident: the own limit says the 16+ answer's other documents and the book's terms of what is bought", () => {
    const TERM = "Each licence may not exceed 8 consecutive days.";
    const lics = new Map(LICS).set(12, { entry_id: "zp:cwl", record_id: "cwl_non_resident", kind: "licence_terms", label: "per day", verbatim: TERM, fields: { document: "classified_waters_licence" }, prov: {} });
    const cw = { doc: "classified_waters_licence", when: { act: "fishing" }, base: true, prices: { day: [22.86] } };
    const adult_non = { ...ADULT, documents: [{ ...BASIC, prices: { year: 62.87 } }, cw, ...ADULT.documents.slice(1)],
      requirements: [...ADULT.requirements, { req: 1, when: { act: "fishing" }, paths: [{ need: ["classified_waters_licence"] }], terms: [12] }] } as never;
    const u = [{ ...U16[1]!, buy: [{ doc: "basic_licence", name: "Basic angling licence", prices: { year: 62.87 } }, { doc: "classified_waters_licence", name: "Classified Waters Licence", prices: { day: [22.86] } }] }];
    const vm = buildLicence(INP({ licence: { ...frame({ adult_non }), under_16: u }, lics }), WHO.u16_non!, { closed: false, glossary: GLOSS })!;
    expect(lines(vm)[1]).toEqual(["needs", "You need", "Nothing, if you fish with a licensed adult (16 or older) What you keep counts toward their limit",
      `Basic angling licence ($62.87 a year) + Classified Waters Licence ($22.86 a day) Or, for your own limit: what a 16+ angler buys From the B.C. Synopsis: ${TERM}`,
      "For your own limit you also need:",
      "Steelhead Conservation Surcharge Stamp ⓘ Only if you fish for steelhead, even to release them $28.57 a year",
      "Conservation Surcharge Stamp for salmon ⓘ Only if you keep salmon (not kokanee) $17.14 a year Get a licence or see today’s prices ↗",
      "Prices as printed in the B.C. Synopsis, before tax."]);
  });
  it("a profile with no requirement and nothing needed: 'This angler needs nothing here.'", () => {
    const vm = buildLicence(INP(), WHO.adult_alien!, { closed: false, glossary: GLOSS })!;
    expect(lines(vm)).toEqual([["muted", "This angler needs nothing here."]]);
  });
  it("closed day: no section (owner 2026-11-04, nothing under it); outside B.C.: null; tidal: the stored tidal words", () => {
    expect(buildLicence(INP(), WHO.adult!, { closed: true, glossary: GLOSS })).toBeNull();
    expect(buildLicence(INP(), WHO.adult!, { closed: false, glossary: GLOSS })).not.toBeNull();
    expect(buildLicence(INP({ key: null }), WHO.adult!, { closed: false, glossary: GLOSS })).toBeNull();
    const tidal = { holds: { tidal: { tidal: true, note: "n", see: [], licence: "federal Tidal Waters Sport Fishing Licence" } }, profiles: [] } as unknown as LicenceValue;
    expect(lines(buildLicence(INP({ licence: tidal }), WHO.adult!, { closed: false, glossary: GLOSS }))).toEqual([["classbox", "Tidal water federal Tidal Waters Sport Fishing Licence"]]);
  });
});

describe("T670 G7 / RULINGS Li13: a classified water's Licence tab lists its p.7 terms, in the book's words", () => {
  const BOOKING = "A first-come-first-serve booking system is in place for these Kootenay Class II waters: Michel Creek, Skookumchuck Creek, and the Wigwam River.";
  const PER_DAY = "If you are a NON-GUIDED “Non-Resident” or NON-GUIDED “Non-Resident Alien”: Your Classified Waters Licence for Class I or Class II waters is sold on a per day basis and is date and water-specific.";
  const FEE = "If you are a resident of B.C. and disabled: You may qualify for a basic freshwater angling licence at the reduced fee of $1.14.";
  const LICS_CW = new Map<number, unknown>([...LICS,
    [10, { entry_id: "zp:classified_waters_licence", record_id: "cwl", kind: "requirement", label: "Classified Waters Licence while classified.", placement: "on_designation", fields: {}, prov: {} }],
    [11, { entry_id: "zp:classified_waters_licence", record_id: "cwl_booking", kind: "licence_terms", label: "booking", verbatim: BOOKING, fields: { document: "classified_waters_licence" }, prov: {} }],
    [12, { entry_id: "zp:classified_waters_licence", record_id: "cwl_non_resident", kind: "licence_terms", label: "per day", verbatim: PER_DAY, fields: { document: "classified_waters_licence" }, prov: {} }],
    [13, { entry_id: "zp:licence_administration", record_id: "basic_one_per_year", kind: "licence_terms", label: "one a year", verbatim: "You are only permitted one annual angling licence per year.", fields: { document: "basic_licence" }, prov: {} }],
    [14, { entry_id: "zp:licence_administration", record_id: "basic_disabled_fee", kind: "licence_terms", label: "disabled fee", verbatim: FEE, fields: { document: "basic_licence", fee_cad: 1.14 }, prov: {} }],
  ]);
  const VISITOR: ProfileAnswer = {
    documents: [{ ...BASIC, prices: { year: 62.87 } }, { doc: "classified_waters_licence", when: { act: "fishing", on: "classified_period" }, base: true, prices: { day: [22.86] } }],
    none_needed: false,
    requirements: [{ req: 1, when: { act: "fishing" }, paths: [{ need: ["basic_licence"] }], terms: [13] },
      // the stored answer hangs the booking twice (two requirements): drawn once
      { req: 10, when: { act: "fishing", on: "classified_period" }, paths: [{ need: ["classified_waters_licence"] }], terms: [11, 12] },
      { req: 10, when: { act: "fishing", on: "classified_period" }, paths: [{ need: ["classified_waters_licence"] }], terms: [11] }] };
  const cwlItem = (answer: ProfileAnswer, lics = LICS_CW) => {
    const vm = buildLicence(INP({ licence: frame({ adult_non: answer }), lics, paper: [] }), WHO.adult_non!, { closed: false, glossary: GLOSS })!;
    const needs = vm.blocks.find((b) => b.cls === "needs");
    if (needs?.cls !== "needs") throw new Error("no 'You need' list");
    return { needs, cw: needs.items.find((x) => /classified/i.test(x.name))! };
  };
  it("the Classified Waters Licence item carries each term the answer names for it, once, in the book's words; the whole line pinned", () => {
    const { needs, cw } = cwlItem(VISITOR);
    expect(cw.book).toEqual([BOOKING, PER_DAY]);
    expect(needLine(cw)).toBe(`Classified waters licence ⓘ Needed to fish at all $22.86 a day From the B.C. Synopsis: ${BOOKING} ${PER_DAY}`);
    // the basic licence's one-annual-licence term is NOT drawn (owner 2026-11-12, "Show the fee only"); a non-resident has no fee line
    expect(needs.items.find((x) => /basic/i.test(x.name))!.book).toEqual([]);
  });
  it("mutation: an answer that names no term draws none", () => {
    const bare: ProfileAnswer = { ...VISITOR, requirements: VISITOR.requirements.map(({ terms: _t, ...r }) => r) };
    expect(cwlItem(bare).cw.book).toEqual([]);
  });
  it("a term the answer names that the release does not hold is an error, never a silent gap", () => {
    const lics = new Map(LICS_CW); lics.delete(12);
    expect(() => cwlItem(VISITOR, lics)).toThrow(/licensing record 12/);
  });
});

describe("T670 (owner 2026-11-12, 'Show the fee only'): the basic licence shows the disabled-resident fee line, never the one-licence line", () => {
  const FEE = "If you are a resident of B.C. and disabled: You may qualify for a basic freshwater angling licence at the reduced fee of $1.14.";
  const ONE = "You are only permitted one annual angling licence per year.";
  const LICS_B = new Map<number, unknown>([...LICS,
    [13, { entry_id: "zp:licence_administration", record_id: "basic_one_per_year", kind: "licence_terms", label: "one a year", verbatim: ONE, fields: { document: "basic_licence" }, prov: {} }],
    [14, { entry_id: "zp:licence_administration", record_id: "basic_disabled_fee", kind: "licence_terms", label: "fee", verbatim: FEE, fields: { document: "basic_licence", fee_cad: 1.14 }, prov: {} }]]);
  const basicReq = (terms: number[]) => ({ req: 1, when: { act: "fishing" as const }, paths: [{ need: ["basic_licence"] }], terms });
  // the stored answers: the plain resident adult holds the one-licence term only (the fee term is the disabled profile's); the disabled one both
  const PLAIN: ProfileAnswer = { ...ADULT, requirements: [basicReq([13])] };
  const DISABLED: ProfileAnswer = { ...ADULT, requirements: [basicReq([13, 14])] };
  const slot = (k: string) => PROFILES.indexOf(k);
  const basicOf = (who: Who, lics = LICS_B, over: Record<number, ProfileAnswer> = { [slot("resident/16_plus/non_guided/none")]: PLAIN, [slot("resident/16_plus/non_guided/disabled")]: DISABLED }) => {
    const f = frame(); const profiles = [...f.profiles]; for (const [i, a] of Object.entries(over)) profiles[Number(i)] = a;
    const vm = buildLicence(INP({ licence: { ...f, profiles }, lics, paper: [] }), who, { closed: false, glossary: GLOSS })!;
    const needs = vm.blocks.find((b) => b.cls === "needs");
    if (needs?.cls !== "needs") throw new Error("no 'You need' list");
    return needs.items.find((x) => /basic/i.test(x.name))!;
  };
  it("a B.C. resident adult: the fee sentence, in the book's words, under the basic licence; the one-licence line stays off", () => {
    const it_ = basicOf(WHO.adult!);
    expect(it_.book).toEqual([FEE]);
    expect(needLine(it_)).toBe(`Basic angling licence Needed to fish at all $41.15 a year · $11.43 a day · $22.86 for 8 days ${LIC.BUY_LINK} ${LIC.BOOK_TERMS} ${FEE}`);
    expect(JSON.stringify(it_)).not.toContain("one annual");
  });
  // MUTATION: read no answer for people of 65 and over -> the p.5 price is nowhere in the app (T1674, kinds-3)
  it("(T1674) the price for people of 65 and over, from their own stored answer, after the disabled fee; none where it is this angler's own price, none for a non-resident", () => {
    const old = (year: number): Record<number, ProfileAnswer> => ({ [slot("resident/16_plus/non_guided/none")]: PLAIN, [slot("resident/16_plus/non_guided/disabled")]: DISABLED,
      [slot("resident/16_plus/non_guided/aged_65_plus")]: { ...PLAIN, documents: [{ ...BASIC, prices: { year } }] } });
    expect(basicOf(WHO.adult!, LICS_B, old(5.71)).book).toEqual([FEE, "If you are a resident of B.C. and 65 or over: You may buy the annual licence for $5.71."]);
    expect(basicOf(WHO.adult!, LICS_B, old(41.15)).book).toEqual([FEE]);
    expect(basicOf(WHO.adult_non!, LICS_B, { ...old(5.71), [slot("non_resident/16_plus/non_guided/none")]: { ...ADULT_NON, requirements: [basicReq([13])] } }).book).toEqual([]);
  });
  // MUTATION: say it without reading the stored answer -> a release that asks a permit of that status says "needs no licence"
  it("(T2140) a person registered under the Indian Act needs none: said from their own stored answer, last; not where it asks for a document, nor to a non-resident", () => {
    const SAYS = "A person registered under the Indian Act who lives in B.C. needs no licence or stamp to fish here.";
    const with_ = (a: ProfileAnswer): Record<number, ProfileAnswer> => ({ [slot("resident/16_plus/non_guided/none")]: PLAIN, [slot("resident/16_plus/non_guided/disabled")]: DISABLED,
      [slot("resident/16_plus/non_guided/indian_bc_resident")]: a });
    expect(basicOf(WHO.adult!, LICS_B, with_({ documents: [], none_needed: true, requirements: [] })).book).toEqual([FEE, SAYS]);
    expect(basicOf(WHO.adult!, LICS_B, with_(PLAIN)).book).toEqual([FEE]);
    expect(basicOf(WHO.adult!, LICS_B, with_({ documents: [], none_needed: false, requirements: [] })).book).toEqual([FEE]);
    expect(basicOf(WHO.adult_non!, LICS_B, { ...with_({ documents: [], none_needed: true, requirements: [] }), [slot("non_resident/16_plus/non_guided/none")]: { ...ADULT_NON, requirements: [basicReq([13])] } }).book).toEqual([]);
  });
  it("a non-resident has no fee line (the sentence is for B.C. residents)", () => {
    expect(basicOf(WHO.adult_non!, LICS_B, { [slot("non_resident/16_plus/non_guided/none")]: { ...ADULT_NON, requirements: [basicReq([13])] } }).book).toEqual([]);
  });
  it("mutation: a release whose disabled answer carries no fee term draws none", () => {
    expect(basicOf(WHO.adult!, LICS_B, { [slot("resident/16_plus/non_guided/none")]: PLAIN, [slot("resident/16_plus/non_guided/disabled")]: PLAIN }).book).toEqual([]);
  });
  it("a fee term the answer names that the release does not hold is an error, never a silent gap", () => {
    const lics = new Map(LICS_B); lics.delete(14);
    expect(() => basicOf(WHO.adult!, lics)).toThrow(/licensing record 14/);
  });
});

describe("T801 item 2: the class box says the book's separate-licence line for non-residents, after the stamp words", () => {
  const SAYS = "Non-residents and non-resident aliens require separate licences describing which section they are fishing.";
  const WAIVER = "Steelhead Stamp not required upstream of the Kitsumkalum";
  const des = (over: Record<string, unknown> = {}) => ({ entry_id: "r6:skeena_river", record_id: "skeena_river_section_4", kind: "designation",
    label: "Class II", placement: "on_designation", fields: { classified: "II", unit_name: "Skeena River Section 4" }, prov: {}, ...over });
  const box = (d: Record<string, unknown>) => {
    const f = frame(); const lics = new Map(LICS); lics.set(20, d);
    const licence = { ...f, holds: { ...f.holds, designations: [20] } } as LicenceValue;
    const vm = buildLicence(INP({ licence, lics, paper: [] }), WHO.adult!, { closed: false, glossary: GLOSS })!;
    return lines(vm).find((l) => l[0] === "classbox")!.slice(1).join(" ");
  };
  it("with the note: one plain sentence after the unit", () => {
    expect(box(des({ non_resident_note: { says: SAYS } }))).toBe(`Class II Classified Water ⓘ Licence unit: Skeena River Section 4. ${SAYS}`);
  });
  it("the note follows the stamp text", () => {
    expect(box(des({ stamp_waiver: { says: WAIVER + "." }, non_resident_note: { says: SAYS } })))
      .toBe(`Class II Classified Water ⓘ Licence unit: Skeena River Section 4. ${WAIVER}. ${SAYS}`);
  });
  it("absent or null: no line", () => {
    const plain = "Class II Classified Water ⓘ Licence unit: Skeena River Section 4.";
    expect(box(des())).toBe(plain);
    expect(box(des({ non_resident_note: null }))).toBe(plain);
  });
});

describe("T789 G8 (owner 2026-11-17 'Yes, ship it'): the closures to the non-resident alien this part's rule set holds", () => {
  const SEDAN = "People from outside Canada may not fish here on Saturdays and Sundays, Jul 1–Dec 31, without a licensed guide — between the Shegunia River confluence and the Sedan Creek confluence";
  // (G8 final shape) on a tributary part Python composes the whole line into `says`; `of` is data only and never drawn
  const GLACIER = "Lakelse River and its tributaries: People from outside Canada may not fish here all year without a licensed guide — between Lakelse Lake and power line crossing";
  const TWO: LicenceValue["alien_closures"] = [{ rule: 41, of: null, says: SEDAN }, { rule: 7, of: "Lakelse River", says: GLACIER }];
  const ALIEN = "non_resident_alien/16_plus/non_guided/none";
  const vmOf = (who: Who, alien_closures?: LicenceValue["alien_closures"], anglerClosed?: ReadonlySet<number>) => {
    const f = frame({ adult_alien: ADULT_NON });
    return buildLicence(INP({ licence: alien_closures === undefined ? f : { ...f, alien_closures }, paper: [] }), who, { closed: false, glossary: GLOSS, ...(anglerClosed ? { anglerClosed } : {}) })!;
  };
  const notes = (vm: ReturnType<typeof buildLicence>) => vm!.blocks.filter((b) => b.cls === "scopenote").map((b) => licenceBlockLines(b));
  it("from outside Canada: each its own note, the stored words unchanged, in stored order, before the 'You need' list", () => {
    expect(PROFILES.indexOf(ALIEN)).toBe(40);
    const vm = vmOf(WHO.adult_alien!, TWO);
    expect(notes(vm)).toEqual([[`${SEDAN}.`], [`${GLACIER}.`]]);
    expect(lines(vm).map((l) => l[0])).toEqual(["scopenote", "scopenote", "needs", "lostlist lopen"]);
    // under 16 from outside Canada: the same part, the same closures
    expect(notes(vmOf(WHO.u16_alien!, TWO))).toEqual([[`${SEDAN}.`], [`${GLACIER}.`]]);
  });
  it("(T1885, owner 2026-12-24) the one that holds on the page's day says so", () => {
    expect(notes(vmOf(WHO.adult_alien!, TWO, new Set([41])))).toEqual([[`${SEDAN} (applies {day}).`], [`${GLACIER}.`]]);
  });
  it("a B.C. resident or a Canadian from another province: no note, whatever the part holds", () => {
    for (const w of [WHO.adult!, WHO.adult_non!, WHO.u16_res!, WHO.u16_non!]) {
      const vm = vmOf(w, TWO);
      expect(notes(vm)).toEqual([]);
      expect(JSON.stringify(vm)).not.toContain("People from outside Canada");
    }
  });
  it("a part that holds none (null, absent, empty): no note, the tab as before", () => {
    const before = lines(vmOf(WHO.adult_alien!));
    expect(notes(vmOf(WHO.adult_alien!))).toEqual([]);
    expect(lines(vmOf(WHO.adult_alien!, null))).toEqual(before);
    expect(lines(vmOf(WHO.adult_alien!, []))).toEqual(before);
  });
});

describe("(T1879) the Bella Coola's licence, not needed until steelhead fishing reopens, is said once on the Licence tab", () => {
  const SLEEPS = { entry_id: "r5:bella_coola@5-8", record_id: "bella_coola", kind: "designation", label: "Class II", verbatim: "", placement: "sections",
    fields: { classified: "II", unit_name: "Atnarko/Bella Coola Rivers", suspended_while: [{ rule_id: "r13", verbatim: "not required until reopened to steelhead fishing" }] },
    period: { kind: "dates", dates: [{ from_month: 3, from_day: 1, to_month: 5, to_day: 31 }], says: "Classified (Class II) Mar 1-May 31" }, prov: {} };
  const tab = (who: Who, designations: number[] = []) => {
    const f = frame({ adult_alien: ADULT_NON }), lics = new Map(LICS).set(46, SLEEPS);
    const licence = { ...f, holds: { ...f.holds, designations, considered: [46] } } as LicenceValue;
    return lines(buildLicence({ ...INP({ licence, lics, paper: [] }), day: { month: 4, day: 1 } } as RegsInputs, who, { closed: false, glossary: GLOSS }));
  };
  const SAID = ["scopenote", "Class II water · Mar 1–May 31 · no Classified Waters Licence needed until steelhead fishing reopens."];
  it("before the list of what you need, for every angler of 16 or more", () => {
    expect(tab(WHO.adult!).slice(0, 2).map((l) => l[0])).toEqual(["scopenote", "needs"]);
    expect(tab(WHO.adult!)[0]).toEqual(SAID);
    expect(tab(WHO.adult_alien!)[0]).toEqual(SAID);
  });
  it("not for a child, and not once the licence is in force again", () => {
    expect(tab(WHO.u16_res!).filter((l) => l[0] === "scopenote")).toEqual([]);
    expect(tab(WHO.adult!, [46]).filter((l) => l[0] === "scopenote")).toEqual([]);
  });
});

describe("T973 (owner 2026-11-20 13:22): a carried unit shows as Classified Waters, the why behind a fold", () => {
  const STELLAKO = { entry_id: "r6:stellako_river", record_id: "stellako_river", kind: "designation", label: "Class II", placement: "sections",
    fields: { classified: "II", unit_name: "Stellako River" }, prov: {} };
  const lics = new Map(LICS); lics.set(20, STELLAKO);
  lics.set(21, { entry_id: "zp:classified_waters_licence", record_id: "classified_waters_licence", kind: "requirement",
    label: "Non-residents need a Classified Waters Licence.", placement: "on_designation", fields: {}, prov: {} });
  const CWL = { doc: "classified_waters_licence", when: { act: "fishing", on: "classified_period" }, base: true, prices: { day: [22.86] } } as const;
  const withUnit = (): LicenceValue => {
    const f = frame({ adult_non: { ...ADULT_NON, documents: [...ADULT_NON.documents, CWL],
      requirements: [...ADULT_NON.requirements, { req: 21, when: CWL.when, paths: [{ need: ["classified_waters_licence"] }] }] } });
    return { ...f, holds: { ...f.holds, designations: [20] } } as LicenceValue;
  };
  const note = (o: Partial<MayNeed> = {}): MayNeed =>
    ({ unitName: "Stellako River", classified: "II", when: null, through: ["Endako River"], part: false, licence: withUnit(), ...o });
  const WHY = "Stellako River’s Class II covers its tributaries. Endako River has its own line in the B.C. Synopsis without Classified Waters, "
    + "so it may not apply here. Check with a CO.";
  const vm = (who: Who, mayNeed?: readonly MayNeed[], licence: LicenceValue = frame()) =>
    buildLicence({ ...INP({ licence, lics, paper: [] }), ...(mayNeed === undefined ? {} : { mayNeed }) } as RegsInputs, who, { closed: false, glossary: GLOSS })!;
  /** the blocks with every `why` taken out: what is left must be a real unit's blocks exactly */
  const unwhy = (v: ReturnType<typeof vm>) => JSON.parse(JSON.stringify(v.blocks, (k, x) => k === "why" ? undefined : x));
  const whys = (v: ReturnType<typeof vm>) => JSON.stringify(v.blocks).match(/"why":"[^"]*"/g) ?? [];
  it("the same rows as a real unit of that class, for every angler, but for the why — once, on the Classified Waters row", () => {
    for (const who of Object.values(WHO)) {
      const real = vm(who, undefined, withUnit()), carried = vm(who, [note()]);
      expect(unwhy(carried)).toEqual(unwhy(real));
      expect(whys(real)).toEqual([]);
      expect(whys(carried)).toEqual([`"why":"${WHY}"`]);
      expect(JSON.stringify(carried.blocks)).not.toContain("may apply here");          // the 12:11 note above "You need" is gone
      expect(carried.blocks.some((b) => b.cls === "flag")).toBe(false);               // and its "?"
    }
    const non = vm(WHO.adult_non!, [note()]);
    const row = non.blocks.flatMap((b) => b.cls === "needs" ? [...b.items, ...(b.onlyIf?.items ?? [])] : []).find((it) => it.why);
    expect(row?.name).toMatch(/classified waters licence/i);
    expect(row?.price).toBe("$22.86 a day");
    // a B.C. resident needs no Classified Waters Licence: the why sits on the unit's box
    const res = vm(WHO.adult!, [note()]);
    expect(res.blocks.find((b) => b.cls === "classbox")).toMatchObject({ head: "Class II Classified Water", why: WHY });
  });
  it("two waters in order; a part only partly carried says so", () => {
    expect(mayWhyTxt(note({ unitName: "Morice River", through: ["Thautil River", "Gosnell Creek"], part: true })))
      .toBe("On part of this water: Morice River’s Class II covers its tributaries. Thautil River and Gosnell Creek have their own "
        + "lines in the B.C. Synopsis without Classified Waters, so it may not apply here. Check with a CO.");
  });
  it("no carried unit (absent or empty): the tab exactly as before, no why anywhere", () => {
    const before = vm(WHO.adult_non!);
    expect(vm(WHO.adult_non!, []).blocks).toEqual(before.blocks);
    expect(whys(before)).toEqual([]);
  });
});

describe("T1940 (owner 2026-12-24, q-words-97 \"a\"): where the class comes from, when it is the law's word", () => {
  const des = (unit: string) => ({ entry_id: `r6:${unit}`, record_id: "d", kind: "designation", label: "Class II", placement: "sections",
    fields: { classified: "II", unit_name: unit }, prov: {} });
  const lics = new Map<number, unknown>(LICS); lics.set(20, des("Stellako River")); lics.set(22, des("Morice River"));
  lics.set(21, { entry_id: "zp:classified_waters_licence", record_id: "classified_waters_licence", kind: "requirement",
    label: "All anglers need a Classified Waters Licence.", placement: "on_designation", fields: {}, prov: {} });
  const CWL = { doc: "classified_waters_licence", when: { act: "fishing", on: "classified_period" }, base: true, prices: { day: [22.86] } } as const;
  const licence = (designations: number[]): LicenceValue => {
    const f = frame({ adult_non: { ...ADULT_NON, documents: [...ADULT_NON.documents, CWL],
      requirements: [...ADULT_NON.requirements, { req: 21, when: CWL.when, paths: [{ need: ["classified_waters_licence"] }] }] } });
    return { ...f, holds: { ...f.holds, designations } } as LicenceValue;
  };
  const LAW: ByLaw = { unitName: "Stellako River", through: [["gnis:1", "Endako River"]] };
  const at = (byLaw: ByLaw | null, name = "Endako River", id = "gnis:1") => classLawOf({ byLaw, item: { id, name } as RegsInputs["item"] });
  const vm = (who: Who, byLaw: ByLaw | null, ds = [20]) =>
    buildLicence({ ...INP({ licence: licence(ds), lics, paper: [] }), byLaw, item: { id: "gnis:1", name: "Endako River", parts: [] } } as unknown as RegsInputs, who, { closed: false, glossary: GLOSS })!;
  const OWN = "The book’s line for this river has no class. B.C.’s law counts creeks and rivers that flow into a classified river.";
  it("the words: this river, this creek, a name that is neither, a stream above it, two waters, none", () => {
    expect(LIC.LAW_FOLD).toBe("Where the class comes from");
    expect(at(LAW)).toBe(OWN);
    expect(at({ ...LAW, through: [["gnis:1", "Gosnell Creek"]] }, "Gosnell Creek"))
      .toBe("The book’s line for this creek has no class. B.C.’s law counts creeks and rivers that flow into a classified river.");
    expect(at({ ...LAW, through: [["gnis:1", "Whiteswan Lake Outlet"]] }, "Whiteswan Lake Outlet"))
      .toBe("The book’s line for Whiteswan Lake Outlet has no class. B.C.’s law counts creeks and rivers that flow into a classified river.");
    expect(at(LAW, "Shovel Creek", "gnis:2"))
      .toBe("The book’s line for Endako River has no class. B.C.’s law counts creeks and rivers that flow into a classified river.");
    expect(classLawOf({ byLaw: LAW, item: null })).toBe(at(LAW, "Shovel Creek", "gnis:2"));       // an unnamed stream
    expect(at({ ...LAW, through: [["gnis:3", "Thautil River"], ["gnis:1", "Gosnell Creek"]] }, "Gosnell Creek"))
      .toBe("The book’s lines for Thautil River and Gosnell Creek have no class. B.C.’s law counts creeks and rivers that flow into a classified river.");
    expect(at({ ...LAW, through: [] }, "Barnes Creek")).toBe("The book does not say it for this creek. B.C.’s law does.");
    expect(classLawOf({ byLaw: { ...LAW, through: [] }, item: null })).toBe("The book does not say it for these creeks. B.C.’s law does.");
    expect(at(null)).toBeNull();
    expect(sourcesText(classLawSourcesOf())).toBe("Source B.C. fishing law, Schedule A ↗");
    expect(classLawSourcesOf().links).toEqual([{ k: "web", label: "B.C. fishing law, Schedule A ↗",
      url: "https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/125_90" }]);
  });
  const laws = (v: ReturnType<typeof vm>) => JSON.stringify(v.blocks).match(/"law":"[^"]*"/g) ?? [];
  it("once: on the Classified Waters Licence's row, else on that unit's box; the rest of the tab as it was", () => {
    for (const who of Object.values(WHO)) {
      const v = vm(who, LAW);
      expect(laws(v)).toEqual([`"law":"${OWN}"`]);
      expect(JSON.parse(JSON.stringify(v.blocks, (k, x) => k === "law" ? undefined : x))).toEqual(vm(who, null).blocks);
      expect(laws(vm(who, null))).toEqual([]);
    }
    const row = vm(WHO.adult_non!, LAW).blocks.flatMap((b) => b.cls === "needs" ? [...b.items] : []).find((it) => it.law);
    expect(row?.name).toMatch(/classified waters licence/i);
    expect(vm(WHO.adult!, LAW, [22, 20]).blocks.filter((b) => b.cls === "classbox").map((b) => "law" in b ? b.law : null)).toEqual([null, OWN]);
  });
  it("nothing on a day that unit's class is not in force", () => {
    expect(laws(vm(WHO.adult_non!, LAW, []))).toEqual([]);
    expect(laws(vm(WHO.adult_non!, LAW, [22]))).toEqual([]);
  });
});

describe("(T1343 review) nymSays: the not-yet-mapped line reads right for every start word of the curated undrawn parts", () => {
  // one curated `undrawn_part` (the synopsis region files) per distinct first word, its shortest; whole sentences out
  const say = (part: string) => nymSays(part, "a permit", "to fish");
  it("a part that names a place takes \"In\"; a leading \"only\" and \"in\" are dropped first", () => {
    expect([
      "Big Lagoon (west side of lake)", "entire area north of Albas (map B)", "in wetlands",
      "only the south end, within the Creston Valley Wildlife Management Area",
      "Salmon Arm Bay, west of line between Engineer's Point and Sunnybrae Point", "south half",
      "the area at the outlet of François Lake described on map 1", "various locations (as buoyed and signed)",
      "waters lying west of a line between signs at Henstridge Road and Wharf Road",
    ].map(say)).toEqual([
      "In Big Lagoon (west side of lake), you need a permit to fish.",
      "In entire area north of Albas (map B), you need a permit to fish.",
      "In wetlands, you need a permit to fish.",
      "In the south end, within the Creston Valley Wildlife Management Area, you need a permit to fish.",
      "In Salmon Arm Bay, west of line between Engineer's Point and Sunnybrae Point, you need a permit to fish.",
      "In south half, you need a permit to fish.",
      "In the area at the outlet of François Lake described on map 1, you need a permit to fish.",
      "In various locations (as buoyed and signed), you need a permit to fish.",
      "In waters lying west of a line between signs at Henstridge Road and Wharf Road, you need a permit to fish.",
    ]);
  });
  it("a part that already says where it is leads the sentence, capitalised: never \"In within …\"", () => {
    expect([
      "500 m upstream and downstream of Causeway Road", "at Grant Narrows",
      "between 2 km upstream of the Site C dam site and the downstream construction bridge",
      "east of a line between fishing boundary signs on Murdock and Semaphore points", "easterly of a line drawn from a boundary sign",
      "from the community pier in the city of Salmon Arm", "inside the ecological reserve",
      "near eastern shore and at south end, as buoyed and signed", "north of a line between Bald and Knob Points",
      "northeast of fishing boundary signs near the mouth of Thunder Creek", "northwest of a line between fishing boundary signs",
      "southeast of a line between fishing boundary signs", "southwest of a line between fishing boundary signs on opposite shores of Horsefly Bay",
      "west of a line between fishing boundary signs on lakeshore near mouth of Corkscrew Creek", "within 60 m of shore",
      "only within 100 m of the dam", "in at the outlet",
    ].map(say)).toEqual([
      "500 m upstream and downstream of Causeway Road, you need a permit to fish.",
      "At Grant Narrows, you need a permit to fish.",
      "Between 2 km upstream of the Site C dam site and the downstream construction bridge, you need a permit to fish.",
      "East of a line between fishing boundary signs on Murdock and Semaphore points, you need a permit to fish.",
      "Easterly of a line drawn from a boundary sign, you need a permit to fish.",
      "From the community pier in the city of Salmon Arm, you need a permit to fish.",
      "Inside the ecological reserve, you need a permit to fish.",
      "Near eastern shore and at south end, as buoyed and signed, you need a permit to fish.",
      "North of a line between Bald and Knob Points, you need a permit to fish.",
      "Northeast of fishing boundary signs near the mouth of Thunder Creek, you need a permit to fish.",
      "Northwest of a line between fishing boundary signs, you need a permit to fish.",
      "Southeast of a line between fishing boundary signs, you need a permit to fish.",
      "Southwest of a line between fishing boundary signs on opposite shores of Horsefly Bay, you need a permit to fish.",
      "West of a line between fishing boundary signs on lakeshore near mouth of Corkscrew Creek, you need a permit to fish.",
      "Within 60 m of shore, you need a permit to fish.",
      "Within 100 m of the dam, you need a permit to fish.",
      "At the outlet, you need a permit to fish.",
    ]);
  });
});

describe("T2205 (owner 2027-01-02 'A: two cards'): the card's own view of each row loses nothing the whole words say", () => {
  const DAYS = { from_month: 4, from_day: 1, to_month: 6, to_day: 30 };
  const des = (over: Record<string, unknown> = {}, fields: Record<string, unknown> = {}) => ({ entry_id: "r2:x", record_id: "x", kind: "designation", label: "Class II", placement: "on_designation",
    period: { says: "Classified (Class II) Apr 1-Oct 31" }, fields: { classified: "II", unit_name: "X River", ...fields }, prov: {}, ...over });
  const CW = { doc: "classified_waters_licence", when: { act: "fishing", on: "classified_period" }, base: false, prices: { year: 17.15 } } as const;
  const STAMP = { doc: "steelhead_stamp", when: { act: "fishing", on: "steelhead_period" }, also_when: [{ act: "targeting", species: ["ST"] }], base: false, prices: { year: 28.57 } } as const;
  const rows = (docs: readonly unknown[], ds: readonly Record<string, unknown>[], stamp_period = false) => {
    const f = frame({ adult: { ...ADULT, documents: docs } as ProfileAnswer }), lics = new Map(LICS);
    ds.forEach((d, i) => lics.set(20 + i, d));
    const vm = buildLicence(INP({ licence: { ...f, holds: { ...f.holds, stamp_period, designations: ds.map((_, i) => 20 + i) } } as LicenceValue, lics, paper: [] }), WHO.adult!, { closed: false, glossary: GLOSS })!;
    const needs = vm.blocks.find((b) => b.cls === "needs");
    if (needs?.cls !== "needs") throw new Error("no list");
    return { short: Object.fromEntries(needs.items.map((i) => [i.name.split(" ")[0]!, i.short])), boxes: vm.blocks.flatMap((b) => b.cls === "classbox" ? [b.onRow ?? false] : []) };
  };
  const DURING = { steelhead_stamp_during: { when: { dates: [DAYS] } } };

  it("the basic licence under 'You need' says no more; a conditional row goes on from 'Also, only if…'; the prices in pieces; the fish", () => {
    const vm = buildLicence(INP(), WHO.adult!, { closed: false, glossary: GLOSS })!, b = vm.blocks[0]!;
    if (b.cls !== "needs") throw new Error("no list first");
    expect([b.items[0]!.short, b.items[0]!.prices]).toEqual([null, [{ amount: "$41.15", per: "a year" }, { amount: "$11.43", per: "a day" }, { amount: "$22.86", per: "for 8 days" }]]);
    expect(b.onlyIf!.items.map((i) => [i.short, i.fish])).toEqual([["You fish for steelhead, even to release them", "ST"], ["You keep salmon (not kokanee)", "CH"]]);
    const sa = { ...ADULT, documents: [BASIC, { doc: "salmon_stamp", when: { act: "retaining", species: ["SA"] }, base: false, prices: {} }] } as ProfileAnswer;
    expect(onlyIfOf(buildLicence(INP({ licence: frame({ adult: sa }) }), WHO.adult!, { closed: false, glossary: GLOSS }))[0]!.fish).toBe("CH");   // the book's salmon group holds no fish
  });
  it("a class box goes to the licence's row, the stamp's dates to the stamp's row, with the day they hold", () => {
    const r = rows([BASIC, CW, STAMP], [des({}, DURING)], true);
    expect(r.boxes).toEqual([true]);
    expect(r.short.Classified).toBe("Classified (Class II) Apr 1-Oct 31. Licence unit: X River.");
    expect(r.short.Steelhead).toMatch(/^Apr 1–Jun 30 \(applies \{day\}\), whatever you fish for; at any other time only if you fish for steelhead$/);
  });
  it("no stamp row: the licence's row keeps the stamp's dates; no licence row: the box stays", () => {
    expect(rows([BASIC, CW], [des({}, DURING)]).short.Classified).toBe("Classified (Class II) Apr 1-Oct 31. Licence unit: X River. Steelhead Stamp needed Apr 1–Jun 30, whatever you fish for; at any other time only to fish for steelhead.");
    expect(rows([BASIC], [des({}, DURING)]).boxes).toEqual([false]);
  });
  it("the stamp's row can't say it all (no \"at any other time\", an either-or, no dates, a second unit without them): the box's sentence stays and the row keeps its full words", () => {
    const stamp = (over: object) => ({ ...STAMP, ...over }), ONE = [des({}, DURING)], EMPTY = { steelhead_stamp_during: { when: { dates: [] } } };
    const of = (s: unknown, ds: readonly Record<string, unknown>[]) => { const r = rows([BASIC, CW, s], ds, true).short; return [/Steelhead Stamp needed/.test(r.Classified!), r.Steelhead]; };
    expect(of(stamp({ also_when: [] }), ONE)).toEqual([true, undefined]);
    expect(of(stamp({ or: [{ need: ["salmon_stamp"] }] }), ONE)).toEqual([true, undefined]);
    expect(of(STAMP, [des({}, EMPTY)])).toEqual([true, undefined]);
    expect(of(STAMP, [des({}, DURING), des({}, { unit_name: "Y River" })])).toEqual([true, undefined]);
  });
  it("a waiver and the non-residents' line stay on the row; two units are both said", () => {
    const SAYS = "Non-residents require separate licences.";
    expect(rows([BASIC, CW, STAMP], [des({ stamp_waiver: { says: "No stamp upstream." }, non_resident_note: { says: SAYS } }, DURING)]).short.Classified)
      .toContain(`No stamp upstream. ${SAYS}`);
    expect(rows([BASIC, CW], [des(), des({}, { unit_name: "Y River" })]).short.Classified)
      .toBe("Classified (Class II) Apr 1-Oct 31. Licence unit: X River. Classified (Class II) Apr 1-Oct 31. Licence unit: Y River.");
  });
  it("a visiting child: both ways are on the rows, so the box is marked; the first row names what the adult holds", () => {
    const vm = buildLicence(INP(), WHO.u16_non!, { closed: false, glossary: GLOSS })!, needs = vm.blocks.find((b) => b.cls === "needs")!;
    expect(vm.blocks.find((b) => b.cls === "classbox youth")).toMatchObject({ onRow: true });
    expect(needs.cls === "needs" && needs.items[0]!.short).toBe("Fish with someone 16 or older who holds what this fishing needs (Basic angling licence). What you keep counts toward their limit.");
  });
});
