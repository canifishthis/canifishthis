/**
 * (T1411 step 2) THE SATELLITE CORRIDORS AS THE SHELL'S MAPS READ THEM. `.native.ts` is a phone's: the one store
 * (`./store.ts`) and core's `corridorScene` for the ground chosen and the camera at rest (what is outlined, whether the
 * plain ground is drawn, the key rows). `.web.ts` has none (owner 2026-12-05: "remove corridors from web"), by file
 * (AGENTS 34a), and its Layers sheet lists no Corridors row (`HAS_CORRIDORS`). The file split is the only gate: the phones
 * draw with Mapbox alone (owner 2026-12-05, "drop maplibre now"), the web with MapLibre.
 */
import type { Basemap } from "@app/core";
import type { CorridorDraw, CorridorScene } from "@app/core/corridors";
import type { Camera } from "@app/map";

export interface CorridorsVM {
  /** what the map draws (`MapProps.corridors`); null: none */
  readonly draw: CorridorDraw | null;
  /** saved satellite is drawn on screen (`basemapInUse`'s `heldHere`) */
  readonly heldHere: boolean;
  /** the key's rows (`CORRIDOR_WORDS.key`) */
  readonly key: CorridorScene["key"];
  /** the camera at rest (a map's `onMoved`): the scene moves only when what it draws or says changes */
  noteCamera(at: Camera): void;
}

/** Does this build have satellite corridors: a phone's does, the web's does not (`LayerFacts.corridors`). */
export declare const HAS_CORRIDORS: boolean;
export declare function useCorridors(i: { chosen: Basemap; imageryUp: boolean }): CorridorsVM;
