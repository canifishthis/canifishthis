/**
 * The v1 site's indexed URLs keep working: every one is a single 301 to a page that exists (200), none to another redirect,
 * none to a 404. The committed crosswalk covers every v1 path; the fixture build proves the targets; the generated worker
 * answers exactly as the pure function does.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { openRegsFixture } from "@app/data/release/node";
import { buildAll, type Built } from "./build";
import { TODAY } from "./fixture";
import { legacyRedirect, legacyRedirects, oldAddresses, OLD_ADDRESSES_FILE, type Crosswalk } from "./legacy";
import type { MovedSlugs, SlugMap } from "./slug";

const APP = join(dirname(fileURLToPath(import.meta.url)), "../..");
const paths = readFileSync(join(APP, "seo/legacy-paths.txt"), "utf8").split("\n").filter(Boolean);
const committed = JSON.parse(readFileSync(join(APP, "seo/legacy-crosswalk.json"), "utf8")) as Crosswalk;

describe("the committed crosswalk", () => {
  it("covers every v1 path exactly once, and nothing else", () => {
    // the v1 site's path list is frozen (seo/legacy-paths.txt), not a release's count
    expect(paths.length).toBe(19331);
    expect(new Set(paths).size).toBe(paths.length);
    expect(Object.keys(committed).sort()).toEqual([...paths].sort());
  });
  it("resolves almost every path to an item (the rest to a region or the home page)", () => {
    const items = paths.filter((p) => Array.isArray(committed[p]) && (committed[p] as string[]).some((c) => !/^r\d+$/.test(c)));
    // a floor on the frozen v1 list's resolved share, not a release count
    expect(items.length).toBeGreaterThan(19000);
  });
});

describe("(T1812) the seven whole rivers of the old site", () => {
  const RIVERS = { 100: "fraser-river", 300: "columbia-river", 400: "skeena-river", 500: "nass-river", 600: "stikine-river", 700: "taku-river", 990: "alsek-river" };
  it("each old link opens that river's page, not the home map", () => {
    const slugs = (JSON.parse(readFileSync(join(APP, "seo/slug-map.json"), "utf8")) as { waters: Record<string, { slug: string }> }).waters;
    const map = legacyRedirects(committed, new Map(Object.entries(slugs).map(([id, w]) => [id, `/water/${w.slug}`])), new Set([2, 4, 6])).map;
    expect(Object.fromEntries(Object.keys(RIVERS).map((k) => [k, map[`/waterbody/${k}`]]))).toEqual(
      Object.fromEntries(Object.entries(RIVERS).map(([k, slug]) => [k, `/water/${slug}`])));
  });
});

describe("(T1837) old addresses whose code more than one water, or none, holds", () => {
  const WANT = { "100-190442": "thompson-river", "900-105574": "squamish-river", "100-025956": "pitt-river", "100-046202": "stave-river",
                 328974235: "kootenay-lake-main-body", 328961697: "williston-lake-zone-a", 329459193: "shannon-lake-proper", 329026676: "babine-lake-main-body" };
  it("each opens the river, not the slough beside it, and the lake's largest part", () => {
    const { waters } = JSON.parse(readFileSync(join(APP, "seo/slug-map.json"), "utf8")) as SlugMap;
    const moved = JSON.parse(readFileSync(join(APP, "seo/moved-slugs.json"), "utf8")) as MovedSlugs;
    // the pages of a build: an item whose address was moved has none (Babine Lake, cut into its parts)
    const map = legacyRedirects(committed, new Map(Object.entries(waters).filter(([, w]) => !(w.slug in moved)).map(([id, w]) => [id, `/water/${w.slug}`])), new Set()).map;
    expect(Object.fromEntries(Object.keys(WANT).map((k) => [k, map[`/waterbody/${k}`]]))).toEqual(
      Object.fromEntries(Object.entries(WANT).map(([k, slug]) => [k, `/water/${slug}`])));
  });
});

describe("v1 redirects on the fixture release", () => {
  let built: Built;
  const FIXTURE_OLD = ["w-one", "w-two", "gone-with-region", "gone-region-text", "unknown"];
  beforeAll(async () => {
    const probe = await buildAll({ loader: openRegsFixture(), on: TODAY, bare: true });
    const [a, b] = probe.build.models;
    const crosswalk: Crosswalk = {
      "w-one": [a!.id], "w-two": ["nope:1", b!.id, "r3"], "gone-with-region": ["nope:2", `r${a!.region}`],
      "gone-region-text": String(a!.region), "unknown": null,
    };
    built = await buildAll({ loader: openRegsFixture(), on: TODAY, crosswalk, bare: true });
  }, 240_000);

  it("every v1 path is one 301 to a page that was built (no chain, no 404)", () => {
    const real = new Set(built.build.pages.map((p) => p.path));
    const map = built.legacy!.map;
    expect(Object.keys(map).length).toBe(FIXTURE_OLD.length);
    for (const old of FIXTURE_OLD) {
      const hop = legacyRedirect(map, `/waterbody/${old}/`);
      expect(hop?.status, old).toBe(301);
      expect(real.has(hop!.to) || hop!.to === "/", `${old} -> ${hop!.to}`).toBe(true);
      expect(legacyRedirect(map, hop!.to), `${old} chains`).toBeNull();
    }
    expect(built.legacy!.counts).toEqual({ water: 2, region: 2, home: 1 });
  });

  it("the first candidate that has a page wins; a region is the fallback; the home page the last", () => {
    const m = built.legacy!.map;
    expect(m["/waterbody/w-one"]).toBe(`/water/${built.build.slugMap.waters[built.build.models[0]!.id]!.slug}`);
    expect(m["/waterbody/w-two"]).toBe(`/water/${built.build.slugMap.waters[built.build.models[1]!.id]!.slug}`);
    expect(m["/waterbody/gone-with-region"]).toMatch(/^\/region\/\d+$/);
    expect(m["/waterbody/unknown"]).toBe("/");
  });

  it("(T1152) the list of old addresses holds each once, each a 301 to today's page, and stays out of the site's own sitemap", () => {
    const xml = built.files.get(OLD_ADDRESSES_FILE)!, old = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
    expect(old).toEqual(Object.keys(built.legacy!.map).sort().map((p) => `${p}/`));
    expect(old.filter((p) => legacyRedirect(built.legacy!.map, p)?.status !== 301)).toEqual([]);
    expect(["sitemap.xml", "sitemap-1.xml", "robots.txt"].filter((f) => /old-addresses|waterbody/.test(built.files.get(f)!))).toEqual([]);
    expect(oldAddresses({ "/waterbody/a b&c": "/" }, "https://x.ca")).toContain("<loc>https://x.ca/waterbody/a%20b&amp;c/</loc>");
    expect(() => oldAddresses(Object.fromEntries(Array.from({ length: 50_001 }, (_, i) => [`/waterbody/${i}`, "/"])), "https://x.ca")).toThrow("50001 addresses");
  });

  it("the generated worker answers as the pure function does, and passes other paths to the assets", async () => {
    const src = built.files.get("_worker.js")!;
    const mod = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(src).toString("base64")}`);
    const env = { ASSETS: { fetch: () => "asset" } };
    const hit = await mod.default.fetch(new Request("https://canifishthis.ca/waterbody/w-one/"), env);
    expect(hit.status).toBe(301);
    expect(new URL(hit.headers.get("location")!).pathname).toBe(legacyRedirect(built.legacy!.map, "/waterbody/w-one")!.to);
    expect(await mod.default.fetch(new Request("https://canifishthis.ca/water/anything"), env)).toBe("asset");
    expect(legacyRedirects({ x: null }, new Map(), new Set()).counts.home).toBe(1);
  });

  it("(T279) /water/<slug> is answered with the stored compressed page the browser takes; a slash 301s; no page is the 404", async () => {
    const { brotliCompressSync, gzipSync } = await import("node:zlib");
    const html = "<!doctype html><title>Vedder</title>";
    const stored: Record<string, Uint8Array> = { "/water/vedder-river/index.html.br": brotliCompressSync(html), "/water/vedder-river/index.html.gz": gzipSync(html) };
    const asked: string[] = [];
    const env = { ASSETS: { fetch: async (r: Request) => {
      const p = new URL(r.url).pathname; asked.push(p);
      return stored[p] ? new Response(new Blob([Buffer.from(stored[p]!)]), { status: 200, headers: { "content-type": "application/octet-stream" } }) : new Response("404 page", { status: 404 });
    } } };
    const mod = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(built.files.get("_worker.js")!).toString("base64")}`);
    const get = (path: string, ae: string | null) => mod.default.fetch(new Request(`https://canifishthis.ca${path}`, { headers: ae ? { "accept-encoding": ae } : {} }), env);
    const br = await get("/water/vedder-river", "gzip, deflate, br");
    expect([br.status, br.headers.get("content-encoding"), br.headers.get("content-type"), br.headers.get("vary")]).toEqual([200, "br", "text/html; charset=utf-8", "Accept-Encoding"]);
    expect(Buffer.from(await br.arrayBuffer()).equals(Buffer.from(stored["/water/vedder-river/index.html.br"]!))).toBe(true);
    const gz = await get("/water/vedder-river", "gzip");
    expect(gz.headers.get("content-encoding")).toBe("gzip");
    const plain = await get("/water/vedder-river", null);
    expect([plain.headers.get("content-encoding"), await plain.text()]).toEqual([null, html]);
    const slash = await get("/water/vedder-river/?part=1", "br");
    expect([slash.status, slash.headers.get("location")]).toEqual([301, "https://canifishthis.ca/water/vedder-river?part=1"]);
    // every other path in its one form too: a PERMANENT redirect, never the assets' 307
    const hub = await get("/region/2/?x=1", "br");
    expect([hub.status, hub.headers.get("location")]).toEqual([301, "https://canifishthis.ca/region/2?x=1"]);
    expect((await get("/water/no-such-water", "br")).status).toBe(404);
    expect(asked).not.toContain("/water/vedder-river/index.html");   // the raw page is never asked for: it is not uploaded
  });
  it("(T1271) an app script goes out as its stored brotli to a browser that takes brotli, and as the assets' own file to any other", async () => {
    const { brotliCompressSync, brotliDecompressSync } = await import("node:zlib");
    const js = "console.log('app');".repeat(50);
    const path = "/_expo/static/js/web/index-0123456789abcdef.js";
    const asked: string[] = [];
    const env = { ASSETS: { fetch: async (r: Request) => {
      const p = new URL(r.url).pathname; asked.push(p);
      if (p === path + ".br") return new Response(new Blob([Buffer.from(brotliCompressSync(js))]), { status: 200, headers: { "content-type": "application/x-br" } });
      if (p === path) return new Response(js, { status: 200, headers: { "content-type": "text/javascript" } });
      return new Response("404 page", { status: 404 });
    } } };
    const mod = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(built.files.get("_worker.js")!).toString("base64")}`);
    const get = (p: string, ae: string | null) => mod.default.fetch(new Request(`https://canifishthis.ca${p}`, { headers: ae ? { "accept-encoding": ae } : {} }), env);
    const br = await get(path, "gzip, deflate, br, zstd");
    expect([br.status, br.headers.get("content-encoding"), br.headers.get("content-type"), br.headers.get("cache-control"), br.headers.get("vary")])
      .toEqual([200, "br", "text/javascript; charset=utf-8", "public, max-age=31536000, immutable", "Accept-Encoding"]);
    expect(brotliDecompressSync(Buffer.from(await br.arrayBuffer())).toString()).toBe(js);
    // no brotli: the assets' own answer (the stored .br is not asked for); another script's path with no stored file: said, answered whole
    asked.length = 0;
    const gz = await get(path, "gzip");
    expect([gz.headers.get("content-encoding"), await gz.text(), asked]).toEqual([null, js, [path]]);
    // on the edge (cf present) a client that sent no Accept-Encoding gets the plain script, whatever the rewritten header says
    const edge = await mod.default.fetch(Object.assign(new Request(`https://canifishthis.ca${path}`, { headers: { "accept-encoding": "br, gzip" } }), { cf: {} }), env);
    expect([edge.headers.get("content-encoding"), await edge.text()]).toEqual([null, js]);
    const edgeBr = await mod.default.fetch(Object.assign(new Request(`https://canifishthis.ca${path}`, { headers: { "accept-encoding": "gzip" } }), { cf: { clientAcceptEncoding: "br" } }), env);
    expect(edgeBr.headers.get("content-encoding")).toBe("br");
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const none = await get("/_expo/static/js/web/later-ffff.js", "br");
    // 404 is the HTTP status "not found" and 1 the single report: fixed by the worker's code, not by a release
    expect([none.status, err.mock.calls.length]).toEqual([404, 1]);
    err.mockRestore();
    // only the scripts folder: another path is untouched; both wrangler files name the folder, so the worker runs first for it
    expect((await get("/_expo/static/css/app.css", "br")).status).toBe(404);
    for (const toml of ["staging", "prod"]) {
      const t = readFileSync(new URL(`../../../deploy/${toml}/site.wrangler.toml`, import.meta.url), "utf8");
      expect(t).toMatch(/run_worker_first = \[[^\]]*"\/_expo\/static\/js\/web\/\*"/);
    }
  });
  it("(T1271) the client's own Accept-Encoding decides (request.cf.clientAcceptEncoding; the edge's header always says br, gzip): scripts and water pages", async () => {
    const { brotliCompressSync, gzipSync, gunzipSync, brotliDecompressSync } = await import("node:zlib");
    const js = "console.log('app');".repeat(50), html = "<!doctype html><title>Vedder</title>";
    const path = "/_expo/static/js/web/index-0123456789abcdef.js";
    const stored: Record<string, [Uint8Array, string]> = {
      [path + ".br"]: [brotliCompressSync(js), "x"], [path]: [Buffer.from(js), "text/javascript"],
      "/water/vedder-river/index.html.br": [brotliCompressSync(html), "x"], "/water/vedder-river/index.html.gz": [gzipSync(html), "x"] };
    const env = { ASSETS: { fetch: async (r: Request) => {
      const e = stored[new URL(r.url).pathname];
      return e ? new Response(new Blob([Buffer.from(e[0])]), { status: 200, headers: { "content-type": e[1] } }) : new Response("404", { status: 404 });
    } } };
    const mod = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(built.files.get("_worker.js")!).toString("base64")}`);
    const ask = (p: string, cf: string | undefined, header = "br, gzip") => {
      const r = new Request(`https://canifishthis.ca${p}`, { headers: { "accept-encoding": header } });
      if (cf !== undefined) Object.defineProperty(r, "cf", { value: { clientAcceptEncoding: cf } });
      return mod.default.fetch(r, env);
    };
    // what the client really sent, whatever the header: [cf value, script's coding, water page's coding]
    for (const [cf, hdr, js_, page] of [["gzip", "br, gzip", null, "gzip"], ["br;q=0, gzip", "br, gzip", null, "gzip"], ["gzip, br", "gzip", "br", "br"],
        ["identity", "br, gzip", null, null], ["", "br, gzip", null, null], ["*", "gzip", "br", "br"], [undefined, "gzip, br;q=0.5", "br", "br"], [undefined, "gzip", null, "gzip"]] as const) {
      const sc = await ask(path, cf, hdr), wp = await ask("/water/vedder-river", cf, hdr);
      expect([cf, sc.headers.get("content-encoding")]).toEqual([cf, js_]);
      expect([cf, wp.headers.get("content-encoding")]).toEqual([cf, page]);
      expect(sc.status).toBe(200);
      // the bytes are the script / page whatever the coding
      const body = Buffer.from(await sc.arrayBuffer());
      expect((js_ === "br" ? brotliDecompressSync(body) : body).toString()).toBe(js);
      const pb = Buffer.from(await wp.arrayBuffer());
      expect((page === "br" ? brotliDecompressSync(pb) : page === "gzip" ? gunzipSync(pb) : pb).toString()).toBe(html);
    }
  });

  it("(T1271) the assets binding throwing on the stored brotli is a logged error and the plain script, not a 1101", async () => {
    const js = "console.log('app');".repeat(50), path = "/_expo/static/js/web/index-0123456789abcdef.js";
    const env = { ASSETS: { fetch: async (r: Request) => {
      if (new URL(r.url).pathname.endsWith(".br")) throw new Error("assets down");
      return new Response(js, { status: 200, headers: { "content-type": "text/javascript" } });
    } } };
    const mod = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(built.files.get("_worker.js")!).toString("base64")}`);
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await mod.default.fetch(new Request(`https://canifishthis.ca${path}`, { headers: { "accept-encoding": "br" } }), env);
    expect([res.status, res.headers.get("content-encoding"), await res.text(), err.mock.calls.length]).toEqual([200, null, js, 1]);
    expect(String(err.mock.calls[0]![0])).toContain("assets down");
    err.mockRestore();
  });
});
