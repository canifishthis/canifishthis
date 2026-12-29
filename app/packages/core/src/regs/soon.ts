/**
 * (T2143, owner 2026-12-29, "Rules that start soon: where should the app say them?": "B: one list at the top") THE RULES
 * THAT START SOON: one list at the top of the Keep tab, on an open day, of the dated rules that begin within `STARTS_SOON_DAYS`:
 * a closure for part of the day, a boat rule, a hook size, a bait ban (and the gear of a part no map draws) and a size
 * limit of a fish you may keep today. Each stood on the page only from the day it began.
 *
 * "The backend answers; the app only reads": a rule is listed when the PIPELINE's frames of its first day hold it and
 * today's do not (the gear frame's lists, the display frame's `closing`, the ladder's `speaks`), and only where that day
 * is open. This file selects by the rule's own stored dates and words them; a whole-day opening or closing is the year bar's.
 */
import { readingDay } from "../calendar.generated";
import { mainRes, rowsAt } from "./card";
import { describe } from "./describe";
import type { GearValue, RegsInputs, RuleView } from "./inputs";
import { text } from "./line";
import type { CaveatItemVM, CaveatVM, Day } from "./model";
import { cap, clean } from "./names";
import type { RegsPlace } from "./place";
import { settleAt, type Settled } from "./settle";
import { bookIndex, BOOK_DAYS } from "./strip";
import { daySegments } from "./tap";
import { rangeTxt, type Md } from "./time";
import { ruleBook } from "./book";
import { BOAT_WHILE } from "./boats";
import { WORDS } from "./words";

/** How many days ahead a rule is said (the owner's card: "rules that start within 30 days"). */
export const STARTS_SOON_DAYS = 30;

/** The segments that begin within `STARTS_SOON_DAYS` after `day`, by first day (what the loader reads the gear frames of). */
export function soonStarts(starts: readonly number[], day: Day): readonly { readonly day: Day; readonly segs: readonly number[] }[] {
  const at = bookIndex(day), out: { day: Day; segs: readonly number[] }[] = [];
  for (let k = 1; k <= STARTS_SOON_DAYS; k++) {
    const d = BOOK_DAYS[(at + k) % BOOK_DAYS.length]!, read = readingDay(d.month, d.day);
    if (starts.includes(read)) out.push({ day: d, segs: daySegments(starts, read) });
  }
  return out;
}

type Kind = "hours" | "boat" | "hook" | "bait" | "part" | "size";

/** Which of the list's kinds a rule is, by its stored type and fields; null: none of them. */
function kindOf(r: RuleView): Kind | null {
  const e = r.export, f = r.f as { when?: { hours?: unknown }; aspect?: unknown };
  if (r.missing) return null;
  if (r.kind === "gate") return f.when?.hours && !e.not_yet_mapped ? "hours" : null;
  if (e.type === "vessel_rule") return "boat";
  if (e.family === "gear_and_method") {
    if (e.not_yet_mapped) return "part";
    const gear = (e.fields.gear ?? []) as readonly { slot?: string; when?: { angler?: string } }[];
    if (gear.some((c) => c.when?.angler !== undefined && BOAT_WHILE.includes(c.when.angler))) return "boat";
    if (gear.some((c) => c.slot === "hook_gap_mm")) return "hook";
    return e.type === "bait_restriction" ? "bait" : null;
  }
  // never a pool's size ("2 per day, all species combined (none under 25 cm)", Bella Coola April 1): a pool stands with the same
  // row's limits per fish (only 1 of them cutthroat or rainbow, none over 50 cm), and alone it would allow too much
  return r.kind === "size" || r.kind === "sizecap" ? "size" : null;
}

const answer = (g: GearValue | null | undefined) => (g && !("tidal" in g) ? g : null);

/** The gear rules a gear frame holds on its day: what decides, the vessel rules, an undrawn part's, and a boat angler's. */
function gearHeld(g: GearValue | null | undefined): ReadonlySet<number> {
  const a = answer(g);
  return new Set(a ? [...a.decides, ...a.vessel.active, ...a.vessel.timed, ...a.timed, ...a.in_part, ...a.circumstantial.map((c) => c.clause[0])] : []);
}

/** The rule in the list's words: "No fishing for any game fish 21:00–05:00", "No angling from a boat", "Kokanee — 5 per day (none over 35 cm)". */
function saysOf(r: RuleView, kind: Kind, inp: RegsInputs): string {
  if (kind === "hours") return `${cap(describe({ ...r, wins: [], tcond: "" }, inp.statics.exportSpecies))} ${r.tcond}`;
  const p = r.export.parts ?? {}, what = clean(p.what ?? r.export.label);
  if (kind === "boat") return what.replace(/\((from [^)]*)\)/, "$1");
  if (kind !== "size" || !p.size) return what;
  return what + (/^(?:over|under) /.test(p.size) ? ` ${p.size}` : ` (${p.size})`) + (p.conditions ? WORDS.COND_SEP + p.conditions : "");
}

/** The list on the settled day; null: nothing starts soon, or the day is not open. */
export function soonOf(inp: RegsInputs, s: Settled, place: RegsPlace): CaveatVM | null {
  const year = inp.year, st = s.status?.status;
  if (!year || !st || st === "closed" || st === "tidal") return null;
  const md = (d: Day): Md => d.month * 100 + d.day, now = md(s.day);
  const holds = (r: RuleView) => r.wins.some(([a, b]) => (a <= b ? a <= now && now <= b : now >= a || now <= b));
  const today = gearHeld(inp.frames?.gear), bans = answer(inp.frames?.gear)?.bait_ban ?? false;
  const kept = rowsAt(inp, place, s.s)?.R ?? {};
  const items: CaveatItemVM[] = [], said = new Set<number>();
  for (const { day, segs } of soonStarts(year.segStarts, s.day)) {
    const open = segs.filter((j) => { const f = year.displayBySeg[j]; return !!f && f.status !== "closed" && f.status !== "tidal"; });
    if (!open.length) continue;
    const gear = new Set(open.flatMap((j) => [...gearHeld(inp.gearSoon?.get(j))]));
    const shut = new Set(segs.flatMap((j) => { const f = year.displayBySeg[j]; return f?.status === "closed" ? f.closing.map(([ix]) => ix) : []; }));
    const speaks = new Map(open.flatMap((j) => settleAt(inp, place, j, day).speaks.map((r) => [r.rix, r] as const)));
    for (const ix of new Set([...shut, ...gear, ...speaks.keys()])) {
      const r = inp.rules.get(ix), win = r.wins.find(([a]) => a === md(day)), kind = win && !said.has(ix) && !holds(r) ? kindOf(r) : null;
      if (!win || !kind) continue;
      if (kind === "hours" ? !shut.has(ix) : kind === "size" ? !speaks.has(ix) || !r.species.some((S) => { const a = mainRes(kept[S]); return a?.status === "keep"; })
        : !gear.has(ix) || today.has(ix) || (kind === "bait" && bans)) continue;
      said.add(ix);
      items.push({ what: [text(WORDS.SOON_FROM(rangeTxt(...win), saysOf(r, kind, inp)))], where: kind === "part" && r.part ? WORDS.WHERE(cap(r.part)) : null,
                   rule: r.key, fish: null, book: ruleBook(r) });
    }
  }
  return items.length ? { kind: "soon", hot: false, title: WORDS.SOON_TITLE, calm: null, items, later: null } : null;
}
