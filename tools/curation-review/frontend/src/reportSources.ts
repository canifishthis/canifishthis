/* THE TWO LISTS OF THE REPORTS TAB (T558 item 7, T609 W10 / W18): production's reports and staging's, each read from its
   own worker. Pure: what each list is called, what it says when it is not whole, and how a new answer meets the
   reports this browser kept. Tests: tests/reportSources.test.ts. */
import type { Report, ReportList, ReportSource, WorkerList } from "./types";

/** real anglers first */
export const SOURCES: { id: ReportSource; name: string; title: string }[] = [
  { id: "production", name: "Live app", title: "sent from the app anglers use (the production feeds worker)" },
  { id: "staging", name: "Staging", title: "sent from test builds (the staging feeds worker)" },
];
export const sourceName = (id: ReportSource): string => SOURCES.find((s) => s.id === id)!.name;

/** what the last good answer of one worker said about itself */
export interface ListState { at: string; truncated: boolean | null; skipped: number | null }
export type ListStates = Partial<Record<ReportSource, ListState>>;
export const listState = (l: WorkerList, at: string): ListState => ({ at, truncated: l.truncated, skipped: l.skipped });

type What = "reports" | "crash kinds";

/** the warnings of a list that is not whole, or that does not say; [] for a whole one */
export function listNotes(s: ListState | undefined, what: What): string[] {
  if (!s) return [];
  if (s.truncated === null || s.skipped === null) return ["It is not known if this list is complete."];
  const out: string[] = [];
  if (s.truncated) out.push(`This list is cut. The server has more ${what} than it sent.`);
  if (s.skipped) {
    out.push(s.skipped === 1 ? `The server could not read 1 of its ${what}. It is missing here.`
      : `The server could not read ${s.skipped} of its ${what}. They are missing here.`);
  }
  return out;
}

/** the line of a worker that could not be asked: its reason, and what the rows below it are */
export function failedLine(why: string, s: ListState | undefined, what: What): string {
  return `Could not load: ${why}${/[.!?]$/.test(why) ? "" : "."} `
    + (s ? `The ${what} below are from the last sync.` : `No ${what} from here have been loaded yet.`);
}

/** what the Crashes list never shows: the worker counts the other classes, but not background closes or test crashes */
export function leftOut(counts: Record<string, number> | undefined): string {
  const other = Object.entries(counts ?? {}).filter(([k, n]) => k !== "defect" && n > 0).map(([k, n]) => `${n} ${k}`);
  return `Not listed: ${[...other, "background closes and test crashes, if any"].join(", ")}.`;
}

/** when the list was last read, in words */
export const syncedLine = (s: ListState | undefined): string =>
  (s ? `synced ${s.at.slice(0, 16).replace("T", " ")} UTC` : "not synced yet");

/** a report kept before there were two lists came from staging, the only worker the tab read */
export const keptReport = (r: Report | Omit<Report, "source">): Report => ({ source: "staging", ...r });

/** The kept reports with one worker's new answer: the other worker's are untouched; this one's are replaced. A kept
 *  report inside the asked days that the answer no longer lists was deleted there and goes (T291), but ONLY when the
 *  list is whole: a cut list leaves out reports that still exist. An older one stays, with its status. */
export function mergeReports(kept: Report[], got: ReportList): Report[] {
  const whole = got.truncated === false && got.skipped === 0;
  const listed = new Set(got.reports.map((r) => r.id));
  const stay = kept.filter((r) => r.source !== got.source
    || (!listed.has(r.id) && (!whole || r.received < got.since)));
  return [...stay, ...got.reports.map((r) => ({ ...r, source: got.source }))]
    .sort((a, b) => (a.received < b.received ? 1 : a.received > b.received ? -1 : 0));
}
