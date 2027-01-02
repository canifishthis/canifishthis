/**
 * (T247) RECENT SEARCHES: what the reader looked for and then picked, kept on this device only (never sent anywhere,
 * cleared by one tap). The list is whole text under one name (`@app/data` `openRecentSearchStore`: localStorage on the
 * web, a file on a phone), most recent first. Pure: the hook in `@app/ui` reads and writes it through these.
 */
import { searchKey } from "./searchKey";
import type { AreaAsk } from "./searchIndex";

/**
 * How many recents are kept and shown. (T730, owner 2026-11-14: "recent searchs take up a huge amount") 4, drawn as one
 * compact block of small tags (search/SheetRow `recents`), not 6 full-width 48 px rows; an older one is dropped, not
 * hidden behind a "more".
 */
export const RECENT_MAX = 4;

/** The words search adds to the sheet beside its results: recents, the area heading, the typo note, what else it takes. */
export const SEARCH_FIND = {
  /** under the start line: what else the field understands */
  hint: "You can also type a management unit (2-8), a region (region 2) or a town (near Hope). Small spelling mistakes are OK.",
  recent: "Recent searches",
  clear: "Clear",
  clearLabel: "Clear recent searches",
  /** a recent's action aloud */
  again: (q: string) => `Search again for ${q}`,
  /** the waters group's heading when the query named an area */
  inArea: (a: AreaAsk, n: number) => `${n} ${n === 1 ? "water" : "waters"} in ${a.kind === "mu" ? "MU" : "Region"} ${a.code}`,
  /** … and when it named every unit of a region ("4-") */
  inUnits: (prefix: string, n: number) => `${n} ${n === 1 ? "water" : "waters"} in MUs ${prefix}…`,
  /** the waters group's heading when some matched only after a slip in spelling was forgiven */
  closeSpellings: (n: number) => `${n} named ${n === 1 ? "water" : "waters"}, some with similar spelling`,
  /** (T927) the heading over the book's boundary places */
  cutsHead: "Where rules change",
  /** (T2187) the heading over river gauges, a row's second line, and its action */
  gaugesHead: (n: number) => (n === 1 ? "Gauge" : "Gauges"),
  gaugeLine: (now: string | null) => (now ? `River gauge · ${now} now` : "River gauge"),
  gaugeOpen: (name: string) => `Open the gauge ${name}`,
  /** (T927) a boundary place's line: its water, and what the place is */
  cutLine: (water: string) => `on the ${water}, where its rules change`,
  /** (T927) the map's caption while a boundary place is shown */
  cutCaption: (words: string, water: string) => `${words}, on the ${water}`,
  /** (T927) a boundary place's row aloud, and its open action */
  cutShow: (words: string, water: string) => `Show ${words} on the ${water}`,
  cutOpen: (words: string, water: string) => `Open the ${water} at ${words}`,
} as const;

/** The stored text as a list: a JSON array of strings, anything else (a damaged file, another version) as none. */
export function parseRecents(text: string | null | undefined): string[] {
  if (!text) return [];
  try {
    const v: unknown = JSON.parse(text);
    if (!Array.isArray(v)) return [];
    const out: string[] = [];
    for (const x of v) {
      if (typeof x !== "string") continue;
      const q = x.trim();
      if (q.length >= 2 && q.length <= 80 && !out.some((o) => searchKey(o) === searchKey(q))) out.push(q);
    }
    return out.slice(0, RECENT_MAX);
  } catch { return []; }
}

/** `q` put at the front (a repeat moves up, never doubles); under two letters nothing is added. */
export function pushRecent(list: readonly string[], q: string): string[] {
  const t = q.trim().replace(/\s+/g, " ");
  if (searchKey(t).length < 2 || t.length > 80) return [...list];
  return [t, ...list.filter((o) => searchKey(o) !== searchKey(t))].slice(0, RECENT_MAX);
}

export const serializeRecents = (list: readonly string[]): string => JSON.stringify(list.slice(0, RECENT_MAX));
