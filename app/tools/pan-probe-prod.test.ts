/**
 * (T1411 review) THE TEST BED'S SWITCH NEVER REACHES A PRODUCTION BUILD. EXPO_PUBLIC_PAN_PROBE=1 turns on the probes and
 * the corridor seed's links (`ui-native/src/corridors/native/bench.ts`: a corridor put in the store with no download):
 * app.config.js refuses it in a production config, build-apk.sh `--prod` unsets it as build-ios-testflight.sh does.
 * The config is spawned with only what its case sets (as `r8-config.test.ts` does).
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { minimalEnv } from "./check-built-plist.mjs";

const MOBILE = resolve(process.cwd(), "apps/mobile");
const EXPO = resolve(process.cwd(), "node_modules/.bin/expo");
// the Mapbox token is a fake, never the caller's (T1433: the output prints it)
const config = (extra: Record<string, string>) =>
  spawnSync(EXPO, ["config", "--type", "introspect", "--json"], { cwd: MOBILE, encoding: "utf8", env: { ...minimalEnv(), ...extra } });
const PROD = { EXPO_PUBLIC_APP_ENV: "production", EXPO_PUBLIC_CONTACT: "support@canifishthis.ca" };
const REFUSED = "EXPO_PUBLIC_PAN_PROBE is for test-bed builds only";

describe("(T1411 review) EXPO_PUBLIC_PAN_PROBE is never in a production build", () => {
  it("a production config with the switch is refused, named; a staging one is not refused for it", () => {
    const prod = config({ ...PROD, EXPO_PUBLIC_PAN_PROBE: "1" });
    const staging = config({ EXPO_PUBLIC_APP_ENV: "staging", EXPO_PUBLIC_PAN_PROBE: "1" });
    expect([prod.status !== 0, prod.stderr.includes(REFUSED), staging.stderr.includes(REFUSED)]).toEqual([true, true, false]);
  }, 60_000);

  it("build-apk.sh --prod unsets it, as build-ios-testflight.sh does", () => {
    const apk = readFileSync(resolve(process.cwd(), "../deploy/staging/build-apk.sh"), "utf8");
    const ios = readFileSync(resolve(process.cwd(), "../deploy/staging/build-ios-testflight.sh"), "utf8");
    expect([/if \[\[ -n \$PROD \]\]; then [^\n]*unset [^\n]*EXPO_PUBLIC_PAN_PROBE/.test(apk), /unset [^\n]*EXPO_PUBLIC_PAN_PROBE/.test(ios)])
      .toEqual([true, true]);
  });
});
