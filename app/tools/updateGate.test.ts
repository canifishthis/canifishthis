import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// (T1064 item 2) App.tsx is too heavy to render in a unit test, so this reads the wiring: the update service is made with
// the app's own version on every platform, the web included, so a release asking for a newer app is not applied in-session.
describe("(T1064) the web gates the in-session apply of a release on its app version", () => {
  it("createUpdateService gets APP_VERSION, never null on the web", () => {
    const src = readFileSync(join(__dirname, "..", "apps", "mobile", "src", "App.tsx"), "utf8");
    const at = src.indexOf("createUpdateService({");
    expect(at).toBeGreaterThan(-1);
    const call = src.slice(at, src.indexOf("feeds: [", at));
    expect(call).toMatch(/^\s*appVersion: APP_VERSION,$/m);
    expect(call).not.toMatch(/appVersion:[^\n]*\bnull\b/);
  });
});
