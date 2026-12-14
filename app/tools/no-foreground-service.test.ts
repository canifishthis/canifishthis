/**
 * (T1549) THE APP HAS NO FOREGROUND SERVICE. Play refused a build that declared one without the form; the owner chose
 * to drop it (2026-12-14: "lets switch it please. older phones can just have the download resume when phone opens").
 * A satellite download is a user-initiated data transfer job (Android 14+). These pins fail if a service, a
 * foreground-service permission or the old class comes back in the module's manifest or the prebuild plugin. The merged
 * manifest of a release build is checked by hand at each release (the plugin's removal lines make it hold).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error -- plain CommonJS run by `expo prebuild` (no types)
import { setManifest, PERMISSIONS, SERVICES } from "../apps/mobile/plugins/with-no-foreground-services.js";

const mod = resolve(__dirname, "../apps/mobile/modules/bg-download/android/src/main");
const manifest = readFileSync(resolve(mod, "AndroidManifest.xml"), "utf8");
const job = readFileSync(resolve(mod, "java/ca/canifishthis/bgdownload/CorridorDownloadJob.kt"), "utf8");
const app = JSON.parse(readFileSync(resolve(__dirname, "../apps/mobile/app.json"), "utf8")).expo;

describe("bg-download manifest (T1549)", () => {
  it("declares no foreground-service permission and no foregroundServiceType", () => {
    expect(manifest).not.toMatch(/FOREGROUND_SERVICE/);
    expect(manifest).not.toMatch(/foregroundServiceType/);
  });
  it("declares the user-initiated job permission and the job service bound by the system only", () => {
    expect(manifest).toMatch(/android\.permission\.RUN_USER_INITIATED_JOBS/);
    expect(manifest).toMatch(/<service android:name="ca\.canifishthis\.bgdownload\.CorridorDownloadJob"[^>]*android:permission="android\.permission\.BIND_JOB_SERVICE"/);
  });
});

describe("CorridorDownloadJob (T1549)", () => {
  it("is scheduled as a user-initiated job with a network constraint, on Android 14+ only", () => {
    expect(job).toMatch(/\.setUserInitiated\(true\)/);
    expect(job).toMatch(/\.setRequiredNetworkType\(/);
    expect(job).toMatch(/SDK_INT < 34\) return false/);
  });
  it("shows the bar through the job's own notification, and the end cancels the job", () => {
    expect(job).toMatch(/setNotification\(params, Notices\.ONGOING_ID/);
    expect(job).toMatch(/scheduler\(ctx\)\.cancel\(JOB_ID\)/);
    expect(job).toMatch(/jobFinished\(p, false\)/);
  });
  it("is started again, whatever the stop reason, only while a download is on, and says so when its time ran out, and starts nothing in the foreground", () => {
    expect(job).not.toMatch(/startForeground|ForegroundService|ServiceCompat/);
    expect(job).toMatch(/STOP_REASON_TIMEOUT && wanted\)/);
    expect(job).toMatch(/Notices\.end\(this, Notices\.timeoutTitle\(this\)/);
    expect(job).toMatch(/\n {4}wanted {3}\/\/ started again only while a download is on/);   // any stop reason: a network drop too
  });
  it("tells the system how far the transfer is, as the system asks of a data transfer", () => {
    expect(job).toMatch(/updateTransferredNetworkBytes\(p, /);
    expect(job).toMatch(/setEstimatedNetworkBytes\(ESTIMATE_BYTES/);
  });
  it("no old service class is left", () => {
    expect(() => readFileSync(resolve(mod, "java/ca/canifishthis/bgdownload/CorridorDownloadService.kt"))).toThrow();
  });
});

describe("with-no-foreground-services (T1549)", () => {
  it("is a plugin of the app", () => expect(app.plugins).toContain("./plugins/with-no-foreground-services"));

  it("removes every foreground-service permission and the library services with a foreground type, once", () => {
    const libs = { $: { "android:name": "x" } };
    const once = setManifest({ $: {}, "uses-permission": [libs, { $: { "android:name": "android.permission.FOREGROUND_SERVICE" } }], application: [{ service: [libs] }] });
    expect(once.$["xmlns:tools"]).toBe("http://schemas.android.com/tools");
    const perms = once["uses-permission"].filter((p: { $: Record<string, string> }) => p.$["tools:node"] === "remove").map((p: { $: Record<string, string> }) => p.$["android:name"]);
    expect(perms).toEqual(PERMISSIONS);
    expect(PERMISSIONS).toEqual(expect.arrayContaining(["android.permission.FOREGROUND_SERVICE", "android.permission.FOREGROUND_SERVICE_DATA_SYNC"]));
    const svc = once.application[0].service.filter((s: { $: Record<string, string> }) => s.$["tools:node"] === "remove").map((s: { $: Record<string, string> }) => s.$["android:name"]);
    expect(svc).toEqual(SERVICES);
    expect(once["uses-permission"]).toContain(libs);
    expect(once.application[0].service).toContain(libs);
    // prebuild runs twice: the second pass adds nothing
    const twice = setManifest(JSON.parse(JSON.stringify(once)));
    expect(twice["uses-permission"]).toHaveLength(once["uses-permission"].length);
    expect(twice.application[0].service).toHaveLength(once.application[0].service.length);
  });
});
