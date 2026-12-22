/**
 * The Regulations page's header (T16): the water's name, "Today"/weekday + the date, the date pill's words and status
 * dot, the part's two label candidates (the component shows the full one when it fits two lines — prototype fitLabel is
 * layout, T23) and the four tab labels. No action: the header offers neither Map (T71) nor Parts (T150) — the water's
 * Map view is the one place to see and pick its parts.
 *
 * Words only: the names and labels are the store's (item, part facts, picker choices); the dot is the day's status as the
 * strip already read it (T13). Nothing here decides a regulation.
 *
 * Ports (inventory names @ 7fb6809f): prototype hdr, statusOf (the dot), fullPart, hereLabel, shortLabel, placeRow,
 * placeGo; page_v36 renderAll's subtitle (`[data-f="sub"]`), which hereLabel tests the long label against.
 */
import { cutWords } from "./describe";
import { spanName } from "../ends";
import type { RegsInputs } from "./inputs";
import type { Day, HeaderVM, Tab } from "./model";
import { fmtDay, isTodayOf } from "./strip";
import { WD3, WORDS } from "./words";
import { WEEKDAYS } from "../calendar.generated";
import { classBadgeOf } from "./classBadge";
import { nameUnder, WATER_MAP_WORDS, type PartPlaces } from "../waterNav";
import { reportOnce } from "../failure";
import { nameEntries, joinFacts, kmSpans, placeChips, type PlaceChip, type PlacePiece } from "../place";

/** (T517) Each part's name as the water map names the entry holding it, by part index: `@app/core` `entryNames` over
 *  the SAME `mergeNav(group, live salmon key)` the map draws (`@app/ui` `useMapEntries`), so the header, the Parts sheet
 *  and the map say one name. */
export type PartNames = ReadonlyMap<number, string>;

/** (T517) THE NAME OF PART `partIx` on the page: the map's name for the entry holding it (`names`, which holds every
 *  listed part: one it lacks throws). With NO names — a deliberate rule, pinned in header.test.ts: the water's group not
 *  read yet, or the SEO pages, which read no group — the part's own, composed by the same one function (`spanName` over
 *  its end tokens and the release's `display.ends`), which is what the map names it before a salmon reading joins any
 *  part. A part with no facts (unkeyed: outside B.C.; a tidal piece, never on the map) is said as its water — the
 *  `spanName` rule for a part with no ends. A page with no named water has no part name: throws. */
export function partNameOf(inp: RegsInputs, partIx: number, names: PartNames | null | undefined): string {
  const it = inp.item;
  if (!it) throw new Error(`regs: a part name asked of a page with no named water (part ${partIx})`);
  const p = it.parts[partIx];
  if (p === undefined) throw new Error(`regs: ${it.id} has no part ${partIx}`);
  // (T1140, owner 2026-11-25) a part with no facts: a tidal piece is its water's; any other is outside B.C.
  if (p === null) return inp.tidalPart ? it.name : WATER_MAP_WORDS.outside(it.name);
  if (names) {
    const own = names.get(partIx);
    if (own === undefined) throw new Error(`regs: the map names no part ${partIx} of ${it.id}`);
    return own;
  }
  // (T1191) where the release ships the place facts: the one place composer over the water's UNJOINED parts (no map
  // joins them here), its tidal pieces left out as the map leaves them
  const composed = composedName(inp, partIx);
  if (composed !== null) return composed;
  // (T1140, owner 2026-11-25 17:31: "The data's own label") a part with no ends of a water of several: the release's
  // own words for it, as the map names it (`waterNav` `partName`); a water of one part is its water
  if (p.lo === null && p.hi === null && p.runs && nParts(inp) > 1) return p.runs;
  return spanName(inp.statics.ends, it.name, p);
}

/** (T1191) Part `partIx`'s name by `composeNames` over every part of its water but the tidal ones, each with its ends and
 *  km span (`kmSpans`); null: a release without the facts. A part with no fact in one that ships them throws. */
function composedName(inp: RegsInputs, partIx: number): string | null {
  const it = inp.item!, pp = inp.partPlace;
  if (!pp?.parts) return null;
  const spans = kmSpans(it.parts.map((q, k) => ({ km: q?.km ?? null, shape: pp.parts!.get(k)?.shape ?? null })));
  const entries: { key: number; piece: PlacePiece }[] = [];
  it.parts.forEach((q, k) => {
    const fact = pp.parts!.get(k);
    if (!fact) throw new Error(`regs: ${it.id} part ${k} has no place facts in a release that ships them`);
    if (fact.shape !== "tidal") entries.push({ key: k, piece: { fact, lo: q?.lo ?? null, hi: q?.hi ?? null, km: spans[k] ?? null } });
  });
  return nameEntries(it.name, entries, inp.statics.ends, pp.areas).get(partIx) ?? null;
}
const SUB_MAX = 150;
const nParts = (inp: RegsInputs) => inp.item?.parts.filter(Boolean).length ?? 0;
const choiceOf = (inp: RegsInputs) => inp.item?.picker?.choices.find((c) => c.parts.includes(inp.partIx)) ?? null;

/** page v36's subtitle: "<kind> · N section(s)", then " · closed all year" for a closed choice of stretches, else
 *  " · <place> · <runs or label>" (cut at 150) — only for a water of more than one part.
 *
 *  (T1191) WHERE THE RELEASE SHIPS THE PLACE FACTS the part is said by the one composer (`partNameOf`, its name with no
 *  map joins): " · <the part's name>", Python's `place` and `runs` no longer said, so the subtitle and the place row never
 *  resolve the part's ends two ways. A release without the facts reads exactly as before (pinned in header.test.ts). */
export function subtitleOf(inp: RegsInputs, names?: PartNames | null): string {
  const it = inp.item;
  if (!it) return "";
  const many = nParts(inp) > 1, g = choiceOf(inp), dp = it.parts[inp.partIx] ?? null;
  const own = it.partSections[inp.partIx];
  if (own === undefined) throw new Error(`regs header: ${it.id} has no part ${inp.partIx} (partSections)`);
  const n = many && g ? g.sections : own;
  let tail = "";
  if (many) {
    if (g && g.closed && g.parts.length > 1) tail = WORDS.DOT + WORDS.SUB_CLOSED_ALL_YEAR;
    else if (dp && inp.partPlace?.parts) tail = WORDS.DOT + cutWords(partNameOf(inp, inp.partIx, names), SUB_MAX);
    else if (dp) tail = WORDS.DOT + (dp.place ? dp.place + WORDS.DOT : "") + cutWords(dp.runs || dp.label || "", SUB_MAX);
  }
  return `${it.kind}${WORDS.DOT}${n} ${n > 1 ? WORDS.SECTIONS : WORDS.SECTION}${tail}`;
}

/**
 * (T1191, owner P3: "area names plus ranked chips") THE PAGE'S PLACE CHIPS, drawn after the access tags: `placeChips` over
 * the page's entry — its part, or the span `mergeNav` joined (`pieces`, the map's: the same row the access tags read), its
 * facts joined (`joinFacts`). "Closed all year" where every piece is (`closed_all_year`). `waterName` says the water a side
 * part drains to (`drainsTo`: the ids are `placeDrainIds`). None: a release without the facts, or a page with no named water.
 * A piece the facts do not hold, in a release that ships them, throws (a release defect, never a guess).
 */
export function pagePlaceChips(inp: RegsInputs, pieces: readonly number[] | null,
                               waterName: (item: string) => string): readonly PlaceChip[] {
  const at = pageFact(inp, pieces);
  return at ? placeChips(at.fact, inp.partPlace!.areas, at.closed, waterName) : [];
}

/** (T1191) The waters the page's place chips name (a side part's "Drains to"): the ids `pagePlaceChips` asks `waterName`. */
export function placeDrainIds(inp: RegsInputs, pieces: readonly number[] | null): readonly string[] {
  const at = pageFact(inp, pieces);
  return at ? [...new Set(at.fact.why.flatMap((w) => (w.kind === "drains" ? [w.w] : [])))] : [];
}

/** The page's entry's facts, joined, and whether every piece of it is closed all year; null: no facts or no named water. */
function pageFact(inp: RegsInputs, pieces: readonly number[] | null) {
  const it = inp.item, pp = inp.partPlace;
  if (!it || !pp) return null;
  const ix = pieces?.length ? pieces : [inp.partIx];
  const joined = joinFacts(ix.map((k): PlacePiece => {
    const fact = pp.parts?.get(k) ?? (k === inp.partIx ? pp.fact : undefined);
    if (!fact) throw new Error(`regs: ${it.id} part ${k} has no place facts in a release that ships them`);
    const p = it.parts[k];
    return { fact, lo: p?.lo ?? null, hi: p?.hi ?? null };
  }));
  return { fact: joined.fact, closed: ix.every((k) => it.parts[k]?.closed_all_year === true) };
}

/**
 * prototype hereLabel (`full`) and shortLabel (`short`). With a part picker: the choice's text is the long label; the full
 * label is the long one when the subtitle says it, else the part's name; the short label is the part's name. Without a
 * picker both are the part's name (`partNameOf`, the one name — T517: no stored label stands in; `headerOf` empties the
 * slot when it is the water's own name). Null for an unnamed section.
 *
 * (T700) THE NAME IS ALWAYS THE PAGE'S OWN PART'S (`inp.partIx`), never the choice's first part: a choice groups parts by
 * rule set, and two parts the map lists apart can share one (Capilano River: closed all year below AND above Capilano
 * Lake, one choice) — the header said the lower part's name on the upper part's page.
 */
export function partLabels(inp: RegsInputs, names?: PartNames | null): { full: string; short: string } | null {
  const it = inp.item;
  if (!it) return null;
  const g = nParts(inp) > 1 ? choiceOf(inp) : null;
  if (g) {
    const long = g.text, short = partNameOf(inp, inp.partIx, names);
    return { full: subtitleOf(inp, names).includes(long) ? long : short, short };
  }
  const s = partNameOf(inp, inp.partIx, names);
  return { full: s, short: s };
}


/**
 * (T53) An unnamed section's label slot: the named water it flows into (`downstream`, the first named water down its flow
 * pointers — the app asks the bundle; no regulation rides on it), worded by the section's own kind: an unnamed stream is
 * that water's tributary, anything else flows into it. Null for a named water (its slot is its part's) or nothing known.
 */
export function downstreamLabel(inp: RegsInputs, downstream: string | null | undefined): string | null {
  if (inp.item || !downstream) return null;
  return inp.key?.kind === "stream" ? WORDS.TRIBUTARY_OF(downstream) : WORDS.FLOWS_INTO(downstream);
}

/**
 * (T1140) THE LINE TO THE OTHER PARTS, said on the head of a part whose water the map lists as several where another
 * entry has other rules (`entryPlaces` `differs`): "Other parts of this water have different rules"; (T1679) where only the
 * access differs (`access`), that — the part itself is
 * said by its NAME (the place row; owner 2026-11-25: no "Part x of n" anywhere). Null where there is nothing to say: no
 * named water, a group the map shows as one entry, no places yet (the group not read: the Regulations view waits for it,
 * `@app/ui` `useMapEntries`), or no other part with other rules; none either on a piece the map never lists (a TIDAL
 * stretch, a part outside B.C. or with no rule set: `inp.key` null). NEVER A THROW (it runs while the head is drawn): a
 * KEYED part the places do not hold, on a water they list, is a real inconsistency — no line, and REPORTED once per part
 * (`reportOnce`, W46: no silent fallback).
 */
export function partsOthersOf(inp: RegsInputs, places: PartPlaces | null | undefined): string | null {
  if (!inp.item || !places || places.size === 0 || inp.key == null || inp.tidalPart || inp.key.tidal) return null;
  const p = places.get(inp.partIx);
  if (!p) {
    reportOnce(`regs-parts-others:${inp.item.id}:${inp.partIx}`,
               new Error(`regs header: the map lists no part ${inp.partIx} of ${inp.item.id}`));
    return null;
  }
  return p.differs ? WATER_MAP_WORDS.partsOthers : p.access ? WATER_MAP_WORDS.partsAccess : null;
}

/** (T1140) the place row under the water's name: each candidate by `nameUnder`; `aria` the full name, set only where a
 *  candidate changed (a part named by its ends, or with no repeat, keeps exactly the shape it had). */
function underWater(water: string, p: { full: string; short: string }): NonNullable<HeaderVM["place"]> {
  const full = nameUnder(water, p.full), short = nameUnder(water, p.short);
  return full === p.full && short === p.short ? p : { full, short, aria: p.full };
}

/** The header of the tapped part on `inp.day`. `status` is the day's as the strip read it (T13; null strip → tidal or
 *  outside); `downstream` (T53, an unnamed section only) the named water it flows into.
 *
 *  THE HEADER HAS NO ACTION (owner call 3: T71 dropped its Map button, 2026-10-22 — "Keep only one Map entry (the view
 *  strip; drop the header's Map button)"; T150 its Parts button, 2026-10-23 — "dont we want to remove 'parts' from reg
 *  page since map is now at the top tabs?"). The water's Map view, offered once by the view strip, lists the parts by
 *  name and picks one; the header keeps the part's NAME (`place`), so the reader always knows whose rules are shown. */
export function headerOf(inp: RegsInputs, o: { today: Day; status: "open" | "closed" | "tidal" | "outside" | "unknown";
                                               downstream?: string | null;
                                               /** (T517) the map's names of the parts (`PartNames`) */
                                               names?: PartNames | null;
                                               /** (T1140) where each part sits in the map's list (`entryPlaces`) */
                                               places?: PartPlaces | null }): HeaderVM {
  // a named water's name, or an unnamed reach's (its place); a handle OUTSIDE B.C. has neither (T09: no key, no place,
  // no item) and the header says no name — a documented rule, pinned by edge.test.ts
  const name = inp.item ? inp.item.name : inp.place ? inp.place.name : "";
  const date = fmtDay(inp.day);
  const down = downstreamLabel(inp, o.downstream);
  const lab = down ? { full: down, short: down } : partLabels(inp, o.names);
  // prototype placeRow: no label slot when the short label is the water's own name
  const lbl = lab && lab.short !== name ? lab.short : "";
  const tabs: readonly [Tab, string][] = [["keep", WORDS.TAB_KEEP], ["gear", WORDS.TAB_GEAR], ["methods", WORDS.TAB_METHODS], ["licence", WORDS.TAB_LICENCE]];
  const dayWord = isTodayOf(inp, o.today) ? WORDS.TODAY : WD3[WEEKDAYS.indexOf(inp.weekday)]!;
  // (T841) the classified-water badge, set only on a classified part (the frozen headers carry no key for it)
  const classed = classBadgeOf(inp);
  // (T1140) set only on a part of a water the map lists as several: a water of one part keeps the header it had
  const others = partsOthersOf(inp, o.places);
  return {
    name,
    dayWord,
    date, dateAria: WORDS.DATE_ARIA(dayWord, date),
    dot: o.status === "closed" ? "closed" : o.status === "open" ? "open" : "faint",
    // (T1140, owner 2026-11-25 evening: "Drop the repeat") under the water's name, a part named "<water> <words>" by its
    // words; the full name stays the label a screen reader says (`aria`)
    place: lbl ? underWater(name, { full: lab!.full || lbl, short: lbl }) : null,
    // (T42) outside B.C. the page has no Gear, Methods or Licence section (no key): only the Keep tab is listed — as on
    // a key-less tidal piece (T672: `inp.tidalPart`, no frames either);
    // (owner 2026-11-04) on a closed day no Licence section (`buildLicence`), so no Licence tab
    tabs: (o.status === "outside" || inp.tidalPart ? tabs.slice(0, 1) : o.status === "closed" ? tabs.filter(([t]) => t !== "licence") : tabs)
      .map(([tab, label]) => ({ tab, label })),
    ...(classed ? { classed } : {}),
    ...(others ? { others } : {}),
  };
}
