/**
 * (T200) THE STOCKED LAKES ON THE FACTS MAP: the feed names waters, the release says where each is (`WaterSource.waterPlaces`), so the
 * marks always fit the tiles drawn. A lake the release does not hold has no mark. Read only once the Stocked segment is chosen.
 */
import { useMemo, useState } from "react";
import { dayNumber, stockedLakes, type LakeFacts, type StockedLake, type StockingFeed } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import { sourceKey } from "./conditionsColour";
import type { LakeFeedVM } from "./lakeColour";
import { useAsync } from "./async";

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

/** a release with no lake file: its lakes have no survey, and the stockings still colour them */
const NO_FACTS: LakeFacts = { handles: "", asof: null, sections: 0, surveyed: 0, sheets: 0, stocked: 0, survey: () => null, chart: () => null, stockedDay: () => null };
