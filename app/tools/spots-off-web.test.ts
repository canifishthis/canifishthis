/**
 * (T1423, owner 2026-12-05: "web shouldnt have parking because that is part of spots ... invisible bloat") Spots are
 * not on the shipped web. The web bundle's import graph, walked as Metro walks it (`.web` before the plain file),
 * from the app's entry through `spotParts`, must not reach the spot screens or Parking, and must hold the "Get the app"
 * notice. The store-shots build and the phone resolve the phone's `spotParts.native.ts` instead.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(__dirname, "../packages/ui-native/src");
const EXT = (web: boolean) => web ? [".web.tsx", ".web.ts", ".tsx", ".ts"] : [".native.tsx", ".native.ts", ".tsx", ".ts"];

function pick(base: string, web: boolean): string | null {
  for (const e of EXT(web)) if (existsSync(base + e)) return base + e;
  return null;
}

/** every file under SRC reached from `entry` by relative imports (type-only imports are erased and not followed) */
function graph(entry: string, web: boolean, root = SRC): Set<string> {
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    const re = /(?:^|\n)\s*(?:import|export)\s+(?!type\b)[^;]*?from\s+["'](\.[^"']+)["']|import\(\s*["'](\.[^"']+)["']\s*\)/g;
    for (const m of text.matchAll(re)) {
      const next = pick(resolve(dirname(file), (m[1] ?? m[2])!), web);
      if (next && next.startsWith(root)) walk(next);
    }
  };
  walk(entry);
  return seen;
}

const APP = resolve(__dirname, "../apps/mobile/src");

const rel = (g: Set<string>) => [...g].map((f) => f.slice(SRC.length + 1));

describe("spots are off the shipped web (T1423)", () => {
  const web = rel(graph(resolve(SRC, "Shell.tsx"), true));
  it("the web graph from the Shell (its later parts too) holds the notice and none of the spot screens or Parking", () => {
    expect(web).toContain("spotParts.web.tsx");
    expect(web).toContain("WebSpotsNotice.tsx");
    for (const gone of ["shell/SpotHost.tsx", "SpotsScreen.tsx", "directions.ts"]) expect(web, gone).not.toContain(gone);
    // no spot screen at all: nothing under spot/ (the page, folders, visits) or add/ (the capture flow). The `@app/*` data
    // layer the Shell still imports (openFolders, visitSpot, spotPins) is data, not screens, and is not walked here.
    expect(web.filter((f) => /^(spot|add)\//.test(f))).toEqual([]);
  });
  it("the phone's graph holds them (the walker sees real imports)", () => {
    const phone = rel(graph(resolve(SRC, "Shell.tsx"), false));
    expect(phone).toContain("spotParts.native.ts");
    expect(phone.some((f) => f.startsWith("spot/")) && phone.some((f) => f.startsWith("add/"))).toBe(true);
    for (const here of ["shell/SpotHost.tsx", "SpotsScreen.tsx", "add/AddSpot.tsx", "directions.ts"]) expect(phone, here).toContain(here);
  });

  // (T1423) App.tsx too: it opened the spot store, the photos and the backup on the web. Now `spotsApp.web.ts` is empty.
  it("App.tsx's web graph holds no spot state: the web `spotsApp` is empty and nothing of the spot store or photos is named", () => {
    const g = [...graph(resolve(APP, "App.tsx"), true, APP)].map((f) => f.slice(APP.length + 1));
    expect(g).toContain("spotsApp.web.ts");
    for (const gone of ["spotsApp.native.ts", "pickPhoto.web.ts", "pickPhoto.native.ts"]) expect(g, gone).not.toContain(gone);
    for (const f of ["App.tsx", "spotsApp.web.ts"]) {
      const text = readFileSync(resolve(APP, f), "utf8");
      for (const name of ["openSpots", "openPhotos", "useSpots", "syncBackupSet", "followSavedItems", "refreshSpot", "pickPhoto"])
        expect(new RegExp(`\\b${name}\\b`).test(text), `${f} names ${name}`).toBe(false);
    }
  });
});
