/**
 * (T1016) WHICH SET A 404 BELONGS TO: the live pointer names it (a defect), only the page's opened manifest does (the
 * known state), or neither / not under the release root. The fake-origin walk is `@app/ui` replaced.test.ts.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createReplacedProbe, POINTER_MS, releasePath, replacedVerdict } from "./replaced";

const BASE = "https://data.test/release/";
const man = (id: string, tiles: string, basemap = "basemap-1") => ({
  data_release: id,
  files: { core: { url: `${id}/core-aaaa.sqlite.gz` }, regs: { url: `${id}/regs-3-bbbb.sqlite.gz` } },
  tiles: { current: { url: `tiles/${tiles}/atlas.pmtiles` }, mask: { url: `tiles/${tiles}/bc_outside.geojson` },
           assets: { url: `tiles/${tiles}/map-assets-1/`, pack: { url: `tiles/${tiles}/map-assets-1.tar.zlib` } } },
  basemap: { url: `basemap/${basemap}/${basemap}.pmtiles` },
  synopsis: { url: `${id}/synopsis-cccc.pdf` },
}) as never;

const A = man("r-a", "t.1"), C = man("r-c", "t.3", "basemap-2");
const v = (path: string, opened = A, live = C) => replacedVerdict(`${BASE}${path}`, BASE, [opened], live);

describe("replacedVerdict", () => {
  it("every kind of path the opened manifest names and the live one does not is `replaced`", () => {
    expect(["r-a/regs-3-bbbb.sqlite.gz", "r-a/synopsis-cccc.pdf", "tiles/t.1/atlas.pmtiles", "tiles/t.1/bc_outside.geojson",
            "tiles/t.1/map-assets-1/sprites/light@2x.png", "tiles/t.1/map-assets-1.tar.zlib", "basemap/basemap-1/basemap-1.pmtiles"]
      .map((p) => [p, v(p)])).toEqual([
      ["r-a/regs-3-bbbb.sqlite.gz", "replaced"], ["r-a/synopsis-cccc.pdf", "replaced"], ["tiles/t.1/atlas.pmtiles", "replaced"],
      ["tiles/t.1/bc_outside.geojson", "replaced"], ["tiles/t.1/map-assets-1/sprites/light@2x.png", "replaced"],
      ["tiles/t.1/map-assets-1.tar.zlib", "replaced"], ["basemap/basemap-1/basemap-1.pmtiles", "replaced"]]);
  });

  it("a path the live manifest names is `live` (missing from what is served: a defect), whoever else names it", () => {
    expect(v("r-c/core-aaaa.sqlite.gz")).toBe("live");
    // a data-only release keeps the tile folder: its mask and sprites are still the live release's
    const dataOnly = man("r-c", "t.1");
    expect(v("tiles/t.1/bc_outside.geojson", A, dataOnly)).toBe("live");
    expect(v("tiles/t.1/map-assets-1/glyphs/0-255.pbf", A, dataOnly)).toBe("live");
    expect(v("r-a/regs-3-bbbb.sqlite.gz", A, A)).toBe("live");       // the page's own release is still the live one
  });

  it("neither names it, or it is off the release root: `not-ours`", () => {
    expect(v("r-a/never-named.bin")).toBe("not-ours");
    expect(v("tiles/t.1/map-assets-1-other/x.png")).toBe("not-ours");
    expect(replacedVerdict("https://data.test/feeds/live/index.json", BASE, [A], C)).toBe("not-ours");
  });

  it("the path is read without its query or fragment", () => {
    expect(releasePath(`${BASE}r-a/core-aaaa.sqlite.gz?v=2#x`, BASE)).toBe("r-a/core-aaaa.sqlite.gz");
    expect(releasePath("https://elsewhere.test/release/r-a/core", BASE)).toBeNull();
  });
});

describe("createReplacedProbe", () => {
  it("reads the pointer fresh, once for every 404 asking at the same time; an unreadable pointer throws", async () => {
    const asked: unknown[] = [];
    let answer: Response = new Response(JSON.stringify(C));
    const probe = createReplacedProbe({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, opened: () => [A],
      fetch: (async (u: RequestInfo | URL, i?: RequestInit) => { asked.push([String(u), i?.cache]); return answer.clone(); }) as typeof fetch });
    const both = await Promise.all([probe(`${BASE}r-a/core-aaaa.sqlite.gz`), probe(`${BASE}tiles/t.1/bc_outside.geojson`)]);
    expect(both).toEqual([{ verdict: "replaced", live: "r-c", opened: "r-a" }, { verdict: "replaced", live: "r-c", opened: "r-a" }]);
    expect(asked).toEqual([[`${BASE}manifest.json`, "no-store"], [`${BASE}manifest.previous.json`, "no-store"]]);
    expect(probe.covers("https://data.test/feeds/live/x.json")).toBe(false);
    expect(await probe("https://data.test/feeds/live/x.json")).toEqual({ verdict: "not-ours", live: "r-a", opened: null });
    expect(asked).toHaveLength(2);
    answer = new Response("nope", { status: 503 });
    await expect(probe(`${BASE}r-a/core-aaaa.sqlite.gz`)).rejects.toThrow(`the release pointer could not be read: ${BASE}manifest.json: HTTP 503`);
  });
});

describe("(T1016 review) every opened set, and a stalled pointer", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("a path of a set the page opened before an apply is judged by that set: `replaced`, named by it", async () => {
    expect(replacedVerdict(`${BASE}r-a/regs-3-bbbb.sqlite.gz`, BASE, [A, C], C)).toBe("replaced");
    expect(replacedVerdict(`${BASE}r-a/regs-3-bbbb.sqlite.gz`, BASE, [C], C)).toBe("not-ours");
    const probe = createReplacedProbe({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, opened: () => [A, C],
      fetch: (async () => new Response(JSON.stringify(C))) as typeof fetch });
    expect(await probe(`${BASE}r-a/regs-3-bbbb.sqlite.gz`)).toEqual({ verdict: "replaced", live: "r-c", opened: "r-a" });
  });

  it("a pointer read that stalls is aborted after POINTER_MS (the line's: AbortError), and the next ask reads afresh", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let asks = 0;
    const probe = createReplacedProbe({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, opened: () => [A],
      fetch: ((_u: RequestInfo | URL, i?: RequestInit) => { asks++; return new Promise<Response>((_ok, no) => {
        i?.signal?.addEventListener("abort", () => no(new DOMException("The operation was aborted.", "AbortError"))); }); }) as typeof fetch });
    const first = probe(`${BASE}r-a/core-aaaa.sqlite.gz`).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(POINTER_MS);
    expect((await first as Error).name).toBe("AbortError");
    void probe(`${BASE}r-a/core-aaaa.sqlite.gz`).catch(() => {});
    expect(asks).toBe(2);
  });
});

describe("(T1064) a file the kept previous release names is a defect, not `replaced`", () => {
  const B = man("r-b", "t.2");
  it("the verdict is `previous` when the previous pointer names it and the live one does not", () => {
    expect(replacedVerdict(`${BASE}r-b/core-aaaa.sqlite.gz`, BASE, [B], C, B)).toBe("previous");
    // two releases behind (the previous pointer does not name it): still the known `replaced`
    expect(replacedVerdict(`${BASE}r-a/core-aaaa.sqlite.gz`, BASE, [A], C, B)).toBe("replaced");
    // no previous pointer: as before
    expect(replacedVerdict(`${BASE}r-b/core-aaaa.sqlite.gz`, BASE, [B], C, null)).toBe("replaced");
  });
  it("the probe reads manifest.previous.json: a 404 on the kept release is `previous`; no previous pointer (404) changes nothing; one that cannot be read (bad JSON, any status but 404) throws", async () => {
    const asked: string[] = [];
    let prev: Response = new Response(JSON.stringify(B));
    const probe = createReplacedProbe({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, opened: () => [B],
      fetch: (async (u: RequestInfo | URL) => { asked.push(String(u));
        return String(u).endsWith("manifest.previous.json") ? prev.clone() : new Response(JSON.stringify(C)); }) as typeof fetch });
    expect(await probe(`${BASE}r-b/core-aaaa.sqlite.gz`)).toMatchObject({ verdict: "previous", live: "r-c" });
    expect(asked).toEqual([`${BASE}manifest.json`, `${BASE}manifest.previous.json`]);
    prev = new Response("gone", { status: 404 });
    expect(await probe(`${BASE}r-b/core-aaaa.sqlite.gz`)).toMatchObject({ verdict: "replaced" });
    prev = new Response("{", { status: 200 });
    await expect(probe(`${BASE}r-b/core-aaaa.sqlite.gz`)).rejects.toThrow();
    // (review) any status but 404 is a read that failed, not "no previous": a 503 or 403 throws too
    for (const status of [503, 403, 500]) {
      prev = new Response("down", { status });
      await expect(probe(`${BASE}r-b/core-aaaa.sqlite.gz`)).rejects.toThrow(String(status));
    }
  });
});
