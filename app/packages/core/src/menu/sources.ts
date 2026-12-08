/**
 * The Sources and credits page: every source the app reads, who publishes it and its licence, the edition / tile build
 * in use — references only; each source's date and freshness are the More tab's (freshness.ts, more.ts).
 */
import { FISH_CREDITS } from "../regs/fish.generated";
import { ICON_CREDIT } from "../iconSet";
import { WORDS } from "../regs/words";
import type { HydatNotice } from "../staleness";
import { CREDITS, LICENCES } from "../sources.generated";
import { licencesVM, type LicencesInput, type LicencesVM } from "./licences";
import { noticesVM, type NoticesVM } from "./notices";
import { MENU_WORDS, PUBLISHERS } from "./words";

/** One source's last update as the release states it (`sources.<key>`, pack.generated.ts `SourceFact`). */
export interface SourceDate { readonly date: string | null; readonly title?: string }

/** The sources a release dates (the manifest's `sources`; pipeline manifest.py SOURCE_KEYS, @app/data `SOURCE_KEYS`). */
export type ReleaseSourceKey = "synopsis" | "dfo" | "fwa" | "basemap" | "hydat";

export interface SourcesInput {
  /** The manifest's `sources` block; null/absent keys: not recorded (a release built before the block). */
  sources: Partial<Record<ReleaseSourceKey, SourceDate>> | null;
  /** The last day the edition is in force (the manifest's `regulations.valid_until`), or null. */
  validUntil: string | null;
  /** The tile version the map draws. */
  tiles: string | null;
  /**
   * (T526) When the feeds worker last CHECKED DFO's pages (the DFO feed's `at`, an ISO instant) — not when DFO's content
   * changed. Null / absent: no checked time is known (the feed never read, or its stamp unreadable): unknown, never the
   * release's date.
   */
  dfoCheckedAt?: string | null;
  /**
   * (T548) When the feeds worker last wrote the in-season feed this device holds (its ISO `fetchedAt`). Null / absent:
   * no feed read yet: unknown.
   */
  inseasonFetchedAt?: string | null;
  /** When the live gauge feed was last fetched (its ISO instant, the data facts' `fetchedAt`), or null. */
  feedFetchedAt: string | null;
  /**
   * (T68) The newest forecast run's issue time, feed-wide (the feed index's `forecastIssuedAt`): the instant; null when
   * the index says it holds no run (out of season); undefined / absent when it does not say (an index from before
   * the field, or a feed not reached).
   */
  forecastIssuedAt?: string | null;
  /**
   * The map's tiles and the data proven ONE PAIR (P11 `usePairing`): true, a mixed pair (false), or not established
   * (null / absent) — the only freshness a tile set has, since the release dates no tile build.
   */
  tilesPaired?: boolean | null;
  /**
   * The data release the server names now, when it differs from the one in use (the sync icon's re-read); else null /
   * absent. Known, the release-ruled sources (the regulations, the map) are likely out of date.
   */
  newRelease?: string | null;
  /**
   * What the gauge feed's index says about HYDAT (`hydatNotice`, staleness.ts, re-read with the sync state): "due" (a
   * newer release is out), "current" (checked, none), or null / absent (no word: the age line decides). Not dotted on
   * the sync icon: a reader cannot fix it.
   */
  hydatNotice?: HydatNotice | null;
  now: number;
}

export type SourceDateKey = keyof typeof MENU_WORDS.sources.names;

/** The order the screen lists them: the regulations, the map, the water, the sky. */
export const SOURCE_ORDER: readonly SourceDateKey[] =
  ["synopsis", "inseason", "dfo", "fwa", "tiles", "basemap", "hydat", "feed", "forecast", "weather", "imagery"];

/** (T43) the app's one list of fish picture credits: every picture it can show (the manifest's lines, emitted). */
export interface SourcesPicturesVM { readonly label: string; readonly lines: readonly string[] }

export interface SourcesVM {
  readonly intro: string;
  /** (T1380) the ONE list: every source grouped by publisher, its licence and wording (the registry's rows) */
  readonly licences: LicencesVM;
  /** (T1100) the shipped packages and fonts, generated from the lockfile */
  readonly notices: NoticesVM;
  /** (T43) every fish picture the app can show, credited once */
  readonly pictures: SourcesPicturesVM;
  /** (N1) the icon set's credit: Lucide's ISC notice, which every copy must carry */
  readonly icons: SourcesPicturesVM;
}

/**
 * (T167, T1380) THE SOURCES AND CREDITS PAGE: one list, each publisher with its sources under it (the registry's rows, with
 * the Synopsis edition and the map tiles' build said under the row they belong to), then the fish and icon credits, then the
 * open-source software and fonts. No dates, no freshness: those are the More tab's list (more.ts `dataVM`), drawn there once.
 */
export function sourcesVM(s: LicencesInput): SourcesVM {
  return {
    intro: MENU_WORDS.sources.intro,
    licences: licencesVM(s),
    notices: noticesVM(),
    // (T43) the regs page's foot lists only its own pictures' lines; this is the whole list, once
    pictures: { label: WORDS.FISH_PICTURES, lines: FISH_CREDITS },
    icons: ICON_CREDIT,
  };
}

const P = PUBLISHERS;

/**
 * (T1466) THE GAUGE AND WEATHER CREDITS, composed once from the registry (`CREDITS.hydat`, `CREDITS.weather`, their
 * publisher and licence): the map's credit lines below, the gauges source's attribution (@app/map gaugeDots.ts) and the
 * spot's weather line (@app/data spots/weather.ts) all read these, none types them again. CC BY 4.0 asks for the
 * licence named, so the weather line names it.
 */
export const GAUGE_CREDIT = `Hydrometric data: ${CREDITS.hydat.from}`;
export const WEATHER_CREDIT = `Weather from ${CREDITS.weather.from} (${LICENCES[CREDITS.weather.licence].short})`;

/**
 * (T180) THE MAP'S CREDIT LINES (the Shell's `attribution`, drawn at the foot of the Conditions fold), naming the same
 * publishers the Sources and credits page does (`PUBLISHERS`). NO satellite line here: Esri's credit is added by the
 * Shell exactly while its imagery is drawn (`withImageryCredit`, IMAGERY_CREDIT), as the map's own attribution control
 * does from the style.
 */
export const MAP_CREDITS: readonly string[] = [
  `Basemap ${P.osm} · ${P.protomaps}`,
  GAUGE_CREDIT,
  // REQUIRED VERBATIM by the Province wherever a forecast appears — confirmed with the River Forecast Centre: the
  // forecast credit row's words, typed once in `pipeline/common/sources.py` (FORECAST_WORDS)
  CREDITS.forecast.wording,
  `Stocking: ${P.province}, Fisheries Inventory Data Queries`,
  WEATHER_CREDIT,
];
