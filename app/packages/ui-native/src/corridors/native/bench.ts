/**
 * (T1411 step 2) THE TEST BED'S CORRIDOR SEED: a corridor put in the one store with no download, so the corridor look (the
 * outline, the plain ground, the key rows) is checked on a phone before saving is built, and each state can be shown on
 * demand. Only in the test bed's build (`EXPO_PUBLIC_PAN_PROBE=1`: `../CorridorSave.native.tsx` requires this file only
 * then): `adb shell am start -d 'canifishthis://testbed/corridor?state=kept&detail=standard'` keeps the water open on the
 * Map tab as a corridor (its outline from the tiles, as a save makes it), `state=downloading` draws it grey, `clear=1`
 * empties the store. A value it does not know is refused by name (reported), never a default. The plain ground shows as
 * on any phone: Satellite chosen and no connection.
 */
import { corridorShape } from "@app/core/corridors";
import { reportFailure } from "@app/core";
import { corridorLines } from "@app/map/corridors";
import { CORRIDORS } from "./store";
import type { CorridorWater } from "../CorridorSave";

const LINK = /^canifishthis:\/\/testbed\/corridor\?(.*)$/;

/** One test-bed link, acted on; false: not a corridor link. A failed read or an unknown value is reported (W46). */
export function seedLink(url: string, w: CorridorWater | null): boolean {
  const m = LINK.exec(url);
  if (!m) return false;
  const q = new URLSearchParams(m[1]);
  console.log(`[corridor] ${JSON.stringify({ link: m[1], water: w?.item ?? null })}`);
  if (q.get("clear") === "1") { CORRIDORS.set([]); return true; }
  if (!w) { reportFailure(new Error("corridor seed: no water is open on the Map tab")); return true; }
  const detail = q.get("detail") ?? "standard", state = q.get("state") ?? "kept";
  if (detail !== "standard" && detail !== "closeup") { reportFailure(new Error(`corridor seed: detail "${detail}" (standard | closeup)`)); return true; }
  if (state !== "kept" && state !== "downloading") { reportFailure(new Error(`corridor seed: state "${state}" (kept | downloading)`)); return true; }
  corridorLines(w.at, w.sections, w.box).then((lines) => {
    const got = corridorShape(lines);
    if (!got) throw new Error(`corridor seed: ${w.item} has no line in the tiles`);
    CORRIDORS.put({ id: w.item, item: w.item, name: w.name, detail, state, bytes: null, ...got });
    // a point on the river (the middle of its longest line), for a scenario's camera
    const line = lines.reduce((a, b) => (b.length > a.length ? b : a), lines[0] ?? []);
    const on = line[Math.floor(line.length / 2)] ?? null;
    console.log(`[corridor] ${JSON.stringify({ kept: w.item, state, detail, rings: got.shape.length, box: got.box, on })}`);
  }).catch(reportFailure);
  return true;
}
