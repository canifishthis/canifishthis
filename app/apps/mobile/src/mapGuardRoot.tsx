/**
 * (T1386) THE MAPBOX USAGE GUARD, provided to every phone map. Asks the feeds worker at the app's start and each time the
 * app comes to the front (at most every 30 minutes: `createMapGuard`), keeps the answer on the phone, and hands `@app/map`
 * the view (`MapGuardContext`) that `Map.native.tsx`, the Layers sheet's satellite and the offline saves read. The web has no
 * address (`MAP_GUARD_URL` null): its MapLibre map is never held.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { createMapGuard } from "@app/data";
import { openInstallIdStore, openMapGuardStore } from "@app/data/spots";
import { MapGuardContext, type MapGuardState } from "@app/map";
import { installId, liveFetch } from "@app/ui";
import { MAP_GUARD_URL } from "./config";

export function MapGuardRoot({ children, url = MAP_GUARD_URL }: { children: ReactNode; url?: string | null }) {
  const guard = useMemo(() => createMapGuard({ url, fetch: liveFetch(fetch), id: installId(openInstallIdStore()).id, store: openMapGuardStore() }), [url]);
  const [, bump] = useState(0);
  useEffect(() => guard.subscribe(() => bump((n) => n + 1)), [guard]);
  useEffect(() => {
    void guard.start();
    let was = AppState.currentState;
    const sub = AppState.addEventListener("change", (st) => { if (st === "active" && was !== "active") void guard.start(); was = st; });
    return () => sub.remove();
  }, [guard]);
  const view = guard.view(), settled = guard.settled();
  const value = useMemo<MapGuardState>(() => ({ view, settled }), [view, settled]);
  return <MapGuardContext.Provider value={value}>{children}</MapGuardContext.Provider>;
}
