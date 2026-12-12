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
import type { Bbox, LonLat } from "@app/core/corridors";
import type { TileEndpoints } from "../endpoints";
import { atlasTrace, readSections, readSectionsIn, tilesCovering, type ArchiveSource, type Bbox as TraceBox,
         type TraceCache } from "../trace-geometry";

/** Tiles the first read may take: a long river's box at a useful zoom, then deeper for its small sections. */
const BUDGET = { first: 16, max: 80 };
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

/** The corridor's lines from an atlas source (tested over a fixture archive). */
export async function corridorLinesFrom(src: ArchiveSource, cache: TraceCache, sections: readonly number[], box: Bbox):
    Promise<LonLat[][]> {
  const first = await readSections(sections, [...box] as TraceBox, src, cache, BUDGET);
  if (first.missing.length)
    throw new Error(`corridor: ${first.missing.length} of ${sections.length} sections were not in the atlas tiles read (${first.asked.length} tiles)`);
  const z = await src.maxZoom();
  const tiles = tilesAlong(linesOf(first.shapes.values()), z);
  if (tiles.length > MAX_CORRIDOR_TILES)
    throw new Error(`corridor: ${tiles.length} tiles at z${z} along ${sections.length} sections (most ${MAX_CORRIDOR_TILES}): save a part of it`);
  const fine = await readSectionsIn(sections, tiles, src, cache);
  if (fine.missing.length)
    throw new Error(`corridor: ${fine.missing.length} of ${sections.length} sections were not in the z${z} tiles along them (${tiles.length} tiles)`);
  return linesOf(fine.shapes.values());
}

export async function corridorLines(at: TileEndpoints, sections: readonly number[], box: Bbox): Promise<LonLat[][]> {
  if (!at.readRange) throw new Error("corridor: no atlas reader on this phone (TileEndpoints.readRange)");
  const a = atlasTrace(at.atlas, at.readRange);
  return corridorLinesFrom(a.src, a.cache, sections, box);
}

/** (T1531 proposal) the water polygon around a picture spot */
export { waterAround } from "./waterAround";
