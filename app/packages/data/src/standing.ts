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
import { FORECAST_SURE_COVER, basinStanding, changeKind, changeRatio, donorCounted, whoSpeaks, forecastGroup, recordFactor, recordYears, rises, type BasinVote, type ForecastGauge, type GroupChange, type GroupForecastDay,
         type Horizon } from "@app/core";
import { answerFrom, dayMove, doubted, panelStanding, panelStations, reading, turnedByPast, type Asked, type Quantity } from "./panel";
import type { BasinMember, Panel, PanelMember, SectionId, StationId } from "./index";

/** The live feed's index, as `answerFrom` reads it. */
export type FeedIndex = Parameters<typeof answerFrom>[1];

/**
 * WHO SPEAKS FOR A SECTION: its donor panel (at the section's own target area), or the station standing IN its lake.
 * Null (from `speakerFor`) is nothing: the map leaves the water uncoloured and the sheet refuses.
 */
export type Speaker =
  | { readonly kind: "panel"; readonly panel: Panel }
  | { readonly kind: "lake"; readonly station: StationId };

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
export function speakerFor(panel: Panel | undefined, lake: StationId | undefined): Speaker | null {
  if (panel) return { kind: "panel", panel };
  if (lake !== undefined) return { kind: "lake", station: lake };
  return null;
}

/**
 * (T1342) DOES THIS SPEAKER FIT THE WATER, the one decision the Conditions view's refusal and the view strip's grey tab both
 * read, T105's "the refusal only where nothing speaks": a lake's own station speaks; a panel speaks when it has gauges (a panel with
 * gauges and no catchment area still has them to read and draw, even where its estimate says "no-station"); no speaker is none.
 */
export function speakerFit(speaker: Speaker | null): "fits" | "none" {
  if (!speaker) return "none";
  if (speaker.kind === "lake") return "fits";
  return panelStations(speaker.panel).length > 0 ? "fits" : "none";
}

/** Whether `station` is one of the speaker's own: a member of its panel, or its lake's station. */
export function speaks(speaker: Speaker | null, station: string | null | undefined): boolean {
  if (!speaker || station == null) return false;
  return speaker.kind === "lake" ? speaker.station === station
    : panelStations(speaker.panel).includes(station as StationId);
}

type LeadRow = { readonly station: StationId; readonly percentile: number | null; readonly answered?: true };
/** A gauge the box can open on: it counts now, or (T2022) with no signal at any gauge here it counted when the phone last asked. */
export const leads = (r: LeadRow): boolean => donorCounted(r) || r.answered === true;

/**
 * WHICH OF THE SPEAKER'S STATIONS THE SHEET LEADS WITH (its chart and reading): the reader's pick when it is one of
 * the speaker's; else the heaviest reporting donor (`rows` are `answerFrom`'s, in weight order), any donor, the panel's
 * first member (offline: no rows); a lake's own station; nothing where nothing speaks. Never a station the speaker
 * does not hold, so the sheet cannot quote a gauge the map does not colour by.
 */
export function sheetLead(speaker: Speaker | null,
                          rows: readonly LeadRow[],
                          picked: StationId | null): StationId | null {
  if (!speaker) return null;
  if (speaks(speaker, picked)) return picked;
  if (speaker.kind === "lake") return speaker.station;
  return rows.find(leads)?.station ?? rows[0]?.station
    // (T2143) where gauges nearby answer the flow, never the panel's own unfit one; below a big dam that is no gauge
    ?? (speaker.panel.near ? speaker.panel.near.members[0]?.station : panelStations(speaker.panel)[0]) ?? null;
}

/**
 * (T567, owner 2026-11-10: "flow is always the leading option. flow is what we care about most. [level] is just
 * auxiliary.") THE ONE LEAD OF A WATER AND DAY, chosen in FLOW whatever the chart shows: `sheetLead` over the flow
 * answer's rows. Only where NO gauge of the water answers in flow that day does the lead fall to the level answer's
 * ranking (`levelOnly`: the card says so). Level never picks its own lead. The card, the row list, the dot and the chart
 * read this one answer.
 */
export function leadOver(speaker: Speaker | null,
                         rows: { readonly discharge: readonly LeadRow[]; readonly level: readonly LeadRow[] },
                         picked: StationId | null,
                         want: "discharge" | "level" = "discharge"): { lead: StationId | null; levelOnly: boolean; ranked: "discharge" | "level" } {
  // (T2022) with no signal, what answered last stands in only where nothing answers now in either quantity: a live reading wins
  const live = rows.discharge.some((r) => donorCounted(r)) || rows.level.some((r) => donorCounted(r));
  const says = (r: LeadRow): boolean => (live ? donorCounted(r) : leads(r));
  const flowAnswers = speaker?.kind === "panel" && rows.discharge.some(says);
  const levelAnswers = speaker?.kind === "panel" && rows.level.some(says);
  // (T1561, owner 2026-12-13 "one control driving it ... it should drive all") `ranked` is the quantity the ESTIMATE is in: the card's
  // own pick (`want`) where the level answer exists, else flow; only where nothing answers in flow does level take over unasked.
  // The lead (the gauge the box opens on) is still chosen in flow.
  // (T2143) never where the panel's flow is left to gauges nearby: the gauge that has the level there does not fit this water, and the map
  // says nothing by it; it answers only when Level is asked
  const steps = levelAnswers && (want === "level" || !(speaker.kind === "panel" && speaker.panel.near));
  const ranked = want === "level" && levelAnswers ? "level" : flowAnswers || !steps ? "discharge" : "level";
  if (flowAnswers || !steps) return { lead: sheetLead(speaker, rows.discharge, picked), levelOnly: false, ranked };
  return { lead: sheetLead(speaker, rows.level, picked), levelOnly: true, ranked };
}

/**
 * (T823, owner 2026-11-16: "Allow, with a warning") IS THIS WATER SMALL NEXT TO THE GAUGE THAT SPEAKS FOR IT? A gauge far
 * bigger than the water may still speak (the map colours by it, the sheet and a spot read it), and then the release's
 * plain warning goes with its reading. WHEN is Python's: `flow-small` flags, per section, each panel member that drains
 * much more than the section (`Panel.small`, read by `panelsFor` and the map's classes alike); the app computes no ratio
 * and no threshold. `lead` is the station actually shown — `leadOver`'s lead or the reader's pick. A lake speaker (its
 * own station, a level) is never small; a station the speaker does not hold is never flagged.
 */
export function smallNextToGauge(speaker: Speaker | null, lead: StationId | null): boolean {
  return smallWaterText(speaker, lead) !== null;
}

/**
 * (T823) THE WARNING ITSELF for that speaker and lead: the release's sentence (the conditions meta's
 * `SMALL_WATER_TEXT_KEY`, word for word) where `smallNextToGauge`, else null. Every surface that names a speaker's
 * reading (the Conditions sheet's gauge card, a spot's frozen estimate) shows this, never a sentence of its own.
 */
export function smallWaterText(speaker: Speaker | null, lead: StationId | null): string | null {
  if (speaker?.kind !== "panel" || lead === null) return null;
  const small = speaker.panel.small;
  return small && small.stations.includes(lead) ? small.text : null;
}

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
export function sectionStanding(panel: Panel | undefined, lake: StationId | undefined, idx: FeedIndex,
                                quantity: Quantity, horizon: Horizon): number | null {
  return speakerStanding(speakerFor(panel, lake), idx, quantity, horizon);
}

/** The standing of one speaker (`sectionStanding`'s arithmetic, after `speakerFor` has decided who speaks). */
export function speakerStanding(speaker: Speaker | null, idx: FeedIndex, quantity: Quantity,
                                horizon: Horizon): number | null {
  if (!idx) return null;                         // offline: colour nothing rather than colour wrong
  if (!speaker) return null;
  if (speaker.kind === "panel") return panelStanding(speaker.panel, idx, quantity, horizon);
  const row = idx.stations[speaker.station as string];
  if (!row) return null;                         // not transmitting: say nothing
  const p = reading(row, quantity, horizon);
  return typeof p === "number" ? p : -0.01;
}

/** Every class's standing for this feed, quantity and horizon, in class order; NaN where `sectionStanding` is null. */
export function classStandings(c: StandingClasses, idx: FeedIndex, quantity: Quantity,
                               horizon: Horizon): Float64Array {
  const out = new Float64Array(c.classes.length);
  for (let i = 0; i < c.classes.length; i++) out[i] = classStanding(c, i, idx, quantity, horizon);
  return out;
}

/** One class's standing (`speakerStanding` of its speaker); NaN where that is null. */
export function classStanding(c: StandingClasses, i: number, idx: FeedIndex, quantity: Quantity,
                              horizon: Horizon): number {
  const k = c.classes[i];
  if (!k) return NaN;
  const v = speakerStanding(k, idx, quantity, horizon);
  return v === null ? NaN : v;
}

/**
 * THE FIELD — one value per catchment, from every gauge in it (`basinStanding`), in the reader's quantity and horizon.
 * A group with nothing to say is LEFT OUT: at a province on screen "we cannot say" is one answer, not two.
 */
export function basinStandings(basins: ReadonlyMap<string, readonly BasinMember[]>, idx: FeedIndex,
                               quantity: Quantity, horizon: Horizon): Map<string, number> {
  const out = new Map<string, number>();
  if (!idx) return out;
  for (const [basin, members] of basins) {
    // (T1857) who speaks is told from the gauges reporting now, on every day alike (as `forecastGroup`)
    const gauges = members.map((m) => ({ ...m, years: recordYears(m.years, quantity) }));
    const now = gauges.filter((m) => typeof reading(idx.stations[m.station as string], quantity, 0) === "number");
    const speaks = new Set(whoSpeaks(now));
    const at = (h: Asked): number | null => {
      const votes: BasinVote[] = [];
      for (const m of gauges) {
        if (!speaks.has(m) && now.includes(m)) continue;
        const r = reading(idx.stations[m.station as string], quantity, h);
        if (typeof r === "number") votes.push({ percentile: r, areaKm2: m.areaKm2, years: m.years });
      }
      return basinStanding(votes);
    };
    const p = at(horizon);
    // (T2022) an old forecast's change that goes another way only by what is past is not told, as on the rivers (`turnedByPast`)
    if (typeof p === "number" && !(horizon === "change" && turnedByPast(members, idx, p, () => at("changeWhole")))) out.set(basin, p);
  }
  return out;
}

/** One section of a release, as a source reads it: its panel's id, the members, and the section's target area. */
export interface PanelledSection {
  sid: number; panel: number; areaKm2: number | null;
  /** (T823) its flagged members (`Panel.small`), one object per (panel, flags) so it can key the class */
  small?: Panel["small"];
  /** (T2143) its gauges nearby (`Panel.near`), one object per list so it can key the class; a section with no panel of its own has panel -1 */
  near?: Panel["near"];
}

/**
 * THE CLASSES, from what a source holds: every panelled section (any order), the panels' members, the lake sections'
 * stations, and the basins. A class is one (panel, target area) pair — the only inputs `answerFrom` reads off a section
 * — or one lake station for a section no panel speaks for. Looked up by binary search over the sorted section ids in
 * two typed arrays (~2 MB for the province's ~250k panelled sections). No string key, tuple or Set per section: the
 * release's sections arrive in id order (paint's runs), so the build at the first Conditions visit is one pass.
 */
export function buildStandingClasses(release: string, sections: Iterable<PanelledSection>,
                                     members: ReadonlyMap<number, readonly PanelMember[]>,
                                     lakes: ReadonlyMap<SectionId | number, StationId>,
                                     basins: ReadonlyMap<string, readonly BasinMember[]>): StandingClasses {
  const classes: StandingClass[] = [];
  /** panel -> target area (none as NaN: a Map key compares NaN equal to itself) -> (T823) its `small` (one shared object
   *  per panel and flags, or undefined) -> class */
  const byPanel = new Map<number, Map<number, Map<Panel["small"], number>>>();
  /** (T2143) list -> the panels, as above: the gauges nearby answer alike whatever the section's own size, so theirs is not in the key */
  const byNear = new Map<Panel["near"], typeof byPanel>();
  let sids: number[] = [], cls: number[] = [];
  let sorted = true;
  for (const s of sections) {
    const area = s.near && s.panel < 0 ? 0 : s.areaKm2 ?? NaN;
    let panels = s.near ? byNear.get(s.near) : byPanel;
    if (!panels) byNear.set(s.near, (panels = new Map()));
    let byArea = panels.get(s.panel);
    if (!byArea) panels.set(s.panel, (byArea = new Map()));
    let bySmall = byArea.get(area);
    if (!bySmall) byArea.set(area, (bySmall = new Map()));
    let k = bySmall.get(s.small);
    if (k === undefined) {
      k = classes.length;
      bySmall.set(s.small, k);
      classes.push(speakerFor({ areaKm2: s.areaKm2, members: members.get(s.panel) ?? [],
                               ...(s.small ? { small: s.small } : {}), ...(s.near ? { near: s.near } : {}) }, undefined)!);
    }
    if (sids.length && s.sid <= sids[sids.length - 1]!) sorted = false;
    sids.push(s.sid);
    cls.push(k);
  }
  if (!sorted) {
    const order = sids.map((_, i) => i).sort((a, b) => sids[a]! - sids[b]!);
    sids = order.map((i) => sids[i]!);
    cls = order.map((i) => cls[i]!);
  }
  // WHO SPEAKS is `speakerFor`'s (a panel wins over a lake station): a lake class only where it answers "the lake"
  const byStation = new Map<string, number>();
  const extra: [number, number][] = [];
  for (const [sid, station] of lakes) {
    const n = Number(sid);
    const speaker = speakerFor(at(sids, n) >= 0 ? PANELLED : undefined, station);
    if (speaker?.kind !== "lake") continue;
    let k = byStation.get(station as string);
    if (k === undefined) {
      k = classes.length;
      byStation.set(station as string, k);
      classes.push(speaker);
    }
    extra.push([n, k]);
  }
  extra.sort((a, b) => a[0] - b[0]);
  const ids = new Float64Array(sids.length + extra.length), of = new Int32Array(ids.length);
  for (let i = 0, j = 0, o = 0; o < ids.length; o++) {
    if (j >= extra.length || (i < sids.length && sids[i]! < extra[j]![0])) { ids[o] = sids[i]!; of[o] = cls[i++]!; }
    else { ids[o] = extra[j]![0]; of[o] = extra[j++]![1]; }
  }
  const classOf = (section: number): number | null => {
    const i = at(ids, section);
    return i < 0 ? null : of[i]!;
  };
  return { release, classes, classOf, basins };
}

/** A section a panel speaks for, as `speakerFor` sees it when only that a panel exists matters (the class build). */
const PANELLED: Panel = { areaKm2: null, members: [] };

/** Where `section` sits in sorted `ids`, or -1. */
function at(ids: ArrayLike<number>, section: number): number {
  let lo = 0, hi = ids.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, s = ids[mid]!;
    if (section < s) hi = mid - 1;
    else if (section > s) lo = mid + 1;
    else return mid;
  }
  return -1;
}

/**
 * (T1189) ONE GROUP'S FORECAST ROW INPUT: its gauges' percentiles for Now and days 1..`last` in the quantity shown, folded by
 * core's `forecastGroup` (the steady set, the coverage; T1299 each day's flow move, `dayMove`). The feed carries no level forecast and no temperature forecast, so
 * a level group's days come back with no percentile and the row says so. Null: no feed at all.
 */
export function basinForecastDays(members: readonly BasinMember[], idx: FeedIndex, quantity: Quantity,
                                  last: number): GroupForecastDay[] | null {
  if (!idx) return null;                         // the feed is not here: the row says so (`offline`), never an empty group
  const gauges = members.map((m): ForecastGauge => ({
    areaKm2: m.areaKm2, years: recordYears(m.years, quantity), regulated: m.regulated, insideKm2: m.insideKm2,
    readings: Array.from({ length: last + 1 }, (_, d) => reading(idx.stations[m.station as string], quantity, d as Horizon)),
    moves: Array.from({ length: last + 1 }, (_, d) => dayMove(idx.stations[m.station as string], quantity, d)),
    doubts: Array.from({ length: last + 1 }, (_, d) => d > 0 && doubted(idx.stations[m.station as string], quantity, d as Horizon)),
  }));
  return forecastGroup(gauges, last);
}

/** (T1903) a rise that ELF alone gives: it does not know of rain or snow melt, and the river's page is not sure of it either */
const lowWaterRise = (row: NonNullable<FeedIndex>["stations"][string] | undefined): boolean =>
  row?.change?.lowWater === true && rises(changeRatio(row.change.discharge));

/**
 * (T2103) ONE GROUP'S EXPECTED CHANGE, for the sentence under Change: the value the map paints the group by (`basinStandings`), and whether the
 * app is sure of it, by the rule that makes a day of the row pale. Null: no feed at all.
 */
export function basinChange(members: readonly BasinMember[], idx: FeedIndex): GroupChange | null {
  if (!idx) return null;
  const rows = members.map((m) => ({ m, row: idx.stations[m.station as string] }));
  const gauges = rows.map(({ m, row }): ForecastGauge => ({
    areaKm2: m.areaKm2, years: recordYears(m.years, "discharge"), regulated: m.regulated, insideKm2: m.insideKm2,
    readings: [reading(row, "discharge", 0), reading(row, "discharge", "change")], doubts: [false, doubted(row, "discharge", "change") || lowWaterRise(row)],
  }));
  const change = forecastGroup(gauges, 1, (p) => changeKind(changeRatio(p)))[1]!;
  // the days are said of the gauges that vote the value: not one that does not speak here, has too short a record, or no catchment beside one that has
  const speak = new Set(whoSpeaks(gauges.filter((g) => g.readings[0] !== null)));
  const told = gauges.map((g, i) => ({ g, row: rows[i]!.row })).filter(({ g }) => g.readings[1] !== null && (g.readings[0] === null || speak.has(g)) && recordFactor(g.years) > 0);
  const sized = told.some(({ g }) => (g.areaKm2 ?? 0) > 0);
  const ends = told.filter(({ g }) => !sized || (g.areaKm2 ?? 0) > 0).map(({ row }) => row?.change?.ends);
  return { percentile: basinStandings(new Map([["", members]]), idx, "discharge", "change").get("") ?? null,
           unsure: change.doubt === true || change.cover < FORECAST_SURE_COVER,
           ends: ends.length && ends.every((d) => d !== undefined) ? ends.sort().at(-1)! : null };
}
