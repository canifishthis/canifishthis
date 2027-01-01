// (T200) the staging smoke accepts one missing file, by name; (T1493) and a release file the app cancelled itself, once the same file
// came in whole. Nothing else.
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs tool
import { failedAfterRefetch, failedOf, notThereYet } from "./smoke-missing.mjs";

const HOST = "https://data.example.ca";
const STOCKING = `${HOST}/feeds/stocking/index.json`;

describe("the smoke's failed requests", () => {
  it("a stocking list that is not there yet is no failure", () => {
    for (const url of [STOCKING, `${STOCKING}?t=1`]) {
      expect(failedOf([{ url, status: 404 }])).toEqual([]);
      expect(notThereYet({ url, status: 404 })).toBe(true);
    }
    expect(notThereYet({ url: STOCKING, status: 200 })).toBe(false);
  });

  it("the same file refused, broken or cut off is one", () => {
    for (const r of [{ url: STOCKING, status: 403 }, { url: STOCKING, status: 500 }, { url: STOCKING, failed: "net::ERR_FAILED" }, { url: STOCKING, status: 404, failed: "net::ERR_FAILED" }])
      expect(failedOf([r])).toEqual([r]);
  });

  it("any other missing file is one", () => {
    for (const path of ["feeds/dfo/index.json", "runtiming/index.json", "feeds/stocking/index.jsonx", "feeds/stocking/other.json", "x/feeds/stocking/index.json", "a?u=/feeds/stocking/index.json"]) {
      const r = { url: `${HOST}/${path}`, status: 404 };
      expect(failedOf([r])).toEqual([r]);
    }
    expect(failedOf([{ url: `${HOST}/runtiming/index.json`, status: 200 }])).toEqual([]);
  });
});

describe("a release file the app cancelled itself", () => {
  const FILE = `${HOST}/release/r-320ad7c78d1a/water-2-5ce5e5376a64.sqlite.gz`;
  const base = { url: FILE, method: "GET", range: null, bytes: null, status: 200, at: 1000, doneAt: 3000 };
  const cut = { ...base, failed: "net::ERR_ABORTED", canceled: true };
  const whole = { ...base, bytes: 1234 };

  it("is no failure once the same file came in whole after it", () => {
    expect(failedOf([cut, whole])).toEqual([]);
    expect(failedOf([{ ...cut, status: null }, whole])).toEqual([]);   // stopped before the answer's first line
    expect(failedOf([cut, { ...cut }, whole])).toEqual([]);            // stopped twice, then whole
  });

  it("is one with no whole file after it", () => {
    const other = { ...whole, url: FILE.replace("water-2", "regs-2") };
    for (const after of [[], [other], [{ ...base }], [{ ...base, status: null }], [{ ...whole, status: 404 }], [{ ...whole, status: 206, range: "bytes=0-9" }],
                         [{ ...base, failed: "net::ERR_FAILED" }], [{ ...whole, method: "HEAD" }]])
      expect(failedOf([cut, ...after])).toContain(cut);
    expect(failedOf([whole, cut])).toEqual([cut]);                     // the whole one came first
    expect(failedOf([cut, whole, { ...cut, bytes: 1 }])).toHaveLength(1);   // stopped again after it
  });

  it("any other failed download is one, whole file after it or not", () => {
    for (const r of [{ ...cut, canceled: false }, { ...cut, canceled: undefined }, { ...cut, failed: "net::ERR_CONNECTION_RESET" }, { ...cut, failed: "net::ERR_FAILED" },
                     { ...cut, status: 500 }, { ...cut, status: 404 }, { ...cut, method: "POST" }, { ...cut, range: "bytes=0-9" },
                     { ...cut, doneAt: 21_000 }, { ...cut, doneAt: undefined }])   // stalled for 20 s: the app stopped it, but not for a reader
      expect(failedOf([r, whole])).toEqual([r]);
    for (const url of [`${HOST}/tiles/v1/bc.pmtiles`, `${HOST}/feeds/dfo/index.json`, `${HOST}/release/r-320ad7c78d1a/manifest.json`, `${HOST}/app.js`, `${HOST}/a?u=/release/r-320ad7c78d1a/x.gz`])
      expect(failedOf([{ ...cut, url }, { ...whole, url }])).toEqual([{ ...cut, url }]);
  });

  it("waits for the whole file, and only for that", async () => {
    const seen: object[] = [cut];
    setTimeout(() => seen.push(whole), 30);
    expect(await failedAfterRefetch(() => seen, { ms: 2000, every: 5 })).toEqual([]);
    expect(await failedAfterRefetch(() => [cut], { ms: 30, every: 5 })).toEqual([cut]);
    const broken = { ...base, failed: "net::ERR_FAILED" };
    const t0 = Date.now();
    expect(await failedAfterRefetch(() => [broken], { ms: 2000, every: 5 })).toEqual([broken]);
    expect(Date.now() - t0).toBeLessThan(1000);
  });
});
