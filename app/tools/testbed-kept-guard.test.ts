/**
 * (T1433 step 2 review) The kept Mapbox emulator is the test bed's default and takes no fresh install: a scenario that
 * makes a clean app is refused before it runs (`testbed/lib/kept-guard.mjs`), with the way out; on any other device the
 * guard says nothing.
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { NEEDS_FRESH, keptRefusal } from "./testbed/lib/kept-guard.mjs";

const SCEN = resolve(__dirname, "testbed/scenarios");

describe("(T1433) a fresh-install scenario on the kept device", () => {
  it("is refused on the kept emulator, naming the scenarios and another device", () => {
    const no = keptRefusal(["map-bottom", "install", "trout-table"], { TESTBED_KEPT_DEVICE: "n1_pixel_mapbox" });
    expect(no).toMatch(/^install, trout-table need a fresh install .* kept device n1_pixel_mapbox .* TESTBED_AVD=n1_pixel/);
  });
  it("is quiet on another device, for scenarios that need none, and with memory's clear turned off", () => {
    expect([
      keptRefusal(["install", "bg-install", "memory"], {}),
      keptRefusal(["map-bottom", "regs-open", "offline"], { TESTBED_KEPT_DEVICE: "n1_pixel_mapbox" }),
      keptRefusal(["memory"], { TESTBED_KEPT_DEVICE: "n1_pixel_mapbox", MEMORY_CLEAR: "0" }),
    ]).toEqual([null, null, null]);
    expect(keptRefusal(["memory"], { TESTBED_KEPT_DEVICE: "n1_pixel_mapbox" })).toMatch(/MEMORY_CLEAR=0/);
  });
  it("lists exactly the scenarios whose code makes a clean app", () => {
    const calls = readdirSync(SCEN).filter((f) => f.endsWith(".mjs"))
      .filter((f) => /\bcleanApp\(\)/.test(readFileSync(resolve(SCEN, f), "utf8"))).map((f) => f.replace(/\.mjs$/, "")).sort();
    expect(Object.keys(NEEDS_FRESH).sort()).toEqual(calls);
  });
  it("the runner asks the guard before any scenario runs", () => {
    const run = readFileSync(resolve(__dirname, "testbed/run.mjs"), "utf8");
    expect(run.indexOf("keptRefusal(want)")).toBeGreaterThan(0);
    expect(run.indexOf("keptRefusal(want)")).toBeLessThan(run.indexOf("const run = {"));
  });
});
