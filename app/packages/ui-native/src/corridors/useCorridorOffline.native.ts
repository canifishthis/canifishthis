/** (T1411 step 2, PR 2) A phone's saved corridors on More > Offline maps. See `./useCorridorOffline.d.ts`. */
import { reportFailure, type KeptImagery } from "@app/core";
import { corridorHeldBytes, corridorRegions } from "@app/core/corridor-save";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { CORRIDORS, FREED, saver } from "./native/store";

export function useCorridorOffline({ wifiOnly }: { wifiOnly: boolean | null }): KeptImagery | null {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  const freed = useSyncExternalStore(FREED.subscribe, FREED.get);
  // the rule first, then the list: a download the app was closed in waits for Wi-Fi when it should
  useEffect(() => {
    try { saver().setWifiOnly(wifiOnly); } catch (e) { reportFailure(e); }
  }, [wifiOnly]);
  useEffect(() => {
    try { void saver().start(); } catch (e) { reportFailure(e); }
  }, []);
  return useMemo(() => ({
    regions: corridorRegions(snap.corridors),
    held: corridorHeldBytes(snap.corridors), freed,
    act: (id, action) => {
      try { void (action === "stop" ? saver().stop(id) : saver().remove(id)); } catch (e) { reportFailure(e); }
    },
  }), [snap.corridors, freed]);
}
