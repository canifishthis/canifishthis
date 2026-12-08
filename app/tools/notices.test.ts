/**
 * (T1100) THE OPEN-SOURCE LIST CANNOT GO STALE: the generator reads the lockfile and the installed packages; a committed list or
 * text that differs fails (`pnpm notices` is the same check in `pnpm check`). Here its parts: the lockfile reader, the failures
 * (no guess, no silent fallback, W46), and that every text is served by the site build.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NOTICES } from "../packages/core/src/notices.generated";
import { build, lockedDependencies } from "./build-notices.mjs";

const APP = fileURLToPath(new URL("..", import.meta.url));

describe("the lockfile reader", () => {
  const lock = ["lockfileVersion: '9.0'", "", "importers:", "", "  .:", "    devDependencies:", "      vitest:", "        specifier: 1", "        version: 1.0.0",
    "", "  apps/mobile:", "    dependencies:", "      '@app/core':", "        specifier: workspace:*", "        version: link:../../packages/core",
    "      '@expo/x':", "        specifier: 1.2.3", "        version: 1.2.3(react@19)", "      expo:", "        specifier: ^1", "        version: 1.4.0",
    "    devDependencies:", "      typescript:", "        specifier: 5", "        version: 5.9.3", "", "packages:", "", "  foo@1:", "    resolution: {}"].join("\n");
  it("takes each shipped dependency's name and version, not workspace links, dev tools or the packages section", () => {
    expect(lockedDependencies(lock)).toEqual({ ".": {}, "apps/mobile": { "@expo/x": "1.2.3", expo: "1.4.0" } });
  });
  it("refuses a lockfile with no importers", () => {
    expect(() => lockedDependencies("lockfileVersion: '9.0'\n")).toThrow(/importers/);
  });
});

describe("the committed list is the lockfile's now (the check `pnpm notices` runs)", () => {
  it("matches what the lockfile and the installed packages give, text for text", () => {
    const { ts, texts } = build();
    expect(readFileSync(join(APP, "packages/core/src/notices.generated.ts"), "utf8")).toBe(ts);
    expect(readdirSync(join(APP, "LICENSES/packages")).sort()).toEqual([...texts.keys()].sort());
    for (const [f, t] of texts) expect(readFileSync(join(APP, "LICENSES/packages", f), "utf8"), f).toBe(t);
  });
  it("every row has a licence text file with words in it", () => {
    for (const n of NOTICES) {
      const f = join(APP, "LICENSES/packages", `${n.slug}.txt`);
      expect(existsSync(f), n.name).toBe(true);
      expect(readFileSync(f, "utf8").length, n.name).toBeGreaterThan(200);
    }
  });
  it("the three packages with no licence file: upstream texts as they are, and the standard MIT text with its holder", () => {
    const text = (slug: string) => readFileSync(join(APP, "LICENSES/packages", `${slug}.txt`), "utf8");
    for (const slug of ["pmtiles", "protomaps__basemaps"])
      expect(text(slug), slug).toBe(readFileSync(join(APP, "tools/notices-upstream", `${slug}.txt`), "utf8"));
    expect(text("expo-in-app-updates").startsWith("MIT License\n\nCopyright (c) SohelIslamImran\n")).toBe(true);
  });
});
