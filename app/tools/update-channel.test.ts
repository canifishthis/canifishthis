/**
 * (T1573) THE TEST-BED UPDATE CHANNEL IS `test` ON STAGING ONLY, from one place (`testbed/lib/update-channel.sh`). The test
 * channel reads `<origin>/test/release/manifest.json`; only staging has a `test/` prefix (deploy/staging/test-updates.mjs).
 * caught (2026-12-14, the T1563 iOS proof): build-ios-sim.sh --testbed set `test` while EXPO_PUBLIC_DATA_BASE pointed at
 * this machine's `pnpm tiles`, which answers 404 under `/test`, so the app opened no release until a proxy stripped it.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const LIB = resolve(root, "app/tools/testbed/lib/update-channel.sh");
const code = (p: string) => readFileSync(resolve(root, p), "utf8").split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
const channel = (base?: string) => {
  const env: Record<string, string> = { PATH: process.env.PATH ?? "/usr/bin:/bin" };
  if (base !== undefined) env.EXPO_PUBLIC_DATA_BASE = base;
  return execFileSync("bash", ["-c", `source "${LIB}"; testbed_channel`], { env, encoding: "utf8" }).trim();
};

describe("the test-bed update channel", () => {
  it("is `test` on staging (no base, or staging's origin with or without a slash)", () => {
    expect([channel(), channel(""), channel("https://data-staging.canifishthis.ca"),
            channel("https://data-staging.canifishthis.ca/")]).toEqual(["test", "test", "test", "test"]);
  });
  it("is live (empty) on any other origin: this machine's data server has no test/ prefix", () => {
    expect([channel("http://localhost:39217"), channel("http://10.0.2.2:39217"), channel("http://192.168.1.5:39217"),
            channel("https://data.canifishthis.ca")]).toEqual(["", "", "", ""]);
  });
  it.each(["app/tools/testbed/session.sh", "deploy/staging/build-ios-sim.sh"])(
    "%s takes its channel from the lib and names none of its own", (p) => {
      const c = code(p);
      expect(c).toMatch(/source "\$\w+\/app\/tools\/testbed\/lib\/update-channel\.sh"/);
      expect(c).toMatch(/\$\(testbed_channel\)/);
      expect(c).not.toMatch(/UPDATE_CHANNEL=test\b|CHANNEL=test\b/);
    });
});
