// T1645: THE APPROVED FISHERY NOTICES. DFO's nine region pages leave some fishery notices out (none of the 7 "Yukon/TBR"
// notices of 2026 is on the Region 6 page), so the app read "Open" where a notice closes the salmon. The owner approves
// each notice into `data/curated/dfo_salmon/notices.json` (shape: `pipeline.regs.dfo_salmon.notices`, its twin);
// `sync_inputs` puts it at priv `notices.json`.
//
// A notice is published as an ISSUE (salmonIssues.ts) on the waters it names: the app's own banner "A DFO rule to check
// on this water", quoting the notice. NO WATER OPENS OR CLOSES BY IT: the page still reads what the region page says. (A
// water the book closes to all fishing says so in two blocks instead of one while it has a notice: core withSalmon.ts.)
// The kind is `unmatched`, the one whose words fit ("not placed on the map yet. It may apply here"): every installed app
// has words for it (a new kind would be reported as unknown by each of them).
import { bcFields } from "../../../../packages/core/src/day";
import { FEED_FORMATS } from "../../../../packages/core/src/feedFormats.generated";
import type { IssueWater, Notice } from "./live";
import type { SPECIES } from "./salmon";
import type { TypedRule } from "./typed";

/** the issues' region of a notice: no page's slug, so a region page held, stale or not asked never hides the banner */
export const NOTICE_REGION = "notice";
/** a notice's banner stays this long after its last day: DFO renews late (the Silver Salmon River notice ends March 31, and
 *  was sent July 30 in 2025 and July 24 in 2026), and the banner prints the notice's own dates */
export const KEEP_AFTER_END_DAYS = 150;
/** the owner is told this long before a notice's last day, and again once it is over */
export const TELL_BEFORE_END_DAYS = 30;

export interface FisheryNotice {
  fn: string; doc_id: string;
  /** what the notice covers, as the owner and the log read it */
  name: string;
  /** its first and last day in B.C. (YYYY-MM-DD) */
  from: string; to: string;
  /** DFO's words: where, then each line of the rule */
  area: string; rows: string[];
  /** the registry items it names, whole */
  items: string[];
  /** how the ids were found; the owner's words and the day */
  items_from: string; approved: string;
  /** (T1645 step 2) the notice is the ANSWER on a place of the release (`notice_places.json`): the fish it closes and the
   *  rows that say so. `live` is the file's day for the place (put here by `readNotices`): null until the data release
   *  that holds it is live, then the day it went live */
  closes?: { place: string; species: string[]; rows: string[]; live: string | null };
}
/** the file's formats this worker reads: /1 had no `closes` (the file R2 holds between a worker's deploy and the next sync) */
export const NOTICES_FORMATS: readonly string[] = [FEED_FORMATS.dfoNotices, "dfo-notices/1"];

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const strs = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every(str);
const FIELDS = ["approved", "area", "doc_id", "fn", "from", "items", "items_from", "name", "rows", "to"];
const ITEM_RE = /^(gnis|wbk|wsc|blk):[0-9-]+$/;
function day(v: unknown): v is string {
  if (!str(v) || !DAY_RE.test(v)) return false;
  const ms = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === v;
}
/** registry ids, sorted, each once */
const ids = (v: unknown): v is string[] => strs(v) && v.every((x, i) => ITEM_RE.test(x) && (i === 0 || v[i - 1]! < x));
const PLACE_RE = /^[0-9][ab]?:[a-z0-9-]+:notice$/;
/** the fish a notice may close: DFO's codes (the type holds it to all of `SPECIES`), or SA, all salmon. `salmon.ts` is read as
 *  a type only: status.ts loads this file, and so does the test bed's crash stub, by Node's type stripping, which refuses it */
const FISH = Object.keys({ CH: 1, CO: 1, SK: 1, PK: 1, CM: 1, SA: 1 } satisfies Record<(typeof SPECIES)[number] | "SA", 1>);
/** some of `of`, each once */
const someOf = (v: unknown, of: readonly string[]): v is string[] => strs(v) && v.every((x, i) => of.includes(x) && v.indexOf(x) === i);
function isCloses(c: unknown, n: Partial<FisheryNotice>): boolean {
  if (!c || typeof c !== "object" || Array.isArray(c)) return false;
  const x = c as Record<string, unknown>;
  return Object.keys(x).sort().join() === "place,rows,species" && str(x.place) && PLACE_RE.test(x.place)
    && someOf(x.species, FISH) && someOf(x.rows, n.rows!)
    && n.to! < `${Number(n.from!.slice(0, 4)) + 1}${n.from!.slice(4)}`; // its rule is read by day of the year
}
/** exactly what `pipeline.regs.dfo_salmon.notices.check_notice` accepts (one list of cases runs on both: notices-cases.json) */
const isNotice = (n: Partial<FisheryNotice> | null): n is FisheryNotice =>
  !!n && typeof n === "object" && Object.keys(n).filter((k) => k !== "closes").sort().join() === FIELDS.join() && /^FN\d{4}$/.test(String(n.fn)) && /^\d+$/.test(String(n.doc_id)) && str(n.name) && day(n.from) && day(n.to)
  && n.from <= n.to && str(n.area) && strs(n.rows) && ids(n.items) && str(n.items_from) && str(n.approved)
  && (!("closes" in n) || isCloses(n.closes, n));

/** priv `notices.json` read whole: null (logged) when it is not there; anything but a `dfo-notices` file THROWS (the job
 *  fails and is reported, the last good feed stands), as the pair table. */
export function readNotices(text: string | null, log: (s: string) => void): FisheryNotice[] | null {
  if (text === null) {
    log("dfo: no notices.json (python -m pipeline.deliver.sync_inputs stages it): no fishery notice is read");
    return null;
  }
  const t = JSON.parse(text) as { format?: unknown; live?: unknown; notices?: unknown } | null;
  if (!t || !NOTICES_FORMATS.includes(t.format as string) || !Array.isArray(t.notices))
    throw new Error(`dfo: notices.json is not a ${FEED_FORMATS.dfoNotices} file`);
  const bad = t.notices.find((n) => !isNotice(n)) as Partial<FisheryNotice> | undefined;
  if (bad !== undefined) throw new Error(`dfo: notices.json holds a notice out of shape (${bad?.fn ?? "no number"})`);
  const list = t.notices as FisheryNotice[];
  const keys = list.map(keyOf);
  const twice = keys.find((k, i) => keys.indexOf(k) !== i);
  if (twice) throw new Error(`dfo: notices.json holds ${twice} twice`);
  const fish = new Map<string, string>();
  const live = (t.live ?? (t.format === FEED_FORMATS.dfoNotices ? null : {})) as Record<string, string | null> | null;
  if (!live || typeof live !== "object" || Array.isArray(live) || !Object.entries(live).every(([p, d]) => PLACE_RE.test(p) && (d === null || day(d))))
    throw new Error("dfo: notices.json: `live` holds a day or null for each place");
  for (const { closes: c } of list) {
    if (!c) continue;
    const mine = [...c.species].sort().join();
    if ((fish.get(c.place) ?? mine) !== mine) throw new Error(`dfo: notices.json: the notices of ${c.place} close different fish: give each its own place`);
    fish.set(c.place, mine);
    // a place left out would never be answered, and nothing would say so
    if (!(c.place in live)) throw new Error(`dfo: notices.json: \`live\` does not name ${c.place}: null until the data release that holds the place is live`);
    c.live = live[c.place]!; // the place's day, whichever notice speaks for it: a renewal never loses it
  }
  return list;
}

/** a notice's id: DFO's numbers start again every year */
const keyOf = (n: FisheryNotice) => `${n.fn}-${n.from.slice(0, 4)}`;
/** the B.C. day of an instant, moved by `days` */
function bcDay(at: string, days = 0): string {
  const f = bcFields(Date.parse(at));
  return new Date(Date.UTC(f.year, f.month - 1, f.day + days)).toISOString().slice(0, 10);
}

/** the notices that still say something at `at`: from their first day to KEEP_AFTER_END_DAYS after their last, one a
 *  place (the latest: a renewal replaces the notice it renews) */
export function inForceOn(all: readonly FisheryNotice[], at: string): FisheryNotice[] {
  const on = all.filter((n) => n.from <= bcDay(at) && bcDay(at, -KEEP_AFTER_END_DAYS) <= n.to);
  return on.filter((n) => !n.closes || !on.some((m) => m.closes?.place === n.closes!.place && (m.to > n.to || (m.to === n.to && m.fn > n.fn))));
}

const label = (n: FisheryNotice) => `DFO fishery notice ${n.fn}, ${n.from.slice(0, 4)}`;
const ENDED = "this DFO fishery notice has ended and the app has no new one yet";
/** `notices.closing_rule`: the closure in the shape DFO's typed rows have; at the place's second id (`over`,
 *  `notices.ended_rule`) "check DFO" for the fish it closed (`check`: the verdict every day), never the page's opening */
export function closingRule(n: FisheryNotice, over: boolean): TypedRule {
  const c = n.closes!, part = (d: string, i: number) => Number(d.split("-")[i]);
  return { rule_id: `${c.place}#${n.fn}`, type: "retention_limit", take: 0, may_target: false, species: [...c.species],
           verbatim: `${c.rows.join("; ")} (${label(n)})`, when: { dates: [{ from_month: part(n.from, 1), from_day: part(n.from, 2), to_month: part(n.to, 1), to_day: part(n.to, 2) }] },
           ...(over ? { check: `${ENDED} (it ended ${n.to})` } : {}) };
}
/** (T2147) the notice leaves days of the year out: from its last day to its first, a year on. `isCloses` keeps it under a year */
export const leavesDays = (n: FisheryNotice): boolean =>
  new Date(Date.parse(`${n.to}T00:00:00Z`) + 86_400_000).toISOString().slice(5, 10) !== n.from.slice(5);
/** `notices.notice_rows`: the notice's lines behind the answer */
export const noticeRows = (n: FisheryNotice): string[] => n.rows.map((r) => `${label(n)}: ${r}`);
/** the place's second id (`notice_places.ENDED`), after the pages' named waters in every chain: an ended notice's "check
 *  DFO" speaks there, so it never hides what a page says of a named water */
export const ENDED_ID = "-ended";
/** a place id of a notice, in a feed's `locs` */
export const isNoticePlace = (lid: string): boolean => PLACE_RE.test(lid.endsWith(ENDED_ID) ? lid.slice(0, -ENDED_ID.length) : lid);
/** the ids the live feed speaks through: the notices whose place is in the live release, each in force or ended. (T2147,
 *  owner 2026-12-29, "“Opens Apr 1” where only a DFO notice runs out": "Yes, fix it") One in force that leaves days of the
 *  year out speaks at its second id too: those days are the ones after it runs out, and read "check DFO" today as they will
 *  then, never the page's opening */
export const noticePlaces = (list: readonly FisheryNotice[], at: string): [string, FisheryNotice][] =>
  list.filter((n) => n.closes?.live && n.closes.live <= bcDay(at)).flatMap((n): [string, FisheryNotice][] => {
    const place = n.closes!.place, ended: [string, FisheryNotice] = [place + ENDED_ID, n];
    return n.to < bcDay(at) ? [ended] : leavesDays(n) ? [[place, n], ended] : [[place, n]];
  });
/** the notices as the feed's issues, one water each (its key is no water id of a page, so it replaces none). One that is its
 *  page's answer keeps its banner: a phone whose app is too old for the release with the place keeps the older release, reads
 *  "Open" there for as long as its owner does not update, and has no other warning. The feed can't tell the two apart */
export const noticeIssues = (list: readonly FisheryNotice[]): [string, IssueWater][] =>
  list.map((n) => [`notice:${keyOf(n)}`, {
    r: NOTICE_REGION, name: n.name, items: n.items,
    list: [{ kind: "unmatched", key: `notice:${keyOf(n)}`, fingerprint: `notice:${keyOf(n)}`, water: n.name, area: n.area,
             rows: [...n.rows, `DFO fishery notice ${n.fn} (${n.from.slice(0, 4)})`] }],
  }]);

/** THE FILE WENT MISSING after it had been published: the last feed's notices stay up and the owner is told (again each
 *  month it stays missing). Never published (a worker deployed before its first sync): nothing to keep, nothing to tell. */
export function noticesKept(last: Readonly<Record<string, IssueWater>>, places: readonly string[], at: string): [[string, IssueWater][], Notice[]] {
  const kept = Object.entries(last).filter(([, w]) => w.r === NOTICE_REGION);
  if (!kept.length && !places.length) return [[], []];
  const text = `The feeds worker cannot find the approved fishery notices (private/feeds/dfo/notices.json). The last ones stay in the app: ${[...kept.map(([, w]) => w.name), ...places].join("; ")}. `
    + "Put the file back with sync-inputs.sh.";
  return [kept, [{ key: `dfo-notice-file:missing:${bcDay(at).slice(0, 7)}`, text, data: { region: NOTICE_REGION, kind: "notice", affects: text } }]];
}

/** what the owner is told: a notice near its last day, and one that is over, unless a later one of its place is approved */
export function noticeTold(all: readonly FisheryNotice[], at: string): Notice[] {
  const renewed = (n: FisheryNotice) => !!n.closes && all.some((m) => m.closes?.place === n.closes!.place && m.to > n.to);
  return all.filter((n) => n.to <= bcDay(at, TELL_BEFORE_END_DAYS) && !renewed(n)).map((n) => {
    const over = n.to < bcDay(at);
    const until = new Date(Date.parse(`${n.to}T00:00:00Z`) + KEEP_AFTER_END_DAYS * 86_400_000).toISOString().slice(0, 10);
    const text = `DFO fishery notice ${n.fn} (${n.name}) ${over ? "ended" : "ends"} on ${n.to}. Its banner stays in the app until ${until}. `
      + "Look for DFO's new notice (https://notices.dfo-mpo.gc.ca/fns-sap/index-eng.cfm), then renew or remove it in data/curated/dfo_salmon/notices.json.";
    return { key: `dfo-notice-end:${keyOf(n)}:${n.to}:${over ? "over" : "soon"}`, text,
             data: { region: NOTICE_REGION, kind: "notice", affects: text } };
  });
}
