// (T200) the staging smoke accepts one missing file, by name, and nothing else.
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs tool
import { failedOf, notThereYet } from "./smoke-missing.mjs";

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
