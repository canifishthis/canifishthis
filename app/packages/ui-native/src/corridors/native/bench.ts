/**
 * (T1411 step 2) THE TEST BED'S CORRIDOR SEED: a corridor put in the one store with no download, so the corridor look (the
 * outline, the plain ground, the key rows) is checked on a phone before saving is built, and each state can be shown on
 * demand. Only in the test bed's build (`EXPO_PUBLIC_PAN_PROBE=1`: `../useCorridorSave.native.tsx` requires this file only
 * then): `adb shell am start -d 'canifishthis://testbed/corridor?state=kept&detail=standard'` keeps the water open on the
 * Map tab as a corridor (its outline from the tiles, as a save makes it), `state=downloading` draws it grey, `clear=1`
 * empties the store. A value it does not know is refused by name (reported), never a default. The plain ground shows as
 * on any phone: Satellite chosen and no connection. (T1411 PR 2) `packs=1` logs what the Maps SDK keeps, each region's bytes,
 * resources and the tiles its packs hold, for the per-tile size (`@app/core/corridor-save` `TILE_BYTES`).
 */
import { corridorOf, corridorPiece, corridorPacks as packsOf } from "@app/core/corridor-save";
import { CORRIDOR_STYLE, corridorPacks } from "@app/map/corridor-packs";
import { NativeModules } from "react-native";
import { reportFailure } from "@app/core";
import { corridorLines } from "@app/map/corridors";
import { CORRIDORS } from "./store";
import type { CorridorWater } from "../useCorridorSave";

const LINK = /^canifishthis:\/\/testbed\/corridor\?(.*)$/;

/** One test-bed link, acted on; false: not a corridor link. A failed read or an unknown value is reported (W46). */
export function seedLink(url: string, w: CorridorWater | null): boolean {
  const m = LINK.exec(url);
  if (!m) return false;
  const q = new URLSearchParams(m[1]);
  console.log(`[corridor] ${JSON.stringify({ link: m[1], water: w?.item ?? null })}`);
  if (q.get("clear") === "1") { CORRIDORS.set([]); return true; }
  if (q.get("packs") === "1") {
    corridorPacks().list().then((l) => {
      for (const { record: _r, ...p } of l) {
        const c = CORRIDORS.get().corridors.find((x) => x.id === p.id);
        const packs = c ? [...packsOf(c)] : [];
        const tiles = packs.reduce((n, k) => n + (k.startsWith("11/") ? 85 : 320), 0);
        console.log(`[corridor] ${JSON.stringify({ pack: p, packs: packs.length, tiles, perTile: tiles ? Math.round(p.bytes / tiles) : null,
                                                   box: c?.box ?? null })}`);
      }
    }).catch(reportFailure);
    return true;
  }
  if (!w) { reportFailure(new Error("corridor seed: no water is open on the Map tab")); return true; }
  if (q.get("probe") === "1") { probe(w).catch(reportFailure); return true; }
  const detail = q.get("detail") ?? "standard", state = q.get("state") ?? "kept";
  if (detail !== "standard" && detail !== "closeup") { reportFailure(new Error(`corridor seed: detail "${detail}" (standard | closeup)`)); return true; }
  if (state !== "kept" && state !== "downloading") { reportFailure(new Error(`corridor seed: state "${state}" (kept | downloading)`)); return true; }
  corridorLines(w.at, w.sections, w.box).then((lines) => {
    const got = corridorPiece(lines);
    if (!got) throw new Error(`corridor seed: ${w.item} has no line in the tiles`);
    CORRIDORS.put({ ...corridorOf(got, { id: w.item, item: w.item, name: w.name, kind: w.kind, part: "whole", detail }),
                    state, bytes: null, progress: null });
    // a point on the river (the middle of its longest line), for a scenario's camera
    const line = lines.reduce((a, b) => (b.length > a.length ? b : a), lines[0] ?? []);
    const on = line[Math.floor(line.length / 2)] ?? null;
    console.log(`[corridor] ${JSON.stringify({ kept: w.item, state, detail, rings: got.shape.length, box: got.box, on })}`);
  }).catch(reportFailure);
  return true;
}

/**
 * (T1411 PR 2) `probe=1`: which geometry the TileStore loads. Three regions of the open water at z11-12 (a box as two
 * points, its outline's first ring as one Polygon, the whole MultiPolygon), each listed once it settles (its resources
 * needed, had, bytes), then deleted. The module wraps any geometry but a point pair in a GeometryCollection.
 */
async function probe(w: CorridorWater): Promise<void> {
  const got = corridorPiece(await corridorLines(w.at, w.sections, w.box));
  if (!got) throw new Error(`corridor probe: ${w.item} has no line in the tiles`);
  const mod = NativeModules.RNMBXOfflineModule as {
    createPack(o: Record<string, unknown>): Promise<unknown>; getPacks(): Promise<Record<string, unknown>[]>;
    deletePack(n: string): Promise<void> };
  const [x0, y0, x1, y1] = got.box;
  const feature = (geometry: unknown) => ({ type: "Feature", properties: {}, geometry });
  const shapes: Record<string, unknown[]> = {
    box: [feature({ type: "Point", coordinates: [x0, y0] }), feature({ type: "Point", coordinates: [x1, y1] })],
    polygon: [feature({ type: "Polygon", coordinates: got.shape[0] })],
    multipolygon: [feature({ type: "MultiPolygon", coordinates: got.shape })],
  };
  for (const [k, features] of Object.entries(shapes)) {
    const name = `probe-${k}`;
    await mod.createPack({ name, styleURL: CORRIDOR_STYLE, minZoom: 11, maxZoom: 12, tilesets: [],
                           bounds: JSON.stringify({ type: "FeatureCollection", features }), metadata: JSON.stringify({ name }) })
      .catch((e: unknown) => console.log(`[corridor] ${JSON.stringify({ probe: k, createFailed: String(e) })}`));
  }
  await new Promise((r) => setTimeout(r, 25_000));
  for (const p of await mod.getPacks()) {
    const m = typeof p.metadata === "string" ? JSON.parse(p.metadata) as { name?: string } : p.metadata as { name?: string };
    if (!m?.name?.startsWith("probe-")) continue;
    console.log(`[corridor] ${JSON.stringify({ probe: m.name, state: p.state, required: p.requiredResourceCount,
                                               completed: p.completedResourceCount, bytes: p.completedResourceSize })}`);
    await mod.deletePack(m.name);
  }
}
