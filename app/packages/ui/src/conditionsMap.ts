/**
 * (T2198) WHAT STANDS OVER THE RIVERS ON THE CONDITIONS MAP, and what its card says of it: the round arrows of the big changes coming, the water
 * temperatures, the drops of stained and dirty water, which rivers have a gauge of their own, and the changes in view. One read of the release's
 * gauges and the live feed, so the arrows, the count and the rivers under them are always of one forecast (the reader's pick, as the feed gives it).
 *
 * The rules are core's (`changeAhead`, `signOrder`, `bigChangeLine`, `clarityAlong`, `temperatureLabel`); the map draws what it is handed.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BAND_SHORT_ORDER, bigChangeLine, changeAhead, changesAfter, clarityAlong, clarityOn, dayChip, riverOfGauge, ROW_HORIZONS, shiftDay, signOrder, standing, temperatureLabel, wallIso, zoomForMagnitude,
         type ChangeLine, type GaugeAhead, type ClarityPlaces, type RiverChange, type RiverClarity, type WarmLevel } from "@app/core";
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
  /** `minz`: from which zoom the gauge's own dot is drawn (`zoomForMagnitude`): its label stands with it, never alone */
  readonly temps: readonly { readonly lon: number; readonly lat: number; readonly c: number; readonly minz: number }[];
  /** the gauges with a flow to compare with past years */
  readonly flow: ReadonlySet<string>;
}

/** One gauge's row of the feed as `changeAhead` takes it, counted from `today`: the map's arrow and the gauge's own page (`useBig`) read the same. */
export function rowAhead(row: NonNullable<Index>["stations"][string], today: Date): GaugeAhead {
  const days = ROW_HORIZONS.slice(1), isos = days.map((d) => wallIso(shiftDay(today, d as number)));
  // (T2213) the low-water forecast alone can't tell a rise (owner 2026-11-05: it is not drawn either), so it gives no arrow and no red line
  const change = row.change?.lowWater ? undefined : row.change;
  // a day past the last one shown is one after it
  const dayOf = (iso: string): number => { const i = isos.indexOf(iso); return i >= 0 ? i + 1 : iso > isos.at(-1)! ? isos.length + 1 : 0; };
  return { now: reading(row, "discharge", 0), ahead: days.map((d) => reading(row, "discharge", d)), moves: days.map((d) => row.ahead?.[String(d)]?.move ?? null),
           change: change ? { ratio: change.ratio, day: dayOf(change.day), percentile: change.percentile ?? null } : null,
           warnedBy: row.warning ? dayOf(row.warning.by) : null };
}
/** The feed's rows at the release's gauges, `today` B.C.'s: pure. */
export function gaugesNow(points: readonly GaugePoint[], idx: Index, today: Date): GaugesNow {
  const changes: RiverChange[] = [], temps: GaugesNow["temps"][number][] = [], flow = new Set<string>();
  for (const p of points) {
    const row = idx?.stations[p.station], { station, lon, lat } = p;
    if (!row) continue;
    const g = rowAhead(row, today), big = changeAhead(g);
    if (g.now !== null) flow.add(station);
    if (big) changes.push({ ...big, station, river: riverOfGauge(p.name), lon, lat });
    if (typeof row.temperatureC === "number") temps.push({ lon, lat, c: row.temperatureC, minz: zoomForMagnitude(p.mag ?? null) });
  }
  return { changes, temps, flow };
}

/** as the map takes them (`MapProps.known`, `MapProps.conditions`) */
export interface KnownVM { readonly of: object; readonly key: unknown; at(section: number): number }
interface SignVM { readonly lon: number; readonly lat: number; readonly station: string; readonly dir: "up" | "down"; readonly band: number; readonly river: string; readonly day: string; readonly first: boolean }
export interface ConditionsMarksVM {
  readonly signs: { readonly at: readonly SignVM[]; readonly only: boolean } | null;
  readonly temps: readonly { readonly lon: number; readonly lat: number; readonly c: number; readonly minz: number; readonly text: string; readonly warm: WarmLevel }[] | null;
  readonly drops: { readonly lon: ArrayLike<number>; readonly lat: ArrayLike<number>; readonly stretch: ArrayLike<number>; readonly z: readonly number[] | null; readonly steps: Uint8Array } | null;
}
export interface ConditionsMapVM {
  readonly known: KnownVM | null;
  readonly marks: ConditionsMarksVM | null;
  /** what the card says of the changes in view; null: none is known */
  readonly line: ChangeLine | null;
  /** (T2211) the longest that line gets on any day: the room the card keeps for it on every day, so its day buttons never move. null: no day has one */
  readonly room: Pick<ChangeLine, "text" | "short"> | null;
  /** only the rivers of those changes are in colour: the ones picked at the press, on every day (T2214), and any other with a change ahead of the day shown */
  readonly only: boolean;
  readonly setOnly: (on: boolean) => void;
  /** while `only`: the gauges picked and those that wear an arrow, and the sections of their rivers; null: all */
  readonly onlyGauges: ReadonlySet<string> | null;
  readonly onlySections: readonly SectionId[] | null;
  /** how clear the water is: not known at all (no file), shown for the day, known but not shown while only some rivers are in colour, or the last day it is known for, as its chip */
  readonly clarity: "none" | "shown" | "held" | { readonly ends: string };
  /** told where the map rests */
  readonly note: (v: MapView) => void;
}

/** what the map's line says of a river's own gauge and of its clarity (@app/map `KNOWN`) */
const OWN_GAUGE = 1, UNCLEAR = 2;
const NONE: readonly RiverChange[] = [], NO_DAYS: ReadonlySet<number> = new Set();
/** its colour on the scale; -1: not known */
const bandOf = (percentile: number | null): number => percentile === null ? -1 : BAND_SHORT_ORDER.indexOf(standing(percentile) as (typeof BAND_SHORT_ORDER)[number]);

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
  // (T2214) the gauges whose rivers were picked by the press on the line; null: every river in its colour
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null), only = picked !== null;
  const units = useUnits(), today = useBcToday(), todayIso = wallIso(today);
  const live = paired && on && feed !== undefined;
  const ask = useAskAgain(), came = useFeedVersion("gauges"), tick = usePoll(FEED_POLL_MS, live), of = `conditions-map:${sourceKey(source)}`;
  const got = useAsync(async () => {
    const [points, idx] = await Promise.all([source.gaugePoints(), feed!.index()]);
    return gaugesNow(points, idx, today);
  }, `${of}:${tick}:${epoch}:${came}:${todayIso}#${ask.n}`, live, of);
  useRetried(ask, got.state, of);
  // which river each gauge stands on: a read of its own, so the arrows never wait for it nor fall with it
  const askRivers = useAskAgain(), ofRivers = `conditions-rivers:${sourceKey(source)}`;
  const riversGot = useAsync(() => source.temperatureClasses(), `${ofRivers}#${askRivers.n}`, live, ofRivers);
  useRetried(askRivers, riversGot.state, ofRivers);
  const now = paired && got.state === "ready" ? got.value : null, rivers: TemperatureClasses | null = paired && riversGot.state === "ready" ? riversGot.value : null;

  // the clarity file and where its stretches are; a feed that offers none answers null, and then nothing is said of it
  const handles = source.handles ?? "", clear = `clarity:${handles}`;
  const clarityGot = useAsync(async (): Promise<{ file: RiverClarity; places: ClarityPlaces | null } | null> => {
    const file = (await feed!.clarity!(handles)) ?? null;
    return file && { file, places: (await feed!.clarityPlaces?.(file)) ?? null };
  }, `${clear}:${tick}:${epoch}#${came}`, live && !!feed?.clarity && handles !== "", clear);
  const clarity = paired && clarityGot.state === "ready" ? clarityGot.value : null;
  const file = clarity?.file ?? null;
  const iso = wallIso(shiftDay(today, day));
  // a day's clarity is told only whole, by its drops and its dashes: with no places for the drops dirty water would stand there like clear water, and
  // with no rivers' file (or no flow) to dash by, water nobody knows would
  const steps = useMemo(() => (clarity?.places ? clarityAlong(clarity.file, clarity.places, iso) : null), [clarity, iso]);
  const covered = steps !== null, whole = covered && rivers !== null && now !== null, told = whole && !only;

  const known = useMemo((): KnownVM | null => {
    if (!rivers || !now) return null;
    const own = rivers.classes.map((c) => c.some((s) => now.flow.has(s)));
    return { of: { rivers, now, file }, key: told ? iso : "", at: (section) => {
      const k = rivers.classOf(section);
      return (k !== null && own[k] ? OWN_GAUGE : 0) + (told && clarityOn(file!, section, iso) === null ? UNCLEAR : 0);
    } };
  }, [rivers, now, file, told, iso]);

  const ahead = useMemo(() => (now ? changesAfter(now.changes, day) : []), [now, day]);
  const [seenAll, setInView] = useState<readonly RiverChange[]>([]);
  const inView = useMemo(() => seenAll.filter((c) => ahead.includes(c)), [seenAll, ahead]);
  const setOnly = useCallback((on: boolean) => setPicked(on ? new Set(ahead.map((c) => c.station)) : null), [ahead]);
  const onlyGauges = useMemo(() => (picked ? new Set([...picked, ...ahead.map((c) => c.station)]) : null), [picked, ahead]);
  const signs = useMemo(() => {
    if (!now) return null;
    const { all, first } = signOrder(ahead, inView);
    return { only, at: all.map((c): SignVM => ({ lon: c.lon, lat: c.lat, station: c.station, dir: c.dir, band: bandOf(c.percentile), river: c.river, day: dayChip(today, c.day), first: first.has(c) })) };
  }, [now, ahead, inView, only, today]);
  // what was measured is of now: no day ahead has a water temperature
  const temps = useMemo(() => (i.temperature && now && day === 0 ? now.temps.map((t) => ({ ...t, ...temperatureLabel(t.c, units) })) : null), [i.temperature, now, day, units]);
  // with only some rivers in colour no drop stands: one over a grey river would say more than the river does
  const drops = useMemo(() => (steps && told && clarity?.places
    ? { lon: clarity.places.lon, lat: clarity.places.lat, stretch: clarity.places.stretch, z: clarity.places.z, steps } : null), [clarity, steps, told]);
  const marks = useMemo((): ConditionsMarksVM | null => (signs || temps || drops ? { signs, temps, drops } : null), [signs, temps, drops]);

  // which of them are in the part of the map the reader sees, asked when it rests and when what covers it changes
  const at = useRef<MapView>(i.initial), changes = now?.changes ?? NONE, seen = useRef({ changes, cover });
  seen.current = { changes, cover };
  const look = useCallback(() => {
    const { changes: all, cover: c } = seen.current, whole = at.current.bounds ?? startBounds(at.current, c), b = whole && uncovered(whole, c);
    const next = b ? all.filter((m) => m.lon >= b[0] && m.lon <= b[2] && m.lat >= b[1] && m.lat <= b[3]) : [];
    setInView((was) => (was.length === next.length && was.every((m, k) => m === next[k]) ? was : next));
  }, []);
  useEffect(look, [look, changes, cover.top, cover.bottom, cover.width, cover.height]);
  const note = useCallback((v: MapView) => { at.current = v; look(); }, [look]);
  // while only some rivers are in colour the line counts those, on every day: it is the button that puts the others back. The arrows under the days are of what is ahead
  const line = useMemo(() => {
    const of = (cs: readonly RiverChange[]) => bigChangeLine(cs, (d) => dayChip(today, d)), coming = of(inView);
    const all = onlyGauges && of(seenAll.filter((c) => onlyGauges.has(c.station)));
    return all ? { ...all, up: coming?.up ?? NO_DAYS, down: coming?.down ?? NO_DAYS } : coming;
  }, [inView, seenAll, onlyGauges, today]);
  const room = useMemo(() => {
    const all = ROW_HORIZONS.flatMap((day) => bigChangeLine(changesAfter(seenAll, day as number), (d) => dayChip(today, d)) ?? []);
    const long = (of: "text" | "short") => all.reduce((a, l) => (l[of].length > a.length ? l[of] : a), "");
    return all.length ? { text: long("text"), short: long("short") } : null;
  }, [seenAll, today]);
  // with none in view there is no button to put the colours back with, so they come back by themselves
  const none = line === null;
  useEffect(() => { if (none) setPicked(null); }, [none]);

  const onlySections = useMemo(() => (onlyGauges && rivers ? [...new Set([...onlyGauges].flatMap((s) => rivers.sectionsOf(s as StationId)))] as unknown as SectionId[] : null), [onlyGauges, rivers]);
  const lastDay = file?.days.at(-1);
  const ends = lastDay === undefined || covered || !clarity?.places ? null : ROW_HORIZONS.find((d) => wallIso(shiftDay(today, d as number)) === lastDay) ?? null;
  const clarityNow = useMemo((): ConditionsMapVM["clarity"] => (told ? "shown" : whole ? "held" : covered ? "none" : ends !== null ? { ends: dayChip(today, ends as number) } : "none"), [told, whole, covered, ends, today]);
  return { known, marks, line, room, only, setOnly, onlyGauges, onlySections, clarity: clarityNow, note };
}
