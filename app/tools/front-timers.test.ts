/**
 * T1402 — SHARED UI CODE REPEATS WORK ONLY THROUGH `frontInterval` (packages/ui/src/frontTimer.ts), which stops while the
 * app is in the background. Android ended the app (production kind `2dc5e89461ea7cdd`, "EXCESSIVE CPU USAGE … limit=2")
 * for the CPU the shared UI's polls used there. A bare `setInterval` in packages/ui/src keeps running in the background.
 * Here, not beside frontTimer.ts: packages/ui may not import node (tools/check-boundaries.mjs).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const UI = new URL("../packages/ui/src/", import.meta.url).pathname;
// feedVersion.ts's gauge beat stops on `onAppInactive` itself (T1205) and re-judges at every return, due or not
const OWN_GATE = new Set(["feedVersion.ts"]);
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(join(dir, e.name)).map((f) => join(e.name, f))
    : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [e.name] : []);

describe("shared UI code repeats work only through frontInterval (T1402)", () => {
  it("the scan reads the package", () => {
    expect(files(UI)).toContain("frontTimer.ts");
  });
  it("no bare setInterval in packages/ui/src", () => {
    const bare = files(UI).filter((f) => !OWN_GATE.has(f) && /\bsetInterval\s*\(/.test(readFileSync(join(UI, f), "utf8")));
    expect(bare).toEqual([]);
  });
});
