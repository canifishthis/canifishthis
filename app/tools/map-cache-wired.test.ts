/**
 * (T1584) THE APP RUNS THE MAP CACHE'S ONE CLEAR AND SAYS ITS FAILURE. App.tsx is not loaded by any test (its module
 * starts the whole app), so its wiring is read from the source: the clear starts at module load with `reportFailure`
 * (before the map is drawn), and a failure is said on the app's toast in `MAP_CACHE_FAILED`'s words.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MAP_CACHE_FAILED } from "@app/core";

const APP = readFileSync(resolve(process.cwd(), "apps/mobile/src/App.tsx"), "utf8");

describe("T1584: the app's map cache clear", () => {
  it("starts at module load (column 0, before any component), its failure reported", () => {
    expect(APP).toMatch(/^const MAP_CACHE = clearMapCacheOnce\(reportFailure\);$/m);
    expect(APP).toMatch(/^import \{ clearMapCacheOnce \} from "\.\/mapCache";$/m);
  });
  it("says a failure on the toast", () => {
    expect(APP).toMatch(/MAP_CACHE\.then\(\(failed\) => \{ if \(failed && live\) setToast\(MAP_CACHE_FAILED\); \}\)/);
    expect(MAP_CACHE_FAILED).toBe("Could not free the map's old storage. The app will try again next time.");
  });
});
