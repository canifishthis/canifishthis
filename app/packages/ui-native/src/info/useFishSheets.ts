/**
 * WHAT A FACTS FISH ROW OPENS: what the fish looks like, and no rule. (T1784, owner 2026-12-22: "facts tab shouldnt need dfo closures???
 * this is really silly it shouldnt need rules... just does facts???"; it opened the Rules tab's whole species sheet since T1557, so it
 * said "Keep" where DFO closes a river, and needed DFO's file.) The pictures and words are the Rules tab's own: the Regulations page of
 * the water Facts is showing, read by the same hooks, with core `factsPage` over it. The salmon file is not read here. Asked only
 * while `on` (the water has a "Fish seen here" list); until the page is read, no row opens.
 */
import { useMemo } from "react";
import { factsPage, type RegsPage, type RegsTarget } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { useAnglerProfile, useDownstreamWater, useMapEntries, useRegsStore, useRegsTarget, useRegsPage, useRegulations, regsDay } from "@app/ui";

export function useFishSheets({ on, source, item, section, part, loader }: {
  on: boolean; source: WaterSource; item: ItemId | null; section: SectionId | null; part: number | null; loader: ReleaseLoader | null;
}): RegsPage | null {
  const store = useRegsStore(on ? loader : null);
  const found = useRegsTarget(store.value ?? null, item, part === null ? section : null);
  const target: RegsTarget | null = useMemo(
    () => (part !== null && item !== null ? { kind: "part", item, partIx: part } : found.value ?? null), [part, item, found.value]);
  const inputs = useRegulations(store.value ?? null, target, null);
  const [who] = useAnglerProfile();
  const d = regsDay(null);
  const down = useDownstreamWater(source, item, section);
  const mapRead = useMapEntries(on ? loader : null, store.value ?? null, item);
  const entries = mapRead.entries;
  const regs = useRegsPage(inputs.value ?? null, who, d.today, down.value?.name ?? null, entries?.names ?? null, entries?.places ?? null);
  return useMemo(() => (on && regs ? factsPage(regs) : null), [on, regs]);
}
