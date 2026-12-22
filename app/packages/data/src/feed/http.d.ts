/**
 * The live gauge feed, over HTTP.
 *
 * ONE IMPLEMENTATION, TWO ORIGINS. In dev the base URL is the local tile server serving
 * files that `python -m pipeline.gauges.feed.publish` wrote; in production it is the R2 bucket the
 * cron syncs that same directory to. The bytes are identical, so a bug cannot hide on one
 * side — and nothing in the app ever talks to ECCC directly, which is what stops a browser
 * full of users hammering the source we scrape.
 *
 * ADDRESSED BY STATION ID AND NOTHING ELSE. `{base}/index.json` and `{base}/{station}.json`
 * — no query strings, no matching, no context. That is what makes the feed cacheable at the
 * edge and what lets the publisher stay ignorant of the bundle.
 *
 * FAILURE IS AN ANSWER HERE. Every method resolves to `null` rather than throwing: offline
 * is the ordinary case for this app, and a rejected promise on a fishing trip turns into an
 * error screen where "we could not check" is the truth. `live()` returning `null` is
 * distinct from returning an empty set — unknown, versus known to be nobody.
 */
import { type FeedGate, type SourceChange } from "@app/core";
import type { Aged, Forecast, Parameter, Reading, StationId } from "../index";
import type { AheadDays, StationChange } from "../panel";
import type { GaugeHistory, ObsFile } from "./history";
/** The forecast exactly as the publisher writes it — both quantities, unpicked. */
interface RawForecast extends Omit<Forecast, "series" | "disclaimer"> {
    series?: {
        step: "1h" | "1d";
        at: string[];
        mid: (number | null)[];
        lo: (number | null)[];
        hi: (number | null)[];
        level_mid: (number | null)[];
        level_lo: (number | null)[];
        level_hi: (number | null)[];
        disclaimer?: string;
    } | null;
}
/** How long a fetched file is reused. The publisher runs every 30 minutes. THE ONE FEED LIFETIME (T125 item 6): the
 *  answers cache, the sync poll, the map's feed poll and the reading poll are this, never a second `5 * 60_000`. */
export declare const FEED_TTL_MS: number;
interface IndexFile {
    /** (T557) `gauge-feed/1` (core GAUGE_FEED_FORMAT); a read refuses any other or none. A kept copy from before may lack it. */
    format?: string;
    /** (T676 item 2) the oldest app that reads this format; the feed gate refuses the index for an older app */
    minAppVersion?: string;
    fetchedAt: string;
    /** Which HYDAT release every percentile in this file was measured against. */
    hydat?: {
        release: string | null;
        latest: string | null;
        stale: boolean;
    };
    /**
     * The OWNER's due upstream tasks (publish.py `maintenance_notices`, owner 2026-10-22 late): `hydat` when a newer HYDAT
     * is listed, `roster` when ECCC's real-time list drifts from the roster. `since` is the first run that saw it;
     * `action` the owner's command. Empty: nothing due. Absent: an index from before notices. The app reads the hydat
     * notice for the Data sources page (`hydatNotice`, core staleness.ts) and nothing else.
     */
    maintenance?: {
        kind: string;
        since: string;
        current: string;
        latest: string;
        action: string;
    }[];
    /**
     * (T68) The newest BC River Forecast Centre run's `issuedAt` across every station, as the station files carry it
     * (publish.py `newest_forecast_issue`): the More tab's Forecasts line. null: the run held no forecast (out of
     * season); absent: an index from before the field.
     */
    forecastIssuedAt?: string | null;
    /**
     * The station ids ECCC listed as real-time on the publishing run (`publish.py`). A panel member absent from it is
     * "not a real-time gauge" rather than "not reporting". Absent on an older feed: every station reads as listed.
     */
    listed?: string[];
    stations: Record<string, {
        percentile: number | null;
        observedAt: string | null;
        /**
         * (T550) the station was not answered this run: its last good entry is carried (`staleSince`: the first run that
         * carried it) while its reading is younger than the worker's carry limit. The publisher writes an entry whose
         * reading is past core's age line unranked (`readingCurrent`), so a carried rank is a current reading's.
         */
        stale?: boolean;
        staleSince?: string;
        /**
         * WHETHER any forecast run is held for the station (publish.py: `any(run.get("series") …)`), the series itself
         * being in the station's own file. A boolean — this was typed as an array the publisher has never written; nothing
         * read it until T157 (`aheadWhy` in ../panel: a fresh run with no day ranked is a station with no record).
         */
        forecast?: boolean;
        /**
         * BOTH PERCENTILES, each against its own envelope — `percentile` above is only the
         * station's own default. A regulated river can sit at its normal STAGE while its
         * discharge is in the bottom tenth, because the dam is holding the pond and letting
         * nothing through, so one number per station makes the two impossible to offer
         * honestly. Either may be absent: 361 stations publish a discharge percentile and 419
         * a level, and they are not nested sets.
         */
        discharge?: number | null;
        level?: number | null;
        /** Which quantity `percentile` above is about — the station's own default. */
        parameter?: Parameter;
        /**
         * (T830) WHAT THE READING CARRIES, ranked or not (publish.py `live_quantities`): a level with no band (Capilano at
         * Canyon) is listed, a level on another datum (T550) is not. Absent on a feed from before it: nothing is known.
         */
        reports?: Parameter[];
        /**
         * DEGREES, NOT A RANKING — and that asymmetry against every other value in this file
         * is deliberate. There is no historical water-temperature record anywhere to rank
         * against: HYDAT carries level, flow and sediment and nothing else. And a ranking
         * would be the wrong shape anyway. "Unusually warm for early September" is a fact
         * about the weather; "20 degrees" is a fact about whether a released fish survives,
         * and it is the second that closes rivers in this province.
         *
         * `temperatureBand` is a policy reading of the number, not a measurement — see
         * `_TEMP_BANDS` in the publisher, which says plainly that it is a placeholder until
         * the real per-river thresholds are curated beside the regulations.
         */
        temperatureC?: number | null;
        temperatureAt?: string | null;
        temperatureBand?: "cool" | "warm" | "critical" | null;
        /**
         * Forecast percentiles keyed by days ahead (publish.py `forecast_percentiles`); read by `reading` in ../panel. `move`
         * (T1299, change.py `day_moves`): the day's flow over the day before, flow only; absent on an older feed.
         */
        ahead?: Record<string, {
            discharge?: number;
            level?: number;
            model?: string;
            levelModel?: string;
            move?: number;
        }>;
        /** The expected change over the next ten days (T52), flow only: `discharge` is the coded ratio, `ratio` the ratio. */
        change?: StationChange;
        /** Every forecast day's discharge percentile (T171, publish `change.forecast_days`); read by spots' `flowAhead`. */
        aheadDays?: AheadDays;
    }>;
}
/**
 * (T1205) THE INDEX AS OF NOW: a station whose reading is not current by the clock (`readingCurrentNow`) keeps its
 * `observedAt` (its last report is still said) and loses what only a current reading carries: the percentiles, which
 * quantities it reports, the temperature. The worker wrote those while the reading was young; an index held, kept or
 * never refreshed would otherwise show them as live for ever. Forecast fields are other sources' and stay. Returns the
 * same object when nothing changes.
 */
export declare function ageIndex(idx: IndexFile | null, nowMs: number): IndexFile | null;
export interface StationFile {
    /** (T557) `gauge-feed/1` (core GAUGE_FEED_FORMAT); a read refuses any other or none. A kept copy from before may lack it. */
    format?: string;
    fetchedAt: string;
    /** (T315) This answer is the phone's kept copy (`./history`), not a read of the network. Never in a published file. */
    kept?: true;
    station: string;
    now: {
        discharge: number | null;
        level: number | null;
        at: string | null;
        percentile: number | null;
        parameter?: Parameter;
    };
    /** `[timestamp, level, discharge]`, thinned to 30-minute steps by the publisher. */
    recent?: [string, number | null, number | null][];
    /** Every BC River Forecast Centre run for this station, keyed by model name. */
    forecasts?: Record<string, RawForecast> | null;
    /** The station's expected change (T144): which models make it is the publisher's decision (`change_source`). */
    change?: SourceChange | null;
    /**
     * `[day, level, discharge]` daily means for the current year, grown by the feed. Days older than ECCC's 30-day
     * archive, filled by `pipeline.gauges.feed.year_backfill`, carry a fourth element, "final" (HYDAT / approved) or
     * "provisional"; nothing reads it yet, and a missing day is absent (the chart breaks its line there).
     */
    daily?: [string, number | null, number | null][];
    /** `{parameter: {year: [366 daily values]}}` from the same HYDAT release as the envelope. */
    priorYears?: Record<string, Record<string, (number | null)[]>> | null;
}
/**
 * The observations, with no envelope on them.
 *
 * THE FEED CANNOT BUILD A `Series` AND MUST NOT PRETEND TO. Half of one — the percentile
 * envelope — lives in the bundle, because it is derived from a HYDAT release and changes
 * once a year, not once every thirty minutes. Splitting them this way is what lets the
 * feed stay a set of static files addressed by station id and nothing else. The source
 * joins the two halves; see `gaugeSeries` in `release/source.ts`.
 */
export interface Observations {
    /** When our copy was fetched; null when the file does not say (P02: unknown age, never "now"). */
    fetchedAt: number | null;
    /** (T315) From the phone's kept week (offline), not the network: the chart says "as of" `fetchedAt`. */
    kept?: true;
    from: string;
    /** Which quantity the station itself leads with, when the caller did not pick one. */
    parameter: Parameter;
    /** ISO timestamps, one per sample — the source needs them to align the envelope. */
    at: readonly string[];
    discharge: readonly (number | null)[];
    level: readonly (number | null)[];
    /** This calendar year's daily means: `[day, level, discharge]`, oldest first. */
    daily: readonly [string, number | null, number | null][];
    /**
     * Every run, with BOTH quantities still in each.
     *
     * Picked apart by the source, not here, for the same reason `discharge` and `level` both
     * come back: the feed does not know which chart is being drawn, and ELF publishes a level
     * forecast beside its discharge one. Choosing here would throw away the other half.
     */
    forecasts: Record<string, RawForecast>;
    /** `{parameter: {year: [366 values]}}` — the recent complete years, unpicked. */
    priorYears: Record<string, Record<string, (number | null)[]>>;
    /** The station's expected change as the feed wrote it (T144), or null. */
    change?: SourceChange | null;
}
/**
 * The forecast in ONE quantity, ready for a chart.
 *
 * Kept out of the feed and applied by the source, because the answer depends on which
 * chart is being drawn. CLEVER publishes discharge only; ELF publishes both. A level chart
 * asking CLEVER gets null, which is correct — its outlook is in m3/s.
 */
export declare function forecastFor(raw: RawForecast | null | undefined, parameter: Parameter): Forecast | null;
export interface GaugeFeed {
    now(station: StationId): Promise<Aged<Reading> | null>;
    /** Raw recent observations. The envelope is the bundle's half — see `Observations`. */
    observations(station: StationId): Promise<Observations | null>;
    live(): Promise<ReadonlySet<string> | null>;
    /** The whole index, for colouring the map. Null when it could not be fetched. */
    index(): Promise<IndexFile | null>;
    /** Whether the feed actually carries this station — see the note on the implementation. */
    published(station: string): Promise<boolean>;
    /**
     * When the station last reported (ISO instant, or a bare "YYYY-MM-DD" when only a daily mean survives), from its own
     * file — read EVEN WHEN THE INDEX HAS DROPPED IT, because a dropped station is exactly the quiet one whose last report
     * the reader asked for (owner 2026-10-21). Null ONLY when the file was read and holds nothing — the station has no
     * data at all. Undefined when the file could not be read (404, offline): that is "not known", never "nothing", and
     * the silent line must not say "has never reported" from it (review 2026-10-22).
     */
    lastReport(station: StationId): Promise<string | null | undefined>;
    /**
     * (Owner 2026-10-22, the sync icon) Forget what was fetched, so the next ask goes to the network rather than the
     * short-lived cache. Optional: a feed with no cache (a fixture) has nothing to forget.
     */
    refresh?(): void;
    /**
     * (T231) The update service fetched a changed `index.json` whole: take it as the index (the station files it may have
     * moved are forgotten, so they are read again on the next ask). Throws when it is not an index: nothing is changed.
     */
    offer?(index: unknown): void;
    /**
     * (T315) Read the publisher's feed-wide newest rows (`obs.json`) into the phone's kept week: every station's, not
     * only the ones viewed. A feed with no history (or offline, or a publisher that does not write it yet) does nothing.
     */
    syncObservations?(): Promise<void>;
}
type Row = readonly [string, number | null, number | null];
/**
 * THE LAST REPORT IN A STATION FILE: its reading's own time (`now.at`), else the last recent row that holds a value,
 * else the last daily mean's day. Pure, so the order is pinned in a test rather than spelled in a fetch.
 */
export declare function lastReportAt(f: {
    now?: {
        at?: string | null;
    } | null;
    recent?: readonly Row[] | null;
    daily?: readonly Row[] | null;
} | null | undefined): string | null;
/** (T254) A feed file is small (a station's ≈ 50 kB, the index ≈ 130 kB on the wire): 45 s for the whole of it. */
declare const FEED_LIMITS: {
    firstByteMs: number;
    stallMs: number;
    totalMs: number;
};
/**
 * (T315, T234) THE PUBLISHER'S FEED-WIDE NEWEST ROWS (`obs.json`, every station's latest `[time, level, discharge]`),
 * read the one way: the phone's kept week takes it (`syncObservations`) and so does the background alert check
 * (`notify/check.ts`). Throws: the network (offline is the environment's, `NetError`), an HTTP status, a file that
 * is not the feed's, or the gate's `FeedNeedsNewerApp` (a file stamped for a newer app: a known state).
 */
export declare function fetchObs(base: string, fetchImpl?: typeof fetch, limits?: typeof FEED_LIMITS, held?: ObsHeld, gate?: FeedGate | null): Promise<ObsFile>;
/** (T741) Where the background check keeps the last `obs.json` it read and its ETag (a cache: losing it costs one whole
 *  read), and (T676 L2) the validator and need of the last one it refused as newer than this app. */
export interface ObsHeld {
    read(): string | null;
    write(text: string): void;
}
export declare function httpFeed(base: string, fetchImpl?: typeof fetch, opts?: {
    indexHeld?: boolean;
    limits?: {
        firstByteMs: number;
        stallMs: number;
        totalMs: number;
    };
    /** (T315) the phone's kept week: fed by every station file read, answering offline */
    history?: GaugeHistory;
    /** (T315) the device's online word: offline, no request is made — the kept copy answers */
    online?: () => boolean;
    /** (T676 item 2) refuses an index newer than this app: what is held answers */
    gate?: FeedGate;
}): GaugeFeed;
export {};
