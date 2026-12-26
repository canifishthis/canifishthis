// T627 (owner 2026-11-10/11), T1650 (owner 2026-12-22): THE DAILY DIGEST, EASY TO READ. It opens with a numbered list of
// what the owner must do (src/need.ts says what needs him), then the details of each: a problem report as a short block
// (what and where, the reporter's words trimmed, when in B.C. time and on which build, the id last), a new error kind as
// one entry (message, screen, build, count), every other kind exactly as its own email says it (src/email.ts
// `sectionFor`). What needs nothing comes last, short. With nothing to do it is the week's news.
//
// NOTHING IS DROPPED UNSAID. Words cut short say how many more there are; a block names what else the full report
// holds and where to read it (Review app → Reports; GET /crashes); past MAX_LINES_PER_KIND (T609) a line counts the
// rest; an event of a kind this file does not know still gets its section.
import { bcStampWords } from "../../../packages/core/src/day";
import { JOB_NAME, MAX_LINES_PER_KIND, renderDaily, sectionFor, type Item, type Rendered, type RenderCtx, type Section } from "./email";
import type { EventKind, FeedEvent } from "./events";
import { feedOf, lastedMs, needOf } from "./need";

/** the order of a digest: what people said first, then what broke, then the feeds, then the rest as before */
export const DIGEST_ORDER: readonly EventKind[] = ["report", "crash", "health", "dfo", "inseason", "hydat", "runtiming", "synopsis", "stocking", "roster", "skill", "card"];
/** a reporter's words in a block: about three lines of the plain text */
export const WORDS_MAX = 240;
/** an error's message in its entry */
export const MESSAGE_MAX = 140;
const REPORTS_WHERE = "Review app → Reports (Sync)";
const CRASHES_WHERE = "GET /crashes (Bearer RUN_TOKEN)";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const DEFAULT_CTX: RenderCtx = { env: "staging", statusUrl: null };

/** `s` on one line, cut at a word within `max` characters; `more` = the words left out (0: whole) */
export function trimWords(s: string, max: number): { text: string; more: number } {
  const words = s.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  let text = "";
  let used = 0;
  for (const w of words) {
    if (used && text.length + 1 + w.length > max) break;
    text += (used ? " " : "") + w;
    used++;
  }
  // one unbroken run longer than `max`: cut it, and count it as left out in part
  if (text.length > max) return { text: text.slice(0, max), more: words.length - used + 1 };
  return { text, more: words.length - used };
}
/** an instant in B.C. words ("Nov 9, 11:04 a.m. PT"); a stamp that does not parse is shown as it is */
const when = (iso: unknown): string => (typeof iso === "string" && !Number.isNaN(Date.parse(iso)) ? bcStampWords(Date.parse(iso)) : String(iso ?? "?"));

function reportItem(e: FeedEvent): Item {
  const d = e.data as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  const id = e.key.replace(/^report:/, "");
  if (!d?.id) {
    // queued before T627 (no fields): its title's head, its whole text trimmed the same way
    const t = trimWords(e.text, WORDS_MAX);
    return { name: e.title.split(" — ")[0], text: t.more ? `${t.text}…` : t.text, note: `told ${when(e.at)}`,
             tail: `${t.more ? `Not shown here: ${plural(t.more, "more word")}. Full report: ${REPORTS_WHERE}. ` : ""}id ${id}` };
  }
  const t = trimWords(String(d.words ?? ""), WORDS_MAX);
  const left = [t.more ? plural(t.more, "more word") : null, ...(d.also ?? [])].filter(Boolean);
  return {
    name: `${d.reason}: ${d.where}`,
    text: `“${t.text}${t.more ? "…" : ""}”`,
    note: [when(d.received), d.day ? `looking at ${d.day}` : null, d.mode ? `map ${d.mode}` : null, `app ${d.app ?? "?"}${d.env ? ` (${d.env})` : ""}`, d.platform ?? "?", `release ${d.release ?? "?"}`]
      .filter(Boolean).join(" · "),
    tail: `${left.length ? `Not shown here: ${left.join(", ")}. Full report: ${REPORTS_WHERE}. ` : ""}Reply: ${d.reply} · id ${d.id}`,
  };
}

export function reportSection(events: FeedEvent[]): Section {
  const shown = events.slice(0, MAX_LINES_PER_KIND).map(reportItem);
  if (events.length > MAX_LINES_PER_KIND) shown.push({ text: `…and ${events.length - MAX_LINES_PER_KIND} more: ${REPORTS_WHERE}.` });
  return {
    heading: `Problem reports from the app: ${events.length}`,
    subject: `${plural(events.length, "problem report")} from the app`,
    todo: `Read ${plural(events.length, "problem report")}, then fix or dismiss ${events.length === 1 ? "it" : "each"}`,
    blocks: [{ items: shown }],
    steps: [{ text: `${REPORTS_WHERE}: each report in full, then fix or dismiss each.` }],
    why: "Someone used Report a problem in the app.",
  };
}

function crashItem(e: FeedEvent): Item {
  const d = e.data as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  const hash = e.key.replace(/^crash:/, "");
  // queued before T627 (no fields): the title is already "Name: message (platform, screen)"
  if (!d?.hash) return { name: e.title, note: `told ${when(e.at)} · stack and counts: ${CRASHES_WHERE} · id ${hash}` };
  const m = trimWords(`${d.name}: ${d.message}`, MESSAGE_MAX);
  return {
    name: m.more ? `${m.text}…` : m.text,
    // the one line: where, which build, how often
    note: [
      `${d.route} screen${d.pane ? ` (${d.pane})` : ""}`,
      `app ${(d.versions ?? []).join(", ") || d.app}`,
      d.platform,
      `${plural(d.count, "report")} so far${d.installs ? ` from ${plural(d.installs, "install")}` : ""}`,
      d.native ? "the system ended the app" : null,
      d.fatal ? "fatal" : null,
    ].filter(Boolean).join(" · "),
    tail: [
      m.more ? `Message cut: ${plural(m.more, "more word")}` : null,
      `first ${when(d.first)}`, d.env, `release ${d.release}`, `id ${d.hash}`,
    ].filter(Boolean).join(" · "),
  };
}

/** the new error kinds; the kinds that are not faults and the known ones seen again are news (`newsSection`) */
export function crashSection(events: FeedEvent[]): Section {
  const shown = events.slice(0, MAX_LINES_PER_KIND).map(crashItem);
  if (events.length > MAX_LINES_PER_KIND) shown.push({ text: `…and ${events.length - MAX_LINES_PER_KIND} more: ${CRASHES_WHERE}.` });
  return {
    heading: `New app errors: ${events.length}`,
    subject: plural(events.length, "new app error"),
    todo: `Look at ${plural(events.length, "new app error")}, then fix or ignore ${events.length === 1 ? "it" : "each"}`,
    blocks: [{ items: shown }],
    steps: [{ text: `Each error's stack and every report of it: ${CRASHES_WHERE}. Fix or ignore each.` }],
    why: "The app reported an error kind it had not reported before (Send crash reports, More → Data).",
  };
}

/** (T1650) news lines of one sort are one block, by the first part of their key */
const NEWS_GROUPS: Record<string, string> = {
  "card-failed": "Gauge share pictures that did not draw (each is tried again on the next run)",
  "crash-other": "App errors that are not faults (a lost connection, a crawler)",
  "crash-repeats": "App errors you already know, seen again",
};
/** "08JC001: put: …" lines → the stations, then each cause once */
function failedCards(e: FeedEvent): string {
  const rows = e.text.split("\n").map((l) => { const at = l.indexOf(": "); return at < 0 ? [l, ""] : [l.slice(0, at), l.slice(at + 2)]; });
  return `${e.key.split(":")[1]}: ${rows.map((r) => r[0]).join(", ")}. ${[...new Set(rows.map((r) => r[1]).filter(Boolean))].join(" ")}`.trim();
}

/** "40 min", "23 h" */
const span = (ms: number) => (ms < 90 * 60_000 ? `${Math.round(ms / 60_000)} min` : `${Math.round(ms / 3600_000)} h`);

/** (T1650) WHAT NEEDS NOTHING, said short: a feed's troubles that ended by themselves are one block with a count and each
 *  cause once, lines of one sort are one block, anything else its own title and text. Every event is in it. */
export function newsSection(events: FeedEvent[], all: readonly FeedEvent[] = events): Section {
  const items: Item[] = [];
  for (const job of [...new Set(events.map(feedOf).filter((j): j is string => !!j))]) {
    const es = events.filter((e) => feedOf(e) === job);
    const bad = es.filter((e) => !e.fine);
    const name = JOB_NAME[job] ?? job;
    const causes = new Map<string, number>();
    for (const e of bad) { const c = e.key.startsWith("source-down:") ? e.title : String(e.data?.detail ?? e.title); causes.set(c, (causes.get(c) ?? 0) + 1); }
    items.push(bad.length
      ? { name: `${name}: ${plural(bad.length, "problem")}, ${bad.length === 1 ? "and it" : "and each"} ended by itself${bad.length === 1 ? " after " : ", the longest after "}${span(Math.max(...bad.map((e) => lastedMs(e, all) ?? 0)))}`,
          text: [...causes].map(([c, n]) => (n > 1 ? `${n} times: ${c}` : c)).join("\n") }
      // never "working again" over a trouble of that feed that came after it: its own section above says it
      : { name: `${name}: ${all.some((x) => feedOf(x) === job && !x.fine && es.every((f) => Date.parse(x.at) > Date.parse(f.at))) ? "came back, then had trouble again (above)" : "working again"}` });
  }
  const rest = events.filter((e) => !feedOf(e));
  for (const [prefix, name] of Object.entries(NEWS_GROUPS)) {
    const es = rest.filter((e) => e.key.startsWith(`${prefix}:`));
    if (es.length) items.push({ name, text: es.map((e) => (prefix === "card-failed" ? failedCards(e) : e.title)).join("\n") });
  }
  const own = rest.filter((e) => !Object.keys(NEWS_GROUPS).some((p) => e.key.startsWith(`${p}:`)));
  for (const e of own.slice(0, MAX_LINES_PER_KIND)) items.push({ name: e.title, text: e.text });
  if (own.length > MAX_LINES_PER_KIND) items.push({ text: `…and ${own.length - MAX_LINES_PER_KIND} more.` });
  return { heading: "News: nothing to do", subject: "news", blocks: [{ items }], steps: [], why: "" };
}

/** The digest of `events`: every event is in it. What needs the owner comes first, by kind in `DIGEST_ORDER` (a kind that
 *  list does not name comes last); what needs nothing is one short section at the end. */
export function renderDigest(events: FeedEvent[], ctx: RenderCtx = DEFAULT_CTX): Rendered {
  const act = events.filter((e) => needOf(e, events) === "act");
  const news = events.filter((e) => !act.includes(e));
  const present = [...new Set(act.map((e) => e.kind))];
  const kinds = [...DIGEST_ORDER.filter((k) => present.includes(k)), ...present.filter((k) => !DIGEST_ORDER.includes(k)).sort()];
  const sections = kinds.map((k) => {
    // a trouble that is over but lasted long says so: "failing for 23 h, now working again"
    const es = act.filter((e) => e.kind === k).map((e) => {
      const ms = lastedMs(e, events);
      // a source is told at its third failed run: its trouble began at the first (`since`)
      const before = e.data?.since ? Date.parse(e.at) - Date.parse(e.data.since) : 0;
      return ms !== null && e.data?.job ? { ...e, data: { ...e.data, to: `${e.data.to} for ${span(ms + before)}, then working again` } } : e;
    });
    return k === "report" ? reportSection(es) : k === "crash" ? crashSection(es) : sectionFor(k, es, ctx);
  });
  return renderDaily(sections, news.length ? newsSection(news, events) : null, ctx);
}
