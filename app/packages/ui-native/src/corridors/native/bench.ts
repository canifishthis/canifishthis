/**
 * (T1411 step 2) THE TEST BED'S CORRIDOR SEED: a corridor put in the one store with no download, so the corridor look (the
 * outline, the plain ground, the key rows) is checked on a phone before saving is built, and each state can be shown on
 * demand. Only in the test bed's build (`EXPO_PUBLIC_PAN_PROBE=1`: `../useCorridorSave.native.tsx` requires this file only
 * then): `adb shell am start -d 'canifishthis://testbed/corridor?state=kept&detail=standard'` keeps the water open on the
 * Map tab as a corridor (its outline from the tiles, as a save makes it), `state=downloading` draws it grey, `clear=1`
 * empties the store, `done=0.45` seeds a download that far along. A value it does not know is refused by name
 * (reported), never a default. The plain ground shows as on any phone: Satellite chosen and no connection. (T1411 PR 2)
 * `packs=1` logs what the Maps SDK keeps, each region's bytes, resources and the packs the app counts for it with their
 * estimated bytes (`@app/core/corridor-save` `packBytes`).
 */
import { corridorCover, corridorOf, corridorPiece, corridorPacks as packsOf, packBytes } from "@app/core/corridor-save";
import { CORRIDOR_STYLE, corridorPacks } from "@app/map/corridor-packs";
import { NativeModules } from "react-native";
import { reportFailure } from "@app/core";
import { corridorLines } from "@app/map/corridors";
import { CORRIDORS } from "./store";
import type { CorridorWater } from "../useCorridorSave";
import { LOOK_PROBE } from "./lookProbe";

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
        const estimate = packs.reduce((n, k) => n + packBytes(k), 0);
        console.log(`[corridor] ${JSON.stringify({ pack: p, packs: packs.length, estimate,
                                                   box: c?.box ?? null })}`);
      }
    }).catch(reportFailure);
    return true;
  }
  // (T1505 round 3b) a box anywhere (`b=x0,y0,x1,y1`, named `n`): z10 up to 15, 16, 18 and 127, each measured and deleted
  if (q.get("probe") === "box") {
    const b = (q.get("b") ?? "").split(",").map(Number);
    if (b.length !== 4 || b.some((v) => !Number.isFinite(v))) { reportFailure(new Error("corridor probe: b=x0,y0,x1,y1")); return true; }
    const [x0, y0, x1, y1] = b as [number, number, number, number];
    const ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
    probeRanges(q.get("n") ?? "box", { type: "MultiPolygon", coordinates: [[ring]] }, BOX_RANGES, false).catch(reportFailure);
    return true;
  }
  if (!w) { reportFailure(new Error("corridor seed: no water is open on the Map tab")); return true; }
  if (q.get("probe") === "1") { probe(w).catch(reportFailure); return true; }
  if (q.get("probe") === "zooms") { probeZooms(w).catch(reportFailure); return true; }
  // (T1505, 0.12.1) past Close-up: does a region reaching z16 or more hold anything a z15 one does not?
  if (q.get("probe") === "sharp") { probeZooms(w, SHARP_RANGES).catch(reportFailure); return true; }
  // (T1505 round 3) from z10 up to 15, 18, 255 (the module's Byte: -1) and 127 (Byte's largest); the last region is KEPT,
  // for the offline look (`probe=look`); `probe=drop` deletes it
  if (q.get("probe") === "r3") { probeZooms(w, R3_RANGES, true).catch(reportFailure); return true; }
  if (q.get("probe") === "drop") { void dropProbes(); return true; }
  if (q.get("probe") === "look") {
    const n = (k: string) => (q.get(k) === null ? null : Number(q.get(k)));
    Object.assign(LOOK_PROBE, { km: n("km"), zoom: n("z"), sharpMax: n("max") });
    console.log(`[corridor] ${JSON.stringify({ look: LOOK_PROBE })}`);
    return true;
  }
  const detail = q.get("detail") ?? "standard", state = q.get("state") ?? "kept";
  if (detail !== "standard" && detail !== "closeup") { reportFailure(new Error(`corridor seed: detail "${detail}" (standard | closeup)`)); return true; }
  if (state !== "kept" && state !== "downloading") { reportFailure(new Error(`corridor seed: state "${state}" (kept | downloading)`)); return true; }
  // `done=0.45`: a download that far along (its bytes the share of its size), for the Offline maps row's bar
  const done = q.get("done") === null ? null : Number(q.get("done"));
  if (done !== null && !(done >= 0 && done <= 1)) { reportFailure(new Error(`corridor seed: done "${q.get("done")}" (0-1)`)); return true; }
  corridorLines(w.at, w.sections, w.box).then((lines) => {
    const got = corridorPiece(lines);
    if (!got) throw new Error(`corridor seed: ${w.item} has no line in the tiles`);
    const c = corridorOf(got, { id: w.item, item: w.item, name: w.name, kind: w.kind, part: "whole", detail });
    CORRIDORS.put({ ...c, state, bytes: done === null || c.of === null ? null : Math.round(c.of * done), progress: done });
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
  const ours = (p: Record<string, unknown>) => {
    const m = typeof p.metadata === "string" ? JSON.parse(p.metadata) as { name?: string } : p.metadata as { name?: string };
    return m?.name?.startsWith("probe-") ? m.name : null;
  };
  for (const p of await mod.getPacks()) { const n = ours(p); if (n) await mod.deletePack(n); }   // an earlier probe's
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
      .catch((e: unknown) => { reportFailure(e); console.log(`[corridor] ${JSON.stringify({ probe: k, createFailed: String(e) })}`); });
  }
  await new Promise((r) => setTimeout(r, 25_000));
  for (const p of await mod.getPacks()) {
    const n = ours(p);
    if (!n) continue;
    console.log(`[corridor] ${JSON.stringify({ probe: n, state: p.state, required: p.requiredResourceCount,
                                               completed: p.completedResourceCount, bytes: p.completedResourceSize })}`);
    await mod.deletePack(n);
  }
  console.log(`[corridor] ${JSON.stringify({ probeDone: true })}`);
}

/**
 * (T1411 PR 2) `probe=zooms`: what the TileStore fetches for each zoom alone. A region of the open water's outline for each
 * of z11-16 in turn, made, settled, listed (its resources and bytes), deleted; beside it the tiles the outline touches at
 * z8-16, to see which zoom the engine's packs are cut at.
 */
const ZOOM_RANGES: readonly (readonly [number, number])[] = [11, 12, 13, 14, 15, 16].map((z) => [z, z] as const);
/** (T1505) z15 alone against z15-16, z16 alone, z16-18 and z17 alone: a sharper level exists only if one holds more */
const SHARP_RANGES: readonly (readonly [number, number])[] = [[15, 15], [15, 16], [16, 16], [16, 18], [17, 17]];

const R3_RANGES: readonly (readonly [number, number])[] = [[10, 15], [10, 18], [10, 255], [10, 127]];

const PROBE_MOD = () => NativeModules.RNMBXOfflineModule as {
  getPacks(): Promise<Record<string, unknown>[]>; deletePack(n: string): Promise<void> };
async function dropProbes(): Promise<void> {
  const mod = PROBE_MOD();
  for (const p of await mod.getPacks()) {
    const n = (typeof p.metadata === "string" ? JSON.parse(p.metadata) as { name?: string } : p.metadata as { name?: string })?.name;
    if (n?.startsWith("probe-")) await mod.deletePack(n);
  }
  console.log(`[corridor] ${JSON.stringify({ dropped: true })}`);
}

const BOX_RANGES: readonly (readonly [number, number])[] = [[10, 15], [10, 16], [10, 18], [10, 127]];

async function probeZooms(w: CorridorWater, ranges = ZOOM_RANGES, keepLast = false): Promise<void> {
  const got = corridorPiece(await corridorLines(w.at, w.sections, w.box));
  if (!got) throw new Error(`corridor probe: ${w.item} has no line in the tiles`);
  const cover: Record<number, number> = {};
  for (let z = 8; z <= 16; z++) cover[z] = corridorCover(got, z);
  console.log(`[corridor] ${JSON.stringify({ probeCover: cover })}`);
  await probeRanges(w.item, { type: "MultiPolygon", coordinates: got.shape }, ranges, keepLast);
}

/** each range in turn: a region of `geometry`, made, settled, listed (packs, bytes), deleted (the last kept if asked) */
async function probeRanges(tag: string, geometry: unknown, ranges: readonly (readonly [number, number])[], keepLast: boolean): Promise<void> {
  const mod = NativeModules.RNMBXOfflineModule as {
    createPack(o: Record<string, unknown>): Promise<unknown>; getPacks(): Promise<Record<string, unknown>[]>;
    deletePack(n: string): Promise<void> };
  const bounds = JSON.stringify({ type: "FeatureCollection",
    features: [{ type: "Feature", properties: {}, geometry }] });
  const nameOf = (p: Record<string, unknown>) =>
    (typeof p.metadata === "string" ? JSON.parse(p.metadata) as { name?: string } : p.metadata as { name?: string })?.name;
  for (const p of await mod.getPacks()) { const n = nameOf(p); if (n?.startsWith("probe-")) await mod.deletePack(n); }
  for (const [z, zMax] of ranges) {
    const name = `probe-z${z}-${zMax}`;
    await mod.createPack({ name, styleURL: CORRIDOR_STYLE, minZoom: z, maxZoom: zMax, tilesets: [], bounds,
                           metadata: JSON.stringify({ name }) })
      .catch((e: unknown) => { reportFailure(e); console.log(`[corridor] ${JSON.stringify({ probeZoom: z, probeMax: zMax, createFailed: String(e) })}`); });
    let row: Record<string, unknown> | undefined;
    for (let i = 0; i < 60; i++) {              // up to 5 min a zoom
      await new Promise((r) => setTimeout(r, 5000));
      row = (await mod.getPacks()).find((p) => nameOf(p) === name);
      if (row && row.state === "complete") break;
    }
    console.log(`[corridor] ${JSON.stringify({ probe: tag, probeZoom: z, probeMax: zMax, state: row?.state, required: row?.requiredResourceCount,
                                               completed: row?.completedResourceCount, bytes: row?.completedResourceSize })}`);
    const last = keepLast && z === ranges[ranges.length - 1]![0] && zMax === ranges[ranges.length - 1]![1];
    if (row && !last) await mod.deletePack(name);
  }
  console.log(`[corridor] ${JSON.stringify({ probeDone: true })}`);
}
