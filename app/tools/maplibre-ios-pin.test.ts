/**
 * (T1326, owner 2026-11-29) EVERY iPHONE BUILD SHIPS ONE PINNED MAPLIBRE iOS RELEASE (app/tools/maplibre-ios/pin.env). The pin
 * is named once; the app config hands it to the binding, the TestFlight script refuses a Podfile or an archive that names
 * another, and the Android guard stands aside only for the Info.plist check's own config read. No native build needed.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM tool, no types
import { resolvedProblem } from "./check-resolved-maplibre.mjs";

const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const code = (p: string) => read(p).split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
const req = createRequire(import.meta.url);

function pin(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of read("app/tools/maplibre-ios/pin.env").split("\n")) {
    if (/^\s*(#|$)/.test(line)) continue;
    const m = /^([A-Z_]+)=(\S+)$/.exec(line);
    if (!m) throw new Error(`pin.env: not KEY=value: ${line}`);
    out[m[1]] = m[2];
  }
  return out;
}

describe("maplibre-ios/pin.env", () => {
  const p = pin();
  it("names one release and its tag's full commit", () => {
    expect(Object.keys(p).sort()).toEqual(["MLN_IOS_COMMIT", "MLN_IOS_VERSION"]);
    expect(p.MLN_IOS_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(p.MLN_IOS_COMMIT).toMatch(/^[0-9a-f]{40}$/);
  });
  it("says why a release tag and when to move", () => {
    const t = read("app/tools/maplibre-ios/pin.env");
    expect(t).toMatch(/WHY A RELEASE TAG, NOT THE ANDROID COMMIT/);
    expect(t).toMatch(/WHEN TO MOVE/);
    expect(t).toMatch(/9cf8446d/);
  });
});

describe("the app config hands the pin to the binding", () => {
  const config = req("../apps/mobile/app.config.js");
  const maplibre = (plugins: unknown[]) => (plugins as unknown[][]).find((x) => Array.isArray(x) && x[0] === "@maplibre/maplibre-react-native")!;
  it("sets ios.nativeVersion to the pin and keeps the Android props", () => {
    const out = config({ config: { plugins: [["@maplibre/maplibre-react-native", { android: { nativeVariant: "vulkan" } }]] } });
    expect(maplibre(out.plugins)[1]).toEqual({ android: { nativeVariant: "vulkan" }, ios: { nativeVersion: pin().MLN_IOS_VERSION } });
  });
});

describe("build-ios-testflight.sh holds the iPhone to the pin", () => {
  const sh = code("deploy/staging/build-ios-testflight.sh");
  it("sources the pin and refuses a Podfile and an archive that name another", () => {
    expect(sh).toMatch(/source app\/tools\/maplibre-ios\/pin\.env/);
    expect(sh).toMatch(/grep -qF .*MLRN_NATIVE_VERSION = .*\$MLN_IOS_VERSION.* ios\/Podfile/);
    expect(sh).toMatch(/check-resolved-maplibre\.mjs" "\$RESOLVED" "\$MLN_IOS_VERSION" "\$MLN_IOS_COMMIT" \|\| exit 1/);
    expect(sh).toMatch(/no Package\.resolved under/);
  });
  it("never sets the Android-only MLN_LOCAL_MAVEN, and keeps pipefail", () => {
    expect(sh).not.toMatch(/MLN_LOCAL_MAVEN/);
    expect(sh).toMatch(/set -euo pipefail/);
  });
  it("still runs the distribute step it documents", () => {
    expect(sh).toMatch(/testflight-distribute\.mjs" --version/);
  });
});

describe("resolvedProblem", () => {
  const resolved = (version: string, n = 1) => ({
    pins: Array.from({ length: n }, () => ({ location: "https://github.com/maplibre/maplibre-gl-native-distribution", state: { version, revision: "x" } })),
  });
  it("passes the pinned version only", () => {
    expect(resolvedProblem(resolved("7.1.0"), "7.1.0")).toBeNull();
    expect(resolvedProblem(resolved("6.31.0"), "7.1.0")).toMatch(/6\.31\.0, not the pinned 7\.1\.0/);
  });
  it("fails on no pin, two pins, or an unreadable shape", () => {
    expect(resolvedProblem({ pins: [] }, "7.1.0")).toMatch(/0 maplibre-gl-native-distribution pins/);
    expect(resolvedProblem(resolved("7.1.0", 2), "7.1.0")).toMatch(/2 maplibre-gl-native-distribution pins/);
    expect(resolvedProblem(null, "7.1.0")).toMatch(/0 maplibre/);
  });
});

describe("the Android pin guard", () => {
  const guard = req("../apps/mobile/plugins/with-pinned-maplibre.js");
  it("stands aside only for the Info.plist check's own read", () => {
    expect(guard.READ_ONLY_REASON).toBe("ios-built-plist-check");
    expect(read("app/tools/check-built-plist.mjs")).toMatch(/CANIFISHTHIS_CONFIG_READ_ONLY: "ios-built-plist-check"/);
    expect(code("app/apps/mobile/plugins/with-pinned-maplibre.js")).toMatch(/CANIFISHTHIS_CONFIG_READ_ONLY === READ_ONLY_REASON\) return c/);
  });
});
