/**
 * (T1411 step 2) A WATER'S LINES FOR ITS CORRIDOR, out of the atlas tiles the map draws (geometry from the tiles only,
 * owner rule 2026-10-20): the same read and cache the route overlay and the Info card's map use (`readSections`), over
 * the water's box. Lakes give their shore. The outline itself is core's (`@app/core/corridors` `corridorShape`).
 *
 * A phone's only (`@app/map/corridors`, reached from `*.native.*` files alone). A section the tiles did not give within
 * the read's budget is a corridor with a gap: refused by name, never saved short (AGENTS W46).
 */
import type { Bbox, LonLat } from "@app/core/corridors";
import type { TileEndpoints } from "../endpoints";
import { atlasTrace, readSections, type Bbox as TraceBox } from "../trace-geometry";

/** Tiles one corridor's read may take: a long river's box at a useful zoom, then deeper for its small sections. */
const BUDGET = { first: 16, max: 80 };

export async function corridorLines(at: TileEndpoints, sections: readonly number[], box: Bbox): Promise<LonLat[][]> {
  if (!at.readRange) throw new Error("corridor: no atlas reader on this phone (TileEndpoints.readRange)");
  const a = atlasTrace(at.atlas, at.readRange);
  const got = await readSections(sections, [...box] as TraceBox, a.src, a.cache, BUDGET);
  if (got.missing.length)
    throw new Error(`corridor: ${got.missing.length} of ${sections.length} sections were not in the atlas tiles read (${got.asked.length} tiles)`);
  return [...got.shapes.values()].flatMap((s) => [...s.lines, ...s.areas.map((p) => p[0]!)]) as LonLat[][];
}
