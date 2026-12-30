/**
 * (T2125, ui-water-5v2) THE LAKES WITH A SCANNED DEPTH CHART ON THE FACTS MAP: the charts' index names lakes, the release says where each is and if the map
 * has its depth lines. Read only while the Depth segment is chosen; a lake the release does not hold has no mark.
 */
import { useMemo } from "react";
import type { DepthChartIndex } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import { useAsync } from "./async";
import { sourceKey } from "./conditionsColour";
import type { LakeFeedVM } from "./lakeColour";

/** one lake's mark (`MapProps.charts`) */
export interface ChartMark { readonly lon: number; readonly lat: number; readonly sid: SectionId; readonly lines: boolean; readonly name?: string }

export function useChartMap(i: { source: WaterSource; index: DepthChartIndex | null; paired: boolean; on: boolean; lakes: LakeFeedVM | null }): readonly ChartMark[] | null {
  const items = useMemo(() => (i.index ? [...i.index.lakes.keys()].sort() : []), [i.index]);
  const wanted = i.on && i.paired && items.length > 0;
  const places = useAsync(() => i.source.waterPlaces(items), `chartplaces:${sourceKey(i.source)}:${items.join(" ")}`, wanted, "chartplaces");
  const at = wanted && places.state === "ready" ? places.value : null, facts = i.lakes?.facts ?? null;
  return useMemo(() => at && facts && [...at.values()].flatMap((p): ChartMark[] => (p.at
    ? [{ ...p.at, lines: p.sections.some((s) => facts.survey(Number(s)) === "digitised"), ...(p.name ? { name: p.name } : {}) }] : [])), [at, facts]);
}
