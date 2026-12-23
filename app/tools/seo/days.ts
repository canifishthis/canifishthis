/**
 * (T1739, Dawson 2026-12-23: "maybe all the date switches should be built in logic to the pages?") A WATER PAGE KNOWS ITS LATER DAYS.
 * The page is drawn on the day the site is built and read for months. So it carries, beside that day's pane, what is different on every
 * later date its answers change, and a few lines that pick the reader's day before the app has loaded:
 *
 *   dates      the days B.C.'s rules or DFO's salmon dates may turn (`turnsOf`): read from the release's own dates, never guessed
 *   versions   the pane drawn for each such day (pane.tsx), kept only where it says something else, as the few places that differ (`editsOf`)
 *   the day    "Today, Jan 3", the mark on the year bars: set by the script; the sunrise and sunset hide, they are another day's
 *   the end    the first day the page cannot speak for: the book's end, `COVER_DAYS`, or a stretch that reads by weekday or hour. From
 *              then on, and whenever anything is not as the build left it, the answers hide and the page says it is checking.
 *
 * Without scripts the page says "As of Dec 22", which stays true. In-season notices are not here: the app brings them.
 */
import { fmtDay, nextSalmonDate, SOON_DAYS, SOON_WINDOW } from "@app/core";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { liveParts, nextRulesDate } from "@app/data/regs";
import { loadRegsStore } from "@app/ui";
import { gz } from "./budget";
import { buildDayOf } from "./model";
import { MARK } from "./daysScript";
import { parse } from "./layouts";

const DAY_MS = 86_400_000;
/** how far ahead a page speaks for itself: a book of two years would otherwise put a year of changes in every page */
export const COVER_DAYS = 120;
export const isoOf = (d: Date): string => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);
export const dateOf = (iso: string): Date => { const [y, m, d] = iso.split("-").map(Number) as [number, number, number]; return new Date(y, m - 1, d); };
const plus = (iso: string, n: number): string => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

export interface Turns { /** the later days the answers may change on, in order */ readonly dates: readonly string[]; /** the first day the page cannot speak for */ readonly end: string }

/** The page says a change this many days before it ("Closed from Jan 1", core): the day it begins to is a turn too. */
export const AHEAD = Math.max(SOON_WINDOW, SOON_DAYS);

/** Counted as the page counts, in days of a common year: February 29 is not one. */
const ahead = (d: string): string => {
  const x = plus(d, -AHEAD), leap = `${d.slice(0, 4)}-02-29`;
  return new Date(Date.parse(leap)).getUTCDate() === 29 && x <= leap && leap < d ? plus(x, -1) : x;
};

/** The turns from the day after `from`. `next` gives the first later date something may read differently; null: never. */
export async function turnsFrom(from: string, validUntil: string | null, next: (day: string) => Promise<string | null>): Promise<Turns> {
  const cap = plus(from, COVER_DAYS), last = validUntil ? plus(validUntil, 1) : cap;
  let end = last < cap ? last : cap;
  const dates = new Set<string>();
  let was = from;
  for (let d = await next(from); d && d < plus(end, AHEAD); was = d, d = await next(d)) {
    // a day by day stretch (rules by weekday, or by the hour): the page stops at its first day
    if (d < end && d === plus(was, 1) && await next(d) === plus(d, 1)) end = d;
    for (const x of [ahead(d), d]) if (x > from) dates.add(x);
  }
  return { dates: [...dates].filter((d) => d < end).sort(), end };
}

/** The water's turns after `from`: every live part's rules and salmon dates. */
export async function turnsOf(loader: ReleaseLoader, item: ItemId, from: string): Promise<Turns> {
  const store = await loadRegsStore(loader), ord = await store.itemOrd(item);
  if (ord === null) throw new Error(`seo: ${item} is not in the release`);
  const [parts, nav, salmon] = await Promise.all([store.parts(ord), store.navRows(ord), loader.salmon()]);
  const live = liveParts(parts), sids = live.map((p) => nav.sections.filter((x) => x.partIx === p.partIx).map((x) => x.sid));
  return turnsFrom(from, loader.manifest.regulations.valid_until, async (day) => {
    const at = dateOf(day), rules = await Promise.all(live.map((p) => nextRulesDate(store, p.akey!, buildDayOf(at))));
    const fish = salmon ? sids.map((s) => nextSalmonDate(salmon, { sids: s, item }, at)) : [];
    return [...rules, ...fish].filter((x): x is string => x !== null).sort()[0] ?? null;
  });
}

/** "Dec 22", as the app writes a day */
export const shortDay = (iso: string): string => fmtDay({ month: Number(iso.slice(5, 7)), day: Number(iso.slice(8)) });
/** where the day's mark stands on a year bar (ui-native YearStrip `Tick`), percent */
const markAt = (iso: string): number => {
  const i = (Date.UTC(2027, Number(iso.slice(5, 7)) - 1, Number(iso.slice(8))) - Date.UTC(2027, 0, 1)) / DAY_MS;
  return (i / 365) * 100;
};
/** The pane's own words for its day: "As of Dec 22", never "Today" (the script says Today). The phone's one line, and a desktop's two. */
export const asOf = (pane: string, day: string): string => {
  const d = shortDay(day);
  return pane.replaceAll(`>Today, ${d}<`, `>As of ${d}<`).replaceAll(`"Today ${d}, `, `"As of ${d}, `)
    .replace(new RegExp(`>Today<((?:(?!>Today<)[\\s\\S]){0,1200}?>${d}<)`, "g"), ">As of<$1");
};

/**
 * `pane`, drawn on `day`, as if drawn on `base`'s day: only what the script sets or hides by itself is changed (the date, the mark on the
 * year bars, the sun's times), so what still differs from `base` is what the answers changed.
 */
export function asOn(pane: string, day: string, base: string, baseDay: string): string {
  const [d, b] = [shortDay(day), shortDay(baseDay)];
  const dated = pane.replaceAll(`>Today, ${d}<`, `>Today, ${b}<`).replaceAll(`"Today ${d}, `, `"Today ${b}, `)
    .replace(new RegExp(`(>Today<(?:(?!>Today<)[\\s\\S]){0,1200}?>)${d}<`, "g"), `$1${b}<`)
    .replaceAll(`${MARK}${markAt(day)}%`, `${MARK}${markAt(baseDay)}%`);
  const [sun, was] = [SUN.exec(dated), SUN.exec(base)];
  if (!sun || !was) return dated;
  return dated.split(sun[0]).map((x, i) => (i ? x.replace(`>${sun[1]}<`, `>${was[1]}<`).replace(`>${sun[2]}<`, `>${was[2]}<`) : x)).join(was[0]);
}
const SUN = /"Sunrise (\d{1,2}:\d\d), sunset (\d{1,2}:\d\d) PT"/;

/** One place that differs: the way to a parent (child numbers from the pane's box), the child it starts at, how many go, the markup that comes there. */
export type Edit = readonly [parent: readonly number[], at: number, out: number, html: string];
interface Bit { readonly t: "el" | "tx"; readonly text?: string; readonly tag?: string; readonly attrs?: ReadonlyMap<string, readonly (readonly [string, string | null])[]>; readonly children?: readonly Bit[] }
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const open = (n: Bit): string => `<${n.tag}${[...n.attrs!.values()][0]!.map(([k, v]) => (v === null ? ` ${k}` : ` ${k}="${v}"`)).join("")}>`;
const write = (n: Bit): string => (n.t === "tx" ? n.text! : VOID.test(n.tag!) ? open(n) : `${open(n)}${n.children!.map(write).join("")}</${n.tag}>`);

/** What turns `a` into `b`: each child list's own changes (longest common subsequence by opening tag or text), so a block that stays is not sent again. */
export function editsOf(a: string, b: string): Edit[] {
  const out: Edit[] = [];
  const inside = (x: readonly Bit[], y: readonly Bit[], path: number[]): void => {
    const key = (n: Bit) => (n.t === "tx" ? n.text! : open(n)), kx = x.map(key), ky = y.map(key);
    const len = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
      len[i]![j] = kx[i] === ky[j] ? len[i + 1]![j + 1]! + 1 : Math.max(len[i + 1]![j]!, len[i]![j + 1]!);
    let i = 0, j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && kx[i] === ky[j]) { if (x[i]!.t === "el") inside(x[i]!.children!, y[j]!.children!, [...path, i]); i++; j++; continue; }
      const [i0, j0] = [i, j];
      while ((i < x.length || j < y.length) && !(i < x.length && j < y.length && kx[i] === ky[j]))
        if (j >= y.length || (i < x.length && len[i + 1]![j]! >= len[i]![j + 1]!)) i++; else j++;
      out.push([path, i0, i - i0, y.slice(j0, j).map(write).join("")]);
    }
  };
  inside(parse(a, "phone") as readonly Bit[], parse(b, "phone") as readonly Bit[], []);
  return out;
}
const elements = (html: string): number => html.match(/<[a-zA-Z]/g)?.length ?? 0;

export interface Version { readonly from: string; readonly edits: readonly Edit[] }
/** (budget.ts) the most a page's later versions may weigh, gzip: past it the last ones are left out, and the page speaks for fewer days */
export const LATER_GZIP = 10 * 1024;

/** The page's data block: its day, the first day it cannot speak for, its count of elements, the later versions. Data, never run. */
export function daysBlock(pane: string, day: string, end: string, versions: readonly Version[]): string {
  const json = JSON.stringify({ day, end, n: elements(pane), later: versions.map((v) => [v.from, v.edits]) });
  const block = `<script type="application/json" id="days">${json.replaceAll("</", "<\\/").replaceAll("<!--", "\\u003c!--")}</script>`;
  return versions.length && gz(block) > LATER_GZIP ? daysBlock(pane, day, versions.at(-1)!.from, versions.slice(0, -1)) : block;
}
