/**
 * (T1765) GOOGLE PLAY'S UPDATE DOES NOT RESTART THE APP BY ITSELF. expo-in-app-updates 0.13.0 calls `completeUpdate()` the
 * moment the download ends, over a visit being typed. The patch takes that call out (the app is told and picks the moment,
 * `@app/ui` `useAppUpdate`), tells the app of a failed update too, and lets the check say that a downloaded one still waits.
 * Read from the INSTALLED package, so a version bump that drops the patch fails here. The device proof is phone test 36.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const kt = readFileSync(resolve(__dirname, "../node_modules/expo-in-app-updates/android/src/main/java/expo/modules/inappupdates/ExpoInAppUpdatesModule.kt"), "utf8");
/** the code without its comments, its spaces as one */
const code = kt.replace(/\/\/.*$/gm, "").replace(/\s+/g, " ");

describe("(T1765) the expo-in-app-updates patch", () => {
  it("nothing installs a downloaded update but startUpdate, which the app calls", () => {
    expect(code.match(/\bcompleteUpdate\(\)/g)).toBeNull();
    expect(code.match(/requestCompleteUpdate\(\)/g)).toEqual(["requestCompleteUpdate()"]);
  });
  it("a downloaded and a failed update are told", () => {
    expect(code).toContain('InstallStatus.DOWNLOADED -> { sendEvent(EVENT_UPDATE_DOWNLOADED, mapOf("readyToInstall" to true)) }');
    expect(code).toContain('InstallStatus.FAILED -> { sendEvent(EVENT_UPDATE_CANCELLED, mapOf("reason" to "The update failed")) redirectToStore() }');
    expect(code).toContain('else -> { sendEvent(EVENT_UPDATE_CANCELLED, mapOf("reason" to "The update failed")) redirectToStore() }');
  });
  it("every answer of the check says whether a downloaded update waits", () => {
    expect(code).toContain('val downloaded = "downloaded" to (info.installStatus() == InstallStatus.DOWNLOADED)');
    expect(code).toContain('mapOf( "updateAvailable" to true, downloaded,');
    expect(code).toContain('mapOf("updateAvailable" to true, "updateInProgress" to true, downloaded)');
    expect(code).toContain('mapOf("updateAvailable" to false, downloaded)');
  });
});
