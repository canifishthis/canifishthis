/**
 * (T1584) THE APP RUNS THE MAP CACHE'S ONE CLEAR. App.tsx is not loaded by any test (its module starts the whole app),
 * so its wiring is read from the source: the clear starts at module load with `reportFailure` (before the map is
 * drawn). A failure is reported only (owner 2026-12-15: "report only no toast but make sure the app will try again
 * behind the scenes"); the retry is `@app/map/map-cache`'s (its own test).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const APP = readFileSync(resolve(process.cwd(), "apps/mobile/src/App.tsx"), "utf8");

describe("T1584: the app's map cache clear", () => {
  it("starts at module load (column 0, before any component), its failure reported", () => {
    expect(APP).toMatch(/^void clearMapCacheOnce\(reportFailure\);$/m);
    expect(APP).toMatch(/^import \{ clearMapCacheOnce \} from "\.\/mapCache";$/m);
  });
});
