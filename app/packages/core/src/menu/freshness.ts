/** How fresh each source is (the More tab's list), the regulations' lapse rule, and the forecasts' "when". */
import { RULE_BOOK } from "../sourceNames";
import { CREDITS } from "../sources.generated";
import { agoWords } from "../freshness";
import { localDate } from "../day";
import { monthAbbr } from "../flow";
import { byCadence, byWeekdays, STALE_AFTER, type AgeKey, type StaleRule } from "../staleness";
import type { SourceDateKey, SourcesInput } from "./sources";

/** "2026-07-15" -> "Jul 15, 2026"; anything that is not an ISO day -> null (never a guess). */
export function isoDayWords(day: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? "");
  if (!m) return null;
  const mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${monthAbbr(mo - 1)} ${d}, ${m[1]}`;
}

/**
 * HOW FRESH A SOURCE IS (owner 2026-10-22: "when each feed was last updated … and if any are likely out of date"):
 *   fresh    inside its expected cadence
 *   stale    older than its expected cadence: LIKELY out of date (a cadence is an expectation, not a promise)
 *   unknown  no date recorded — never guessed fresh
 *   dated    (T700) base geography with a recorded date and no signal that it is out of date: the date, no verdict
 *   live     fetched on demand (weather with a spot, imagery while online): it has no age to hold
 */
export type SourceFreshness = "fresh" | "stale" | "unknown" | "live" | "dated";
export interface FreshnessVM { readonly kind: SourceFreshness; readonly label: string }

export const FRESHNESS_WORDS = {
  fresh: "Up to date",
  stale: "Likely out of date",
  unknown: "Unknown",
  live: "Live",
  /** (T703, owner 2026-11-13: "okay just listing date") the Freshwater Atlas, the basemap: the date alone, no verdict. The
   *  Help page's name for the dot; a row never says it */
  dated: "Date only",
  /** the regulations past their last day: not "likely" — the edition has lapsed (`regsLapsed`) */
  lapsed: "Out of date",
  /**
   * HYDAT when the feed says a newer release is listed (`hydatNotice` "due"): not "likely" (the publisher saw it) and
   * not "Out of date" (the records in use are still right; the new release adds a year) — what is known, no more
   */
  newerRelease: "Newer data is available",
  /**
   * (T633 item 5) the feed ranks its readings on another HYDAT than the release's chart bands (`hydatNotice` `feed`):
   * a dot's colour and the chart it opens are read against two envelopes until the release or the feed catches up
   */
  otherHydat: "Gauge comparisons use a different HYDAT version",
} as const;

/**
 * THE ONE LAPSE RULE (owner 2026-10-22 late: the release stamps `valid_until`, the synopsis period's end): the
 * regulations are in force THROUGH their last day on the READER'S calendar (a B.C. day, like every day the app reads —
 * `day.ts`), and out of date from the next local day. No stamp, or one that is not an ISO day (today's live release
 * states none): never lapsed — the app does not say so on a guess.
 */
export function regsLapsed(validUntil: string | null | undefined, now: number): boolean {
  return regsLapsedOn(validUntil, localDate(now));
}
/** (T2088) The same rule asked of a B.C. day ("YYYY-MM-DD"): a coming day the edition does not reach. */
export const regsLapsedOn = (validUntil: string | null | undefined, day: string): boolean =>
  isoDayWords(validUntil) !== null && day > validUntil!;

/** The sentence a lapsed edition's Regulations page leads with; null while in force or with no stamp. */
export const REGS_LAPSED_NOTE = (day: string) =>
  `Out of date: these regulations were valid to ${day}. Check the current ${RULE_BOOK} and the Province's notices before ` +
  "you fish.";

export function regsLapsedNote(validUntil: string | null | undefined, now: number): string | null {
  return regsLapsed(validUntil, now) ? REGS_LAPSED_NOTE(isoDayWords(validUntil)!) : null;
}

/** (T1652) the Rules map's own warning once the edition has lapsed: the page's fact, short enough to stand over a map */
export const REGS_LAPSED_MAP = {
  line: (day: string) => `Out of date: these rules were valid to ${day}.`,
  link: "Check the Province's rules",
  aloud: (line: string, link: string) => `${line} ${link}.`,
} as const;
/** `url`: the Province's fishing-regulations page, never the app's own copy of the ended book */
export interface RegsLapsedMapVM { readonly line: string; readonly link: string; readonly aloud: string; readonly url: string }

/** The map's warning; null while in force or with no stamp (`regsLapsed`, as the page's). */
export function regsLapsedMap(validUntil: string | null | undefined, now: number): RegsLapsedMapVM | null {
  if (!regsLapsed(validUntil, now)) return null;
  const line = REGS_LAPSED_MAP.line(isoDayWords(validUntil)!), link = REGS_LAPSED_MAP.link;
  return { line, link, aloud: REGS_LAPSED_MAP.aloud(line, link), url: CREDITS.synopsis.url };
}

/** The age in ms of an ISO day at `now` (from its start, UTC), or null when it is not one. */
const dayAgeMs = (day: string | null | undefined, now: number): number | null =>
  isoDayWords(day) === null ? null : now - Date.parse(`${day}T00:00:00Z`);
const badge = (kind: SourceFreshness, label: string = FRESHNESS_WORDS[kind]): FreshnessVM => ({ kind, label });

/**
 * An age-ruled source's age at `now`: the feed by its index's `fetchedAt`, the rest
 * `forecastIssuedAt`, the rest by the release's date for them.
 */
function ageMs(k: AgeKey, s: SourcesInput): number | null {
  if (k === "feed") {
    const t = typeof s.feedFetchedAt === "string" ? Date.parse(s.feedFetchedAt) : NaN;
    return Number.isFinite(t) ? s.now - t : null;
  }
  if (k === "dfo") {
    // (T526) when DFO was last READ (core `feedReadAt`, T2083), never the release's date nor when the content changed
    const t = typeof s.dfoCheckedAt === "string" ? Date.parse(s.dfoCheckedAt) : NaN;
    return Number.isFinite(t) ? s.now - t : null;
  }
  if (k === "inseason") {
    // (T548) when the feeds worker last wrote the in-season feed (its `fetchedAt`), whatever the page said
    const t = typeof s.inseasonFetchedAt === "string" ? Date.parse(s.inseasonFetchedAt) : NaN;
    return Number.isFinite(t) ? s.now - t : null;
  }
  if (k === "hydat") return dayAgeMs(s.sources?.[k]?.date, s.now);
  return null;
}

/**
 * A release-ruled source: likely out of date once a newer release is known (whatever else holds), else —
 *   synopsis  in force through its last day (`valid_until`): fresh through that day, stale after; no last day, unknown
 *   tiles     the proven pair: paired fresh, a mixed pair stale, not established unknown
 */
function byRelease(k: SourceDateKey, s: SourcesInput): FreshnessVM {
  if ((s.newRelease ?? null) !== null) return badge("stale");
  if (k === "synopsis") {
    if (isoDayWords(s.validUntil) === null) return badge("unknown");
    // in force THROUGH its last day (the reader's calendar); after it, out of date — said without "likely"
    return regsLapsed(s.validUntil, s.now) ? badge("stale", FRESHNESS_WORDS.lapsed) : badge("fresh");
  }
  return badge(s.tilesPaired === true ? "fresh" : s.tilesPaired === false ? "stale" : "unknown");
}

/**
 * ONE SOURCE'S FRESHNESS, by its rule in THE ONE TABLE (`STALE_AFTER`, staleness.ts):
 *   age       the feed (its index's own `fetchedAt`), the forecasts (the oldest model in use, `forecastIssuedAt`, T2106; none
 *             running: the feed's own freshness), dfo (when the feeds worker last checked DFO, T526), the in-season
 *             changes (the feed's `fetchedAt`, T548) and hydat's fallback (the release's date)
 *   dated     (T700) fwa / basemap: their date, never stale by age (no signal says a newer edition exists)
 *             against the table's line; never checked or not recorded, unknown
 *   notice    hydat: the feed's notice — due "Newer data is available"; clear, up to date whatever the age ONLY when the
 *             release's `sources.hydat.date` is the feed's newest HYDAT, "Newer data is available" when the release is
 *             older (the app's data has not caught up); the feed ranking on another HYDAT than the release's
 *             (`feed`, T633 item 5): "Gauge comparisons use a different HYDAT version"; no word or no release date, the age line as above
 *   release   synopsis / tiles (`byRelease`)
 *   live      weather / imagery
 */
export function sourceFreshness(k: SourceDateKey, s: SourcesInput): FreshnessVM {
  const rule: StaleRule = STALE_AFTER[k];
  switch (rule.by) {
    case "age":
      return badge(byCadence(k as AgeKey, ageMs(k as AgeKey, s)));
    case "weekdays": {
      // (T68) the feed says it holds no forecast run (out of season): known, and as fresh as the check that said so
      if (s.forecastIssuedAt === null) return sourceFreshness("feed", s);
      // (T347) the oldest model in use (T2106), by the Centre's working-day schedule
      const t = typeof s.forecastIssuedAt === "string" ? Date.parse(s.forecastIssuedAt) : NaN;
      return badge(byWeekdays(Number.isFinite(t) ? t : null, s.now));
    }
    case "notice": {
      const n = s.hydatNotice ?? null;
      if (n === "due") return badge("stale", FRESHNESS_WORDS.newerRelease);
      // the feed is clear; the APP is current only when its release carries that same HYDAT (ISO days compare as
      // days), and an older one has not caught up yet. No release date (or a newer one): the age line
      const own = isoDayWords(s.sources?.hydat?.date) === null ? null : s.sources!.hydat!.date!;
      if (n !== null && own !== null) {
        if (n.feed !== undefined && n.feed !== own) return badge("stale", FRESHNESS_WORDS.otherHydat);
        if (own === n.current) return badge("fresh");
        if (own < n.current) return badge("stale", FRESHNESS_WORDS.newerRelease);
      }
      return badge(byCadence(k as AgeKey, ageMs(k as AgeKey, s)));
    }
    // (T700) a date says what it is; with none recorded, unknown — never a verdict from age
    case "dated": return isoDayWords(s.sources?.[k as "fwa" | "basemap"]?.date) === null ? badge("unknown") : badge("dated");
    case "release": return byRelease(k, s);
    case "live": return badge("live");
  }
}

/**
 * (T68) THE FORECASTS' "WHEN", one rule for the Data block and the Details page (each in its own words): the oldest
 * model in use's age (T2106); none running; the feed reached but silent on forecasts (an index from before the field); not reached.
 */
export function forecastWhen(s: SourcesInput, w: { issued: (ago: string) => string; none: string; notSaid: string;
                                                   notChecked: string }): string {
  const at = s.forecastIssuedAt;
  if (typeof at === "string" && Number.isFinite(Date.parse(at))) return w.issued(agoWords(at, s.now));
  if (at === null) return w.none;
  return s.feedFetchedAt !== null && Number.isFinite(Date.parse(s.feedFetchedAt)) ? w.notSaid : w.notChecked;
}
