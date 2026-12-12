/**
 * (T1541) THE MAP'S GROUND ROUND THE DRAWN CORRIDORS (`corridorGround.ts`), read from the phone's own basemap archive
 * (local: offline too) while the Corridors layer draws its satellite, and kept per set of outlines for the app's life
 * (a corridor's outline never changes; a new or removed corridor is a new set). Null while it is read, when no satellite
 * is drawn, or when it failed (reported, W46: the map then draws the corridors without satellite, never the satellite
 * over the whole map).
 */
import { useEffect, useState } from "react";
import { now as clockNow } from "@app/core";
import type { CorridorDraw } from "@app/core/corridors";
import type { TileEndpoints } from "../endpoints";
import { atlasTrace } from "../trace-geometry";
/** The test bed's build (the pan probe's switch, `panProbe.ts`): it logs what each read took. */
const testbed = () => !!(globalThis as { __panProbe?: boolean }).__panProbe;
import { corridorGround, type CorridorGround } from "./corridorGround";

const kept = new Map<string, Promise<CorridorGround>>();
/** The most sets kept (a set is a few hundred KB of shapes): the oldest goes first. */
const KEEP = 4;

/** What a set of outlines is keyed by: the basemap read and each corridor's id and box. */
export function groundKey(basemap: string, draw: CorridorDraw | null | undefined): string | null {
  if (!draw?.plain || !draw.drawn.length) return null;
  return JSON.stringify([basemap, draw.drawn.map((c) => [c.id, c.box])]);
}

export function useCorridorGround(at: TileEndpoints, draw: CorridorDraw | null | undefined,
                                  report: (e: unknown) => void): CorridorGround | null {
  const key = groundKey(at.basemap, draw);
  const [got, setGot] = useState<{ key: string; ground: CorridorGround } | null>(null);
  useEffect(() => {
    if (!key || !draw || got?.key === key) return;
    if (!at.readRange) { report(new Error("corridor ground: no basemap reader on this phone (TileEndpoints.readRange)")); return; }
    let on = true;
    let p = kept.get(key);
    if (!p) {
      const t0 = clockNow();
      p = corridorGround(atlasTrace(at.basemap, at.readRange).src, draw.drawn).then((g) => {
        // the test bed's line: what was read, how much, how long (a phone's own measure of the cost)
        if (testbed()) console.log(`[corridor] ${JSON.stringify({ ground: { z: g.z, areas: g.areas.length, features: g.features.length, ms: clockNow() - t0 } })}`);
        return g;
      });
      kept.set(key, p);
      if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
    }
    // a failed read is reported and forgotten (the next change of the list reads again)
    p.then((ground) => {
      if (!on) return;
      setGot({ key, ground });
      // said once per set of corridors (this effect runs once per key): what is drawn with the paper alone
      const said = groundProblems(ground);
      if (said) report(new Error(said));
    }, (e) => { kept.delete(key); if (on) report(e); });
    return () => { on = false; };
  }, [key]);  // eslint-disable-line react-hooks/exhaustive-deps
  return key && got?.key === key ? got.ground : null;
}

/** The words for what of the ground could not be drawn (W46); null: all of it was. */
export function groundProblems(g: Pick<CorridorGround, "over" | "failed" | "firstFailure">): string | null {
  const parts = [...(g.over.length ? [`${g.over.length} corridor(s) over the ground's tile budget, drawn with the paper alone`] : []),
                 ...(g.failed ? [`${g.failed} basemap shape(s) not cut, left out (${g.firstFailure})`] : [])];
  return parts.length ? `corridor ground: ${parts.join("; ")}` : null;
}
