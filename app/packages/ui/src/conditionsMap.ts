/**
 * (T2192) WHAT STANDS OVER THE RIVERS ON THE CONDITIONS MAP, and what its card says of it: the round arrows of the big changes coming, the water
 * temperatures, the drops of stained and dirty water, which rivers have a gauge of their own, and the changes in view. One read of the release's
 * gauges and the live feed, so the arrows, the count and the rivers under them are always of one forecast (the reader's pick, as the feed gives it).
 *
 * The rules are core's (`bigChange`, `onePerRiver`, `bigChangeLine`, `clarityAlong`, `temperatureLabel`); the map draws what it is handed.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BAND_SHORT_ORDER, bigChange, bigChangeLine, changesAfter, clarityAlong, clarityOn, dayChip, onePerRiver, riverOfGauge, ROW_HORIZONS, shiftDay, standing, temperatureLabel, wallIso,
         type ChangeLine, type ClarityPlaces, type RiverChange, type RiverClarity, type WarmLevel } from "@app/core";
import { reading, type SectionId, type StationId, type TemperatureClasses, type WaterSource } from "@app/data";
import { useAskAgain, useRetried } from "./askAgain";
import { useAsync, usePoll } from "./async";
import { startBounds, uncovered, type MapView, type ViewCover } from "./basin";
import { FEED_POLL_MS, sourceKey } from "./conditionsColour";
import { useFeedVersion } from "./feedVersion";
import type { GaugePoint } from "./gaugePoints";
import type { PanelFeed } from "./panel";
import { useBcToday } from "./today";
import { useUnits } from "./units";

type Index = Awaited<ReturnType<PanelFeed["index"]>>;
interface GaugesNow {
  readonly changes: readonly RiverChange[];
  readonly temps: readonly { readonly lon: number; readonly lat: number; readonly c: number }[];
  /** the gauges with a flow to compare with past years */
  readonly flow: ReadonlySet<string>;
}

/** The feed's rows at the release's gauges: pure. */
export function gaugesNow(points: readonly GaugePoint[], idx: Index): GaugesNow {
  const changes: RiverChange[] = [], temps: { lon: number; lat: number; c: number }[] = [], flow = new Set<string>();
  for (const p of points) {
    const row = idx?.stations[p.station], { station, lon, lat } = p;
    if (!row) continue;
    const [now = null, ...ahead] = ROW_HORIZONS.map((d) => reading(row, "discharge", d));
    if (now !== null) flow.add(station);
    const big = bigChange(now, ahead, row.change?.ratio);
    if (big) changes.push({ ...big, station, river: riverOfGauge(p.name), lon, lat });
    if (typeof row.temperatureC === "number") temps.push({ lon, lat, c: row.temperatureC });
  }
  return { changes, temps, flow };
}

/** as the map takes them (`MapProps.known`, `MapProps.conditions`) */
export interface KnownVM { readonly of: object; readonly key: unknown; at(section: number): number }
interface SignVM { readonly lon: number; readonly lat: number; readonly station: string; readonly dir: "up" | "down"; readonly band: number; readonly river: string; readonly day: string; readonly first: boolean }
export interface ConditionsMarksVM {
  readonly signs: { readonly at: readonly SignVM[]; readonly only: boolean } | null;
  readonly temps: readonly { readonly lon: number; readonly lat: number; readonly c: number; readonly text: string; readonly warm: WarmLevel }[] | null;
  readonly drops: { readonly lon: ArrayLike<number>; readonly lat: ArrayLike<number>; readonly stretch: ArrayLike<number>; readonly z: readonly number[] | null; readonly steps: Uint8Array } | null;
}
export interface ConditionsMapVM {
  readonly known: KnownVM | null;
  readonly marks: ConditionsMarksVM | null;
  /** what the card says of the changes in view; null: none is known */
  readonly line: ChangeLine | null;
  /** only the rivers of those changes are in colour */
  readonly only: boolean;
  readonly setOnly: (on: boolean) => void;
  /** while `only`: the gauges that wear an arrow, and the sections of their rivers; null: all */
  readonly onlyGauges: ReadonlySet<string> | null;
  readonly onlySections: readonly SectionId[] | null;
  /** how clear the water is: not known at all (no file), shown for the day, or the last day it is known for, as its chip */
  readonly clarity: "none" | "shown" | { readonly ends: string };
  /** told where the map rests */
  readonly note: (v: MapView) => void;
}

/** what the map's line says of a river's own gauge and of its clarity (@app/map `KNOWN`) */
const OWN_GAUGE = 1, UNCLEAR = 2;
const bandOf = (percentile: number): number => BAND_SHORT_ORDER.indexOf(standing(percentile) as (typeof BAND_SHORT_ORDER)[number]);

export function useConditionsMap(i: {
  source: WaterSource; feed: PanelFeed | undefined;
  /** the proven pair (P11): anything less marks nothing */
  paired: boolean;
  on: boolean;
  /** the day shown, 0 = now */
  day: number;
  /** water temperature is on in Layers */
  temperature: boolean;
  epoch: number;
  initial: MapView; cover: ViewCover;
}): ConditionsMapVM {
  const { source, feed, paired, on, day, epoch, cover } = i;
  const [only, setOnly] = useState(false);
  const units = useUnits(), today = useBcToday(), todayIso = wallIso(today);
  const live = paired && on && feed !== undefined;
  const ask = useAskAgain(), came = useFeedVersion("gauges"), tick = usePoll(FEED_POLL_MS, live), of = `conditions-map:${sourceKey(source)}`;
  const got = useAsync(async () => {
    const [points, idx, rivers] = await Promise.all([source.gaugePoints(), feed!.index(), source.temperatureClasses()]);
    return { now: gaugesNow(points, idx), rivers };
  }, `${of}:${tick}:${epoch}:${came}:${todayIso}#${ask.n}`, live, of);
  useRetried(ask, got.state, of);
  const now = paired && got.state === "ready" ? got.value.now : null, rivers: TemperatureClasses | null = paired && got.state === "ready" ? got.value.rivers : null;

  // the clarity file and where its stretches are; a feed that offers none answers null, and then nothing is said of it
  const handles = source.handles ?? "", clear = `clarity:${handles}`;
  const clarityGot = useAsync(async (): Promise<{ file: RiverClarity; places: ClarityPlaces | null } | null> => {
    const file = (await feed!.clarity!(handles)) ?? null;
    return file && { file, places: (await feed!.clarityPlaces?.(file)) ?? null };
  }, `${clear}:${tick}:${epoch}#${came}`, live && !!feed?.clarity && handles !== "", clear);
  const clarity = paired && clarityGot.state === "ready" ? clarityGot.value : null;
  const file = clarity?.file ?? null;
  const iso = wallIso(shiftDay(today, day)), covered = file !== null && file.days.includes(iso);

  const known = useMemo((): KnownVM | null => {
    if (!rivers || !now) return null;
    const own = rivers.classes.map((c) => c.some((s) => now.flow.has(s)));
    return { of: { rivers, now, file }, key: covered ? iso : "", at: (section) => {
      const k = rivers.classOf(section);
      return (k !== null && own[k] ? OWN_GAUGE : 0) + (covered && clarityOn(file!, section, iso) === null ? UNCLEAR : 0);
    } };
  }, [rivers, now, file, covered, iso]);

  const ahead = useMemo(() => (now ? changesAfter(now.changes, day) : []), [now, day]);
  const signs = useMemo(() => {
    if (!now) return null;
    const first = new Set(onePerRiver(ahead));
    return { only, at: ahead.map((c): SignVM => ({ lon: c.lon, lat: c.lat, station: c.station, dir: c.dir, band: bandOf(c.percentile), river: c.river, day: dayChip(today, c.day), first: first.has(c) })) };
  }, [now, ahead, only, today]);
  const temps = useMemo(() => (i.temperature && now ? now.temps.map((t) => ({ ...t, ...temperatureLabel(t.c, units) })) : null), [i.temperature, now, units]);
  // with only some rivers in colour no drop stands: one over a grey river would say more than the river does
  const drops = useMemo(() => {
    const steps = !only && clarity?.places ? clarityAlong(clarity.file, clarity.places, iso) : null;
    return steps && clarity?.places ? { lon: clarity.places.lon, lat: clarity.places.lat, stretch: clarity.places.stretch, z: clarity.places.z, steps } : null;
  }, [clarity, iso, only]);
  const marks = useMemo((): ConditionsMarksVM | null => (signs || temps || drops ? { signs, temps, drops } : null), [signs, temps, drops]);

  // which of them are in the part of the map the reader sees, asked when it rests and when what covers it changes
  const at = useRef<MapView>(i.initial), seen = useRef({ ahead, cover });
  seen.current = { ahead, cover };
  const [inView, setInView] = useState<readonly RiverChange[]>([]);
  const look = useCallback(() => {
    const { ahead: all, cover: c } = seen.current, whole = at.current.bounds ?? startBounds(at.current, c), b = whole && uncovered(whole, c);
    const next = b ? all.filter((m) => m.lon >= b[0] && m.lon <= b[2] && m.lat >= b[1] && m.lat <= b[3]) : [];
    setInView((was) => (was.length === next.length && was.every((m, k) => m === next[k]) ? was : next));
  }, []);
  useEffect(look, [look, ahead, cover.top, cover.bottom, cover.width, cover.height]);
  const note = useCallback((v: MapView) => { at.current = v; look(); }, [look]);
  const line = useMemo(() => bigChangeLine(inView, (d) => dayChip(today, d)), [inView, today]);
  // with none in view there is no button to put the colours back with, so they come back by themselves
  const none = line === null;
  useEffect(() => { if (none) setOnly(false); }, [none]);

  const onlyGauges = useMemo(() => (only ? new Set(ahead.map((c) => c.station)) : null), [only, ahead]);
  const onlySections = useMemo(() => (onlyGauges && rivers ? [...new Set([...onlyGauges].flatMap((s) => rivers.sectionsOf(s as StationId)))] as unknown as SectionId[] : null), [onlyGauges, rivers]);
  const lastDay = file?.days.at(-1);
  const ends = lastDay === undefined || covered ? null : ROW_HORIZONS.find((d) => wallIso(shiftDay(today, d as number)) === lastDay) ?? null;
  const clarityNow = useMemo((): ConditionsMapVM["clarity"] => (covered ? "shown" : ends !== null ? { ends: dayChip(today, ends as number) } : "none"), [covered, ends, today]);
  return { known, marks, line, only, setOnly, onlyGauges, onlySections, clarity: clarityNow, note };
}
