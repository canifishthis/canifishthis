/**
 * (T238) THE OFFLINE MAPS PAGE, headless (owner 2026-10-29: the regulations are never per region): the page's view model
 * (`@app/core` `offlineVM`) over the release's sizes — the regulations for all of B.C., the province-wide map, the
 * regions as parts of it — and, on the web, how much of the regulations the release cache holds (asked when the page
 * opens); on a phone the update service's release download (progress; Resume = allow mobile data, asked first) and T231's
 * mobile-data setting, (T2120) the three choices Settings has, the one stored value. No action can drop the regulations.
 * (T1154, T1411) And the satellite kept by area: a phone's saved corridors (ui-native `useCorridorOffline`), each with
 * its one action (Stop, Remove); the web keeps none.
 */
import { useEffect, useMemo, useState } from "react";
import { reportFailure, offlineVM, type ChartAction, type ImageryAction, type KeptCharts, type KeptImagery, type MobileDataSetting, type OfflineVM, type PhoneStorage } from "@app/core";
import { offlineSizes, regsKept, type ReleaseLoader } from "@app/data/release";
import type { UpdateSnapshot } from "@app/data";
import { readPhoneStorage } from "@app/data/release/storage";

export interface OfflineControls {
  readonly vm: OfflineVM;
  /** phone: fetch a release held for Wi-Fi now, over mobile data (the page asks first): what the bell's "Download now" does */
  resume(): void;
  /** phone: the mobile-data setting as Settings shows it (T298, T2120); null: none here (the web, no update service) */
  readonly mobileData: { readonly value: MobileDataSetting; set(s: MobileDataSetting): void } | null;
  /** (T1411) an area of satellite's one action (its row's `act`) */
  imagery(id: string, action: ImageryAction): void;
  /** (T1911) a region's depth charts' one action */
  charts(region: string, action: ChartAction): void;
}

export function useOfflineMaps(o: {
  loader: ReleaseLoader | null;
  /** the page is open: the cache is asked then (web) */
  open: boolean;
  /** (T1154, T1411) the satellite kept by area (a phone's corridors); null: none kept here (the web) */
  imagery: KeptImagery | null;
  /** (T1911) a phone's depth charts by region; null / absent: none here (the web) */
  charts?: KeptCharts | null;
  platform: "phone" | "web";
  /** phone: the update service's state and its mobile-data setting (null: no service) */
  updates?: UpdateSnapshot | null;
  allowMetered?: ((on: boolean) => void) | null;
  setMobileData?: ((s: MobileDataSetting) => void) | null;
}): OfflineControls | null {
  const { loader, platform } = o;
  const web = platform === "web";
  const [held, setHeld] = useState<number | null>(null);
  useEffect(() => {
    if (!loader || !web || !o.open) return;
    let live = true;
    void regsKept(loader).then((n) => { if (live) setHeld(n); }, reportFailure);   // (T368) the size unsaid, reported
    return () => { live = false; };
  }, [loader, web, o.open]);
  // (T1582) a phone reads its folders when the page is open, and again when an area is added, kept or
  // removed, and (T1696) when the pictures of a removed one are gone: they stay on the phone until freeing ends
  const [stored, setStored] = useState<PhoneStorage | "failed" | null>(null);
  const areas = useMemo(() => (o.imagery?.regions ?? []).map((r) => `${r.id}:${r.state}`).join(","), [o.imagery?.regions]);
  const freed = o.imagery?.freed ?? 0;
  const charts = useMemo(() => [...o.charts?.saves ?? []].map(([r, s]) => `${r}:${s.state}`).join(","), [o.charts?.saves]);
  const cleared = o.charts?.freed ?? 0;
  useEffect(() => {
    if (web || !o.open || !readPhoneStorage) return;
    const read = readPhoneStorage;
    const t = setTimeout(() => {                      // after the page has drawn: the walk is a few hundred files
      try { setStored(read()); } catch (e) { reportFailure(e); setStored("failed"); }
    }, 0);
    return () => clearTimeout(t);
  }, [web, o.open, areas, freed, charts, cleared]);
  if (!loader) return null;
  const sizes = offlineSizes(loader.manifest);
  const regions = Object.keys(loader.manifest.files).filter((f) => /^regs-(?!sid$)/.test(f)).map((f) => f.slice(5)).sort();
  const u = o.updates ?? null;
  const vm = offlineVM({
    platform, regions, regs: { bytes: sizes.regs, held: web ? held : null }, map: sizes.map, book: sizes.book,
    imagery: o.imagery?.regions ?? null, imageryHeld: o.imagery?.held ?? null, charts: o.charts ?? null,
    ...(web || !readPhoneStorage ? {} : { storage: stored }),
    ...(web ? {} : {
      update: u?.release ? { phase: u.release.phase, bytes: u.release.progress?.bytes ?? 0, of: u.release.progress?.of ?? 0 } : null,
    }),
  });
  return {
    vm,
    resume: () => { o.allowMetered?.(true); },
    mobileData: !web && u && o.setMobileData ? { value: u.mobileData, set: o.setMobileData } : null,
    imagery: (id, action) => { o.imagery?.act(id, action); },
    charts: (region, action) => { o.charts?.act(region, action); },
  };
}
