/**
 * (T1324, SCRATCH, NEVER SHIPPED) THE TILE-SIZE LOOK PROPOSAL'S VARIANTS: which archives the map draws, and how.
 *
 * The owner picks a tile size from pictures of today against variants A-D (`tickets/T1324`). One store, read by the style
 * composer (`runtime-style.ts`: the sources' maxzoom and the forest raster) and by both maps' `<Map/>` wrapper
 * (`Map.web.tsx`, `Map.native.tsx`: the archive addresses). The web sets it from `?tv=<id>` (the page's own address), the
 * test-bed phone from `canifishthis://testbed/look?v=<id>`. Nothing is set in a shipped build: every reader then answers
 * "today" (`null`), and the map is what it was.
 */
import { useEffect, useMemo, useState } from "react";
import type { TileEndpoints } from "./endpoints";

export interface LookVariant {
  id: string;
  atlas: string;
  basemap: string;
  /** both vector archives stop here (overzoomed above): 12 for A-D, today's 13 */
  maxzoom: number;
  /** the forest as one wash of a raster archive (C, D), drawn where the basemap's wood used to be */
  forest?: { url: string; maxzoom: number };
}

/** id → the archive files (names inside one folder; the folder is `base`, an http origin or a device path ending in "/") */
const FILES: Record<string, { atlas: string; basemap: string; forest?: [string, number] }> = {
  today: { atlas: "today-atlas", basemap: "today-basemap" },
  a: { atlas: "variant-a-atlas", basemap: "variant-a-basemap" },
  b: { atlas: "variant-b-atlas", basemap: "variant-b-basemap" },
  c: { atlas: "variant-b-atlas", basemap: "variant-c-basemap", forest: ["r-z0-10-256-pnga4", 10] },
  c8: { atlas: "variant-b-atlas", basemap: "variant-c-basemap", forest: ["r-z0-8-256-pnga4", 8] },
  d: { atlas: "variant-b-atlas", basemap: "variant-d-c-grid2-basemap", forest: ["r-z0-10-256-pnga4", 10] },
};

export const LOOK_IDS = Object.keys(FILES);

export function lookVariantFor(id: string, base: string): LookVariant | null {
  const f = FILES[id];
  if (!f) return null;
  const at = (n: string) => `${base}${n}.pmtiles`;
  return { id, atlas: at(f.atlas), basemap: at(f.basemap), maxzoom: id === "today" ? 13 : 12,
           ...(f.forest ? { forest: { url: at(f.forest[0]), maxzoom: f.forest[1] } } : {}) };
}

let current: LookVariant | null = null;
const subs = new Set<() => void>();
export const lookVariant = (): LookVariant | null => current;
export function setLookVariant(v: LookVariant | null) {
  current = v;
  for (const s of subs) s();
}

/** `at` with the variant's archives (a hook: a link that sets the variant draws the map again). */
export function useLooked(at: TileEndpoints): TileEndpoints {
  const [, bump] = useState(0);
  useEffect(() => { const s = () => bump((n) => n + 1); subs.add(s); return () => { subs.delete(s); }; }, []);
  const v = current;
  return useMemo(() => (v ? { ...at, atlas: v.atlas, basemap: v.basemap } : at), [at, v]);
}
