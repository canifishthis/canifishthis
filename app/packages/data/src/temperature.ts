/**
 * WHICH GAUGE'S WATER TEMPERATURE A RIVER WEARS (T2151, owner 2026-12-29: "Only temperate for that river ... other streams should be grey").
 *
 * A temperature is never carried to another water: a section is coloured only by a gauge standing on its OWN water, by the release's
 * `flow-own` flag (Python's one rule: along the water, across a `water_continue`, a named lake ends it). No donor, no lake.
 *
 * NEAREST FIRST. Along one river the catchment only grows downstream, so the gauge whose catchment is closest in size to the section's own is
 * the nearest one that matters: a tributary's worth of new water counts, bare distance does not. The feed says which of them has a
 * temperature now; the first that has one speaks (`temperatureOf`).
 *
 * NOT A FAR ONE: a river can be 1,300 km long. When the nearest gauge has no reading, another speaks for it only from within `MAX_STAND_IN_KM`, or
 * the water stays grey: without that the Fraser at Red Pass wore Shelley's reading, 265 km down the river.
 *
 * NOT THE HEADWATERS: past `MAX_RATIO` times the gauge's catchment, either way, the same name is another size of stream (a brook, not the
 * river the gauge stands in), and it stays grey.
 */
import { distanceKm, type LatLon } from "@app/core";
import type { StationId } from "./types";

/** How many times larger or smaller a section's catchment may be than its gauge's. On 2026-12-29, 180 sections of a gauge with a reading were past it. */
const MAX_RATIO = 10;
/** How far from the nearest gauge another one may stand and still speak for its water, in a straight line. */
const MAX_STAND_IN_KM = 50;

/** The static half, for one release: each section's class; a class is its own gauges, nearest first. */
export interface TemperatureClasses {
  readonly release: string;
  readonly classes: readonly (readonly StationId[])[];
  /** A section's class, or null where no gauge stands on its water. */
  classOf(section: number): number | null;
  /** (T2192) The sections of the river a gauge stands on: those whose class holds it. */
  sectionsOf(station: StationId): readonly number[];
}

/** One section with a gauge on its own water: the target's catchment, and those gauges' (`flow-own`'s members). */
export interface OwnGaugedSection {
  sid: number; areaKm2: number;
  own: readonly { station: StationId; areaKm2: number }[];
}

type OwnGauge = OwnGaugedSection["own"][number];

/**
 * EVERY GAUGE OF THE RIVER, from any section's own few. A panel holds at most a dozen gauges, picked for flow, so a section of a long river can
 * lack the gauge next to it: the Fraser at Agassiz lacked Hunter Creek's and wore Hope's reading, past it (2027-01-01). Two gauges that one
 * section has on its own water stand on one river, and so do all that are linked that way.
 */
function wholeRivers(sections: readonly OwnGaugedSection[]): (own: readonly OwnGauge[]) => readonly OwnGauge[] {
  const riverOf = new Map<StationId, Map<StationId, OwnGauge>>();
  for (const { own } of sections) {
    const into = own.map((g) => riverOf.get(g.station)).find((r) => r) ?? new Map<StationId, OwnGauge>();
    for (const g of own) {
      const r = riverOf.get(g.station);
      if (r === into) continue;
      for (const m of r?.values() ?? [g]) { into.set(m.station, m); riverOf.set(m.station, into); }
    }
  }
  return (own) => (own.length ? [...riverOf.get(own[0]!.station)!.values()] : own);
}

/** `at`: each gauge's place. A gauge with none stands in for no other. */
export function buildTemperatureClasses(release: string, sections: Iterable<OwnGaugedSection>, at: ReadonlyMap<StationId, LatLon>): TemperatureClasses {
  const close = (a: StationId, b: StationId) => {
    const p = at.get(a), q = at.get(b);
    return a === b || (p !== undefined && q !== undefined && distanceKm(p, q) <= MAX_STAND_IN_KM);
  };
  const all = [...sections], river = wholeRivers(all);
  const classes: (readonly StationId[])[] = [], byKey = new Map<string, number>(), of = new Map<number, number>();
  for (const s of all) {
    const far = (g: { areaKm2: number }) => Math.abs(Math.log(g.areaKm2 / s.areaKm2));
    const near = river(s.own).filter((g) => far(g) <= Math.log(MAX_RATIO))
      .sort((a, b) => far(a) - far(b) || (a.station < b.station ? -1 : 1)).map((g) => g.station)
      .filter((g, _, all) => close(all[0]!, g));
    if (!near.length) continue;
    const key = near.join();
    let k = byKey.get(key);
    if (k === undefined) { byKey.set(key, k = classes.length); classes.push(near); }
    of.set(s.sid, k);
  }
  return { release, classes, classOf: (section) => of.get(section) ?? null,
           sectionsOf: (station) => [...of].filter(([, k]) => classes[k]!.includes(station)).map(([sid]) => sid) };
}

/** The reading a class wears now, in °C: its nearest gauge that has one; null where none has. */
export function temperatureOf(c: TemperatureClasses, k: number,
                              idx: { readonly stations: Readonly<Record<string, { readonly temperatureC?: number | null }>> } | null): number | null {
  for (const s of c.classes[k] ?? []) {
    const t = idx?.stations[s as string]?.temperatureC;
    if (typeof t === "number") return t;
  }
  return null;
}
