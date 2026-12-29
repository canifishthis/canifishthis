/**
 * (T1465) THE WEB CARRIES THE APP'S VERSION INTO ITS TWO GATES: what `src/gates.ts` returns (App.tsx calls it for the
 * feed gate and the boot's options) is tested for behaviour, web and phone alike. The gates' own rules are tested in
 * `core/feedGate.test.ts`, `feed/gate.test.ts` and `release-boot.test.ts` (the web's boot refuses a newer release).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FeedNeedsNewerApp, resolveAppVersion } from "@app/core";
import { appFeedGate, bootGate } from "../apps/mobile/src/gates";

const APP = resolveAppVersion({ version: "1.0.0" });

describe("T1465: the web's feed gate and boot gate", () => {
  it("the boot is given the app's version on the web and on a phone", () => {
    expect(bootGate(APP, null)).toEqual({ appVersion: APP });
    const f = (async () => new Response("")) as typeof fetch;
    expect(bootGate(APP, f)).toEqual({ fetch: f, appVersion: APP });
  });
  it("the feed gate refuses an index stamped for a newer app and passes one for this app", () => {
    const g = appFeedGate(APP);
    expect(() => g.check({ minAppVersion: "1.0.1" }, "gauges")).toThrow(FeedNeedsNewerApp);
    expect(g.needs()).toBe("1.0.1");
    expect(() => g.check({ minAppVersion: "1.0.0" }, "gauges")).not.toThrow();
    expect(g.needs()).toBeNull();
  });
  it("App.tsx builds both through gates.ts, with no web exception", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/mobile/src/App.tsx"), "utf8");
    expect(src).toContain("appFeedGate(APP_VERSION)");
    expect(src).toMatch(/\.\.\.bootGate\(APP_VERSION, WEB \? null : DATA_FETCH\)/);
    expect(src).not.toContain("EXPO_PUBLIC_RELEASE_GATE");
  });
  it("(T1698) a tapped flow alert hands its gauge on, not only its water", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/mobile/src/useLinks.ts"), "utf8");
    expect(src).toContain('onTap((d) => { if (d.kind === "stocking") onStockingAlert(); const a = askOfAlert(d); if (a) { tapArrived(); setAsk(numbered(a)); } })');
  });
  it("(T1692) the update checks are given up in time, so a check that hangs never stops the next ones", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/mobile/src/App.tsx"), "utf8");
    expect(src).toContain("const CHECK_FETCH = timedFetch(DATA_FETCH);");
    expect(src).toMatch(/useUpdates\(\{[^}]*?\bcheckFetch: CHECK_FETCH, dataFetch: DATA_FETCH,/s);
    expect(readFileSync(resolve(process.cwd(), "apps/mobile/src/useUpdates.ts"), "utf8")).toMatch(/createUpdateService\(\{[^}]*?\bfetch: checkFetch,/s);
  });
  it("(T1795) the first download's questions are the phone's alone; the updates are told which one this is", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/mobile/src/App.tsx"), "utf8");
    expect(src).toContain("useFirstDownload({ phone: !WEB, ");
    expect(src).toMatch(/useUpdates\(\{\s*web: WEB,/);
  });
  it("the web's boot screen for a too-old app says the reload words and reloads the page", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/mobile/src/App.tsx"), "utf8");
    expect(src).toMatch(/WEB && tooOld \? \(\s*<ErrorState[^>]*message=\{WEB_RELOAD_WORDS\.line\}\s*onRetry=\{reloadPage\}\s*retryLabel=\{WEB_RELOAD_WORDS\.button\}/);
  });
});
