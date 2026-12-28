// (T200) THE STOCKING JOB: once a day the worker reads GoFishBC's list of stockings and writes `feeds/stocking/index.json`
// (core stocking.ts reads it: the calendar on the Facts tab, the Stocked colour of the map, the alerts).
//
// OFF UNLESS `STOCKING_LIVE` IS "on" (wrangler vars). Off, it asks GoFishBC for nothing and writes nothing. The OWNER turns it on.
//
// It binds a row to a water by GoFishBC's lake number, through the reviewed list (`private/feeds/stocking/lakes.json`, from
// pipeline/stocking/matches.py), and only while the list still gives that number the reviewed code, name AND town. A lake it
// cannot be sure of shows nothing, and the owner is told; it never guesses.
//
// `private/feeds/stocking/state.json` keeps every row as read, with the B.C. day the worker first saw it. GoFishBC gives no posting
// day, so that day is what an alert goes by. Binding is done again on every run: a lake added to the list shows at once.
import { bcFields } from "../../../packages/core/src/day";
import { FEED_FORMATS, FEED_MIN_APP } from "../../../packages/core/src/feedFormats.generated";
import { STOCK_SPECIES, STOCK_STAGES, stockingFeedRefusal, type StockRow } from "../../../packages/core/src/stocking";
import type { FeedEvent } from "./events";
import { readStored, type Fetch, type Store } from "./io";
import { weekOf } from "./synopsis";

export const RELEASES_URL = "https://www.gofishbc.com/wp-json/ffsbc-stocking/v1/releases";
export const LAKES_KEY = "private/feeds/stocking/lakes.json";
export const STATE_KEY = "private/feeds/stocking/state.json";
export const STOCKING_STATUS_KEY = "private/feeds/stocking/status.json";
export const INDEX_KEY = "feeds/stocking/index.json";
const STATE_FORMAT = FEED_FORMATS.stockingState;

/** the first year the app shows */
export const FIRST_YEAR = 2020;
/** GoFishBC took out more stockings than this at once: more likely a broken list than a correction */
export const MAX_GONE = 10;
/** more new stockings than this for each week since the last good read: more likely a broken list. The most in 7 days since 2020 is 118 */
export const MAX_NEW_A_WEEK = 150;
/** a failed read is told once the last good one is older than this: one bad morning needs nobody */
export const TELL_AFTER_MS = 47 * 3600_000;
/** a year may hold this many releases without a number of fish or a weight; none has been seen */
const MAX_BARE = 10;
const MAX_PAGES = 60, PAGE_TIMEOUT_MS = 30_000;

/** one release as kept: GoFishBC's lake number, day, kind, life stage, fish, grams each, and the B.C. day first seen */
export type KeptRow = readonly [lake: number, date: string, species: string, stage: string, qty: number, grams: number, seen: string];
/** what GoFishBC calls a lake number: its code, name and town. More than one: the list disagrees with itself */
type Named = readonly [code: string, name: string, town: string];
export interface KeptYear { readonly rows: readonly KeptRow[]; readonly names: Readonly<Record<string, readonly Named[]>> }
export interface State { readonly format: typeof STATE_FORMAT; readonly checkedAt: string; readonly years: Readonly<Record<string, KeptYear>> }
export interface Lakes {
  readonly format: typeof FEED_FORMATS.stockingLakes;
  readonly lakes: Readonly<Record<string, { code: string; name: string; town: string; items: string[]; called?: string }>>;
  readonly held: readonly number[];
  readonly streams: readonly number[];
}
export interface Index { format: string; minAppVersion: string; checkedAt: string; newest: string; lakes: Record<string, { called?: string; rows: StockRow[] }> }
/** what the last run did. `checkedAt`: the last run that served a list; `blocked`: since when the job stops at a list that looks broken */
export interface StockingStatus { at: string; ok: boolean; checkedAt: string | null; blocked?: string; error?: string; lakes?: number; newest?: string }

/** the list looks broken: nothing is changed until the owner has looked (`POST /run/stocking?accept=1` takes it as it is) */
export class Blocked extends Error {}
/** GoFishBC's `incomplete` on a whole list: an empty list. Read 2026-12-28 with `[]` on every year: 7,106 rows since 2020, the same count as
 *  on 2026-12-22 (what [] means is read from that: GoFishBC does not say). 0 is taken too: it can only mean none. Anything else, and no `incomplete` at all, is a list that is not known to be whole */
const saysWhole = (x: unknown): boolean => x === 0 || (Array.isArray(x) && x.length === 0);
/** a year that does not say it is whole (`saysWhole`). It is read to its end, so the refusal says if its rows add up; nothing of it is kept */
class NotWhole extends Error {}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const cmp = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);
/** the B.C. day of a moment, YYYY-MM-DD */
export const bcDay = (at: Date): string => {
  const f = bcFields(at.getTime());
  return `${f.year}-${String(f.month).padStart(2, "0")}-${String(f.day).padStart(2, "0")}`;
};

/** one stocking: a lake number, a day, a kind and a stage. Two loads of the same are one stocking */
const visitOf = (r: KeptRow): string => r.slice(0, 4).join("|");
function visits(rows: readonly KeptRow[]): Map<string, KeptRow[]> {
  const out = new Map<string, KeptRow[]>();
  for (const r of rows) out.set(visitOf(r), [...(out.get(visitOf(r)) ?? []), r]);
  return out;
}

/** one page, asked for twice at most; a refusal (4xx) is not asked again */
async function readPage(fetch_: Fetch, year: number, page: number): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const url = `${RELEASES_URL}?start=${year}-01-01&end=${year}-12-31&page=${page}`, what = `GoFishBC's list of ${year}, page ${page}`;
  for (let tries = 1; ; tries += 1) {
    let error: string, again = true;
    try {
      const r = await fetch_(url, { headers: { "User-Agent": "bc-fishing-feeds-worker" }, signal: AbortSignal.timeout(PAGE_TIMEOUT_MS) });
      if (r.ok) return await r.json();
      error = `HTTP ${r.status}`;
      again = r.status >= 500;
    } catch (e) { error = String((e as Error)?.message ?? e); }
    if (!again || tries === 2) throw new Error(`${what}: ${error}`);
  }
}

/** A year of the list, whole, or an error: a year whose pages do not add up is never kept. `seen` is `today`; `merge` puts the older day back. */
export async function readYear(fetch_: Fetch, year: number, today: string): Promise<KeptYear> {
  const raw: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  let total = -1, notWhole: string | null = null;
  for (let page = 1; page === 1 || raw.length < total; page += 1) {
    const p = await readPage(fetch_, year, page), what = `GoFishBC's list of ${year}, page ${page}`;
    if (!Array.isArray(p?.rows) || !Number.isInteger(p.total)) throw new Error(`${what}: not the list the worker knows (no rows or no total)`);
    if (!saysWhole(p.incomplete)) notWhole ??= `${JSON.stringify(p.incomplete)?.slice(0, 40)} in ${Object.keys(p).sort().join(" ")}`.slice(0, 90);
    if (page > 1 && p.total !== total) throw new Error(`${what}: the list changed while it was read (${total} rows, then ${p.total})`);
    total = p.total;
    raw.push(...p.rows);
    if (raw.length < total && (!p.rows.length || page >= MAX_PAGES)) throw new Error(`${what}: the pages stop at ${raw.length} of ${total} rows`);
  }
  if (raw.length !== total || new Set(raw.map((r) => r?.id)).size !== total)
    throw new Error(`GoFishBC's list of ${year}: ${raw.length} rows, ${new Set(raw.map((r) => r?.id)).size} of them different, but it says ${total}`);
  // one release without a number or a weight hides its own lake (`readable`), never the day's read; many are another shape
  const bare = raw.filter((r) => typeof r?.qty !== "number" || typeof r.sizeG !== "number").length;
  if (bare > MAX_BARE) throw new Error(`GoFishBC's list of ${year}: ${bare} rows have no number of fish or no weight`);
  const amount = (x: unknown) => (typeof x === "number" ? x : 0);
  const rows: KeptRow[] = [], names: Record<string, Named[]> = {};
  for (const r of raw) {
    if (!Number.isInteger(r.waterbodyId) || typeof r.date !== "string" || !DAY.test(r.date) || !r.date.startsWith(`${year}-`) || typeof r.wbid !== "string" || typeof r.water !== "string"
        || typeof (r.town ?? "") !== "string" || typeof r.speciesCode !== "string" || typeof r.stage !== "string")
      throw new Error(`GoFishBC's list of ${year}: a row is not in the shape the worker knows: ${JSON.stringify(r).slice(0, 300)}`);
    // a day to come is shown from its day on: that is the first day a phone can know of it
    rows.push([r.waterbodyId, r.date, r.speciesCode, r.stage, amount(r.qty), amount(r.sizeG), r.date > today ? r.date : today]);
    const n: Named = [r.wbid, r.water, r.town ?? ""], had = (names[r.waterbodyId] ??= []);
    if (!had.some((h) => h.join("|") === n.join("|"))) had.push(n);
  }
  if (notWhole !== null) throw new NotWhole(`${year}: ${total} rows, ${notWhole}`);
  return { rows, names };
}

export interface Changes { readonly fresh: string[]; readonly gone: string[]; readonly corrected: string[] }
/** The new reading of a year over the kept one: a stocking keeps the day it was first seen, also when its numbers are corrected. */
export function merge(kept: KeptYear | undefined, read: KeptYear): { year: KeptYear; changes: Changes } {
  const old = visits(kept?.rows ?? []), now = visits(read.rows);
  const numbers = (rs: readonly KeptRow[]) => rs.map((r) => `${r[4]} of ${r[5]} g`).sort().join(" + ");
  const said = (rs: readonly KeptRow[], names: KeptYear["names"]) => `${names[rs[0]![0]]?.[0]?.[1] ?? rs[0]![0]}, ${rs[0]![1]}, ${rs[0]![2]} ${rs[0]![3]}`;
  const rows = read.rows.map((r): KeptRow => {
    const was = old.get(visitOf(r));
    return was ? [r[0], r[1], r[2], r[3], r[4], r[5], was.map((w) => w[6]).sort()[0]!] : r;
  });
  return {
    year: { rows, names: read.names },
    changes: {
      fresh: kept ? [...now.keys()].filter((k) => !old.has(k)) : [],
      gone: [...old].filter(([k]) => !now.has(k)).map(([, rs]) => `${said(rs, kept!.names)}: ${numbers(rs)}`),
      corrected: [...now].filter(([k, rs]) => old.has(k) && numbers(old.get(k)!) !== numbers(rs)).map(([k, rs]) => `${said(rs, read.names)}: ${numbers(old.get(k)!)}, now ${numbers(rs)}`),
    },
  };
}

/** a row the app can show: a kind and a stage it knows, and real numbers */
const readable = (r: KeptRow): boolean => Object.hasOwn(STOCK_SPECIES, r[2]) && Object.hasOwn(STOCK_STAGES, r[3]) && Number.isInteger(r[4]) && r[4] > 0 && r[5] > 0;

/**
 * The served feed from the kept rows, and what the owner has to look at. A lake whose number, code, name or town is not the reviewed one
 * shows nothing; nor does a lake whose newest stocking the app cannot read ("Last stocked" would name an older one as the last).
 * A day to come waits for its day.
 */
export function bind(state: State, list: Lakes, now: Date): { index: Index; events: FeedEvent[] } {
  const today = bcDay(now), at = now.toISOString(), events: FeedEvent[] = [], told = new Set<string>();
  const say = (key: string, title: string, text: string) => { if (!told.has(key)) { told.add(key); events.push({ key, kind: "stocking", at, title, text }); } };
  const quiet = new Set([...list.held, ...list.streams].map(String));
  const names: Record<string, Map<string, Named>> = {};
  for (const y of Object.values(state.years)) for (const [n, all] of Object.entries(y.names)) for (const x of all) (names[n] ??= new Map()).set(x.join("|"), x);
  const wrong = new Set<string>();
  for (const [n, all] of Object.entries(names)) {
    if (quiet.has(n)) continue;
    const l = list.lakes[n];
    for (const [key, [code, name, town]] of all) {
      const called = `${name}${town ? ` near ${town}` : ""}`;
      if (!l) say(`stocking-new-lake:${n}`, `GoFishBC stocked a lake that is not in our list: ${called}`,
        `GoFishBC's lake number ${n}, lake code ${code}. The app shows nothing for it.\n\nFind which lake it is, add it to data/curated/stocking/matches.json, then upload the feed inputs again.`);
      else if (key !== [l.code, l.name, l.town].join("|")) {
        wrong.add(n);
        say(`stocking-renamed:${n}:${key}`, `GoFishBC's list and ours differ on a lake: theirs is ${called}, ours is ${l.name}${l.town ? ` near ${l.town}` : ""}`,
          `GoFishBC's lake number ${n} is ${code}, ${name}, ${town || "no town"} in their list, and ${l.code}, ${l.name}, ${l.town || "no town"} in ours. The app shows no stocking for this lake until you look.\n\nIf it is the same lake, correct data/curated/stocking/matches.json, then upload the feed inputs again.`);
      }
    }
  }
  const lakes: Index["lakes"] = {}, unread: Record<string, string> = {}, drop = new Set<string>();
  let newest = "";
  for (const r of Object.values(state.years).flatMap((y) => y.rows)) {
    const n = String(r[0]), l = list.lakes[n];
    if (r[1] > today || quiet.has(n)) continue;
    const ok = readable(r);
    if (ok && r[1] > newest) newest = r[1];
    if (!l) continue;
    if (wrong.has(n)) { for (const i of l.items) drop.add(i); continue; }
    if (!ok) {
      const kind = Object.hasOwn(STOCK_SPECIES, r[2]) && Object.hasOwn(STOCK_STAGES, r[3]) ? `${n}:${r[1]}` : `${r[2]}:${r[3]}`;
      say(`stocking-unread:${kind}`, `GoFishBC's list has a stocking the app cannot read: ${l.name}, ${r[1]}`,
        `Kind "${r[2]}", life stage "${r[3]}", ${r[4]} fish of ${r[5]} g. The app leaves such rows out. A lake whose newest stocking is one of them shows nothing.\n\nA new kind or life stage goes in app/packages/core/src/stocking.ts (STOCK_SPECIES, STOCK_STAGES).`);
      for (const i of l.items) if (r[1] > (unread[i] ?? "")) unread[i] = r[1];
      continue;
    }
    for (const i of l.items) (lakes[i] ??= { ...(l.called ? { called: l.called } : {}), rows: [] }).rows.push(r.slice(1) as unknown as StockRow);
  }
  const out: Index["lakes"] = {};
  for (const i of Object.keys(lakes).sort()) {
    const rows = lakes[i]!.rows.sort((a, b) => cmp(b[0], a[0]) || cmp(a[1], b[1]) || cmp(a[2], b[2]) || b[3] - a[3] || b[4] - a[4]);
    if (!drop.has(i) && rows[0]![0] > (unread[i] ?? "")) out[i] = { ...lakes[i]!, rows };
  }
  return { index: { format: FEED_FORMATS.stockingFeed, minAppVersion: FEED_MIN_APP.stockingFeed, checkedAt: state.checkedAt, newest, lakes: out }, events };
}

/** the kept years call one lake by two names: a year kept from before a change is read again, so a corrected lake does not wait for Monday */
function twoNames(state: State): boolean {
  const seen = new Map<string, string>();
  return Object.values(state.years).some((y) => Object.entries(y.names).some(([n, all]) => all.some((x) => {
    const said = x.join("|"), had = seen.get(n) ?? said;
    seen.set(n, had);
    return had !== said;
  })));
}

const list = (xs: readonly string[]) => [...xs.slice(0, 30), ...(xs.length > 30 ? [`and ${xs.length - 30} more`] : [])].join("\n");

export interface StockingRun { events: FeedEvent[]; status: StockingStatus; wake: boolean }
/**
 * One run. It reads this year and the last one; on Mondays (B.C.), where a year is missing, while a broken list waits for the owner, or
 * where the kept years call one lake by two names, every year since 2020. It keeps
 * the rows, writes the feed and says if phones should look (`wake`: a stocking the app shows is new). It never throws for
 * GoFishBC's trouble: the kept rows and the feed stay, and `status.checkedAt` says how old they are.
 */
export async function runStocking(fetch_: Fetch, store: Store, now: Date, opts: { accept?: boolean; whole?: boolean } = {}): Promise<StockingRun> {
  const at = now.toISOString(), today = bcDay(now), thisYear = +today.slice(0, 4);
  let last: string | null = null, blocked: string | undefined;
  try {
    const before = await readStored<StockingStatus>(store, STOCKING_STATUS_KEY), kept = await readStored<State>(store, STATE_KEY);
    last = before ? before.checkedAt : kept?.checkedAt ?? null;
    blocked = before?.blocked;
    if (kept && (kept.format !== STATE_FORMAT || !kept.years)) throw new Error(`${STATE_KEY} is not ${STATE_FORMAT}`);
    const lakes = await readStored<Lakes>(store, LAKES_KEY);
    if (lakes?.format !== FEED_FORMATS.stockingLakes) throw new Error(`${LAKES_KEY} is ${lakes ? `not ${FEED_FORMATS.stockingLakes}` : "not uploaded"}: upload the feed inputs`);
    const monday = new Date(`${today}T00:00:00Z`).getUTCDay() === 1;
    const years: Record<string, KeptYear> = { ...kept?.years }, fresh: string[] = [], gone: string[] = [], corrected: string[] = [];
    const whole = monday || opts.whole || opts.accept || blocked !== undefined || (kept !== null && twoNames(kept));
    const notWhole: string[] = [];
    for (let y = FIRST_YEAR; y <= thisYear; y += 1) {
      if (!whole && y < thisYear - 1 && years[y]) continue;
      let read: KeptYear;
      try { read = await readYear(fetch_, y, today); } catch (e) {
        if (!(e instanceof NotWhole)) throw e;
        notWhole.push(e.message);
        continue;
      }
      const { year, changes } = merge(years[y], read);
      // the first look at a year that has just begun, beside years already kept, is news; the first look of all is not
      fresh.push(...(kept && !years[y] && y === thisYear ? visits(year.rows).keys() : changes.fresh));
      gone.push(...changes.gone); corrected.push(...changes.corrected);
      years[y] = year;
    }
    if (notWhole.length) throw new Error(`GoFishBC says its list is not complete (each year's rows add up to its own total). ${notWhole.join("; ")}`);
    // a longer gap may hold more, but only up to the day the job stopped: a broken list is not taken by waiting
    const weeks = kept ? Math.max(1, Math.ceil((Date.parse(blocked ?? at) - Date.parse(kept.checkedAt)) / (7 * 86_400_000))) : 1;
    if (!opts.accept) {
      if (gone.length > MAX_GONE) throw new Blocked(`GoFishBC's list lost ${gone.length} stockings at once:\n${list(gone)}`);
      if (fresh.length > MAX_NEW_A_WEEK * weeks) throw new Blocked(`GoFishBC's list has ${fresh.length} new stockings at once; the most in a week before was 118.`);
    }
    const state: State = { format: STATE_FORMAT, checkedAt: at, years };
    const { index, events } = bind(state, lakes, now);
    const refused = Object.keys(index.lakes).length ? stockingFeedRefusal(index) : "no lake in it";
    if (refused) throw new Error(`the feed made from GoFishBC's list is not served: ${refused}`);
    await store.put(STATE_KEY, JSON.stringify(state));
    await store.put(INDEX_KEY, JSON.stringify(index), { cacheControl: "public, max-age=300" });
    if (gone.length + corrected.length)
      events.push({ key: `stocking-changed:${at}`, kind: "stocking", at, need: "fyi", title: `GoFishBC corrected ${gone.length + corrected.length} stockings in its list`,
        text: [gone.length ? `Taken out (${gone.length}):\n${list(gone)}` : "", corrected.length ? `New numbers (${corrected.length}):\n${list(corrected)}` : ""].filter(Boolean).join("\n\n") });
    // new since the last list SERVED: a run that kept the rows and failed to serve them wakes the phones the next day. The first list of all is no news
    const served = last && bcDay(new Date(last)), wake = !!served && Object.values(index.lakes).some((l) => l.rows.some((r) => r[5] > served));
    return { events, wake, status: { at, ok: true, checkedAt: at, lakes: Object.keys(index.lakes).length, newest: index.newest } };
  } catch (e) {
    const error = String((e as Error)?.message ?? e), events: FeedEvent[] = [], week = weekOf(now);
    const kept = `The app keeps showing the last list${last ? `, read ${last}` : ""}.`;
    if (e instanceof Blocked)
      events.push({ key: `stocking-blocked:${week}`, kind: "stocking", at, title: "GoFishBC's stocking list looks broken, so the app keeps the last one",
        text: `${error}\n\n${kept} Look at https://www.gofishbc.com/stocked-fish/. If the list is right, take it: POST /run/stocking?accept=1 on the feeds worker (Bearer RUN_TOKEN).` });
    else if (!last || now.getTime() - Date.parse(last) > TELL_AFTER_MS)
      events.push({ key: `stocking-failed:${last ?? "never"}:${week}`, kind: "stocking", at, title: "GoFishBC's stocking list could not be read",
        text: `${error}\n\n${kept} The worker tries again every day. By hand: POST /run/stocking on the feeds worker (Bearer RUN_TOKEN).` });
    return { events, wake: false, status: { at, ok: false, checkedAt: last, ...(e instanceof Blocked ? { blocked: blocked ?? at } : blocked ? { blocked } : {}), error: error.slice(0, 900) } };
  }
}
