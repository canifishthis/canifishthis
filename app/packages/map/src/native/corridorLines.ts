/**
 * (T1411 step 2) A WATER'S LINES FOR ITS CORRIDOR, out of the atlas tiles the map draws (geometry from the tiles only,
 * owner rule 2026-10-20): the same reader and tile cache the route overlay and the Info card's map use. Lakes give their
 * shore. The outline itself is core's (`@app/core/corridors` `corridorShape`).
 *
 * TWO READS. A long river's box fits the overlays' budget only at a low zoom, whose lines are simplified: a band built on
 * them misses the bends. So the first read (`readSections`, the overlays' own) only finds where the river runs; the
 * second reads the tiles along it at the archive's deepest zoom (its header's), and the corridor is built from those.
 *
 * A phone's only (`@app/map/corridors`, reached from `native` files alone: tools/check-platform.mjs rule 5). A section the
 * tiles did not give, or a river needing more tiles than `MAX_CORRIDOR_TILES`, is refused by name, never saved short
 * (AGENTS W46).
 */
import { reportFailure } from "@app/core";
import type { Bbox, LonLat } from "@app/core/corridors";
import type { TileEndpoints } from "../endpoints";
import { serverArchive } from "./serverTiles";
import { atlasTrace, readSections, readSectionsIn, tilesCovering, type ArchiveSource, type Bbox as TraceBox,
         type TraceCache } from "../trace-geometry";

/** Tiles the first read may take: a long river's box at a useful zoom, then deeper for its small sections. */
const BUDGET = { first: 16, max: 80 };
/** (T1958) ...and again, where that read and the fine one along it left sections out: a long river's side channels are in the deep zooms only. */
const DEEP_BUDGET = { first: 16, max: 600 };
/*
 * THE ZOOM THE CORRIDOR'S LINES ARE READ AT: the atlas archive's deepest, the river's own bends, read off THAT archive's
 * header (`ArchiveSource.maxZoom`), not a constant (T1438 review): the app is shipped against z13-top archives (before
 * T1438) and z12-top ones, and a fixed 12 read a z13 archive's z12 tiles, which lack every feature first drawn at z13; a
 * fixed 13 found nothing in a z12 archive. Never trace-geometry's `ATLAS_MAX_Z` (14: no tile exists there).
 */
/** Around the first read's line, the tiles read at the archive's top zoom (metres): wider than any bend that read smoothed. */
const ALONG_PAD_M = 1500;
/** The most tiles one corridor reads at the archive's top zoom (a river of well over 1000 km); past it, refused by name. */
export const MAX_CORRIDOR_TILES = 1500;

/** The tiles at `z` within `padM` of any of the lines. */
export function tilesAlong(lines: readonly (readonly LonLat[])[], z: number, padM = ALONG_PAD_M): [number, number, number][] {
  const out = new Map<string, [number, number, number]>();
  const add = ([lon, lat]: LonLat) => {
    const dLat = padM / 110_540, dLon = padM / (111_320 * Math.cos((lat * Math.PI) / 180));
    for (const t of tilesCovering([lon - dLon, lat - dLat, lon + dLon, lat + dLat], z)) out.set(t.join("/"), t);
  };
  for (const line of lines)
    line.forEach((p, i) => {
      add(p);
      const q = line[i + 1];
      if (!q) return;
      const m = Math.hypot((q[0] - p[0]) * 111_320 * Math.cos((p[1] * Math.PI) / 180), (q[1] - p[1]) * 110_540);
      for (let k = 1, n = Math.ceil(m / padM); k < n; k++) add([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
    });
  return [...out.values()];
}

const linesOf = (shapes: Iterable<{ lines: readonly (readonly LonLat[])[]; areas: readonly (readonly (readonly LonLat[])[])[] }>) =>
  [...shapes].flatMap((s) => [...s.lines, ...s.areas.map((p) => p[0]!)]) as LonLat[][];

/**
 * The corridor's lines from an atlas source (tested over a fixture archive). (T1958, Dawson 2026-12-25, isbug-r72-saved-1) The first read may leave
 * out small side channels, whose tiles are the deepest only: what it found is read finely, and most of them lie along it. Only a section missing
 * THEN has the box looked at more deeply, once. It used to give up after the first read: 199 parts of 188 rivers could never be saved.
 */
export async function corridorLinesFrom(src: ArchiveSource, cache: TraceCache, sections: readonly number[], box: Bbox):
    Promise<LonLat[][]> {
  const first = await readSections(sections, [...box] as TraceBox, src, cache, BUDGET);
  if (!first.missing.length) return fineAlong(src, cache, sections, first.shapes);
  if (first.shapes.size) {
    const got = await readAlong(src, cache, sections, first.shapes);
    if (!got.fine.missing.length) return linesOf(got.fine.shapes.values());
  }
  // the whole box at the archive's top zoom, where that is few enough tiles: a section not there is nowhere on the map, so nothing is left out of
  // what the map draws (two creeks have one such sliver each). Reported, never silent; a tile that did not come is no proof
  const z = await src.maxZoom(), whole = tilesCovering([...box] as TraceBox, z);
  if (whole.length <= DEEP_BUDGET.max) {
    const all = await readSectionsIn(sections, whole, src, cache);
    if (all.shapes.size && all.whole && all.runsOn.length) return fineAlong(src, cache, sections, all.shapes);   // the box was tighter than its water
    if (!all.shapes.size || !all.whole) throw new Error(`corridor: ${all.missing.length} of ${sections.length} sections were not in the ${whole.length} z${z} tiles of the box`);
    if (all.missing.length) reportFailure(new Error(`corridor: section ${all.missing.join(", ")} is not in the atlas; the other ${all.shapes.size} are saved`));
    return linesOf(all.shapes.values());
  }
  const deep = await readSections(sections, [...box] as TraceBox, src, cache, DEEP_BUDGET);
  if (!deep.shapes.size) throw new Error(`corridor: none of ${sections.length} sections were in the atlas tiles read (${deep.asked.length} tiles)`);
  return fineAlong(src, cache, sections, deep.shapes);
}

type Shapes = Awaited<ReturnType<typeof readSections>>["shapes"];

/**
 * The sections in the archive's top tiles along these rough shapes, and on into every tile one of them runs on to: a side channel the first read did not
 * have can leave the river's tiles, and a piece of it is not the whole of it.
 */
async function readAlong(src: ArchiveSource, cache: TraceCache, sections: readonly number[], rough: Shapes) {
  const z = await src.maxZoom();
  const tiles = tilesAlong(linesOf(rough.values()), z);
  for (;;) {
    if (tiles.length > MAX_CORRIDOR_TILES)
      throw new Error(`corridor: ${tiles.length} tiles at z${z} along ${sections.length} sections (most ${MAX_CORRIDOR_TILES}): save a part of it`);
    const fine = await readSectionsIn(sections, tiles, src, cache);
    if (!fine.runsOn.length) return { fine, z, tiles: tiles.length };
    tiles.push(...fine.runsOn.map((k) => k.split("/").map(Number) as [number, number, number]));
  }
}

/** ...and all of them there, or refused by name. */
async function fineAlong(src: ArchiveSource, cache: TraceCache, sections: readonly number[], rough: Shapes): Promise<LonLat[][]> {
  const { fine, z, tiles } = await readAlong(src, cache, sections, rough);
  if (fine.missing.length)
    throw new Error(`corridor: ${fine.missing.length} of ${sections.length} sections were not in the z${z} tiles along them (${tiles} tiles)`);
  return linesOf(fine.shapes.values());
}

export async function corridorLines(at: TileEndpoints, sections: readonly number[], box: Bbox): Promise<LonLat[][]> {
  const a = atlasTrace(at.atlas, serverArchive);
  return corridorLinesFrom(a.src, a.cache, sections, box);
}
