/**
 * (T1578) THE BUILT ACCESS PNGs ARE THE DRAWN ONES: `access-pngs.built.ts` holds, for each theme, every access image
 * (`accessImages`) as a compressed PNG, so a phone never draws them (about 1.5 s of its JS thread). This test decodes each one and
 * holds it to the drawing, pixel for pixel; a changed drawing or colour fails here until the table is built again:
 *   UPDATE_ACCESS_PNGS=1 pnpm vitest run --project logic tools/T1578.access-pngs.test.ts
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { accessImages } from "../packages/map/src/access-icons";
import { accessKeyIcon, accessPngs } from "../packages/map/src/access-pngs.native";
import { accessPngs as webPngs } from "../packages/map/src/access-pngs.web";
import { ACCESS_PNGS } from "../packages/map/src/access-pngs.built";

const THEMES = ["light", "dark", "cvd"];
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "../packages/map/src/access-pngs.built.ts");

/** A compressed RGBA PNG (filter none on every row, as `png.ts` writes). */
function png(width: number, height: number, rgba: Uint8Array): Buffer {
  const rows = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) Buffer.from(rgba.subarray(y * width * 4, (y + 1) * width * 4)).copy(rows, y * (width * 4 + 1) + 1);
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr),
                        chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** A PNG's RGBA pixels (8-bit RGBA, filter none: what `png` writes). */
function pixels(b64: string): { width: number; height: number; rgba: Uint8Array } {
  const b = Buffer.from(b64, "base64");
  let at = 8, width = 0, height = 0;
  const idat: Buffer[] = [];
  while (at < b.length) {
    const len = b.readUInt32BE(at), type = b.toString("latin1", at + 4, at + 8), data = b.subarray(at + 8, at + 8 + len);
    if (type === "IHDR") { width = data.readUInt32BE(0); height = data.readUInt32BE(4); }
    if (type === "IDAT") idat.push(data);
    at += 12 + len;
  }
  const rows = inflateSync(Buffer.concat(idat)), rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    if (rows[y * (width * 4 + 1)] !== 0) throw new Error("png: a row filter other than none");
    rgba.set(rows.subarray(y * (width * 4 + 1) + 1, (y + 1) * (width * 4 + 1)), y * width * 4);
  }
  return { width, height, rgba };
}

if (process.env.UPDATE_ACCESS_PNGS === "1") {
  const table: Record<string, Record<string, [number, number, number, string]>> = {};
  for (const theme of THEMES) {
    table[theme] = Object.fromEntries(accessImages(theme).map((g) => [g.id, [g.width, g.height, g.pixelRatio, png(g.width, g.height, g.data).toString("base64")]]));
  }
  const body = Object.entries(table).map(([key, ids]) => `  ${JSON.stringify(key)}: {\n${
    Object.entries(ids).map(([id, v]) => `    ${JSON.stringify(id)}: ${JSON.stringify(v)},`).join("\n")}\n  },`).join("\n");
  fs.writeFileSync(FILE, `/**
 * GENERATED, never edited: (T1578) every access image (\`access-icons.ts\` \`accessImages\`) as a compressed PNG, per theme:
 * [width, height (device px), pixel ratio, base64 PNG]. The phone reads these and never
 * draws the icons (\`accessPngs\`). Built and checked by \`app/tools/T1578.access-pngs.test.ts\`:
 *   UPDATE_ACCESS_PNGS=1 pnpm vitest run --project logic tools/T1578.access-pngs.test.ts
 */
export const ACCESS_PNGS: Readonly<Record<string, Readonly<Record<string, readonly [number, number, number, string]>>>> = {
${body}
};
`);
}

describe("(T1578) the built access PNGs", () => {
  it("every theme is in the table, and nothing else is", () => {
    expect(Object.keys(ACCESS_PNGS).sort()).toEqual([...THEMES].sort());
  });
  for (const theme of THEMES) {
    it(`${theme}: every image is the drawn one, pixel for pixel, at its size and ratio`, () => {
      const built = ACCESS_PNGS[theme]!;
      const drawn = accessImages(theme);
      expect(Object.keys(built).sort()).toEqual(drawn.map((g) => g.id).sort());
      for (const g of drawn) {
        const [width, height, ratio, b64] = built[g.id]!;
        expect([width, height, ratio]).toEqual([g.width, g.height, g.pixelRatio]);
        const p = pixels(b64);
        expect([p.width, p.height]).toEqual([g.width, g.height]);
        expect(Buffer.from(p.rgba).equals(Buffer.from(g.data))).toBe(true);
      }
    });
  }
  it("the phone's PNGs and the key's picture are the built ones", () => {
    const b = ACCESS_PNGS.light!["access-sc"]!;
    expect(accessPngs("light").find((p) => p.id === "access-sc")!.uri).toBe(`data:image/png;base64,${b[3]}`);
    const k = accessKeyIcon("light", ["sail", "camp"], false);
    expect([k.width, k.height]).toEqual([b[0] / b[2], b[1] / b[2]]);
  });
  it("the web draws the same images (its own, not the table): same ids and sizes", () => {
    const phone = accessPngs("dark"), web = webPngs("dark");
    expect(web.map((p) => [p.id, p.width, p.height, p.pixelRatio])).toEqual(phone.map((p) => [p.id, p.width, p.height, p.pixelRatio]));
  });
});
