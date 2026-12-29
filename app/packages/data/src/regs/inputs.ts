/**
 * ONE TAP → `RegsInputs` (T09): everything the Regulations page needs for a tap, read from the store once, so core turns
 * it into a page without another read — the water, its parts and picker, the part's key, the day's segment and its five
 * frames, every segment's ladder / rows / display frames (the year), the display frame of every leap day, the rules seen
 * through the part's via, licensing words, statics, and (a closed-all-year picker group) the sibling parts' closures.
 *
 * Owner rule 2026-10-21: the store holds every answer (verdicts, decided rows, display status and closing). This file
 * only SELECTS them — which key, which segment of the day, which frames — through the pipeline's own tap
 * (`encode.tap` / `tap_key`: T05 `segmentIndex`); it decides nothing.
 *
 * Ports: page_v36.js @ 7fb6809f `makePlace` / `segStarts` / `momentsOf` / `segOf` / `frameIx` / `choicesOf` / `groupOf` /
 * `mergedHtml` (the reads only); `pipeline/deliver/answers/encode.py` `tap` / `tap_key`; `store/decode.py` `unnamed_name`.
 */
import {
  broadOf, ruleIndex, segmentIndex, tapDay, viaOf, soonStarts, yearSegments,
  type AkeyRow, type ByLaw, type CellSection, type Day, type MayNeed, type DisplayFrame, type LadderFrameWire, type MergedPart, type Moment, type Picker,
  type RegsInputs, type RegsTarget, type RegsYear, type RowsValue, type RuleIndex, type Statics, type Weekday,
} from "@app/core";
import { RegsStoreError } from "./errors";
import type { CarriedNote, PartRow, RegsReads, StoreStatics, StoredCell, StoredRule } from "./reads";
import type { RegsStore } from "./store";

/** A tap the store cannot answer: no such water, no such part, an unnamed section the store names no place for. */
export class RegsInputsError extends Error {
  override name = "RegsInputsError";
}

/** The store as this file reads it (a `RegsStore` is one). */
export type InputsStore = RegsReads;

/** The display frame of every leap day 1..366 (index d-1) — the SAME object for days of one segment (T13/T42 read it). */
export function displayByDay(year: Omit<RegsYear, "displayByDay">, calendarYear: number): (DisplayFrame | null)[] {
  return yearSegments(year.segStarts, year.moments, calendarYear).map((s) => year.displayBySeg[s] ?? null);
}

/** The statics as `RegsInputs` carries them: the store's, as read (`pdfPages` the release's printed → PDF page map). */
const staticsOf = (st: StoreStatics): Statics => st;

/** A section every cell names a frame of (never NULL: not the trout table's, contract 2.1). */
type EveryCell = { [K in CellSection]: StoredCell[K] extends number ? K : never }[CellSection];

/** Every distinct id of one frame family over a key's cells, read once each (a key's segments often share frames). */
async function byId<T>(cells: readonly StoredCell[], fam: EveryCell, read: (id: number) => Promise<T>): Promise<T[]> {
  const ids = [...new Set(cells.map((c) => c[fam]))];
  const got = new Map(await Promise.all(ids.map(async (id) => [id, await read(id)] as const)));
  return cells.map((c) => got.get(c[fam])!);
}

/** The key's year and the tap's cell: steps 5–8 of the read sequence. */
async function keyed(store: InputsStore, key: AkeyRow, day: Day, weekday: Weekday, calendarYear: number) {
  const a = key.akey;
  const [segStarts, moments, cells, ruleset] = await Promise.all([
    store.segStarts(key.seg), key.mom === null ? Promise.resolve(null) : store.segMoments(key.mom), store.cells(a),
    store.ruleset(key.ruleset)]);
  if (cells.length !== key.nseg || segStarts.length !== key.nseg)
    throw new RegsStoreError("damaged", `regs store: akey ${a} has ${cells.length} cells and ${segStarts.length} segment starts, not ${key.nseg}`);
  const s = segmentIndex(segStarts, tapDay(day, calendarYear).day, moments, weekday, false);
  const cell = cells[s]!;
  const [ladderBySeg, rowsBySeg, displayBySeg, gear, licence] = await Promise.all([
    byId<LadderFrameWire>(cells, "ladder", (id) => store.ladder(a, id)),
    byId<RowsValue>(cells, "rows", (id) => store.rows(a, id)),
    byId<DisplayFrame>(cells, "display", (id) => store.display(a, id)),
    store.gear(a, cell.gear), store.licence(a, cell.licence)]);
  const partial = { segStarts, moments: moments as readonly Moment[] | null, cells, ladderBySeg, rowsBySeg, displayBySeg };
  const year: RegsYear = { ...partial, displayByDay: displayByDay(partial, calendarYear) };
  const frames = { ladder: ladderBySeg[s]!, rows: rowsBySeg[s]!, gear, licence, display: displayBySeg[s]! };
  // (T810 M, S) today's trout table (the section is required from rows 34): a NULL cell is null, never read
  const trout = { trout: cell.trout === null ? null : await store.trout(a, cell.trout) };
  // (T2143) the gear of the days that begin soon: a rule is said ahead only where its first day's frame holds it
  const soon = [...new Set(soonStarts(segStarts, day).flatMap((x) => x.segs))];
  const ids = [...new Set(soon.map((j) => cells[j]!.gear))]; // each distinct frame read once, today's not again
  const read = new Map(await Promise.all(ids.map(async (id) => [id, id === cell.gear ? gear : await store.gear(a, id)] as const)));
  const gearSoon = new Map(soon.map((j) => [j, read.get(cells[j]!.gear)!] as const));
  return { s, cell, year, frames, ruleset: { reach: ruleset.reach, trib: ruleset.trib }, trout, gearSoon };
}

/**
 * (T286, T980) WHAT EVERY TAP'S PAGE READS WHOLE, ONCE PER STORE (`loadRegsInputs`' first reads): statics, rules,
 * licensing, the section notes (T796), the carried units (T973), the law's notes (T1940) and the place words (T1191), with regs-sid and core open. The phone's prewarm
 * (ui `prewarmRegs`) asks it before the reader taps, and the T286 count (`openCost.release.test.ts`) counts a tap after
 * it: ONE list, so the two cannot drift (T980: T973's `cw-through` was opened and read whole by the first tap, +5 calls,
 * because it was on neither).
 */
export async function warmRegsStore(st: RegsStore): Promise<void> {
  await Promise.all([st.statics(), st.rules(), st.lics(), st.sid(), st.core(), st.sectionNotes(), st.carriedUnits(), st.lawNotes(), st.areaWords()]);
}

/** The tap → `RegsInputs`. Throws `RegsInputsError` for a water or part the store does not hold, a `RegsStoreError` for a
 *  refused / damaged store, a `TapError` for a date that does not exist. */
export async function loadRegsInputs(store: InputsStore, target: RegsTarget, day: Day, weekday: Weekday,
                                     calendarYear: number): Promise<RegsInputs> {
  const [st, stored, lics, allNotes, carried, byLaws] = await Promise.all([store.statics(), store.rules(), store.lics(), store.sectionNotes(),
                                                                  store.carriedUnits(), store.lawNotes()]);
  const statics = staticsOf(st), sp = st.exportSpecies;
  const base = { target, day, weekday, calendarYear, lics, statics };
  const outside = (rules: RuleIndex) =>
    ({ key: null, s: null, cell: null, frames: null, year: null, ruleset: null, rules, mergedParts: null }) as const;

  if (target.kind === "section") {
    const a = await store.sectionAkey(target.handle);
    const notes = notesOfSections(allNotes, [target.handle]);              // (T796) a section handle is its sid
    const mayNeed = mayNeedOf(carried, [target.handle], tapDay(day, calendarYear).day);   // (T973)
    // (T672 1b) a key-less section is outside B.C., or tidal water: regs-sid `section_tidal` says which (a release cut
    // before the table cannot say, and reads as outside, as it always did)
    const byLaw = byLaws.get(target.handle) ?? null;                     // (T1940)
    if (a === 0) return { ...base, notes, mayNeed, byLaw, item: null, partIx: 0, place: null, ...outside(ruleIndex(stored, new Map(), sp)),
                          tidalPart: (await store.sectionTidal(target.handle)) === true };
    const pl = await store.sectionPlace(target.handle);
    if (pl === null) throw new RegsInputsError(`regs: section ${target.handle} has a key (${a}) but no place`);
    const [placeRow, key] = await Promise.all([store.place(pl), store.akey(a)]);
    const name = (placeRow.names as Readonly<Record<string, string>>)[key.kind];
    if (name === undefined) throw new RegsInputsError(`regs: place ${pl} has no name for a ${key.kind}`);
    const k = await keyed(store, key, day, weekday, calendarYear);
    return { ...base, notes, mayNeed, byLaw, item: null, partIx: 0, place: { label: placeRow.label, name }, key, s: k.s, cell: k.cell,
             frames: k.frames, year: k.year, ruleset: k.ruleset, rules: ruleIndex(stored, viaOf(k.ruleset), sp), mergedParts: null,
             ...k.trout, gearSoon: k.gearSoon };
  }

  const ord = await store.itemOrd(target.item);
  if (ord === null) throw new RegsInputsError(`regs: no water ${target.item} in the regs store`);
  const [it, parts] = await Promise.all([store.item(ord), store.parts(ord)]);
  const picker = it.picker === null ? null : await store.picker(it.picker);
  const { partIx } = target;
  if (!Number.isInteger(partIx) || partIx < 0 || partIx >= parts.length)
    throw new RegsInputsError(`regs: ${target.item} has ${parts.length} part(s), no part ${partIx}`);
  const item = { id: it.id, ord: it.ord, name: it.name, kind: it.kind, sections: it.sections,
                 parts: parts.map((p) => p.facts), partSections: parts.map((p) => p.sections), picker, steelhead: it.steelhead };
  const part = parts[partIx]!;
  // (T796) a part's notes are its sections' (water `part_section`): read only when the release has any note
  const partSids = allNotes.size || carried.size || byLaws.size ? [...(await store.partLengths(ord, partIx)).keys()] : [];
  const notes = allNotes.size ? notesOfSections(allNotes, partSids) : [];
  const mayNeed = carried.size ? mayNeedOf(carried, partSids, tapDay(day, calendarYear).day) : [];   // (T973) its sections'
  const byLaw = lawOfSections(byLaws, partSids);                       // (T1940)
  if (part.akey === null)
    // (T672) a key-less part is outside B.C., or the release's tidal piece: the store says which (`part.tidal`)
    return { ...base, notes, mayNeed, byLaw, item, partIx, place: null, ...outside(ruleIndex(stored, new Map(), sp)), tidalPart: part.tidal };

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a store cut before `part_place` (test stores)
  const [key, places] = await Promise.all([store.akey(part.akey), store.partPlaces ? store.partPlaces(ord) : null]);
  const k = await keyed(store, key, day, weekday, calendarYear);
  // (T1191, T1199 pick D) the page's part's place facts, where the release ships them (the closed banner names its area)
  const fact = places?.parts.get(partIx) ?? null;
  if (places && !fact) throw new RegsInputsError(`regs: ${target.item} part ${partIx} has no place facts in a release that ships them`);
  return { ...base, notes, mayNeed, byLaw, item, partIx, place: null, partPlace: places && fact ? { fact, areas: places.areas, parts: places.parts } : null, key, s: k.s, cell: k.cell, frames: k.frames, year: k.year, ruleset: k.ruleset,
           ...k.trout, gearSoon: k.gearSoon, rules: ruleIndex(stored, viaOf(k.ruleset), sp),
           mergedParts: await mergedParts(store, stored, sp, parts, picker, partIx, day, weekday, calendarYear) };
}

/** (T1940) The law's note of a part: its first section's that has one, in section order; null: none. */
function lawOfSections(all: ReadonlyMap<number, ByLaw>, sids: readonly number[]): ByLaw | null {
  if (!all.size) return null;
  const at = [...sids].sort((x, y) => x - y).find((s) => all.has(s));
  return at === undefined ? null : all.get(at)!;
}

/** (T973) The carried units of these sections (release `cw-through`), each once, in section order; `part` where it holds
 *  on only some of them; `licence` the year's value on reading day `day` (the last start at or before it). */
export function mayNeedOf(all: ReadonlyMap<number, CarriedNote>, sids: readonly number[], day: number): readonly MayNeed[] {
  const got = new Map<CarriedNote, number>();
  for (const s of [...sids].sort((x, y) => x - y)) { const c = all.get(s); if (c) got.set(c, (got.get(c) ?? 0) + 1); }
  return [...got].map(([{ year, ...c }, k]) => {
    const at = year.filter(([start]) => start <= day).pop();
    if (!at) throw new RegsStoreError("damaged", `regs store: a cw-through year has no value on day ${day}`);
    return { ...c, part: k < sids.length, licence: at[1] };
  });
}

/** (T796) The notes of these sections (core `section_note`), each sentence once, in section order. */
export function notesOfSections(all: ReadonlyMap<number, string>, sids: readonly number[]): readonly string[] {
  return [...new Set([...sids].sort((x, y) => x - y).flatMap((s) => { const t = all.get(s); return t === undefined ? [] : [t]; }))];
}

/** page mergedHtml's reads: only when the part's picker group is closed and holds ≥ 2 parts — each part's index, sections
 *  and the first of its day's decided closures (`broadOf` over its display frame, through its own via). */
async function mergedParts(store: InputsStore, stored: ReadonlyMap<number, StoredRule>, sp: StoreStatics["exportSpecies"],
                           parts: readonly PartRow[], picker: Picker | null, partIx: number, day: Day, weekday: Weekday, calendarYear: number): Promise<readonly MergedPart[] | null> {
  const g = picker?.choices.find((c) => c.parts.includes(partIx));
  if (!g?.closed || g.parts.length < 2) return null;
  const reading = tapDay(day, calendarYear).day;
  return Promise.all(g.parts.map(async (i): Promise<MergedPart> => {
    const p = parts[i];
    if (!p) throw new RegsInputsError(`regs: the picker names part ${i}, which the water does not have`);
    // (T517) no stored label rides along: the banner names each part by the one name function (`partNameOf`)
    const head = { partIx: i, sections: p.sections };
    if (p.akey === null) return { ...head, broad: null };
    const k = await store.akey(p.akey);
    const [starts, moms, rs] = await Promise.all([store.segStarts(k.seg), k.mom === null ? null : store.segMoments(k.mom),
      store.ruleset(k.ruleset)]);
    const c = await store.cell(k.akey, segmentIndex(starts, reading, moms, weekday, false));
    const f = await store.display(k.akey, c.display);
    return { ...head, broad: broadOf(f, ruleIndex(stored, viaOf(rs), sp))[0] ?? null };
  }));
}

/**
 * The part a reader's tap opens. A tapped section resolves through water `part_section` (the part that holds it, P09);
 * a section none of the item's parts holds is a defect of the tap or the release, and THROWS (said on the page, never a
 * part guessed from its key). With no section (a search, a link, a list) — a documented rule, pinned in
 * inputs.test.ts — the water's first part with a key (river order: the lowest), else, for a water with no key at all
 * (wholly outside B.C.), part 0.
 */
export async function targetFor(store: InputsStore, item: string, section: number | null): Promise<RegsTarget> {
  const ord = await store.itemOrd(item);
  if (ord === null) throw new RegsInputsError(`regs: no water ${item} in the regs store`);
  const at = (partIx: number): RegsTarget => ({ kind: "part", item, partIx });
  if (section !== null) {
    const named = await store.sectionPart(ord, section);
    if (named === null) throw new RegsInputsError(`regs: section ${section} is in none of ${item}'s parts (part_section)`);
    return at(named);
  }
  const parts = await store.parts(ord);
  if (!parts.length) throw new RegsInputsError(`regs: ${item} has no parts`);
  const k = parts.findIndex((p) => p.akey !== null);
  return at(k >= 0 ? k : 0);
}
