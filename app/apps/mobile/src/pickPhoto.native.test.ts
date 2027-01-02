/** What the phone's picker and camera hand back, and (T2087) the photos Android still holds after it ended the app under them. */
import { describe, expect, it, vi } from "vitest";

const held = vi.hoisted(() => ({ value: null as unknown, asked: [] as [string, { allowsMultipleSelection?: boolean }][] }));
vi.mock("expo-image-picker", () => ({
  getPendingResultAsync: async () => held.value,
  requestCameraPermissionsAsync: async () => ({ granted: true }),
  launchImageLibraryAsync: async (o: object) => { held.asked.push(["library", o]); return held.value; },
  launchCameraAsync: async (o: object) => { held.asked.push(["camera", o]); return held.value; },
}));
const TWO = { canceled: false, assets: [{ uri: "file:///cache/a.jpg", mimeType: "image/jpeg" }, { uri: "file:///cache/b.jpg" }] };

describe("pendingPhoto (T2087)", () => {
  it("is the photos, or none where none is held or the picker was closed; what the picker says went wrong is thrown", async () => {
    const { pendingPhoto } = await import("./pickPhoto.native");
    const ask = (value: unknown) => { held.value = value; return pendingPhoto(); };
    expect(await ask(null)).toEqual([]);
    expect(await ask({ canceled: true, assets: null })).toEqual([]);
    expect(await ask(TWO)).toEqual([{ uri: "file:///cache/a.jpg", mimeType: "image/jpeg", fileName: null }, { uri: "file:///cache/b.jpg", mimeType: null, fileName: null }]);
    await expect(ask({ code: "ERR", message: "no file" })).rejects.toThrow("no file");
  });
});

describe("pickPhoto (T2121)", () => {
  it("the library may give several, the camera takes one; closed without a choice is none", async () => {
    const { pickPhoto } = await import("./pickPhoto.native");
    held.value = TWO;
    expect((await pickPhoto("library")).map((p) => p.uri)).toEqual(["file:///cache/a.jpg", "file:///cache/b.jpg"]);
    held.value = { canceled: true, assets: null };
    expect(await pickPhoto("camera")).toEqual([]);
    await pickPhoto("library", true);   // (T2171) one alone
    expect(held.asked.map(([from, o]) => [from, o.allowsMultipleSelection])).toEqual([["library", true], ["camera", false], ["library", false]]);
  });
});
