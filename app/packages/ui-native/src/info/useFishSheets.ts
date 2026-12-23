/**
 * (T1557, owner 2026-12-13: "same component and code") THE SHEETS A FACTS FISH ROW OPENS: the Regulations page of the water
 * Facts is showing, built by the SAME hooks the Rules tab's screen builds it with (`useRegsPage` over `useRegulations`, the
 * Salmon card, `closedWithSalmon`), with the salmon species' sheets joined (`withSalmonSheets`), so `page.sheet(key)` here is
 * the Rules tab's `page.sheet(key)`: one sheet, one body (`regs/SheetHost.tsx`). Asked only while `on` (the water has a
 * "Fish seen here" list); until it is read, no row opens.
 */
import { useMemo } from "react";
import { closeForFinfish, closedWithSalmon, salmonWithPdf, withSalmonSheets, type RegsPage, type RegsTarget } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { useAnglerProfile, useDownstreamWater, useMapEntries, usePageSubject, useRegsStore, useRegsTarget, useRegsPage, useRegulations,
         useFinfishClosure, useSalmonCard, regsDay } from "@app/ui";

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
  const subject = usePageSubject(inputs.value ?? null);
  const noSalmon = regs?.status === "tidal" || regs?.status === "outside";   // (T1671) as the Rules page (`WaterScreen`)
  const salmonPage = useMemo(() => (subject && !noSalmon ? { subject, akey: inputs.value?.key?.akey ?? null } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the page's identity
    [subject, inputs.value?.key?.akey, noSalmon]);
  const salmon = useSalmonCard(on ? loader : null, store.value ?? null, salmonPage, null);
  const expected = !!loader?.manifest?.files?.salmon && !noSalmon;
  // (T1747) the closure on its own: a card that failed on its gear file does not lose it
  const closure = useFinfishClosure(on && expected ? loader : null, store.value ?? null, salmonPage, null);
  const shown = useMemo(() => (salmon.value && inputs.value ? salmonWithPdf(salmon.value, inputs.value.statics.pdfPages) : null),
    [salmon.value, inputs.value]);
  return useMemo(() => {
    if (!on || !regs || !inputs.value || (expected && salmon.state === "loading")) return null;
    const page = closedWithSalmon(closeForFinfish(regs, closure.words ?? salmon.value?.finfish ?? []), shown, inputs.value.rules);
    return { ...page, sheet: withSalmonSheets(page.sheet, shown) };
  }, [on, regs, inputs.value, salmon.value, salmon.state, closure.words, shown, expected]);
}
