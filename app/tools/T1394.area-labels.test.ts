/**
 * (T1394, T1396) AN AREA'S NAME IS WRITTEN FROM ONE POINT PER AREA, not once per polygon piece per tile: the labels of the
 * lakes, the parks and the tidal water read the tiles' label points (`pipeline/deliver/tiles/export.py`
 * `export_area_labels`), with their polygon layer's own filter. A label that read the polygon again would bring back
 * "Tidal water" over and over along the coast and "Stave Lake" three times.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const style = JSON.parse(readFileSync(join(ROOT, "app/packages/map/style/style.json"), "utf8")) as
  { layers: { id: string; type: string; "source-layer"?: string; filter?: unknown }[] };
const contract = JSON.parse(readFileSync(join(ROOT, "pipeline/deliver/tiles/tile-contract.json"), "utf8")) as
  { layers: Record<string, { geometry: string; attrs: string[] }> };
const byId = new Map(style.layers.map((l) => [l.id, l]));

describe("area labels read one point per area", () => {
  const READS = { lake__label: "lake_label", park__label: "park_label", park_closed__label: "park_label",
                  tidal_water__label: "tidal_water_label", hazard_area__label: "hazard_area_label" } as const;
  for (const [id, sl] of Object.entries(READS)) {
    it(id, () => {
      const l = byId.get(id)!;
      expect(l.type).toBe("symbol");
      expect(l["source-layer"]).toBe(sl);
      expect(contract.layers[sl]?.geometry).toBe("point");
      // every property the label's filter reads is one the point carries (or the filter is true without it)
      const reads = [...JSON.stringify(l.filter).matchAll(/\["get","([a-z_0-9]+)"\]/g)].map((m) => m[1]);
      expect(reads.filter((k) => k !== "water" && !contract.layers[sl]!.attrs.includes(k))).toEqual([]);
    });
  }
});
