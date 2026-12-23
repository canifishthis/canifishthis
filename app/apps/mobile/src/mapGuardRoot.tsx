/**
 * (T1386) THE MAPBOX USAGE GUARD, provided to every phone map. Asks the feeds worker at the app's start and each time the
 * app comes to the front (at most every 30 minutes: `createMapGuard`), keeps the answer on the phone, and hands `@app/map`
 * the view (`MapGuardContext`) that `Map.native.tsx`, the Layers sheet's satellite and the offline saves read. The web has no
 * address (`MAP_GUARD_URL` null): its MapLibre map is never held.
 * (T1603) A new install asks nothing, so sends no install id, until it has answered the first download's page (`firstStart`).
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { createMapGuard } from "@app/data";
import { openFirstRunStore, openInstallIdStore, openMapGuardStore } from "@app/data/spots";
import { MapGuardContext, type MapGuardState } from "@app/map";
import { installId, liveFetch, type FirstStart } from "@app/ui";
import { MAP_GUARD_URL } from "./config";

export function MapGuardRoot({ children, url = MAP_GUARD_URL, firstStart = null }: { children: ReactNode; url?: string | null; firstStart?: FirstStart | null }) {
  const guard = useMemo(() => createMapGuard({ url, fetch: liveFetch(fetch), id: installId(openInstallIdStore()).id, store: openMapGuardStore(),
    // an install from before the guard has used the app already (its first-run notice is accepted): at step 2 it keeps its map
    hadBefore: () => openFirstRunStore().read() !== null }), [url]);
  const [, bump] = useState(0);
  useEffect(() => guard.subscribe(() => bump((n) => n + 1)), [guard]);
  const [answered, setAnswered] = useState(() => firstStart?.answered() ?? true);
  useEffect(() => firstStart?.subscribe(() => setAnswered(firstStart.answered())), [firstStart]);
  useEffect(() => {
    if (!answered) return;
    void guard.start();
    let was = AppState.currentState;
    const sub = AppState.addEventListener("change", (st) => { if (st === "active" && was !== "active") void guard.start(); was = st; });
    return () => sub.remove();
  }, [guard, answered]);
  // not answered: no ask is out, so there is none to wait for (a release is open then only when the answer's file could not be read)
  const v = guard.view(), settled = guard.settled() || !answered;
  // the view is rebuilt on each read: the context changes only when what it says does
  const value = useMemo<MapGuardState>(() => ({ view: v, settled, drew: guard.drew }), [v.map, v.held, v.satellite, v.saves, settled, guard]);   // eslint-disable-line react-hooks/exhaustive-deps
  return <MapGuardContext.Provider value={value}>{children}</MapGuardContext.Provider>;
}
