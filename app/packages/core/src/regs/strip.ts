/**
 * The Keep tab's year strip (T13): the status line, the 365-day bar, the today marker, the month initials and the legend.
 *
 * Owner rule 2026-10-21 (decisions.md, "The backend answers; the app only reads"): every answer drawn here is the PIPELINE's —
 * - open / closed on a day is the display frame's `status` (display_frame, one per book day: `inp.year.displayByDay`);
 * - the bar's per-day flags are the display frame's `strip` bits (answers 2.6), drawn as they are;
 * - nothing here ranks, merges or decides a day: `runOf` only reads how long the stored state of the selected day lasts
 *   (T810 S: the strip's old trout line, "Trout release only until Mar 31", is gone, owner 2026-11-16 "Drop it"; the
 *   trout and char table's own year bar is Python's `TroutTable.year`).
 *
 * Ports (inventory names @ 7fb6809f): page_v36 DAYS, daySegs (its length), nextOpen, runOf, waterStrip0, segBar (the
 * marker's idx/365); prototype buildKeep's "Closed from" → "Closed <span>" rewrite (round 20i), flagBar (the runs),
 * flagLegend, span. page v36 `strip`/`dayStatus` are NOT ported (the store's `rows[].year` replaces them).
 */
import { COMMON_YEAR_MONTH_LAST_DAY, MONTHS, readingDay, WEEKDAYS } from "../calendar.generated";
import { closedGate } from "./describe";
import type { DisplayFrame, RegsInputs } from "./inputs";
import type { Day, StripVM } from "./model";
import type { Settled } from "./settle";
import { rangeTxt } from "./time";
import { MONTH1, WD3, WORDS } from "./words";

/** The 365 days of the book's year (no Feb 29), as page v36 DAYS: book day i → {month, day}. */
export const BOOK_DAYS: readonly Day[] = Object.freeze(COMMON_YEAR_MONTH_LAST_DAY.flatMap((n, m) =>
  Array.from({ length: n }, (_, d) => Object.freeze({ month: m + 1, day: d + 1 }))));

const BOOK_YEAR = 365;
/** page DAYS.indexOf(md); Feb 29 reads as Feb 28 (the page's year has no Feb 29). */
export function bookIndex(d: Day): number {
  const day = d.month === 2 && d.day === 29 ? 28 : d.day;
  let i = 0;
  for (let m = 0; m < d.month - 1; m++) i += COMMON_YEAR_MONTH_LAST_DAY[m]!;
  return i + day - 1;
}

/** "Jun 15" (page fmtMd over a Day). */
/** (T1026) Is the page's day today: the same month and day AND, when `today` names its year, the same year as the day's. */
export function isTodayOf(inp: { readonly day: Day; readonly calendarYear: number }, today: Day): boolean {
  return inp.day.month === today.month && inp.day.day === today.day && (today.year === undefined || today.year === inp.calendarYear);
}

export const fmtDay = (d: Day): string => `${MONTHS[d.month - 1]} ${d.day}`;

/** (T810 N) THE DAY PHRASE, one helper: "today" when the page's day is today, else "on Jul 15". The strip's "when"
 *  line, the part-closed warning and the trout table's `{day}` slot all say the day with it (contract Q-D2). */
export const dayPhrase = (day: Day, today: Day, year: number): string => (isTodayOf({ day, calendarYear: year }, today) ? WORDS.TODAY_LC : WORDS.ON_DAY(fmtDay(day)));

/** The display frame of book day i: `inp.year.displayByDay` at the day's leap-calendar index (Feb 29 never asked). */
export function displayOnBookDay(inp: RegsInputs, i: number): DisplayFrame | null {
  const d = BOOK_DAYS[((i % BOOK_YEAR) + BOOK_YEAR) % BOOK_YEAR]!;
  return inp.year?.displayByDay[readingDay(d.month, d.day) - 1] ?? null;
}

/** page isClosedAt over a book day: the stored display frame says "closed". (settle.ts `isClosedOn` takes a leap day.) */
export const closedOnBookDay = (inp: RegsInputs, i: number): boolean => displayOnBookDay(inp, i)?.status === "closed";

/** page nextOpen: the next book day (wrapping, up to a year on) whose stored frame is not "closed"; null when none is. */
export function nextOpen(inp: RegsInputs, d: Day): Day | null {
  const i = bookIndex(d);
  for (let k = 1; k < 366; k++) { const j = (i + k) % BOOK_YEAR; if (!closedOnBookDay(inp, j)) return BOOK_DAYS[j]!; }
  return null;
}

/** How long the state of a day lasts in a run-length strip, and what comes after it (page runOf, verbatim). */
export interface StateRun { readonly now: string; readonly all: boolean; readonly from?: Day; readonly until?: Day; readonly next?: Day; readonly then?: string }

/** page runOf over a run-length strip of the 365 book days (`[[state, days]]`, the stored `rows[].year` shape). */
export function runOf(segs: readonly (readonly [string, number])[], d: Day): StateRun {
  const days = segs.flatMap(([st, n]) => Array.from({ length: n }, () => st));
  const i = bookIndex(d), now = days[i]!;
  let a = i, b = i, g = 0;
  while (days[(a + 364) % BOOK_YEAR] === now && g++ < BOOK_YEAR) a = (a + 364) % BOOK_YEAR;
  g = 0;
  while (days[(b + 1) % BOOK_YEAR] === now && g++ < BOOK_YEAR) b = (b + 1) % BOOK_YEAR;
  if (g >= BOOK_YEAR) return { now, all: true };
  return { now, all: false, from: BOOK_DAYS[a], until: BOOK_DAYS[b], next: BOOK_DAYS[(b + 1) % BOOK_YEAR], then: days[(b + 1) % BOOK_YEAR] };
}

/** The per-day closed/open runs of the water (page waterSegs): "closed" where the stored frame says so, else "keep". */
export function waterSegs(inp: RegsInputs): [string, number][] {
  const out: [string, number][] = [];
  for (let i = 0; i < BOOK_YEAR; i++) {
    const s = closedOnBookDay(inp, i) ? "closed" : "keep", l = out[out.length - 1];
    if (l && l[0] === s) l[1]++; else out.push([s, 1]);
  }
  return out;
}

/** prototype span over book indices: "Jun 1–30", "Jul 4–Nov 15", "Jun 1". */
export function spanWords(a: number, b: number): string {
  const A = BOOK_DAYS[a]!, B = BOOK_DAYS[b]!;
  return a === b ? fmtDay(A) : A.month === B.month ? `${fmtDay(A)}–${B.day}` : `${fmtDay(A)}–${fmtDay(B)}`;
}

/** page daySegs(w, md).length: how many segments share the start on or before the day (one unless the key has moments). */
export function daySegCount(starts: readonly number[], d: Day): number {
  const day = readingDay(d.month, d.day);
  let i = 0;
  for (let j = 0; j < starts.length; j++) if (starts[j]! <= day) i = j;
  return i - starts.indexOf(starts[i]!) + 1;
}

/** prototype flagBar's runs: the stored strip bits of each book day, run-length (a day with no frame or a tidal frame: null). */
export function stripRuns(inp: RegsInputs): { bits: number | null; days: number }[] {
  const out: { bits: number | null; days: number }[] = [];
  for (let i = 0; i < BOOK_YEAR; i++) {
    const f = displayOnBookDay(inp, i), bits = f && f.status !== "tidal" ? f.strip : null, l = out[out.length - 1];
    if (l && l.bits === bits) l.days++; else out.push({ bits, days: 1 });
  }
  return out;
}

/** prototype flagLegend: bit 1 for a closed run, else bit 0 and each of 2/4/8/16 a run carries; ascending; the data's labels. */
export function legendOf(inp: RegsInputs, runs: readonly { bits: number | null }[]): StripVM["legend"] {
  const bits = new Set<number>();
  for (const { bits: f } of runs) {
    const v = f ?? 0;
    if (v & 1) bits.add(1); else { bits.add(0); for (const b of [2, 4, 8, 16]) if (v & b) bits.add(b); }
  }
  return [...bits].sort((a, b) => a - b).map((bit) => ({
    bit, mark: bit === 0 ? "✓" as const : bit === 1 ? "✕" as const : null,
    label: inp.statics.strip.find((x) => x.bit === bit)?.label ?? "",
  }));
}

/** (T531) A legend entry as drawn: its mark and its label, the label's first letter capital ("✓ Open", "Fly fishing only"). */
export function legendText(l: StripVM["legend"][number]): string {
  return (l.mark ? `${l.mark} ` : "") + l.label.charAt(0).toUpperCase() + l.label.slice(1);
}

/** how many days before a closure the strip says it ("Closed from Jan 1") */
export const SOON_WINDOW = 21;

/** The closure that starts within SOON_WINDOW days of book day `i`, in words (null: none), its whole span: its closed days in a
 *  row, (T1658) on into January when they reach Dec 31 ("Closed Nov 1–Apr 30", never "–Dec 31" on a water that stays closed after
 *  New Year); "Closed from Jan 1" for one that starts after New Year. `closed`: is the water closed on a book day (asked past 365: the year wraps). */
export function soonWords(i: number, closed: (i: number) => boolean): string | null {
  for (let k = 1; k <= SOON_WINDOW; k++) {
    if (!closed(i + k)) continue;
    if (i + k >= BOOK_YEAR) return WORDS.CLOSED_FROM(fmtDay(BOOK_DAYS[(i + k) % BOOK_YEAR]!));
    return closedSpan(i + k, closed);
  }
  return null;
}

/** "Closed May 1–Jun 30": the closed days in a row from book day `from` on */
function closedSpan(from: number, closed: (i: number) => boolean): string {
  let n = 1;
  while (n < BOOK_YEAR && closed(from + n)) n++;
  return WORDS.CLOSED_SPAN(spanWords(from % BOOK_YEAR, (from + n - 1) % BOOK_YEAR));
}

/** (T2144) The next closure when it is further off than `soonWords` says: its whole span, said quietly all year ("Closed May 1–Jun 30").
 *  Null: none in the year, or `soonWords` says it, or book day `i` is closed itself. */
export function laterWords(i: number, closed: (i: number) => boolean): string | null {
  for (let k = 0; k < BOOK_YEAR; k++) if (closed(i + k)) return k > SOON_WINDOW ? closedSpan(i + k, closed) : null;
  return null;
}

/**
 * The year strip of the selected day `inp.day` (`today` only picks "today" over "on <day>"). Null where page v36 draws
 * none: tidal water (T14's banner) or no display frame (outside B.C.).
 */
export function stripOf(inp: RegsInputs, settled: Settled, today: Day): StripVM | null {
  const frame = settled.status;
  if (!frame || frame.status === "tidal" || inp.key?.tidal) return null;
  const day = inp.day, i = bookIndex(day);
  const openNow = frame.status !== "closed";
  const partShut = openNow && settled.inpart.some((x) => x.now && x.rule.export.family === "retention" && closedGate(x.rule));
  const runs = stripRuns(inp);

  const line: { kind: "status" | "when" | "soon" | "soonOpen" | "later"; text: string }[] = [
    { kind: "status", text: !openNow ? WORDS.STRIP_CLOSED : partShut ? WORDS.STRIP_OPEN_EXCEPT : WORDS.STRIP_OPEN },
    { kind: "when", text: dayPhrase(day, today, inp.calendarYear)
      + (inp.year?.moments && daySegCount(inp.year.segStarts, day) > 1 ? WORDS.WEEKDAY_TAG(WD3[WEEKDAYS.indexOf(inp.weekday)]!) : "") },
  ];
  if (!openNow) {
    const n = nextOpen(inp, day);
    if (n) line.push({ kind: "soonOpen", text: WORDS.OPENS(fmtDay(n)) });
  } else {
    const soon = soonWords(i, (j) => closedOnBookDay(inp, j));
    if (soon !== null) line.push({ kind: "soon", text: soon });
    const later = laterWords(i, (j) => closedOnBookDay(inp, j));
    if (later !== null) line.push({ kind: "later", text: later });
  }
  return {
    status: openNow ? "open" : "closed", line, runs, todayAt: i / BOOK_YEAR, months: MONTH1, legend: legendOf(inp, runs),
  };
}

const mdOf = (i: number): number => BOOK_DAYS[i]!.month * 100 + BOOK_DAYS[i]!.day;
/** (T2125) What a year bar's picture shows, for a screen reader: "Closed Jun 1–30, Nov 1–Dec 31". The runs are the bar's own, from January 1, over
 *  the book's 365 days. null: no closed day, or the whole year is closed (the answer beside the bar says it). */
export function yearClosed(runs: readonly { readonly days: number; readonly closed: boolean }[]): string | null {
  const wins: [number, number][] = [];
  let at = 0;
  for (const r of runs) {
    const last = wins.at(-1);
    if (r.closed && last && last[1] === at - 1) last[1] = at + r.days - 1;
    else if (r.closed && r.days > 0) wins.push([at, at + r.days - 1]);
    at += r.days;
  }
  if (at !== BOOK_YEAR || !wins.length || wins[0]![1] - wins[0]![0] === BOOK_YEAR - 1) return null;   // another length is no year of the book: no date is guessed
  return `Closed ${wins.map(([a, b]) => rangeTxt(mdOf(a), mdOf(b))).join(", ")}`;
}
