/**
 * The words ON and UNDER the route map — how the gauges reach the place being read.
 *
 * Owner 2026-10-21: upstream and downstream gauges drawn apart, with a key that says which
 * is which; each gauge's share of the estimate on the map itself; a map you can zoom and pan
 * (T881, owner 2026-11-18: one size, opened fitted — no Fit or Larger map button). The shares
 * are `donorShare` — the panel's own words for the same number — so the map and the rows
 * under it cannot disagree about what a gauge contributed.
 */
import { CONDITIONS_WORDS, DIVERSION_WORDS, donorShare, donorState, lateHours, OTHER_QUANTITY_WORDS, type DonorAsk, type DonorFacts, type DonorReading }
  from "./conditions";
import { changeHeadline, changeRatio } from "./change";
import { bandWord } from "./standing";
import { standing as bandOf } from "./flow";

export const ROUTE_MAP_WORDS = {
  /** The key's two line samples. Role is where the GAUGE sits (`PanelRoute.role`). */
  down: "gauge downstream: your water flows on to it",
  up: "gauge upstream: its water flows down to you",
  /** Beside a gauge that is not reporting — it counts for nothing today. */
  quiet: "not reporting",
  /** Beside a gauge that reports but whose reading cannot be ranked — the row says the same ("Reporting, but …"). */
  unranked: "reporting, no past years to compare",
  /** (T1845) Beside a gauge in ice water, not ranked today. */
  ice: "ice, not used",
  /** (T1688) beside a gauge whose last reading is past the age a rank is given for: the row says "The last reading is 7 hours old." */
  late: (hours: number) => `last reading ${hours} hours old`,
  /** Beside a gauge ECCC does not list as real-time (the feed index's `listed`) — it never reports live. */
  notRealtime: "no live readings",
  /**
   * Beside a gauge no forecast reaches at the horizon asked about — the row says the same ("No forecast …", T123).
   * It said "not reporting" here, which the row contradicted.
   */
  noForecast: "no forecast",
  /** (T2082) Beside a gauge whose forecast can't tell a rise from a fall, under Change: the key's own word for no answer (`NO_ESTIMATE_KEY`). */
  noEstimate: "no estimate",
  /** (T157) Beside a gauge whose forecast that day is ranked in flow only, asked Level — the sheet's refusal says it. */
  flowOnly: "flow forecast only",
  /** (T157) Beside a gauge whose runs forecast the day with no record to rank it against. */
  noRecord: "no past years to compare with",
  /** (T817) A gauged lake's own station, in the key: it reads the lake itself, nothing is estimated from it. */
  ownGauge: "this lake's own gauge",
} as const;

/** What a gauge's dot says on the map: its share of the estimate, or its state; `o.alone` (T1866): its own forecast, there is no estimate. */
type MapFacts = Pick<DonorFacts, "weight"> & DonorReading;

/**
 * `o`: the instant and horizon the answer is for. A `switch` over `donorState` — the state the row's own reading line
 * (`donorReads`) says — so the dot and the row cannot read one gauge two ways (T123).
 */
export function donorMapLabel(r: MapFacts, o: DonorAsk = {}): string {
  const s = donorState(r, o);
  switch (s.kind) {
    case "reads": return !o.alone ? donorShare(r) : o.horizon === "change" ? changeHeadline(changeRatio(s.percentile)) : bandWord(bandOf(s.percentile));
    case "not-realtime": return ROUTE_MAP_WORDS.notRealtime;
    case "flow-only": return ROUTE_MAP_WORDS.flowOnly;
    case "forecast-unranked": return ROUTE_MAP_WORDS.noRecord;
    case "change-unknown": return ROUTE_MAP_WORDS.noEstimate;
    case "no-forecast": return ROUTE_MAP_WORDS.noForecast;
    case "other-quantity": return OTHER_QUANTITY_WORDS[s.has].map;
    case "no-signal": return CONDITIONS_WORDS.noSignal.short;
    case "ice": return ROUTE_MAP_WORDS.ice;
    case "unranked": { const h = lateHours(r.observedAt, o); return h === null ? ROUTE_MAP_WORDS.unranked : ROUTE_MAP_WORDS.late(h); }
    case "quiet": return ROUTE_MAP_WORDS.quiet;
    default: { const never: never = s; return never; }
  }
}

/**
 * A choice in the chart's gauge switcher, for a screen reader: "Chart 08MH016, Chilliwack River at outlet of
 * Chilliwack Lake, 35% of the estimate" — "Showing …" for the one on the chart. A member that does not count says its
 * state in the words its dot and its row say (T157: "flow forecast only" on a flow-only day under Level, never "not
 * counted today"). (T2213) `word`: how high its water is, where the list shows that and not the shares.
 */
export function gaugeChoiceLabel(r: MapFacts & Pick<DonorFacts, "station" | "route">, on: boolean,
                                 o: DonorAsk = {}, word: string | null = null): string {
  const name = r.route?.name ? `, ${r.route.name}` : "";
  const said = donorMapLabel(r, o);
  const what = word ?? (donorState(r, o).kind === "reads" && !o.alone ? `${said} of the estimate` : said);
  return `${on ? "Showing" : "Chart"} ${r.station}${name}, ${what}`;
}

/**
 * A gauge's entry in the map's key: its station and the same words its dot carries — and, for a gauge on a diversion
 * canal (T696, `PanelRoute.diversion`), what it measures: "08GC005 · 70% · measures a diversion".
 */
export function donorMapKey(r: MapFacts & Pick<DonorFacts, "station"> & Partial<Pick<DonorFacts, "route">>,
                            o: DonorAsk = {}): string {
  const said = `${r.station} · ${donorMapLabel(r, o)}`;
  return r.route?.diversion === true ? `${said} · ${DIVERSION_WORDS}` : said;
}

/**
 * (T817) A GAUGED LAKE'S OWN STATION ON ITS ROUTE MAP (the lake has no donors, so it was a map of "you are here" alone):
 * its dot says where its reading stands — in the quantity the station reports (Harrison Lake: level) — or, in a donor's
 * words, why it says nothing (`donorState`, the one decision). `key` is the key's line for it.
 */
export function ownGaugeMap(station: string, reading: DonorReading, o: DonorAsk = {}): { label: string; key: string } {
  const s = donorState(reading, o);
  return { label: s.kind === "reads" ? bandWord(bandOf(s.percentile)) : donorMapLabel({ ...reading, weight: 0 }, o),
           key: `${station} · ${ROUTE_MAP_WORDS.ownGauge}` };
}

/** The spot's own label on the map — the same words as its key entry. */
export const hereMapLabel = (): string => CONDITIONS_WORDS.youAreHere;

/**
 * The key's line entries for the roles actually drawn — downstream first (the water you are
 * standing in goes there), and nothing for a role no route has: a key entry with no line on
 * the map is a promise the map does not keep.
 */
export function routeLegend(roles: readonly ("up" | "down")[]):
    { role: "up" | "down"; label: string }[] {
  const has = new Set(roles);
  return (["down", "up"] as const).filter((r) => has.has(r))
    .map((role) => ({ role, label: ROUTE_MAP_WORDS[role] }));
}

/**
 * THE WATER A STATION IS ON, from its name: "North Alouette River at 232nd Street, Maple Ridge" is on the "North
 * Alouette River". Null when the name carries no such split (then the sentence names the station alone).
 *
 * THE NAME COMES CASED (T252): the bundle writes `gauge.name` through the one shared caser (T113 `display_case`: Mc /
 * Mac / O', ordinals), so "McGregor River" is never re-cased here into "Mcgregor". Only a release cut before that still
 * ships ECCC's capitals, and only those are title-cased here, plainly.
 */
export function stationWater(name: string | null | undefined): string | null {
  if (!name) return null;
  const head = name.split(/\s+(?:AT|NEAR|BELOW|ABOVE|DOWNSTREAM OF|UPSTREAM OF|AT THE)\s+/i)[0]!.trim();
  if (!head || head.length === name.trim().length) return null;
  return head !== head.toUpperCase() ? head : head.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** "about 12 km" / "about 3.4 km": a distance as the relation line and the map's confluence label say it. */
export const aboutKm = (km: number): string => `about ${km < 10 ? km.toFixed(1) : Math.round(km)} km`;

/** What the route to a gauge is, as `donorRelation` reads it. */
export interface DonorRelationFacts {
  station: string;
  name: string | null;
  role: "up" | "down";
  /** Reaches in its path (spot first); 0: not drawable. */
  reaches: number;
  /** `PanelRoute.join` present: the gauge is on another water that this one flows to meet. */
  joined: boolean;
  /** Straight-line distance from here to the gauge, km; null where either end is not known. */
  km: number | null;
  /** (T252) Distance ALONG THE RIVER from here to the gauge, km (`PanelRoute.alongM`); null where not known. */
  alongKm?: number | null;
  /** (T252) The water whose mouth the confluence is (`PanelRoute.joinWater`); null/absent when unnamed or not known. */
  joinWater?: string | null;
  /** (T2143) `true`: a gauge nearby (`DonorRow.near`). Its number is not adjusted, and with no way along the water to it only the distance is said. */
  near?: boolean;
  /** "45 times different in size" (`sizeApart`): how far the gauge's drainage is from this water's. */
  apart: string;
}

/**
 * ONE PLAIN LINE per gauge estimating from another water (owner 2026-10-28): how it relates to the water being read,
 * and that its reading is scaled by drainage. Three cases, said as they are: it joins this water below here; it is on
 * this water's own line; or the release holds no path, and only the direction is known.
 *
 * (T252) A DRAWN PATH SAYS ITS DISTANCE ALONG THE RIVER, and where the waters meet ("at the mouth of the Alouette
 * River"); the straight line is said only where no path joins them, or on a release with no reach lengths.
 */
export function donorRelation(r: DonorRelationFacts): string {
  const water = stationWater(r.name);
  const where = water ? `${r.station} is on ${water}` : r.station;
  const along = r.alongKm ?? null;
  if (r.near && !r.reaches) return `${where}${r.km === null ? "" : `, ${aboutKm(r.km)} away`}.`;
  const scaled = r.near ? "" : ` The app adjusts the gauge's number for river size (${r.apart}).`;
  if (r.joined) {
    const at = r.joinWater ? `at the mouth of ${r.joinWater}` : "below here";
    const far = along !== null ? `, ${aboutKm(along)} along the river`
      : r.km === null ? "" : ` (the gauge is ${aboutKm(r.km)} away)`;
    // "The gauge's river", never "It" or "That river": `where` names no river when the station's name has none
    return `${where}. The gauge's river joins this water ${at}${far}.${scaled}`;
  }
  const way = r.role === "up" ? "upstream" : "downstream";
  // (T1343, owner 2026-12-04: "could it use distance instead?") never a count of reaches: the distance along the river,
  // else the straight line, else no distance at all
  const away = r.km === null ? "" : ` (the gauge is ${aboutKm(r.km)} away)`;
  if (r.reaches > 1)
    return along !== null
      ? `${where}, ${aboutKm(along)} ${way} on this water's line.${scaled}`
      : `${where}, ${way} on this water's line${away}.${scaled}`;
  if (r.reaches === 1) {
    const far = along !== null ? `, ${aboutKm(along)} ${way}` : r.km === null ? "" : `, ${aboutKm(r.km)} away`;
    return `${where}. The gauge is on this water${far}.${scaled}`;
  }
  // (T1851, owner 2026-12-24) no path is stored for most small creeks, or it is a loop: the build found the gauge along the river
  // all the same, so only what is known is said, never "no mapped river joins"
  return `${where}, ${way} of here${r.km === null ? "" : `, ${aboutKm(r.km)} away`}.${scaled}`;
}

/**
 * (T252) THE CONFLUENCE'S LABEL ON THE ROUTE MAP, where a gauge's water and this one meet: "joins at the mouth of
 * Alouette River · about 34 km along the river" — the distance is the same along-river one the relation line says
 * (here to the gauge). Unnamed: "joins here"; no reach lengths: the place alone.
 */
export function joinMapLabel(joinWater: string | null | undefined, alongKm: number | null | undefined): string {
  const at = joinWater ? `joins at the mouth of ${joinWater}` : "joins here";
  return alongKm == null ? at : `${at} · ${aboutKm(alongKm)} along the river`;
}
