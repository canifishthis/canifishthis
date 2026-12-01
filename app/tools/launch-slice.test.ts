/**
 * (T741) The boot's two paint calls (packages/data/src/release/boot.ts): the phone's held-set open asks for the launch's
 * long slices (`LAUNCH_SLICE_MS`, 40 ms; T1330: every open is a launch, an update restarts the app), the web's first
 * paint keeps the default (its turns are a MessageChannel's, no timer floor). Here in tools/ because it reads the source,
 * which packages/data's own tests may not (layers.json); the behaviour half is `launchSlice.test.ts` beside boot.ts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("(T741) the boot asks for the launch slice on the phone's path only", () => {
  it("loader.paint() on the web's first paint, loader.paint({ sliceMs: LAUNCH_SLICE_MS }) on the held-set open", () => {
    // code lines only (a doc comment names `loader.paint()` too)
    const code = readFileSync(new URL("../packages/data/src/release/boot.ts", import.meta.url), "utf8").split("\n")
      .filter((l) => !/^\s*(\*|\/\/|\/\*\*)/.test(l)).join("\n");
    const calls = [...code.matchAll(/loader\.paint\(([^)]*\)?)\)/g)].map((c) => c[1]);
    expect(calls).toEqual(["", "{ sliceMs: LAUNCH_SLICE_MS }"]);
  });
});
