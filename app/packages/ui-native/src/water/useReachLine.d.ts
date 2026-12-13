/**
 * (T1545) AN UNNAMED REACH'S OWN LINE: read once from the map's tiles as the save window reads it (`growingRead`: round the
 * tap, a tenth of the box, then 0.4, then whole), for the phone's unnamed Map tab to draw lit and to frame. `.native.ts` is a
 * phone's; `.web.ts` reads none (the corridors are off the web, AGENTS 34a) and the web's unnamed Map tab is as it was.
 */
import type { TileEndpoints } from "@app/map";

export interface ReachLine {
  /** the read lines, [lon, lat] */
  readonly lines: readonly (readonly (readonly [number, number])[])[];
  /** the box that holds them */
  readonly frame: readonly [number, number, number, number];
}

/** `on` false (a named water, or nothing to read yet): null, nothing read. */
export declare function useReachLine(on: boolean, key: string, at: TileEndpoints, sections: readonly number[],
                                      box: readonly [number, number, number, number] | null): ReachLine | null;
