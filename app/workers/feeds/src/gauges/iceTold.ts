// (T2201) Water Survey's own word for ice. The files on dd.weather.gc.ca, which the readings come from, have none; Water Office's web service sends a grade with each flow,
// and 10 is "ICE: data for which ice conditions and processes may have caused backwater" (its FAQ). `iceGate` (publish.ts) decides with it.
import { readingCurrent, READING_MAX_AGE_MS } from "../../../../packages/core/src/freshness";
import { csvRows, pyFloat, urlencode } from "./py";
import { HOUR, wallIso } from "./time";

const FLOW_PARAM = "47";
const GRADE_COLUMN = 7;
const ICE_GRADE = "10";
/** flow comes every five minutes: no more than the hours in which a reading counts as today's, and no more tries than two, for the last run's marks stand in */
const BATCH = 80;
const TRIES = 2;
const BACKOFF_MS = 5_000;
/** after this many requests without an answer the rest is not asked: each can take a minute */
const LOST_MAX = 2;
/** how long a mark stands in while Water Office does not answer */
export const ICE_TOLD_KEPT_MS = 24 * HOUR;

export interface IceTold {
  /** station -> the time of its newest flow, where that one has the grade for ice */
  marks: Map<string, string>;
  /** the stations whose newest flow has another grade, or none */
  open: Set<string>;
  /** the stations of every request that was answered, with or without a flow */
  answered: Set<string>;
}

export async function fetchIceTold(get: (url: string) => Promise<string | null>, service: string, stations: string[], now: number, sleep: (ms: number) => Promise<void>): Promise<IceTold> {
  const fmt = (ms: number) => wallIso(ms).replace("T", " ");
  const marks = new Map<string, string>(), open = new Set<string>(), answered = new Set<string>();
  let lost = 0;
  for (let i = 0; i < stations.length && lost < LOST_MAX; i += BATCH) {
    const batch = stations.slice(i, i + BATCH);
    const q = urlencode([...batch.map((s) => ["stations[]", s] as [string, string]), ["parameters[]", FLOW_PARAM], ["start_date", fmt(now - READING_MAX_AGE_MS)], ["end_date", fmt(now)]]);
    let text: string | null = null;
    for (let k = 0; k < TRIES && !text; k++) {
      if (k) await sleep(BACKOFF_MS);
      text = await get(`${service}?${q}`);
    }
    if (!text) { lost++; continue; }
    const rows = csvRows(text);
    if (!rows[0]?.[GRADE_COLUMN]?.startsWith("Grade")) continue; // not the table this reads: no answer, rather than "no ice anywhere"
    for (const s of batch) answered.add(s);
    const newest = new Map<string, [string, boolean]>();
    for (const row of rows) {
      if (row[2]?.trim() !== FLOW_PARAM || pyFloat(row[3]) === null) continue;
      const st = row[0]!.trim(), at = row[1]!.trim(), had = newest.get(st);
      if (readingCurrent(at, now) && (!had || Date.parse(at) >= Date.parse(had[0]))) newest.set(st, [at, row[GRADE_COLUMN]?.trim() === ICE_GRADE]);
    }
    for (const [st, [at, ice]] of newest) { if (ice) marks.set(st, at); else open.add(st); }
  }
  return { marks, open, answered };
}

/**
 * Every mark not taken back: this run's, and the earlier ones of the stations that now sent no flow or got no answer. A mark goes only when a flow without the grade comes, so that
 * the gauge is then judged anew (`iceGate`'s `"over"`), however long that takes. This is what `ice_last.json` holds, written with the index that was made from it.
 */
export function keepIceTold(run: IceTold, last: Record<string, unknown>): Map<string, string> {
  const out = new Map(run.marks);
  for (const [st, at] of Object.entries(last)) if (typeof at === "string" && !out.has(st) && !run.open.has(st)) out.set(st, at);
  return out;
}
/** Is a kept mark still Water Survey's word? For a day: one failed request must not turn ice into high water, and ring an alert. */
export const iceToldCurrent = (at: string | undefined, now: number): boolean => at !== undefined && now - Date.parse(at) <= ICE_TOLD_KEPT_MS;
