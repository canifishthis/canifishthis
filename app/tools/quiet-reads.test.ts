/**
 * (T1342) A QUIET READ NEVER STANDS ALONE. `useAsyncQuiet`, `useFrameViewQuiet` and `useRegsStoreQuiet` return a failure as a state
 * but do NOT report it (the view that reads the same thing is the one reporter: "one fault, one report"). A screen whose only
 * reader of something were quiet would fail without a report. They are therefore used only beside a loud read of the same thing
 * (the water screen's `ConditionsFitProvider`, the water's map view and whether the app has the water: see ALLOWED), and in the files that define them; any
 * other use fails here. A new quiet read needs a reason and an entry in ALLOWED.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const APP = fileURLToPath(new URL("..", import.meta.url));
const NAMES = /\b(useAsyncQuiet|useFrameViewQuiet|useRegsStoreQuiet)\b/;
/** the files that may name them, and why */
const ALLOWED: Record<string, string> = {
  "packages/ui/src/async.ts": "defines useAsyncQuiet",
  "packages/ui/src/regs.ts": "defines useRegsStoreQuiet; passes it to useRegsTarget",
  "packages/ui/src/frameView.ts": "defines useFrameViewQuiet",
  "packages/ui-native/src/shell/WaterModeHost.tsx": "the fit's read, beside the water views' own loud reads of the same store and frame",
  "packages/ui-native/src/water/WaterMapView.tsx": "(T1687) the part a tidal water's map frames, beside its own loud `useWaterMap` read of the same store and frame",
  "packages/ui/src/hooks/water.ts": "(T2096) `useWaterGone`, beside every water view's own loud `useWater` of the same water (one shared read); WaterGone.shell.test.tsx sees the report from each view",
};

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === "dist" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

describe("quiet reads (T1342)", () => {
  it("are named only where ALLOWED", () => {
    const found = [...walk(join(APP, "packages")), ...walk(join(APP, "tools"))]
      .filter((f) => NAMES.test(readFileSync(f, "utf8"))).map((f) => relative(APP, f)).sort();
    expect(found.filter((f) => !(f in ALLOWED))).toEqual([]);
    expect(Object.keys(ALLOWED).filter((f) => !found.includes(f))).toEqual([]);   // a stale entry is removed, not kept
  });
});
