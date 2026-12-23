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
}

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
/** exactly what `pipeline.regs.dfo_salmon.notices.check_notice` accepts (one list of cases runs on both: notices-cases.json) */
const isNotice = (n: Partial<FisheryNotice> | null): n is FisheryNotice =>
  !!n && typeof n === "object" && Object.keys(n).sort().join() === FIELDS.join() && /^FN\d{4}$/.test(String(n.fn)) && /^\d+$/.test(String(n.doc_id)) && str(n.name) && day(n.from) && day(n.to)
  && n.from <= n.to && str(n.area) && strs(n.rows) && ids(n.items) && str(n.items_from) && str(n.approved);

/** priv `notices.json` read whole: null (logged) when it is not there; anything but a `dfo-notices` file THROWS (the job
 *  fails and is reported, the last good feed stands), as the pair table. */
export function readNotices(text: string | null, log: (s: string) => void): FisheryNotice[] | null {
  if (text === null) {
    log("dfo: no notices.json (python -m pipeline.deliver.sync_inputs stages it): no fishery notice is read");
    return null;
  }
  const t = JSON.parse(text) as { format?: unknown; notices?: unknown } | null;
  if (!t || t.format !== FEED_FORMATS.dfoNotices || !Array.isArray(t.notices))
    throw new Error(`dfo: notices.json is not a ${FEED_FORMATS.dfoNotices} file`);
  const bad = t.notices.find((n) => !isNotice(n)) as Partial<FisheryNotice> | undefined;
  if (bad !== undefined) throw new Error(`dfo: notices.json holds a notice out of shape (${bad?.fn ?? "no number"})`);
  const list = t.notices as FisheryNotice[];
  const keys = list.map(keyOf);
  const twice = keys.find((k, i) => keys.indexOf(k) !== i);
  if (twice) throw new Error(`dfo: notices.json holds ${twice} twice`);
  return list;
}

/** a notice's id: DFO's numbers start again every year */
const keyOf = (n: FisheryNotice) => `${n.fn}-${n.from.slice(0, 4)}`;
/** the B.C. day of an instant, moved by `days` */
function bcDay(at: string, days = 0): string {
  const f = bcFields(Date.parse(at));
  return new Date(Date.UTC(f.year, f.month - 1, f.day + days)).toISOString().slice(0, 10);
}

/** the notices whose banner shows at `at`: from their first day to KEEP_AFTER_END_DAYS after their last */
export const inForceOn = (all: readonly FisheryNotice[], at: string): FisheryNotice[] =>
  all.filter((n) => n.from <= bcDay(at) && bcDay(at, -KEEP_AFTER_END_DAYS) <= n.to);

/** the notices as the feed's issues, one water each (its key is no water id of a page, so it replaces none) */
export const noticeIssues = (list: readonly FisheryNotice[]): [string, IssueWater][] =>
  list.map((n) => [`notice:${keyOf(n)}`, {
    r: NOTICE_REGION, name: n.name, items: n.items,
    list: [{ kind: "unmatched", key: `notice:${keyOf(n)}`, fingerprint: `notice:${keyOf(n)}`, water: n.name, area: n.area,
             rows: [...n.rows, `DFO fishery notice ${n.fn} (${n.from.slice(0, 4)})`] }],
  }]);

/** THE FILE WENT MISSING after it had been published: the last feed's notices stay up and the owner is told (again each
 *  month it stays missing). Never published (a worker deployed before its first sync): nothing to keep, nothing to tell. */
export function noticesKept(last: Readonly<Record<string, IssueWater>>, at: string): [[string, IssueWater][], Notice[]] {
  const kept = Object.entries(last).filter(([, w]) => w.r === NOTICE_REGION);
  if (!kept.length) return [[], []];
  const text = `The feeds worker cannot find the approved fishery notices (private/feeds/dfo/notices.json). The last ones stay in the app: ${kept.map(([, w]) => w.name).join("; ")}. `
    + "Put the file back with sync-inputs.sh.";
  return [kept, [{ key: `dfo-notice-file:missing:${bcDay(at).slice(0, 7)}`, text, data: { region: NOTICE_REGION, kind: "notice", affects: text } }]];
}

/** what the owner is told: a notice near its last day, and one that is over */
export function noticeTold(all: readonly FisheryNotice[], at: string): Notice[] {
  return all.filter((n) => n.to <= bcDay(at, TELL_BEFORE_END_DAYS)).map((n) => {
    const over = n.to < bcDay(at);
    const until = new Date(Date.parse(`${n.to}T00:00:00Z`) + KEEP_AFTER_END_DAYS * 86_400_000).toISOString().slice(0, 10);
    const text = `DFO fishery notice ${n.fn} (${n.name}) ${over ? "ended" : "ends"} on ${n.to}. Its banner stays in the app until ${until}. `
      + "Look for DFO's new notice (https://notices.dfo-mpo.gc.ca/fns-sap/index-eng.cfm), then renew or remove it in data/curated/dfo_salmon/notices.json.";
    return { key: `dfo-notice-end:${keyOf(n)}:${n.to}:${over ? "over" : "soon"}`, text,
             data: { region: NOTICE_REGION, kind: "notice", affects: text } };
  });
}
