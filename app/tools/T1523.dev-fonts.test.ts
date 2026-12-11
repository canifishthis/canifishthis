/**
 * (T1523) The dev server answers the web's /assets/fonts/ WOFF2 files (apps/mobile/dev-fonts.js): the paths the bundle names
 * (`webFonts.generated.ts`) each return their file; any other path goes on to Metro.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { WEB_FONTS } from "../apps/mobile/src/webFonts.generated";

const { fontMiddleware, fontRoutes } = createRequire(import.meta.url)("../apps/mobile/dev-fonts.js");

function ask(url: string) {
  const out: { status?: number; type?: string; body?: Buffer; next?: boolean } = {};
  const res = {
    statusCode: 200,
    setHeader: (k: string, v: string) => { if (k === "Content-Type") out.type = v; },
    end: (b: Buffer | string) => { out.status = res.statusCode; out.body = Buffer.from(b); },
  };
  fontMiddleware()({ url }, res, () => { out.next = true; });
  return out;
}

describe("T1523 the dev server serves the web fonts", () => {
  it("names exactly the paths the bundle names", () => {
    expect(Object.keys(fontRoutes()).sort()).toEqual(Object.values(WEB_FONTS).sort());
  });
  it.each(Object.entries(WEB_FONTS))("%s answers its own WOFF2 file", (face, path) => {
    const r = ask(`${path}?t=1`);
    expect(r.next).toBeUndefined();
    expect(r.status).toBe(200);
    expect(r.type).toBe("font/woff2");
    expect(r.body!.equals(readFileSync(new URL(`./seo/fonts/${face}.woff2`, import.meta.url)))).toBe(true);
  });
  it("passes any other path on to Metro", () => {
    expect(ask("/assets/fonts/Nope.0123456789ab.woff2").next).toBe(true);
    expect(ask("/assets/?unstable_path=./x.png").next).toBe(true);
    expect(ask("/").next).toBe(true);
  });
});
