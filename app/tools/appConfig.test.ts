// @vitest-environment node
/** T1163: the app config declares the background modes, usage strings and privacy reasons the built plist is checked for. */
import { rmSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs tool
import { bareProject, expectedFromConfig, minimalEnv } from "./check-built-plist.mjs";
import app from "../apps/mobile/app.json";

describe("the app config", () => {
  const project = bareProject();   // the config as an installed app has it: no ios/ or android/ folder, no build variables
  afterAll(() => rmSync(project, { recursive: true, force: true }));
  const e = expectedFromConfig(minimalEnv(), project) as { modes: string[]; identifiers: string[]; strings: Record<string, string> };
  it("declares background fetch, processing and remote notifications, and the task identifier", () => {
    expect([...e.modes].sort()).toEqual(["fetch", "processing", "remote-notification"]);
    expect(e.identifiers).toEqual(["com.expo.modules.backgroundtask.processing"]);
  });
  it("declares the camera, photo and location usage strings, whole", () => {
    expect(e.strings).toEqual({
      NSLocationWhenInUseUsageDescription: "Allow Can I Fish This? to show where you are on the map and to pin a spot where you are standing. It uses your location only while the app is open. If you save a spot, its place, rounded to about 1 km, goes to a weather service.",
      NSPhotoLibraryUsageDescription: "Allow Can I Fish This? to add your photos to a spot you saved, or one to your answer about a river. Only the one in your answer is sent, when you press Send.",
      NSCameraUsageDescription: "Allow Can I Fish This? to take a photo for a spot you saved, or for your answer about a river. Only the one in your answer is sent, when you press Send.",
    });
  });
  it("lists the plugins that add the modes, and the disk-space privacy reason", () => {
    const names = app.expo.plugins.map((p) => (Array.isArray(p) ? p[0] : p));
    expect(names).toEqual(expect.arrayContaining(["expo-background-task", "expo-notifications", "expo-location", "expo-image-picker"]));
    const disk = app.expo.ios.privacyManifests.NSPrivacyAccessedAPITypes.find((t) => t.NSPrivacyAccessedAPIType === "NSPrivacyAccessedAPICategoryDiskSpace");
    expect(disk?.NSPrivacyAccessedAPITypeReasons).toEqual(["E174.1"]);
  });
});
