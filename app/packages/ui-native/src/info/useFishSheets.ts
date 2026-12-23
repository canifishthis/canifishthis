/**
 * (T1557, owner 2026-12-13: "same component and code") THE SHEETS A FACTS FISH ROW OPENS: the Regulations page of the water
 * Facts is showing, built by the SAME hooks the Rules tab's screen builds it with (`useRegsPage` over `useRegulations`, the
 * Salmon card, `closedWithSalmon`), with the salmon species' sheets joined (`withSalmonSheets`), so `page.sheet(key)` here is
 * the Rules tab's `page.sheet(key)`: one sheet, one body (`regs/SheetHost.tsx`). Asked only while `on` (the water has a
 * "Fish seen here" list); until it is read, no row opens.
 *
 * (T1784, owner 2026-12-22: yes) DFO's SALMON FILE COULD NOT BE READ, and no copy is saved (a saved one answers as ever): a DFO
 * closure to all fishing may hold today, so no fish answers "Keep" (core `dfoUnchecked`), and `unchecked` has the section say so.
 * It is asked again on `retry` and when the line comes back, as on the Rules tab.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { closeForFinfish, closedWithSalmon, dfoUnchecked, salmonWithPdf, withSalmonSheets, type RegsPage, type RegsTarget } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { useAnglerProfile, useDownstreamWater, useMapEntries, useNet, usePageSubject, useRegsStore, useRegsTarget, useRegsPage, useRegulations,
         useSalmonCard, regsDay } from "@app/ui";

export interface FishSheets {
  /** the page the rows open their sheets from; null: not read yet */
  readonly page: RegsPage | null;
  /** DFO's closures could not be checked for this page */
  readonly unchecked: boolean;
  readonly retry: () => void;
}

export function useFishSheets({ on, source, item, section, part, loader }: {
  on: boolean; source: WaterSource; item: ItemId | null; section: SectionId | null; part: number | null; loader: ReleaseLoader | null;
}): FishSheets {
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
  const tidal = regs?.status === "tidal";
  const salmonPage = useMemo(() => (subject && !tidal ? { subject, akey: inputs.value?.key?.akey ?? null } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the page's identity
    [subject, inputs.value?.key?.akey, tidal]);
  const [tries, setTries] = useState(0);
  const salmon = useSalmonCard(on ? loader : null, store.value ?? null, salmonPage, null, tries);
  const { offline } = useNet().mode, wasOffline = useRef(offline), failed = useRef(false);
  const expected = !!loader?.manifest?.files?.salmon && !tidal;
  // the page whose card last failed: while it is asked again the line and the looks stay, never blinking away and back
  const missed = useRef<typeof salmonPage>(null);
  if (salmon.state !== "loading") missed.current = salmon.value ? null : salmonPage;
  const again = salmon.state === "loading" && salmonPage !== null && missed.current === salmonPage;
  const unchecked = on && expected && !!regs && !!inputs.value && (again || (salmon.state !== "loading" && !salmon.value));
  failed.current = unchecked;
  useEffect(() => {
    if (wasOffline.current && !offline && failed.current) setTries((n) => n + 1);
    wasOffline.current = offline;
  }, [offline]);
  const shown = useMemo(() => (salmon.value && inputs.value ? salmonWithPdf(salmon.value, inputs.value.statics.pdfPages) : null),
    [salmon.value, inputs.value]);
  const page = useMemo(() => {
    if (!on || !regs || !inputs.value || (expected && salmon.state === "loading" && !again)) return null;
    const read = salmon.value ? closeForFinfish(regs, salmon.value.finfish, salmon.value.finfishYear) : unchecked ? dfoUnchecked(regs) : regs;
    const page = closedWithSalmon(read, shown, inputs.value.rules);
    return { ...page, sheet: withSalmonSheets(page.sheet, shown) };
  }, [on, regs, inputs.value, salmon.value, salmon.state, shown, expected, again, unchecked]);
  return { page, unchecked, retry: () => setTries((n) => n + 1) };
}
