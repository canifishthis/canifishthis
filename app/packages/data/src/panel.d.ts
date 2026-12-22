/**
 * A donor panel plus today's readings → one answer.
 *
 * IN `@app/data` AND NOT IN THE HOOKS, because three different callers need it and one of
 * them is not a screen: the map colours from it, the sheet reads from it, and `captureSpot`
 * freezes it into a saved spot. A spot recorded from a second implementation is a spot that
 * disagrees with the app that produced it — which is exactly what happened, twice, before
 * this moved.
 *
 * DECIDES NOTHING ITSELF (rule 25): the arithmetic is `estimate` in core, shared with the
 * pipeline and pinned to it by `tools/one-formula.test.ts`. This is the join and the
 * ordering the screen displays in — which is the SAME ordering the arithmetic used, so the
 * table and the number above it can never disagree.
 */
import { type Answer, type AheadWhy, type Contribution, type TrustClass } from "@app/core";
import type { Panel, PanelRoute, StationId } from "./index";
/** One row of the table under the answer — a donor, and what it contributed. */
export interface DonorRow {
    station: StationId;
    role: "up" | "down";
    /** 0–1, this donor's own percentile today. Null when it is not reporting. */
    percentile: number | null;
    /** Its share of the answer, 0–1, normalised across the panel — with this water's own gauge leading where one may
     *  (`lead`, core's `leadShares`), exactly as the answer above the table was computed. */
    weight: number;
    /** How many times bigger the larger of the two catchments is. Always ≥ 1. */
    areaRatio: number;
    /** The DONOR's own catchment, km². Half of the ratio, and worth saying out loud: a
     *  reader can check a claim about size against two numbers and cannot against one. */
    areaKm2: number;
    trust: TrustClass;
    years: number;
    /** A dam governs this station's water — see `PanelMember.regulated`. */
    regulated: boolean;
    /** On the same blue line as this reach — see `PanelMember.sameRiver`. */
    sameRiver: boolean;
    /** (T296) `true` only: its route crosses a lake (`PanelMember.throughLake`) — so a frozen answer keeps it. */
    throughLake?: true;
    /**
     * Why this donor is worth what it is worth, before normalising — the three factors the
     * model multiplies. Carried so a screen can show the working rather than assert a
     * percentage: `share × role × record`, then divided by the panel's total.
     */
    factors: {
        share: number;
        role: number;
        record: number;
    };
    /** Where it is and how the water reaches it. Absent until `useRoutes` resolves. */
    route?: PanelRoute;
    /**
     * When the station last reported, as the feed's index says (ISO). Absent where the index does not carry the
     * station: a quiet gauge then says its last report is not known rather than inventing one (owner 2026-10-21).
     */
    observedAt?: string;
    /**
     * `false` only: the feed's index lists ECCC's real-time stations (`listed`) and this one is not among them, so the
     * row says "not a real-time gauge" rather than "not reporting". Absent when it is listed, or when an older index
     * carries no list (every station then reads as listed — today's words).
     */
    realtime?: false;
    /**
     * `true` only: the station's own file was asked (`withLastReports` in @app/ui) and holds no data at all, so the
     * silent line says it "has never reported". Absent where nobody asked, or the file said when (`observedAt`).
     */
    noData?: true;
    /** Why it has no percentile on the day ahead asked about (`aheadWhy`, T157); absent otherwise. */
    aheadWhy?: AheadWhy;
    /** Today, the other quantity is the only one it reports (`otherOnly`, T567): which; absent otherwise. */
    otherOnly?: Quantity;
    /**
     * `true` only, under Change: this member's expected change is the low-water model's alone (the feed's
     * `change.lowWater`, T144: ELF, no flood model reaches it), so the answer it counts in carries the caveat (T157).
     */
    lowWater?: true;
}
export interface PanelAnswer {
    answer: Answer;
    rows: readonly DonorRow[];
    /** The TARGET's catchment, km². The other half of every ratio in `rows`. */
    areaKm2: number | null;
    /**
     * Whether `route` on the rows has been RESOLVED — true even when it resolved to nothing.
     *
     * A caller that frames a map around the donors has to tell "no routes yet" from "no
     * routes at all", and the rows cannot: both look like `route: undefined`. Framing on the
     * first is how a map ends up locked to a camera fitted around a single point, because a
     * map reads its opening camera once and never again.
     */
    routesReady: boolean;
    /**
     * (T380) Under Change only, and only where BOTH answer: the section's percentile today (the Now view's own answer)
     * and at the change's extreme (the members' `change.percentile`, through the same pathway), 0–1.
     */
    changeEnds?: {
        from: number;
        to: number;
    };
}
/** (T380) What a member is asked: a horizon, or under Change the percentile at its extreme (never a chip or a map). */
export type Asked = Horizon | "changeEnd";
/**
 * How far ahead the map and the sheet are looking. 0 is now. DEFINED IN CORE beside the
 * words for each day (`HORIZON_LABELS`), so the list and its labels are one table.
 */
export { HORIZONS, type Horizon } from "@app/core";
import type { Horizon } from "@app/core";
/**
 * What the map or the sheet is asking about — ONE physical quantity, province-wide.
 *
 * There used to be a third value, `both`, meaning "whichever quantity this station itself
 * measures". Within one station that was sound and it coloured the most water. Across the
 * FIELD it was not: the map paints every station on one ramp, so a discharge percentile at
 * one gauge sat beside a stage percentile at the next with nothing saying which was which.
 *
 * MEASURED, on the 358 stations publishing both on 2026-09-04: the two percentiles differ
 * by a median of 11.6 points, agree within 5 points only 28% of the time, and disagree by
 * more than 25 points at 84 stations. 08LB024 read p5 by discharge and p95 by level — the
 * lowest flows on record or the highest, for the same river on the same day. A reader
 * comparing two rivers was sometimes comparing two different questions.
 *
 * So the mode is now the reader's, not the publisher's. What it costs is honest and small:
 * 61 stations report level only and go grey under Flow, 12 report discharge only and go
 * grey under Level. Grey means "no reading of the thing you asked about", which is true.
 */
export type Quantity = "discharge" | "level";
/** `model` ran the discharge (else the level); `levelModel` only where the level came from another run (T143 review);
 *  `move` (T1299) the day's flow over the day before, flow only (`dayMove`). */
type Ahead = Record<string, {
    discharge?: number;
    level?: number;
    model?: string;
    levelModel?: string;
    move?: number;
}>;
/**
 * A station's EXPECTED CHANGE over the next ten days (T52, the feed's `change`, `pipeline/gauges/feed/change.py`): the
 * largest move its forecast expects, read day by day (T144: the flood models combined, else ELF). FLOW ONLY. `discharge` is the ratio to today's flow
 * CODED for the donor pathway (core `changeRatio` decodes it); the rest is what the run said, for the words.
 */
export interface StationChange {
    discharge: number;
    /** The models behind it (T144, the publisher's `change_source`): CLEVER and COFFEE together, one alone, or ELF. */
    models: readonly string[];
    /** Only the low-water model (ELF) spoke. */
    lowWater?: true;
    dir: "rise" | "fall" | "both" | "steady";
    ratio: number;
    day: string;
    /**
     * (T380) That day's percentile for ITS date, from the same combined days as the ratio; absent where the station has
     * no envelope. The donor pathway carries it (`reading(row, q, "changeEnd")`) for "from the 5th … to about the 95th".
     */
    percentile?: number;
    /** spike: back within half by a later day; step: held to the last day; open: the extreme IS the last day read. */
    shape: "spike" | "step" | "open";
    back?: string;
}
/**
 * EVERY FORECAST DAY'S DISCHARGE PERCENTILE (T171; the publisher's `change.forecast_days`): the ten Centre days after
 * the feed's today, `from` first. Each day is the models' daily mean ranked against that day's envelope, joined by the
 * publisher's one combination (`change.combine_day`, T177: CLEVER and COFFEE together where both reach the day — `model`
 * then reads "CLEVER+COFFEE" — one alone where only it does; else ELF). The app reads the name only to tell an ELF day.
 * `lowWater` lists the
 * indexes of the days ELF made (absent: none). A day no model can rank is null in both lists. Flow only.
 */
export interface AheadDays {
    from: string;
    discharge: readonly (number | null)[];
    model: readonly (string | null)[];
    lowWater?: readonly number[];
}
type Index = {
    stations: Record<string, {
        percentile: number | null;
        discharge?: number | null;
        level?: number | null;
        parameter?: "discharge" | "level";
        /** (T830) The quantities the reading carries, ranked or not (publish `live_quantities`). */
        reports?: readonly ("discharge" | "level")[];
        /** The station's last observation (ISO), from the feed. */
        observedAt?: string | null;
        /** Forecast percentiles, keyed by days ahead. */
        ahead?: Ahead;
        /** Every forecast day's discharge percentile (T171); absent on an older feed. */
        aheadDays?: AheadDays;
        /** Whether any forecast run is held for it (the series is in its own file). */
        forecast?: boolean;
        /** The expected change over the next ten days (T52). Flow only. */
        change?: StationChange;
    }>;
    /** The Province's forecast attribution, verbatim, when any run answered a change (T52). */
    forecastAttribution?: string;
    /** ECCC's real-time station ids on the publishing run; absent on an older feed (= all listed). */
    listed?: readonly string[];
} | null;
/**
 * One station's percentile for the day being asked about, in one quantity.
 *
 * NOW AND AHEAD ARE THE SAME KIND OF NUMBER and are read the same way — a percentile for
 * the date, ranked against the envelope for THAT date. That is what makes a forecast
 * horizon a parameter of this function rather than a separate screen: everything
 * downstream, the weights, the combine, the interval, the words, is identical.
 *
 * A horizon the model does not reach is null, never today's value: a map that silently
 * shows today when asked for Friday is worse than one that shows nothing.
 */
export declare function reading(row: NonNullable<Index>["stations"][string] | null | undefined, quantity: Quantity, horizon: Asked): number | null;
/**
 * (T1299) One station's flow on forecast day `day` over the day before (the feed's `ahead[day].move`, change.py
 * `day_moves`), or null: Now, Level (a ratio of stages is not a ratio of water), or a feed or day without one.
 */
export declare function dayMove(row: NonNullable<Index>["stations"][string] | null | undefined, quantity: Quantity, day: number): number | null;
/**
 * Build the answer and its working from a panel and today's index.
 *
 * Exported and pure so it can be tested without a database or a network — the hook below
 * is only the fetching around it.
 */
export declare function answerFrom(panel: Panel | undefined, index: Index, quantity?: Quantity, horizon?: Horizon): PanelAnswer;
/**
 * (T1560, owner 2026-12-13: "only the gauges that actually are used for the prediction should show up on the map") THE USUAL SHARES
 * OF A PANEL'S CORE, with no reading asked: the first `CORE_MEMBERS` members (the best four, the ones that carry the answer; the
 * reserve past them only answers when the core is silent or stands back, `contributionsOf`), each weighed exactly as `answerFrom`
 * weighs a reporting member (`weightFactors` over its catchment ratio, role and record in Flow; the lake damping; the own gauge's
 * leading share). A member whose weight is 0 (a record too short, no catchment area to compare) is not in the map. The same
 * numbers `answerFrom` gives when every core member reports; for the offline card, which has no readings.
 */
export declare function usualShares(panel: Panel): ReadonlyMap<StationId, number>;
/**
 * (T296) THE PANEL WITH EACH MEMBER'S LAKE CROSSING, from its route (`PanelRoute.throughLake`) — only for a paint/4
 * release, which says nothing of lakes. A release that does (`Panel.lakeKnown`) is returned as it is: the sheet then
 * weighs exactly what the map colours by (owner 2026-10-29, "the map should match the data in the click"). The same
 * panel object when nothing changes, so a caller's memo holds.
 */
export declare function withThroughLake(panel: Panel | undefined, lakes: ReadonlySet<StationId> | null): Panel | undefined;
/** (T296) The stations whose route crosses a lake; null while the routes are walking. */
export declare function throughLakeStations(routes: readonly PanelRoute[] | null): ReadonlySet<StationId> | null;
/**
 * WHY A PANEL WITH GAUGES AND AN AREA HAS NOTHING TO SAY at this quantity and horizon — the one decision `answerFrom`
 * refuses with when no member reads:
 *
 *   no-record            today: none of the members has a reading of the asked quantity to rank.
 *   flow-forecast-only   a DAY ahead under LEVEL, where no member has a ranked level that day and some member has a
 *                        ranked flow (T143). On the 2026-10-23 feed 310 of 372 forecast stations had no level at
 *                        +1/+3/+5: the publisher let CLEVER (flow only) answer the whole day, so ELF's stage forecast
 *                        was never ranked — fixed per quantity in `publish.forecast_percentiles`; after that republish
 *                        a handful of CLEVER-only stations remain. Still no answer — a flow never stands in for a level
 *                        — but the refusal says the flow is ranked.
 *   no-forecast          any other horizon ahead: no run reaches it ranked in the asked quantity, nor (under Level) in
 *                        flow. Change is flow only (T52), so under Level it is no-forecast too.
 */
export declare function silentWhy(panel: Panel, index: NonNullable<Index>, quantity: Quantity, horizon: Horizon): "no-record" | "no-forecast" | "flow-forecast-only" | "forecast-unranked" | "level-only" | "flow-only";
/**
 * (T1313, owner 2026-11-29: "all gauges that report level should have the indicator (the border) so that we know level
 * from flow only gauges") DOES THIS STATION REPORT LEVEL — the ONE fact the map's ring on a gauge dot follows, in every
 * view and at every zoom: a level the feed ranks today, or one the publisher says it reports (ranked or not, T830).
 */
export declare function reportsLevel(row: NonNullable<Index>["stations"][string] | null | undefined): boolean;
/**
 * TODAY, A STATION THAT REPORTS THE OTHER QUANTITY ONLY (T567): asked Flow, it ranks a level and no flow (Fraser at
 * Mission, 08MH024; 61 such stations), or the mirror under Level. The one reading of the feed for it — the panel's
 * refusal (`silentWhy`) and the member's state (`DonorRow.otherOnly`, core `donorState`) both take it from here.
 * Undefined: it reads the asked quantity, it reads neither, or the question is not today.
 */
export declare function otherOnly(row: NonNullable<Index>["stations"][string] | null | undefined, quantity: Quantity, horizon: Asked): Quantity | undefined;
/**
 * WHY A STATION HAS NO PERCENTILE ON A DAY AHEAD (T157) — the one reading of the feed for it; the panel's refusal
 * (`silentWhy`) and each member's state (`DonorRow.aheadWhy`, core `donorState`) both take it from here, so the sheet
 * and the gauge switcher beside it cannot say two things:
 *
 *   flow-only   asked Level, and the feed ranks the day in flow (T143: CLEVER forecasts discharge only).
 *   no-record   the station has a fresh run (the feed's `forecast` and its expected `change`, which is a ratio to the
 *               run's own today and needs no record) and NO day ahead ranked at all: the publisher ranks a forecast
 *               against the station's HYDAT envelope (`publish.forecast_percentiles`), and a station with none has
 *               none. On the 2026-10-23 feed: 07FC008 and 08FB012, new roster stations.
 *   undefined   it reads that day, or no run reaches it (the shipped "no forecast"), or the question is not a day.
 */
export declare function aheadWhy(row: NonNullable<Index>["stations"][string] | null | undefined, quantity: Quantity, horizon: Horizon): AheadWhy | undefined;
/**
 * What a panel's donors contribute to `estimate` for one quantity and horizon: every member reporting a reading, while
 * the section has a target area. THE ONE RULE for it — `answerFrom` (the sheet, and the rows under the answer) and
 * `panelStanding` (the map's per-class values) both take their contributions from here.
 */
export declare function contributionsOf(panel: Panel, index: NonNullable<Index>, quantity: Quantity, horizon: Asked): Contribution[];
/**
 * THE MAP'S READING OF A PANEL: the percentile `answerFrom` answers, or -0.01 where it answers with nothing — the same
 * contributions and the same `estimate`, without building the rows a sheet shows (the map asks ~18.5k classes per feed
 * or horizon, and the rows were most of that cost). Held to `answerFrom` on every section of the fixture release
 * (`conformance/src/release.test.ts`).
 */
export declare function panelStanding(panel: Panel, index: NonNullable<Index>, quantity: Quantity, horizon: Horizon): number;
