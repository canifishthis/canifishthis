/**
 * (T200) ALERTS WHEN A LAKE IS STOCKED (owner 2026-12-23: "notifiy me as soon as x lake is stocked"; his pick "A: Switch in Stocked
 * fish"). The phone keeps the list of lakes, compares the stocking feed with what it already knew, and makes the notice itself.
 *
 * A VISIT is a lake, a day, a kind and a life stage: several trucks of one day are one visit, and a corrected number is still the
 * same visit. An alert tells a visit once, when all of this is so:
 *   - the feed first had it on the day the alert was turned on, or later, and it was not on the page then (`newStockAlert`);
 *   - it is not a known visit whose day or stage was corrected: the same kind and number up to `MOVED_DAYS` away, the old one gone;
 *   - it is not older than `TELL_DAYS` (a record posted late is on the Facts page only).
 */
import { bcFields } from "./day";
import { dayNumber } from "./lakeFacts";
import { closedLine, readClosedYear, STOCK_CLOSED_WORDS, type ClosedSpan } from "./stockClosed";
import { STOCK_MONTHS, stockLines, STOCKING_WORDS, stockDate, type StockingFeed, type StockRow } from "./stocking";

const TELL_DAYS = 30;
const MOVED_DAYS = 3;
/** how long a visit is remembered: longer than one can still be told, with its day moved */
const KNOWN_DAYS = 60;

/** a visit the phone knows: day, kind, stage, how many fish */
export type StockVisit = readonly [date: string, species: string, stage: string, qty: number];

export interface StockAlert {
  readonly item: string;
  readonly name: string;
  readonly on: boolean;
  /** the B.C. day it was turned on */
  readonly since: string;
  readonly known: readonly StockVisit[];
  /** the day of the last stocking it told */
  readonly last: string | null;
  /** the last check did not find the lake in the feed */
  readonly missing: boolean;
  /** the days of the year the lake is closed, as the release last said (a check in the background has no release); null: not known */
  readonly closed: readonly ClosedSpan[] | null;
}

/** what one alert has to tell: the rows of its new visits, newest first */
export interface StockNews { readonly item: string; readonly name: string; readonly called: string | null; readonly rows: readonly StockRow[];
  /** that the lake is closed on the day it is told, in words; null: open to all, or `unsure` */
  readonly closed: string | null; readonly unsure: boolean }

const bcDay = (ms: number): string => {
  const f = bcFields(ms);
  return `${f.year}-${String(f.month).padStart(2, "0")}-${String(f.day).padStart(2, "0")}`;
};
const nth = (day: string) => dayNumber(stockDate(day));
const same = (a: StockVisit, b: StockVisit) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const moved = (a: StockVisit, b: StockVisit) => a[1] === b[1] && a[3] === b[3] && Math.abs(nth(a[0]) - nth(b[0])) <= MOVED_DAYS;

/** a lake's visits of the last `KNOWN_DAYS`, each with its rows; a day to come is no stocking yet */
function visitsOf(feed: StockingFeed, item: string, today: number): { visit: StockVisit; rows: readonly StockRow[] }[] {
  const by = new Map<string, StockRow[]>();
  for (const r of Object.hasOwn(feed.lakes, item) ? feed.lakes[item]!.rows : []) {
    const ago = today - nth(r[0]), k = `${r[0]}|${r[1]}|${r[2]}`;
    if (ago >= 0 && ago <= KNOWN_DAYS) by.set(k, [...(by.get(k) ?? []), r]);
  }
  return [...by.values()].map((rows) => ({ rows, visit: [rows[0]![0], rows[0]![1], rows[0]![2], rows.reduce((n, r) => n + r[3], 0)] }));
}

/** An alert turned on at `ms`: what the page shows now is known and is not told. `before`: the same lake's alert, on again. */
export function newStockAlert(lake: { readonly item: string; readonly name: string; readonly closed?: readonly ClosedSpan[] | null }, feed: StockingFeed | null, ms: number,
                              before: StockAlert | null = null): StockAlert {
  const since = bcDay(ms), shown = feed ? visitsOf(feed, lake.item, nth(since)).map((v) => v.visit) : [];
  return { item: lake.item, name: lake.name, on: true, since, last: before?.last ?? null, missing: false, closed: (lake.closed !== undefined ? lake.closed : before?.closed) ?? null,
           known: [...shown, ...(before?.known ?? []).filter((k) => !shown.some((v) => same(v, k)))] };
}

/** The alerts that are on against the feed at `ms`: each as it stands after it, and what there is to tell. */
export function checkStockAlerts(alerts: readonly StockAlert[], feed: StockingFeed, ms: number): { alerts: readonly StockAlert[]; news: readonly StockNews[] } {
  const today = nth(bcDay(ms)), news: StockNews[] = [];
  const next = alerts.map((a): StockAlert => {
    if (!a.on) return a;
    if (!Object.hasOwn(feed.lakes, a.item)) return { ...a, missing: true };
    const now = visitsOf(feed, a.item, today);
    const gone = a.known.filter((k) => !now.some((v) => same(v.visit, k)));
    const left = [...gone];                                   // a visit gone from the feed stands for one moved visit, not for two
    const fresh = now.filter(({ visit }) => {
      if (a.known.some((k) => same(k, visit))) return false;
      const i = left.findIndex((k) => moved(k, visit));
      if (i >= 0) left.splice(i, 1);
      return i < 0;
    });
    const rows = fresh.filter(({ visit, rows: r }) => today - nth(visit[0]) <= TELL_DAYS && r.every((x) => x[5] >= a.since)).flatMap((v) => v.rows);
    if (rows.length) news.push({ item: a.item, name: a.name, called: feed.lakes[a.item]!.called ?? null, rows,
                              closed: a.closed && closedLine(a.closed, bcFields(ms)), unsure: a.closed === null });
    return { ...a, missing: false, last: rows[0]?.[0] ?? a.last,
             known: [...now.map((v) => v.visit), ...left.filter((k) => today - nth(k[0]) <= KNOWN_DAYS)] };
  });
  return { alerts: next, news };
}

/** (PROPOSAL, T200: every word waits for the owner's yes) */
export const STOCK_ALERT_WORDS = {
  label: "Alert me when this lake is stocked",
  hint: "The soonest is the next morning. Some records are posted days later.",
  section: "Stocked lake alerts",
  how: "GoFishBC posts a stocking after it happens. The soonest alert is the next morning. Some records are posted days later.",
  told: (day: string) => `Last alert: stocked on ${day}`,
  notTold: "No alert yet",
  missing: "The app has no stocking records for this lake now, so this alert cannot be checked.",
  switchAloud: (name: string) => `Alert when ${name} is stocked`,
  removeAloud: (name: string) => `Delete the stocked lake alert: ${name}`,
  channel: { name: "Stocked lakes", description: "When a lake that you follow is stocked" },
  notice: {
    title: (name: string) => `${name} was stocked`,
    likelyTitle: (name: string) => `${name} was most likely stocked`,
    titleMany: (n: number) => `${n} of your lakes were stocked`,
    day: (day: string, fish: string) => `${day}: ${fish}.`,
    lake: (name: string, day: string, closed: string | null) => `${name}, ${day}.${closed ? ` ${closed}.` : ""}`,
    likelyLake: (name: string, day: string, closed: string | null) => `${name} (not confirmed), ${day}.${closed ? ` ${closed}.` : ""}`,
  },
} as const;

/** "Jun 12": never older than `TELL_DAYS`, so no year */
const shortDay = (d: string) => `${STOCK_MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;

/** One notice for everything one check found: a lake with its fish, or the lakes by name. A lake that is closed now says so. */
export function stockNotice(news: readonly StockNews[]): { title: string; body: string } {
  const W = STOCK_ALERT_WORDS.notice, one = news[0]!, check = news.some((n) => n.unsure) ? [news.length > 1 ? STOCK_CLOSED_WORDS.checkMany : STOCK_CLOSED_WORDS.check] : [];
  if (news.length > 1)
    return { title: W.titleMany(news.length), body: [...news.map((n) => (n.called ? W.likelyLake : W.lake)(n.name, shortDay(n.rows[0]![0]), n.closed)), ...check].join(" ") };
  const days = [...new Set(one.rows.map((r) => r[0]))];
  return {
    title: (one.called ? W.likelyTitle : W.title)(one.name),
    // the closure first: a phone may cut a long notice
    body: [...(one.closed ? [`${one.closed}.`] : []), ...days.map((d) => W.day(shortDay(d), stockLines(one.rows.filter((r) => r[0] === d)).map((l) => l.short).join("; "))),
           ...(one.called ? [STOCKING_WORDS.likely(one.called)] : []), ...check].join(" "),
  };
}

/** Under a lake in More → Notifications: when it last told, or that it can't be checked. */
export const stockAlertLine = (a: StockAlert): string =>
  (a.on && a.missing ? STOCK_ALERT_WORDS.missing : a.last ? STOCK_ALERT_WORDS.told(shortDayYear(a.last)) : STOCK_ALERT_WORDS.notTold);
const shortDayYear = (d: string) => `${shortDay(d)}, ${d.slice(0, 4)}`;

const isVisit = (v: unknown): v is StockVisit =>
  Array.isArray(v) && v.length === 4 && v.slice(0, 3).every((x) => typeof x === "string") && typeof v[3] === "number";
/** A kept alert as this app reads it; null: not one. */
export function readStockAlert(x: unknown): StockAlert | null {
  const a = x as Partial<StockAlert> | null;
  if (!a || typeof a.item !== "string" || typeof a.name !== "string" || typeof a.since !== "string") return null;
  return { item: a.item, name: a.name, on: a.on === true, since: a.since, known: Array.isArray(a.known) ? a.known.filter(isVisit) : [],
           last: typeof a.last === "string" ? a.last : null, missing: a.missing === true, closed: readClosedYear(a.closed) };
}
