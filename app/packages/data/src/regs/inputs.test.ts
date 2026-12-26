/**
 * T09, store-free (always run): `loadRegsInputs` / `targetFor` / `displayByDay` over a hand-built store — what is read, in
 * which shape, each distinct frame once, and the refusals. The live release (the ticket's Vedder / Kalamalka / Cowichan
 * values and all 134 golden taps) is app/conformance/src/regs/inputs.release.test.ts.
 */
import { describe, expect, it } from "vitest";
import type { ByLaw, CellIds, DisplayFrame, ExportRule, LicenceValue, Moment, Picker, RuleFacts } from "@app/core";
import { displayByDay, loadRegsInputs, RegsInputsError, targetFor, type InputsStore } from "./inputs";
import type { CarriedNote, PartRow, StoredRule } from "./reads";

const WEEK = m(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]), WEEKEND = m(["Saturday", "Sunday"]);
function m(weekdays: string[]): Moment { return { weekdays, hours: null } as unknown as Moment; }

const OPEN: DisplayFrame = { status: "own", closing: [], strip: 1 };
const SHUT: DisplayFrame = { status: "closed", closing: [[100, ["RB"]], [101, ["RB", "CT"]]], strip: 2 } as unknown as DisplayFrame;
const rule = (rix: number, rank: number): StoredRule => ({ rix,
  export: { entry_id: `e${rix}`, rule_id: `r${rix}`, type: "t", family: "f", label: "L", verbatim: "V", fields: {}, prov: { rank } } as ExportRule,
  facts: { kind: "gate" } as unknown as RuleFacts });
const facts = (label: string) => ({ order: 0, label, short: label, lo: null, hi: null, runs: label, place: null, km: 1, closed_all_year: false,
  paper_licence: [] });
const cell = (ladder: number, display: number): CellIds => ({ ladder, rows: 1, gear: 9, licence: 4, display, trout: null });

/** One water (gnis:1, ord 3) of three parts — part 0 on key 2 (no moments, closed Jun 1–30), part 1 on key 5 (a weekday
 *  split), part 2 outside B.C. — a picker grouping parts 0 and 1 as closed, and two sections (4097 named → part 1; 4098
 *  unlisted, on key 5). `asked` logs every read. */
const YEAR_A = { holds: { designations: [20] } } as unknown as LicenceValue, YEAR_B = { holds: { designations: [] } } as unknown as LicenceValue;
const STELLAKO: CarriedNote = { unitName: "Stellako River", classified: "II", when: null, through: ["Endako River"],
                                year: [[1, YEAR_A], [170, YEAR_B]] };
const LAW_NOTE: ByLaw = { unitName: "Stellako River", through: [["gnis:1", "Test River"]] };
const NOTE = { unitName: "Stellako River", classified: "II", when: null, through: ["Endako River"] };

function fake(o: { openGroup?: boolean; tidalPiece?: boolean; oldRelease?: boolean; notes?: boolean; carried?: boolean; law?: boolean } = {}) {
  const asked: string[] = [];
  const log = <T>(what: string, v: T): Promise<T> => { asked.push(what); return Promise.resolve(v); };
  const parts: PartRow[] = [
    { itemOrd: 3, partIx: 0, akey: 2, facts: facts("Mouth to bridge"), sections: 4, grp: 0, run: 0, tidal: false },
    { itemOrd: 3, partIx: 1, akey: 5, facts: facts("Above the bridge"), sections: 2, grp: 1, run: 0, tidal: false },
    { itemOrd: 3, partIx: 2, akey: null, facts: null, sections: 1, grp: 2, run: 0, tidal: !!o.tidalPiece }];
  const picker: Picker = { headed: true, choices: [
    { parts: [0, 1], closed: !o.openGroup, sections: 6, heading: "h", text: "t" }, { parts: [2], closed: false, sections: 1, heading: "h", text: "t" }] };
  const keys = {
    2: { akey: 2, ruleset: 7, licensingSet: 1, steelheadWater: false, steelhead: null, steelheadRules: false, kind: "stream", tidal: false, seg: 10, mom: null, nseg: 3 },
    5: { akey: 5, ruleset: 8, licensingSet: 1, steelheadWater: false, steelhead: null, steelheadRules: false, kind: "stream", tidal: false, seg: 11, mom: 3, nseg: 2 },
  } as const;
  const cells: Record<number, CellIds[]> = { 2: [cell(1, 20), cell(2, 21), cell(1, 20)], 5: [cell(3, 21), cell(4, 20)] };
  const display: Record<number, DisplayFrame> = { 20: OPEN, 21: SHUT };
  const st = {
    statics: () => log("statics", { exportSpecies: { fish: {}, groups: {} }, moments: [WEEK, WEEKEND], pdfPages: { 4: 6, 80: 86 } }),
    rules: () => log("rules", new Map([[100, rule(100, 0)], [101, rule(101, 0)]])),
    lics: () => log("lics", new Map([[0, { words: "lic" }]])),
    itemOrd: (id: string) => log(`itemOrd ${id}`, id === "gnis:1" ? 3 : id === "gnis:2" ? 4 : null),
    item: (ord: number) => log(`item ${ord}`, { ord, id: ord === 3 ? "gnis:1" : "gnis:2", name: "Test River", kind: "stream", shown: true,
      picker: ord === 3 ? 0 : null, sections: 7, outsideBc: 1, steelhead: 2, entries: [], x: null }),
    parts: (ord: number) => log(`parts ${ord}`, ord === 3 ? parts : [parts[2]!, { ...parts[1]!, partIx: 1 }]),
    picker: (id: number) => log(`picker ${id}`, picker),
    akey: (a: 2 | 5) => log(`akey ${a}`, keys[a]),
    segStarts: (seg: number) => log(`segStarts ${seg}`, seg === 10 ? [1, 153, 183] : [1, 1]),
    segMoments: (mom: number) => log(`segMoments ${mom}`, [WEEK, WEEKEND]),
    cells: (a: number) => log(`cells ${a}`, cells[a]!),
    cell: (a: number, s: number) => log(`cell ${a} ${s}`, cells[a]![s]!),
    ruleset: (id: number) => log(`ruleset ${id}`, id === 7 ? { sections: 4, reach: [100], trib: [101] } : { sections: 2, reach: [100, 101], trib: [] }),
    ladder: (a: number, id: number) => log(`ladder ${a} ${id}`, { common: [[], [], [], [], [], []], rows: [], id }),
    rows: (a: number, id: number) => log(`rows ${a} ${id}`, { spp: [], fish: {}, rows: [], steelhead_line: null, id }),
    gear: (a: number, id: number) => log(`gear ${a} ${id}`, { id }),
    licence: (a: number, id: number) => log(`licence ${a} ${id}`, { id }),
    display: (a: number, id: number) => log(`display ${a} ${id}`, display[id]!),
    sectionAkey: (h: number) => log(`sectionAkey ${h}`, h === 4097 || h === 4099 ? 2 : h === 4098 ? 5 : 0),
    sectionPlace: (h: number) => log(`sectionPlace ${h}`, h === 4099 ? null : 0),
    // (T672 1b) handle 2 is key-less tidal water; `oldRelease`: a release cut before section_tidal (null)
    sectionTidal: (h: number) => log(`sectionTidal ${h}`, o.oldRelease ? null : h === 2),
    sectionPart: (ord: number, sid: number) => log(`sectionPart ${ord} ${sid}`, ord === 3 && sid === 4097 ? 1 : null),
    // (T796) `notes`: core section_note holds a note on sids 4100 / 4101 / 4103 (part 0) and 4098 (an unnamed section)
    sectionNotes: () => log("sectionNotes", new Map(o.notes ? [[4101, "B note."], [4100, "A note."], [4103, "A note."],
                                                               [4098, "Lake note."]] : [])),
    // (T973) `carried`: cw-through carries the Stellako's unit on 4100 / 4103 (part 0 of three sections) and 4098
    carriedUnits: () => log("carriedUnits", new Map(o.carried ? [[4100, STELLAKO], [4103, STELLAKO], [4098, STELLAKO]] : [])),
    // (T1940) `law`: cw-through says the class is the law's word on 4103 (part 0 of three sections) and 4098
    lawNotes: () => log("lawNotes", new Map(o.law ? [[4103, LAW_NOTE], [4098, LAW_NOTE]] : [])),
    partLengths: (ord: number, partIx: number) => log(`partLengths ${ord} ${partIx}`,
      new Map(((partIx === 0 ? [4103, 4101, 4100] : partIx === 1 ? [4097] : [4102]) as number[]).map((sid) => [sid, null]))),
    place: (ix: number) => log(`place ${ix}`, { place: ix, regions: ["5"], label: "Region 5",
      names: { stream: "Unnamed stream · Region 5", lake: "Unnamed lake · Region 5", wetland: "Unnamed wetland · Region 5" } }),
  };
  return { store: st as unknown as InputsStore, asked };
}

const JUN15 = { month: 6, day: 15 };   // leap day 167, a Monday in 2026

describe("loadRegsInputs: a part", () => {
  it("reads the item, its parts and picker, the key, the day's segment and cell, and the five frames", async () => {
    const { store } = fake();
    const inp = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026);
    expect(inp.item).toEqual({ id: "gnis:1", ord: 3, name: "Test River", kind: "stream", sections: 7,
      parts: [facts("Mouth to bridge"), facts("Above the bridge"), null], partSections: [4, 2, 1],
      picker: (await store.picker(0)), steelhead: 2 });
    expect([inp.partIx, inp.place, inp.key?.akey, inp.s, inp.cell]).toEqual([0, null, 2, 1, cell(2, 21)]);
    expect(inp.frames).toEqual({ ladder: { common: [[], [], [], [], [], []], rows: [], id: 2 },
      rows: { spp: [], fish: {}, rows: [], steelhead_line: null, id: 1 }, gear: { id: 9 }, licence: { id: 4 }, display: SHUT });
    expect(inp.ruleset).toEqual({ reach: [100], trib: [101] });
    expect([inp.target, inp.day, inp.weekday, inp.calendarYear]).toEqual([{ kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026]);
    expect(inp.lics.get(0)).toEqual({ words: "lic" });
    expect(inp.statics.pdfPages).toEqual({ 4: 6, 80: 86 });   // the store's page map, passed through (never computed)
  });

  it("the year: every segment's frames by s, each distinct frame read once; displayByDay shares the frame objects", async () => {
    const { store, asked } = fake({ openGroup: true });   // an open group: no mergedParts reads in the log
    const inp = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026);
    const y = inp.year!;
    expect([y.segStarts, y.moments, y.cells]).toEqual([[1, 153, 183], null, [cell(1, 20), cell(2, 21), cell(1, 20)]]);
    expect(y.ladderBySeg.map((l) => (l as unknown as { id: number }).id)).toEqual([1, 2, 1]);
    expect(y.rowsBySeg.map((r) => (r as unknown as { id: number }).id)).toEqual([1, 1, 1]);
    expect(y.displayBySeg).toEqual([OPEN, SHUT, OPEN]);
    expect(y.ladderBySeg[0]).toBe(y.ladderBySeg[2]);
    expect(asked.filter((a) => /^(ladder|rows|display|gear|licence) 2 /.test(a)).sort())
      .toEqual(["display 2 20", "display 2 21", "gear 2 9", "ladder 2 1", "ladder 2 2", "licence 2 4", "rows 2 1"]);
    expect(y.displayByDay.length).toBe(366);
    const ix = (d: number) => y.displayByDay[d - 1];
    expect([ix(1), ix(152), ix(153), ix(182), ix(183), ix(366)]).toEqual([OPEN, OPEN, SHUT, SHUT, OPEN, OPEN]);
    expect(ix(1)).toBe(ix(366));
    expect(new Set(y.displayByDay).size).toBe(2);
  });

  it("rules: every store rule, viewed through this part's via (101 is a tributary rule here: rank 1)", async () => {
    const { store } = fake();
    const inp = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026);
    expect([inp.rules.get(100).via, inp.rules.get(100).rank, inp.rules.get(101).via, inp.rules.get(101).rank]).toEqual(["reach", 0, "trib", 1]);
    expect(inp.rules.get(999).missing).toBe(true);
    expect(inp.rules.size).toBe(2);
  });

  it("a weekday split key: the moments, and the day's segment on the weekday given", async () => {
    const { store } = fake();
    const mon = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 1 }, JUN15, "Monday", 2026);
    const sat = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 1 }, { month: 6, day: 13 }, "Saturday", 2026);
    expect([mon.s, mon.year!.moments, mon.frames!.display, sat.s, sat.frames!.display]).toEqual([0, [WEEK, WEEKEND], SHUT, 1, OPEN]);
    // each day on its own 2026 weekday: Jun 13 2026 is a Saturday (segment 1), Jun 15 a Monday (segment 0)
    expect([mon.year!.displayByDay[165 - 1], mon.year!.displayByDay[167 - 1]]).toEqual([OPEN, SHUT]);
  });

  it("mergedParts: a closed picker group of ≥ 2 parts → each part's index (no stored label: T517), sections and first decided closure", async () => {
    const { store } = fake();
    const inp = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026);
    expect(inp.mergedParts!.map((p) => [p.partIx, p.sections, p.broad?.rix, p.broad?.via]))
      .toEqual([[0, 4, 101, "trib"], [1, 2, 101, "reach"]]);
  });

  it("mergedParts is null for an open group, and for a part whose group is one part", async () => {
    expect((await loadRegsInputs(fake({ openGroup: true }).store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026))
      .mergedParts).toBeNull();
    expect((await loadRegsInputs(fake().store, { kind: "part", item: "gnis:1", partIx: 2 }, JUN15, "Monday", 2026)).mergedParts).toBeNull();
  });

  it("(T698, owner 2026-11-12: the Parts sheet is removed) a page reads no other choice's key and ships no choice statuses", async () => {
    const { store, asked } = fake({ openGroup: true });
    const inp = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 1 }, JUN15, "Monday", 2026);
    expect("choicesOnDay" in inp).toBe(false);
    expect(asked.filter((a) => a === "akey 2")).toEqual([]);
  });

  it("a part outside B.C. (no akey): no key, segment, cell, frames, year or ruleset — the item and rules still there", async () => {
    const { store, asked } = fake();
    const inp = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 2 }, JUN15, "Monday", 2026);
    expect([inp.key, inp.s, inp.cell, inp.frames, inp.year, inp.ruleset, inp.place, inp.mergedParts])
      .toEqual([null, null, null, null, null, null, null, null]);
    expect([inp.item?.id, inp.partIx, inp.rules.get(101).via]).toEqual(["gnis:1", 2, "reach"]);
    // its own key is never read, nor another part's (T698: no Parts sheet asks their status on the day)
    expect(asked.filter((a) => a.startsWith("akey"))).toEqual([]);
  });

  it("(T672) a key-less part says whether it is the store's tidal piece: `tidalPart` is the part row's `tidal`, read, not decided", async () => {
    const out = fake();
    expect((await loadRegsInputs(out.store, { kind: "part", item: "gnis:1", partIx: 2 }, JUN15, "Monday", 2026)).tidalPart).toBe(false);
    const tide = fake({ tidalPiece: true });
    const inp = await loadRegsInputs(tide.store, { kind: "part", item: "gnis:1", partIx: 2 }, JUN15, "Monday", 2026);
    expect([inp.key, inp.frames, inp.tidalPart]).toEqual([null, null, true]);
    // a keyed part carries no such fact
    expect("tidalPart" in await loadRegsInputs(tide.store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026)).toBe(false);
  });

  it("refuses a water the store does not hold, and a part the water does not have", async () => {
    const { store } = fake();
    await expect(loadRegsInputs(store, { kind: "part", item: "nope", partIx: 0 }, JUN15, "Monday", 2026))
      .rejects.toEqual(new RegsInputsError("regs: no water nope in the regs store"));
    await expect(loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 99 }, JUN15, "Monday", 2026))
      .rejects.toEqual(new RegsInputsError("regs: gnis:1 has 3 part(s), no part 99"));
    await expect(loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 99 }, JUN15, "Monday", 2026))
      .rejects.toBeInstanceOf(RegsInputsError);
  });
});

describe("(T796) loadRegsInputs: the notes (core section_note)", () => {
  it("a part's notes are its sections' (part_section), in sid order, each sentence once; a section's are its own", async () => {
    const { store } = fake({ notes: true });
    const at = (t: Parameters<typeof loadRegsInputs>[1]) => loadRegsInputs(store, t, JUN15, "Monday", 2026).then((i) => i.notes);
    expect(await at({ kind: "part", item: "gnis:1", partIx: 0 })).toEqual(["A note.", "B note."]);
    expect(await at({ kind: "part", item: "gnis:1", partIx: 1 })).toEqual([]);
    expect(await at({ kind: "part", item: "gnis:1", partIx: 2 })).toEqual([]);           // outside B.C.: its own sections
    expect(await at({ kind: "section", handle: 4098 })).toEqual(["Lake note."]);
    expect(await at({ kind: "section", handle: 4097 })).toEqual([]);
    expect(await at({ kind: "section", handle: 2 })).toEqual([]);                         // key-less: none of its own
  });

  it("a release with no note (or a core cut before the table): [] everywhere, and no part's sections are read for it", async () => {
    const { store, asked } = fake();
    const inp = await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026);
    expect(inp.notes).toEqual([]);
    expect(asked.filter((a) => a.startsWith("partLengths"))).toEqual([]);
    expect((await loadRegsInputs(store, { kind: "section", handle: 4098 }, JUN15, "Monday", 2026)).notes).toEqual([]);
  });
});

describe("loadRegsInputs: a section (unnamed water)", () => {
  it("an unnamed section: no item, part 0, the place's label and its name for the key's kind", async () => {
    const { store } = fake();
    const inp = await loadRegsInputs(store, { kind: "section", handle: 4097 }, JUN15, "Monday", 2026);
    expect([inp.item, inp.partIx, inp.place, inp.key?.akey, inp.s, inp.mergedParts])
      .toEqual([null, 0, { label: "Region 5", name: "Unnamed stream · Region 5" }, 2, 1, null]);
    expect(inp.rules.get(101).via).toBe("trib");
  });

  it("a section outside B.C. (section_akey 0): no key, no place", async () => {
    const inp = await loadRegsInputs(fake().store, { kind: "section", handle: 1 }, JUN15, "Monday", 2026);
    expect([inp.item, inp.place, inp.key, inp.s, inp.frames, inp.year]).toEqual([null, null, null, null, null, null]);
  });

  it("(T672 1b) a key-less section says whether it is tidal water: `tidalPart` is regs-sid's `section_tidal`, read, not decided", async () => {
    const tide = await loadRegsInputs(fake().store, { kind: "section", handle: 2 }, JUN15, "Monday", 2026);
    expect([tide.item, tide.place, tide.key, tide.frames, tide.tidalPart]).toEqual([null, null, null, null, true]);
    expect((await loadRegsInputs(fake().store, { kind: "section", handle: 1 }, JUN15, "Monday", 2026)).tidalPart).toBe(false);
    // a release cut before the table cannot say: read as outside B.C., as it always was
    expect((await loadRegsInputs(fake({ oldRelease: true }).store, { kind: "section", handle: 2 }, JUN15, "Monday", 2026)).tidalPart).toBe(false);
  });

  it("a section with a key and no place is the store's fault, said", async () => {
    await expect(loadRegsInputs(fake().store, { kind: "section", handle: 4099 }, JUN15, "Monday", 2026))
      .rejects.toEqual(new RegsInputsError("regs: section 4099 has a key (2) but no place"));
  });
});

describe("targetFor: the part a tap opens", () => {
  it("a section the water lists (part_section) opens its part", async () => {
    expect(await targetFor(fake().store, "gnis:1", 4097)).toEqual({ kind: "part", item: "gnis:1", partIx: 1 });
  });
  it("a section none of its parts holds: THROWS, said on the page — never a part guessed from the section's key", async () => {
    await expect(targetFor(fake().store, "gnis:1", 4098))
      .rejects.toEqual(new RegsInputsError("regs: section 4098 is in none of gnis:1's parts (part_section)"));
  });
  it("no section (a search, a link — the documented rule): the first part with a key, in river order", async () => {
    expect(await targetFor(fake().store, "gnis:1", null)).toEqual({ kind: "part", item: "gnis:1", partIx: 0 });
    // gnis:2's part 0 has no key (outside B.C.): its first keyed part is 1
    expect(await targetFor(fake().store, "gnis:2", null)).toEqual({ kind: "part", item: "gnis:2", partIx: 1 });
  });
  it("an unknown water", async () => {
    await expect(targetFor(fake().store, "nope", null)).rejects.toEqual(new RegsInputsError("regs: no water nope in the regs store"));
  });
});

describe("(T1940) loadRegsInputs: the classes that are the law's word (release cw-through section_law)", () => {
  it("a section's is its own; a part's is its first section's that has one; none: null", async () => {
    const { store } = fake({ law: true });
    const at = (t: Parameters<typeof loadRegsInputs>[1]) => loadRegsInputs(store, t, JUN15, "Monday", 2026).then((i) => i.byLaw);
    expect(await at({ kind: "section", handle: 4098 })).toBe(LAW_NOTE);
    expect(await at({ kind: "section", handle: 4097 })).toBeNull();
    expect(await at({ kind: "part", item: "gnis:1", partIx: 0 })).toBe(LAW_NOTE);
    expect(await at({ kind: "part", item: "gnis:1", partIx: 1 })).toBeNull();
  });
  it("a release without the tables: null, and no part's sections are read for it", async () => {
    const { store, asked } = fake();
    expect((await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026)).byLaw).toBeNull();
    expect(asked.filter((a) => a.startsWith("partLengths"))).toEqual([]);
  });
});

describe("displayByDay", () => {
  it("366 days, each the frame of its segment; Feb 29 (day 60) at its first moment, other days on their own weekday", () => {
    const y = { segStarts: [1, 1], moments: [WEEK, WEEKEND], cells: [], ladderBySeg: [], rowsBySeg: [], displayBySeg: [SHUT, OPEN] };
    const d = displayByDay(y, 2026);
    expect(d.length).toBe(366);
    // 2026: Jan 1 Thursday, Jan 3 Saturday, Feb 28 Saturday, Mar 1 Sunday, Mar 2 Monday
    expect([d[0], d[2], d[58], d[59], d[60], d[61]]).toEqual([SHUT, OPEN, OPEN, SHUT, OPEN, SHUT]);
  });
});

describe("(T973) loadRegsInputs: the carried units (release cw-through)", () => {
  it("a section's is its own; a part's are its sections', each note once, `part` where only some carry it", async () => {
    const { store } = fake({ carried: true });
    const at = (t: Parameters<typeof loadRegsInputs>[1]) => loadRegsInputs(store, t, JUN15, "Monday", 2026).then((i) => i.mayNeed);
    // JUN15 is reading day 167: the year's first value (the second starts on 170)
    expect(await at({ kind: "section", handle: 4098 })).toEqual([{ ...NOTE, part: false, licence: YEAR_A }]);
    expect(await at({ kind: "section", handle: 4097 })).toEqual([]);
    expect(await at({ kind: "part", item: "gnis:1", partIx: 0 })).toEqual([{ ...NOTE, part: true, licence: YEAR_A }]);   // 2 of 3
    expect(await at({ kind: "part", item: "gnis:1", partIx: 1 })).toEqual([]);
  });
  it("a release without the file: [] everywhere, and no part's sections are read for it", async () => {
    const { store, asked } = fake();
    expect((await loadRegsInputs(store, { kind: "part", item: "gnis:1", partIx: 0 }, JUN15, "Monday", 2026)).mayNeed).toEqual([]);
    expect(asked.filter((a) => a.startsWith("partLengths"))).toEqual([]);
  });
});
