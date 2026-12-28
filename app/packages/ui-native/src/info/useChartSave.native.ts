/** (T1911) A phone's depth charts by region. See `./useChartSave.d.ts`. */
import type { ChartPack, ChartSave, KeptCharts } from "@app/core";
import type { DepthChartSource } from "@app/data";
import { useDepthCharts } from "@app/ui";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { startChartSaver, savedCharts } from "./native/chartPacks";

const NONE: ReadonlyMap<string, ChartPack> = new Map();
const NO_SAVES: ReadonlyMap<string, ChartSave> = new Map();

export function useChartSave({ source, open, wifiOnly }: { source: DepthChartSource | null; open: boolean; wifiOnly: boolean | null }): KeptCharts | null {
  const saver = useMemo(() => (source ? startChartSaver(source) : null), [source]);
  const saves = useSyncExternalStore(savedCharts.subscribe, () => saver?.get() ?? NO_SAVES);
  const freed = useSyncExternalStore(savedCharts.subscribe, () => saver?.freed() ?? 0);
  useEffect(() => { saver?.setWifiOnly(wifiOnly); }, [saver, wifiOnly]);
  // `freed` moves when a newer file takes an older one's place: the list on screen is then the one the saver asked for
  const packs = useDepthCharts({ source, wanted: open, epoch: freed }).index?.packs ?? NONE;
  return useMemo(() => (saver ? { packs, saves, freed, act: (region, action) => { void saver.act(region, action, packs.get(region) ?? null); } } : null), [saver, packs, saves, freed]);
}
