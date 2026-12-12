/**
 * (T1540 proposal, branch proposal/0121-t1540: never merged; owner 2026-12-11 "Should be able to select different creeks in
 * the fov here... Idk how tho") SAVE ANY WATER IN VIEW FROM THE LAYERS SHEET: which option the test bed's switches chose
 * (`t1540a` / `t1540b` / `t1540c`; none: today), the waters on screen of the map the sheet opened over read to names
 * (nearest the middle first, the open water first), and what a pick does: the open water's save window opens at once,
 * another water's Map tab opens with its window up (`SATELLITE_ASK`). B's wait for a tap and C's list sheet are held here.
 */
import { reportFailure } from "@app/core";
import { watersInView, type InViewWater } from "@app/core/corridor-save";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import type { WaterOpener } from "@app/ui";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTestbedFlag } from "../testbedFlag";
import type { Palette } from "../theme";
import { IN_VIEW, PICK_SAVE } from "./inView";
import { SaveInViewOnMap, type InViewSheet, type SaveInViewOption } from "./SaveInView";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";

/** How many sections on screen are read to waters (nearest the middle first): enough for every water a phone screen holds. */
const READ_MAX = 150;

export function useSaveInView({ source, opener, map, sheetOpen, closeSheet, palette, bottom }: {
  source: Pick<WaterSource, "waterFor">; opener: Pick<WaterOpener, "item">;
  /** which map the Layers sheet opened over */
  map: "browse" | "water"; sheetOpen: boolean; closeSheet: () => void; palette: Palette; bottom: number;
}): { sheet: InViewSheet | undefined; overlay: ReactNode } {
  const a = useTestbedFlag("t1540a", false), b = useTestbedFlag("t1540b", false), c = useTestbedFlag("t1540c", false);
  const option: SaveInViewOption | null = a ? "a" : b ? "b" : c ? "c" : null;
  const sids = useSyncExternalStore(IN_VIEW.subscribe, () => IN_VIEW.get(map));
  const home = useSyncExternalStore(SATELLITE_HOME.subscribe, SATELLITE_HOME.get);
  const openItem = map === "water" ? home?.item ?? null : null;
  const [waters, setWaters] = useState<readonly InViewWater[] | null>(null);
  const [list, setList] = useState(false);
  const [pick, setPick] = useState<"off" | "on" | "noName">("off");
  const reading = option !== null && (sheetOpen || list);
  useEffect(() => {
    if (!reading) return;
    let live = true;
    Promise.all(sids.slice(0, READ_MAX).map((s) => source.waterFor(s as SectionId)))
      .then((found) => { if (live) setWaters(watersInView(found, openItem)); },
            (e) => { reportFailure(e); if (live) setWaters([]); });
    return () => { live = false; };
  }, [reading, sids, openItem, source]);

  const save = useCallback((item: string) => {
    closeSheet(); setList(false); setPick("off");
    const h = SATELLITE_HOME.get();
    if (h && h.item === item) { h.window(); return; }
    SATELLITE_ASK.set(item);
    void opener.item(item as ItemId, "map", null, false).catch(reportFailure);
  }, [closeSheet, opener]);
  // B: while the map waits, its tap is handed here: a named water's window opens; an unnamed stream says so
  useEffect(() => {
    if (pick === "off") { PICK_SAVE.set(null); return; }
    PICK_SAVE.set((sid) => {
      source.waterFor(sid as SectionId).then((w) => { if (w) save(w.item); else setPick("noName"); }, reportFailure);
    });
    return () => PICK_SAVE.set(null);
  }, [pick, save, source]);

  const sheet = useMemo<InViewSheet | undefined>(() => option === null ? undefined : {
    option, waters, openItem, onSave: save,
    onPick: () => { closeSheet(); setPick("on"); },
    onList: () => { closeSheet(); setList(true); },
  }, [option, waters, openItem, save, closeSheet]);
  const overlay = option === null ? null : (
    <SaveInViewOnMap palette={palette} inView={sheet} pick={pick} onCancelPick={() => setPick("off")}
                       list={list} onCloseList={() => setList(false)} bottom={bottom} />
  );
  return { sheet, overlay };
}
