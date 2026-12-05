/**
 * (T1411 step 2) THE TEST BED'S CORRIDOR SEED: a corridor put in the one store with no download, so the corridor look (the
 * outline, the plain ground, the key rows) is checked on a phone before saving is built, and each state can be shown on
 * demand. Only on the test bed's build (`onTestbed`, never a shipped one): `adb shell am start -d
 * 'canifishthis://testbed/corridor?state=kept&detail=standard'` keeps the water open on the Map tab as a corridor (its
 * outline from the tiles, as a save makes it), `state=downloading` draws it grey, `clear=1` empties the store. The plain
 * ground shows as on any phone: Satellite chosen and no connection.
 */
import { corridorShape, type CorridorDetail, type Corridor } from "@app/core/corridors";
import { reportFailure } from "@app/core";
import { corridorLines } from "@app/map/corridors";
import type { TileEndpoints } from "@app/map";
import { CORRIDORS } from "./store";

/** The water open on the Map tab: what a corridor of it is made from. */
export interface BenchWater {
  readonly item: string;
  readonly name: string;
  readonly sections: readonly number[];
  readonly box: readonly [number, number, number, number];
  readonly at: TileEndpoints;
}

const LINK = /^canifishthis:\/\/testbed\/corridor\?(.*)$/;

/** One test-bed link, acted on; false: not a corridor link. A failed read is reported (W46), never kept short. */
export function benchLink(url: string, w: BenchWater | null): boolean {
  const m = LINK.exec(url);
  if (!m) return false;
  const q = new URLSearchParams(m[1]);
  console.log(`[corridor] ${JSON.stringify({ link: m[1], water: w?.item ?? null })}`);
  if (q.get("clear") === "1") { CORRIDORS.set([]); return true; }
  if (!w) { reportFailure(new Error("corridor bench: no water is open on the Map tab")); return true; }
  const detail: CorridorDetail = q.get("detail") === "closeup" ? "closeup" : "standard";
  const state: Corridor["state"] = q.get("state") === "downloading" ? "downloading" : "kept";
  corridorLines(w.at, w.sections, w.box).then((lines) => {
    const got = corridorShape(lines);
    if (!got) throw new Error(`corridor bench: ${w.item} has no line in the tiles`);
    CORRIDORS.put({ id: w.item, item: w.item, name: w.name, detail, state, bytes: null, ...got });
    // a point on the river (the middle of its longest line), for a scenario's camera
    const line = lines.reduce((a, b) => (b.length > a.length ? b : a), lines[0] ?? []);
    const on = line[Math.floor(line.length / 2)] ?? null;
    console.log(`[corridor] ${JSON.stringify({ kept: w.item, state, detail, rings: got.shape.length, box: got.box, on })}`);
  }).catch(reportFailure);
  return true;
}
