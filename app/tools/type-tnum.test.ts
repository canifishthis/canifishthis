/**
 * (T1395, UI-SPEC 3) TABULAR FIGURES COME FROM THE FONT. The sans `TYPE` entries ask for `tabular-nums` once, in `type.ts`,
 * instead of every call site; that only works if the Archivo files carry the `tnum` OpenType feature (a face without it
 * would silently draw proportional digits). This reads the GSUB feature list of each Archivo weight the app ships.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FACE, TYPE } from "../packages/ui-native/src/type";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");

/** the four-letter feature tags in a TrueType file's GSUB FeatureList */
function gsubFeatures(path: string): string[] {
  const b = readFileSync(path);
  const tables = new Map<string, number>();
  for (let i = 0, n = b.readUInt16BE(4); i < n; i++) tables.set(b.toString("latin1", 12 + i * 16, 16 + i * 16), b.readUInt32BE(20 + i * 16));
  const gsub = tables.get("GSUB");
  if (gsub === undefined) return [];
  const list = gsub + b.readUInt16BE(gsub + 6);
  const count = b.readUInt16BE(list);
  return Array.from({ length: count }, (_, i) => b.toString("latin1", list + 2 + i * 6, list + 6 + i * 6));
}

const ARCHIVO = Object.values(FACE).filter((f) => f.startsWith("Archivo_"));

describe("Archivo carries tabular figures", () => {
  for (const face of ARCHIVO) {
    it(`${face} has tnum`, () => {
      const file = join(APP, "node_modules", "@expo-google-fonts", "archivo", face.slice("Archivo_".length), `${face}.ttf`);
      expect(gsubFeatures(file)).toContain("tnum");
    });
  }
  it("every sans TYPE entry asks for tabular-nums (the figure face is already tabular)", () => {
    const sans = Object.entries(TYPE).filter(([, s]) => (s as { fontFamily: string }).fontFamily.startsWith("Archivo_"));
    expect(sans.length).toBeGreaterThan(10);
    for (const [name, s] of sans) expect([name, (s as { fontVariant?: string[] }).fontVariant]).toEqual([name, ["tabular-nums"]]);
  });
});
