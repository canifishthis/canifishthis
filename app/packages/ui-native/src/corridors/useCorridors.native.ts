/** (T1411 step 2) A phone's satellite corridors, as the shell's maps read them. See `./useCorridors.d.ts`. */
import type { Basemap } from "@app/core";
import { corridorView, frontCamera, type CorridorCamera, type CorridorMap, type CorridorView } from "@app/core/corridors";
import type { Camera } from "@app/map";
import { useCallback, useEffect, useMemo, useReducer, useRef, useSyncExternalStore } from "react";
import { CORRIDORS } from "./native/store";
import type { CorridorsVM } from "./useCorridors";

export const HAS_CORRIDORS = true;

export function useCorridors({ chosen, imageryUp, front }: { chosen: Basemap; imageryUp: boolean; front: CorridorMap }): CorridorsVM {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  const cameras = useRef<Partial<Record<CorridorMap, CorridorCamera>>>({});
  const last = useRef<CorridorView | null>(null);
  const [moved, bump] = useReducer((n: number) => n + 1, 0);
  /** the view for these inputs, from the last one: the same object (and the same `draw`) while nothing it shows changed */
  const viewFor = useCallback((cams: Partial<Record<CorridorMap, CorridorCamera>>) => {
    const cam = frontCamera(cams, front);
    return corridorView(last.current, { corridors: snap.corridors, chosen, up: imageryUp, zoom: cam?.zoom ?? 0,
                                        bounds: cam?.bounds ?? null }, snap.plain);
  }, [snap, chosen, imageryUp, front]);
  // computed once per change (of the store, the ground, the connection, the map in front, or a camera that changed what
  // is shown): a camera's view is computed in `noteCamera` and taken here as it is
  const ready = useRef<{ fn: typeof viewFor; v: CorridorView } | null>(null);
  const view = useMemo(() => {
    const v = ready.current?.fn === viewFor ? ready.current.v : viewFor(cameras.current);
    ready.current = null;
    return (last.current = v);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewFor, moved]);
  // (T1378 review) the picker's camera is its session's: once it is no longer in front it is dropped, so the next picker
  // (another spot) does not draw the corridor scene for the last one's view until its own map comes to rest
  useEffect(() => {
    if (front === "pick" || !cameras.current.pick) return;
    const next = { ...cameras.current };
    delete next.pick;
    cameras.current = next;
  }, [front]);
  const noteCamera = useCallback((map: CorridorMap, at: Camera) => {
    cameras.current = { ...cameras.current, [map]: { zoom: at.zoom, bounds: at.bounds ?? null } };
    if (map !== front) return;
    const v = viewFor(cameras.current);
    if (v !== last.current) { ready.current = { fn: viewFor, v }; bump(); }
  }, [viewFor, front]);
  return useMemo(() => ({ draw: view.draw, heldHere: view.scene.plain, key: view.scene.key, noteCamera }), [view, noteCamera]);
}

/** How many satellite corridors this phone keeps (the Layers sheet's Corridors row). */
export function useCorridorsSaved(): number {
  return useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get).corridors.length;
}
