/**
 * (T236, owner 2026-10-28) THE LEGAL DISCLAIMER AND "AS OF": the app is not legal advice, the ${RULE_BOOK} and DFO's
 * notices are the authority — said on About (`MENU_WORDS.about.notOfficial`), once on first run (the first-run notice),
 * and in one short line at the foot of every Regulations page, beside how current that page's sources are:
 * "Regulations as of Oct 27, 2026 · salmon rules checked 3h ago · in-season 1h ago".
 */
import { RULE_BOOK } from "../sourceNames";
import { agoWords } from "../freshness";
import { isoDayWords } from "./freshness";
import { byCadence } from "../staleness";
import { NOT_AFFILIATED } from "./words";

export const LEGAL_WORDS = {
  /** the Regulations page's foot, every page */
  footer: `Not legal advice — the ${RULE_BOOK} and DFO notices are the authority.`,
  /** the first-run notice: shown once per device until accepted (`FIRST_RUN_VERSION` re-asks after a wording change) */
  firstRun: {
    title: "Before you fish",
    /**
     * (T257) one short text under the title, then three short points: what the app is, who decides, what changes. (T1152) The
     * text says what the app does: on the website this sheet is the first thing a new visitor reads, and all Google can read.
     */
    lead: "Can I Fish This? shows the B.C. fishing regulations on a map. Tap a river or lake to see if it is open today, "
      + "what you can keep, and how the water is running.",
    points: [
      { title: "Not the official regulations",
        body: "This app reads the B.C. Freshwater Fishing Regulations Synopsis, the Province's in-season changes and DFO's "
          + "salmon notices onto a map. It is not legal advice. " + NOT_AFFILIATED },
      { title: "The official sources decide",
        body: `The ${RULE_BOOK}, the Province's in-season changes and DFO's notices are the authority. Check them before you fish.` },
      { title: "Regulations change in season",
        body: "Closures and limits can change at short notice, and this app can be out of date. You are responsible for "
          + "following the regulations where you fish." },
    ],
    accept: "I understand",
    /** (T1152, owner 2027-01-02 "A: strip at the bottom") on the website's water page the notice is a strip: its first point's title, and this to read it all */
    more: "Read more",
    /** the link to the page that names every source and its licence (More → Sources and licences) */
    sources: "Sources and licences",
  },
  asOf: {
    regs: (day: string) => `Regulations as of ${day}`,
    regsUndated: "Regulations: release date not stated",
    salmon: (ago: string) => `salmon rules checked ${ago}`,
    /** the salmon answer is the release's own file (no feed captured, or the release is newer) */
    salmonRelease: "salmon from the release",
    inSeason: (ago: string) => `in-season ${ago}`,
    /** (T548) the feed not rewritten for more than its line (`STALE_AFTER.inseason`): the notices may be out of date */
    inSeasonStale: (ago: string) => `in-season ${ago}, likely out of date`,
    inSeasonNone: "in-season not checked",
  },
} as const;

/** Bump to show the first-run notice again after its wording changes. */
export const FIRST_RUN_VERSION = "disclaimer-1";

/** Has this device accepted the current notice? (the stored text is the version it accepted) */
export const firstRunAccepted = (stored: string | null | undefined): boolean => stored?.trim() === FIRST_RUN_VERSION;

/** What the release states about its date (the manifest's own fields; all optional). */
export interface ReleaseDates {
  /** (T251) the day the release was PUBLISHED (the manifest's `published`, stamped by the publish step), an ISO day */
  readonly published?: string | null;
  readonly sources?: { readonly synopsis?: { readonly date: string | null } | null;
                       readonly dfo?: { readonly date: string | null } | null } | null;
}

/**
 * THE REGULATIONS' "AS OF" DAY: the day the release was published (`published`, T251) when it states one, else the newest regulation input it read
 * (the synopsis edition's date, DFO's pages' date) — the newest day the regulations in it are known to reflect. Null
 * when it states none (never the download time: that is not when the regulations were read).
 */
export function regsAsOfDay(r: ReleaseDates | null | undefined): string | null {
  const own = isoDayWords(r?.published) !== null ? r!.published! : null;
  if (own) return own;
  const days = [r?.sources?.synopsis?.date, r?.sources?.dfo?.date]
    .filter((d): d is string => isoDayWords(d) !== null).sort();
  return days.at(-1) ?? null;
}

export interface AsOfInput {
  readonly release: ReleaseDates | null;
  /**
   * the salmon feed this page's salmon answer was read through (its ISO publish time); null: the release's own file;
   * undefined: this page shows no salmon (the part is left out)
   */
  readonly salmonAt?: string | null;
  /** when the in-season feed was fetched (its ISO `fetchedAt`); null: not read yet */
  readonly inSeasonAt: string | null;
  readonly now: number;
}

/** "Regulations as of Oct 27, 2026 · salmon rules checked 3h ago · in-season 1h ago" ("in-season 3d ago, likely out of date"
 *  past the in-season feed's line, T548: the one table's rule, `byCadence`). */
export function asOfLine(i: AsOfInput): string {
  const w = LEGAL_WORDS.asOf;
  const day = isoDayWords(regsAsOfDay(i.release));
  const parts = [day ? w.regs(day) : w.regsUndated];
  if (i.salmonAt !== undefined)
    parts.push(i.salmonAt && Number.isFinite(Date.parse(i.salmonAt)) ? w.salmon(agoWords(i.salmonAt, i.now)) : w.salmonRelease);
  const at = i.inSeasonAt && Number.isFinite(Date.parse(i.inSeasonAt)) ? i.inSeasonAt : null;
  parts.push(at === null ? w.inSeasonNone
    : byCadence("inseason", i.now - Date.parse(at)) === "stale" ? w.inSeasonStale(agoWords(at, i.now))
    : w.inSeason(agoWords(at, i.now)));
  return parts.join(" · ");
}
