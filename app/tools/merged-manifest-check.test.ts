/**
 * (T1549) The release build's gate on the MERGED manifest (tools/merged-manifest-check.mjs, run by build-apk.sh after Gradle):
 * a foreground-service permission or a service type a library adds later stops the build. WorkManager's typeless
 * SystemForegroundService is not one (no foregroundServiceType attribute), so it passes.
 */
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { afterAll, describe, expect, it } from "vitest";

const TOOL = resolve(__dirname, "merged-manifest-check.mjs");
const scratch: string[] = [];
function run(xml: string | null) {
  const dir = mkdtempSync(join(tmpdir(), "mmc-")); scratch.push(dir);
  if (xml !== null) {
    const d = join(dir, "app/build/intermediates/merged_manifests/release/processReleaseManifest");
    mkdirSync(d, { recursive: true }); writeFileSync(join(d, "AndroidManifest.xml"), xml);
  }
  return spawnSync("node", [TOOL, dir], { encoding: "utf8" });
}
afterAll(() => { for (const d of scratch) rmSync(d, { recursive: true, force: true }); });

describe("merged-manifest-check (T1549)", () => {
  it("passes a manifest with the job permission and WorkManager's typeless foreground service", () => {
    const r = run(`<manifest><uses-permission android:name="android.permission.RUN_USER_INITIATED_JOBS"/><application>
      <service android:name="androidx.work.impl.foreground.SystemForegroundService" android:exported="false"/></application></manifest>`);
    expect([r.status, r.stdout]).toEqual([0, expect.stringContaining("ok")]);
  });
  it("fails on a FOREGROUND_SERVICE permission, naming the line", () => {
    const r = run(`<manifest><uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC"/></manifest>`);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/FOREGROUND_SERVICE_DATA_SYNC/);
  });
  it("fails on a service with a foregroundServiceType", () => {
    expect(run(`<manifest><application><service android:foregroundServiceType="location" android:name="x"/></application></manifest>`).status).toBe(1);
  });
  it("a commented-out one is not read; no manifest at all is an error, not a pass", () => {
    expect(run(`<manifest><!-- FOREGROUND_SERVICE --></manifest>`).status).toBe(0);
    expect(run(null).status).toBe(2);
  });
  it("build-apk.sh runs it after both Gradle builds", () => {
    const sh = readFileSync(resolve(process.cwd(), "../deploy/staging/build-apk.sh"), "utf8");
    expect((sh.match(/^\s*fgs_check \|\|/gm) ?? []).length).toBe(2);
  });
});
