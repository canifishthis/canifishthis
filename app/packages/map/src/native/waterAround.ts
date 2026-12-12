/**
 * (T1531 proposal, never merged) THE WATER POLYGON AROUND A PICTURE'S SPOT, from the atlas tiles the map draws (the
 * `lake` layer: lakes, and streams drawn as polygons, `water: stream`): whether the spot is in one, and that polygon's
 * edges in the 3x3 tiles around it at the archive's top zoom. Edges a tile cut (on its buffer's border) are dropped:
 * they are no bank. Core aims the pictures from it (`@app/core/corridor-save` `pictureAim`).
 */
import type { WaterAround } from "@app/core/corridor-save";
import type { LonLat as CoreLonLat } from "@app/core/corridors";
import type { TileEndpoints } from "../endpoints";
import { decodeTile } from "../mvt";
import { atlasTrace, blockAround, project, tileOf } from "../trace-geometry";

const LAYERS: ReadonlySet<string> = new Set(["lake"]);

/** Is the tile-unit point inside the feature (even-odd over all its rings: holes included) */
function inside(rings: readonly (readonly [number, number])[][], p: readonly [number, number]): boolean {
  let in_ = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i]!, [xj, yj] = r[j]!;
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) in_ = !in_;
    }
  return in_;
}

export async function waterAround(at: TileEndpoints, spot: CoreLonLat): Promise<WaterAround> {
  if (!at.readRange) throw new Error("corridor picture: no atlas reader on this phone (TileEndpoints.readRange)");
  const { src } = atlasTrace(at.atlas, at.readRange);
  const z = await src.maxZoom();
  const [cx, cy] = tileOf(spot[0], spot[1], z);
  const tiles = await Promise.all(blockAround({ lon: spot[0], lat: spot[1] }, z).map(async ([tz, x, y]) => {
    const b = await src.tile(tz, x, y);
    return { x, y, layers: b ? decodeTile(b, LAYERS, () => true) : [] };
  }));
  // the spot in its own tile's units, and the polygons (by id) that hold it
  const ids = new Set<number>();
  for (const t of tiles) {
    if (t.x !== cx || t.y !== cy) continue;
    for (const l of t.layers) {
      const n = 2 ** z, ext = l.extent;
      const px = ((spot[0] + 180) / 360 * n - cx) * ext;
      const s = Math.sin((spot[1] * Math.PI) / 180);
      const py = ((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n - cy) * ext;
      for (const f of l.features) if (f.type === 3 && f.id !== null && inside(f.rings, [px, py])) ids.add(f.id);
    }
  }
  const banks: [CoreLonLat, CoreLonLat][] = [];
  for (const t of tiles)
    for (const l of t.layers) {
      const ext = l.extent, cut = (a: number, b: number) => a === b && (a <= 0 || a >= ext);
      for (const f of l.features) {
        if (f.type !== 3 || f.id === null || !ids.has(f.id)) continue;
        for (const r of f.rings)
          for (let i = 1; i < r.length; i++) {
            const a = r[i - 1]!, b = r[i]!;
            if (cut(a[0], b[0]) || cut(a[1], b[1])) continue;
            const A = project(z, t.x, t.y, ext, a), B = project(z, t.x, t.y, ext, b);
            banks.push([[A[0], A[1]], [B[0], B[1]]]);
          }
      }
    }
  return { inside: ids.size > 0, banks };
}
