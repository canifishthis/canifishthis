import { describe, expect, it } from "vitest";
import { trimTrailingSlashes } from "./trimSlash";

describe("trimTrailingSlashes (T1527)", () => {
  it.each([["https://x.test/a/", "https://x.test/a"], ["https://x.test/a///", "https://x.test/a"], ["a", "a"], ["", ""],
           ["///", ""], ["/a/b", "/a/b"], ["a//b/", "a//b"]])("%j -> %j, as the regex gave it", (s, want) => {
    expect(trimTrailingSlashes(s)).toBe(want);
    expect(trimTrailingSlashes(s)).toBe(s.replace(/\/+$/, ""));
  });
  it("is linear: a long run of slashes inside is not a slow input", () => {
    const t = Date.now();
    trimTrailingSlashes("/".repeat(200_000) + "x");
    expect(Date.now() - t).toBeLessThan(200);
  });
});
