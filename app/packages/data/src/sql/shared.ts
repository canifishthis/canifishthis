/**
 * HOW AN ANSWER IS MADE FROM ROWS (P11), once: the name ranking, the gauge link, the series join, the downstream walks.
 * `makeReleaseSource` (`../release/source.ts`) asks the release's files and hands the rows here; a test may hand rows
 * from any SQLite with the pipeline bundle's columns. (Its second reader, the dev bundle's, was retired in T61.)
 */
import { bandAt, boxOfParts, CHANGE_POLICY, calendarDayOfYear, localDate, describeBy, metresOfBucket, rankPointers, rankWaters, relOfCode, shownParameter, type Band,
         type Bbox, gaugeSide, type ChartSpan, type NearPlace, loadOnceBy, now as clockNow } from "@app/core";
import { centreIso, forecastFor, type Observations } from "../feed/http";
import type { Aged, GaugeLink, GaugeWaters, ItemId, NameHit, NearHit, Parameter, PanelRoute, PointerHit, SectionId,
              Series, StationId } from "../index";
import { num, str, type Cell, type Row } from "./db";
import { CLIM_CODEC, restOf, unclim3 } from "../release/packed";

/** (T300) a model's place in the publisher's order (CLEVER, COFFEE, ELF); a model outside it comes after. */
const modelRank = (m: string): number => {
  const i = (CHANGE_POLICY.order as readonly string[]).indexOf(m);
  return i < 0 ? CHANGE_POLICY.order.length : i;
};

/**
 * A section handle out of SQLite.
 *
 * ONE conversion, so nothing can decide for itself that a section is a string again. A
 * section is an integer handle into the atlas's section_handles.txt — see the SectionId
 * doc in ../index. A null handle is a build defect (every section-keyed row is keyed by a
 * NOT NULL column), so it fails here rather than becoming section 0, which exists and is a
 * real piece of river.
 */
export const sid = (v: Cell): SectionId => {
  const n = typeof v === "number" ? v : Number(v);
  if (v == null || !Number.isInteger(n))
    throw new Error(`section handle is not an integer: ${JSON.stringify(v)}`);
  return n as SectionId;
};

/**
 * Search candidates (rows of `SEARCH`) to the hits a reader sees: ONE row per ITEM — an item matched by both its name
 * and an alias is one result, and the better of the two matches is the one it keeps — in core's order (`rankWaters`).
 */
export function rankNameHits(query: string, rows: readonly Row[], limit: number): NameHit[] {
  const seen = new Map<string, NameHit>();
  for (const r of rows) {
    const item = str(r.item_id);
    const hit: NameHit = {
      item: item as ItemId, name: str(r.name), kind: str(r.kind),
      matchedAs: r.matched_as == null ? null : str(r.matched_as),
      pieces: Number(r.pieces ?? 0), size: num(r.size), areaHa: num(r.area_ha), near: null,
    };
    const had = seen.get(item);
    if (!had || rankWaters(query, [had, hit])[0] === hit) seen.set(item, hit);
  }
  return rankWaters(query, [...seen.values()]).slice(0, limit);
}

/**
 * `SEARCH_POINTERS` rows (one per named row) to pointer hits — one per pointer row, its named waters in the book's
 * order (`ix`) — in core's order (`rankPointers`), at most `limit`.
 */
export function pointerHits(query: string, rows: readonly Row[], limit: number): PointerHit[] {
  const by = new Map<string, { entry: string; name: string; see: { ix: number; name: string; item: ItemId | null }[] }>();
  for (const r of rows) {
    const e = str(r.entry_id);
    const h = by.get(e) ?? { entry: e, name: str(r.name), see: [] };
    h.see.push({ ix: Number(r.ix), name: str(r.target_name), item: r.item_id == null ? null : (str(r.item_id) as ItemId) });
    by.set(e, h);
  }
  const hits: PointerHit[] = [...by.values()].map((h) => ({
    entry: h.entry, name: h.name,
    see: [...h.see].sort((a, b) => a.ix - b.ix).map(({ name, item }) => ({ name, item })) }));
  return rankPointers(query, hits).slice(0, limit);
}

/** Each hit's nearest-town line, from its rings (rows with item_id, name, kind, lat, lon, km; nearest first). */
export function withNear(hits: NameHit[], rings: readonly Row[]): NameHit[] {
  const by = new Map<string, NearPlace[]>();
  for (const r of rings) {
    const list = by.get(str(r.item_id)) ?? [];
    list.push({ name: str(r.name), kind: str(r.kind), lat: Number(r.lat), lon: Number(r.lon), km: Number(r.km) });
    by.set(str(r.item_id), list);
  }
  for (const h of hits) (h as { near: NearPlace | null }).near = describeBy(by.get(h.item) ?? []);
  return hits;
}

/** One `WATERS_NEAR`-shaped row to a hit, with its size signals. */
export function nearHit(r: Row): NearHit {
  return {
    item: str(r.item_id) as ItemId, name: str(r.name), kind: str(r.kind),
    km: Number(r.km),
    signals: {
      mag: r.mag === null || r.mag === undefined ? null : Number(r.mag),
      areaHa: num(r.area_ha),
      pieces: Number(r.pieces), towns: Number(r.towns),
      gauged: Number(r.gauged) === 1, stocked: Number(r.stocked) === 1,
      listed: Number(r.listed) === 1,
    },
  } as NearHit;
}

/**
 * One gauge row -> one GaugeLink, or null.
 *
 * Both gauge accessors funnel through here so a reach and a whole water can never describe
 * the same station differently — the failure the shared-logic rule exists to prevent.
 *
 * Both magnitudes are real and stored: `reach_mag` is this section's, `gauge_mag` the gauge
 * node's. Their ratio is what the trust band was cut from, so a sheet can show its working
 * — "this station drains 40x your reach" — rather than asserting a word. A 0 here means
 * the bundler had no magnitude for that node, which the trace model renders as "not known".
 */
export function link(r: Row | undefined, section: SectionId | null,
                     live: ReadonlySet<string> | null): GaugeLink | null {
  if (!r) return null;
  return {
    station: str(r.station) as StationId,
    // The station's own name when the join found it; its id is a poor label but a true one.
    name: r.name ? str(r.name) : str(r.station),
    trust: str(r.trust) as GaugeLink["trust"],
    reachMagnitude: num(r.reach_mag) ?? 0,
    gaugeMagnitude: num(r.gauge_mag) ?? 0,
    // Purely the feed's answer. `null` when no index was available — genuinely unknown,
    // which the UI must not render as "stopped reporting".
    live: live === null ? null : live.has(str(r.station)),
    areaKm2: num(r.area_km2),
    // (T93) the shipped encoding decoded (`relOfCode` / `metresOfBucket`); absent on a release cut before the columns
    // (`SELECT sg.*` then carries none): null, never a guessed "on"
    rel: relOfCode(num(r.rel)),
    metres: metresOfBucket(num(r.dist_b)),
    lon: num(r.lon), lat: num(r.lat),
    section,
  };
}

const bytesOf = (raw: Uint8Array | ArrayBuffer) => (raw instanceof Uint8Array ? raw : new Uint8Array(raw));

/**
 * The envelope blob to 73 pentads. `clim/1` (the bundle) is per pentad `u8 pentad, 5 × float32 LE`; `clim/2` the same
 * with float16 (MINIMAL-PACKAGING §4). A short or ragged blob is treated as no envelope rather than half of one: a band
 * built from a truncated read would be silently wrong at exactly one time of year.
 * (T686) `clim/3` (a climate/2 release) is clim/2's float16 bits transposed + delta (`release/packed.ts`): it is decoded
 * back to clim/2 first, and a blob that does not parse THROWS (the decoder's own check, W46). (T975) A release's
 * climatology is clim/3 alone: the climate/1 file (clim/2 stored as it is) is no longer read. (T2021) A tall level's `rest` follows its bands
 * (`withRest`) and is added: a float16 holds half metres only at Kootenay Lake's 531 m.
 */
export function pentadsOf(raw: Uint8Array | ArrayBuffer | null | undefined,
                          codec: "clim/1" | "clim/2" | "clim/3"): (Band | null)[] {
  const pentads: (Band | null)[] = Array.from({ length: 73 }, () => null);
  if (!raw) return pentads;
  if (codec === "clim/3") {
    const { bands, rest } = restOf(bytesOf(raw)), base = pentadsOf(unclim3(bands), "clim/2");
    if (!rest) return base;
    const more = pentadsOf(unclim3(rest), "clim/2");
    return base.map((b, i) => {
      const r = more[i];
      if (!b !== !r) throw new Error(`clim/3: the bands and their rest are not of the same days (pentad ${i})`);
      return b && r ? [b[0] + r[0], b[1] + r[1], b[2] + r[2], b[3] + r[3], b[4] + r[4]] : null;
    });
  }
  const bytes = bytesOf(raw);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const w = codec === "clim/1" ? 4 : 2, rec = 1 + 5 * w;
  const at = (o: number) => (w === 4 ? dv.getFloat32(o, true) : f16(dv.getUint16(o, true)));
  for (let o = 0; o + rec <= bytes.byteLength; o += rec) {
    const i = dv.getUint8(o);
    if (i >= 73) continue;
    pentads[i] = [at(o + 1), at(o + 1 + w), at(o + 1 + 2 * w), at(o + 1 + 3 * w), at(o + 1 + 4 * w)] as Band;
  }
  return pentads;
}

/** IEEE 754 half precision to a number (`DataView.getFloat16` is not on every engine the app runs on). */
export function f16(h: number): number {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, m = h & 0x3ff;
  if (e === 0) return s * m * 2 ** -24;
  if (e === 31) return m ? NaN : s * Infinity;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}

/**
 * (T1039) A STATION'S SERIES: the feed's observations over the release's climatology blob for that quantity (clim/3, T975).
 * The one expression the release source's `gaugeSeries` and the gauge page's source (`stationChartSource`) answer with, so
 * the page and the app chart one gauge from the same arithmetic.
 */
export function climSeries(bands: Uint8Array | null | undefined, obs: Observations | null, span: ChartSpan,
                           param: Parameter, model?: string): Aged<Series> | null {
  return seriesOf(pentadsOf(bands, CLIM_CODEC), obs, span, param, model);
}

/**
 * THE JOIN. Observations from the feed, envelope from the bundle, one axis.
 *
 * They live apart because they change apart: a reading is thirty minutes old and a
 * climatology is a year old, and putting the envelope in the feed would mean
 * republishing 440 stations' history every half hour to carry numbers that did not
 * move. Neither half is a chart on its own — a line with no envelope cannot say
 * whether today is unusual, and an envelope with no line does not say where today is.
 *
 * TWO SPANS, TWO DIFFERENT AXES:
 *
 *   72h    the observations, at 30-minute steps, over the envelope for those days; (T1684) a day the feed's 30-minute readings no
 *          longer hold comes from its daily means, as in the week.
 *          What is the river doing right now.
 *   year   the whole envelope, 73 pentads, with today's reading marked on it. There
 *          are NO observations here and that is honest rather than missing: the daily
 *          record for the current year is not published anywhere we read. The shape of
 *          the year and where today sits in it is the question, and it is answered.
 *   week   (T1206) the last 7 days: the feed's daily means for the days before its 30-minute
 *          readings start, then those readings (`fineFrom` says where), over the envelope.
 */
export function seriesOf(pentads: (Band | null)[], obs: Observations | null, span: ChartSpan,
                         param: Parameter, model?: string, draft = false): Aged<Series> | null {
  const hasClim = pentads.some((b) => b !== null);
  if (draft && !obs) return null;

  // EVERY RUN, narrowed to this chart's quantity. CLEVER publishes discharge only, so
  // on a level chart it comes back with no ribbon and drops out; ELF publishes both.
  const runs = Object.entries(obs?.forecasts ?? {})
    .map(([, raw]) => forecastFor(raw, param))
    .filter((f): f is NonNullable<typeof f> => f !== null && f.series !== null)
    .sort((a, b) => a.model.localeCompare(b.model));
  const chosen = (model ? runs.find((f) => f.model === model) : null)
    // No preference (T300, owner 2026-10-30: never default to ELF): the publisher's order of models (CLEVER, COFFEE, ELF),
    // the freshest of a model's runs first; a model outside the order comes after those in it. ELF is drawn by default
    // only when it is the only one that has a run for this quantity (the panel then says so).
    ?? [...runs].sort((a, b) => modelRank(a.model) - modelRank(b.model)
                              || (b.issuedAt ?? "").localeCompare(a.issuedAt ?? ""))[0]
    ?? null;

  if (span === "year") {
    if (!hasClim && !draft) return null;      // a year chart with no envelope has nothing to draw
    /**
     * YEAR TO DATE PLUS A MONTH, not the whole calendar year.
     *
     * A full year is mostly empty on the right: the record stops today, and the four
     * remaining months are a band with nothing in it. Ending a month past today keeps
     * the frame full of things that exist — the year so far, where today sits, and the
     * longest forecast (ELF, 30 days) reaching the edge rather than off it.
     *
     * ONE POINT PER DAY. The envelope is sampled every five days because percentiles
     * are noisy at daily resolution, but the lines across it are real daily records and
     * belong at their own: on 73 buckets a whole autumn is fourteen points. `bandAt`
     * interpolates between pentads, which is what it is for.
     */
    // (T551) the chart's "today" and year are the B.C. day of its last observation (after 17:00 PT the UTC date is tomorrow)
    const atDay = localDate(obs?.at.length ? new Date(obs.at[obs.at.length - 1]!).getTime() : clockNow());
    const year = Number(atDay.slice(0, 4));
    const today = calendarDayOfYear(atDay);
    const days = Math.min(daysInYear(year), today + 31);
    const values: (number | null)[] = Array.from({ length: days }, () => null);
    const stamps: string[] = Array.from({ length: days }, (_, i) => dayStamp(year, i));
    // Last December rides along in January (the feed keeps it for a spot's lead-up, S1). It is LAST year's, so it
    // goes on last year's line below, never on this one.
    const lastYear: (number | null)[] = [];
    for (const [day, lv, q] of obs?.daily ?? []) {
      const i = calendarDayOfYear(day) - 1;
      if (day.startsWith(`${year - 1}-`)) {
        const v = param === "level" ? lv : q;
        if (i >= 0 && v !== null && Number.isFinite(v)) lastYear[i] = v;
        continue;
      }
      if (!day.startsWith(`${year}-`)) continue;
      if (i < 0 || i >= days) continue;
      const v = param === "level" ? lv : q;
      if (v !== null && Number.isFinite(v)) values[i] = v;
    }
    const yearBand = Array.from({ length: 366 }, (_, i) => bandAt(pentads, i + 1));
    const band = yearBand.slice(0, days);
    const reading = obs ? last(param === "level" ? obs.level : obs.discharge) : null;
    // Prior years land on the SAME day index, so 3 August is above 3 August whatever
    // year it was — which is the only comparison a seasonal chart is making.
    // Whole years: the chart cuts each to its frame (buildHydrograph); a lead-up reads last December out of it.
    let fed: boolean[] | undefined;
    const priorRaw: Record<string, (number | null)[]> = { ...((obs?.priorYears ?? {})[param] ?? {}) };
    if (lastYear.length) {
      // HYDAT's own copy of a day wins; the feed's fills only what HYDAT does not have.
      const had = priorRaw[String(year - 1)] ?? [];
      priorRaw[String(year - 1)] = Array.from({ length: Math.max(had.length, lastYear.length) },
        (_, i) => had[i] ?? lastYear[i] ?? null);
      fed = Array.from(lastYear, (v, i) => (v ?? null) !== null && (had[i] ?? null) === null);
    }
    const prior = Object.entries(priorRaw)
      .map(([y, vals]) => ({ year: Number(y), values: vals, ...(fed && Number(y) === year - 1 ? { fed } : {}) }))
      .filter((p) => Number.isFinite(p.year))
      .sort((a, b) => b.year - a.year);
    return {
      fetchedAt: obs?.fetchedAt ?? null,         // P02: no observations, no age; never "now"
      ...(obs?.kept ? { kept: true as const } : {}),
      value: {
        step: "1d", from: `${year}-01-01`, parameter: param,
        at: stamps, values, band, yearBand,
        now: reading === null ? null : { index: today - 1, value: reading },
        forecast: chosen, forecasts: runs, priorYears: prior, change: obs?.change ?? null, ...unknownOf(obs), ...madeOn(obs),
      },
    };
  }

  if (!obs) return null;
  // (T1684) the 30-minute readings start at a midnight, so "72 h" held as little as 48: its first day is the day's average, as the week's are
  if (span === "week" || obs.at.length) return finedOf(pentads, obs, param, chosen, runs, span === "week" ? WEEK_MS : THREE_DAYS_MS);
  const values = param === "level" ? obs.level : obs.discharge;
  // Each observation takes the envelope for the day its own timestamp falls in,
  // interpolated between pentads, so a series spanning weeks bends rather than steps.
  const band = obs.at.map((t: string) => bandAt(pentads, calendarDayOfYear(t)));
  const idx = lastIndex(values);
  return {
    fetchedAt: obs.fetchedAt,
    ...(obs.kept ? { kept: true as const } : {}),
    value: {
      step: "1h", from: obs.from, parameter: param,
      at: obs.at, values, band,
      now: idx < 0 ? null : { index: idx, value: values[idx]! },
      forecast: chosen, forecasts: runs, priorYears: [], change: obs.change ?? null, ...unknownOf(obs), ...madeOn(obs),
    },
  };
}

/** (T1206) How far back the week span looks from its last reading. */
const WEEK_MS = 7 * 86_400_000, THREE_DAYS_MS = 3 * 86_400_000;

/** (T1956) The day the feed wrote the station's forecasts, for the words that compare with it. */
const madeOn = (obs: Observations | null): { changeFrom?: string } => (obs?.forecastsAt ? { changeFrom: centreIso(obs.forecastsAt) } : {});

/** (T2082) The feed's word that a forecast runs here and can't tell the way; (T2196) and that only readings were kept, so what else there is is not known. */
const unknownOf = (obs: Observations | null): { changeUnknown?: true; readingsOnly?: true } =>
  ({ ...(obs?.changeUnknown ? { changeUnknown: true } : {}), ...(obs?.readingsOnly ? { readingsOnly: true } : {}) });

/**
 * (T1206) THE WEEK: 7 days back from the last reading. The feed keeps 30-minute readings for about 3 days only (`recent`);
 * the days before the first of them come from its daily means (`daily`), one point a day. A daily mean is placed at 20:00 UTC
 * on its day (about midday in B.C.), so it sits in the middle of its own day and is read as that day (`chartReadout`, daily).
 * The days the 30-minute readings cover are never also drawn from the daily means: one record per instant. A daily point
 * further back than the span is left out. (T1684) The 72 h chart is made the same way (`back`).
 */
function finedOf(pentads: (Band | null)[], obs: Observations, param: Parameter, chosen: Series["forecast"],
                runs: Series["forecasts"], back: number): Aged<Series> | null {
  const fine = param === "level" ? obs.level : obs.discharge;
  const fineAt = obs.at;
  const end = fineAt.length ? Date.parse(fineAt[fineAt.length - 1]!) : clockNow();
  const firstDay = fineAt.length ? localDate(Date.parse(fineAt[0]!)) : "9999-12-31";
  const dayAt = (day: string) => `${day}T20:00:00Z`;
  const said = (lv: number | null, q: number | null) => (param === "level" ? lv : q);
  const inSpan = obs.daily.filter(([day]) => Date.parse(dayAt(day)) >= end - back && day < firstDay);
  // the 72 h chart starts at a day it has the average of, never at an empty one; an empty day after it stays, as the hole it is
  const first = back === WEEK_MS ? 0 : inSpan.findIndex(([, lv, q]) => said(lv, q) !== null);
  const days = first < 0 ? [] : inSpan.slice(first);
  const at = [...days.map(([day]) => dayAt(day)), ...fineAt];
  const values = [...days.map(([, lv, q]) => {
    const v = said(lv, q);
    return v !== null && Number.isFinite(v) ? v : null;
  }), ...fine];
  const band = at.map((t) => bandAt(pentads, calendarDayOfYear(t)));
  // (T1684) a day's average before the readings is never what the water does now: "Now" is a reading, or nothing
  const idx = lastIndex(fine) < 0 ? -1 : days.length + lastIndex(fine);
  return {
    fetchedAt: obs.fetchedAt,
    ...(obs.kept ? { kept: true as const } : {}),
    value: {
      step: "1h", from: at[0] ?? obs.from, parameter: param,
      // daily means alone (no 30-minute readings) still say so: every point is before `fineFrom`
      at, values, band, ...(days.length ? { fineFrom: days.length } : {}),
      now: idx < 0 ? null : { index: idx, value: values[idx]! },
      forecast: chosen, forecasts: runs, priorYears: [], change: obs.change ?? null, ...unknownOf(obs), ...madeOn(obs),
    },
  };
}

/**
 * (T256) THE CHART BEFORE ITS ENVELOPE: the feed's observations and forecast as `seriesOf` lays them out, with no
 * normal-range band — what the Conditions chart draws while the release's climatology (`climate`, ~1.4 MB) is still on
 * its way on a poor line. NEVER an answer to keep: the UI asks it under its own key, and the series with the band
 * replaces it. Null with no observations. `param` absent: the quantity the observations declare (`shownParameter`).
 */
export function draftSeriesOf(obs: Observations | null, span: ChartSpan, param?: Parameter,
                              model?: string): Aged<Series> | null {
  return seriesOf(Array.from({ length: 73 }, () => null), obs, span, param ?? shownParameter(obs ?? {}), model, true);
}

/** The stored downstream pointer from a section, or null at the edge of the pointers. */
export type DownOf = (from: SectionId) => Promise<SectionId | null>;

/**
 * Walk the stored pointers from `from`. They exist only inside a gauge's watershed, which is
 * exactly the path this walks — so running out of pointers IS the end of the trace.
 */
export async function traceDown(down: DownOf, from: SectionId): Promise<SectionId[]> {
  const path: SectionId[] = [from];
  const seen = new Set<SectionId>([from]);
  let at: SectionId = from;
  for (let i = 0; i < 5000; i++) {
    const next = await down(at);
    if (next === null) break;
    at = next;
    if (seen.has(at)) break;     // a braid that loops is a build defect, not a hang
    seen.add(at);
    path.push(at);
  }
  return path;
}

/**
 * Every donor in a panel, placed on the map with the water between.
 *
 * ONE WALK SERVES BOTH DIRECTIONS, because the stored pointers only go downstream.
 *
 * A donor UPSTREAM of the spot is reached by walking down FROM THE GAUGE until the
 * spot turns up; a donor downstream by walking down from the spot until the gauge
 * does. Same walk, ends swapped — so there is one implementation and no chance of the
 * two directions disagreeing about what a route is.
 *
 * The walk stops at `stop` or at the edge of the pointers, and returns null if it
 * never arrives: a chain that runs past its target is not a route to it, and drawing
 * it would light up water the gauge has nothing to do with.
 */
export async function routesOf(section: SectionId,
                               members: readonly { station: StationId; role: "up" | "down"; near?: number; sameRiver?: boolean }[],
                               places: ReadonlyMap<string, { name: string; section: SectionId | null;
                                                             lon: number | null; lat: number | null;
                                                             tidal?: boolean; backwater?: boolean;
                                                             diversion?: boolean; landKm2?: number | null }>,
                               down: DownOf, facts: RouteFacts = {}): Promise<PanelRoute[]> {
  // (T2149) the ways to a panel's gauges share most of their reaches: each one's water is asked for once
  const { nameOf } = facts, names = loadOnceBy<SectionId, { name: string; kind: string } | null>();
  const along: RouteFacts = nameOf ? { ...facts, nameOf: (s) => names.get(s, () => nameOf(s)) } : facts;
  const walk = async (from: SectionId, stop: SectionId): Promise<SectionId[] | null> => {
    const path: SectionId[] = [from];
    const seen = new Set<SectionId>([from]);
    let at = from;
    for (let i = 0; i < 5000 && at !== stop; i++) {
      const next = await down(at);
      if (next === null) return null;
      at = next;
      if (seen.has(at)) return null;   // a looping braid is a build defect, not a hang
      seen.add(at);
      path.push(at);
    }
    return at === stop ? path : null;
  };

  // EVERY SECTION DOWNSTREAM OF `from`, nearest first (itself included) — the pointers only go down.
  const chain = async (from: SectionId): Promise<SectionId[]> => {
    const c: SectionId[] = [from];
    const seen = new Set<SectionId>([from]);
    for (let i = 0; i < 5000; i++) {
      const next = await down(c[c.length - 1]!);
      if (next === null || seen.has(next)) break;
      seen.add(next);
      c.push(next);
    }
    return c;
  };
  let spotChain: SectionId[] | null = null;

  const out: PanelRoute[] = [];
  for (const m of members) {
    const place = places.get(m.station);
    // (T2143) a gauge nearby on another river has no way along the water worth a walk; one on this river stands up or down of here
    const gaugeSection = m.near !== undefined && !m.sameRiver ? null : place?.section ?? null;
    let path: SectionId[] = [], role = m.role;
    if (gaugeSection === section) {
      path = [section];                // the gauge is ON this reach; the route is the spot
    } else if (gaugeSection) {
      // `role` is where the GAUGE sits, so "up" walks from the gauge down to here.
      const got = m.role === "up" ? (await walk(gaugeSection, section))?.slice().reverse()
                                  : await walk(section, gaugeSection);
      path = got ?? [];
      if (!got && m.near !== undefined) {
        path = (await walk(section, gaugeSection)) ?? [];
        if (path.length) role = "down";
      }
    }
    /*
     * A GAUGE ON ANOTHER WATER (owner 2026-10-28): neither end is downstream of the other, but the two waters meet. Walk
     * down from both; the first reach of the spot's chain that the gauge's chain also reaches is the CONFLUENCE, and the
     * route is the spot down to it, then the gauge's own water back up to the gauge. `join` is the confluence's index in
     * `path` — before it the water flows on to the confluence, after it the gauge's water flows down to it.
     */
    let join: number | undefined;
    if (!path.length && gaugeSection) {
      spotChain ??= await chain(section);
      const theirs = await chain(gaugeSection);
      const at = new Map(theirs.map((x, i) => [x, i]));
      const i = spotChain.findIndex((x) => at.has(x));
      if (i >= 0) {
        path = [...spotChain.slice(0, i + 1), ...theirs.slice(0, at.get(spotChain[i]!)!).reverse()];
        join = i;
      }
    }
    const metres = along.lenOf && path.length ? await alongMetres(path, role, join, along.lenOf, along.nameOf) : null;
    const meet = join !== undefined && along.nameOf ? await joinWater(path, join, along.nameOf) : null;
    const lake = await lakeOnPath(path, along);
    out.push({
      station: m.station, name: place?.name ?? null,
      lon: place?.lon ?? null, lat: place?.lat ?? null,
      role, path, ...(join !== undefined ? { join } : {}),
      // (T252) metres along the river, and where the two waters meet: absent on a release cut before `section_down.len`
      ...(metres !== null ? { alongM: metres } : {}),
      ...(meet ? { joinSide: meet.side, ...(meet.water ? { joinWater: meet.water } : {}) } : {}),
      // (T296) a lake between the spot and the gauge, and its name
      ...(lake ? { throughLake: true as const, ...(lake.name ? { lakeName: lake.name } : {}),
                   // the gauge stands below the lake where the lake is on the spot's own way down (before the
                   // confluence, or the whole path of a gauge downstream); above it on the gauge's water
                   lakeSide: (join !== undefined ? lake.at <= join : role === "down") ? "below" as const
                     : "above" as const } : {}),
      // `true` only (T78): a station the release flags tidal; absent otherwise, as an older release reads.
      ...(place?.tidal ? { tidal: true as const } : {}),
      // `true` only (T160): a station a lake below it backs up; absent otherwise, as an older release reads.
      ...(place?.backwater ? { backwater: true as const } : {}),
      // `true` only (T696): a station on a diversion canal; absent otherwise, as an older release reads.
      ...(place?.diversion ? { diversion: true as const } : {}),
      // (T1843) the published area, for the words: absent where none is published
      ...(place?.landKm2 ? { landKm2: place.landKm2 } : {}),
    });
  }
  return out;
}

/**
 * (T252) THE UNIT OF `section_down.len` — the pipeline's `DOWN_LEN_UNIT_M` (pipeline/gauges/consume/shed.py), the one
 * number both sides agree on: a reach's length along the flow path is stored as a count of these.
 */
export const DOWN_LEN_UNIT_M = 100;

/** A stored `section_down.len` as metres; null for a row with none. */
export const decodeLen = (v: unknown): number | null =>
  v === null || v === undefined ? null : Number(v) * DOWN_LEN_UNIT_M;

/**
 * (T296) THE FIRST LAKE BETWEEN THE ENDS of a route — the spot's own reach and the gauge's are not "between" — and its
 * index in `path`, or null.
 * A reach is a lake by `section_down.lake` (`lakeOf`, the build's: a lake polygon, not a stream water's) where the
 * release carries it; on one cut before it (`lakeOf` absent or null) by its water's kind (`nameOf`), which misses an
 * unnamed lake. Its name from `nameOf`, null when unnamed.
 */
async function lakeOnPath(path: readonly SectionId[], facts: RouteFacts):
    Promise<{ name: string | null; at: number } | null> {
  for (let at = 1; at < path.length - 1; at++) {
    const s = path[at]!;
    const flagged = facts.lakeOf ? await facts.lakeOf(s) : null;
    const water = facts.nameOf && flagged !== false ? await facts.nameOf(s) : null;
    if (flagged === true || (flagged === null && water?.kind === "lake"))
      return { name: water?.kind === "lake" ? water.name : null, at };
  }
  return null;
}

/** (T252) What `routesOf` may also read: each section's length along the flow path, and the water a section is on. */
export interface RouteFacts {
  /** (T296) Whether `s` is a lake (`section_down.lake`); null where the release does not say (one cut before it). */
  lakeOf?: (s: SectionId) => Promise<boolean | null>;
  /** Metres a walk down the pointers covers crossing `s` (`section_down.len`); null where the release has none. */
  lenOf?: (s: SectionId) => Promise<number | null>;
  /** The water `s` is on (its name and kind); null for an unnamed section. */
  nameOf?: (s: SectionId) => Promise<{ name: string; kind: string } | null>;
}

/**
 * (T252) METRES ALONG THE RIVER from the spot to the gauge, over `path` (spot first, gauge last). The spot is taken at
 * the middle of its reach, and a station stands at the DOWNSTREAM end of its own reach (schema.sql `section_gauge`):
 *   gauge downstream   half the spot + every reach after it, the gauge's own included (the walk crosses all of it)
 *   gauge upstream     every reach between + half the spot (the gauge's own reach lies above where it stands)
 *   on another water   half the spot + the spot's reaches down to the confluence, then the gauge's water's reaches
 *                      below the gauge down to it (the confluence reach itself, where they meet, counts 0)
 * Null when any length it needs is unknown — never a sum with a hole in it.
 *
 * (T1844) AND NULL WHERE THE SUM IS A GUESS. The release does not say where on its reach a gauge stands or a creek joins, and a reach can be
 * 20 km long: Hirsch Creek's gauge said "about 41 km along the river" of a gauge 11.9 km away. What the sum can be wrong by is added up
 * beside it (half the spot's reach, the gauge's own, and each reach that is entered from another water, at an unknown place), and a
 * distance that may be off by more than `ALONG_SURE` of itself is not said. On one reach nothing is known of it.
 */
export const ALONG_SURE = 0.25;
/** ... and never held to less than this, metres. */
export const ALONG_SURE_M = 1_000;

export async function alongMetres(path: readonly SectionId[], role: "up" | "down", join: number | undefined,
                                  lenOf: (s: SectionId) => Promise<number | null>,
                                  nameOf?: (s: SectionId) => Promise<{ name: string } | null>): Promise<number | null> {
  const last = path.length - 1;
  if (last < 1) return null;
  const take: SectionId[] = join !== undefined
    ? [...path.slice(1, join), ...path.slice(join + 1, last)]
    : role === "down" ? path.slice(1) : path.slice(1, last);
  const spot = await lenOf(path[0]!), own = await lenOf(path[last]!);
  if (spot === null || own === null) return null;
  let m = spot / 2;
  for (const s of take) {
    const l = await lenOf(s);
    if (l === null) return null;
    m += l;
  }
  const sure = Math.max(ALONG_SURE_M, ALONG_SURE * m);
  let off = spot / 2 + own;
  if (off > sure) return null;      // most ways end here, before any name is asked
  // the reaches between the ends that the way enters from another water: the confluence, and each change of water on the way down to it
  const names = await Promise.all(path.map(async (s) => (nameOf ? (await nameOf(s))?.name ?? null : null)));
  const entered = new Set<number>(join !== undefined ? [join] : []);
  for (let i = 1; i <= last; i++) {
    if (names[i] !== null && names[i] === names[i - 1]) continue;
    const flowsOn = join !== undefined ? i <= join : role === "down";
    entered.add(flowsOn ? i : i - 1);
  }
  for (const i of entered) {
    if (i === 0 || i === last) continue;
    const l = await lenOf(path[i]!);
    if (l === null) return null;
    off += l;
  }
  return off <= sure ? m : null;
}

/**
 * (T252) WHICH WATER ENTERS AT THE CONFLUENCE: the side (`gauge` / `spot`) whose arriving reach is the TRIBUTARY, whose
 * mouth the confluence is — a stream on another water than the confluence reach's. The other side is the river going
 * on: the same water, or a lake it drains (Pitt Lake above the lower Pitt). Two streams both on other waters (two forks
 * making a third river): the gauge's side, the common case. `water` the tributary's name, absent when it is unnamed.
 */
export async function joinWater(path: readonly SectionId[], join: number,
                                nameOf: (s: SectionId) => Promise<{ name: string; kind: string } | null>):
    Promise<{ side: "spot" | "gauge"; water: string | null } | null> {
  const at = (await nameOf(path[join]!))?.name ?? null;
  const arriving = async (i: number) => {
    if (i < 0 || i >= path.length || i === join) return null;
    const w = await nameOf(path[i]!);
    return { water: w?.name ?? null, entering: w?.kind !== "lake" && (w?.name ?? null) !== at };
  };
  const gauge = await arriving(join + 1), spot = await arriving(join - 1);
  if (gauge?.entering) return { side: "gauge", water: gauge.water };
  if (spot?.entering) return { side: "spot", water: spot.water };
  return gauge ? { side: "gauge", water: null } : null;
}

/** `gaugePlaces` rows to the map `routesOf` reads. */
export function placesOf(rows: readonly Row[]): Map<string, { name: string; section: SectionId | null;
                                                              lon: number | null; lat: number | null;
                                                              tidal: boolean; backwater: boolean;
                                                              diversion: boolean; landKm2: number | null }> {
  const places = new Map<string, { name: string; section: SectionId | null; lon: number | null; lat: number | null;
                                   tidal: boolean; backwater: boolean; diversion: boolean; landKm2: number | null }>();
  for (const r of rows)
    places.set(str(r.station), {
      name: str(r.name),
      section: r.sid == null ? null : sid(r.sid),
      lon: num(r.lon), lat: num(r.lat),
      // `gauge.tidal` (T78); a release built before it has no such column, and that reads as not flagged.
      tidal: Number(r.tidal ?? 0) === 1,
      // `gauge.backwater` (T160); absent on a release built before it, read as not flagged.
      backwater: Number(r.backwater ?? 0) === 1,
      // `gauge.diversion` (T696); absent on a release built before it, read as not flagged.
      diversion: Number(r.diversion ?? 0) === 1,
      landKm2: num(r.area_km2),
    });
  return places;
}

/** The station's own quantities, from `CLIM_PARAMETERS` rows: only discharge and level. */
export function parametersOf(rows: readonly Row[]): Parameter[] {
  return rows.map((r) => str(r.parameter) as Parameter)
    .filter((p): p is Parameter => p === "discharge" || p === "level");
}

function daysInYear(year: number): number {
  return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;
}

function dayStamp(year: number, index: number): string {
  return new Date(Date.UTC(year, 0, 1 + index)).toISOString().slice(0, 10);
}

/** The last value that is actually a number, or null. A trailing gap is not a reading. */
function last(values: readonly (number | null)[]): number | null {
  const i = lastIndex(values);
  return i < 0 ? null : values[i]!;
}

/**
 * A water's box from its `part_geo` rows (w, s, e, n, mid_lon, mid_lat), `perDegree` units to a degree: 1 in the
 * bundle (REAL degrees), 1e6 in the release (integer microdegrees, the pack's units). One conversion for both readers.
 */
export function boxOfGeoRows(rows: readonly Row[], perDegree: 1 | 1_000_000): Bbox | null {
  const deg = (v: Cell | undefined) => (v === null || v === undefined ? null : Number(v) / perDegree);
  return boxOfParts(rows.map((r) => ({ w: deg(r.w), s: deg(r.s), e: deg(r.e), n: deg(r.n),
                                       midLon: Number(r.mid_lon) / perDegree,
                                       midLat: Number(r.mid_lat) / perDegree })));
}

/**
 * (T293) A POINT ON A WATER from its `part_geo` rows: each part's `mid` is a point on that part's own line (the middle of
 * its main stem; a polygon's representative point — `topology.point_on`); of those, the one nearest the middle of the
 * water's box. Null with no rows. The same units as `boxOfGeoRows`. (T466) With the part's midpoint section
 * (`part_geo.mid_sid`, when the rows carry it): `sid`, the section the point is on — where the walkthrough's "Show me"
 * picks the water for a spot.
 */
export function pointOfGeoRows(rows: readonly Row[], perDegree: 1 | 1_000_000): { lat: number; lon: number; sid?: number } | null {
  const box = boxOfGeoRows(rows, perDegree);
  const mids = rows.map((r) => {
    const m = { lon: Number(r.mid_lon) / perDegree, lat: Number(r.mid_lat) / perDegree };
    return r.mid_sid === null || r.mid_sid === undefined ? m : { ...m, sid: Number(r.mid_sid) };
  }).filter((m) => Number.isFinite(m.lon) && Number.isFinite(m.lat) && !(m.lon === 0 && m.lat === 0));
  if (!mids.length) return null;
  if (!box) return mids[0]!;
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, k = Math.cos((cy * Math.PI) / 180);
  const d = (m: { lon: number; lat: number }) => ((m.lon - cx) * k) ** 2 + (m.lat - cy) ** 2;
  return mids.reduce((a, b) => (d(b) < d(a) ? b : a));
}

function lastIndex(values: readonly (number | null)[]): number {
  for (let i = values.length - 1; i >= 0; i--)
    if (values[i] !== null && Number.isFinite(values[i]!)) return i;
  return -1;
}

/**
 * THE WATERS JOINED TO THESE across `water_continue` (T168), both ways and transitively, as ords — one system, as
 * `build_panels.own_distances` reads a water's own gauges: a river that changes its name is one water (the Chilliwack
 * and the Vedder). `linked` answers the links touching a set of ords (`ord`, `next_ord` rows). Bounded: the province
 * has 17 links, and a cycle cannot loop because every ord is visited once.
 */
export async function continuedOrds(start: readonly number[],
                                    linked: (ords: number[]) => Promise<readonly Row[]>): Promise<number[]> {
  const seen = new Set<number>(start);
  let frontier = [...seen];
  for (let i = 0; i < 64 && frontier.length; i++) {
    const next: number[] = [];
    for (const r of await linked(frontier))
      for (const o of [Number(r.ord), Number(r.next_ord)])
        if (Number.isFinite(o) && !seen.has(o)) { seen.add(o); next.push(o); }
    frontier = next;
  }
  return [...seen].sort((a, b) => a - b);
}

/** `gauge` rows (`station`, `item_id`, `sid`) and a section's waters, as `WaterSource.gaugeWaters` answers them. */
export function gaugeWatersOf(waters: readonly string[], rows: readonly Row[]): GaugeWaters {
  const gauges = new Map<StationId, { item: ItemId | null; section: SectionId | null }>();
  for (const r of rows)
    gauges.set(str(r.station) as StationId, {
      item: r.item_id == null || str(r.item_id) === "" ? null : str(r.item_id) as ItemId,
      section: r.sid == null ? null : sid(r.sid),
    });
  return { waters: [...new Set(waters)].sort() as ItemId[], gauges };
}

/**
 * (T679 #8) WHICH STATIONS STAND ON THIS WATER on a release with `flow-own`: `mask`'s bit k is the panel's member k. (T1851) The flag
 * speaks for the panel's members only. A gauged lake has no panel, and its own gauge was called another water's: a station that is
 * no member is placed by its water, as on a release without the flag.
 */
export function ownStations(stations: readonly StationId[], w: GaugeWaters, section: SectionId,
                            members: readonly StationId[], mask: number): ReadonlySet<StationId> {
  const place = { waters: w.waters, section };
  return new Set([...members.filter((_, k) => (mask >>> k) & 1),
                  ...stations.filter((s) => !members.includes(s) && gaugeSide(w.gauges.get(s), place) === "own")]);
}
