/**
 * The caveat blocks page v36 draws between the strip and the rows on an open day (T15b): "Fishing is different in some
 * spots today" (rules of parts the map can't draw), "⚠ On one side of the channel only", "⚠ Closed to some anglers",
 * "⚠ At certain times" and "? Check: rules for parts of this water that couldn’t be placed on the map".
 *
 * Owner rule 2026-10-21 (decisions.md, "The backend answers; the app only reads"): every answer here is the PIPELINE's — the undrawn-part rules and whether each is
 * in force today are the stored ladder verdicts (`not_yet_mapped`, T07 `settled.inpart`), the one-side and angler
 * closures are the stored `beside` / `speaks` lists (T07 `settled.side` / `anglerclosed`), each moment's open/closed and
 * its closures are the stored display frames (`status`, decided `closing`), each fish's answer per moment is the stored
 * rows answer (`rows_decided`), the unplaced rules are the store's `item.unresolved`. This file selects them (by family,
 * by moment) and words them; it decides no closure, no answer and no placement. Its one choice is page v36's wording
 * choice of which of a closed moment's stored closures to NAME (those closing every game fish asked, else the one
 * closing the most) — the closed moment itself is the frame's.
 *
 * Ports (inventory names, regs v38 @ 7fb6809f): page_v36 inPartHtml, sideHtml, anglerClosures, timedHtml, uncertainHtml,
 * momentTxt, answerTxt, daysTxt, hoursTxt, renderCard (order, open day only); prototype citeBooks (a Rule
 * book link after each rule button).
 */
import type { ClockTime, Moment } from "../answers.generated";
import { readingDay, WEEKDAYS } from "../calendar.generated";
import { inPartVessels } from "./boats";
import { mainRes, rowsAt, type HydRes } from "./card";
import { closedGate, describe } from "./describe";
import type { RegsInputs, RuleView } from "./inputs";
import { plain, text, type Line } from "./line";
import type { CaveatItemVM, CaveatVM, Day, Who } from "./model";
import { cap, clean, gameFish, spName, type SpeciesBook } from "./names";
import { makePlace } from "./place";
import { settle, settleAt, type Settled } from "./settle";
import { AGE_DIM, daySegments, tapDay } from "./tap";
import { BOOK_DAYS, dayPhrase } from "./strip";
import { sideCreekLabel } from "./sideCreek";
import { timeCond, winTxt, type RuleWhen } from "./time";
import { ruleBook } from "./book";
import { LIC, WD3, WORDS, pageWaterNoun } from "./words";

export type { CaveatVM } from "./model";


/** The families the Keep tab's caveats speak for (renderCard). */
export const KEEP_FAMS: readonly string[] = Object.freeze(["retention", "access"]);

const family = (r: RuleView): string => r.export.family;
const sp = (inp: RegsInputs): SpeciesBook => inp.statics.exportSpecies;
const parts = (r: RuleView): Readonly<Record<string, string>> => r.export.parts ?? {};

/** page v36 daysTxt: days of the week in words — "Mon–Fri", "Sat–Sun", "Fri–Sun", "Sat" (runs, Monday first). */
export function daysTxt(wds: readonly string[]): string {
  const ix = wds.map((d) => WEEKDAYS.indexOf(d as (typeof WEEKDAYS)[number])).sort((a, b) => a - b), runs: [number, number][] = [];
  ix.forEach((i) => { const r = runs[runs.length - 1]; if (r && r[1] === i - 1) r[1] = i; else runs.push([i, i]); });
  return runs.map(([a, b]) => (a === b ? WD3[a]! : `${WD3[a]}–${WD3[b]}`)).join(", ");
}

/** page v36 hoursTxt: a moment's hours window as timeCond says it. */
export const hoursTxt = (h: NonNullable<Moment["hours"]>): string => timeCond({ hours: h });

/** page v36 momentTxt: a moment in words — its weekdays (none when all 7) and its hours ("other hours" outside them). */
export function momentTxt(m: Moment | null | undefined): string {
  if (!m) return "";
  const d = m.weekdays.length === 7 ? "" : daysTxt(m.weekdays);
  return [d, m.hours ? (m.hours.in ? hoursTxt(m.hours) : WORDS.OTHER_HOURS) : ""].filter(Boolean).join(", ");
}

/** page v36 answerTxt: a fish's stored answer in one or two words. */
export function answerTxt(d: HydRes | null): string {
  if (!d) return WORDS.NO_RULE;
  return d.status === "keep" ? `${d.daily}${WORDS.A_DAY}` : d.status === "nolimit" ? WORDS.ANSWER_NOLIMIT
    : d.status === "release" ? WORDS.ANSWER_RELEASE : WORDS.ANSWER_CLOSED;
}


/**
 * (T208) A rule held on an undrawn part the book gives an area for: an outlet or inlet area, or a part the book draws on a
 * map. It reads "Outlet area only (see map 1): …" with the map's synopsis page linked (the export's `not_yet_mapped.map`,
 * its printed page through the guide's printed → PDF map); the rule stays a note on the whole water, as before.
 */
export function areaOf(r: RuleView, inp: RegsInputs): CaveatItemVM["area"] | null {
  const part = r.part ?? "", mp = r.export.not_yet_mapped?.map ?? null;
  const edge = /\boutlet\b/i.test(part) ? WORDS.AREA_OUTLET : /\binlet\b/i.test(part) ? WORDS.AREA_INLET : null;
  if (!mp && !edge) return null;
  const lead = edge ?? WORDS.AREA_PART(pageWaterNoun(inp));
  return { tag: WORDS.AREA_ONLY(lead, mp ? mp.name : false),   // (T208) no map: never "see the map"
           map: mp ? [text(WORDS.AREA_MAP(mp.name)), { t: "book", printed: mp.page, pdf: inp.statics.pdfPages[mp.page] ?? null, bare: true }] : null };
}

const item = (what: Line, where: string | null, r: RuleView | null, fish: string | null = null): CaveatItemVM =>
  ({ what, where: where || null, rule: r ? r.key : null, fish, book: r ? ruleBook(r) : [] });

/** (T372) One entry of the in-part block, either family's: its item, whether it is in force on the day (the pipeline's
 *  answer: trout's stored ladder verdict, salmon's `n` runs), and whether it is a boat rule. */
export interface InPartEntry { readonly item: CaveatItemVM; readonly now: boolean; readonly boat?: boolean }

/**
 * page v36 inPartHtml over entries: parts of the water the map can't draw yet, those in force today first ("Other dates
 * (N)" folds the rest). (T372, owner 2026-11-03: one mechanism) trout's undrawn rules (`inPartOf`) and salmon's undrawn
 * DFO places (core `salmonCard`) both come through here: the same selection, words and VM. `noun`: the page's water noun.
 */
export function inPartBlock(u: readonly InPartEntry[], noun: string): CaveatVM | null {
  if (!u.length) return null;
  const now = u.filter((x) => x.now), later = u.filter((x) => !x.now);
  const hot = now.some((x) => !x.boat), onlyBoat = now.length > 0 && now.every((x) => x.boat);
  const items = (now.length ? now : later).map((x) => x.item), rest = now.length && later.length ? later.map((x) => x.item) : null;
  // (T208) the block's areas, said on its folded head so a rule of one area is never only behind the fold
  const areas = [...new Set([...items, ...(rest ?? [])].flatMap((x) => (x.area ? [x.area.tag] : [])))];
  return {
    kind: "inpart", hot,
    title: hot ? WORDS.INPART_HOT : onlyBoat ? WORDS.INPART_BOAT : WORDS.INPART_SOME,
    calm: hot ? WORDS.CALM_HOT : onlyBoat ? WORDS.CALM_BOAT(noun) : WORDS.CALM_LATER,
    items, later: rest,
    ...(areas.length ? { areas, areaNow: items.some((x) => !!x.area) && now.length > 0 } : {}),
  };
}

/** One undrawn-part rule as a caveat line: its words and dates ("No fishing · Sep 1–Dec 31"), where ("Where: Salmon Arm
 *  Bay, …"), and (T208) the area the book maps it in. */
function inPartItem(r: RuleView, inp: RegsInputs): CaveatItemVM {
  const p = cap(r.part ?? "").replace(/\(map ([A-Z])\)/, WORDS.MAP_IN_REGS);
  const where = /various|do not identify|buoys and signs/i.test(p) ? WORDS.WHERE_SIGNS : WORDS.WHERE(p);
  // (T797 item 4) the rule's stored conditions follow its words, as its label joins them: the Pitt Lake head's "Trout and
  // char — release all, wild only" (p.25, "Wild trout/char catch and release"); `what` alone dropped which fish
  // (T1671) and its size, joined as the label joins it (`labels.compose`): a class attaches, a bound goes in brackets
  const pr = parts(r), size = pr.size ? (/^(?:over|under) /.test(pr.size) ? ` ${pr.size}` : ` (${pr.size})`) : "";
  const what = pr.what ? [pr.what + size, pr.conditions].filter(Boolean).join(WORDS.COND_SEP) : r.export.label;
  const words: Line = [text(clean(what).replace(/ — in part:.*$/, "")),
    ...(r.wins.length ? [text(" · " + winTxt(r.wins).slice(2))] : [])];
  const area = areaOf(r, inp);
  return area ? { ...item(words, where, r), area } : item(words, where, r);
}

/**
 * (T670 G3) THE GEAR AND BOAT RULES OF AN UNDRAWN PART: the day's gear frame lists them (`GearAnswer.in_part`: in force on
 * the day, held on a part of the water no map draws — Mahood Lake's "Bait ban, Jul 1-Dec 31" within the signs at its
 * western tip, Cowichan Lake's 10 km/h within 60 m of shore, p.15). No screen read the list. Each is an entry of the same
 * in-part block as the keeping rules, in the same words (`inPartItem`: the rule's stored label, dates and part).
 */
export function gearInPart(inp: RegsInputs): readonly InPartEntry[] {
  const g = inp.frames?.gear;
  if (!g || "tidal" in g) return [];
  // (T209, owner 2026-11-12) a vessel rule of an undrawn part is drawn in the Vessel restrictions section with its
  // locator words (`boats.inPartVessels`), never here as a loose note
  const vessels = new Set(inPartVessels(g, inp).map((r) => r.rix));
  return [...new Set(g.in_part)].filter((ix) => !vessels.has(ix)).map((ix) => inp.rules.get(ix)).filter((r) => !r.missing)
    .map((r) => ({ item: inPartItem(r, inp), now: true, boat: family(r) === "vessel" }));
}

/** page v36 inPartHtml for the trout card: the stored undrawn-part rules (`settled.inpart`) of `fams` as entries, then
 *  (T670 G3) the day's gear and boat rules of an undrawn part (`gearInPart`), each rule once. (T623 F4)
 *  A CLOSURE of an undrawn part is the part-closed warning's (`partClosedOf`), never said twice. */
export function inPartOf(s: Settled, inp: RegsInputs, fams: readonly string[]): CaveatVM | null {
  const boat = (r: RuleView) => family(r) === "vessel";
  const kept = s.inpart.filter((x) => fams.includes(family(x.rule)) && !closedGate(x.rule))
    .map((x): InPartEntry => ({ item: inPartItem(x.rule, inp), now: x.now, boat: boat(x.rule) }));
  const said = new Set(kept.map((x) => x.item.rule));
  return inPartBlock([...kept, ...gearInPart(inp).filter((x) => !said.has(x.item.rule))], pageWaterNoun(inp));
}

/**
 * (T623 F4, owner 2026-11-11: "part-of-lake closures (Shuswap, Quesnel, every lake like them): a clear warning on the card
 * for all such lakes now") THE PART-CLOSED WARNING: every closure the pipeline holds on an undrawn part of this water
 * (the stored `not_yet_mapped` verdicts over the key's year, `settled.inpart`, that are closure gates — the answers' own
 * `facts.closure`), drawn at the top of the Keep tab on EVERY open day: a standing warning, its title saying whether one
 * is in force on the day shown (the stored verdict `now`), each closure's words, dates and part as the book prints them —
 * in force first, the rest under "Other dates". A closed day says nothing more (its banner closes the whole water), nor
 * does tidal water. Null when the water has none. Decides nothing: the rules, the part words, the day's status and
 * verdict are the pipeline's.
 */
export function partClosedOf(s: Settled, inp: RegsInputs, today: Day): CaveatVM | null {
  const st = s.status?.status;
  if (!st || st === "closed" || st === "tidal") return null;
  const shut = s.inpart.filter((x) => closedGate(x.rule));
  if (!shut.length) return null;
  const noun = pageWaterNoun(inp), now = shut.filter((x) => x.now), later = shut.filter((x) => !x.now);
  const when = dayPhrase(s.day, today, inp.calendarYear);
  return {
    kind: "partclosed", hot: now.length > 0,
    title: now.length ? WORDS.PART_CLOSED_NOW(noun, when) : WORDS.PART_CLOSED_LATER(noun),
    // (T1801) one part the map can never show keeps the older words; the red is named only on a day there is some
    calm: !shut.every((x) => x.rule.export.not_yet_mapped?.drawn) ? WORDS.PART_CLOSED_CALM(noun)
      : now.length ? WORDS.PART_CLOSED_RED(noun) : WORDS.PART_CLOSED_REST(noun),
    items: (now.length ? now : later).map((x) => inPartItem(x.rule, inp)),
    later: now.length && later.length ? later.map((x) => inPartItem(x.rule, inp)) : null,
  };
}

/** (T1988) A closure of an undrawn part of the water, on any day of the year: the closures `partClosedOf` warns of, on whatever day it is asked. */
export const partClosedInYear = (inp: RegsInputs): boolean =>
  !!inp.year && settleAt(inp, makePlace(inp), 0, inp.day).inpart.some((x) => closedGate(x.rule));
/** (T1988) such a rule, asked of the rule before a page is made: a closure held on a part no map draws */
export const closesUndrawnPart = (r: Pick<RuleView, "export" | "facts">): boolean =>
  !!r.export.not_yet_mapped && !!(r.facts as { closure?: unknown } | null)?.closure;

/** page v36 sideHtml: rules that hold on one side of the channel only. */
export function sideOf(s: Settled, fams: readonly string[]): CaveatVM | null {
  const u = s.side.filter((r) => fams.includes(family(r)));
  if (!u.length) return null;
  return { kind: "side", hot: false, title: WORDS.SIDE_TITLE, calm: null, later: null,
    items: u.map((r) => item([text(clean(parts(r).what || r.export.label))],
      cap(parts(r).side || WORDS.HALF_ONLY(String(r.f.side))) + (parts(r).where ? " · " + parts(r).where : ""), r)) };
}

/** (T1750) A closure to an age: the book's Youth/Disabled Accompanied Waters (p.4), closed to every adult who is not a disabled
 *  resident or a companion. Read from the rule's stored `closed_to`, never its words. */
const closedToAge = (r: RuleView): boolean => namesAnAge(r.f.closed_to);
/** (T1985) the same, asked of a rule's stored fields before a page is made */
export const namesAnAge = (closedTo: unknown): boolean => !!(closedTo as { age?: readonly string[] | null } | null | undefined)?.age?.length;

/** page v36 anglerClosures: the day's angler closures that speak (some anglers may not fish here). (T1750) `hot`: one of
 *  them closes the water to an age, so the note is drawn as a red warning. */
export const anglerOf = (s: Settled): CaveatVM | null => {
  const v = anglerBlock(s.anglerclosed, (r) => item([text(sideCreekLabel(r) + (closedToVisitors(r) ? LIC.IN_FORCE : ""))], null, r));
  return v && s.anglerclosed.some(letsCompanions) ? { ...v, items: [...v.items, item([text(WORDS.AUTHORIZED_ANGLER)], null, null)] } : v;
};
/** (T2140, owner 2026-12-29) an age closure that lets a companion of an authorized angler fish: the note says who that angler is */
const letsCompanions = (r: RuleView): boolean => closedToAge(r)
  && !!(r.f.closed_to_except as readonly { role?: readonly string[] | null }[] | null | undefined)?.some((x) => x.role?.includes("companion"));
const anglerBlock = (rules: readonly RuleView[], line: (r: RuleView) => CaveatItemVM): CaveatVM | null => (rules.length
  ? { kind: "angler", hot: rules.some(closedToAge), title: WORDS.ANGLER_TITLE, calm: null, later: null, items: rules.map(line) } : null);

/**
 * (T2101) "Open" is not the whole answer for the page's part on its day: a closure to some anglers speaks (`anglerOf`, any of them), a closure holds
 * on one side of the channel (`sideOf`), or one holds on a part no map draws ("Open, except some parts", `partClosedOf`). The row of the part in the list of parts then says no answer (`partAnswers`).
 */
export function openNotForAll(inp: RegsInputs): boolean {
  const s = settle(inp, makePlace(inp));
  return s.anglerclosed.length > 0 || s.side.some(closedGate) || s.inpart.some((x) => x.now && closedGate(x.rule));
}
/** such a rule, asked of a part's rules before its page is read */
export const mayNotBeForAll = (r: Pick<RuleView, "export" | "facts">): boolean =>
  r.facts?.kind === "anglerclosure" || closesUndrawnPart(r) || (!!(r.facts as { closure?: unknown } | null)?.closure && !!r.export.fields.side);

/** (T2125) a rule that holds from or to noon, asked of a part's rules before its page is read for `closesAtNoon` */
export const mayCloseAtNoon = (r: Pick<RuleView, "export">): boolean => {
  const h = (r.export.fields.when as RuleWhen | null | undefined)?.hours;
  return h?.start.at === "12:00" || h?.end.at === "12:00";
};

/** (T1885, owner 2026-12-24) a closure to people from outside Canada, read from its stored `closed_to`: on a day it holds its
 *  line says "(applies today)", here and on the Licence tab (`licence.ts`) */
const closedToVisitors = (r: RuleView): boolean =>
  !!(r.f.closed_to as { residency?: readonly string[] | null } | null | undefined)?.residency?.includes("non_resident_alien");

/**
 * (T2088) The same note with the settled day's closures to some anglers that close the water to `who` (null: none does), for a page with no
 * day of its own and no rule to open (a saved spot): the rule's sentence without "(applies today)", its dates and weekdays in it. Read from
 * the stored `closed_to`, on the axes the app asks (age, home). What it does not ask can still let the angler fish (a guide, a disabled
 * resident, a companion), so it is "may not fish, as far as the app knows": never a reason to say "Closed".
 */
export const barredOf = (s: Settled, who: Who): CaveatVM | null => anglerBlock(s.anglerclosed.filter((r) => {
  const to = r.f.closed_to as { age?: readonly string[] | null; residency?: readonly string[] | null } | null | undefined;
  return !!to && (!to.age?.length || to.age.includes(AGE_DIM[who.age])) && (!to.residency?.length || to.residency.includes(who.residency));
}), (r) => item([text(sideCreekLabel(r))], null, null));
/** (T2088) Such notes of several days or parts as one: each sentence once. Null: there is none. */
export function oneBarred(notes: readonly CaveatVM[]): CaveatVM | null {
  if (!notes.length) return null;
  const items = new Map(notes.flatMap((n) => n.items).map((x) => [plain(x.what), x]));
  return { ...notes[0]!, hot: notes.some((n) => n.hot), items: [...items.values()] };
}

/**
 * (T1722) THE RULES OF AN AREA ANOTHER AUTHORITY RUNS where it allows fishing (a National Wildlife Area: from a boat with no
 * motor, no lead weights): every rule of this part's stored rule set that cites such an authority (`facts.cited`), one block per
 * area, its words and one link to the page that says them. No other block lists them together, and a sentence that is no gear
 * or limit (the lead weights) had no line at all. A closure is not here: the banner says one of the day, the timed line one of
 * some hours. Nor is a place of the water (T1723, `facts.where`): "Where you can't fish" holds it. Nor is a federal law's duty (T1947): the fish's own line says it. Drawn on a closed day too (`keep.ts`): salmon may be open there while the book closes game fish.
 */
export function placeRulesOf(inp: RegsInputs): readonly CaveatVM[] {
  const byEntry = new Map<string, RuleView[]>();
  for (const ix of inp.ruleset?.reach ?? []) {
    const r = inp.rules.get(ix);
    if (!r.facts?.cited || r.facts.cited.place === "federal_law" || r.facts.closure || r.facts.where || !r.export.prov.entry_name) continue;
    const had = byEntry.get(r.export.entry_id);
    if (had) had.push(r); else byEntry.set(r.export.entry_id, [r]);
  }
  return [...byEntry.values()].map((own) => ({
    kind: "place", hot: false, title: WORDS.PLACE_TITLE(own[0]!.export.prov.entry_name!), calm: null, later: null,
    ...(own[0]!.facts!.cited!.place === "wildlife_area" ? { land: "park" as const } : {}),
    items: own.map((r, i) => {
      const x = item([text(clean(parts(r).what || r.facts!.title))], null, r);
      return i === own.length - 1 ? x : { ...x, book: [] };       // one source link under the last: an area's rules cite one page
    }) }));
}

/**
 * (T1985) Which of the 365 book days a closure to an age speaks on (`closedToAge`), run-length from Jan 1; a day it speaks at only
 * some moments of counts. Null: it speaks on none. Read from the stored verdicts, as the page's red warning is (`anglerOf`).
 */
export function closedToAgeYear(inp: RegsInputs): { closed: boolean; days: number }[] | null {
  if (!inp.year) return null;
  const starts = inp.year.segStarts, place = makePlace(inp), out: { closed: boolean; days: number }[] = [];
  const spoken = starts.map((_, s) => settleAt(inp, place, s, inp.day).anglerclosed.some(closedToAge));
  for (const d of BOOK_DAYS) {
    const closed = daySegments(starts, readingDay(d.month, d.day)).some((s) => spoken[s]);
    const l = out[out.length - 1];
    if (l && l.closed === closed) l.days++; else out.push({ closed, days: 1 });
  }
  return out.some((r) => r.closed) ? out : null;
}

/** (T2118) On some day of the year, is every game fish closed at some hours and not at others? Read from the stored days, as `timedOf` (a) does. */
export function closedSomeHoursInYear(inp: RegsInputs): boolean {
  const y = inp.year, M = y?.moments;
  if (!y || !M) return false;
  const shut = (s: number) => y.displayBySeg[s]?.status === "closed";
  return M.some((m, s) => m.hours !== null && shut(s) && y.segStarts.some((d, j) => d === y.segStarts[s] && M[j]!.hours !== null && !shut(j)
    && M[j]!.weekdays.some((w) => m.weekdays.includes(w))));
}
/** (T2118) such a rule, asked before a page is made: a closure with hours */
export const closesByTheHour = (r: Pick<RuleView, "export" | "facts">): boolean =>
  !!(r.export.fields.when as { hours?: unknown } | null | undefined)?.hours && !!(r.facts as { closure?: unknown } | null)?.closure;

const describeShort = (r: RuleView, inp: RegsInputs) => cap(describe(r, sp(inp)).replace(/ \(.*\)$/, ""));

/**
 * page v36 timedHtml: the day reads differently by weekday or hour (the key has moments and the day ≥ 2 segments). The
 * card is the tap's own moment; each other moment of the day is named with what the store decides there: (a) a closed
 * moment while the card's is open — its stored closures; (b) a fish whose stored answer differs between the day's open
 * moments; (c) an angler closure that speaks at some of the day's moments, not the card's. `settledAtSeg(j)` is T07's
 * settle at segment j of the same day (its display frame and ladder).
 *
 * (T810 N, S) `covered`: the members of the rows the trout table replaces (its `covers`). Such a fish is the table's,
 * which says its weekday and hours words itself (contract 2.2, 2.5), so (b) always skips it, as it skips a week-split
 * fish: no fish is spoken twice.
 */
export function timedOf(inp: RegsInputs, s: Settled, settledAtSeg: (seg: number) => Settled,
                        covered: ReadonlySet<string>): CaveatVM | null {
  const M = inp.year?.moments ?? null;
  if (!M || !inp.year || s.s < 0) return null;
  const ss = daySegments(inp.year.segStarts, tapDay(s.day, inp.calendarYear).day);
  if (ss.length < 2) return null;
  const cur = s.s, items: CaveatItemVM[] = [], R = inp.rules;
  const dispOf = (j: number) => inp.year!.displayBySeg[j] ?? null;
  const st = (j: number) => dispOf(j)?.status ?? null;
  const closing = (j: number) => { const f = dispOf(j); return f && f.status !== "tidal" ? f.closing : []; };

  // (a) a closure of some hours or some days: as the banner names them — those closing every game fish asked, else the
  // one closing the most — less any that also closes the card's own moment (it is on the card already)
  const asked = gameFish(sp(inp)).filter((S) => ((inp.statics.fish ?? []) as readonly string[]).includes(S));
  for (const j of ss) {
    if (j === cur || st(j) !== "closed" || st(cur) === "closed") continue;
    const cl = closing(j).map(([ix, fs]) => [R.get(ix), fs] as const);
    const all = cl.filter(([, fs]) => asked.every((S) => (fs as readonly string[]).includes(S)));
    const pick = (all.length ? all : [...cl].sort((a, b) => b[1].length - a[1].length).slice(0, 1)).map(([r]) => r);
    const whole = pick.filter((r) => !closing(cur).some(([ix]) => ix === r.rix));
    // (T898) a closure of every day's hours from sunset to sunrise carries its offsets, read from the stored window — only
    // a rule whose stored species are EVERY game fish, with none excepted (the water is closed to game fish those hours,
    // which is what "Daylight only" says); a closure of some fish there keeps its own words. (Replaces T473's
    // `^no fishing` test of the words, which also took "No fishing for steelhead".)
    const dl = daylightOfMoment(M[j]), game = gameFish(sp(inp));
    for (const r of whole) items.push(dl && namesEveryGameFish(r, game) ? { ...item([text(describeShort(r, inp))], momentTxt(M[j]), r), daylight: dl }
                                                       : item([text(describeShort(r, inp))], momentTxt(M[j]), r));
    if (!whole.length) items.push(item([text(WORDS.MISSING_CLOSER(momentTxt(M[j])))], null, null));
  }

  // (b) a fish whose answer differs between the day's moments (a moment the water is closed at is said once, above)
  const place = makePlace(inp);
  const rs = ss.filter((j) => j === cur || st(j) !== "closed").map((j) => [j, rowsAt(inp, place, j)] as const);
  const spp = [...new Set(rs.flatMap(([, r]) => (r ? r.spp : [])))];
  const weekly = new Set(rs.flatMap(([, r]) => (r ? r.rows.flatMap((x) => x.raw.week?.species ?? []) : [])));
  for (const S of spp) {
    if (weekly.has(S)) continue;   // its row says the weekday window (rows[].week)
    if (covered.has(S)) continue;  // (T810 N) the trout table says it
    const by = rs.map(([j, r]) => [j, r ? mainRes(r.R[S]) : null] as const);
    const words = by.map(([j, d]) => [j, answerTxt(d)] as const);
    if (new Set(words.map(([, t]) => t)).size < 2) continue;
    const grp = new Map<string, number[]>();
    words.forEach(([j, t]) => { const g = grp.get(t); if (g) g.push(j); else grp.set(t, [j]); });
    const line = [...grp].map(([t, js]) => `${t} ${daysTxt([...new Set(js.flatMap((j) => M[j]!.weekdays))])}`
      + (js.every((j) => M[j]!.hours) ? (js.every((j) => M[j]!.hours!.in) ? " " + hoursTxt(M[js[0]!]!.hours!) : " " + WORDS.OTHER_HOURS) : ""))
      .join("; ");
    const today = by.find(([j]) => j === cur)?.[1] ?? null;
    items.push(item([text(`${spName(sp(inp), S)}: ${line.replace(/ Mon–Sun/g, "")}`)],
      WORDS.TODAY_PAREN(momentTxt(M[cur])) + ": " + answerTxt(today), null, S));
  }

  // (c) an angler closure of some days: speaking at some of the day's moments, never at the card's own
  const spk = (j: number) => {
    const out = new Set<number>(), L = settledAtSeg(j).L;
    if (L) for (const o of L.values()) for (const [ix, v] of o.none) if (v.state === "speaks" && R.get(ix).kind === "anglerclosure") out.add(ix);
    return out;
  };
  const sets = ss.map((j) => [j, spk(j)] as const), every = new Set(sets.flatMap(([, x]) => [...x]));
  for (const ix of every) {
    const on = sets.filter(([, x]) => x.has(ix)).map(([j]) => j);
    if (on.length === ss.length || on.includes(cur)) continue;
    const r = R.get(ix);
    // (T800) the rule's own sentence, as the "some anglers" note says it on the days it speaks (`anglerOf`). `describe()`
    // falls back to the printed text for an angler closure and the short form cut it at the first bracket: the Skeena's
    // weekend zones read "…, July 1 - Dec 31, · Sat, Sun" with nobody named, or named no zone
    // (T1882) on a side creek both name the river: its place alone would read as the creek's own
    items.push(item([text(sideCreekLabel(r))], r.tcond || daysTxt([...new Set(on.flatMap((j) => M[j]!.weekdays))]), r));
  }
  return items.length ? { kind: "timed", hot: false, title: WORDS.TIMED_TITLE, calm: null, items, later: null } : null;
}

/**
 * The Keep tab's caveat blocks (page v36 renderCard): only on a keyed, non-tidal day that is open, in the page's order —
 * in-part, one side, some anglers, certain times. (T378, 2026-11-04) The unplaced rules are the in-part block's: a rule
 * whose part is not drawn is `not_yet_mapped` (pipeline `undrawn_part`), carried on the water; page v36's separate
 * "couldn't be placed" block read a store field nothing fills, and is gone.
 */
export function caveatsOf(inp: RegsInputs, s: Settled, settledAtSeg: (seg: number) => Settled,
                          covered: ReadonlySet<string>): readonly CaveatVM[] {
  const st = s.status?.status;
  if (!st || st === "closed" || st === "tidal") return [];
  return [inPartOf(s, inp, KEEP_FAMS), sideOf(s, KEEP_FAMS), anglerOf(s), timedOf(inp, s, settledAtSeg, covered)]
    .filter((c): c is CaveatVM => c !== null);
}

/**
 * (T898) A moment closed every day from some minutes after sunset to some before sunrise, read from its stored hours
 * window (the pipeline's ClockTime ends: `solar` + `offset_min`, never the words): `{ after, before }` in minutes; null for
 * any other moment (a clock-time end, a window of some weekdays, the hours outside the window, an end on the sun itself).
 */
export function daylightOfMoment(m: Moment | null | undefined): { after: number; before: number } | null {
  const h = m?.hours;
  if (!m || !h || !h.in || m.weekdays.length !== 7) return null;
  const { start: s, end: e } = h;
  if (s.at || e.at || s.solar !== "sunset" || e.solar !== "sunrise" || !(s.offset_min > 0) || !(e.offset_min < 0)) return null;
  return { after: s.offset_min, before: -e.offset_min };
}

/** (T2098) The minutes from the sun's own time within which a window's end still counts as at sunset or at sunrise. */
const NEAR_SUN_MIN = 60;
const bySun = (t: ClockTime, sun: "sunset" | "sunrise"): boolean => !t.at && t.solar === sun && Math.abs(t.offset_min) <= NEAR_SUN_MIN;

/**
 * (T2098) CLOSED FOR SOME HOURS OF THE DAY SHOWN: the water is closed to game fish at certain hours that day ("No fishing for any game fish",
 * noon to midnight: the Slocan, the Granby), so "Open" alone would mislead. A closure from sunset to sunrise, or near them, is not one. Read
 * from the stored moments of the day (their frame's status, weekdays and hours window), never the words. In doubt true: no rules, a moment or
 * a frame that is missing, a night told by the clock.
 */
export const closedAtDayHours = (inp: RegsInputs): boolean => dayClosures(inp)?.some(([from, to]) => !(bySun(from, "sunset") && bySun(to, "sunrise"))) ?? true;

/** the hours the day shown is closed, each from its start to its end; null: in doubt (no rules, a moment or a frame that is missing) */
function dayClosures(inp: RegsInputs): (readonly [ClockTime, ClockTime])[] | null {
  if (!inp.year) return null;
  const ss = daySegments(inp.year.segStarts, tapDay(inp.day, inp.calendarYear).day), out: (readonly [ClockTime, ClockTime])[] = [];
  if (ss.length < 2) return out;
  for (const j of ss) {
    const m = inp.year.moments?.[j], f = inp.year.displayBySeg[j];
    if (!m || !f) return null;
    if (f.status !== "closed" || !m.hours || !m.weekdays.includes(inp.weekday)) continue;
    const { start, end } = m.hours;
    out.push(m.hours.in ? [start, end] : [end, start]);   // closed outside the window: from its end to its start
  }
  return out;
}

/** (T2125, the owner's words "Open today until noon") The one closure of the day is from noon to midnight. In doubt false. */
export function closesAtNoon(inp: RegsInputs): boolean {
  const shut = dayClosures(inp);
  return !!shut?.length && shut.every(([from, to]) => from.at === "12:00" && to.at === "00:00");
}

/** (T898) A rule whose stored species are every game fish, none excepted (`species` expanded from `ALL_GAME_FISH`); false
 *  when the book has no game fish. */
export function namesEveryGameFish(r: Pick<RuleView, "species" | "speciesExcept">, game: readonly string[]): boolean {
  return game.length > 0 && !r.speciesExcept.length && game.every((S) => r.species.includes(S));
}

/**
 * (T473) The offsets of a daylight-only closure: minutes closed after sunset and before sunrise; null for any other timed
 * item. (T898) Read from the item's stored window (`daylight`, `timedOf`), no longer from its words.
 */
export function daylightOffsets(x: CaveatItemVM): { after: number; before: number } | null {
  return x.daylight ?? null;
}

/**
 * (T318, owner 2026-10-31) A TIMED ITEM AS ONE LINE under the year bar (not a boxed note): a closure of the hours around
 * sunset ("No fishing for any game fish" · "60 min after sunset–60 min before sunrise") reads "Open in daylight only. Closed from
 * 1 h after sunset to 1 h before sunrise"; any other timed item reads its words and its moment, "<what>: <when>".
 * (T898, owner 2026-11-19 pick "Times in the rule line") `at`: the day's closed hours at the water (`DaylightAt.closed`),
 * each in brackets after its part: "… 1 h after sunset (18:21) to 1 h before sunrise (7:23)"; null: the words alone.
 */
export function timedLineText(x: CaveatItemVM, at: { from: string; to: string } | null = null): string {
  const what = x.what.map((r) => (r.t === "text" ? r.s : "")).join("").trim();
  const d = daylightOffsets(x);
  if (d) return WORDS.TIMED_DAYLIGHT(WORDS.TIMED_H(d.after), WORDS.TIMED_H(d.before), at);
  return x.where ? `${what}: ${x.where}` : what;
}
