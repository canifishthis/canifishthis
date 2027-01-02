/**
 * (T1332 stage C) THE INFO CARD'S FACTS, worded: what the release's water facts (`waterFacts.ts`, one water's
 * `WaterFactsOf`) say of one water, as the owner picked it on 2026-11-30 ("B+A"): ANSWER TILES (a question, a big answer,
 * a sub line; MODELLED where the figure is a model's), then "Fish seen here", then (rank 4) one shut "More about this
 * lake / river" fold. The reach tile is `infoReach.ts`'s; the runs table `infoRuns.ts`'s; "Along the river" is
 * `infoAlong.ts`'s.
 *
 * ABSENCE (AGENTS 32): a fact the data does not hold makes NO tile, row or line — never "none", "unknown" or a dash. A
 * water with no facts at all gets null from every function here, and the card draws nothing for it.
 *
 * ACCESS (`access` Rec Sites / BC Parks, OGL; `access_osm` OpenStreetMap, ODbL): two tables, combined only here, at
 * display. A tile that uses an OSM value carries `osm` and the † mark, and the caption then ends with the OSM credit.
 * (T1354) OSM points next to private land (`access_points.possibly_private`) are in no tile: one line in the caption,
 * just before the OSM credit, says they may be private.
 */
import { areaWords } from "./lakeFacts";
import { depthText, feetOf, type DepthUnit } from "./depthUnits";
import { DEFAULT_UNITS, depthUnitOf, kmFigure, kmMark, SQ_MILE_KM2, waterTempText, type Units } from "./units";
import { INFO_CARD_WORDS } from "./infoWords";
import { grouped } from "./grouped";
import { kmText } from "./format";
import { possiblyPrivateLine } from "./infoAccess";
import { kmFromMouth, reachTile, reachWords, runsDoubt } from "./infoReach";
import type { WaterFactsOf } from "./waterFacts";
import { stockFishCode, type StockRow } from "./stocking";
import type { SheetKey } from "./regs/sheetKey";
import type { SheetVM } from "./regs/model";
import { WATER_FACTS_ENUMS, type AccessOsmRow, type AccessPointsRow, type AccessRow, type LakeRow, type ReachRow, type SpeciesRow,
         type StreamRow } from "./waterFacts.generated";

const W = INFO_CARD_WORDS;

/** One answer tile. `sub` null: no sub line. `modelled`: the MODELLED tag is drawn inside it. `osm`: an OpenStreetMap
 *  value is in it (the † is already in the words; the caption carries the credit). */
export interface InfoTile {
  readonly key: "deep" | "big" | "clear" | "launch" | "road" | "camping" | "august" | "seaRun";
  readonly question: string;
  readonly answer: string;
  readonly sub: string | null;
  readonly modelled: boolean;
  readonly osm: boolean;
  /** (T2212) small under the answer on the Facts card: "in 1977", "in B.C." */
  readonly small: string | null;
  /** the screen reader's line for the tile */
  readonly label: string;
}

/** The tiles in order (2 a row, wrapping) and the caption under them (null: none). */
export interface InfoTiles {
  readonly tiles: readonly InfoTile[];
  readonly caption: string | null;
}

/** What the card is about: the water's kind (core `item.kind`), its area (core `item.area_ha`) and its facts. */
export interface InfoWater {
  readonly kind: string | null;
  readonly areaHa: number | null;
  /** `outsideKm` (T1869): the river's km below the B.C. border, when its mouth is outside B.C. */
  /** `leavesBc` (T2136): the lake goes on outside B.C., so its size and shoreline are the part in B.C. */
  readonly facts: (WaterFactsOf & { readonly outsideKm?: number; readonly leavesBc?: boolean }) | null;
}

/** The water's own noun for the card's words: "lake"; a stream's from its size word ("creek", "river"), else "stream". */
export function infoNoun(kind: string | null, stream: StreamRow | null): string {
  if (kind === "lake") return "lake";
  const w = stream?.size_word ?? null;
  return w ? w.split(" ").pop()! : "stream";
}

/** An elevation's feet (not a depth: it keeps metres and feet together). */
const feetText = (m: number): string => `${grouped(feetOf(m))} ft`;
const join = (xs: readonly (string | null | undefined | false)[]): string | null => {
  const s = xs.filter((x): x is string => typeof x === "string" && x.length > 0).join(" · ");
  return s || null;
};

/** (T1401, owner's data: 2,464 lakes) the Secchi depth as a plain band: under 2 m cloudy, 2 to 5 m fairly clear, over 5 m clear */
const clarityBand = (m: number): string => (m < 2 ? W.tiles.clarity.cloudy : m <= 5 ? W.tiles.clarity.fairly : W.tiles.clarity.clear);

function tile(key: InfoTile["key"], question: string, answer: string, sub: string | null, modelled = false, osm = false, small: string | null = null): InfoTile {
  return { key, question, answer, sub, modelled, osm, small, label: W.tileLabel(question, answer, sub, modelled) };
}

// ---- access: Rec Sites / BC Parks + OSM, combined at display ---------------------------------------------------------

const LAUNCH_RANK = WATER_FACTS_ENUMS.launch_type;
const best = (a: AccessRow["launch_type"], b: AccessRow["launch_type"]): AccessRow["launch_type"] =>
  a === null ? b : b === null ? a : LAUNCH_RANK.indexOf(a) >= LAUNCH_RANK.indexOf(b) ? a : b;

interface AccessTiles { readonly tiles: InfoTile[]; readonly caption: string | null; readonly dock: boolean | "osm";
                        readonly marina: boolean | "osm" }

function accessTiles(a: AccessRow | null, o: AccessOsmRow | null, points: readonly AccessPointsRow[], near: string | null): AccessTiles {
  const T = W.tiles;
  const tiles: InfoTile[] = [];
  const subjects: string[] = [];
  let rec = false, parks = false, osm = false;
  const recN = a?.launches ?? 0, osmN = o?.launches ?? 0;
  const dock: boolean | "osm" = a?.dock ? true : o?.dock ? "osm" : false;
  const marina: boolean | "osm" = o?.marina ? "osm" : false;
  if (recN + osmN > 0) {
    const type = best(recN ? a!.launch_type : null, osmN ? o!.launch_type : null);
    const usesOsm = osmN > 0 || dock === "osm" || marina === "osm";
    tiles.push(tile("launch", T.launch, T.publicLaunches(recN + osmN),
      join([type, dock && T.dockToo, marina && T.marinaToo, usesOsm && W.osmMark]), false, usesOsm));
    subjects.push(T.accessSubjects.launch);
    rec ||= recN > 0 || dock === true;
    osm ||= usesOsm;
  }
  if (a?.road) {
    tiles.push(tile("road", a.road === "trail_or_boat" ? T.recSiteWay : T.road, a.road === "2wd" ? T.road2wd : a.road === "4wd" ? T.road4wd : T.roadTrail, T.roadSub[a.road]));
    subjects.push(T.accessSubjects.road);
    rec = true;
  }
  const sites = a?.camp_sites ?? 0;
  if (sites > 0) {
    tiles.push(tile("camping", T.camping, T.sites(sites), a?.park_camping ? T.recSiteAndPark : T.recSite));
    subjects.push(T.accessSubjects.camping);
    rec = true;
    parks ||= a?.park_camping === true;
  } else if (a && a.park_camping !== null) {
    // (T1939) false is an answer here: a park with camping is near, and the water is not in it
    tiles.push(tile("camping", T.camping, a.park_camping ? T.parkCampground : T.parkCampgroundNear(near), null));
    subjects.push(T.accessSubjects.camping);
    parks = true;
  }
  const launchShown = tiles.some((t) => t.key === "launch");
  const sources: string[] = [...(rec ? [T.recSitesSource] : []), ...(parks ? [T.bcParksSource] : [])];
  // (T1354) OSM points next to private land: in no tile, one line of their own; OSM's words, so the credit follows
  const privateLine = possiblyPrivateLine(points);
  osm ||= privateLine !== null;
  const parts = [subjects.length ? T.accessCaption(subjects, sources) : null, privateLine, osm ? W.osmCredit : null];
  const caption = subjects.length || privateLine ? parts.filter(Boolean).join(" ") : null;
  // a dock or marina with no launch: not lost, it goes to the "More about" fold
  return { tiles, caption, dock: launchShown ? false : dock, marina: launchShown ? false : marina };
}

// ---- tiles -----------------------------------------------------------------------------------------------------------

function lakeTiles(l: LakeRow | null, areaHa: number | null, unit: DepthUnit, leavesBc: boolean): InfoTile[] {
  const T = W.tiles;
  const out: InfoTile[] = [];
  if (l?.max_depth) {
    const chart = l.max_depth_source === "chart";
    out.push(tile("deep", T.deep, depthText(l.max_depth, unit),
      join([l.max_depth_year !== null && (chart ? String(l.max_depth_year) : T.measured(l.max_depth_year)), chart && T.chartLine])));
  }
  if (areaHa) {
    const [ha, acres] = areaWords(areaHa).split(" · ");
    out.push(tile("big", T.big, ha!, join([leavesBc && T.inBc, acres])));
  }
  if (l?.secchi) {
    out.push(tile("clear", T.clear, depthText(l.secchi, unit),
      join([clarityBand(l.secchi), l.secchi_year !== null && String(l.secchi_year)]), false, false, l.secchi_year !== null ? T.inYear(l.secchi_year) : null));
  }
  return out;
}

function streamTiles(s: StreamRow | null, units: Units, outside: boolean): InfoTile[] {
  const T = W.tiles;
  const out: InfoTile[] = [];
  // (T1458) a river's length in km, or in miles under Imperial
  // (T1869) the length is the part in B.C.: a river whose mouth is outside says so
  // (T2123, owner 2026-12-28) the length is the big answer, the size in words under it; a river with no length keeps its size
  const len = !s?.length ? null : units === "imperial" ? `${kmFigure(s.length, units)} ${kmMark(units)}`
    : `${s.length < 10 ? kmText(s.length) : grouped(Math.round(s.length))} km`;
  const size = s?.size_word ? s.size_word.charAt(0).toUpperCase() + s.size_word.slice(1) : null;
  if (len) out.push(tile("big", T.long, len, join([outside && T.inBc, size]), false, false, outside ? T.inBc : null));
  else if (size) out.push(tile("big", T.big, size, null));
  if (s?.aug_temp_mouth !== null && s?.aug_temp_mouth !== undefined) {
    const mouth = Math.round(s.aug_temp_mouth);
    const warm = s.aug_temp_warmest !== null ? Math.round(s.aug_temp_mouth + s.aug_temp_warmest) : mouth;
    // (T1458) °F under Imperial: the mouth's and the warmest part's
    const said = (c: number) => (units === "imperial" ? waterTempText(c, units) : `${c} °C`);
    out.push(tile("august", T.august, said(mouth), join([outside ? T.atBorder : T.atMouth, warm > mouth && T.warmest(said(warm))]), true));
  }
  return out;
}

/**
 * THE ANSWER TILES of one water, in the owner's order. Lake: Deepest / Size / See down to / Boat launch / Road /
 * Camping. Stream: Length / Water in August (ESTIMATE) / Salmon go up (ESTIMATE, R3), then any Boat launch /
 * Road / Camping the data holds for it (the looks' river did). A tile with no answer is not in the list; null: no
 * tile and no caption at all (no facts, or a kind the card does not word). (T1354) No tile but a caption: the water's one
 * access fact is a possibly private point, said in the caption alone.
 */
export function infoTiles(w: InfoWater, units: Units = DEFAULT_UNITS): InfoTiles | null {
  const unit: DepthUnit = depthUnitOf(units);
  const f = w.facts;
  if (!f && !(w.kind === "lake" && w.areaHa)) return null;
  const acc = accessTiles(f?.access ?? null, f?.access_osm ?? null, f?.access_points ?? [], f?.park_near?.name ?? null);
  const captions: string[] = [];
  let tiles: InfoTile[];
  if (w.kind === "lake") {
    tiles = [...lakeTiles(f?.lake ?? null, w.areaHa, unit, f?.leavesBc === true), ...acc.tiles];
  } else if (w.kind === "stream") {
    const noun = infoNoun(w.kind, f?.stream ?? null);
    const reach = reachTile(f?.reach ?? null, noun, f?.outsideKm);
    tiles = [...streamTiles(f?.stream ?? null, units, f?.outsideKm !== undefined), ...(reach ? [reach] : []), ...acc.tiles];
    const rw = reach ? reachWords(f?.reach ?? null, noun, f?.outsideKm) : null;
    if (rw) captions.push(rw.dam ?? rw.note);
  } else {
    return null;
  }
  if (acc.caption) captions.push(acc.caption);
  // (T1354) a water whose one access fact is a possibly private point still says it: no tiles, the caption alone
  return tiles.length || captions.length ? { tiles, caption: captions.length ? captions.join(" ") : null } : null;
}

// ---- fish seen here ------------------------------------------------------------------------------------------------

type Code = SpeciesRow["sp"];

/** Every fish the water facts can list, as the card names it (the book's names; DV is the one fish it is, AGENTS 45;
 *  the salmon by their full names, as the looks). */
export const FISH_SEEN_NAMES: Readonly<Record<Code, string>> = {
  RB: "Rainbow trout", ST: "Steelhead", CT: "Cutthroat trout", GB: "Brown trout", DV: "Dolly Varden / bull trout",
  LT: "Lake trout", EB: "Brook trout", LW: "Lake whitefish", MW: "Mountain whitefish", LMB: "Largemouth bass",
  SMB: "Smallmouth bass", KO: "Kokanee", GR: "Arctic grayling", BB: "Burbot", WSG: "White sturgeon",
  BCB: "Black crappie", NP: "Northern pike", YP: "Yellow perch", WP: "Walleye", GE: "Goldeye", IN: "Inconnu",
  CRA: "Crayfish", CH: "Chinook salmon", CO: "Coho salmon", SK: "Sockeye salmon", PK: "Pink salmon", CM: "Chum salmon",
};

/** the fish the reach speaks of: never kokanee, which live in the lakes */
const SEA_RUN: ReadonlySet<Code> = new Set<Code>(["CH", "CO", "SK", "PK", "CM", "ST"]);

export interface FishSeenRow {
  /** the species code: the fish art's key (the regulations' `FISH` manifest) */
  readonly code: Code;
  readonly name: string;
  readonly spawning: boolean;
  /** the newest dated observation; null: every record undated (no year is drawn) */
  readonly lastYear: number | null;
  /** (T2212) the words at the row's end: that year, or "stocked 2026" where it was stocked since; null: none */
  readonly when: string | null;
  readonly label: string;
  /**
   * (T1557, T1784) the key of the sheet this fish opens on Facts: what it looks like (`factsFishKey` of core `factsPage`),
   * or null: the page holds no sheet for it, so the row is not pressable and draws no chevron.
   */
  readonly open: SheetKey | null;
}

export interface FishSeen {
  readonly title: string;
  /** the list's two column heads */
  readonly head: string;
  /** over the years; null: no row has one */
  readonly lastSeen: string | null;
  /** the tag a spawning row carries */
  readonly spawningTag: string;
  readonly rows: readonly FishSeenRow[];
  readonly caption: string;
}

/**
 * (T1557) THE KEY A FISH ROW OPENS: the fish's own picture key `sp:<code>` asked of a page's `sheet`, and the Identification tab's
 * key where that sheet has tabs (`tabs[0].open`). On Facts (T1784, `factsPage`) no sheet has tabs, so it is the picture key.
 * Null: the page cannot open that fish (no row is pressable).
 */
export function factsFishKey(sheet: (k: SheetKey) => SheetVM | null, code: string): SheetKey | null {
  const pic: SheetKey = `sp:${code}`, vm = sheet(pic);
  if (!vm) return null;
  return vm.tabs?.[0]?.open ?? pic;
}

/**
 * "FISH SEEN HERE": a row per species the observations hold, salmon included (owner 2026-11-30: "yes salmon should show
 * in fish seen here list"), IN THE CONTRACT'S SPECIES ORDER — the book's (p.80) then the five salmon, chinook first
 * (`schema.SPECIES`), the order the release sorts the table in and the looks page drew. Null: no fish listed (no section).
 * (T2139, owner 2026-12-29) A fish that the reach says cannot swim up here: the caption starts with the runs' own "Not sure" (`runsDoubt`).
 */
export function fishSeen(species: readonly SpeciesRow[] | null | undefined, reach: ReachRow | null = null, noun = "stream",
                         /** the lake's stocking up to today, the newest first */ stocked: readonly StockRow[] = []): FishSeen | null {
  if (!species || species.length === 0) return null;
  const order = WATER_FACTS_ENUMS.species as readonly string[];
  const rows = [...species].sort((a, b) => order.indexOf(a.sp) - order.indexOf(b.sp)).map((s): FishSeenRow => {
    // (T2212) a fish put in later than it was last seen: "last seen 1977" stood beside trout of three months ago
    const put = stocked.find((r) => stockFishCode(r[1]) === s.sp), year = put ? +put[0].slice(0, 4) : null, since = year !== null && year >= (s.last_year ?? 0) ? W.fish.stocked(year) : null;
    return { code: s.sp, name: FISH_SEEN_NAMES[s.sp], spawning: s.spawn, lastYear: s.last_year, when: since ?? (s.last_year === null ? null : String(s.last_year)),
             label: W.fish.label(FISH_SEEN_NAMES[s.sp], s.last_year, s.spawn, since), open: null };
  });
  const doubt = runsDoubt(reach, species.filter((s) => SEA_RUN.has(s.sp)).map((s) => ({ code: s.sp })), noun);
  return { title: W.fish.title, head: W.fish.head, lastSeen: rows.some((r) => r.lastYear !== null && r.when === String(r.lastYear)) ? W.fish.lastSeen : null, spawningTag: W.fish.spawning, rows,
           caption: doubt ? `${doubt.brief} ${W.fish.caption}` : W.fish.caption };
}

/** (T1557) the list with each row's `open` read from the page's sheets (`factsFishKey`); no sheets (not read yet): none opens */
export function withFishSheets(fish: FishSeen, sheet: ((k: SheetKey) => SheetVM | null) | null): FishSeen {
  return sheet ? { ...fish, rows: fish.rows.map((r) => ({ ...r, open: factsFishKey(sheet, r.code) })) } : fish;
}

// ---- more about this lake / river (rank 4) ---------------------------------------------------------------------------

export interface MoreRow {
  readonly key: string;
  readonly label: string;
  /** null: the row is a link only (`url`) */
  readonly value: string | null;
  readonly sub: string | null;
  /** an outside page the row opens (the survey report) */
  readonly url: string | null;
  readonly osm: boolean;
}

export interface MoreFold {
  readonly title: string;
  /** the shut fold's one line */
  readonly summary: string;
  readonly rows: readonly MoreRow[];
}

/** The Province's lake survey report (ACAT), by its reportId. */
export const surveyReportUrl = (id: number): string =>
  `http://a100.gov.bc.ca/pub/acat/public/viewReport.do?reportId=${id}`;

const row = (key: string, label: string, value: string | null, sub: string | null = null, url: string | null = null,
             osm = false): MoreRow => ({ key, label, value, sub, url, osm });
/** A drainage area to two figures, in the units chosen. */
const areaFigure = (km2: number, units: Units): string => units === "imperial"
  ? `${grouped(Number((km2 / SQ_MILE_KM2).toPrecision(2)))} ${W.more.sqMiles}` : `${grouped(Number(km2.toPrecision(2)))} km²`;
/** (T2001) A height in the units chosen, for the shut fold's one line; the open row says both. */
const height = (m: number, units: Units): string => (units === "imperial" ? feetText(m) : `${grouped(Math.round(m))} m`);
const metresFeet = (m: number): string => `${grouped(Math.round(m))} m · ${feetText(m)}`;

/**
 * THE "MORE ABOUT THIS …" FOLD (rank 4, shut): a lake's average depth, elevation, shoreline, shoal share and survey report
 * (each with its survey year where the data has one), and a public dock / marina no launch tile carried; a stream's
 * drainage area, elevation mouth → source and named rapids. Null: none of these held.
 */
export function moreAbout(w: InfoWater, units: Units = DEFAULT_UNITS): MoreFold | null {
  const unit: DepthUnit = depthUnitOf(units);
  const f = w.facts;
  if (!f) return null;
  const M = W.more, S = M.summary;
  const rows: MoreRow[] = [];
  const sum: string[] = [];
  if (w.kind === "lake") {
    const l = f.lake;
    if (l?.mean_depth) {
      rows.push(row("mean", M.meanDepth, depthText(l.mean_depth, unit), l.mean_depth_year !== null ? M.survey(l.mean_depth_year) : null));
      sum.push(S.mean(depthText(l.mean_depth, unit)));
    }
    if (l?.shoal_pct !== null && l?.shoal_pct !== undefined) {
      rows.push(row("shoal", M.shoal, M.shoalValue(l.shoal_pct), l.shoal_year !== null ? M.survey(l.shoal_year) : null));
      sum.push(S.shoal(l.shoal_pct));
    }
    if (l?.elevation !== null && l?.elevation !== undefined) {
      rows.push(row("elevation", M.elevation, metresFeet(l.elevation)));
      sum.push(S.elevation(height(l.elevation, units)));
    }
    if (l?.shoreline) {
      const km = units === "imperial" ? kmFigure(l.shoreline, units) : kmText(l.shoreline), mark = `${kmMark(units)}${f.leavesBc ? ` ${W.tiles.inBc}` : ""}`;
      rows.push(row("shoreline", M.shoreline, `${km} ${mark}`));
      sum.push(S.shoreline(km, mark));
    }
    const acc = accessTiles(f.access, f.access_osm, f.access_points, f.park_near?.name ?? null);
    if (acc.dock) {
      rows.push(row("dock", M.dock, acc.dock === "osm" ? `${M.yes} ${W.osmMark}` : M.yes, null, null, acc.dock === "osm"));
      sum.push(S.dock);
    }
    if (acc.marina) {
      rows.push(row("marina", M.marina, `${M.yes} ${W.osmMark}`, null, null, true));
      sum.push(S.marina);
    }
    if (l?.survey_report !== null && l?.survey_report !== undefined) {
      rows.push(row("report", M.report, null, null, surveyReportUrl(l.survey_report)));
      sum.push(S.report);
    }
  } else if (w.kind === "stream") {
    const s = f.stream;
    if (s?.drainage) {
      const area = areaFigure(s.drainage, units);   // (T1687) square miles with Imperial chosen
      rows.push(row("drainage", M.drainage, area));
      sum.push(S.drains(area));
    }
    if (s?.mouth_elev !== null && s?.mouth_elev !== undefined) {
      const mouth = s.mouth_elev;
      const source = s.source_rise !== null ? s.mouth_elev + s.source_rise : null;
      // (T1687) both units, as a lake's height
      const at = f.outsideKm !== undefined ? M.atBorder : M.atMouth;   // (T1931) the data's lowest point is the border there
      rows.push(row("elevation", M.elevation, at(metresFeet(mouth)), source !== null ? M.atSource(metresFeet(source)) : null));
      if (source !== null) sum.push(S.rise(height(mouth, units), height(source, units)));
    }
    for (const r of f.rapids) rows.push(row(`rapids:${r.km}:${r.name}`, M.rapids, r.name, M.fromMouth(kmText(kmFromMouth(r.km, f.outsideKm)))));
    if (f.rapids.length) sum.push(S.rapids(f.rapids.length));
  } else {
    return null;
  }
  const osm = rows.some((r) => r.osm);
  return rows.length
    ? { title: M.title(infoNoun(w.kind, f.stream)), summary: [sum.join(" · "), osm ? W.osmCredit : null].filter(Boolean).join(" "), rows }
    : null;
}

