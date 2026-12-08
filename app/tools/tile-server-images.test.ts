/**
 * (T1443) THE PHONE'S TILE SERVER SERVES IMAGE ARCHIVES TOO, the same on both platforms: the forest picture
 * (`forest.pmtiles`, PNG tiles) reaches Mapbox through it like the atlas and the basemap. Read from the two twins'
 * source, as `overzoom.test.ts` reads their TileJSON (the servers themselves run on the Mac through
 * `modules/tile-server/tools/build-harnesses.sh`; T1443's `## Built` has that run).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MOD = fileURLToPath(new URL("../apps/mobile/modules/tile-server/", import.meta.url));
const kt = (f: string) => readFileSync(`${MOD}android/src/main/java/ca/canifishthis/tileserver/${f}.kt`, "utf8");
const swift = (f: string) => readFileSync(`${MOD}ios/${f}.swift`, "utf8");

/** The tile type -> (extension, Content-Type) table a twin declares. */
const types = (src: string): string[] =>
  [...src.matchAll(/(\d)\s*(?:to\s*\(|:\s*\()"(\w+)"(?:\s*to\s*|,\s*)"([\w/-]+)"\)/g)].map((m) => `${m[1]} ${m[2]} ${m[3]}`);

describe("the phone's tile server serves image archives", () => {
  it("both twins accept MVT, PNG and WebP archives, each with its extension and Content-Type", () => {
    const want = ["1 mvt application/x-protobuf", "2 png image/png", "4 webp image/webp"];
    expect({ kt: types(kt("PmTilesReader")), swift: types(swift("PmTilesReader")) }).toEqual({ kt: want, swift: want });
    // the type check reads that table, never "MVT only" again
    expect(kt("PmTilesReader")).toMatch(/tileType !in TILE_TYPES/);
    expect(swift("PmTilesReader")).toMatch(/TILE_TYPES\[Int\(h\[99\]\)\] != nil/);
  });

  it("the TileJSON names the archive's own extension, and a tile is served only at it, with its Content-Type", () => {
    expect(kt("TileHttpServer")).toMatch(/\{y\}\.\$\{r\.ext\}/);
    expect(kt("TileHttpServer")).toMatch(/!= r\.ext\) return notFound\(\)/);
    expect(kt("TileHttpServer")).toMatch(/Reply\(200, r\.contentType, tile\)/);
    expect(swift("TileHttpServer")).toMatch(/\{y\}\.\\\(r\.ext\)/);
    expect(swift("TileHttpServer")).toMatch(/file\[1\] == r\.ext/);
    expect(swift("TileHttpServer")).toMatch(/return \(200, r\.contentType, Data\(tile\)\)/);
  });

  it("only a vector archive's tiles are reported for their ids or kept for a replay", () => {
    const gate = (src: string) => {
      const i = src.indexOf("isVector {");
      return i > 0 && ["remember(", "report("].every((c) => src.indexOf(c, i) > i && src.indexOf(c, i) < i + 400);
    };
    expect({ kt: gate(kt("TileHttpServer").replace("if (r.isVector)", "isVector")), swift: gate(swift("TileHttpServer")) })
      .toEqual({ kt: true, swift: true });
  });
});
