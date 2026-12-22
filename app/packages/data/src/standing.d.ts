/**
 * THE CONDITIONS MAP'S STANDINGS, SPLIT INTO WHAT NEVER CHANGES AND WHAT CHANGES WITH THE FEED (owner 2026-10-21: "we
 * need to do the same painting speed up for the conditions map too").
 *
 * A section's standing is `answerFrom(its panel, the feed, quantity, horizon)` — and the panel is the release's: which
 * donors speak for it and the section's own target area (paint + flow-area). So everything that depends on the
 * SECTION is fixed for the release, and only the feed, the quantity and the horizon move. Measured on r-7b6e802bf22b:
 * 249,415 sections with a panel, 3,281 panels, 4,586 distinct target areas — and only **18,548 distinct (panel, area)
 * pairs**. Every section of one pair gets the same answer from the same feed, because the weights depend on nothing
 * else (`estimate` reads the members and the target area, nothing more).
 *
 * So a section's CLASS (`StandingClasses.classOf`: a (panel, target area) pair, or a lake's own station) is fixed for the
 * release, and a feed refresh or a horizon change asks one standing PER CLASS (`classStanding`, computed when a loaded
 * section first needs it — hundreds per change, not 18.5k). The map writes the class's value into each section's
 * feature-state as its tile arrives (`@app/map` `colouring.ts`, the `standing` channel). Not per panel: two sections of
 * one panel with different target areas weigh the same donors differently, so a per-panel value would be a different
 * answer from the sheet's for most of them.
 *
 * ONE ARITHMETIC (AGENTS 23, rule 25): `sectionStanding` is the only place a standing is read off a panel or a lake
 * station; the route map's path (`usePanelStandings`) and the class path both call it, so the map and the
 * sheet cannot disagree. `conformance/src/release.test.ts` holds every class value to the sheet's own answer
 * (`answerFrom`) for every section of the fixture release, on both readers, at every horizon and quantity.
 *
 * ONE SPEAKER (T105): "which gauge speaks for this section?" is `speakerFor` — its panel, else the station in its lake,
 * else nothing. The map's classes, the viewport standings and the conditions sheet (`useSpeaker` / `sheetLead` in
 * @app/ui) all ask it. `section_gauge` (`gaugeForSection`) is NOT a speaker: it stays the reach-to-station match record
 * (the trace), and the sheet once quoted its station for 54,386 sections the map left uncoloured.
 */
import { type GroupForecastDay, type Horizon } from "@app/core";
import { answerFrom, type Quantity } from "./panel";
import type { BasinMember, Panel, PanelMember, SectionId, StationId } from "./index";
/** The live feed's index, as `answerFrom` reads it. */
export type FeedIndex = Parameters<typeof answerFrom>[1];
/**
 * WHO SPEAKS FOR A SECTION: its donor panel (at the section's own target area), or the station standing IN its lake.
 * Null (from `speakerFor`) is nothing: the map leaves the water uncoloured and the sheet refuses.
 */
export type Speaker = {
    readonly kind: "panel";
    readonly panel: Panel;
} | {
    readonly kind: "lake";
    readonly station: StationId;
};
/** What one class of sections asks the feed: one speaker, shared by every section of the class. */
export type StandingClass = Speaker;
/**
 * THE ONE DECISION (T105): which gauge speaks for this section, from what the release holds about it — its panel
 * (`panelsFor`) and the station in its lake (`lakeStationsFor`).
 *
 * A PANEL WINS over a lake station, as the viewport path always had it (lakes were set first and panels written over).
 * `section_gauge` is not an input: a match is not a speaker (the panel's own gate, `panel.py` `eligible`, decides who
 * may speak; `shed.py`'s match has no regulation or record gate).
 */
export declare function speakerFor(panel: Panel | undefined, lake: StationId | undefined): Speaker | null;
/**
 * (T1342) DOES THIS SPEAKER FIT THE WATER, the one decision the Conditions view's refusal and the view strip's grey tab both
 * read, T105's "the refusal only where nothing speaks": a lake's own station speaks; a panel speaks when it has gauges (a panel with
 * gauges and no catchment area still has them to read and draw, even where its estimate says "no-station"); no speaker is none.
 */
export declare function speakerFit(speaker: Speaker | null): "fits" | "none";
/** Whether `station` is one of the speaker's own: a member of its panel, or its lake's station. */
export declare function speaks(speaker: Speaker | null, station: string | null | undefined): boolean;
/**
 * WHICH OF THE SPEAKER'S STATIONS THE SHEET LEADS WITH (its chart and reading): the reader's pick when it is one of
 * the speaker's; else the heaviest reporting donor (`rows` are `answerFrom`'s, in weight order), any donor, the panel's
 * first member (offline: no rows); a lake's own station; nothing where nothing speaks. Never a station the speaker
 * does not hold, so the sheet cannot quote a gauge the map does not colour by.
 */
export declare function sheetLead(speaker: Speaker | null, rows: readonly {
    readonly station: StationId;
    readonly percentile: number | null;
}[], picked: StationId | null): StationId | null;
/**
 * (T567, owner 2026-11-10: "flow is always the leading option. flow is what we care about most. [level] is just
 * auxiliary.") THE ONE LEAD OF A WATER AND DAY, chosen in FLOW whatever the chart shows: `sheetLead` over the flow
 * answer's rows. Only where NO gauge of the water answers in flow that day does the lead fall to the level answer's
 * ranking (`levelOnly`: the card says so). Level never picks its own lead. The card, the row list, the dot and the chart
 * read this one answer.
 */
export declare function leadOver(speaker: Speaker | null, rows: {
    readonly discharge: readonly {
        readonly station: StationId;
        readonly percentile: number | null;
    }[];
    readonly level: readonly {
        readonly station: StationId;
        readonly percentile: number | null;
    }[];
}, picked: StationId | null, want?: "discharge" | "level"): {
    lead: StationId | null;
    levelOnly: boolean;
    ranked: "discharge" | "level";
};
/**
 * (T823, owner 2026-11-16: "Allow, with a warning") IS THIS WATER SMALL NEXT TO THE GAUGE THAT SPEAKS FOR IT? A gauge far
 * bigger than the water may still speak (the map colours by it, the sheet and a spot read it), and then the release's
 * plain warning goes with its reading. WHEN is Python's: `flow-small` flags, per section, each panel member that drains
 * much more than the section (`Panel.small`, read by `panelsFor` and the map's classes alike); the app computes no ratio
 * and no threshold. `lead` is the station actually shown — `leadOver`'s lead or the reader's pick. A lake speaker (its
 * own station, a level) is never small; a station the speaker does not hold is never flagged.
 */
export declare function smallNextToGauge(speaker: Speaker | null, lead: StationId | null): boolean;
/**
 * (T823) THE WARNING ITSELF for that speaker and lead: the release's sentence (the conditions meta's
 * `SMALL_WATER_TEXT_KEY`, word for word) where `smallNextToGauge`, else null. Every surface that names a speaker's
 * reading (the Conditions sheet's gauge card, a spot's frozen estimate) shows this, never a sentence of its own.
 */
export declare function smallWaterText(speaker: Speaker | null, lead: StationId | null): string | null;
/**
 * THE STATIC HALF, for one release: each section's class, the classes, and the basins' stations. Built once per release
 * (`WaterSource.standingClasses`); the map labels a section with `classOf` as its tile arrives.
 */
export interface StandingClasses {
    /** The release the classes were built from. A different object is a different labelling: the map relabels. */
    readonly release: string;
    readonly classes: readonly StandingClass[];
    /** A section's class, or null when nothing speaks for it (drawn as unmeasured water, as before). */
    classOf(section: number): number | null;
    /** Each catchment's stations (the zoomed-out field), as `basinMembers` reads them. */
    readonly basins: ReadonlyMap<string, readonly BasinMember[]>;
}
/**
 * A SECTION'S STANDING — the one reading, for the map in either path and for the class values.
 *
 *   null    nothing speaks for it (no panel, no lake station, the lake's station not transmitting, or offline)
 *   -0.01   a panel or a lake station exists but answered this question with nothing (the "no baseline" dash)
 *   0..1    the percentile
 *
 * A PANEL WINS over a lake station, as the viewport path always had it (lakes were set first and panels written over).
 */
export declare function sectionStanding(panel: Panel | undefined, lake: StationId | undefined, idx: FeedIndex, quantity: Quantity, horizon: Horizon): number | null;
/** The standing of one speaker (`sectionStanding`'s arithmetic, after `speakerFor` has decided who speaks). */
export declare function speakerStanding(speaker: Speaker | null, idx: FeedIndex, quantity: Quantity, horizon: Horizon): number | null;
/** Every class's standing for this feed, quantity and horizon, in class order; NaN where `sectionStanding` is null. */
export declare function classStandings(c: StandingClasses, idx: FeedIndex, quantity: Quantity, horizon: Horizon): Float64Array;
/** One class's standing (`speakerStanding` of its speaker); NaN where that is null. */
export declare function classStanding(c: StandingClasses, i: number, idx: FeedIndex, quantity: Quantity, horizon: Horizon): number;
/**
 * THE FIELD — one value per catchment, from every gauge in it (`basinStanding`), in the reader's quantity and horizon.
 * A group with nothing to say is LEFT OUT: at a province on screen "we cannot say" is one answer, not two.
 */
export declare function basinStandings(basins: ReadonlyMap<string, readonly BasinMember[]>, idx: FeedIndex, quantity: Quantity, horizon: Horizon): Map<string, number>;
/** One section of a release, as a source reads it: its panel's id, the members, and the section's target area. */
export interface PanelledSection {
    sid: number;
    panel: number;
    areaKm2: number | null;
    /** (T823) its flagged members (`Panel.small`), one object per (panel, flags) so it can key the class */
    small?: Panel["small"];
}
/**
 * THE CLASSES, from what a source holds: every panelled section (any order), the panels' members, the lake sections'
 * stations, and the basins. A class is one (panel, target area) pair — the only inputs `answerFrom` reads off a section
 * — or one lake station for a section no panel speaks for. Looked up by binary search over the sorted section ids in
 * two typed arrays (~2 MB for the province's ~250k panelled sections). No string key, tuple or Set per section: the
 * release's sections arrive in id order (paint's runs), so the build at the first Conditions visit is one pass.
 */
export declare function buildStandingClasses(release: string, sections: Iterable<PanelledSection>, members: ReadonlyMap<number, readonly PanelMember[]>, lakes: ReadonlyMap<SectionId | number, StationId>, basins: ReadonlyMap<string, readonly BasinMember[]>): StandingClasses;
/**
 * (T1189) ONE GROUP'S FORECAST ROW INPUT: its gauges' percentiles for Now and days 1..`last` in the quantity shown, folded by
 * core's `forecastGroup` (the steady set, the coverage; T1299 each day's flow move, `dayMove`). The feed carries no level forecast and no temperature forecast, so
 * a level group's days come back with no percentile and the row says so. Null: no feed at all.
 */
export declare function basinForecastDays(members: readonly BasinMember[], idx: FeedIndex, quantity: Quantity, last: number): GroupForecastDay[] | null;
