import { useMemo } from "react";
import { type DonorRow, type Horizon, type PanelAnswer, type Quantity, type WaterSource, type SectionId,
         type StationId } from "@app/data";
import { changeLowWaterNote, donorState, CONDITIONS_WORDS, disagreeNote, donorBecause, donorCounted, donorDetailLine, donorFacts, donorRelation, donorLastReport,
         donorPinTitle, donorReads, donorReason, noSignalSentence, donorRowLabel, donorSilent, donorVotes, donorWeightLine,
         changeStopsShort, lowWaterCaveat, rises, estimateHeadline, forecastDoubt, estimateRange, estimateRank, type EstimateRankRow, spotChange, estimateSentence, gaugeChoiceLabel, HORIZON_LABELS, isAhead, metresApart, rankedOnWords, changeKind, changeRatio, riseThenFall, wallIso,
         panelCamera, ROUTE_MARK_PX, refusalIsAboutTheDay, regulatedNote, SAME_PLACE_M, shortRecordNote, silentLine, sizeApart, tidalNote,
         throughLakeNote, interval,
         backwaterNote, comparedDay, changeExplainer, diversionNote, unplacedNote, type DonorAsk, type SectionKey, type Units } from "@app/core";
import { bandShort, standing, type Standing } from "@app/core";
import { donorMapKey, donorMapLabel, hereMapLabel, joinMapLabel, routeLegend } from "@app/core";
import { gaugeSides, groupGauges, isDonorSide, stateAt, type GaugeGroup, type GaugeSide } from "@app/core";
import { useAsync } from "../async";
import { horizonChips, type HorizonChipVM } from "./horizon";

/* ============================================================ CONDITIONS VIEW ====
 *
 * P12a: what `DonorPanel` and `ConditionsPanel` draw, finished. The sentences are core's
 * (`conditions.ts`, pinned whole); the CHOICES — which station leads, which notes appear,
 * which day the range is for — are made here, so the components only draw.
 */

/** One donor row, every line finished. */
export interface DonorRowVM {
  station: string;
  /**
   * The member's index in the panel's weight order (`PanelAnswer.rows`) — its TONE. The same index its pin, its route,
   * its key and its switch chip carry, so a row and its pin are one colour though silent members are not drawn.
   */
  row: number;
  name: string | null;
  /** Not reporting: drawn in the quiet tone, contributes nothing. */
  quiet: boolean;
  /** The row's chart is the one showing. */
  on: boolean;
  /** The weight bar's width, never below 1% so a real share stays visible. */
  bar: `${number}%`;
  weightLine: string;
  reads: string;
  /** A quiet gauge's last report, local and labelled — or that it is not known. Null for a reporting gauge. */
  lastReport: string | null;
  facts: string;
  /** How this gauge relates to the water being read, in one plain line; null for a gauge on this water. */
  relation: string | null;
  /** (T920) the gauge legend's second line: what it reads, when a quiet gauge last spoke, and its facts, one line */
  detail: string;
  /** Why it counts what it counts; null for a quiet gauge, which counts nothing. */
  because: string | null;
  /** The row's screen-reader name. */
  label: string;
}

/**
 * A mark on the route map: `row` is the donor's index, null for "you are here".
 *
 * `kind` is the SHAPE (owner 2026-10-21: the spot must not look like a gauge); `label` is
 * what is written beside it on the map — a gauge's share, the spot's words; `rank` orders
 * the labels, heaviest gauge first, so a crowded valley keeps the label that matters most.
 */
export interface DonorPinVM {
  lat: number; lon: number; row: number | null; title: string;
  kind: "here" | "gauge"; label: string | null; rank: number;
  /** (T1560) the gauge's name, drawn beside its dot only zoomed in (`TRACE_NAME_MINZOOM`); null: none */
  name?: string | null;
  /** (T982) a counted gauge's share of the estimate, 0-1: the map draws its dot by it (shade and size). Null: no share to draw. */
  share: number | null;
}
export interface DonorKeyVM { row: number | null; label: string }

/** (T252) here to the gauge ALONG THE RIVER, km — only where the path is drawn and the release has reach lengths */
export const alongKm = (r: DonorRow): number | null =>
  (r.route?.alongM != null && r.route.path.length > 0 ? r.route.alongM / 1000 : null);

/**
 * (T168) EACH STATION'S SIDE — on this water or a donor (core `gaugeSide`), by station. Null until the waters are read
 * (`useGaugeSides`), and on a saved spot, which froze none: the surfaces then draw one run, as before.
 */
export type GaugeSides = ReadonlyMap<string, GaugeSide> | null;

/** A surface's items grouped (core `groupGauges`): own first, each group's not-reporting members under its fold. */
export type GaugeGroupVM<T> = GaugeGroup<T>;

/** One donor's route, for the overlay: its chain of reaches, spot first, and both ends. */
export interface DonorRouteVM {
  row: number;
  /** The donor's station: the row a tap on the list picks, whose path the map then highlights. */
  station: string;
  /** Where the GAUGE sits: downstream is drawn solid, upstream dashed. */
  role: "up" | "down";
  path: readonly SectionKey[];
  from: { lat: number; lon: number } | null;
  to: { lat: number; lon: number } | null;
  /**
   * (T252) THE CONFLUENCE, on the gauge's-water half of a route on another water: marked at the downstream end of `at`
   * (the tributary's last reach) where it meets `into` (the confluence reach) — the map finds the point in the tiles'
   * own geometry — and labelled `joinMapLabel` ("joins at the mouth of … · about N km along the river").
   */
  mark?: { at: SectionKey; into: SectionKey; label: string };
}

export interface DonorMapVM {
  camera: { lon: number; lat: number; zoom: number };
  /** Remounts the map only when the frame genuinely changes (a map reads its camera once). */
  key: string;
  pins: readonly DonorPinVM[];
  keys: readonly DonorKeyVM[];
  unplaced: string | null;
  /** The reaches between here and the gauges, unioned. */
  chain: readonly SectionKey[];
  /** Each placed donor's route, in weight order — what the overlay copies out of the tiles. */
  routes: readonly DonorRouteVM[];
  /** (T168) The key's gauges grouped, own first, the not-reporting under each group's fold; null without sides. */
  keyGroups: readonly GaugeGroupVM<DonorKeyVM>[] | null;
  /** The key's line samples: only the roles drawn. */
  legend: readonly { role: "up" | "down"; label: string }[];
  /** Every mark's extent [w, s, e, n] — what the opening camera frames (T881: it is the only frame; no Fit button). */
  bbox: readonly [number, number, number, number];
  /** (T817) The tone row of a gauged lake's own station that has a reading: drawn live, not as a quiet member; else null. */
  liveRow: number | null;
}

export type DonorVM =
  | {
      ok: false; heading: string; reason: string;
      /** The chips, kept when the refusal is about the CHOSEN DAY (`no-forecast`), so the
       *  reader can step back from it; null when another day would not change the answer. */
      horizons: readonly HorizonChipVM[] | null;
      /** Every member is silent (no-record, no-forecast): the line naming them. Null with no members. */
      silent: string | null;
      /** (T1866) Under "forecast-elsewhere": each small water's own forecast, under its own name ("Chehalis River near Harrison Mills: Far higher"). */
      elsewhere: readonly string[];
      /**
       * (T568) THE MAP STAYS WHEN THE ESTIMATE DOES NOT ANSWER: every located member is a pin that says why it does not
       * count (its state, in `donorMapLabel`'s words). Same frame (camera, key) the answering sheet has.
       */
      map: DonorMapVM | null;
      /**
       * (T1937, Dawson 2026-12-25, q-words-104 "No level forecast, with a button to Flow") Under Level, a coming day the gauges forecast only in flow:
       * the tile keeps its place and offers Flow. A flow's rank stood there under Level, beside today's rank of the LEVEL: the Skagit
       * read "Higher than normal" now and "Far lower than normal" on Saturday, with nothing forecast to change.
       */
      flowOnly?: { heading: string; headline: string; line: string; button: string };
    }
  | {
      ok: true;
      heading: string;
      /**
       * (T1043, owner 2026-11-23: "add ranked on flow at top") which quantity the estimate is ranked in, said at the top of
       * the box when it is not the one the card shows (core `rankedOnWords`: "(ranked on flow)"); null when they agree.
       */
      rankedNote: string | null;
      headline: string;
      /** "by then", drawn quieter after the headline, on a forecast; null for now. */
      headlineSuffix: string | null;
      sentence: string;
      range: string;
      /** (T1517) the rank said once, as three short rows (Rank, Sure, From); null under Change, which says `sentence` and `range` */
      rank: readonly EstimateRankRow[] | null;
      /** (T1824) under Change: the answer in one short line, and the short sentences in the fold under it; null on every other view */
      change: ReturnType<typeof spotChange> | null;
      /**
       * (T367) WHERE THE ESTIMATE SITS, 0–1: the estimate and its interval, for the tile's scale bar on the map's own
       * ramp — the flow ramp (a percentile), or under Change the change ramp (the change's coded ratio, falling ←
       * steady → rising: the same number the map paints).
       */
      scale: { at: number; lo: number; hi: number; ramp: "flow" | "change" };
      horizons: readonly HorizonChipVM[];
      /** Null until the routes are in, or when no donor can be placed. */
      map: DonorMapVM | null;
      listLabel: string;
      /** (T920) the gauge legend's fold: "4 gauges behind this estimate" (every member, the silent ones too) */
      gaugesFold: string;
      /** Only the members that speak at this horizon; the silent ones are in `silent`. */
      rows: readonly DonorRowVM[];
      /**
       * (T168) EVERY member's row, grouped: on this water first, then the donors; in each, the reporting ones listed and
       * the rest (silent and unranked) under a closed fold. Null without sides (a saved spot, or still reading): draw
       * `rows` and `silent`, as before. With groups, `silent` is not drawn — its members are the folds' rows.
       */
      groups: readonly GaugeGroupVM<DonorRowVM>[] | null;
      /** "Not reporting: …" — the members hidden from the table and the map, each with its last data time. */
      silent: string | null;
      shortRecord: string | null;
      regulated: string | null;
      /** The tide (T78): one sentence, Level only, where a reporting member's station is tidal; else null. */
      tidal: string | null;
      /** A lake's standing backwater (T160): one sentence, Level only, where a reporting member's station is backed
       *  up by a lake below it; else null. */
      backwater: string | null;
      /** A gauge on a diversion canal (T696): one sentence, Flow and Level, where a reporting member's station stands on
       *  one; else null. */
      diversion: string | null;
      /** (T2143, owner "A", "Both texts") No gauge on this water, or none that fits it, and other rivers answer: the line that says so; else null. */
      alone: string | null;
      /** (T296) Every counted gauge reaches this water through a lake: "Measured below Pitt Lake — …"; else null. */
      throughLake: string | null;
      disagree: string | null;
      /**
       * Under Change, where a counted gauge's change is ELF's alone (T157, core `changeLowWaterNote`): the low-water
       * caveat the charted gauge's Change block says, said for the spot's own answer; null otherwise.
       */
      lowWater: string | null;
      /** (T1841, T1866) Why the app is not sure of the forecast shown (core `forecastDoubt`); null otherwise. */
      far: string | null;
      explainer: string;
    };

export interface DonorViewOptions {
  /** The CHOSEN day: today on a live sheet, the visit on a saved spot. Never the clock. */
  day: Date;
  /**
   * (T830) The INSTANT the answer is asked at, where it is not the day's start: a live sheet today asks at the clock
   * (`ConditionsVM.ref`, the one the gauge switch reads). Read against the day's midnight, every reading made after
   * 06:00 that cannot be ranked (Capilano's level, which has no band) was past the age line and named "Not reporting",
   * while the switch beside it said reporting. Absent (a saved spot): the day.
   */
  ref?: number;
  /** (T1205) the real instant a reading's age is judged at (`now()`), never the picked day; absent: `ref` stands in. */
  now?: number;
  horizon: Horizon;
  /** Where the reader is, for "you are here". */
  from: { lat: number; lon: number } | null;
  /** The route map's measured size; the camera fits each axis to its own dimension. */
  size: { width: number; height: number };
  selected: StationId | null;
  /** Rows are controls (the caller has a chart to steer). */
  pickable: boolean;
  /** The time zone times are said in — for tests; left out, the device's. */
  zone?: string;
  /**
   * The quantity this answer is in — the one the map is painting. Only the tide's sentence reads it (Level only,
   * T78); left out (a saved spot, which did not record it), the tide is not said.
   */
  quantity?: Quantity;
  /**
   * (T971) The quantity the ESTIMATE is ranked in, when it is not `quantity` (a water's Conditions card: the estimate is the
   * lead's, in Flow, whatever the gauge card shows). It decides the horizon chips (Change is Flow only); left out, `quantity`.
   */
  rankedIn?: Quantity;
  /** (T2001) the units chosen: the land that drains to a gauge; left out, metric */
  units?: Units;
  /** (T1866) What the water is called ("river", "lake"), where the page knows. */
  noun?: string;
  /** (T168) Each member's side; null or absent: one run, as before. */
  sides?: GaugeSides;
  /**
   * (T175) THE WATER ITSELF, where no tap says where the reader is (a water opened from search or the list): its box
   * [w, s, e, n] from the release (`WaterSource.waterBox`). The route map frames it with the gauges, so the water being
   * read is on the map it opens with — a lone gauge 20 km down the valley used to fill the frame and the creek was off
   * it. Ignored when `from` is given: the tap is the place then.
   */
  place?: readonly [number, number, number, number] | null;
  /**
   * (T817) A GAUGED LAKE'S OWN STATION (`ConditionsVM.own`): a lake has no donors, so its map held "you are here" alone,
   * framed on a point in open water (Harrison Lake, owner 2026-11-16: "the map looks super weird and not visible"). Its
   * pin and key line are drawn, and the camera frames it with the place.
   */
  own?: { lat: number; lon: number; name: string; label: string; key: string; live: boolean } | null;
}

/** (T1841, T1866) The marks an answer carries: those of the gauges that make half of it or more. */
export function doubtsOf(rows: readonly Pick<DonorRow, "weight" | "far" | "apart">[]): { readonly far: boolean; readonly apart: boolean } {
  const half = (mark: "far" | "apart") => rows.reduce((a, r) => a + (r[mark] ? r.weight : 0), 0) >= 0.5;
  return { far: half("far"), apart: half("apart") };
}
/** (T1866) "Browns River near Courtenay: A big rise expected. The app is not sure of this forecast.": a gauge's own forecast, with what to know before trusting it. */
const ownForecastLine = (r: DonorRow, said: string): string =>
  [`${r.route?.name || r.station}: ${said}.`, forecastDoubt(r, comparedDay(r.changeFrom)), r.lowWater ? lowWaterCaveat(changeRatio(r.percentile!)) : null].filter(Boolean).join(" ");

/** (T1866) Refused though a gauge here has a forecast: that gauge has no share of an estimate, and its own forecast stands under its own name. */
export const standsAlone = (a: PanelAnswer["answer"]): boolean => !a.ok && a.why === "forecast-elsewhere";

/** The donor panel's view model, from an answer. Pure: a saved spot builds it from frozen data. */
export function donorView(value: PanelAnswer, o: DonorViewOptions): DonorVM {
  const { answer, rows } = value;
  /*
   * SILENT MEMBERS ARE HIDDEN, AND NAMED (owner 2026-10-22). A member with no reading at this horizon is not a row and
   * not a pin; `silentLine` names it under the table with its last data time. Core decides which are silent (the same
   * rule `donorReads` words), against the CHOSEN day.
   */
  const ref = o.ref ?? o.day.getTime();
  const nowOf = o.now !== undefined ? { now: o.now } : {};   // (T1205) the real instant, apart from the day asked
  const silent = silentLine(rows, { ref, ...nowOf, horizon: o.horizon, ...(o.zone ? { zone: o.zone } : {}) });
  /*
   * A ROW'S TONE IS ITS INDEX IN THE PANEL'S WEIGHT ORDER, not its place among the rows shown. The gauge switch lists
   * every member by that index, so the switch's dot, the row and the pin are one colour; and silent members weigh 0
   * and sort last, so the speaking ones keep the first tones anyway — a hidden member never shifts a shown one's hue.
   */
  const tone = new Map(rows.map((r, i) => [r, i]));
  const shown = rows.filter((r) => !donorSilent(r, { ref, ...nowOf, horizon: o.horizon }));
  const toneOf = (r: DonorRow) => tone.get(r)!;

  // where "here" is for a distance: the tap, else the middle of the water's box
  const here0 = o.from ?? (o.place ? { lat: (o.place[1] + o.place[3]) / 2, lon: (o.place[0] + o.place[2]) / 2 } : null);
  const located = (r: DonorRow) => r.route?.lat != null && r.route?.lon != null;
  /*
   * THE FRAME'S MEMBERS: located, and silent only for the quantity or the day asked — not a gauge that is not reporting
   * at all (`quiet`, `not-realtime`), which speaks in neither quantity and would only widen the frame.
   */
  const framed = rows.filter((r) => {
    const k = donorState(r, { ref, ...nowOf, horizon: o.horizon }).kind;
    return located(r) && k !== "quiet" && k !== "not-realtime";
  });
  // (T175) no tap: the water's own box stands for the place (both corners), so the water is in the frame
  const corners = !o.from && o.place
    ? [{ lat: o.place[1], lon: o.place[0] }, { lat: o.place[3], lon: o.place[2] }] : [];
  /*
   * (T568) ONE FRAME PER WATER. The camera fits EVERY located member, whichever quantity is asked and whether or not
   * the estimate answers: a member silent in one quantity used to leave the frame, so the Flow / Level toggle re-zoomed
   * (and remounted) the map. The pins below are the members that speak (or, on a refusal, every located member, each
   * saying why it does not count), but the frame is the same.
   */
  const own = o.own ?? null;
  const ownAt = own ? [{ lat: own.lat, lon: own.lon }] : [];
  // (T881) each mark framed whole — a gauge with room for its share pill, the spot with its pin and words
  const gaugePx = { px: ROUTE_MARK_PX.gauge };
  const camera = panelCamera([...framed.map((r) => ({ lat: r.route!.lat!, lon: r.route!.lon!, ...gaugePx })),
                              ...ownAt.map((p) => ({ ...p, ...gaugePx })), ...corners,
                              ...(o.from ? [{ ...o.from, px: ROUTE_MARK_PX.here }] : [])], null, o.size);
  // On a refusal no member speaks, yet the map stays: its pins are the members, each with its state.
  // (T1561, owner 2026-12-13: "the map shows proper gauges for both options"; "Count only used ones") THE USED MEMBERS: those that VOTE in the
  // answer, in the quantity and day asked (counted, weight above 0). Under an answer the map pins them, the fold counts them and
  // the list shows them (members not reporting today keep their own not-reporting fold).
  const used = answer.ok ? shown.filter((r) => donorState(r, { ref, ...nowOf, horizon: o.horizon }).kind === "reads" && r.weight > 0) : [];
  const near = used.some((r) => r.near !== undefined);   // (T2143) gauges nearby answer, not a panel
  const pinned = answer.ok ? used : framed;
  const placed = pinned.filter(located);
  // A gauge AT the tap absorbs "you are here" — two pins on one pixel read as one lost.
  const from = o.from;
  const atSpot = from
    ? placed.find((r) => metresApart(from, { lat: r.route!.lat!, lon: r.route!.lon! })
                         <= SAME_PLACE_M)
    : undefined;
  const here = CONDITIONS_WORDS.youAreHere;
  /*
   * THE SPOT IS ALWAYS MARKED NOW, gauge at the spot or not. It used to be absorbed into a
   * gauge within `SAME_PLACE_M`, because both were the same teardrop and two on one pixel
   * read as one lost. The spot is a pin STANDING on the place and a gauge a dot lying on it
   * (owner 2026-10-21: different icons), so both show: the dot at the pin's point. The
   * absorbing words stay on the gauge's own title — it IS the gauge you are standing at.
   */
  const pts = [...framed.map((r) => ({ lat: r.route!.lat!, lon: r.route!.lon! })), ...ownAt,
               ...(from ? [from] : corners)];
  const drawn = placed.filter((r) => (r.route?.path.length ?? 0) > 0);
  // (T168) on this water first: the key reads own gauges first, and their labels win a crowded map (`rank`)
  const sides = o.sides ?? null;
  const sideOf = (r: DonorRow): GaugeSide => sides?.get(r.station) ?? "donor";
  const alone = standsAlone(answer);
  const ask = { ref, ...nowOf, horizon: o.horizon, alone };
  // every key stays in sight: each names a pin drawn on the map (a silent member has neither), so none folds
  const placedGroups = sides
    ? groupGauges(placed, sideOf, (r) => stateAt(r, ask), { horizon: o.horizon, keep: () => true }) : null;
  const keyOrder = placedGroups ? placedGroups.flatMap((g) => g.shown) : placed;
  const rankOf = new Map(keyOrder.map((r, i) => [r, i]));
  const keyOf = (r: DonorRow): DonorKeyVM => ({ row: toneOf(r), label: donorMapKey(r, ask) });
  /*
   * (T881, owner 2026-11-18, on Babine Lake — Main Body: "Lakes or other things without a meaningful map here don't need to
   * include gauge map..") A ROUTE MAP DRAWS A GAUGE OR IS NOT DRAWN. Its only other mark is "you are here", which says
   * nothing the sheet's own heading has not: the map is null then, as it is with nothing to frame. That is a water with no
   * member at all (a lake or creek no gauge is near enough to: "No gauge on this water is close enough"), a refusal whose
   * every member is not reporting or not real-time (those are not framed, so not pinned), and an answer whose members
   * have no known place (the rows under it still name each one). A gauged lake's own station is a gauge on the map (T817).
   */
  const drawsAGauge = placed.length > 0 || own !== null;
  const map: DonorMapVM | null = value.routesReady && camera && drawsAGauge ? {
    camera,
    key: `${camera.lon.toFixed(3)},${camera.lat.toFixed(3)},${camera.zoom.toFixed(1)}`,
    pins: [
      ...placed.map((r): DonorPinVM => {
        const row = toneOf(r);
        return { lat: r.route!.lat!, lon: r.route!.lon!, row, kind: "gauge",
                 title: alone ? donorMapKey(r, ask) : donorPinTitle(r, r === atSpot), ...(r.route?.name ? { name: r.route.name } : {}), label: donorMapLabel(r, ask), rank: sides ? rankOf.get(r) ?? row : row,
                 share: !alone && donorState(r, ask).kind === "reads" ? r.weight : null };
      }),
      // (T817) a gauged lake's own station, in the first gauge tone (a lake has no donors to share the tones with)
      ...(own ? [{ lat: own.lat, lon: own.lon, row: 0, kind: "gauge" as const, title: own.name, label: own.label, rank: 0, share: null }] : []),
      // LAST, so it draws over a gauge at the same place.
      ...(from ? [{ lat: from.lat, lon: from.lon, row: null, title: here, kind: "here" as const,
                    label: hereMapLabel(), rank: -1, share: null }] : []),
    ],
    keys: [
      ...(from ? [{ row: null, label: here }] : []),
      ...(own ? [{ row: 0, label: own.key }] : []),
      ...keyOrder.map(keyOf),
    ],
    keyGroups: placedGroups?.map((g) => ({ ...g, shown: g.shown.map(keyOf), folded: g.folded.map(keyOf) })) ?? null,
    unplaced: unplacedNote(pinned.length - placed.length),
    chain: [...new Set(pinned.flatMap((r) => r.route?.path ?? []))],
    routes: drawn.flatMap((r): DonorRouteVM[] => {
      const to = { lat: r.route!.lat!, lon: r.route!.lon! }, path = r.route!.path, j = r.route!.join;
      const base = { row: toneOf(r), station: r.station };
      // A GAUGE ON ANOTHER WATER: this water flows down to the confluence (solid), then the gauge's water comes down
      // to it (dashed) — two lines in the gauge's one tone, meeting where the waters do.
      if (j === undefined) return [{ ...base, role: r.near !== undefined ? r.route!.role : r.role, path, from, to }];
      // (T252) the confluence: the tributary's last reach ends where it meets the confluence reach `path[j]`
      const at = r.route!.joinSide === "spot" ? path[j - 1] : path[j + 1];
      const mark = at === undefined ? undefined
        : { at, into: path[j]!, label: joinMapLabel(r.route!.joinWater, alongKm(r)) };
      return [{ ...base, role: "down", path: path.slice(0, j + 1), from, to: null },
              { ...base, role: "up", path: path.slice(j), from: null, to, ...(mark ? { mark } : {}) }];
    }),
    legend: routeLegend(drawn.map((r) => (r.near !== undefined ? r.route!.role : r.role))),
    bbox: [Math.min(...pts.map((p) => p.lon)), Math.min(...pts.map((p) => p.lat)),
           Math.max(...pts.map((p) => p.lon)), Math.max(...pts.map((p) => p.lat))],
    liveRow: own?.live ? 0 : null,
  } : null;

  const aheadDay = isAhead(o.horizon) && o.horizon !== "change";
  if (aheadDay && o.quantity === "level" && (answer.ok ? o.rankedIn === "discharge" : answer.why === "flow-forecast-only")) {
    const W = CONDITIONS_WORDS.noLevelForecast;
    return { ok: false, heading: CONDITIONS_WORDS.noEstimate, reason: W.line, horizons: horizonChips(o.horizon), silent: null, elsewhere: [], map,
             flowOnly: { heading: HORIZON_LABELS[o.horizon].heading, headline: W.headline, line: W.line, button: W.flow } };
  }
  // (T1950) since when there is no signal, from the members it was read for
  const since = !answer.ok && answer.why === "no-signal" ? rows.find((r) => r.noSignal)?.noSignal : undefined;
  // (T2152, owner 2026-12-29) under Flow the page says "flow", also where the level was tried after it and is what the app could not answer
  const saidOf = o.quantity === "discharge" ? o.quantity : o.rankedIn ?? o.quantity;
  if (!answer.ok)
    return { ok: false, heading: CONDITIONS_WORDS.noEstimate,
             reason: since ? noSignalSentence(since, o.now ?? ref, saidOf, o.zone) : donorReason(answer.why, o.horizon, saidOf, o.noun, value.model),
             horizons: refusalIsAboutTheDay(answer.why) ? horizonChips(o.horizon) : null,
             // T143: under a flow-only forecast the members are not without one — "No forecast this far ahead: …" under
             // the reason that says the forecast is there, in flow, would contradict it
             silent: answer.why === "flow-forecast-only" ? null : silent,
             elsewhere: alone ? rows.filter((r) => donorState(r, ask).kind === "reads").map((r) => ownForecastLine(r, donorMapLabel(r, ask))) : [], map };
  const e = answer.value;

  function rowVM(r: DonorRow): DonorRowVM {
    const on = o.selected != null && r.station === o.selected;
    const reads = donorReads(r, { ref, ...nowOf, horizon: o.horizon });
    const lastReport = !donorCounted(r) ? donorLastReport(r.observedAt) : null;
    const facts = donorFacts(r, o.units);
    return {
      station: r.station, row: toneOf(r), name: r.route?.name ?? null, quiet: !donorCounted(r), on,
      bar: `${Math.max(1, Math.round(r.weight * 100))}%`,
      weightLine: donorWeightLine(r),
      reads, lastReport, facts,
      detail: donorDetailLine(reads, lastReport, facts),
      relation: !sides || !isDonorSide(sideOf(r)) ? null : donorRelation({
        station: r.station, name: r.route?.name ?? null, role: r.near !== undefined && r.route ? r.route.role : r.role, reaches: r.route?.path.length ?? 0,
        ...(r.near !== undefined ? { near: true } : {}),
        joined: r.route?.join !== undefined,
        km: here0 && r.route?.lat != null && r.route?.lon != null
          ? metresApart(here0, { lat: r.route.lat, lon: r.route.lon }) / 1000 : null,
        alongKm: alongKm(r), joinWater: r.route?.joinWater ?? null,
        apart: sizeApart(r.areaRatio) }),
      because: donorCounted(r) && r.near === undefined ? donorBecause(r) : null,
      label: donorRowLabel(r, o.pickable, on, { ref, ...nowOf, horizon: o.horizon }),
    };
  }

  // (T1841, T1866) said of the spot where gauges with such a forecast make half of its answer or more
  // (T1956) the day that gives most of the answer its forecast; gauges of today beside one old one: today
  const than = o.horizon === "change" ? comparedDay(mostWeight(rows, wallIso(o.day)), wallIso(o.day)) : null;
  const doubt = forecastDoubt(doubtsOf(rows), than);

  // (T1903) a rise that ELF alone gives for half of the answer or more is not one the app is sure of (`CHANGE_LOW_WATER_RISE`)
  const rise = o.horizon === "change" && rises(changeRatio(e.percentile));
  const unsure = doubt !== null || (rise && rows.reduce((a, r) => a + (r.lowWater ? r.weight : 0), 0) >= 0.5);
  // the last day any gauge of the answer reaches; an older feed does not say it
  const ends = rows.filter((r) => r.weight > 0).map((r) => r.forecastEnds);
  const by = o.horizon === "change" && ends.length && ends.every((d) => d !== undefined) ? { last: ends.sort().at(-1)!, today: wallIso(o.day) } : undefined;
  const short = by !== undefined && changeStopsShort(by.last, by.today);

  // (T1862) a big rise and then a big fall is said where such gauges make half of the answer or more, by the last of their days
  const risers = rows.filter((r) => r.riseThenFall !== undefined);
  const riseBy = o.horizon === "change" && changeKind(changeRatio(e.percentile)) === "big-rise" && risers.reduce((a, r) => a + r.weight, 0) >= 0.5
    ? risers.map((r) => r.riseThenFall!).sort().at(-1)! : null;

  return {
    ok: true,
    heading: short ? CONDITIONS_WORDS.changeShort : HORIZON_LABELS[o.horizon].heading,
    rankedNote: o.quantity && o.rankedIn && o.rankedIn !== o.quantity ? rankedOnWords(o.rankedIn) : null,
    headline: riseBy ? riseThenFall(riseBy, wallIso(o.day)) : estimateHeadline(e, o.horizon),
    // "by then" is about a DAY; Change spans the window and its heading says so
    headlineSuffix: aheadDay ? CONDITIONS_WORDS.byThen : null,
    sentence: estimateSentence(e, o.horizon, value.changeEnds, unsure),
    range: estimateRange(e, o.day, o.horizon),
    rank: o.horizon === "change" ? null : estimateRank(e, doubt !== null, sides && o.noun && rows.some((r) => r.weight > 0) && rows.every((r) => !(r.weight > 0) || !isDonorSide(sideOf(r))) ? o.noun : null),
    change: o.horizon === "change" ? spotChange(e, value.changeEnds, unsure, by, than) : null,
    scale: { at: e.percentile, lo: interval(e)[0] / 100, hi: interval(e)[1] / 100,
             ramp: o.horizon === "change" ? "change" : "flow" },
    horizons: horizonChips(o.horizon),
    map,
    listLabel: CONDITIONS_WORDS.donorList,
    gaugesFold: CONDITIONS_WORDS.gaugesFold(used.length),
    rows: used.map(rowVM),
    // (T1561, owner 2026-12-13: "the list shows only those 5") the list is the used members; a member not reporting today stays in its own
    // not-reporting fold (and, without groups, in the `silent` line), but one that reports another quantity, is not ranked or stood back is no row
    groups: sides ? groupGauges(rows.filter((r) => used.includes(r) || !shown.includes(r)), sideOf, (r) => stateAt(r, ask), { horizon: o.horizon })
      .map((g) => ({ ...g, shown: g.shown.map(rowVM), folded: g.folded.map(rowVM) })) : null,
    silent,
    shortRecord: shortRecordNote(rows),
    regulated: regulatedNote(rows),
    tidal: o.quantity ? tidalNote(rows, o.quantity) : null,
    backwater: o.quantity ? backwaterNote(rows, o.quantity) : null,
    diversion: diversionNote(rows),
    throughLake: throughLakeNote(rows),
    // not where a gauge of its own river is in the list: that one fits, also while it is silent
    // (T2165) a list of the feed's own says itself what the estimate rests on
    alone: value.basis?.note ?? (value.alone ? CONDITIONS_WORDS.nearbyRivers : near && !rows.some((r) => r.sameRiver) ? CONDITIONS_WORDS.nearbyRiversUnfit : null),
    disagree: disagreeNote(e, o.horizon),
    far: doubt,
    lowWater: o.horizon === "change" ? lowWaterNote(shown, rise) : null,
    explainer: o.horizon === "change" ? `${changeExplainer(short, than)} ${CONDITIONS_WORDS.explainer}`
      : near ? CONDITIONS_WORDS.explainerNearby : CONDITIONS_WORDS.explainer,
  };
}

/**
 * The members voting in the answer whose change is ELF's alone (`DonorRow.lowWater`), said by core (T157). Voting, not
 * merely reading (core `donorVotes`): a reserve member that stood back is not part of "this change".
 */
/** (T1956) The day that the gauges with most of the weight compare their forecasts with. */
function mostWeight(rows: readonly DonorRow[], today: string): string {
  const by = new Map<string, number>([[today, 0]]);
  for (const r of rows) by.set(r.changeFrom ?? today, (by.get(r.changeFrom ?? today) ?? 0) + r.weight);
  return [...by].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

function lowWaterNote(rows: readonly DonorRow[], rise: boolean): string | null {
  const counted = rows.filter(donorVotes);
  const low = counted.filter((r) => r.lowWater).map((r) => r.station);
  return changeLowWaterNote(low, low.length === counted.length, rise);
}

/** One choice in the chart's gauge switcher (owner 2026-10-21: the switch sits by the plot it controls). */
export interface GaugeChoiceVM {
  station: string;
  name: string | null;
  /**
   * "35%", "<1%", or the member's state — "not reporting", "no forecast", "flow forecast only" — in the words its dot
   * on the route map and its key say (core `donorMapLabel`), at the day and horizon the sheet is on (T157).
   */
  share: string;
  quiet: boolean;
  on: boolean;
  /** The donor's index, so the switcher's dot is its pin's and its row's colour. */
  row: number;
  label: string;
  /** (T2213) how high the water at this gauge is now, and the label that says it; null: it reads nothing to compare */
  water: { readonly standing: Exclude<Standing, "no-record">; readonly label: string } | null;
}

/**
 * THE GAUGE SWITCHER, beside the chart: every donor in the panel's weight order, the one the chart shows marked. Empty
 * when there is nothing to switch between (one gauge, or none) — a single option is not a choice.
 *
 * AT THE DAY AND HORIZON ASKED (T157): a member's word is its state there, as its row and its dot say it. It said
 * "quiet" for every member that did not count, so on a flow-only day under Level the switcher called every gauge quiet
 * under a sheet saying they have a flow forecast.
 */
export function gaugeChoices(allRows: readonly DonorRow[], lead: StationId | null,
                             ask: DonorAsk = {}): GaugeChoiceVM[] {
  // (T1561, owner 2026-12-13: "if flow is selected then level only gauges should not be in drop down") the picker lists the gauges that
  // report the quantity asked; the one the box shows stays (a link's gauge or a pick is never hidden)
  const shownRows = allRows.map((r, i) => ({ r, i })).filter(({ r }) => r.station === lead || donorState(r, ask).kind !== "other-quantity");
  if (shownRows.length < 2) return [];
  return shownRows.map(({ r, i }) => {
    const on = r.station === lead;
    const s = donorState(r, ask), word = s.kind === "reads" && !ask.horizon ? standing(s.percentile) : "no-record";
    return { station: r.station, name: r.route?.name ?? null, share: donorMapLabel(r, ask),
             water: word === "no-record" ? null : { standing: word, label: gaugeChoiceLabel(r, on, ask, bandShort(word)) },
             quiet: !donorCounted(r), on, row: i, label: gaugeChoiceLabel(r, on, ask) };
  });
}

/**
 * (T168) THE SWITCH GROUPED: `gaugeChoices` own first, each group's not-reporting chips under its fold — except the chip
 * the chart shows, which stays in sight. Null without sides or without a choice to make.
 */
export function gaugeChoiceGroups(rows: readonly DonorRow[], lead: StationId | null,
                                  ask: DonorAsk, sides: GaugeSides):
  GaugeGroupVM<GaugeChoiceVM>[] | null {
  const choices = gaugeChoices(rows, lead, ask);
  if (!sides || !choices.length) return null;
  const row = new Map(rows.map((r) => [r.station as string, r]));
  return groupGauges(choices, (c) => sides.get(c.station) ?? "donor", (c) => stateAt(row.get(c.station)!, ask),
                     { horizon: ask.horizon ?? 0, keep: (c) => c.on });
}

/**
 * (T168) WHICH SIDE EACH STATION IS ON for this section (core `gaugeSides` over `WaterSource.gaugeWaters`). Null while
 * reading, without a section or stations, or when the source cannot say (an old test double): the surfaces then draw
 * one run, as before — never a guess at "on this water".
 */
export function useGaugeSides(source: WaterSource, section: SectionId | null,
                              stations: readonly StationId[]): { readonly sides: GaugeSides; /** not known is never "none of its own" */ readonly state: "loading" | "ready" | "failed" } {
  const key = stations.join(",");
  const got = useAsync(async () => {
    if (section === null || !stations.length) return null;
    const w = await source.gaugeWaters(section, stations);
    return gaugeSides(stations, { waters: w.waters, section }, w.gauges, w.own);
  }, `gaugesides:${section ?? ""}:${key}`, section !== null && stations.length > 0);
  const asked = section !== null && stations.length > 0, sides = got.state === "ready" ? got.value : null, state = asked ? got.state : "ready";
  return useMemo(() => ({ sides, state }), [sides, state]);
}

/** `donorView`, memoised for a component. */
export function useDonorView(value: PanelAnswer, o: DonorViewOptions): DonorVM {
  const { day, ref, now, horizon, from, size, selected, pickable, quantity, rankedIn, noun, units, sides, place, own } = o;
  const t = day.getTime();
  const lat = from?.lat;
  const lon = from?.lon;
  const { width, height } = size;
  const placeKey = place ? place.join(",") : "";
  const ownKey = own ? [own.lat, own.lon, own.name, own.label, own.key, own.live].join("|") : "";
  return useMemo(
    () => donorView(value, { day: new Date(t), ...(ref !== undefined ? { ref } : {}), ...(now !== undefined ? { now } : {}), horizon,
                             from: lat != null && lon != null ? { lat, lon } : null,
                             size: { width, height }, selected, pickable,
                             ...(quantity ? { quantity } : {}), ...(rankedIn ? { rankedIn } : {}), ...(noun ? { noun } : {}), ...(units ? { units } : {}), sides: sides ?? null,
                             place: placeKey ? place ?? null : null, own: ownKey ? own ?? null : null }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the box and the lake's own gauge by value
    [value, t, ref, now, horizon, lat, lon, width, height, selected, pickable, quantity, rankedIn, noun, units, sides, placeKey, ownKey]);
}
