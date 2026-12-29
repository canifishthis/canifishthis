// T225 follow-up (owner 2026-10-28): the provincial IN-SEASON regulation changes — the job main's update-in-season.yml
// ran every 6 h (archive/pipeline/recurring/in_season/scraper.py; it opened a GitHub issue for unmatched waters). Here:
// read the page's accordion (Provincial + Regions 1–8: Water | In-season correction/change | Effective date), compare
// with the last snapshot (private), and tell the owner what was ADDED, CHANGED or REMOVED — the diff, by email.
// (T230) The rows are also published as the app's feed (`feeds/inseason/index.json`), rewritten by every run that read
// the page so the app can tell a stopped worker from a quiet page (T548, T549 item 7, `STALE_AFTER.inseason`); a row is
// placed on its waters by the curated links (`matches.json`), and one with no link is listed app-wide.
//
// The page sits behind Akamai: Python needed a Chrome TLS fingerprint from GitHub's runners. A Worker sends a browser
// User-Agent; a refusal is a failed run (status page + health alert), never an empty snapshot.
//
// (T1658) NOTHING PRINTED IN A PANEL IS SKIPPED IN SILENCE: a row with too few or merged cells is read as far as it goes, and
// whatever could not be read whole (such a row, a second table, new words beside the table) is told to the owner once.
//
// Private: inseason/latest.json (the snapshot), inseason/history/<stamp>.json (each changed snapshot), inseason/outside.json
// (the panels' words outside their tables, as last read).
import { classOfStatus, SourceError } from "./health";
import type { Fetch, Meter, Store } from "./io";
import { contentHash, readStored } from "./io";
import type { FeedEvent } from "./events";
import { parseHtml, Str, Tag } from "./dfo/html";
import { INSEASON_FEED_FORMAT, INSEASON_LINKS_FORMAT } from "../../../packages/core/src/inseason";
// (T1167) the app's own rule for dating a notice's range, read here (never a copy, AGENTS 40): what it cannot date is told
import { inSeasonDating, inSeasonHandDateStands } from "../../../packages/core/src/inseasonWindow";
import { FEED_MIN_APP } from "../../../packages/core/src/feedFormats.generated";

export const SOURCE_URL = "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export interface Row {
  section: string;
  water: string;
  change: string;
  effective: string;
}
export interface Snapshot {
  format: "inseason/1";
  at: string;
  url: string;
  sha: string;
  rows: Row[];
}

const norm = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();
const hasClass = (t: Tag, c: string) => (t.get("class") ?? "").split(/\s+/).includes(c);

/** (T609 W4) the panels the in-season page has: "Provincial level information" and "Region N - …" (7A / 7B too) */
const SECTION_RE = /^(Provincial\b|Region \d{1,2}[AB]?\b)/;
/** (T609 W4) the words every in-season table's header row carries */
const HEADER_WORDS = ["water", "change", "effective"];

/** (T1658) Something printed in a region's panel that the feed could not read whole. `shown`: the app shows what was read. */
export interface Unread {
  section: string;
  text: string;
  why: string;
  shown: boolean;
}
export interface InSeasonPage {
  rows: Row[];
  unread: Unread[];
  /** section -> the words of its panel outside its tables, a block (paragraph, list item, heading) each */
  outside: Record<string, string[]>;
  /** (T1762) the sections whose panel has its table (one with no notices keeps an empty table on the page) */
  tables: string[];
}
const COLUMNS = 3;
const BLOCKS = new Set(["p", "li", "ul", "ol", "div", "h1", "h2", "h3", "h4", "h5", "h6", "br", "tr", "td", "th", "section", "blockquote", "dt", "dd"]);

/** (T1658) A table's rows under its heading row. A cell that spans rows is read in each of them; one that spans columns is
 *  read in its first; a cell that is not there is empty. The Province's page keeps two-cell rows under three headings, empty
 *  today: a notice typed into one is a notice. */
function readTable(section: string, trs: readonly Tag[]): Pick<InSeasonPage, "rows" | "unread"> {
  const rows: Row[] = [], unread: Unread[] = [];
  const num = (c: Tag, a: string) => Math.max(1, Math.trunc(Number(c.get(a) ?? 1)) || 1);
  let down: { text: string; left: number }[] = [];                       // by column: a cell above that reaches this row
  for (const tr of trs.slice(1)) {
    const cells = tr.findAll(["td", "th"], false).map((c) => ({ c, text: norm(c.getText(" ", true)) }));
    const got: (string | undefined)[] = [];
    const next: typeof down = [];
    down.forEach((d, i) => { if (d) { got[i] = d.text; if (d.left > 1) next[i] = { text: d.text, left: d.left - 1 }; } });
    let col = 0, merged = false;
    for (const { c, text } of cells) {
      while (got[col] !== undefined) col++;
      const across = num(c, "colspan"), rowspan = num(c, "rowspan");
      for (let k = 0; k < across; k++) {
        const t = k ? "" : text;
        got[col + k] = t;
        if (rowspan > 1) next[col + k] = { text: t, left: rowspan - 1 };
      }
      if (across > 1) merged = true;
      col += across;
    }
    down = next;
    if (!cells.some((x) => x.text)) continue;                             // an empty row
    const said = cells.map((x) => x.text).join(" | ");
    if (HEADER_WORDS.every((w) => said.toLowerCase().includes(w)) && cells.every((x) => x.c.name === "th")) continue; // the headings again
    const [water = "", change = "", effective = ""] = got;
    const why = merged ? "it has a merged cell" : got.length < COLUMNS ? "it has fewer cells than the table has headings"
      : got.slice(COLUMNS).some((t) => t) ? "it has more cells than the table has headings" : null;
    const shown = why === null || (water !== "" && change !== "");        // which water, and what: else it is only told
    if (shown) rows.push({ section, water, change, effective });
    if (why !== null) unread.push({ section, text: said, why, shown });
  }
  return { rows, unread };
}

/** (T1658) A panel's words outside its tables and its title, block by block (a file's size in brackets is not a word). */
function wordsOutside(panel: Tag, title: Tag | null): string[] {
  const out: string[] = [];
  let line = "";
  const end = () => { const t = norm(line.replace(/\(PDF,[^)]*\)/g, "")); if (t) out.push(t); line = ""; };
  const walk = (t: Tag) => {
    for (const c of t.children) {
      if (c instanceof Str) { if (c.kind === "text" || c.kind === "cdata") line += c.data; continue; }
      const tag = c as Tag;
      if (tag === title || tag.name === "table" || tag.name === "script" || tag.name === "style") continue;
      const block = BLOCKS.has(tag.name);
      if (block) end();
      walk(tag);
      if (block) end();
    }
  };
  walk(panel);
  end();
  return out;
}

/** (T1658) what a panel printed that was not read whole: told ONCE per set (keyed by it), as something to act on */
export function unreadEvent(unread: readonly Unread[], at: string): FeedEvent[] {
  if (!unread.length) return [];
  const n = unread.length;
  return [{
    key: `inseason-unread:${contentHash(JSON.stringify(unread))}`, kind: "inseason",
    title: `${n} ${n === 1 ? "thing" : "things"} on the provincial in-season page the feed could not read whole`,
    text: `${unread.map((u) => `${u.section} · "${u.text}": ${u.why}. ${u.shown ? "The app shows what was read; check it." : "The app does NOT show it."}`).join("\n")}\n\nRead the page and check what anglers see.\n\nSource: ${SOURCE_URL}`,
    at, data: { unread, source: SOURCE_URL },
  }];
}

/** (T1658) the panels' words outside their tables that were not there at the last read: told once, as something to read (a
 *  closure can be printed in a line under the table, or as a new PDF link), per panel: "All streams are closed" under Region 6
 *  is news though Region 1 has said it for weeks. `was` null: the first read, a baseline. (T1966) `since`: when `was` was saved. It is in
 *  the key, so words that left the page and came back are told again; the same change taken again (a save failed) keeps its key. */
export function outsideEvent(was: InSeasonPage["outside"] | null, now: InSeasonPage["outside"], at: string, since: string | null = null): FeedEvent[] {
  if (!was) return [];
  const where = new Map<string, string[]>();
  for (const [section, lines] of Object.entries(now))
    for (const t of lines) if (!(was[section] ?? []).includes(t)) where.set(t, [...(where.get(t) ?? []), section]);
  if (!where.size) return [];
  const fresh = [...where].map(([text, sections]) => ({ text, sections: [...new Set(sections)] }));
  return [{
    key: `inseason-outside:${contentHash(JSON.stringify(since === null ? fresh : [since, fresh]))}`, kind: "inseason",
    title: `New words on the provincial in-season page, outside its tables (${fresh.length})`,
    text: `${fresh.map((f) => `${f.sections.join(", ")} · "${f.text}"`).join("\n")}\n\nThe app shows only the tables. If one of these changes a rule, it is not in the app.\n\nSource: ${SOURCE_URL}`,
    at, data: { outside: fresh, source: SOURCE_URL },
  }];
}

/** scraper.scrape_in_season_changes: every accordion panel with a table → its rows. Throws when the page has no
 *  accordion (a block page, a redesign): never an empty answer. */
export function parseInSeason(html: string): Row[] {
  return readInSeason(html).rows;
}
/** (T1658) The page read whole: its rows, what could not be read whole, and the words beside the tables. */
export function readInSeason(html: string): InSeasonPage {
  const root = parseHtml(html);
  const container = root.findAll("div").find((d) => hasClass(d, "accordion-container"));
  if (!container) throw new Error("in-season: no accordion-container on the page (blocked or redesigned?)");
  const rows: Row[] = [], unread: Unread[] = [];
  const outside: InSeasonPage["outside"] = {}, withTable: string[] = [];
  for (const panel of container.findAll("div", false).filter((d) => hasClass(d, "panel"))) {
    const title = panel.findAll("div").find((d) => hasClass(d, "panel-title"));
    const section = norm((title ?? firstTag(panel))?.getText(" ", true) ?? "");
    if (!section) continue;
    if (SECTION_RE.test(section)) outside[section] = wordsOutside(panel, title ?? null);
    const [table, ...more] = panel.findAll("table").filter((t) => !t.findParent("table"));
    if (!table) continue;
    // (T609 W4) only THE in-season tables: a known section name and the three header words; any other page of the same
    // build (a redirect, a redesign) fails the run as `parse` instead of publishing its tables as regulation changes
    if (!SECTION_RE.test(section)) throw new Error(`in-season: a table under an unknown section "${section.slice(0, 80)}" (not Provincial / Region N)`);
    withTable.push(section);
    const trsOf = (t: Tag) => t.findAll("tr").filter((tr) => tr.findParent("table") === t);
    const headOf = (trs: Tag[]) => (trs[0] ? [...trs[0].findAll("th"), ...trs[0].findAll("td")] : []).map((c) => norm(c.getText(" ", true)).toLowerCase()).join(" | ");
    const trs = trsOf(table), head = headOf(trs);
    if (!HEADER_WORDS.every((w) => head.includes(w))) throw new Error(`in-season: the table under "${section.slice(0, 60)}" has no water / change / effective header (got "${head.slice(0, 120)}")`);
    const tables = [trs];
    // (T1658) another table in the panel: read like the first when it has the headings, else told with its words
    for (const t of more) {
      const rs = trsOf(t), text = norm(t.getText(" ", true));
      if (HEADER_WORDS.every((w) => headOf(rs).includes(w))) tables.push(rs);
      else if (text) unread.push({ section, text, why: "a second table without the water, change and effective headings", shown: false });
    }
    for (const t of tables) {
      const got = readTable(section, t);
      rows.push(...got.rows);
      unread.push(...got.unread);
    }
  }
  return { rows, unread, outside, tables: withTable };
}
function firstTag(t: Tag): Tag | null {
  for (const c of t.children) if (!(c instanceof Str)) return c as Tag;
  return null;
}

/** (T2128) the regions the page has a table for, notices or none */
const EVERY_REGION = ["1", "2", "3", "4", "5", "6", "7A", "7B", "8"];

/** (T1762) the sections that had notices and now have no table: no panel at all, or one without its table. By region, not by
 *  heading: a heading worded anew is the same region */
export function sectionsGone(before: readonly Row[], tables: readonly string[]): string[] {
  const has = new Set(tables.map(regionOf));
  return [...new Set(before.map((r) => r.section))].filter((s) => !has.has(regionOf(s)));
}

const rowKey = (r: Row) => `${r.section}\u0000${r.water}\u0000${r.change}\u0000${r.effective}`;
const placeKey = (r: Row) => `${r.section}\u0000${r.water}`;

export interface Diff {
  added: Row[];
  removed: Row[];
  changed: { before: Row; after: Row }[];
}
export function diff(before: Row[], after: Row[]): Diff {
  const b = new Map(before.map((r) => [rowKey(r), r]));
  const a = new Map(after.map((r) => [rowKey(r), r]));
  let added = after.filter((r) => !b.has(rowKey(r)));
  let removed = before.filter((r) => !a.has(rowKey(r)));
  const changed: Diff["changed"] = [];
  // (T2115) of one water, a closure is read against the closure before the page's order pairs what is left
  for (const alike of [true, false]) for (const r of [...added]) {
    const was = removed.find((x) => placeKey(x) === placeKey(r) && (!alike || kindOf(x.change) === kindOf(r.change)));
    if (was) {
      changed.push({ before: was, after: r });
      added = added.filter((x) => x !== r);
      removed = removed.filter((x) => x !== was);
    }
  }
  return { added, removed, changed };
}

/** (T2115) what the owner is told of a reworded notice, whose match the new words lost */
export const standInWords = (kept: boolean): string => (kept
  ? "its words changed, so its match no longer holds. The app keeps it on the old notice's waters, marked \"Updated\", until you match it again"
  : "a matched notice of this water was replaced, and the app cannot tell by which. This one is only in the app's bell: match it");

export function diffText(d: Diff): string {
  const line = (r: Row) => `${r.water} — ${r.change}${r.effective ? ` (effective ${r.effective})` : ""}`;
  const out: string[] = [];
  const bySection = <T,>(xs: T[], sec: (x: T) => string, f: (x: T) => string, mark: string) => {
    for (const s of [...new Set(xs.map(sec))]) {
      out.push(`${mark} ${s}`);
      for (const x of xs.filter((y) => sec(y) === s)) out.push(`    ${f(x)}`);
    }
  };
  if (d.added.length) {
    out.push(`ADDED (${d.added.length})`);
    bySection(d.added, (r) => r.section, line, " +");
  }
  if (d.changed.length) {
    out.push(`CHANGED (${d.changed.length})`);
    bySection(d.changed, (c) => c.after.section, (c) => `${line(c.after)}\n      was: ${c.before.change}${c.before.effective ? ` (effective ${c.before.effective})` : ""}`, " ~");
  }
  if (d.removed.length) {
    out.push(`REMOVED (${d.removed.length})`);
    bySection(d.removed, (r) => r.section, line, " -");
  }
  return out.join("\n");
}

export interface StandIn { row: Row; kept: boolean }
export interface InSeasonResult {
  /** the published feed's summary */
  feed: { rows: number; unmatched: number; new: number; changed: number; removed: number;
          /** (T1690) this run changed the published notices: their `status` stands until the page moves again, so the counts
           *  above say it on every later run too */
          moved: boolean; linked: boolean;
          /** (T2115) the rows without a link of their own that replaced a linked notice: on its waters (`kept`), or in the bell alone */
          standIns: StandIn[] } | null;
  rows: number;
  sections: number;
  changed: boolean;
  first: boolean;
  diff: Diff | null;
  events: FeedEvent[];
  /** (T558) with `holdSnapshot`: writes the new snapshot (latest.json + history). The caller runs it only once the
   *  run's events are safely in the outbox, so a failed hand-over computes the same diff again next run */
  save?: () => Promise<void>;
}

const SUSPECT = "suspect.json";
/** (T1658) priv: section -> the words of its panel outside its tables, as last read */
const OUTSIDE = "outside.json";
const OUTSIDE_FORMAT = "inseason-outside/1";
/** (T1966) the words beside the tables as last saved, and when. Before it, the words alone were kept: read as saved at no known time */
interface OutsideKept { readonly format: typeof OUTSIDE_FORMAT; readonly at: string; readonly outside: InSeasonPage["outside"] }
const outsideOf = (k: OutsideKept | InSeasonPage["outside"] | null): { outside: InSeasonPage["outside"] | null; at: string | null } =>
  (k && k.format === OUTSIDE_FORMAT ? k as OutsideKept : { outside: k as InSeasonPage["outside"] | null, at: null });
export const SUSPECT_RUNS = 3;

export async function runInSeason(deps: {
  fetch: Fetch;
  priv: Store;
  /** published: feeds/inseason/ (index.json); omitted = check + notify only */
  feed?: Store;
  meter?: Meter;
  now?: Date;
  html?: string;
  log?: (s: string) => void;
  /** (T558) do not write the new snapshot: return it as `save` (the worker runs it after the outbox took the events) */
  holdSnapshot?: boolean;
}): Promise<InSeasonResult> {
  const log = deps.log ?? (() => {});
  const now = deps.now ?? new Date();
  let html = deps.html;
  if (html === undefined) {
    // (T609 W4) never a redirect: the page answered from another address is not the in-season page
    const r = await deps.fetch(SOURCE_URL, { redirect: "manual", headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-CA,en;q=0.9" } });
    if ((r.status >= 300 && r.status < 400) || r.redirected || (r.url && r.url !== SOURCE_URL))
      throw new SourceError("parse", `in-season: ${SOURCE_URL} redirected${r.headers.get("location") ? ` to ${r.headers.get("location")}` : r.url ? ` to ${r.url}` : ""}; nothing written`, "inseason-page");
    if (!r.ok) throw new SourceError(classOfStatus(r.status) ?? "http_4xx", `in-season: HTTP ${r.status} from ${SOURCE_URL}`, "inseason-page");
    html = await r.text();
  }
  const looksBlocked = (t: string) => /access denied|request rejected|captcha|are you a robot|reference #\d/i.test(t);
  // (T1762) a page cut short reads as "the rest was rescinded": the Province's page ends with </html>
  if (!/<\/html>/i.test(html))
    throw new SourceError(looksBlocked(html) ? "blocked" : "parse", `in-season: the page is cut short (no </html> in its ${html.length} characters); nothing written`, "inseason-page");
  let rows: Row[], page: InSeasonPage;
  try {
    page = readInSeason(html);
    rows = page.rows;
  } catch (e) {
    throw new SourceError(looksBlocked(html) ? "blocked" : "parse", String((e as Error)?.message ?? e), "inseason-page");
  }
  // (T520) a notice printed twice is one notice: collapsed, and said ONCE (an event keyed by the duplicated rows, which
  // the notifier sends once per key) — never a failed run
  const collapsed = collapseDuplicates(rows);
  rows = collapsed.rows;
  const dupEvents: FeedEvent[] = collapsed.dups.length ? [{
    key: `inseason-duplicate:${contentHash(JSON.stringify(collapsed.dups))}`, kind: "inseason", need: "fyi",
    title: `${collapsed.dups.length} in-season ${collapsed.dups.length === 1 ? "row is" : "rows are"} printed twice on the provincial page (shown once)`,
    text: `${collapsed.dups.map((r) => `${r.section} · ${r.water} — ${r.change}${r.effective ? ` (effective ${r.effective})` : ""}`).join("\n")}\n\nSource: ${SOURCE_URL}`,
    at: (deps.now ?? new Date()).toISOString(), data: { duplicates: collapsed.dups, source: SOURCE_URL },
  }] : [];
  if (collapsed.dups.length) log(`in-season: ${collapsed.dups.length} row(s) printed twice, collapsed`);
  dupEvents.push(...undatedEvent(rows, now.toISOString()), ...noSuchDayEvent(rows, now.toISOString()),
                 ...unreadEvent(page.unread, now.toISOString()));
  // (T1353) a notice the owner already dated is in the published links with its curated from / to: not listed. Links that do
  // not read (bad format / not JSON) list every undatable row as before, logged — the publish step below fails that run on
  // the same links, so nothing is silently dropped or skipped; no feed store = no links = every row listed. A store read
  // that fails throws here, as the links read below would.
  let dated: ReadonlySet<string> | undefined;
  if (deps.feed) {
    const links = await deps.feed.get("matches.json");
    try {
      dated = curatedDated(links, rows);
      dupEvents.push(...handDateEvent(rows, links, now.toISOString()));
    } catch (e) {
      log(`in-season: the links do not read (${String(e)}): every undatable row listed; the publish below fails on them`);
    }
  }
  dupEvents.push(...undatableEvent(rows, (deps.now ?? new Date()).toISOString(), dated), ...halfDatedEvent(rows, now.toISOString(), dated));
  const sha = contentHash(JSON.stringify(rows));
  // (T558) absent = the first run; a failed read fails the run (readStored): read as "no snapshot", the changes since the
  // last one would be taken for a baseline and never told
  const prev = await readStored<Snapshot>(deps.priv, "latest.json");
  // ROBUSTNESS (owner 2026-10-28): a page that reads as empty — or lost most of its rows at once — is a block page or a
  // redesign, not "everything was rescinded": nothing is written (the last good feed stands) and the run fails `parse`
  // (or `blocked` when the body says so). (T1762) The same for a region that had notices and has no table now: a region
  // whose notices all ended keeps an empty table on the page. A real mass removal (the same non-empty reading SUSPECT_RUNS runs running) is
  // then accepted. (T2128) So is an empty page, only in April and only when it is whole: a table under every region, nothing
  // unread. A book ends on March 31, and the Province empties the page for the new one. In any other month such a page is a redesign whose
  // rows a script fills in, and taking it would drop every closure in season: refused, and the owner hears that the job fails.
  const prevN = prev?.rows?.length ?? 0;
  const gone = sectionsGone(prev?.rows ?? [], page.tables);
  const empty = !rows.length, newBook = localDate(now.getTime()).slice(5, 7) === "04";
  const whole = !page.unread.length && (prevN === 0 || newBook) && EVERY_REGION.every((r) => page.tables.some((t) => regionOf(t) === r));
  const short = (prevN >= 8 && rows.length < prevN * 0.4) || (empty && prevN > 0), drop = short || gone.length > 0;
  // what must read the same three times: the page's rows; (T1762) where only a region is missing, which ones, so another
  // region's notices, added meanwhile, do not start the count again and wait without an end
  const reading = short ? sha : `no table: ${gone.map(regionOf).sort().join(", ")}`;
  let suspect: { sha: string; runs: number } | null = null;
  if ((!empty || whole) && drop) {
    try {
      suspect = JSON.parse((await deps.priv.get(SUSPECT)) ?? "null");
    } catch {
      suspect = null;
    }
    suspect = { sha: reading, runs: suspect?.sha === reading ? suspect.runs + 1 : 1 };
    await deps.priv.put(SUSPECT, JSON.stringify(suspect));
  }
  if ((empty && (!whole || !prev)) || (drop && suspect!.runs < SUSPECT_RUNS)) {
    const blocked = looksBlocked(html);
    throw new SourceError(blocked ? "blocked" : "parse", `in-season: page read ${rows.length} row(s) (last good ${prevN})${gone.length ? `, no table under ${gone.map((s) => `"${s}"`).join(", ")}` : ""}${blocked ? " — looks like a block page" : ""}; nothing written`, "inseason-page");
  }
  // (T1690) a page that reads whole ends the count: only short readings IN A ROW are a real mass removal
  if (!drop && ((await deps.priv.get(SUSPECT)) ?? "null") !== "null") await deps.priv.put(SUSPECT, "null");
  // (T1658) the words beside the tables, against the last read; kept, like the snapshot, once the outbox has the event
  const outsideKept = await readStored<OutsideKept | InSeasonPage["outside"]>(deps.priv, OUTSIDE);
  const { outside: outsideWas, at: outsideAt } = outsideOf(outsideKept);
  dupEvents.push(...outsideEvent(outsideWas, page.outside, now.toISOString(), outsideAt));
  const outsideMoved = JSON.stringify(outsideWas) !== JSON.stringify(page.outside) || outsideAt === null;   // null: the older shape, kept with its time from now on
  const saveOutside = async () => { if (outsideMoved) await deps.priv.put(OUTSIDE, JSON.stringify({ format: OUTSIDE_FORMAT, at: now.toISOString(), outside: page.outside } satisfies OutsideKept)); };
  const snap: Snapshot = { format: "inseason/1", at: now.toISOString(), url: SOURCE_URL, sha, rows };
  const sections = new Set(rows.map((r) => r.section)).size;
  const feed = deps.feed ? await publishFeed(deps, rows, sha, now) : null;
  if (prev && prev.sha === sha) {
    log(`in-season: ${rows.length} rows in ${sections} sections, unchanged`);
    const kept = !outsideMoved ? {} : deps.holdSnapshot ? { save: saveOutside } : (await saveOutside(), {});
    return { feed, rows: rows.length, sections, changed: false, first: false, diff: null, events: dupEvents, ...kept };
  }
  const save = async () => {
    await saveOutside();
    await deps.priv.put("latest.json", JSON.stringify(snap));
    await deps.priv.put(`history/${now.toISOString().replace(/[-:]/g, "").slice(0, 15)}.json`, JSON.stringify(snap));
  };
  const held = deps.holdSnapshot ? { save } : (await save(), {});
  if (!prev) {
    log(`in-season: first snapshot, ${rows.length} rows in ${sections} sections (the baseline: nothing to tell)`);
    return { feed, rows: rows.length, sections, changed: true, first: true, diff: null, events: dupEvents, ...held };
  }
  const d = diff(prev.rows, rows);
  const news = new Set([...d.added, ...d.changed.map((c) => c.after)].map(rowKey));
  const standIns = (feed?.standIns ?? []).filter((s) => news.has(rowKey(s.row)));
  const n = d.added.length + d.changed.length + d.removed.length;
  log(`in-season: ${d.added.length} added, ${d.changed.length} changed, ${d.removed.length} removed`);
  const events: FeedEvent[] = n
    ? [
        {
          // (T1690) the page before (as saved, with its time) and the page now: a page that comes BACK to an older reading, a
          // closure put back, is news again; the same diff taken again (the outbox or the save failed) keeps its key
          key: `inseason:${contentHash(`${prev.sha}\u0000${prev.at}`)}>${sha}`,
          kind: "inseason",
          title: `${d.added.length} added, ${d.changed.length} changed, ${d.removed.length} removed on the provincial in-season page`,
          text: `${diffText(d)}${standIns.map((s) => `\n\n${s.row.section} · ${s.row.water}, "${s.row.change}": ${standInWords(s.kept)}.`).join("")}\n\nSource: ${SOURCE_URL}\n(Rows with no curated link are shown in the app's not-on-the-map-yet list: bind any that matter in curation.)`,
          at: now.toISOString(),
          data: { added: d.added, changed: d.changed, removed: d.removed, ...(standIns.length ? { standIns } : {}), source: SOURCE_URL },
        },
      ]
    : [];
  return { feed, rows: rows.length, sections, changed: true, first: false, diff: d, events: [...dupEvents, ...events], ...held };
}

async function publishFeed(
  deps: { feed?: Store; priv: Store; meter?: Meter; log?: (s: string) => void },
  rows: Row[],
  sha: string,
  now: Date,
): Promise<InSeasonResult["feed"]> {
  // (T994 #4) absent, or another format, is a first feed; a failed read or a body that does not parse THROWS (readStored):
  // read as "first run" it restamped every changedAt, dropped the removed history and skipped the links guard below
  let prev = await readStored<InSeasonFeed>(deps.feed!, "index.json");
  if (prev && prev.format !== FEED_FORMAT) prev = null;
  // (T520) the true matched / unmatched counts: the curated links beside this file. Unreadable links are a FAILED run
  // (shown on the status page), never a feed claiming every row unmatched
  // (T609 W14) a MISSING links file once a feed has been published is a failed run too: published, every notice would
  // read "not on the map yet" and none on its water
  // (T1690) "did the page move" is asked of the PUBLISHED feed, never of the private snapshot: that one is saved last, so
  // after a failed save the next run read the amended notice again as unchanged and dropped its old words
  const moved = !prev || prev.pageHash !== sha;
  const linksText = await deps.feed!.get("matches.json");
  if (linksText === null && prev) throw new SourceError("parse", "in-season: feeds/inseason/matches.json is missing (the curated links); nothing written. Sync it: deploy/staging/sync-inputs.sh", "inseason-links");
  const doc = buildFeed(rows, prev, now.toISOString(), sha, moved, matchedWaters(linksText));
  // (T1690) a notice linked to its water, or dated by hand, after its page was read: the page has not moved, and a phone
  // that is not woken for it learns of the closure only when the app is opened
  doc.linksHash = linksHash(linksText, doc.rows);
  const linked = !!prev?.linksHash && prev.linksHash !== doc.linksHash;
  // (T549 item 7) written by EVERY run that read the page, so `fetchedAt` is when the Province's page was last CHECKED
  // (it was skipped while unchanged, under a 20 h heartbeat: the app's age line sat on the daily write). One small put a run.
  await deps.feed!.put("index.json", JSON.stringify(doc), { contentType: "application/json", cacheControl: "public, max-age=300, stale-while-revalidate=3600" });
  const standIns: StandIn[] = doc.rows.filter((r) => r.reworded || r.adrift)
    .map((r) => ({ row: { section: r.section, water: r.water, change: r.change, effective: r.effective }, kept: !!r.was }));
  const n = (s: string) => doc.rows.filter((r) => r.status === s).length;
  return { rows: doc.rows.length, unmatched: doc.matching.unmatched, new: n("new"), changed: n("changed"), removed: doc.removed.length, moved: moved && prev !== null, linked, standIns };
}

/** (T1690) what the curated links say of the notices on the page: the waters and the hand-set dates a phone reads. */
function linksHash(text: string | null, rows: readonly FeedRow[]): string {
  const all = text === null ? {} : (JSON.parse(text) as { notices: Record<string, { waters?: object; from?: string; to?: string }> }).notices;
  return contentHash(JSON.stringify(rows.flatMap((r) => (r.was ? [r.id, r.was] : [r.id])).sort().map((id) => [id, all[id]?.waters, all[id]?.from, all[id]?.to])));
}

// ── the published feed (owner 2026-10-28): feeds/inseason/index.json ───────────────────────────────────────────────
//
// FORMAT `inseason-feed/1` (recommended; the owner had not designed one):
//   { format, fetchedAt (this run), changedAt (the page's content last changed), source, pageHash,
//     matching: { method: null | "<how>", matched, unmatched }        — matching to waters is a SEPARATE, optional step
//     rows: [ {
//       id            (T520) the CONTENT: hash of region + water + the change's normalised text (`rowId`) — never the
//                     row's position, so a row inserted above another cannot move a curated match onto it. An amended
//                     notice is a new id (unmatched until re-matched: the app lists it "not on the map yet")
//       region        "1" … "8", "7A", "7B", or "provincial";  section: the heading as printed
//       water         as printed;  waters: [] the matched registry item ids, from the curated links beside this file
//                     (`matches.json`, `INSEASON_LINKS_FORMAT`; empty = unmatched; matched: false)
//       effective     verbatim;  from / to: ISO dates when the effective cell reads ("July 4, 2025 to August 31, 2025"),
//                     else null (to null = no end printed)
//       change        verbatim (the authority)
//       parsed        only what reads confidently: kinds (closure | release | limit | bait | gear | licence | rescind |
//                     clarification), species (names as printed, lower case), dailyQuota, window (one printed date
//                     range in the text, as {from_month, from_day, to_month, to_day}); absent when nothing does
//       status        new | changed | unchanged — against the page version before the last change;  previous: the old
//                     change/effective when changed (an amended text: the row of the same region + water it replaced)
//       was           (T2115) the id of the linked notice this one stands for while it has no link of its own: the app keeps it
//                     on that one's waters. `reworded`: its words changed too, so its page says "Updated" (else only the id moved).
//                     `matched` stays false, so the owner still has it to match
//       adrift        (T2115) true: a linked notice of its water was replaced and nobody can tell by which row (`pairs`)
//       firstSeen, changedAt
//     } ],
//     removed: [ { id, region, water, change, effective, removedAt } ]   — rows gone from the page, kept 30 days
//   }
// (T675) A row whose ID moved while its content stayed (a re-key) is the same notice: not "changed", not in `removed`,
// its firstSeen kept.
// Unmatched rows publish (flagged by `matched: false`); the app decides how to show a row with no water.
import { readDates } from "./dfo/dates";
import { localDate } from "../../../packages/core/src/day";

export const FEED_FORMAT = INSEASON_FEED_FORMAT;   // (T556) the app's reader constant, generated (feedFormats.generated.ts)
const REMOVED_KEEP_MS = 30 * 86_400_000;
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

export interface FeedRow {
  id: string;
  region: string;
  section: string;
  water: string;
  waters: string[];
  matched: boolean;
  effective: string;
  from: string | null;
  to: string | null;
  change: string;
  parsed?: { kinds: string[]; species?: string[]; dailyQuota?: number; window?: unknown };
  status: "new" | "changed" | "unchanged";
  previous?: { change: string; effective: string };
  was?: string;
  reworded?: true;
  adrift?: true;
  firstSeen: string;
  changedAt: string;
}
export interface InSeasonFeed {
  format: typeof FEED_FORMAT;
  /** (T676 item 2) the oldest app that reads this format (FEED_MIN_APP, one table with the Python's) */
  minAppVersion: string;
  fetchedAt: string;
  changedAt: string;
  source: string;
  pageHash: string;
  /** (T1690) the curated links of these rows as last published (`linksHash`); absent in a feed from before */
  linksHash?: string;
  matching: { method: string | null; matched: number; unmatched: number };
  rows: FeedRow[];
  removed: (Pick<FeedRow, "id" | "region" | "water" | "change" | "effective"> & { removedAt: string })[];
}

export function regionOf(section: string): string {
  const m = /^Region\s+(\d[AB]?)\b/i.exec(section);
  return m ? m[1]!.toUpperCase() : /provincial/i.test(section) ? "provincial" : section;
}

/** the days of a month (0 = January) of a year */
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
/** "July 4, 2025" → "2025-07-04" (also "Sept 16, 2025", "Aug. 1 2025") */
function isoDate(s: string): string | null {
  const m = /^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(s.trim());
  if (!m) return null;
  const w = m[1]!.toLowerCase();
  const i = w.length >= 3 ? MONTHS.findIndex((x) => x.startsWith(w)) : -1;
  const d = Number(m[2]);
  if (i < 0 || d < 1 || d > daysIn(Number(m[3]), i)) return null; // (T1690) June 31 is no date
  return `${m[3]}-${String(i + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
/** (T548) An effective cell's dates. Two sides: each side that reads is kept ("April 1, 2027 until further notice" keeps
 *  its start, so a future-dated notice is not shown at once); a start with no year takes the end's ("July 30 to
 *  September 15, 2026"), or the year before when that puts it after the end (T1690: "November 1 to March 31, 2027"). A
 *  range printed backwards, each side with its year, is no date (T1690): read as printed it hid the notice for good. A cell
 *  that yields no date at all is said to the owner (`undatedEvent`). */
export function effectiveDates(s: string): { from: string | null; to: string | null } {
  const parts = s.split(/\s+(?:to|-|–|until)\s+/i);
  if (parts.length === 2) {
    const b = isoDate(parts[1]!);
    const start = parts[0]!.trim(), printed = isoDate(start);
    if (!b) return { from: printed, to: null };
    if (printed) return printed > b ? { from: null, to: null } : { from: printed, to: b };
    const end = Number(b.slice(0, 4)), same = isoDate(`${start}, ${end}`);
    // the start's own day decides, not whether that year has it ("February 29 to March 31, 2028")
    return { from: same && same > b ? isoDate(`${start}, ${end - 1}`) : same, to: b };
  }
  return { from: isoDate(s), to: null };
}

/** (T548) the rows whose effective cell is printed but yields no date: said to the owner ONCE per set (keyed by them),
 *  so each gets a curated `effective` — such a row is otherwise in force from the day it appears */
export function undatedEvent(rows: readonly Row[], at: string): FeedEvent[] {
  const bad = rows.filter((r) => r.effective.trim() !== "" && (() => {
    const d = effectiveDates(r.effective);
    return d.from === null && d.to === null;
  })());
  if (!bad.length) return [];
  return [{
    key: `inseason-undated:${contentHash(JSON.stringify(bad))}`, kind: "inseason",
    title: `${bad.length} in-season ${bad.length === 1 ? "row has" : "rows have"} an effective date the feed cannot read (shown as in force now)`,
    text: `${bad.map((r) => `${r.section} · ${r.water} — effective "${r.effective}"`).join("\n")}\n\nGive each a curated \`effective\` in data/curated/inseason/notice_waters.json.\n\nSource: ${SOURCE_URL}`,
    at, data: { undated: bad, source: SOURCE_URL },
  }];
}

/** (T1690) a side of an effective cell that names a day its month does not have ("September 31, 2026", "June 31") */
function noSuchDay(s: string): string | null {
  for (const side of s.split(/\s+(?:to|-|–|until)\s+/i)) {
    const m = /^([A-Za-z]{3,})\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/.exec(side.trim());
    const i = m ? MONTHS.findIndex((x) => x.startsWith(m[1]!.toLowerCase())) : -1;
    if (i >= 0 && (Number(m![2]) < 1 || Number(m![2]) > daysIn(m![3] ? Number(m![3]) : 2028, i))) return side.trim();
  }
  return null;
}
/** (T1690) the rows whose effective cell reads on one side and names a day that does not exist on the other: the app shows
 *  them by the side it reads ("July 1, 2026 to September 31, 2026" with no end). Told ONCE per set. A cell with no date
 *  left at all is `undatedEvent`'s. */
export function noSuchDayEvent(rows: readonly Row[], at: string): FeedEvent[] {
  const bad = rows.flatMap((r) => {
    const day = noSuchDay(r.effective), d = effectiveDates(r.effective);
    return day && (d.from || d.to) ? [{ ...r, day, shown: d.from ? `from ${d.from} with no end` : `now, until ${d.to}` }] : [];
  });
  if (!bad.length) return [];
  return [{
    key: `inseason-nosuchday:${contentHash(JSON.stringify(bad))}`, kind: "inseason",
    title: `${bad.length} in-season ${bad.length === 1 ? "row prints" : "rows print"} a date that does not exist`,
    text: `${bad.map((r) => `${r.section} · ${r.water} — effective "${r.effective}": there is no "${r.day}". The app shows it ${r.shown}.`).join("\n")}\n\nGive each a curated \`effective\` in data/curated/inseason/notice_waters.json.\n\nSource: ${SOURCE_URL}`,
    at, data: { noSuchDay: bad, source: SOURCE_URL },
  }];
}

/** (T1763) the rows that print two dates and read as one only ("November 15, 2026 to March 31", "... to March 31, 2027
 *  inclusive", "from November 15, 2026 to ..."): the app shows them by the side it reads, so one can stay in force after
 *  its end, or be in force before its start. Told ONCE per set, without the rows the owner dated by hand (`dated`). "until further
 *  notice" is a printed open end and "immediately" a printed start; a day that does not exist is `noSuchDayEvent`'s, a cell with no date left `undatedEvent`'s. */
export function halfDatedEvent(rows: readonly Row[], at: string, dated: ReadonlySet<string> = new Set()): FeedEvent[] {
  const ids = rowIdsOf(rows);
  const bad = rows.flatMap((r, i) => {
    const parts = r.effective.trim().split(/\s+(?:to|-|–|until)\s+/i), d = effectiveDates(r.effective);
    if (dated.has(ids[i]!) || parts.length !== 2 || !!d.from === !!d.to || noSuchDay(r.effective)) return [];
    if (d.from ? /^further notice\b/i.test(parts[1]!) : /^(?:effective\s+)?immediately$/i.test(parts[0]!)) return [];
    return [{ ...r, unread: (d.from ? parts[1]! : parts[0]!).trim(), shown: d.from ? `from ${d.from} with no end` : `now, until ${d.to}` }];
  });
  if (!bad.length) return [];
  return [{
    key: `inseason-halfdated:${contentHash(JSON.stringify(bad))}`, kind: "inseason",
    title: `${bad.length} in-season ${bad.length === 1 ? "row prints" : "rows print"} two dates and the feed can read only one`,
    text: `${bad.map((r) => `${r.section} · ${r.water} — effective "${r.effective}": "${r.unread}" cannot be read. The app shows it ${r.shown}.`).join("\n")}\n\nGive each a curated \`effective\` in data/curated/inseason/notice_waters.json.\n\nSource: ${SOURCE_URL}`,
    at, data: { halfDated: bad, source: SOURCE_URL },
  }];
}

/** (T1690) the notices the owner dated by hand whose printed date the Province has changed since: the app has gone back to
 *  the page's date (core `inSeasonHandDateStands`). Told ONCE per set. */
export function handDateEvent(rows: readonly Row[], links: string | null, at: string): FeedEvent[] {
  const ids = rowIdsOf(rows), byHand = handDates(links);
  const bad = rows.flatMap((r, i) => {
    const h = byHand.get(ids[i]!);
    return h && !inSeasonHandDateStands(h, r.effective) ? [{ ...r, was: String(h.printed), by: `${h.from ?? "…"} to ${h.to ?? "no end"}` }] : [];
  });
  if (!bad.length) return [];
  return [{
    key: `inseason-handdate:${contentHash(JSON.stringify(bad))}`, kind: "inseason",
    title: `The Province changed the date of ${bad.length} in-season ${bad.length === 1 ? "notice" : "notices"} you had dated by hand`,
    text: `${bad.map((r) => `${r.section} · ${r.water} — the page now prints "${r.effective}", before "${r.was}". Your date (${r.by}) is no longer used; the app uses the page's.`).join("\n")}\n\nIf the page's date is not enough, give each a new curated \`effective\` in data/curated/inseason/notice_waters.json.\n\nSource: ${SOURCE_URL}`,
    at, data: { handDates: bad, source: SOURCE_URL },
  }];
}

/** (T1167) a date in a notice's text: "July 30", "Sept 15", "31 August" */
const MONTH_WORD = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?";
const DATE_IN_TEXT = new RegExp(`\\b${MONTH_WORD}\\s+\\d{1,2}\\b|\\b\\d{1,2}\\s+${MONTH_WORD}(?![a-z])`);
/** (T1167) why a text that prints dates has no one range the app reads (two ranges, or a form `parseChange` refuses) */
export const NOT_ONE_RANGE = "its text prints dates the feed does not read as one range";

/** (T1167) the notices whose text prints a range the app cannot date (core `inSeasonDating`, the app's own rule: never a
 *  copy), or dates the feed reads as no one range: shown until the page drops them, never ended by a guess — said to the
 *  owner ONCE per set (keyed by them), so each gets a curated `effective`. A rescind's or a clarification's quoted dates
 *  are not its own. */
export function undatableEvent(rows: readonly Row[], at: string, dated: ReadonlySet<string> = new Set()): FeedEvent[] {
  const ids = rowIdsOf(rows);
  const bad = rows.flatMap((r, i) => {
    if (dated.has(ids[i]!)) return []; // (T1353) the owner dated it (curated from / to in the published links)
    const parsed = parseChange(r.change);
    if (parsed?.kinds.includes("rescind") || parsed?.kinds.includes("clarification")) return [];
    const d = inSeasonDating({ ...effectiveDates(r.effective), parsed });
    const why = d.kind === "unreadable" ? d.why : !parsed?.window && DATE_IN_TEXT.test(r.change) ? NOT_ONE_RANGE : null;
    return why ? [{ section: r.section, water: r.water, change: r.change, effective: r.effective, why }] : [];
  });
  if (!bad.length) return [];
  return [{
    key: `inseason-undatable:${contentHash(JSON.stringify(bad))}`, kind: "inseason",
    title: `${bad.length} in-season ${bad.length === 1 ? "notice prints a range" : "notices print ranges"} the app cannot date (shown until the page drops ${bad.length === 1 ? "it" : "them"})`,
    text: `${bad.map((r) => `${r.section} · ${r.water} — "${r.change}"${r.effective ? ` (effective ${r.effective})` : ""}: ${r.why}`).join("\n")}\n\nGive each a curated \`effective\` in data/curated/inseason/notice_waters.json.\n\nSource: ${SOURCE_URL}`,
    at, data: { undatable: bad, source: SOURCE_URL },
  }];
}

/** (T1167) a range in a notice's text. A bare day ends one only when it is a day: never a time of day ("to 11:59 pm September
 *  15", "12 noon") nor a day whose month follows it ("July 30 - 31 August"): such a text reads as no range, never a wrong one */
const RANGE_IN_TEXT = "\\b([A-Z][a-z]+\\.?\\s+\\d{1,2})\\s*(?:to|-|–)\\s*([A-Z][a-z]+\\.?\\s+\\d{1,2}|\\d{1,2}(?![\\d:])(?!\\s*(?:[AaPp]\\.?[Mm]\\b|noon\\b|midnight\\b))(?!\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*))\\b";
/** (T1690) "Exempt from spring closure (April 1 to June 14)", "Exemption from the spring closure, April 1 to June 14": the range of the
 *  rule it lifts. Not "exempt from June 1 to June 30", nor "exempt from spring closure, no fishing July 30 to September 15": its own */
const LIFTED_RANGE = new RegExp(`\\b[Ee]xempt(?:ion|ed)?\\s+from\\s+(?!${RANGE_IN_TEXT})[^.;,]*?(?:,\\s*)?${RANGE_IN_TEXT}`);
/** (T1690) "... during the spring closure (April 1 to June 14)": the range that says when a closure it names is */
const NAMED_CLOSURE_RANGE = new RegExp(`\\bclosures?\\s*[("“]\\s*${RANGE_IN_TEXT}`, "i");
/**
 * (T1690) Is a text's one range ANOTHER rule's: that of a closure it lifts or only names? Read as the notice's own, it ended a
 * lasting change on the closure's last day. A notice that closes the water itself keeps a closure's range: its own. The owner is
 * still told of such a notice once (`undatableEvent`: it prints dates and has no range of its own), so each is looked at.
 */
const othersRange = (text: string, kinds: readonly string[]): boolean =>
  LIFTED_RANGE.test(text) || (!kinds.includes("closure") && NAMED_CLOSURE_RANGE.test(text));

/** the end of a sentence or a clause, not the full stop of "St. Mary River" or "Mt. Currie" */
const SENTENCE_END = /;\s+|(?<!\b(?:St|Ste|Mt|Hwy|Ft|Pt|Cr|Rd|Dr|No|Approx|[A-Z]))\.\s+(?=[A-Z])/;
const RULE_WORDS = /\bno fishing\b|\bclosed\b|\bcatch and release\b|\bnon-retention\b|\bdaily quota\b|\b\d+\s+per day\b|\bbait ban\b|\bno (?:natural )?bait\b|\bfly fishing only\b|\bbarbless\b|\bsingle hook\b/i;
/** "January 1 to March 31, extended to April 30": the range printed is not the one in force */
const EXTENDED_RANGE = new RegExp(`${RANGE_IN_TEXT}[^.;]*\\bextended\\b[^.;]*(?:${DATE_IN_TEXT.source})`);
/**
 * (T1966) Is a text's one range only ONE OF ITS RULES'? "No fishing upstream, November 1 to August 31. No fishing downstream.": read as the
 * whole notice's, the range took the lasting closure off the page with the dated one. Two closures in the text, or a rule in another sentence than the range's own.
 */
const onePartsRange = (text: string): boolean => {
  if (EXTENDED_RANGE.test(text) || (text.match(/\bno fishing\b/gi) ?? []).length > 1) return true;
  const parts = text.split(SENTENCE_END), dated = new RegExp(RANGE_IN_TEXT);
  return parts.some((p) => dated.test(p) && RULE_WORDS.test(p)) && parts.some((p) => !dated.test(p) && RULE_WORDS.test(p));
};

/** (T2115) what a notice does first (closure, release, limit …); "" when it does not read */
const kindOf = (change: string): string => parseChange(change)?.kinds[0] ?? "";

const SPECIES = ["steelhead", "rainbow trout", "bull trout", "lake trout", "cutthroat trout", "brook trout", "dolly varden", "kokanee", "whitefish", "burbot", "salmon", "trout", "char"];
/** only what reads confidently; undefined when nothing does */
export function parseChange(text: string): FeedRow["parsed"] | undefined {
  const t = text.toLowerCase();
  const kinds: string[] = [];
  if (/^rescind/.test(t)) kinds.push("rescind");
  else if (/^clarification\b/.test(t)) kinds.push("clarification");
  else {
    if (/\bno fishing\b/.test(t)) kinds.push("closure");
    if (/\bcatch and release\b|\bnon-retention\b/.test(t)) kinds.push("release");
    if (/\bdaily quota\b|\b\d+\s+per day\b/.test(t)) kinds.push("limit");
    if (/\bbait ban\b|\bno (?:natural )?bait\b/.test(t)) kinds.push("bait");
    if (/\bfly fishing only\b|\bbarbless\b|\bsingle hook\b/.test(t)) kinds.push("gear");
  }
  if (/\bclassified (?:waters? )?licen[cs]e\b|\bclass i{1,2} water\b/.test(t) && !kinds.includes("licence")) kinds.push("licence");
  if (!kinds.length) return undefined;
  const out: NonNullable<FeedRow["parsed"]> = { kinds };
  const found: string[] = [];
  for (const sp of SPECIES) if (new RegExp(`\\b${sp}\\b`).test(t) && !found.some((f) => f.includes(sp))) found.push(sp);
  if (found.length) out.species = found;
  const q = /daily quota\s*=\s*(\d+)/.exec(t) ?? /\b(\d+)\s+per day\b/.exec(t);
  if (q && kinds.includes("limit")) out.dailyQuota = Number(q[1]);
  const ranges = [...text.matchAll(new RegExp(RANGE_IN_TEXT, "g"))];
  if (ranges.length === 1 && !othersRange(text, kinds) && !onePartsRange(text)) {
    const r = readDates(`${ranges[0]![1]} to ${ranges[0]![2]}`);
    if (r.kind === "ok" && r.ranges.length === 1) out.window = r.ranges[0];
  }
  return out;
}

/** the rows → the feed, against the previously published feed */
/** (T520) the words as the id reads them: TYPOGRAPHY IS NOT A NEW NOTICE — Unicode compatibility forms (NFKC), curly
 *  quotes and primes, en / em dashes and minus, non-breaking and repeated spaces, and case all fold. */
export const changeKey = (s: string): string => s.normalize("NFKC")
  .replace(/[\u2018\u2019\u201A\u201B\u2032\u0060\u00B4]/g, "'").replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
  .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, "-")
  .replace(/\s+/g, " ").trim().toLowerCase();
/** (T520) A ROW'S ID IS ITS CONTENT: region + water + the change's text (not its position). `effective` joins the key
 *  ONLY for rows that share the other three (`buildFeed` says when), so a date change alone keeps a lone row's id. */
export function rowId(region: string, water: string, change: string, effective: string | null = null): string {
  const k = `${region}\u0000${changeKey(water)}\u0000${changeKey(change)}`;
  return `is-${contentHash(effective === null ? k : `${k}\u0000${changeKey(effective)}`).slice(0, 12)}`;
}

/** (T520) The curated links' matched waters per row id (`matches.json`, the app's `INSEASON_LINKS_FORMAT` — one constant,
 *  so the worker cannot fall behind a format bump again, as it did at T517's /3): what fills `waters`. */
export type MatchedWaters = ReadonlyMap<string, readonly string[]>;
interface HandDate { from?: string; to?: string; printed?: string }
/** (T1353) the curated links' own dates by row id (the owner's `from` / `to`, as the app reads them); null text = none. */
function handDates(text: string | null): ReadonlyMap<string, HandDate> {
  if (text === null) return new Map();
  matchedWaters(text); // the same format guard: another format throws
  const j = JSON.parse(text) as { notices: Record<string, HandDate> };
  return new Map(Object.entries(j.notices).filter(([, n]) => typeof n?.from === "string" || typeof n?.to === "string"));
}
/** (T1353) the row ids the owner dated; (T1690) less those of `rows` whose printed date the Province changed since. */
export function curatedDated(text: string | null, rows: readonly Row[] = []): ReadonlySet<string> {
  const ids = rowIdsOf(rows), now = new Map(rows.map((r, i) => [ids[i]!, r.effective]));
  return new Set([...handDates(text)].filter(([id, h]) => !now.has(id) || inSeasonHandDateStands(h, now.get(id))).map(([id]) => id));
}
export function matchedWaters(text: string | null): MatchedWaters | null {
  if (text === null) return null;
  const j = JSON.parse(text) as { format?: string; notices?: Record<string, { waters?: Record<string, unknown> }> };
  if (j?.format !== INSEASON_LINKS_FORMAT || !j.notices || typeof j.notices !== "object")
    throw new Error(`in-season: matches.json is ${String(j?.format)}, not ${INSEASON_LINKS_FORMAT}`);
  return new Map(Object.entries(j.notices).map(([id, n]) => [id, Object.keys(n?.waters ?? {}).sort()] as const));
}

/** (T520) A ROW PRINTED TWICE — identical in section, water, change and dates — is ONE notice: collapsed to its first
 *  copy (`dups` names each collapsed row once), never a failed run (a page glitch must not stop the feed). */
export function collapseDuplicates(rows: Row[]): { rows: Row[]; dups: Row[] } {
  const seen = new Set<string>(), out: Row[] = [], dups: Row[] = [];
  for (const r of rows) {
    const k = `${r.section}\u0000${r.water}\u0000${r.change}\u0000${r.effective}`;
    if (seen.has(k)) { if (!dups.some((d) => `${d.section}\u0000${d.water}\u0000${d.change}\u0000${d.effective}` === k)) dups.push(r); continue; }
    seen.add(k);
    out.push(r);
  }
  return { rows: out, dups };
}

/** (T520) each row's id; `effective` joins only for rows sharing region + water + change. Rows already collapsed. */
export function rowIdsOf(rows: readonly Row[]): string[] {
  const keyOf = (r: Row) => `${regionOf(r.section)}\u0000${changeKey(r.water)}\u0000${changeKey(r.change)}`;
  const n = new Map<string, number>();
  for (const r of rows) n.set(keyOf(r), (n.get(keyOf(r)) ?? 0) + 1);
  return rows.map((r) => rowId(regionOf(r.section), r.water, r.change, n.get(keyOf(r))! > 1 ? r.effective : null));
}

export function buildFeed(rows: Row[], prev: InSeasonFeed | null, now: string, pageHash: string, pageChanged: boolean,
                          matched: MatchedWaters | null = null): InSeasonFeed {
  const prevById = new Map((prev?.rows ?? []).map((r) => [r.id, r] as const));
  rows = collapseDuplicates(rows).rows;
  // rows sharing region + water + change are told apart by their dates. Rows that would still share an id yet differ
  // in some field as printed (spacing, typography) are refused (a failed run, reported) — never told apart by position
  const keyOf = (r: Row) => `${regionOf(r.section)}\u0000${changeKey(r.water)}\u0000${changeKey(r.change)}`;
  const same = new Map<string, Row[]>();
  for (const r of rows) same.set(keyOf(r), [...(same.get(keyOf(r)) ?? []), r]);
  for (const g of same.values())
    if (g.length > 1 && new Set(g.map((r) => changeKey(r.effective))).size < g.length)
      throw new SourceError("parse", `in-season: ${g.length} rows of ${g[0]!.water} (${regionOf(g[0]!.section)}) differ only `
        + "in how they are printed, so they would share an id — nothing written", "inseason-page");
  const ids = rowIdsOf(rows);
  const idSet = new Set(ids);
  // (T675) A RE-KEY IS NOT A CHANGE AND NOT A REMOVAL: a row gone under one id whose content (region, water, change,
  // effective — as the id reads them) is a live row under another id is the same notice (the id scheme moved, as at
  // T520, or a sibling row left and the date dropped out of the id). It carries its firstSeen, changedAt and status
  // to the new id and adds nothing to `removed`.
  const content = (region: string, water: string, change: string, effective: string) =>
    `${region}\u0000${changeKey(water)}\u0000${changeKey(change)}\u0000${changeKey(effective)}`;
  const gone = new Map<string, FeedRow[]>();
  for (const p of prev?.rows ?? [])
    if (!idSet.has(p.id)) gone.set(content(p.region, p.water, p.change, p.effective), [...(gone.get(content(p.region, p.water, p.change, p.effective)) ?? []), p]);
  const rekeyed = rows.map((r, i) => prevById.has(ids[i]!) ? undefined : gone.get(content(regionOf(r.section), r.water, r.change, r.effective))?.shift());
  const rekeyedIds = new Set(rekeyed.flatMap((p) => (p ? [p.id] : [])));
  const live = new Set(rows.map((r) => content(regionOf(r.section), r.water, r.change, r.effective)));
  // (T2115) the linked notice whose waters a row without its own link keeps
  const linked = (id: string | undefined) => (id !== undefined && matched?.get(id)?.length ? id : undefined);
  const placeOf = (region: string, water: string) => `${region}\u0000${water.toLowerCase()}`;
  const came = new Map<string, number[]>();
  rows.forEach((r, i) => { const k = placeOf(regionOf(r.section), r.water); if (!prevById.has(ids[i]!) && !rekeyed[i]) came.set(k, [...(came.get(k) ?? []), i]); });
  // an amended notice: a new id where a row of the same region + water left the page in this reading
  const replaced = new Map<string, FeedRow[]>();
  for (const p of prev?.rows ?? [])
    if (!idSet.has(p.id) && !rekeyedIds.has(p.id)) replaced.set(`${p.region}\u0000${p.water.toLowerCase()}`, [...(replaced.get(`${p.region}\u0000${p.water.toLowerCase()}`) ?? []), p]);
  // (T2115) WHICH NEW ROW STANDS FOR WHICH OLD ONE: the only one that left and the only one that came for a water, else the only one
  // each of a kind (a closure and a closure, beside a new limit). Where that leaves a linked notice, the rows that may be it are `adrift`
  const pairs = new Map<number, FeedRow>(), adrift = new Set<number>();
  for (const [k, olds] of replaced) {
    const news = came.get(k) ?? [];
    if (olds.length === 1 && news.length === 1) pairs.set(news[0]!, olds[0]!);
    else for (const p of olds) {
      const kind = kindOf(p.change), like = news.filter((i) => kindOf(rows[i]!.change) === kind);
      if (kind && like.length === 1 && olds.filter((o) => kindOf(o.change) === kind).length === 1) pairs.set(like[0]!, p);
    }
    const paired = new Set(pairs.values()), rest = olds.filter((p) => !paired.has(p));
    replaced.set(k, rest);
    if (rest.some((p) => p.adrift || (linked(p.id) ?? linked(p.was)))) for (const i of news) if (!pairs.has(i)) adrift.add(i);
  }
  for (const [i, p] of pairs) if (p.adrift) adrift.add(i);
  const out: FeedRow[] = rows.map((r, i) => {
    const region = regionOf(r.section);
    const id = ids[i]!;
    const was = prevById.get(id) ?? rekeyed[i];
    const same = was && was.change === r.change && was.effective === r.effective;
    const amended = !was ? pairs.get(i) ?? replaced.get(placeOf(region, r.water))?.shift() : undefined;
    const stands = linked(id) ? undefined : was ?? pairs.get(i);
    const heir = stands && (linked(stands.id) ?? linked(stands.was));
    const reworded = heir && (!was || (!linked(was.id) && was.reworded));
    const lost = !linked(id) && !heir && (was ? was.adrift : adrift.has(i));
    const { from, to } = effectiveDates(r.effective);
    const parsed = parseChange(r.change);
    let status: FeedRow["status"];
    let previous: FeedRow["previous"];
    if (amended) {
      status = "changed";
      previous = { change: amended.change, effective: amended.effective };
    } else if (!was) status = prev ? "new" : "unchanged";
    else if (!same) {
      status = "changed";
      previous = { change: was.change, effective: was.effective };
    } else if (pageChanged) status = "unchanged";
    else {
      status = was.status; // the page did not move: the last change's statuses stand
      previous = was.previous;
      // (T675) a feed written before the re-key rule holds "changed" rows whose `previous` IS their text: no change
      if (previous && content(region, r.water, previous.change, previous.effective) === content(region, r.water, r.change, r.effective)) {
        status = "unchanged";
        previous = undefined;
      }
    }
    return {
      id, region, section: r.section, water: r.water, waters: [...(matched?.get(id) ?? [])], matched: !!matched?.get(id)?.length,
      effective: r.effective, from, to, change: r.change, ...(parsed ? { parsed } : {}), status, ...(previous ? { previous } : {}), ...(heir ? { was: heir } : {}), ...(reworded ? { reworded: true as const } : {}), ...(lost ? { adrift: true as const } : {}),
      firstSeen: was?.firstSeen ?? now, changedAt: was && same ? was.changedAt : now,
    };
  });
  const removed = [
    // (T675) an entry whose content is live was a re-key recorded as a removal: the notice never left the page
    ...(prev?.removed ?? []).filter((r) => !idSet.has(r.id) && !live.has(content(r.region, r.water, r.change, r.effective))
      && Date.parse(now) - Date.parse(r.removedAt) < REMOVED_KEEP_MS),
    ...(prev?.rows ?? []).filter((r) => !idSet.has(r.id) && !rekeyedIds.has(r.id)).map((r) => ({ id: r.id, region: r.region, water: r.water, change: r.change, effective: r.effective, removedAt: now })),
  ];
  const matchedN = out.filter((r) => r.matched).length;
  return {
    format: FEED_FORMAT, minAppVersion: FEED_MIN_APP.inseasonFeed, fetchedAt: now, changedAt: pageChanged || !prev ? now : prev.changedAt, source: SOURCE_URL, pageHash,
    matching: { method: matched ? "curated" : null, matched: matchedN, unmatched: out.length - matchedN }, rows: out, removed,
  };
}
