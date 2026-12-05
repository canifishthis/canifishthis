/** (T1411 step 2) A phone's satellite corridors, as the shell's maps read them. See `./useCorridors.d.ts`. */
import type { Basemap } from "@app/core";
import { corridorDraw, corridorScene, type CorridorScene } from "@app/core/corridors";
import type { Camera } from "@app/map";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CORRIDORS } from "./store";
import type { CorridorsVM } from "./useCorridors";

export const HAS_CORRIDORS = true;

/** What a scene shows, as a key: a camera move that changes none of it renders nothing. */
const sceneKey = (s: CorridorScene) => `${s.drawn.map((c) => `${c.id}:${c.state}`).join(",")}|${s.plain}|${s.key.map((r) => r.label).join("|")}`;

export function useCorridors({ chosen, imageryUp }: { chosen: Basemap; imageryUp: boolean }): CorridorsVM {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  const camera = useRef<Camera | null>(null);
  const [moved, setMoved] = useState(0);
  const sceneAt = useCallback((at: Camera | null) => corridorScene({
    corridors: snap.corridors, chosen, up: imageryUp,
    zoom: at?.zoom ?? 0, bounds: at?.bounds ?? null,
  }), [snap, chosen, imageryUp]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const scene = useMemo(() => sceneAt(camera.current), [sceneAt, moved]);
  const shown = useRef(scene);
  shown.current = scene;
  const noteCamera = useCallback((at: Camera) => {
    camera.current = at;
    if (sceneKey(sceneAt(at)) !== sceneKey(shown.current)) setMoved((n) => n + 1);
  }, [sceneAt]);
  const draw = useMemo(() => corridorDraw(scene, snap), [scene, snap]);
  return useMemo(() => ({ draw, heldHere: scene.plain, key: scene.key, noteCamera }), [draw, scene, noteCamera]);
}
