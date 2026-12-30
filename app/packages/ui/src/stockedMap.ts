/**
 * (T200) THE STOCKED LAKES ON THE FACTS MAP: the feed names waters, the release says where each is (`WaterSource.waterPlaces`), so the
 * marks always fit the tiles drawn. A lake the release does not hold has no mark. Read only once the Stocked segment is chosen.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dayNumber, STOCKED_NEAR_Z, stockedLakes, type LakeFacts, type StockedLake, type StockingFeed } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import { sourceKey } from "./conditionsColour";
import type { LakeFeedVM } from "./lakeColour";
import { useAsync } from "./async";
import { startBounds, uncovered, type MapView, type ViewCover } from "./basin";

/** one lake's mark (`MapProps.stocked`) */
export interface StockedMark extends StockedLake { readonly lon: number; readonly lat: number; readonly sid: SectionId; readonly name?: string }
export interface StockedMapVM {
  readonly marks: readonly StockedMark[] | null;
  /** the lake feed the map is handed (`MapProps.lakes`): the release's own, with these stockings as its lakes' colour */
  readonly lakes: LakeFeedVM | null;
  readonly state: "idle" | "loading" | "failed" | "ready";
}

export function useStockedMap(i: { source: WaterSource; feed: StockingFeed | null; paired: boolean; today: Date; on: boolean; lakes: LakeFeedVM | null }): StockedMapVM {
  const [asked, setAsked] = useState(false);
  const wanted = i.on && i.paired && i.feed !== null;
  if (wanted && !asked) setAsked(true);
  const day = dayNumber(i.today);
  const lakes = useMemo(() => (i.feed ? stockedLakes(i.feed, i.today) : []), [i.feed, day]);   // eslint-disable-line react-hooks/exhaustive-deps
  // asked again only when the feed names other waters: a new stocking of a known lake moves nothing
  const key = useMemo(() => lakes.map((l) => l.item).sort().join(" "), [lakes]);
  const places = useAsync(() => i.source.waterPlaces(lakes.map((l) => l.item)), `waterplaces:${sourceKey(i.source)}:${key}`, asked && i.paired && i.feed !== null, "waterplaces");
  const at = places.state === "ready" ? places.value : null;
  const marks = useMemo(() => (at ? lakes.flatMap((l): StockedMark[] => { const p = at.get(l.item); return p?.at ? [{ ...l, ...p.at, ...(p.name ? { name: p.name } : {}) }] : []; }) : null), [at, lakes]);
  const withStocked = useMemo((): LakeFeedVM | null => {
    if (!at) return i.lakes;
    // a lake that is only likely keeps its own colour: its badge says "?", a colour cannot
    const days = new Map(lakes.filter((l) => !l.likely).flatMap((l) => (at.get(l.item)?.sections ?? []).map((s) => [Number(s), l.day] as const)));
    const facts: LakeFacts = { ...(i.lakes?.facts ?? NO_FACTS), stocked: days.size, stockedDay: (s) => days.get(s) ?? null };
    return { facts, day };
  }, [at, lakes, i.lakes, day]);
  const state = !asked ? "idle" : places.state;
  return useMemo(() => ({ marks: i.paired ? marks : null, lakes: i.paired ? withStocked : i.lakes, state }), [marks, withStocked, state, i.paired, i.lakes]);
}

type Box = readonly [number, number, number, number];
/** east-west degrees at latitude 0 as north-south ones here: B.C. is far enough north that a degree east is about half a degree north */
const squeeze = (lat: number) => Math.cos((lat * Math.PI) / 180);

/** (T2144) Where to send a map with no stocked lake on it: a box of its middle and the nearest mark. So far off that the map would show the numbers alone
 *  (`STOCKED_NEAR_Z`), the nearest lake that is in a number, since only those are drawn there. Null: no such lake. */
export function nearestStocked(marks: readonly StockedMark[], view: Box, width: number): Box | null {
  const lon = (view[0] + view[2]) / 2, lat = (view[1] + view[3]) / 2, k = squeeze(lat);
  const near = (ms: readonly StockedMark[]) => {
    let best: StockedMark | null = null, far = Infinity;
    for (const m of ms) { const d = Math.hypot((m.lon - lon) * k, m.lat - lat); if (d < far) { far = d; best = m; } }
    return best && { m: best, far };
  };
  const any = near(marks);
  if (!any) return null;
  const span = ((width || 390) / (512 * 2 ** STOCKED_NEAR_Z)) * 360 * k;   // a screen's width where the numbers begin
  const to = any.far * 1.5 <= span ? any.m : (near(marks.filter((m) => m.counted)) ?? any).m;
  return [Math.min(lon, to.lon), Math.min(lat, to.lat), Math.max(lon, to.lon), Math.max(lat, to.lat)];
}

/** (T2144) Whether no stocked lake is on the part of the map in view: said by the foot, with the way to the nearest. False until the marks are read. */
export function useStockedInView(marks: readonly StockedMark[] | null, initial: MapView, cover: ViewCover) {
  const at = useRef<MapView>(initial), seen = useRef({ marks, cover });
  seen.current = { marks, cover };
  const [none, setNone] = useState(false);
  const box = useCallback((): Box | null => {
    const b = at.current.bounds ?? startBounds(at.current, seen.current.cover);
    return b ? uncovered(b, seen.current.cover) : null;
  }, []);
  const ask = useCallback(() => {
    const b = box(), ms = seen.current.marks;
    setNone(!!ms?.length && !!b && !ms.some((m) => m.lon >= b[0] && m.lon <= b[2] && m.lat >= b[1] && m.lat <= b[3]));
  }, [box]);
  useEffect(ask, [ask, marks, cover.width, cover.height]);
  return { none, note: useCallback((v: MapView) => { at.current = v; ask(); }, [ask]),
           nearest: useCallback(() => { const b = box(), ms = seen.current.marks; return ms && b ? nearestStocked(ms, b, seen.current.cover.width) : null; }, [box]) };
}

/** a release with no lake file: its lakes have no survey, and the stockings still colour them */
const NO_FACTS: LakeFacts = { handles: "", asof: null, sections: 0, surveyed: 0, sheets: 0, stocked: 0, survey: () => null, chart: () => null, stockedDay: () => null };
