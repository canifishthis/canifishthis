/**
 * (T1411 step 2) THE SATELLITE CORRIDORS AS THE SHELL'S MAPS READ THEM. `.native.ts` is a phone's: the one store
 * (`./native/store.ts`) and core's `corridorView` for the ground chosen and the camera at rest of the map IN FRONT (each
 * map keeps its own camera: the browse map stays mounted under a water's page). `.web.ts` has none (owner 2026-12-05:
 * "remove corridors from web"), by file (AGENTS 34a), and its Layers sheet lists no Corridors row (`HAS_CORRIDORS`). The
 * file split is the only gate: the phones draw with Mapbox alone (owner 2026-12-05, "drop maplibre now").
 */
import type { CorridorDraw, CorridorMap, CorridorScene } from "@app/core/corridors";
import type { Camera } from "@app/map";

export interface CorridorsVM {
  /** what the maps draw (`MapProps.corridors`): the very same object while it draws the same; null: none */
  readonly draw: CorridorDraw | null;
  /** saved satellite is drawn on screen (`basemapInUse`'s `heldHere`) */
  readonly heldHere: boolean;
  /** the key's rows (`CORRIDOR_WORDS.key`) */
  readonly key: CorridorScene["key"];
  /** a map's camera at rest (its `onMoved`): the scene moves only when what it draws or says changes */
  noteCamera(map: CorridorMap, at: Camera): void;
}

/** Does this build have satellite corridors: a phone's does, the web's does not (`LayerFacts.corridors`). */
export declare const HAS_CORRIDORS: boolean;
/** `layer`: (T1501) the Layers sheet's Corridors is chosen, the only layer that draws them (`LayerEffective.corridors`);
 *  `front`: the map in front (a water's page over the browse map: "water"). */
export declare function useCorridors(i: { layer: boolean; front: CorridorMap }): CorridorsVM;
/** How many satellite corridors this phone keeps (the Layers sheet's Corridors row); the web: 0 (it lists no row). */
export declare function useCorridorsSaved(): number;
